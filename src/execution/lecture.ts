// Lectures sur les lancements, pour l'historique et l'avancement.
import { executer, tous, un } from '@/base/connexion';
import { MOTEURS, type Lancement, type Moteur } from '@/base/types';
import type { Echec } from '@/moteurs/causes';
import { PARALLELE } from './lancements';

export type Bilan = Lancement & {
  total: number; valides: number; erreurs: number; annulees: number; restantes: number; recues: number;
  prompts: number; repetitions: number; cout: number | null; coutIncomplet: number; moteurs: Moteur[];
};

function bilans(projet: number, selection: string, limite: number): Bilan[] {
  return tous<Omit<Bilan, 'moteurs' | 'recues'> & { moteurs: string }>(
    `SELECT l.*, count(r.id) total, sum(r.statut='ok') valides, sum(r.statut='erreur') erreurs, sum(r.statut='annule') annulees,
       sum(r.statut IN ('attente','en_cours')) restantes, count(DISTINCT r.prompt_id) prompts, max(r.repetition) repetitions,
       CASE WHEN count(r.cout) + l.cout_echecs > 0 THEN total(r.cout) + l.cout_echecs END cout,
       l.cout_incertain OR max(r.cout IS NULL AND (r.statut IN ('ok','erreur') OR r.duree_ms IS NOT NULL)) coutIncomplet,
       group_concat(DISTINCT r.moteur) moteurs
     FROM lancements l JOIN reponses r ON r.lancement_id = l.id
     WHERE l.id IN (SELECT id FROM lancements WHERE projet_id = ? ${selection} LIMIT ?) GROUP BY l.id ORDER BY l.id DESC`, projet, limite)
    .map((l) => ({ ...l, moteurs: MOTEURS.filter((m) => l.moteurs.split(',').includes(m)), recues: l.total - l.restantes }));
}

export const listerLancements = (projet: number, limite = 30) => bilans(projet, 'ORDER BY id DESC', limite);
// Les reprises restent accessibles indépendamment de la fenêtre d'historique.
export const interruptions = (projet: number) => bilans(projet, "AND statut='interrompu'", -1);
export const mesureActive = (projet: number) => bilans(projet,
  "AND statut IN ('en_cours','interrompu') ORDER BY statut='en_cours' DESC, id DESC", 1)[0];
// Une reprise peut finir aujourd'hui, bien après la dernière mesure créée.
export const derniereFin = (projet: number) => bilans(projet,
  "AND statut IN ('termine','annule') ORDER BY termine_le DESC, id DESC", 1)[0];

// Fin de mesure pas encore vue : la dernière de chaque projet, celle du projet ouvert d'abord.
export function finNonVue(projet?: number): Bilan | undefined {
  const l = un<{ id: number; projet_id: number }>(
    `SELECT id, projet_id FROM lancements l WHERE vue=0 AND origine<>'demo' AND statut IN ('termine','annule') AND id=(SELECT max(id) FROM lancements WHERE projet_id=l.projet_id)
     ORDER BY projet_id=? DESC, termine_le DESC LIMIT 1`, projet ?? 0);
  return l && listerLancements(l.projet_id, 1)[0];
}

// termine : la fin annoncée à l'écran. Si la mesure a été relancée entre-temps, sa nouvelle fin sera annoncée.
export const marquerVue = (id: number, termine: string) => executer('UPDATE lancements SET vue=1 WHERE id=? AND termine_le=?', id, termine);

export const mesureQuelquePart = () => Boolean(un("SELECT 1 FROM lancements WHERE statut='en_cours' LIMIT 1"));

export const listerEchecs = (lancement: number) => tous<Echec>(
  "SELECT moteur, erreur, count(*) n FROM reponses WHERE lancement_id=? AND statut='erreur' GROUP BY moteur, erreur ORDER BY moteur", lancement);

// Tant qu'aucune réponse n'est arrivée, le projet est encore en création.
export const aDesReponses = (projet: number) => Boolean(un("SELECT 1 FROM reponses WHERE projet_id=? AND statut='ok' LIMIT 1", projet));

// Date de la dernière mesure qui a rendu quelque chose, pour dire où la retrouver quand la période est vide.
export const derniereMesure = (projet: number) => un<{ cree_le: string }>(
  "SELECT max(l.cree_le) cree_le FROM lancements l WHERE l.projet_id=? AND EXISTS (SELECT 1 FROM reponses r WHERE r.lancement_id=l.id AND r.statut IN ('ok','erreur'))", projet)?.cree_le ?? null;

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
