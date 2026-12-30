import { describe, expect, it } from 'vitest';
import { domainesCites, evolution, partDeVoix, position, presence, siteCite, type Ligne } from '@/kpi/calcul';
import { ecart, wilson } from '@/kpi/stats';
import { bornes, listeJours } from '@/kpi/vue';

let n = 0;
const l = (x: Partial<Ligne> & { rangs?: number[] }): Ligne => ({
  id: ++n, prompt_id: 1, type: 'info', moteur: 'openai', jour: '2026-12-01', recherche_web: true, nommees: [], domaines: [], siteCite: false,
  mentions: (x.rangs ?? []).map((marque_id, i) => ({ marque_id, rang: i + 1 })), ...x,
});

describe('statistiques', () => {
  it('retrouve des intervalles de Wilson connus', () => {
    // 10 sur 20 : 29,9 % à 70,1 %. 0 sur 10 : 0 à 27,8 %.
    expect(wilson(10, 20)!.bas).toBeCloseTo(0.2993, 3);
    expect(wilson(10, 20)!.haut).toBeCloseTo(0.7007, 3);
    expect(wilson(0, 10)!).toMatchObject({ taux: 0, bas: 0 });
    expect(wilson(0, 10)!.haut).toBeCloseTo(0.2775, 3);
    expect(wilson(0, 0)).toBeNull();
  });
  it('retrouve l exemple de Newcombe (56/70 contre 48/80)', () => {
    const e = ecart(wilson(48, 80)!, wilson(56, 70)!);
    expect(e.points).toBeCloseTo(0.2, 6);
    expect(e.bas).toBeCloseTo(0.0524, 3);
    expect(e.haut).toBeCloseTo(0.3339, 3);
    expect(e.net).toBe(true);
  });
});

describe('KPI', () => {
  it('exclut une marque déjà nommée dans le prompt', () => {
    const lignes = [l({ rangs: [2, 1], nommees: [2] }), l({ rangs: [2] }), l({})];
    expect(presence(lignes, 2)).toMatchObject({ oui: 1, n: 2 });
    expect(position(lignes, 1)).toBe(1); // le concurrent soufflé ne prend pas la première place
    expect(partDeVoix(lignes, [1, 2]).map((p) => [p.marque_id, p.reponses, p.part])).toEqual([[1, 1, 0.5], [2, 1, 0.5]]);
  });
  it('compte un domaine une fois par réponse', () => {
    expect(domainesCites([l({ domaines: ['a.fr', 'b.fr'] }), l({ domaines: ['a.fr'] })])).toEqual([{ domaine: 'a.fr', reponses: 2 }, { domaine: 'b.fr', reponses: 1 }]);
  });
  it('ne compte pour le site cité que les réponses avec recherche', () => {
    expect(siteCite([l({ siteCite: true }), l({}), l({ recherche_web: false })])).toMatchObject({ oui: 1, n: 2 });
  });
  it('compare les périodes à périmètre constant', () => {
    const avant = [l({ rangs: [1] }), l({})];
    const apres = [l({ rangs: [1] }), l({}), l({ prompt_id: 2, rangs: [1] }), l({ moteur: 'gemini', rangs: [1] })];
    expect(evolution(avant, apres, 1)!.points).toBe(0);
    expect(evolution(avant, [l({ prompt_id: 9 })], 1)).toBeNull();
  });
  it('découpe deux périodes contiguës, y compris au changement d heure', () => {
    const b = bornes(7, new Date(2026, 2, 31, 10));
    expect(b).toEqual({ du: '2026-03-25', au: '2026-03-31', avantDu: '2026-03-18', avantAu: '2026-03-24' });
    expect(listeJours(b.du, b.au)).toHaveLength(7);
  });
});
