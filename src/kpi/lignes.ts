// Charge les réponses valides d'un projet sous la forme attendue par les calculs.
import { tous } from '@/base/connexion';
import { listerMarques, listerPrompts } from '@/base/donnees';
import { MOTEURS, type Moteur, type TypePrompt } from '@/base/types';
import { appartientA } from '@/analyse/domaines';
import { trouver } from '@/analyse/mentions';
import type { Ligne } from './calcul';

// Jour local de la machine, pas le jour UTC : un lancement à 23 h 30 reste sur sa date.
export function jourLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Quelles mesures lire : celles créées depuis un jour local, ou une seule. Sans borne, tout l'historique.
// Comparer deux périodes ne demande pas les sites de la première : sitesDepuis évite de les lire.
export type Portee = { depuis?: string; sitesDepuis?: string; lancement?: number };
const MESURES = 'SELECT id FROM lancements WHERE projet_id = ? AND cree_le >= ? AND (? = 0 OR id = ?)';
const parametres = (projet: number, { depuis, lancement = 0 }: Portee) => [projet, depuis ? new Date(`${depuis}T00:00:00`).toISOString() : '', lancement, lancement] as const;

// Moteurs déjà interrogés, même hors de la période affichée.
export const moteursVus = (projet: number): Moteur[] => {
  const vus = new Set(tous<{ moteur: string }>("SELECT DISTINCT moteur FROM reponses WHERE projet_id = ? AND statut IN ('ok','erreur')", projet).map((x) => x.moteur));
  return MOTEURS.filter((m) => vus.has(m));
};

// Une réponse compte à la date de sa mesure : un échec relancé trois jours plus tard ne crée pas un nouveau point.
export function chargerLignes(projet: number, portee: Portee = {}): Ligne[] {
  const p = parametres(projet, portee);
  const marques = listerMarques(projet);
  const nommees = new Map(listerPrompts(projet, true).map((p) => [p.id, [...new Set(trouver(p.texte, marques).map((t) => t.id))]]));

  const parReponse = <T extends { reponse_id: number }>(l: T[]) => {
    const g = new Map<number, T[]>();
    for (const x of l) { const t = g.get(x.reponse_id); if (t) t.push(x); else g.set(x.reponse_id, [x]); }
    return g;
  };
  const ment = parReponse(tous<{ reponse_id: number; marque_id: number; rang: number }>(
    `SELECT m.reponse_id, m.marque_id, m.rang FROM reponses r JOIN mentions m ON m.reponse_id = r.id WHERE r.lancement_id IN (${MESURES})`, ...p));
  // Une ligne par réponse, « 1exemple.fr 0autre.fr » : dix fois moins de lignes à faire passer de la base au programme.
  const sour = new Map(tous<{ id: number; vus: string }>(
    `SELECT s.reponse_id id, group_concat(s.citee || s.domaine, ' ') vus FROM reponses r JOIN sources s ON s.reponse_id = r.id WHERE r.lancement_id IN (${MESURES}) GROUP BY s.reponse_id`, ...parametres(projet, { ...portee, depuis: portee.sitesDepuis ?? portee.depuis })).map((x) => [x.id, x.vus]));

  return tous<{ id: number; prompt_id: number; lancement_id: number; repetition: number; type: TypePrompt; moteur: Moteur; modele: string; cree_le: string; recherche_web: number }>(
    `SELECT r.id, r.prompt_id, r.lancement_id, r.repetition, r.type, r.moteur, r.modele, l.cree_le, r.recherche_web FROM lancements l JOIN reponses r ON r.lancement_id = l.id WHERE l.id IN (${MESURES}) AND r.statut = 'ok' ORDER BY l.cree_le, r.id`, ...p)
    .map((r) => {
      const vus = sour.get(r.id)?.split(' ') ?? [];
      const domaines: string[] = [];
      const consultes: string[] = [];
      for (const s of vus) if (s[0] === '1' && !domaines.includes(s.slice(1))) domaines.push(s.slice(1));
      for (const s of vus) if (s[0] === '0' && !domaines.includes(s.slice(1)) && !consultes.includes(s.slice(1))) consultes.push(s.slice(1));
      return {
        id: r.id, prompt_id: r.prompt_id, lancement_id: r.lancement_id, repetition: r.repetition, type: r.type, moteur: r.moteur, modele: r.modele, jour: jourLocal(new Date(r.cree_le)), recherche_web: Boolean(r.recherche_web),
        nommees: nommees.get(r.prompt_id) ?? [],
        mentions: (ment.get(r.id) ?? []).map((m) => ({ marque_id: m.marque_id, rang: m.rang })),
        domaines,
        consultes,
        enSource: marques.filter((m) => domaines.some((d) => appartientA(d, m.domaine))).map((m) => m.id),
      };
    });
}

// La plus courte période de la liste où la marque est nommée au moins `min` fois, sur les questions qui ne la nomment pas.
export function periodeSuffisante(projet: number, marque: number, moteur: Moteur, periodes: { jours: number; du: string }[], min: number): number | undefined {
  const marques = listerMarques(projet);
  const prompts = listerPrompts(projet, true).filter((p) => p.type !== 'marque' && !trouver(p.texte, marques).some((t) => t.id === marque)).map((p) => p.id);
  if (!prompts.length || !periodes.length) return undefined;
  const dates = tous<{ cree_le: string }>(
    `SELECT l.cree_le FROM lancements l JOIN reponses r ON r.lancement_id = l.id JOIN mentions m ON m.reponse_id = r.id
     WHERE l.projet_id = ? AND r.statut = 'ok' AND r.moteur = ? AND m.marque_id = ? AND r.prompt_id IN (${prompts.map(() => '?').join(',')}) ORDER BY l.cree_le DESC LIMIT ?`,
    projet, moteur, marque, ...prompts, min);
  const derniere = dates.length === min ? jourLocal(new Date(dates.at(-1)!.cree_le)) : undefined;
  return derniere === undefined ? undefined : periodes.find((p) => p.du <= derniere)?.jours;
}

// Appels en erreur : jamais dans un taux, mais toujours visibles.
export type Erreur = Pick<Ligne, 'id' | 'prompt_id' | 'lancement_id' | 'repetition' | 'type' | 'moteur' | 'modele' | 'jour'>;
export const chargerErreurs = (projet: number, portee: Portee = {}): Erreur[] =>
  tous<Omit<Erreur, 'jour'> & { cree_le: string }>(
    `SELECT r.id, r.prompt_id, r.lancement_id, r.repetition, r.type, r.moteur, r.modele, l.cree_le FROM lancements l JOIN reponses r ON r.lancement_id = l.id WHERE l.id IN (${MESURES}) AND r.statut = 'erreur' ORDER BY l.cree_le, r.id`, ...parametres(projet, portee))
    .map(({ cree_le, ...r }) => ({ ...r, jour: jourLocal(new Date(cree_le)) }));
