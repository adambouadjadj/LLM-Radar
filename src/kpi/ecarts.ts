// Ce qui a bougé, et qui est cité prompt par prompt. Calculs purs : aucune lecture de base ici.
import type { Moteur, Prompt } from '@/base/types';
import { avantage, concurrentSansVous, couplesCommuns, ecartPeriodes, nomme, organiques, type Ligne } from './calcul';
import type { Ecart, Taux } from './stats';

export type Bouge = { prompt_id: number; moteur: Moteur; modele: string; avant: Taux; apres: Taux; ecart: Ecart };

// Mêmes couples que l'évolution : un prompt, un modèle, présents dans les deux périodes.
// Pris un par un, ces couples ont peu de réponses. L'intervalle seul y donne jusqu'à 12 % de faux écarts :
// un test exact à 5 % doit confirmer. Un écart net ici l'est donc aussi selon la règle de l'évolution.
export function comparerPeriodes(avant: Ligne[], apres: Ligne[], cible: number): { comparaisons: number; tropPeu: number; nets: Bouge[] } {
  const tous = couplesCommuns(avant, apres, cible);
  const assez = tous.filter((x) => !x.tropPeu).map((x) => ({ ...x, ecart: ecartPeriodes([x]) }));
  return {
    comparaisons: assez.length,
    tropPeu: tous.length - assez.length,
    nets: assez.filter((x) => x.ecart.net).sort((x, y) => Math.abs(y.ecart.points) - Math.abs(x.ecart.points)),
  };
}

export type Case = { marque_id: number; oui: number; n: number; soufflee: boolean };
export type Croise = {
  prompt: Prompt; nommees: number[]; cases: Case[];
  sansVous: number | null; // Un concurrent que la question ne nomme pas est cité, pas la marque. Rien si la question nomme la marque.
  // Face au concurrent le plus cité que la question ne nomme pas, ou à plusieurs à égalité. Aucun si aucun concurrent n'est cité.
  ecart: { points: number; net: boolean; face: number[] } | null;
};

// Un moteur à la fois. Une marque nommée par la question n'y est pas jugée : elle ne peut ni devancer, ni être devancée.
export function croiser(prompts: { prompt: Prompt; lignes: Ligne[] }[], moteur: Moteur, marques: number[], cible: number): Croise[] {
  return prompts.flatMap(({ prompt, lignes }): Croise[] => {
    const l = organiques(lignes).filter((x) => x.moteur === moteur);
    if (!l.length) return [];
    const nommees = l[0]!.nommees;
    const cases = marques.map((id) => ({ marque_id: id, oui: l.filter((x) => nomme(x, id)).length, n: l.length, soufflee: nommees.includes(id) }));
    const autres = cases.filter((c) => c.marque_id !== cible && !c.soufflee);
    if (nommees.includes(cible) || !autres.length) return [{ prompt, nommees, cases, sansVous: null, ecart: null }];
    const haut = Math.max(...autres.map((c) => c.oui));
    const tete = autres.filter((c) => c.oui === haut).map((c) => c.marque_id);
    const moi = cases.find((c) => c.marque_id === cible)!.oui;
    return [{ prompt, nommees, cases, sansVous: l.filter((x) => concurrentSansVous(x, cible)).length, ecart: { points: (moi - haut) / l.length, net: tete.every((id) => avantage(l, cible, id) !== 0), face: haut ? tete : [] } }];
  }).sort((a, b) => (a.ecart && b.ecart ? a.ecart.points - b.ecart.points : Number(!a.ecart) - Number(!b.ecart)));
}
