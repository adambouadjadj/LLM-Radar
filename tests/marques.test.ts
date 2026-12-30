// Rang parmi les marques suivies et évolution jour par jour.
import { describe, expect, it } from 'vitest';
import { phraseRang } from '@/composants/format';
import { classer, parJour, type Ligne } from '@/kpi/calcul';

let n = 0;
// Une réponse qui nomme ces marques, dans cet ordre. La marque suivie est la 1.
const r = (rangs: number[], x: Partial<Ligne> = {}): Ligne => ({
  id: ++n, prompt_id: 1, lancement_id: 1, repetition: 1, type: 'info', moteur: 'openai', modele: 'm', jour: '2026-12-01', recherche_web: true, nommees: [], domaines: [], siteCite: false,
  mentions: rangs.map((marque_id, i) => ({ marque_id, rang: i + 1 })), ...x,
});
const fois = (k: number, rangs: number[], x?: Partial<Ligne>) => Array.from({ length: k }, () => r(rangs, x));
const dit = (l: Ligne[], marques = [1, 2, 3]) => { const c = classer(l, marques, 1); return c && phraseRang(c, (id) => 'ABC'[id - 1]!); };

describe('rang', () => {
  it('dit derrière ou devant quand l\'écart est net', () => {
    expect(dit([...fois(20, [2]), ...fois(5, [1])])).toBe('2e sur 3, derrière B');
    expect(dit([...fois(20, [1]), ...fois(5, [2])])).toBe('1re sur 3, devant B');
  });
  it('dit proche de quand l\'écart tient dans la marge', () => {
    expect(dit([...fois(3, [2]), ...fois(2, [1])])).toBe('2e sur 3, proche de B');
    // Trois réponses ne suffisent pas, même si elles vont toutes dans le même sens.
    expect(dit(fois(3, [1]))).toBe('1re sur 3, proche de B et C');
  });
  it('compare dans les mêmes réponses', () => {
    // 60 % contre 50 % : intervalles séparés très mêlés, mais B est toujours citée quand A l'est.
    expect(dit([...fois(50, [1, 2]), ...fois(10, [2]), ...fois(40, [])])).toBe('2e sur 3, derrière B');
  });
  it('gère les égalités', () => {
    expect(dit(fois(4, [1, 2]))).toBe('1re sur 3, à égalité avec B');
    expect(dit(fois(4, [3, 2, 1]))).toBe('1re sur 3, à égalité avec B et C');
    expect(dit([...fois(9, [2, 3]), ...fois(1, [1])])).toBe('3e sur 3, derrière B et C');
    expect(dit(fois(9, [2]))).toBe('2e sur 3, à égalité avec C');
  });
  it('se tait sans concurrent, sans citation ou sans prompt neutre', () => {
    expect(dit(fois(4, [1]), [1])).toBeNull();
    expect(dit(fois(4, []))).toBeNull();
    expect(dit(fois(4, [1], { nommees: [2] }))).toBeNull();
  });
});

describe('évolution face aux autres', () => {
  const j = (jour: string, prompt_id: number, modele = 'm') => ({ jour, prompt_id, modele });
  it('garde les prompts communs, à poids égal', () => {
    const { points, prompts } = parJour([
      r([1], j('2026-12-01', 1)), r([2], j('2026-12-01', 2)), r([2], j('2026-12-01', 3)),
      ...fois(3, [1, 2], j('2026-12-02', 1)), r([2], j('2026-12-02', 2)),
    ], [1, 2]);
    expect(prompts).toBe(2);
    expect(points.map((p) => p.jour)).toEqual(['2026-12-01', '2026-12-02']);
    expect(points[0]!.marques[1]).toEqual({ presence: 0.5, part: 0.5, position: 1 });
    // Le premier prompt a trois réponses, le second une : ils pèsent pourtant autant.
    expect(points[1]!.marques[1]!.presence).toBe(0.5);
    expect(points[1]!.marques[2]).toMatchObject({ presence: 1, position: 1.5 });
  });
  it('écarte un jour sans assez de couples communs, dont un changement de modèle', () => {
    const t = parJour([r([1], j('2026-12-01', 1, 'ancien')), r([1], j('2026-12-02', 1)), r([], j('2026-12-03', 1))], [1, 2]);
    expect(t).toMatchObject({ ecartes: 1, prompts: 1 });
    expect(t.points.at(-1)!.marques[1]).toEqual({ presence: 0, part: null, position: null });
  });
  it('reste vide sans prompt neutre', () => expect(parJour([r([1], { nommees: [1] })], [1, 2]).points).toEqual([]));
});
