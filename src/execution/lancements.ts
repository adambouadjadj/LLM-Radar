// File d'exécution. Chaque réponse attendue est une ligne en base : rien n'est perdu si l'app s'arrête.
import { executer, tous, transaction, un } from '@/base/connexion';
import { deplier, serrer } from '@/base/brut';
import { lireCle } from '@/base/cles';
import { lireLancement, lireProjet, lireReglage, listerMarques, listerPrompts } from '@/base/donnees';
import { MOTEURS, type Moteur, type Projet } from '@/base/types';
import { enregistrerMentions, enregistrerSources } from '@/analyse/analyser';
import { INTERROGER, RELIRE } from '@/moteurs';
import { CATALOGUE, estimationParDefaut, trouverModele } from '@/moteurs/catalogue';
import { simuler } from '@/moteurs/demo';
import { ErreurMoteur, LimiteMoteur, PanneMoteur, type Resultat } from '@/moteurs/types';

export const MAX_REPONSES = 500;
export const PARALLELE = 3; // appels simultanés par moteur
const PANNES_MAX = 2 * PARALLELE; // sans réponse de suite, avant d'arrêter un moteur
export const attente = { demo: 900 }; // durée moyenne d'une réponse simulée, en ms. Les tests la mettent à zéro.
const BATTEMENT_MS = 10_000;
const PERIME_MS = 60_000; // sans battement depuis ce délai, le lancement est orphelin

const partage = globalThis as unknown as { __radarEnCours?: Map<number, AbortController> };
const enCours = (partage.__radarEnCours ??= new Map());

export const modeleChoisi = (m: Moteur) => trouverModele(m, lireReglage(`modele.${m}`) ?? '').id;

// Coût moyen constaté sur les 200 derniers appels de ce modèle, sinon un ordre de grandeur calculé depuis les prix publics.
export function coutUnitaire(m: Moteur, modele = modeleChoisi(m)): { dollars: number; constate: boolean } {
  const r = un<{ moyenne: number | null; n: number }>(
    `SELECT avg(cout) moyenne, count(cout) n FROM (SELECT r.cout FROM reponses r JOIN projets p ON p.id = r.projet_id
     WHERE p.demo = 0 AND r.moteur = ? AND r.modele = ? AND r.cout IS NOT NULL ORDER BY r.id DESC LIMIT 200)`, m, modele);
  if (r && r.n >= 5 && r.moyenne !== null) return { dollars: r.moyenne, constate: true };
  return { dollars: estimationParDefaut(m, trouverModele(m, modele)), constate: false };
}

export type OptionsLancement = { moteurs: Moteur[]; repetitions: number; origine: 'manuel' | 'planifie' | 'demo'; moniteur?: number; prevu?: string; prompts?: number[] };

// Ce qui empêche une mesure de partir. Relu aussi après coup, pour savoir si un passage manqué peut maintenant être refait.
export type Empechement = { genre: 'cle' | 'prompts' | 'volume'; message: string; moteurs?: Moteur[] };
export function empechement(projet: Projet, moteurs: Moteur[], repetitions: number, prompts: number): Empechement | null {
  const sansCle = projet.demo ? [] : moteurs.filter((m) => !lireCle(m));
  if (sansCle.length) return { genre: 'cle', moteurs: sansCle, message: `Clé manquante pour ${sansCle.map((m) => CATALOGUE[m].nom).join(', ')}. Ajoutez-la dans les réglages.` };
  if (!prompts) return { genre: 'prompts', message: 'Aucun prompt actif à lancer.' };
  const total = prompts * moteurs.length * repetitions;
  if (total > MAX_REPONSES) return { genre: 'volume', message: `${total} réponses demandées, le maximum par lancement est ${MAX_REPONSES}.` };
  return null;
}

export function creerLancement(projetId: number, o: OptionsLancement): number {
  const projet = lireProjet(projetId);
  if (!projet) throw new Error('Projet introuvable.');
  const moteurs = MOTEURS.filter((m) => o.moteurs.includes(m));
  if (!moteurs.length) throw new Error('Choisissez au moins un moteur.');
  if (!Number.isInteger(o.repetitions) || o.repetitions < 1 || o.repetitions > 20) throw new Error('Le nombre de répétitions va de 1 à 20.');
  const prompts = listerPrompts(projetId).filter((p) => p.statut === 'actif' && (!o.prompts || o.prompts.includes(p.id)));
  const non = empechement(projet, moteurs, o.repetitions, prompts.length);
  if (non) throw new Error(non.message);

  nettoyerOrphelins();
  return transaction(() => {
    if (un("SELECT 1 FROM lancements WHERE projet_id=? AND statut='en_cours'", projetId)) throw new Error('Un lancement est déjà en cours sur ce projet.');
    const { id } = executer("INSERT INTO lancements (projet_id, moniteur_id, origine, prevu_le, surveille, statut, battement, cree_le) VALUES (?,?,?,?,1,'en_cours',?,?)",
      projetId, o.moniteur ?? null, o.origine, o.prevu ?? null, new Date().toISOString(), new Date().toISOString());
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
    if (projet.demo) {
      // Une réponse réelle prend du temps : la démo montre aussi une mesure qui avance.
      await new Promise((fin) => setTimeout(fin, attente.demo * (0.5 + Math.random())));
      r = simuler(projet, t, texte, new Date());
    }
    else {
      const cle = lireCle(t.moteur);
      if (!cle) throw new ErreurMoteur('Clé manquante.', true);
      r = await INTERROGER[t.moteur]({ prompt: texte, modele: t.modele, pays: projet.pays, cle, signal });
    }
  } catch (err) {
    const e = err instanceof ErreurMoteur ? err : new ErreurMoteur('Erreur interne pendant la lecture de la réponse.');
    if (!(err instanceof ErreurMoteur)) console.error('Erreur inattendue du connecteur', t.moteur, err instanceof Error ? err.name : '');
    executer("UPDATE reponses SET statut=?, erreur=?, brut=?, cout=?, duree_ms=?, recu_le=? WHERE id=?",
      signal.aborted ? 'annule' : 'erreur', e.message, serrer(e.brut), e.cout, Date.now() - debut, new Date().toISOString(), t.id);
    return e;
  }
  // La réponse brute est écrite d'abord, seule. Elle ne devient valide qu'une fois analysée :
  // une panne entre les deux ne peut pas passer pour une absence de la marque.
  executer('UPDATE reponses SET texte=?, brut=?, requetes=?, recherche_web=?, cout=?, duree_ms=?, recu_le=? WHERE id=?',
    r.texte, serrer(r.brut), JSON.stringify(r.requetes), r.rechercheWeb ? 1 : 0, r.cout, Date.now() - debut, new Date().toISOString(), t.id);
  valider(t.id, projet.id, r);
  return null;
}

function valider(id: number, projet: number, r: Resultat) {
  try {
    transaction(() => {
      enregistrerMentions(id, r.texte, listerMarques(projet));
      enregistrerSources(id, r.sources);
      executer("UPDATE reponses SET statut='ok' WHERE id=?", id);
    });
  } catch (err) {
    console.error('Analyse impossible, réponse', id, err instanceof Error ? err.message : '');
    executer("UPDATE reponses SET statut='erreur', erreur='Réponse reçue, analyse impossible.' WHERE id=?", id);
  }
}

export async function executerLancement(id: number): Promise<void> {
  const l = lireLancement(id);
  const projet = l && lireProjet(l.projet_id);
  if (!l || !projet || l.statut !== 'en_cours' || enCours.has(id)) return;
  const controle = new AbortController();
  enCours.set(id, controle);
  const battre = () => executer('UPDATE lancements SET battement=? WHERE id=?', new Date().toISOString(), id);
  battre();
  const coeur = setInterval(battre, BATTEMENT_MS);
  try {
    const textes = new Map(listerPrompts(projet.id, true).map((p) => [p.id, p.texte]));
    await Promise.all(MOTEURS.map(async (m) => {
      let arret = false;
      let pannes = 0;
      await Promise.all(Array.from({ length: PARALLELE }, async () => {
        while (!arret && !controle.signal.aborted) {
          const t = prendre(id, m);
          if (!t) return;
          const e = await traiter(t, projet, textes.get(t.prompt_id)!, controle.signal);
          pannes = e instanceof PanneMoteur ? pannes + (e instanceof LimiteMoteur ? 2 : 1) : 0;
          if (e?.fatale || (e && pannes >= PANNES_MAX)) {
            // Clé refusée, crédit épuisé ou moteur muet : on n'insiste pas. Les échecs se relancent ensuite.
            arret = true;
            executer("UPDATE reponses SET statut='erreur', erreur=?, recu_le=? WHERE lancement_id=? AND moteur=? AND statut='attente'", e.fatale ? e.message : e instanceof LimiteMoteur ? "Trop d'appels par minute pour votre offre. Appel non envoyé." : 'Appel non envoyé : le moteur ne répondait plus.', new Date().toISOString(), id, m);
          }
        }
      }));
    }));
    const arrete = controle.signal.aborted;
    if (arrete) executer("UPDATE reponses SET statut='annule' WHERE lancement_id=? AND statut IN ('attente','en_cours')", id);
    const statut = un("SELECT 1 FROM reponses WHERE lancement_id=? AND statut='annule' LIMIT 1", id) ? 'annule' : 'termine';
    // Une mesure arrêtée à la main n'a pas besoin d'être annoncée.
    executer('UPDATE lancements SET statut=?, termine_le=?, vue=? WHERE id=?', statut, new Date().toISOString(), arrete ? 1 : 0, id);
  } catch (err) {
    console.error('Lancement interrompu', id, err instanceof Error ? err.message : '');
    transaction(() => marquerInterrompu(id));
  } finally {
    clearInterval(coeur);
    enCours.delete(id);
  }
}

// Sans attendre la fin : la page suit l'avancement par la base.
export function demarrer(projet: number, o: OptionsLancement): number {
  const id = creerLancement(projet, o);
  void executerLancement(id);
  return id;
}

export function annuler(id: number, abandon = false) {
  // Un ancien formulaire d'abandon ne doit jamais arrêter une mesure déjà reprise.
  if (abandon) return transaction(() => {
    if (!executer("UPDATE lancements SET statut='annule', termine_le=?, vue=1 WHERE id=? AND statut='interrompu'", new Date().toISOString(), id).changements)
      throw new Error("Cette mesure n'est plus interrompue.");
    executer("UPDATE reponses SET statut='annule' WHERE lancement_id=? AND statut='attente'", id);
  });
  const c = enCours.get(id);
  if (c) return c.abort();
  // Personne ne l'exécute ici : on le clôt directement, sinon il bloquerait le projet.
  transaction(() => {
    executer("UPDATE reponses SET statut='annule' WHERE lancement_id=? AND statut IN ('attente','en_cours')", id);
    executer("UPDATE lancements SET statut='annule', termine_le=?, vue=1 WHERE id=? AND statut IN ('en_cours','interrompu')", new Date().toISOString(), id);
  });
}

function marquerInterrompu(id: number) {
  // Une réponse déjà reçue, donc payée, est analysée depuis son brut au lieu d'être redemandée.
  const recues = tous<{ id: number; projet_id: number; moteur: Moteur; modele: string; brut: string | Uint8Array }>(
    "SELECT id, projet_id, moteur, modele, brut FROM reponses WHERE lancement_id=? AND statut='en_cours' AND brut IS NOT NULL", id);
  for (const r of recues) {
    try {
      valider(r.id, r.projet_id, RELIRE[r.moteur](deplier(r.brut), r.modele));
    } catch (err) {
      // Une seule réponse illisible ne doit pas bloquer la reprise de la mesure.
      executer("UPDATE reponses SET statut='erreur', erreur=? WHERE id=?", err instanceof ErreurMoteur ? err.message : 'Réponse reçue, analyse impossible.', r.id);
    }
  }
  const incertains = executer("UPDATE reponses SET statut='attente' WHERE lancement_id=? AND statut='en_cours'", id).changements;
  const reste = un("SELECT 1 FROM reponses WHERE lancement_id=? AND statut='attente'", id);
  executer(`UPDATE lancements SET statut=?, termine_le=?, cout_incertain=cout_incertain OR ? WHERE id=? AND statut='en_cours'`,
    reste ? 'interrompu' : 'termine', reste ? null : new Date().toISOString(), incertains, id);
}

// Une reprise garde les modèles de la mesure, même si les réglages ont changé.
export const aReprendre = (id: number) => tous<{ moteur: Moteur; modele: string; n: number }>(
  "SELECT moteur, modele, count(*) n FROM reponses WHERE lancement_id=? AND statut='attente' GROUP BY moteur, modele", id);

// Reprise volontaire seulement : relancer tout seul au démarrage dépenserait sans prévenir.
export function reprendre(id: number) {
  nettoyerOrphelins();
  const pris = transaction(() => {
    const l = lireLancement(id);
    if (!l || l.statut !== 'interrompu') return false;
    if (un("SELECT 1 FROM lancements WHERE projet_id=? AND statut='en_cours'", l.projet_id)) throw new Error('Un lancement est déjà en cours sur ce projet.');
    if (!lireProjet(l.projet_id)!.demo) {
      for (const { moteur } of aReprendre(id)) {
        if (!lireCle(moteur)) throw new Error(`Clé manquante pour ${CATALOGUE[moteur].nom}. Ajoutez-la dans les réglages.`);
      }
    }
    executer("UPDATE lancements SET statut='en_cours', battement=? WHERE id=?", new Date().toISOString(), id);
    return true;
  });
  if (pris) void executerLancement(id);
}

// Même règle pour le bilan et la relance, y compris les refus déjà enregistrés.
// Les lignes restées dans la file n'ont ni durée ni brut. Un délai dépassé, une
// réponse illisible ou une génération refusée par le modèle restent incertains.
export const COUT_INCONNU = `CASE
  WHEN r.cout IS NOT NULL THEN 0
  WHEN r.statut='ok' THEN 1
  WHEN r.duree_ms IS NULL AND r.brut IS NULL THEN 0
  WHEN r.erreur GLOB 'Clé refusée*' OR r.erreur='Clé manquante.'
    OR r.erreur GLOB 'Crédit épuisé*' OR r.erreur GLOB 'Plafond de dépense*'
    OR r.erreur GLOB 'Quota atteint*' OR r.erreur GLOB 'Limite du jour*'
    OR r.erreur GLOB 'Trop d''appels par minute*' OR r.erreur GLOB 'Modèle introuvable*'
    OR r.erreur GLOB 'Pays non pris en charge*' OR r.erreur GLOB 'Offre gratuite non disponible*' THEN 0
  ELSE 1 END`;

// Redemande seulement les appels en échec de la dernière mesure, avec le modèle choisi aujourd'hui.
export function relancerEchecs(id: number) {
  nettoyerOrphelins();
  transaction(() => {
    const l = lireLancement(id);
    const projet = l && lireProjet(l.projet_id);
    if (!l || !projet) throw new Error('Mesure introuvable.');
    if (un("SELECT 1 FROM lancements WHERE projet_id=? AND statut='en_cours'", l.projet_id)) throw new Error('Un lancement est déjà en cours sur ce projet.');
    if (l.statut === 'interrompu') throw new Error("Reprenez d'abord cette mesure.");
    if (un('SELECT 1 FROM lancements WHERE projet_id=? AND id>?', l.projet_id, id)) throw new Error('Une mesure plus récente existe : relancez depuis celle-ci.');
    const moteurs = tous<{ moteur: Moteur }>("SELECT DISTINCT moteur FROM reponses WHERE lancement_id=? AND statut='erreur'", id).map((x) => x.moteur);
    if (!moteurs.length) throw new Error('Aucun appel en échec.');
    const sansCle = projet.demo ? [] : moteurs.filter((m) => !lireCle(m));
    if (sansCle.length) throw new Error(`Clé manquante pour ${sansCle.map((m) => CATALOGUE[m].nom).join(', ')}. Ajoutez-la dans les réglages.`);
    // Un échec peut avoir été facturé : son coût reste dans celui de la mesure.
    executer(`UPDATE lancements SET (cout_echecs, cout_incertain) = (
      SELECT cout_echecs + total(r.cout), cout_incertain OR max(${COUT_INCONNU}) FROM reponses r
      WHERE lancement_id=lancements.id AND statut='erreur') WHERE id=?`, id);
    for (const m of moteurs) {
      executer("UPDATE reponses SET statut='attente', modele=?, texte=NULL, brut=NULL, erreur=NULL, cout=NULL, duree_ms=NULL, recu_le=NULL WHERE lancement_id=? AND moteur=? AND statut='erreur'", modeleChoisi(m), id, m);
    }
    executer("UPDATE lancements SET statut='en_cours', battement=?, termine_le=NULL WHERE id=?", new Date().toISOString(), id);
  });
  void executerLancement(id);
}

export function nettoyerOrphelins(maintenant = Date.now()) {
  const limite = new Date(maintenant - PERIME_MS).toISOString();
  for (const l of tous<{ id: number }>("SELECT id FROM lancements WHERE statut='en_cours' AND battement < ?", limite)) {
    // Un PC qui sort de veille a un battement vieux, mais le lancement tourne toujours ici.
    if (!enCours.has(l.id)) transaction(() => {
      if (un("SELECT 1 FROM lancements WHERE id=? AND statut='en_cours' AND battement < ?", l.id, limite)) marquerInterrompu(l.id);
    });
  }
}
