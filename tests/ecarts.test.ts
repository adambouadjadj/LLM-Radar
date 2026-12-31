// « Ce qui a bougé » et « Qui est cité, prompt par prompt ».
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrir, utiliserBase } from '@/base/connexion';
import type { Prompt } from '@/base/types';
import { lireFiltre } from '@/composants/adresse';
import { creerDemo } from '@/generation/demo';
import { evolution, type Ligne } from '@/kpi/calcul';
import { comparerPeriodes, croiser } from '@/kpi/ecarts';
import { filtrer, type Filtre } from '@/kpi/filtre';
import { tauxDifferents } from '@/kpi/stats';
import { vue } from '@/kpi/vue';

beforeEach(() => utiliserBase(ouvrir(':memory:')));

let n = 0;
// La marque suivie est la 1.
const fois = (k: number, marques: number[], x: Partial<Ligne> = {}): Ligne[] => Array.from({ length: k }, () => ({
  id: ++n, prompt_id: 1, lancement_id: 1, repetition: 1, type: 'info', moteur: 'openai', modele: 'm', jour: '2026-12-01', recherche_web: true, nommees: [], domaines: [], consultes: [], enSource: [],
  mentions: marques.map((marque_id, i) => ({ marque_id, rang: i + 1 })), ...x,
}));

describe('ce qui a bougé', () => {
  it('donne le même verdict par moteur et par prompt sur un seul couple commun', () => {
    for (const [a, b, oui] of [[1, 12, 12], [4, 4, 4], [4, 4, 3], [12, 3, 3], [12, 12, 6]] as const) {
      const avant = [...fois(a, []), ...fois(40, [1], { modele: 'ancien' })];
      const apres = [...fois(oui, [1]), ...fois(b - oui, []), ...fois(40, [], { prompt_id: 2 })];
      const detail = comparerPeriodes(avant, apres, 1);
      expect(evolution(avant, apres, 1)).toMatchObject({ net: detail.nets.length === 1, tropPeu: detail.tropPeu === 1 });
    }
  });
  it('écarte le douzième couple trop fragile sans diluer les onze autres', () => {
    const onze = (marques: number[]) => Array.from({ length: 11 }, (_, i) => fois(4, marques, { prompt_id: i + 1 })).flat();
    const avant = [...onze([]), ...fois(3, [1], { prompt_id: 12 })];
    const apres = [...onze([1]), ...fois(20, [], { prompt_id: 12 })];
    expect(evolution(avant, apres, 1)).toMatchObject({ points: 1, net: true, tropPeu: false, ecartes: 1 });
    expect(evolution(apres, avant, 1)).toMatchObject({ points: -1, net: true, tropPeu: false, ecartes: 1 });
    expect(comparerPeriodes(avant, apres, 1)).toMatchObject({ comparaisons: 11, tropPeu: 1 });
  });
  it('conserve le test de Fisher quand un seul couple reste comparable', () => {
    const avant = [...fois(4, []), ...fois(3, [], { modele: 'ancien' })];
    const apres = [...fois(3, [1]), ...fois(1, []), ...fois(4, [1], { modele: 'ancien' })];
    expect(evolution(avant, apres, 1)).toMatchObject({ points: 0.75, net: false, tropPeu: false, ecartes: 1 });
  });
  it('suit le test exact de Fisher', () => {
    const t = (a: number, na: number, b: number, nb: number) => tauxDifferents({ oui: a, n: na }, { oui: b, n: nb });
    // 0 sur 3 contre 3 sur 3 : p = 0,1. 0 sur 4 contre 4 sur 4 : p = 0,029.
    expect([t(0, 3, 3, 3), t(0, 4, 4, 4), t(4, 4, 0, 4), t(2, 12, 7, 12), t(1, 12, 7, 12), t(5, 9, 5, 9), t(0, 0, 3, 3)]).toEqual([false, true, true, false, true, false, false]);
    expect(t(900, 2000, 1100, 2000)).toBe(true);
  });
  it('ne liste que les écarts nets, du plus grand au plus petit', () => {
    const p = (prompt_id: number) => ({ prompt_id });
    const avant = [...fois(12, []), ...fois(12, [1], p(2)), ...fois(6, [1], p(3)), ...fois(6, [], p(3))];
    const apres = [...fois(7, [1]), ...fois(5, []), ...fois(12, [], p(2)), ...fois(7, [1], p(3)), ...fois(5, [], p(3))];
    const r = comparerPeriodes(avant, apres, 1);
    expect(r).toMatchObject({ comparaisons: 3, tropPeu: 0 });
    expect(r.nets.map((x) => [x.prompt_id, Math.round(x.ecart.points * 100)])).toEqual([[2, -100], [1, 58]]);
  });
  it('ne compare que le même prompt, sur le même modèle', () => {
    expect(comparerPeriodes(fois(12, []), fois(12, [1], { modele: 'neuf' }), 1).comparaisons).toBe(0);
    expect(comparerPeriodes(fois(12, []), fois(12, [1], { moteur: 'perplexity' }), 1).comparaisons).toBe(0);
    expect(comparerPeriodes(fois(12, []), fois(12, [1], { prompt_id: 2 }), 1).comparaisons).toBe(0);
  });
  it('écarte les prompts qui nomment la marque', () => {
    for (const x of [{ type: 'marque' as const }, { nommees: [1] }]) expect(comparerPeriodes(fois(12, [], x), fois(12, [1], x), 1).comparaisons).toBe(0);
  });
  it('dit quand il y a trop peu de réponses', () => {
    expect(comparerPeriodes(fois(3, []), fois(3, [1]), 1)).toEqual({ comparaisons: 0, tropPeu: 1, nets: [] });
    // Le test exact seul laisserait passer ces cas.
    for (const [a, b] of [[2, 5], [3, 5], [5, 3]] as const) expect(comparerPeriodes(fois(a, []), fois(b, [1]), 1)).toMatchObject({ tropPeu: 1, nets: [] });
    expect(comparerPeriodes(fois(4, []), fois(4, [1]), 1).nets).toHaveLength(1);
  });
});

it('filtre aussi les erreurs par modèle', () => {
  const erreur = (id: number, modele: string) => ({ id, prompt_id: 1, lancement_id: 1, repetition: 1, type: 'info' as const, moteur: 'openai' as const, modele, jour: '2026-12-01' });
  const lire = (f: Filtre) => filtrer([...fois(2, [1]), ...fois(1, [1], { modele: 'neuf' })], [erreur(900, 'm'), erreur(901, 'neuf')], 1, f);
  expect(lire({ etat: 'erreur', modele: 'neuf' }).map((x) => x.id)).toEqual([901]);
  expect(lire({ modele: 'm' })).toHaveLength(3);
  expect(lire({ etat: 'valide', modele: 'm' })).toHaveLength(2);
});

describe('qui est cité, prompt par prompt', () => {
  const lire = (l: Ligne[], marques = [1, 2, 3]) => croiser([...new Set(l.map((x) => x.prompt_id))].map((id) => ({ prompt: { id } as Prompt, lignes: l.filter((x) => x.prompt_id === id) })), 'openai', marques, 1);
  it('compte chaque marque et mesure l écart face à la plus citée', () => {
    const [r] = lire([...fois(8, [2]), ...fois(2, [1, 2]), ...fois(1, [3]), ...fois(9, [2], { moteur: 'gemini' })]);
    expect(r!.cases.map((c) => [c.oui, c.n])).toEqual([[2, 11], [10, 11], [1, 11]]);
    expect(r!.sansVous).toBe(9);
    expect(r!.ecart).toMatchObject({ net: true, face: [2] });
    expect(r!.ecart!.points).toBeCloseTo(-8 / 11);
  });
  it('dit dans la marge avec peu de réponses, et gère les égalités', () => {
    expect(lire(fois(3, [2]))[0]!.ecart).toMatchObject({ net: false, face: [2] });
    expect(lire(fois(3, [2, 3]))[0]!.ecart).toMatchObject({ face: [2, 3] });
    expect(lire(fois(6, [1]))[0]!.ecart).toEqual({ points: 1, net: true, face: [] });
  });
  it('ne juge pas une marque sur un prompt qui la nomme', () => {
    const l = lire([...fois(6, [2], { nommees: [2], type: 'concurrent' }), ...fois(6, [1], { prompt_id: 2 }), ...fois(6, [2], { prompt_id: 3 }), ...fois(6, [1], { prompt_id: 4, type: 'marque', nommees: [1] })]);
    expect(l.map((x) => [x.prompt.id, x.ecart?.points ?? null])).toEqual([[3, -1], [1, 0], [2, 1]]);
    expect(l.map((x) => x.sansVous)).toEqual([6, 0, 0]);
    expect(l[1]!.cases.map((c) => c.soufflee)).toEqual([false, true, false]);
  });
  it('ne donne pas d écart quand le prompt nomme la marque suivie ou tous les concurrents', () => {
    for (const nommees of [[1], [2, 3]]) expect(lire(fois(6, [2], { nommees }))[0]).toMatchObject({ ecart: null, sansVous: null });
  });
  it('ouvre exactement les réponses comptées, sur toute la démo', () => {
    // Date fixe : les réponses de la démo dépendent du jour.
    const jour = new Date(2027, 0, 15, 12);
    const projet = creerDemo(jour);
    const v = vue(projet, 30, jour);
    // Comme à l'écran : le filtre passe par l'adresse.
    const compte = (f: Filtre) => filtrer(v.lignes, v.erreurs, v.cible.id, lireFiltre(Object.fromEntries(Object.entries(f).map(([k, x]) => [k, String(x)])))).length;
    for (const moteur of ['openai', 'perplexity', 'gemini'] as const) {
      const l = croiser(v.prompts, moteur, v.marques.map((m) => m.id), v.cible.id);
      expect(l).toHaveLength(10);
      expect(l.filter((x) => x.nommees.length)).toHaveLength(2);
      for (const x of l) if (x.sansVous !== null) expect(compte({ moteur, prompt: x.prompt.id, etat: 'sans-vous' })).toBe(x.sansVous);
      for (const x of l) for (const c of x.cases) {
        expect(compte({ moteur, prompt: x.prompt.id, marque: c.marque_id, etat: 'citee' })).toBe(c.oui);
        expect(compte({ moteur, prompt: x.prompt.id, etat: 'valide' })).toBe(c.n);
      }
    }
    const b = comparerPeriodes(v.avant, v.lignes, v.cible.id);
    expect(b.comparaisons).toBe(30);
    expect(b.nets.length).toBeGreaterThan(0);
    for (const x of b.nets) {
      const ici = { moteur: x.moteur, modele: x.modele, prompt: x.prompt_id };
      expect([compte({ ...ici, etat: 'citee' }), compte({ ...ici, etat: 'valide' })]).toEqual([x.apres.oui, x.apres.n]);
    }
  });
});
