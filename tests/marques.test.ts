// Rang parmi les marques suivies et évolution jour par jour.
import { describe, expect, it } from 'vitest';
import { phraseRang } from '@/composants/format';
import { avantage, classer, duel, noter, parJour, partDeVoix, type Ligne } from '@/kpi/calcul';
import { partageNet } from '@/kpi/stats';

let n = 0;
// Une réponse qui nomme ces marques, dans cet ordre. La marque suivie est la 1.
const r = (rangs: number[], x: Partial<Ligne> = {}): Ligne => ({
  id: ++n, prompt_id: 1, lancement_id: 1, repetition: 1, type: 'info', moteur: 'openai', modele: 'm', jour: '2026-12-01', recherche_web: true, nommees: [], domaines: [], consultes: [], enSource: [],
  mentions: rangs.map((marque_id, i) => ({ marque_id, rang: i + 1 })), ...x,
});
const fois = (k: number, rangs: number[], x?: Partial<Ligne>) => Array.from({ length: k }, () => r(rangs, x));
const dit = (l: Ligne[], marques = [1, 2, 3]) => { const c = classer(l, marques, 1); return c && phraseRang(c, (id) => 'ABC'[id - 1]!).replace(' marques suivies', ''); };

describe('rang', () => {
  it('dit parmi qui il classe', () => {
    expect(phraseRang(classer(fois(6, [1]), [1, 2], 1)!, () => 'B')).toBe('1re sur 2 marques suivies, devant B');
  });
  it('demande six citations contre zéro pour un écart net', () => {
    expect([[4, 0], [5, 0], [6, 0], [0, 6], [7, 1], [8, 1], [3, 3]].map(([a, b]) => partageNet(a!, b!))).toEqual([false, false, true, true, false, true, false]);
    // Grands nombres : 0,5 puissance 4 000 vaut zéro pour l'ordinateur, le calcul doit tenir quand même.
    expect(partageNet(2100, 1900)).toBe(true);
    expect(partageNet(2030, 1970)).toBe(false);
    expect(dit(fois(4, [1]))).toBe('1re sur 3, proche de B et C');
    expect(dit(fois(6, [1]))).toBe('1re sur 3, devant B et C');
  });
  it('dit derrière ou devant quand l\'écart est net', () => {
    expect(dit([...fois(20, [2]), ...fois(5, [1])])).toBe('2e sur 3, derrière B');
    expect(dit([...fois(20, [1]), ...fois(5, [2])])).toBe('1re sur 3, devant B');
  });
  it('dit proche de quand l\'écart tient dans la marge', () => {
    expect(dit([...fois(3, [2]), ...fois(2, [1])])).toBe('2e sur 3, proche de B');
    // Trois réponses ne suffisent pas, même si elles vont toutes dans le même sens.
    expect(dit(fois(3, [1]))).toBe('1re sur 3, proche de B et C');
  });
  it('ne donne pas de rang à une marque jamais citée', () => {
    expect(phraseRang(classer(fois(12, [2]), [1, 2, 3], 1)!, () => 'B')).toBe('Jamais cité sur les 12 réponses');
  });
  it('compare dans les mêmes réponses', () => {
    // 60 % contre 50 % : intervalles séparés très mêlés, mais B est toujours citée quand A l'est.
    expect(dit([...fois(50, [1, 2]), ...fois(10, [2]), ...fois(40, [])])).toBe('2e sur 3, derrière B');
  });
  it('gère les égalités', () => {
    expect(dit(fois(4, [1, 2]))).toBe('1re sur 3, à égalité avec B');
    expect(dit(fois(4, [3, 2, 1]))).toBe('1re sur 3, à égalité avec B et C');
    expect(dit([...fois(9, [2, 3]), ...fois(1, [1])])).toBe('3e sur 3, derrière B et C');
    expect(dit(fois(9, [2]))).toBe('Jamais cité sur les 9 réponses');
  });
  it('se tait sans concurrent ou sans citation, et laisse de côté une marque nommée partout', () => {
    expect(dit(fois(4, [1]), [1])).toBeNull();
    expect(dit(fois(4, []))).toBeNull();
    expect(dit(fois(4, [1], { nommees: [2] }), [1, 2])).toBeNull();
    expect(dit(fois(4, [1], { nommees: [2] }))).toBe('1re sur 2, proche de C');
  });
});

describe('évolution face aux autres', () => {
  const j = (jour: string, prompt_id: number, modele = 'm') => ({ jour, prompt_id, modele });
  const jour = (i: number) => `2026-12-${String(i).padStart(2, '0')}`;
  // Une mesure complète d'une répétition, sauf les prompts en erreur ce jour-là.
  const mesure = (i: number, prompts: number[], erreurs: number[] = [], modele = 'm') => prompts.filter((p) => !erreurs.includes(p)).map((p) => r([p % 2 ? 1 : 2], j(jour(i), p, modele)));
  const huit = [1, 2, 3, 4, 5, 6, 7, 8];
  it('pèse chaque prompt autant, quel que soit son nombre de réponses', () => {
    const { points } = parJour([...fois(3, [1, 2], j(jour(1), 1)), r([2], j(jour(1), 2))], [1, 2]);
    expect(points[0]!.marques[1]).toEqual({ presence: 0.5, part: 1 / 3, position: 1 });
    expect(points[0]!.marques[2]).toMatchObject({ presence: 1, position: 1.5 });
  });
  it('ne fond pas avec une répétition et une erreur par jour', () => {
    const t = parJour(huit.flatMap((i) => mesure(i, huit, [i])), [1, 2]);
    expect(t).toMatchObject({ prompts: 8, ecartes: 0 });
    expect(t.points.map((p) => p.prompts)).toEqual(Array(8).fill(7));
    // Rien n'a changé dans les réponses : la courbe reste plate.
    for (const p of t.points) expect(p.marques[1]!.presence).toBeCloseTo(0.5);
    // Trois prompts seulement : une erreur en laisse deux, le jour reste.
    expect(parJour([1, 2, 3].flatMap((i) => mesure(i, [1, 2, 3], [i])), [1, 2])).toMatchObject({ prompts: 3, ecartes: 0 });
  });
  it('écarte un dernier jour partiel sans toucher aux autres', () => {
    const complets = [1, 2, 3].flatMap((i) => mesure(i, huit));
    const t = parJour([...complets, ...mesure(4, [1])], [1, 2]);
    expect(t).toMatchObject({ prompts: 8, ecartes: 1 });
    expect(t.points).toEqual(parJour(complets, [1, 2]).points);
  });
  it('reste plate quand des prompts sont ajoutés à mi-période', () => {
    // La marque 1 n'est citée que par les quatre prompts ajoutés au quatrième jour.
    const cite = (p: number) => (p > 8 ? [1] : [2]);
    const t = parJour([1, 2, 3, 4, 5, 6].flatMap((i) => [...huit, ...(i > 3 ? [9, 10, 11, 12] : [])].map((p) => r(cite(p), j(jour(i), p)))), [1, 2]);
    expect(t).toMatchObject({ prompts: 12, ecartes: 0 });
    expect(t.points.map((p) => p.prompts)).toEqual([8, 8, 8, 12, 12, 12]);
    for (const p of t.points) expect(p.marques[1]!.presence).toBeCloseTo(1 / 3);
  });
  it('reste plate quand les seuls prompts qui citent la marque sont en erreur', () => {
    const neuf = [...huit, 9];
    const t = parJour([1, 2, 3, 4].flatMap((i) => neuf.filter((p) => i !== 3 || p > 3).map((p) => r(p <= 3 ? [2, 1] : [2], j(jour(i), p)))), [1, 2]);
    expect(t).toMatchObject({ prompts: 9, ecartes: 0 });
    expect(t.points.map((p) => p.prompts)).toEqual([9, 9, 6, 9]);
    for (const p of t.points) {
      expect(p.marques[1]!.presence).toBeCloseTo(1 / 3);
      expect(p.marques[1]!.part).toBeCloseTo(1 / 4);
      expect(p.marques[1]!.position).toBeCloseTo(2);
    }
  });
  it('garde une vraie variation', () => {
    const t = parJour([1, 2, 3, 4].flatMap((i) => huit.map((p) => r(i > 2 && p <= 4 ? [1] : [2], j(jour(i), p)))), [1, 2]);
    expect(t.points.map((p) => p.marques[1]!.presence)).toEqual([0, 0, 0.5, 0.5]);
  });
  it('ne compte pas un prompt ajouté récemment', () => {
    const t = parJour([1, 2, 3].flatMap((i) => mesure(i, i === 3 ? [1, 2, 9] : [1, 2])), [1, 2]);
    expect(t.points.map((p) => p.prompts)).toEqual([2, 2, 2]);
    expect(t.points[2]!.marques[1]!.presence).toBe(0.5);
  });
  it('repart des jours récents si les prompts ou le modèle ont changé', () => {
    const avant = [1, 2, 3].flatMap((i) => mesure(i, [1, 2]));
    expect(parJour([...avant, ...[4, 5, 6].flatMap((i) => mesure(i, [3, 4]))], [1, 2])).toMatchObject({ prompts: 2, ecartes: 3, points: [{ jour: jour(4) }, { jour: jour(5) }, { jour: jour(6) }] });
    expect(parJour([...avant, ...mesure(4, [1, 2], [], 'neuf')], [1, 2])).toMatchObject({ prompts: 2, ecartes: 3, points: [{ jour: jour(4) }] });
  });
  it('ne lit une marque que sur les prompts qui ne la nomment pas', () => {
    const t = parJour([r([2, 1], { nommees: [2] }), r([2], { prompt_id: 2 })], [1, 2]);
    expect(t.prompts).toBe(2);
    expect(t.points[0]!.marques).toEqual({ 1: { presence: 0.5, part: 1 / 3, position: 1 }, 2: { presence: 1, part: 2 / 3, position: 1 } });
    expect(parJour([r([1], { nommees: [1] })], [1, 2]).points[0]!.marques[1]).toEqual({ presence: null, part: null, position: null });
  });
});

describe('une question qui nomme une marque ne l avantage pas', () => {
  // Trois marques citées pareil aux questions générales, puis « Alternative à B ? » où B revient toujours en premier.
  const generales = [...fois(5, [1]), ...fois(5, [2]), ...fois(5, [3])];
  const alternative = (k: number, reste: number[]) => fois(k, [2, ...reste], { prompt_id: 2, nommees: [2] });
  it('B garde exactement ses chiffres, quel que soit le nombre de ces questions', () => {
    const avec = [...generales, ...alternative(40, [])];
    const b = (l: Ligne[]) => partDeVoix(l, [1, 2, 3]).find((x) => x.marque_id === 2)!;
    expect(b(avec).presence).toEqual(b(generales).presence);
    expect(noter(avec, 2)).toEqual(noter(generales, 2));
  });
  it('B ne perd pas de part de voix parce qu elle est jugée sur moins de réponses', () => {
    // Un tiers de présence pour chacune, partout : trois parts égales, malgré des bases de 15, 15 et 30.
    const l = [...generales, ...fois(5, [2, 1], { nommees: [2] }), ...fois(5, [2, 3], { nommees: [2] }), ...fois(5, [2], { nommees: [2] })];
    for (const x of partDeVoix(l, [1, 2, 3])) expect(x.part).toBeCloseTo(1 / 3);
    expect(dit(l)).toBe('1re sur 3, à égalité avec B et C');
  });
  it('la marque proposée à la place de B est première, pas deuxième', () => {
    expect(noter(alternative(10, [1, 3]), 1)).toMatchObject({ note: 100, places: [10, 0, 0, 0] });
    expect(noter(alternative(10, [1, 3]), 3)).toMatchObject({ note: 75 });
  });
  it('le face à face ignore les questions qui nomment l une des deux', () => {
    const l = [...generales, ...alternative(30, [1])];
    expect(avantage(l, 1, 2)).toBe(0);
    expect(duel(l, 1, 2).n).toBe(0);
    expect(avantage(l, 1, 3)).toBe(1);
    // Plus haut en taux, mais seulement grâce aux questions qui nomment B : proche, pas devant.
    expect(dit(l, [1, 2])).toBe('1re sur 2, proche de B');
  });
});
