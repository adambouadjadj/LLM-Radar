// File d'exécution. Chaque réponse attendue est une ligne en base : rien n'est perdu si l'app s'arrête.
import { executer, tous, transaction, un } from '@/base/connexion';
import { lireCle } from '@/base/cles';
import { lireLancement, lireProjet, lireReglage, listerMarques, listerPrompts } from '@/base/donnees';
import { MOTEURS, type Moteur, type Projet } from '@/base/types';
import { enregistrerMentions, enregistrerSources } from '@/analyse/analyser';
import { INTERROGER } from '@/moteurs';
import { CATALOGUE, estimationParDefaut, trouverModele } from '@/moteurs/catalogue';
import { simuler } from '@/moteurs/demo';
import { ErreurMoteur, type Resultat } from '@/moteurs/types';

export const MAX_REPONSES = 500;
const PARALLELE = 3; // appels simultanés par moteur

const partage = globalThis as unknown as { __radarEnCours?: Map<number, AbortController> };
const enCours = (partage.__radarEnCours ??= new Map());

export const modeleChoisi = (m: Moteur) => trouverModele(m, lireReglage(`modele.${m}`) ?? '').id;

// Coût moyen constaté pour ce modèle, sinon un ordre de grandeur calculé depuis les prix publics.
export function coutUnitaire(m: Moteur): { dollars: number; constate: boolean } {
  const modele = modeleChoisi(m);
  const r = un<{ moyenne: number | null; n: number }>(
    `SELECT avg(r.cout) moyenne, count(r.cout) n FROM reponses r JOIN projets p ON p.id = r.projet_id
     WHERE p.demo = 0 AND r.moteur = ? AND r.modele = ? AND r.cout IS NOT NULL`, m, modele);
  if (r && r.n >= 5 && r.moyenne !== null) return { dollars: r.moyenne, constate: true };
  return { dollars: estimationParDefaut(m, trouverModele(m, modele)), constate: false };
}

export type OptionsLancement = { moteurs: Moteur[]; repetitions: number; origine: 'manuel' | 'planifie' | 'demo'; moniteur?: number; prompts?: number[] };

export function creerLancement(projetId: number, o: OptionsLancement): number {
  const projet = lireProjet(projetId);
  if (!projet) throw new Error('Projet introuvable.');
  const moteurs = MOTEURS.filter((m) => o.moteurs.includes(m));
  if (!moteurs.length) throw new Error('Choisis au moins un moteur.');
  if (!Number.isInteger(o.repetitions) || o.repetitions < 1 || o.repetitions > 20) throw new Error('Le nombre de répétitions va de 1 à 20.');
  if (!projet.demo) {
    const sansCle = moteurs.filter((m) => !lireCle(m));
    if (sansCle.length) throw new Error(`Clé manquante pour ${sansCle.map((m) => CATALOGUE[m].nom).join(', ')}. Ajoute-la dans les réglages.`);
  }
  const prompts = listerPrompts(projetId).filter((p) => p.statut === 'actif' && (!o.prompts || o.prompts.includes(p.id)));
  if (!prompts.length) throw new Error('Aucun prompt actif à lancer.');
  const total = prompts.length * moteurs.length * o.repetitions;
  if (total > MAX_REPONSES) throw new Error(`${total} réponses demandées, le maximum par lancement est ${MAX_REPONSES}.`);

  return transaction(() => {
    if (un("SELECT 1 FROM lancements WHERE projet_id=? AND statut='en_cours'", projetId)) throw new Error('Un lancement est déjà en cours sur ce projet.');
    const { id } = executer("INSERT INTO lancements (projet_id, moniteur_id, origine, statut, pid, cree_le) VALUES (?,?,?,'en_cours',?,?)",
      projetId, o.moniteur ?? null, o.origine, process.pid, new Date().toISOString());
    // Répétitions d'abord : si le lancement s'arrête, chaque prompt a déjà quelques réponses.
    for (let r = 1; r <= o.repetitions; r++) for (const p of prompts) for (const m of moteurs) {
      executer('INSERT INTO reponses (lancement_id, projet_id, prompt_id, type, moteur, modele, repetition) VALUES (?,?,?,?,?,?,?)',
        id, projetId, p.id, p.type, m, modeleChoisi(m), r);
    }
    return id;
  });
}

type Tache = { id: number; prompt_id: number; moteur: Moteur; modele: string; repetition: number };

const prendre = (lancement: number, m: Moteur) => un<Tache>(
  `UPDATE reponses SET statut='en_cours' WHERE id = (SELECT id FROM reponses WHERE lancement_id=? AND moteur=? AND statut='attente' ORDER BY id LIMIT 1)
   RETURNING id, prompt_id, moteur, modele, repetition`, lancement, m);

async function traiter(t: Tache, projet: Projet, texte: string, signal: AbortSignal): Promise<ErreurMoteur | null> {
  const debut = Date.now();
  let r: Resultat;
  try {
    if (projet.demo) r = await simuler(projet, t, texte, new Date());
    else {
      const cle = lireCle(t.moteur);
      if (!cle) throw new ErreurMoteur('Clé manquante.', true);
      r = await INTERROGER[t.moteur]({ prompt: texte, modele: t.modele, pays: projet.pays, cle, signal });
    }
  } catch (err) {
    const e = err instanceof ErreurMoteur ? err : new ErreurMoteur('Erreur interne pendant la lecture de la réponse.');
    if (!(err instanceof ErreurMoteur)) console.error('Erreur inattendue du connecteur', t.moteur, err instanceof Error ? err.name : '');
    executer("UPDATE reponses SET statut=?, erreur=?, brut=?, duree_ms=?, recu_le=? WHERE id=?",
      signal.aborted ? 'annule' : 'erreur', e.message, e.brut, Date.now() - debut, new Date().toISOString(), t.id);
    return e;
  }
  // La réponse brute est écrite d'abord, seule : une panne d'analyse ne la fait pas perdre.
  executer("UPDATE reponses SET statut='ok', texte=?, brut=?, requetes=?, recherche_web=?, cout=?, duree_ms=?, recu_le=? WHERE id=?",
    r.texte, r.brut, JSON.stringify(r.requetes), r.rechercheWeb ? 1 : 0, r.cout, Date.now() - debut, new Date().toISOString(), t.id);
  transaction(() => {
    enregistrerMentions(t.id, r.texte, listerMarques(projet.id));
    enregistrerSources(t.id, r.sources);
  });
  return null;
}

export async function executerLancement(id: number): Promise<void> {
  const l = lireLancement(id);
  const projet = l && lireProjet(l.projet_id);
  if (!l || !projet || l.statut !== 'en_cours' || enCours.has(id)) return;
  const controle = new AbortController();
  enCours.set(id, controle);
  try {
    const textes = new Map(listerPrompts(projet.id, true).map((p) => [p.id, p.texte]));
    await Promise.all(MOTEURS.map(async (m) => {
      let arret = false;
      await Promise.all(Array.from({ length: PARALLELE }, async () => {
        while (!arret && !controle.signal.aborted) {
          const t = prendre(id, m);
          if (!t) return;
          const e = await traiter(t, projet, textes.get(t.prompt_id)!, controle.signal);
          if (e?.fatale) {
            // Clé refusée ou crédit épuisé : on n'insiste pas sur ce moteur.
            arret = true;
            executer("UPDATE reponses SET statut='erreur', erreur=?, recu_le=? WHERE lancement_id=? AND moteur=? AND statut='attente'", e.message, new Date().toISOString(), id, m);
          }
        }
      }));
    }));
    const statut = controle.signal.aborted ? 'annule' : 'termine';
    if (statut === 'annule') executer("UPDATE reponses SET statut='annule' WHERE lancement_id=? AND statut IN ('attente','en_cours')", id);
    executer('UPDATE lancements SET statut=?, termine_le=? WHERE id=?', statut, new Date().toISOString(), id);
  } catch (err) {
    console.error('Lancement interrompu', id, err instanceof Error ? err.message : '');
    marquerInterrompu(id);
  } finally {
    enCours.delete(id);
  }
}

// Sans attendre la fin : la page suit l'avancement par la base.
export function demarrer(projet: number, o: OptionsLancement): number {
  const id = creerLancement(projet, o);
  void executerLancement(id);
  return id;
}

export function annuler(id: number) {
  const c = enCours.get(id);
  if (c) c.abort();
  else executer("UPDATE lancements SET statut='annule', termine_le=? WHERE id=? AND statut='interrompu'", new Date().toISOString(), id);
}

function marquerInterrompu(id: number) {
  transaction(() => {
    executer("UPDATE reponses SET statut='attente' WHERE lancement_id=? AND statut='en_cours'", id);
    executer("UPDATE lancements SET statut='interrompu' WHERE id=? AND statut='en_cours'", id);
  });
}

// Reprise volontaire seulement : relancer tout seul au démarrage dépenserait sans prévenir.
export function reprendre(id: number) {
  const pris = transaction(() => {
    const l = lireLancement(id);
    if (!l || l.statut !== 'interrompu') return false;
    if (un("SELECT 1 FROM lancements WHERE projet_id=? AND statut='en_cours'", l.projet_id)) throw new Error('Un lancement est déjà en cours sur ce projet.');
    executer("UPDATE lancements SET statut='en_cours', pid=? WHERE id=?", process.pid, id);
    return true;
  });
  if (pris) void executerLancement(id);
}

function vivant(pid: number | null): boolean {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

export function nettoyerAuDemarrage() {
  for (const l of tous<{ id: number; pid: number | null }>("SELECT id, pid FROM lancements WHERE statut='en_cours'")) {
    const ici = l.pid === process.pid;
    if (ici ? !enCours.has(l.id) : !vivant(l.pid)) marquerInterrompu(l.id);
  }
}
