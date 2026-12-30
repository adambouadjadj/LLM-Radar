// Lectures sur les lancements, pour l'historique et l'avancement.
import { tous, un } from '@/base/connexion';
import { MOTEURS, type Lancement, type Moteur } from '@/base/types';
import { PARALLELE } from './lancements';

export type Bilan = Lancement & {
  total: number; valides: number; erreurs: number; annulees: number; restantes: number; recues: number;
  prompts: number; repetitions: number; cout: number | null; moteurs: Moteur[];
};

export function listerLancements(projet: number, limite = 30): Bilan[] {
  return tous<Omit<Bilan, 'moteurs' | 'recues'> & { moteurs: string }>(
    `SELECT l.*, count(r.id) total, sum(r.statut='ok') valides, sum(r.statut='erreur') erreurs, sum(r.statut='annule') annulees,
       sum(r.statut IN ('attente','en_cours')) restantes, count(DISTINCT r.prompt_id) prompts, max(r.repetition) repetitions,
       sum(r.cout) cout, group_concat(DISTINCT r.moteur) moteurs
     FROM lancements l JOIN reponses r ON r.lancement_id = l.id WHERE l.projet_id = ? GROUP BY l.id ORDER BY l.id DESC LIMIT ?`, projet, limite)
    .map((l) => ({ ...l, moteurs: MOTEURS.filter((m) => l.moteurs.split(',').includes(m)), recues: l.total - l.restantes }));
}

// La mesure qui tourne, sinon la dernière si elle a été coupée.
export function mesureActive(projet: number): Bilan | undefined {
  const l = listerLancements(projet, 10);
  return l.find((x) => x.statut === 'en_cours') ?? (l[0]?.statut === 'interrompu' ? l[0] : undefined);
}

// Tant qu'aucune réponse n'est arrivée, le projet est encore en création.
export const aDesReponses = (projet: number) => Boolean(un("SELECT 1 FROM reponses WHERE projet_id=? AND statut='ok' LIMIT 1", projet));

// Un nombre est le rang de la marque : 1 et plus si elle est citée, 0 si elle est absente.
export type EtatCase = number | 'attente' | 'en_cours' | 'erreur' | 'annule';
export type SuiviMoteur = { moteur: Moteur; cases: { id: number; etat: EtatCase }[]; recues: number; enCours: number; erreurs: number; durees: number[] };

export function suivreMesure(lancement: number, cible: number): SuiviMoteur[] {
  const lignes = tous<{ id: number; moteur: Moteur; statut: 'ok' | 'attente' | 'en_cours' | 'erreur' | 'annule'; duree_ms: number | null; rang: number | null }>(
    `SELECT r.id, r.moteur, r.statut, r.duree_ms, m.rang FROM reponses r LEFT JOIN mentions m ON m.reponse_id = r.id AND m.marque_id = ?
     WHERE r.lancement_id = ? ORDER BY r.id`, cible, lancement);
  return MOTEURS.map((moteur) => {
    const l = lignes.filter((x) => x.moteur === moteur);
    const compte = (s: string) => l.filter((x) => x.statut === s).length;
    return {
      moteur, cases: l.map((x) => ({ id: x.id, etat: x.statut === 'ok' ? x.rang ?? 0 : x.statut })),
      recues: compte('ok') + compte('erreur'), enCours: compte('en_cours'), erreurs: compte('erreur'),
      durees: l.filter((x) => (x.statut === 'ok' || x.statut === 'erreur') && x.duree_ms !== null).map((x) => x.duree_ms!),
    };
  }).filter((m) => m.cases.length);
}

// Temps restant en ms, d'après la durée moyenne des appels déjà finis. Les moteurs avancent ensemble : le plus lent décide.
// Rien tant qu'un moteur encore au travail a moins de 3 appels finis.
export function resteEstime(moteurs: Pick<SuiviMoteur, 'cases' | 'recues' | 'durees'>[]): number | null {
  let reste = 0;
  for (const m of moteurs) {
    const n = m.cases.length - m.recues;
    if (!n) continue;
    if (m.durees.length < 3) return null;
    reste = Math.max(reste, Math.ceil(n / PARALLELE) * (m.durees.reduce((a, d) => a + d, 0) / m.durees.length));
  }
  return reste || null;
}

export type ReponseLue = {
  id: number; prompt_id: number; prompt: string; type: string; lancement_id: number; moteur: Moteur; modele: string; repetition: number; statut: string;
  texte: string | null; requetes: string[]; recherche_web: boolean; erreur: string | null; cout: number | null; duree_ms: number | null; recu_le: string;
  sources: { id: number; url: string; domaine: string; titre: string; citee: number; numero: number | null }[];
};
export function lireReponse(projet: number, id: number): ReponseLue | undefined {
  const [r] = tous<Omit<ReponseLue, 'sources' | 'requetes' | 'recherche_web'> & { requetes: string; recherche_web: number }>(
    `SELECT r.id, r.prompt_id, p.texte prompt, r.type, r.lancement_id, r.moteur, r.modele, r.repetition, r.statut, r.texte, r.requetes, r.recherche_web, r.erreur, r.cout, r.duree_ms, r.recu_le
     FROM reponses r JOIN prompts p ON p.id = r.prompt_id WHERE r.projet_id = ? AND r.id = ? AND r.statut IN ('ok','erreur')`, projet, id);
  return r && {
    ...r, requetes: JSON.parse(r.requetes) as string[], recherche_web: Boolean(r.recherche_web),
    sources: tous('SELECT id, url, domaine, titre, citee, numero FROM sources WHERE reponse_id = ? ORDER BY citee DESC, numero IS NULL, numero, id', id),
  };
}
