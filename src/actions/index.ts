'use server';
// Toutes les écritures de l'interface. Chaque action valide sa saisie et rend un message lisible.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { enregistrerCle } from '@/base/cles';
import { executer, transaction, un } from '@/base/connexion';
import * as d from '@/base/donnees';
import { MOTEURS, TYPES_PROMPT, type Moteur, type TypePrompt } from '@/base/types';
import { reanalyser } from '@/analyse/analyser';
import { domaineDe } from '@/analyse/domaines';
import { contient } from '@/analyse/mentions';
import * as l from '@/execution/lancements';
import { retirerMoteur } from '@/execution/alertes';
import { marquerVue } from '@/execution/lecture';
import { prochainPassage } from '@/execution/planificateur';
import { assistantDisponible, ficheAvecIA, ficheSansIA, promptsAvecIA, promptsSansIA, type Fiche } from '@/generation/assistant';
import { creerDemo } from '@/generation/demo';
import { lireSite } from '@/generation/site';
import { CATALOGUE } from '@/moteurs/catalogue';
import type { Etat } from '@/composants/formulaire';
import { MAX_CONCURRENTS } from '@/composants/saisie';

const texte = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);
const requis = (quoi: string, max: number) => texte(max).min(1, `${quoi} : champ obligatoire.`);
const id = z.coerce.number().int().positive();
const lignes = z.string().max(20000).transform((t) => [...new Set(t.split(/\n/).map((x) => x.trim()).filter(Boolean))].slice(0, 200));
const domaine = z.string().trim().max(300).transform((t, c) => {
  const x = domaineDe(t);
  if (t && !/^[^\s.]+(\.[^\s.]+)+$/.test(x)) c.addIssue({ code: 'custom', message: 'Domaine invalide. Exemple : exemple.fr' });
  return x;
});
const pays = z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, 'Pays : deux lettres, par exemple FR.');
const url = z.string().trim().min(1, 'URL : champ obligatoire.').max(300).transform((t, c) => {
  const x = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  if (!domaineDe(x)) c.addIssue({ code: 'custom', message: 'URL invalide.' });
  return x;
});

const champs = (f: FormData) => Object.fromEntries([...f.keys()].map((k) => [k, f.get(k)]));

async function essayer(action: () => Promise<string> | string): Promise<Etat> {
  try {
    return { ok: await action() };
  } catch (err) {
    if (err instanceof z.ZodError) return { erreur: err.issues[0]?.message ?? 'Saisie invalide.' };
    return { erreur: err instanceof Error ? err.message : 'Une erreur est survenue.' };
  }
}
const rafraichir = (projet?: number) => revalidatePath(projet ? `/p/${projet}` : '/', 'layout');

// Création

export async function lireSiteAction(saisie: string, avecIA: boolean): Promise<{ fiche?: Fiche; url?: string; avis?: string; erreur?: string }> {
  try {
    const page = await lireSite(z.string().max(300).parse(saisie));
    const clair = page.url.startsWith('http:') ? 'Page lue sans chiffrement (http) : vérifiez ce qui a été prérempli.' : undefined;
    if (!avecIA || !assistantDisponible()) return { fiche: ficheSansIA(page), url: page.url, avis: clair };
    try {
      return { fiche: await ficheAvecIA(page), url: page.url, avis: clair };
    } catch (err) {
      return { fiche: ficheSansIA(page), url: page.url, avis: [`L'assistant n'a pas pu compléter la fiche. ${err instanceof Error ? err.message : ''}`, clair].filter(Boolean).join(' ') };
    }
  } catch (err) {
    return { erreur: err instanceof Error ? err.message : 'Lecture impossible.' };
  }
}

// Page d'accueil seulement, sans modèle : cette lecture ne coûte rien. Un site illisible garde un nom tiré de son adresse.
export async function lireConcurrentsAction(sites: string[]): Promise<{ nom: string; alias: string[]; lue: boolean; note: string }[]> {
  const liste = z.array(z.string().max(300)).max(MAX_CONCURRENTS).parse(sites);
  return Promise.all(liste.map(async (site) => {
    const base = domaineDe(site).split('.')[0] ?? '';
    try {
      const { nom, alias } = ficheSansIA(await lireSite(site));
      return { nom, alias, lue: nom !== base, note: nom === base ? 'Le site ne dit pas clairement son nom.' : '' };
    } catch (err) {
      return { nom: base, alias: [], lue: false, note: `${err instanceof Error ? err.message : 'Page illisible.'}` };
    }
  }));
}
const Concurrents = z.string().max(100_000).transform((t, c): unknown => {
  try { return JSON.parse(t || '[]'); } catch { c.addIssue({ code: 'custom', message: 'Liste de concurrents illisible.' }); return z.NEVER; }
}).pipe(z.array(z.object({ nom: requis('Nom du concurrent', 100), domaine, alias: z.array(texte(100)).max(50), sensible_casse: z.boolean() })).max(MAX_CONCURRENTS, `${MAX_CONCURRENTS} concurrents à la fois au maximum.`));
// Une marque en double partagerait ses mentions en deux.
function sansDouble(noms: string[], deja: string[] = []) {
  const vus = new Set(deja.map((n) => n.toLowerCase()));
  for (const n of noms) {
    if (vus.has(n.toLowerCase())) throw new Error(`${n} est déjà dans la liste.`);
    vus.add(n.toLowerCase());
  }
}

const Projet = z.object({ nom: requis('Nom', 100), url, offre: texte(100), description_courte: texte(500), description_longue: texte(4000), points_forts: lignes, pays });

export async function creerProjetAction(_: Etat, f: FormData): Promise<Etat> {
  let projet = 0;
  const r = await essayer(() => {
    const p = Projet.parse(champs(f));
    const alias = lignes.parse(f.get('alias') ?? '');
    const concurrents = Concurrents.parse(f.get('concurrents') ?? '');
    sansDouble(concurrents.map((c) => c.nom), [p.nom]);
    const persona = texte(100).parse(f.get('persona_nom') ?? '');
    projet = transaction(() => {
      const n = d.creerProjet({ ...p, cible: { nom: p.nom, alias, domaine: domaineDe(p.url), sensible_casse: f.get('sensible_casse') === 'on', exclusions: lignes.parse(f.get('exclusions') ?? '') }, concurrents });
      if (persona) d.enregistrerPersona(n, null, { nom: persona, age: texte(50).parse(f.get('persona_age') ?? ''), profil: texte(1000).parse(f.get('persona_profil') ?? ''), objectifs: texte(1000).parse(f.get('persona_objectifs') ?? '') });
      // Sans clé, des questions types évitent la page blanche. Avec une clé, l'assistant en propose de meilleures à la demande.
      if (!assistantDisponible()) for (const q of promptsSansIA(d.lireProjet(n)!, d.listerMarques(n))) d.creerPrompt(n, q.type, q.texte);
      return n;
    });
    return '';
  });
  if (r?.erreur) return r;
  redirect(`/p/${projet}/prompts`);
}

export async function creerDemoAction(): Promise<void> {
  const n = creerDemo();
  redirect(`/p/${n}`);
}

// Fiche, concurrents, personas

export async function modifierFicheAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    const p = Projet.parse(champs(f));
    const cible = d.listerMarques(projet).find((m) => m.cible)!;
    transaction(() => {
      d.modifierProjet(projet, p);
      d.modifierMarque(projet, cible.id, { nom: p.nom, alias: lignes.parse(f.get('alias') ?? ''), domaine: domaineDe(p.url), sensible_casse: f.get('sensible_casse') === 'on', exclusions: lignes.parse(f.get('exclusions') ?? '') });
    });
    const n = reanalyser(projet);
    rafraichir(projet);
    return n ? `Enregistré, ${n} réponses recalculées.` : 'Enregistré.';
  });
}

export async function ajouterConcurrentsAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    const l = Concurrents.parse(f.get('concurrents') ?? '');
    if (!l.length) throw new Error('Ajoutez au moins un concurrent.');
    sansDouble(l.map((c) => c.nom), d.listerMarques(projet).map((m) => m.nom));
    transaction(() => l.forEach((c) => d.creerMarque(projet, c)));
    const n = reanalyser(projet);
    rafraichir(projet);
    return `${l.length > 1 ? `${l.length} concurrents suivis` : `${l[0]!.nom} suivi`}${n ? `, ${n} réponses recalculées` : ''}.`;
  });
}
export async function enregistrerConcurrentAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    const m = { nom: requis('Nom', 100).parse(f.get('nom')), alias: lignes.parse(f.get('alias') ?? ''), domaine: domaine.parse(f.get('domaine') ?? ''), sensible_casse: f.get('sensible_casse') === 'on', exclusions: lignes.parse(f.get('exclusions') ?? '') };
    const marque = f.get('marque') ? id.parse(f.get('marque')) : null;
    const pareil = d.listerMarques(projet).find((x) => x.id !== marque && x.nom.toLowerCase() === m.nom.toLowerCase());
    if (pareil) throw new Error(`${pareil.nom} est déjà suivi.`);
    if (marque) d.modifierMarque(projet, marque, m);
    else d.creerMarque(projet, m);
    const n = reanalyser(projet);
    rafraichir(projet);
    return `${m.nom} enregistré${n ? `, ${n} réponses recalculées` : ''}.`;
  });
}
export async function supprimerConcurrentAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    d.supprimerConcurrent(projet, id.parse(f.get('marque')));
    reanalyser(projet);
    rafraichir(projet);
    return 'Concurrent retiré.';
  });
}

export async function enregistrerPersonaAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    const p = z.object({ nom: requis('Nom', 100), age: texte(50), profil: texte(1000), objectifs: texte(1000) }).parse(champs(f));
    d.enregistrerPersona(projet, f.get('persona') ? id.parse(f.get('persona')) : null, p);
    rafraichir(projet);
    return 'Persona enregistré.';
  });
}
export async function supprimerPersonaAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    d.supprimerPersona(projet, id.parse(f.get('persona')));
    rafraichir(projet);
    return 'Persona supprimé.';
  });
}

// Prompts

function ecrirePrompt(projet: number, prompt: number | null, saisie: unknown, voulu: TypePrompt): string {
  const t = requis('Prompt', 1000).parse(saisie);
  const cible = d.listerMarques(projet).find((m) => m.cible)!;
  const nomme = contient(t, cible);
  if (!nomme && voulu === 'marque') throw new Error(`Un prompt de type marque doit nommer ${cible.nom}.`);
  if (d.listerPrompts(projet).some((p) => p.texte === t && p.id !== prompt)) throw new Error('Ce prompt existe déjà.');
  // Un prompt qui nomme la marque gonflerait le taux de présence : son type est imposé.
  const type = nomme ? 'marque' : voulu;
  if (prompt) d.modifierPrompt(projet, prompt, type, t);
  else d.creerPrompt(projet, type, t);
  // Un prompt déjà mesuré est remplacé par un nouveau : le dire, sinon il semble avoir disparu de sa ligne.
  const deplace = prompt && !d.lirePrompt(projet, prompt) ? ' Elle repart de zéro, en bas de sa catégorie.' : '';
  return type === voulu ? deplace : `${deplace} Elle nomme ${cible.nom} : classé en « Marque », hors du taux de présence.`;
}
export async function enregistrerPromptAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    const avis = ecrirePrompt(projet, f.get('prompt') ? id.parse(f.get('prompt')) : null, f.get('texte'), z.enum(TYPES_PROMPT).parse(f.get('type')));
    rafraichir(projet);
    return `Votre question est à jour.${avis}`;
  });
}
// Corrections relues à l'écran. Tout passe ou rien : une erreur sur l'une n'en laisse pas la moitié enregistrée.
export async function corrigerDatesAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    const choisis = z.array(id).min(1, 'Cochez au moins une correction.').max(500).parse(f.getAll('prompts'));
    transaction(() => choisis.forEach((n) => {
      const p = d.lirePrompt(projet, n);
      if (!p) throw new Error("Un de ces prompts n'est plus suivi. Rechargez la page.");
      ecrirePrompt(projet, n, f.get(`texte-${n}`), p.type);
    }));
    rafraichir(projet);
    return `${choisis.length > 1 ? `${choisis.length} prompts corrigés` : 'Prompt corrigé'}.`;
  });
}
// Une question par ligne, dans la catégorie choisie.
export async function ajouterPromptsAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    const voulu = z.enum(TYPES_PROMPT).parse(f.get('type'));
    const cible = d.listerMarques(projet).find((m) => m.cible)!;
    const deja = new Set(d.listerPrompts(projet).map((p) => p.texte));
    const textes = lignes.parse(f.get('textes') ?? '').map((t) => requis('Prompt', 1000).parse(t)).filter((t) => !deja.has(t));
    if (!textes.length) throw new Error('Écrivez au moins une nouvelle question.');
    const nommes = textes.filter((t) => contient(t, cible));
    if (voulu === 'marque' && nommes.length < textes.length) throw new Error(`Un prompt de type marque doit nommer ${cible.nom}.`);
    transaction(() => textes.forEach((t) => d.creerPrompt(projet, nommes.includes(t) ? 'marque' : voulu, t)));
    rafraichir(projet);
    const avis = voulu !== 'marque' && nommes.length ? ` ${nommes.length} nomme ${cible.nom} : classé en « Marque », hors du taux de présence.` : '';
    return `${textes.length} ${textes.length > 1 ? 'prompts ajoutés' : 'prompt ajouté'}.${avis}`;
  });
}
export async function actionPrompt(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    const prompt = id.parse(f.get('prompt'));
    const quoi = z.enum(['actif', 'pause', 'retirer']).parse(f.get('quoi'));
    if (quoi === 'retirer') d.retirerPrompt(projet, prompt);
    else d.changerStatutPrompt(projet, prompt, quoi);
    rafraichir(projet);
    return { retirer: 'Prompt retiré du suivi.', actif: 'Prompt suivi : il partira à la prochaine mesure.', pause: 'Prompt en pause : il ne partira plus.' }[quoi];
  });
}
export async function genererPromptsAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(async () => {
    const numero = id.parse(f.get('projet'));
    const projet = d.lireProjet(numero)!;
    const marques = d.listerMarques(numero);
    const avecIA = f.get('ia') === 'on' && !projet.demo && assistantDisponible() !== null;
    const proposes = avecIA ? await promptsAvecIA(projet, marques, d.listerPersonas(numero), 3) : promptsSansIA(projet, marques);
    const deja = new Set(d.listerPrompts(numero).map((p) => p.texte));
    const nouveaux = proposes.filter((p) => !deja.has(p.texte));
    transaction(() => nouveaux.forEach((p) => d.creerPrompt(numero, p.type, p.texte)));
    rafraichir(numero);
    return nouveaux.length ? `${nouveaux.length} prompts ajoutés. Relisez-les avant de lancer.` : 'Rien de nouveau à ajouter.';
  });
}

// Lancements

const moteursChoisis = (f: FormData) => z.array(z.enum(MOTEURS)).min(1, 'Choisissez au moins un moteur.').parse(f.getAll('moteurs')) as Moteur[];
const repetitions = z.coerce.number().int().min(1, 'Au moins une répétition.').max(20, '20 répétitions maximum.');

export async function lancerAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    l.demarrer(projet, { moteurs: moteursChoisis(f), repetitions: repetitions.parse(f.get('repetitions')), origine: 'manuel' });
    rafraichir(projet);
    return 'Mesure lancée.';
  });
}
export async function piloterLancementAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const n = id.parse(f.get('lancement'));
    const projet = id.parse(f.get('projet'));
    if (d.lireLancement(n)?.projet_id !== projet) throw new Error('Mesure introuvable.');
    const quoi = z.enum(['reprendre', 'relancer', 'arreter', 'abandonner']).parse(f.get('quoi'));
    if (quoi === 'reprendre') l.reprendre(n);
    else if (quoi === 'relancer') l.relancerEchecs(n);
    else l.annuler(n, quoi === 'abandonner');
    rafraichir(projet);
    return { reprendre: 'Mesure reprise.', relancer: 'Échecs relancés.', arreter: 'Arrêt demandé.', abandonner: 'Reprise abandonnée.' }[quoi];
  });
}
export async function marquerVueAction(lancement: number, termine: string, recharger: boolean): Promise<void> {
  marquerVue(id.parse(lancement), z.string().max(40).parse(termine));
  if (recharger) rafraichir();
}

// Moniteurs

export async function enregistrerMoniteurAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    if (d.lireProjet(projet)?.demo) throw new Error("La démo ne se planifie pas. Créez votre propre suivi pour cela.");
    const m = z.object({
      nom: requis('Nom', 100), frequence: z.enum(['quotidien', 'hebdomadaire']), jour: z.coerce.number().int().min(0).max(6).default(1),
      heure: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Heure invalide.'), repetitions,
    }).parse({ ...champs(f), jour: f.get('jour') ?? undefined });
    const suivant = prochainPassage(m.frequence, m.jour, m.heure, new Date()).toISOString();
    executer('INSERT INTO moniteurs (projet_id, nom, moteurs, repetitions, frequence, jour, heure, prochain_le) VALUES (?,?,?,?,?,?,?,?)',
      projet, m.nom, JSON.stringify(moteursChoisis(f)), m.repetitions, m.frequence, m.jour, m.heure, suivant);
    rafraichir(projet);
    return 'Moniteur programmé.';
  });
}
export async function actionMoniteur(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    const n = id.parse(f.get('moniteur'));
    const m = d.lireMoniteur(n);
    if (!m || m.projet_id !== projet) throw new Error('Moniteur introuvable.');
    if (f.get('quoi') === 'supprimer') executer('DELETE FROM moniteurs WHERE id=?', n);
    // À la réactivation, on repart du prochain créneau : pas de lancement surprise, ni d'alerte sur un ancien passage.
    else executer('UPDATE moniteurs SET actif=?, prochain_le=?, manque_le=NULL WHERE id=?', m.actif ? 0 : 1, prochainPassage(m.frequence, m.jour, m.heure, new Date()).toISOString(), n);
    rafraichir(projet);
    return 'Fait.';
  });
}

export async function retirerMoteurAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const projet = id.parse(f.get('projet'));
    retirerMoteur(projet, z.enum(MOTEURS).parse(f.get('moteur')));
    rafraichir(projet);
    return 'Moteur retiré des mesures programmées.';
  });
}

// Réglages

export async function cleAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const m = z.enum(MOTEURS).parse(f.get('moteur'));
    if (f.get('quoi') === 'retirer') {
      enregistrerCle(m, null);
      rafraichir();
      return 'Clé retirée.';
    }
    const cle = z.string().trim().min(10, 'Cette clé est trop courte.').max(500).regex(/^[\x21-\x7e]+$/, 'Cette clé contient un espace ou un caractère inattendu.').parse(f.get('cle'));
    enregistrerCle(m, cle);
    rafraichir();
    return 'Clé enregistrée. Elle sera vérifiée au premier lancement.';
  });
}
export async function modeleAction(_: Etat, f: FormData): Promise<Etat> {
  return essayer(() => {
    const m = z.enum(MOTEURS).parse(f.get('moteur'));
    const modele = CATALOGUE[m].modeles.find((x) => x.id === f.get('modele'));
    if (!modele) throw new Error('Modèle inconnu.');
    d.ecrireReglage(`modele.${m}`, modele.id);
    rafraichir();
    return `${modele.nom} sera utilisé aux prochains lancements.`;
  });
}
export async function supprimerProjetAction(_: Etat, f: FormData): Promise<Etat> {
  const r = await essayer(() => {
    const projet = id.parse(f.get('projet'));
    if (un("SELECT 1 FROM lancements WHERE projet_id=? AND statut='en_cours'", projet)) throw new Error("Arrêtez d'abord la mesure en cours.");
    d.supprimerProjet(projet);
    rafraichir();
    return '';
  });
  if (r?.erreur) return r;
  redirect('/');
}
