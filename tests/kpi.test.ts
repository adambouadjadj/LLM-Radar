import { describe, expect, it } from 'vitest';
import { domainesCites, evolution, partDeVoix, position, presence, siteCite, type Ligne } from '@/kpi/calcul';
import { ecartMoyen, wilson } from '@/kpi/stats';
import { bornes } from '@/kpi/vue';

let n = 0;
const l = (x: Partial<Ligne> & { rangs?: number[] }): Ligne => ({
  id: ++n, prompt_id: 1, lancement_id: 1, repetition: 1, type: 'info', moteur: 'openai', modele: 'm', jour: '2026-12-01', recherche_web: true, nommees: [], domaines: [], consultes: [], enSource: [],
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
  it('donne le même poids à chaque paire et reste prudent avec peu de réponses', () => {
    const e = ecartMoyen([{ avant: { oui: 0, n: 100 }, apres: { oui: 100, n: 100 } }, { avant: { oui: 1, n: 2 }, apres: { oui: 1, n: 2 } }])!;
    expect(e.points).toBeCloseTo(0.5);
    expect(ecartMoyen([{ avant: { oui: 0, n: 1 }, apres: { oui: 1, n: 1 } }])!.net).toBe(false);
    expect(ecartMoyen([{ avant: { oui: 30, n: 100 }, apres: { oui: 60, n: 100 } }])!.net).toBe(true);
    expect(ecartMoyen([])).toBeNull();
  });
});

describe('KPI', () => {
  it('ne qualifie pas de net un passage de 0 sur 1 à 12 sur 12', () => {
    const avant = [l({})];
    const apres = Array.from({ length: 12 }, () => l({ rangs: [1] }));
    expect(evolution(avant, apres, 1)).toMatchObject({ points: 1, net: false, tropPeu: true });
    expect(evolution(apres, avant, 1)).toMatchObject({ points: -1, net: false, tropPeu: true });
  });
  it('juge chaque marque sur les questions qui ne la nomment pas', () => {
    // Visibilité égale partout : la part de voix doit rester 50/50 malgré « alternatives à 2 ».
    const lignes = [l({ rangs: [2, 1] }), l({ rangs: [1, 2] }), l({ rangs: [2, 1], nommees: [2] }), l({ rangs: [1], nommees: [2] })];
    expect(partDeVoix(lignes, [1, 2]).map((p) => p.part)).toEqual([0.5, 0.5]);
    // La marque 2, redite parce que la question la nomme, ne prend la place de personne : rangs 2, 1, 1, 1.
    expect(position(lignes, 1)).toBe(1.25);
    expect(position(lignes, 2)).toBe(1.5);
    expect(presence(lignes, 1)).toMatchObject({ oui: 4, n: 4 });
    expect(presence(lignes, 2)).toMatchObject({ oui: 2, n: 2 });
  });
  it('compte un domaine une fois par réponse', () => {
    expect(domainesCites([l({ domaines: ['a.fr', 'b.fr'] }), l({ domaines: ['a.fr'] })])).toEqual([{ domaine: 'a.fr', reponses: 2 }, { domaine: 'b.fr', reponses: 1 }]);
  });
  it('ne compte pour le site cité que les réponses avec recherche', () => {
    expect(siteCite([l({ enSource: [1] }), l({ enSource: [2] }), l({ recherche_web: false })], 1)).toMatchObject({ oui: 1, n: 2 });
  });
  it('compare les périodes à périmètre constant', () => {
    const avant = [l({ rangs: [1] }), l({})];
    const apres = [l({ rangs: [1] }), l({}), l({ prompt_id: 2, rangs: [1] }), l({ moteur: 'gemini', rangs: [1] })];
    expect(evolution(avant, apres, 1)!.points).toBe(0);
    expect(evolution(avant, [l({ prompt_id: 9 })], 1)).toBeNull();
    expect(evolution(avant, [l({ modele: 'autre', rangs: [1] })], 1)).toBeNull();
  });
  it('ne voit pas d évolution quand seul le nombre de réponses change', () => {
    const fois = (n: number, x: Parameters<typeof l>[0]) => Array.from({ length: n }, () => l(x));
    const oui = { prompt_id: 1, rangs: [1] };
    const non = { prompt_id: 2 };
    expect(evolution([...fois(90, oui), ...fois(10, non)], [...fois(10, oui), ...fois(30, non)], 1)).toMatchObject({ points: 0, net: false });
  });
  it('découpe deux périodes contiguës, y compris au changement d heure', () => {
    const b = bornes(7, new Date(2026, 2, 31, 10));
    expect(b).toEqual({ du: '2026-03-25', au: '2026-03-31', avantDu: '2026-03-18', avantAu: '2026-03-24' });
  });
});
