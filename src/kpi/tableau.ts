// Ce que le dashboard ajoute aux KPI : quoi regarder en premier, et ce que les moteurs ont en commun. Aucune lecture de base ici.
import type { Moteur } from '@/base/types';
import { grouper, neutres, nonSoufflee, organiques, presence, type Ligne } from './calcul';
import { comparerPeriodes, croiser, type Bouge, type Croise } from './ecarts';
import { baseSources, classerSources, manques, type LigneSource } from './sources';
import type { Taux } from './stats';
import type { Mesure, Vue } from './vue';

const MIN_SOURCE = 5; // réponses. En dessous, la source peut n'être là que par hasard

export type Pistes = {
  bouge: Bouge | null;
  retard: { moteur: Moteur; ligne: Croise } | null;
  source: { moteur: Moteur; ligne: LigneSource } | null;
  comparaisons: number; // écarts testés pour trouver les deux premières pistes
};

// Trois pistes au plus : le plus grand écart avec la période d'avant, le plus grand retard sur un concurrent, la source où la marque manque le plus.
// Une piste absente n'est pas remplacée par une autre moins sûre.
export function pistes(v: Pick<Vue, 'lignes' | 'avant' | 'prompts' | 'marques' | 'cible'>, moteurs: Moteur[]): Pistes {
  const garde = (l: Ligne[]) => l.filter((x) => moteurs.includes(x.moteur));
  const lignes = garde(v.lignes);
  const periodes = comparerPeriodes(garde(v.avant), lignes, v.cible.id);
  const croises = moteurs.flatMap((moteur) => croiser(v.prompts, moteur, v.marques.map((m) => m.id), v.cible.id).map((ligne) => ({ moteur, ligne })));
  const retards = croises.filter((x) => x.ligne.ecart?.net && x.ligne.ecart.points < 0).sort((a, b) => a.ligne.ecart!.points - b.ligne.ecart!.points);
  const parMoteur = grouper(baseSources(lignes, v.cible.id), (x) => x.moteur);
  const sources = moteurs.flatMap((moteur) => {
    const ligne = manques(classerSources(parMoteur.get(moteur) ?? [], new Map(), v.marques, v.cible.id, 'domaines'))[0];
    return ligne && ligne.sansVous >= MIN_SOURCE ? [{ moteur, ligne }] : [];
  }).sort((a, b) => b.ligne.sansVous - a.ligne.sansVous);
  return {
    bouge: periodes.nets[0] ?? null, retard: retards[0] ?? null, source: sources[0] ?? null,
    comparaisons: periodes.comparaisons + croises.filter((x) => x.ligne.ecart).length,
  };
}

// Combien de moteurs citent un domaine dans au moins une réponse sur dix. On compte des moteurs, jamais des réponses de moteurs différents.
const PART_MIN = 0.1;
export type Partage = { domaine: string; moteurs: number; detail: { moteur: Moteur; oui: number; n: number }[] };
export function partages(ms: Pick<Mesure, 'moteur' | 'domaines' | 'presence'>[]): Partage[] {
  const g = new Map<string, Partage>();
  for (const m of ms) for (const { domaine, reponses } of m.presence ? m.domaines : []) {
    const p = g.get(domaine) ?? { domaine, moteurs: 0, detail: [] };
    p.detail.push({ moteur: m.moteur, oui: reponses, n: m.presence!.n });
    if (reponses / m.presence!.n >= PART_MIN) p.moteurs++;
    g.set(domaine, p);
  }
  // À égalité, celui qui revient le plus souvent chez un même moteur.
  const plus = (p: Partage) => Math.max(...p.detail.map((d) => d.oui / d.n));
  return [...g.values()].filter((p) => p.moteurs > 0).sort((a, b) => b.moteurs - a.moteurs || plus(b) - plus(a) || a.domaine.localeCompare(b.domaine));
}

// La marque et un concurrent, jour par jour. Les prompts neutres sont le seul terrain égal pour les deux.
// Sans concurrent, ou sans prompt neutre, il reste la marque seule sur ses réponses organiques.
export type PointDuel = { jour: string; vous: Taux; lui: Taux | null };
export function duelParJour(lignes: Ligne[], cible: number, rival?: number): { points: PointDuel[]; neutre: boolean } {
  const l = organiques(lignes);
  const libres = neutres(l);
  const neutre = rival !== undefined && libres.length > 0;
  const base = neutre ? libres : nonSoufflee(l, cible);
  const points = [...grouper(base, (x) => x.jour)].map(([jour, x]) => ({ jour, vous: presence(x, cible)!, lui: neutre ? presence(x, rival) : null }));
  return { points: points.sort((a, b) => (a.jour < b.jour ? -1 : 1)), neutre };
}
