// Dashboard : pistes, domaines partagés, et chaque chiffre cliqué ouvre le même compte.
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrir, utiliserBase } from '@/base/connexion';
import { lireFiltre } from '@/composants/adresse';
import { creerDemo } from '@/generation/demo';
import { filtrer, type Filtre } from '@/kpi/filtre';
import { wilson } from '@/kpi/stats';
import { duelParJour, partages, pistes } from '@/kpi/tableau';
import { vue } from '@/kpi/vue';

beforeEach(() => utiliserBase(ouvrir(':memory:')));
const jour = new Date(2026, 11, 30, 12);
const demo = () => {
  const v = vue(creerDemo(jour), 30, jour);
  const compte = (f: Filtre) => filtrer(v.lignes, v.erreurs, v.cible.id, lireFiltre(Object.fromEntries(Object.entries(f).filter(([, x]) => x !== undefined).map(([k, x]) => [k, String(x)])))).length;
  return { v, compte };
};

describe('à regarder', () => {
  it('ne garde que des écarts nets, et chaque piste ouvre ses réponses', () => {
    const { v, compte } = demo();
    const p = pistes(v, v.moteurs.map((m) => m.moteur));
    expect(p.comparaisons).toBeGreaterThan(30);
    expect(p.bouge?.ecart.net).toBe(true);
    expect(compte({ moteur: p.bouge!.moteur, modele: p.bouge!.modele, prompt: p.bouge!.prompt_id, base: 'organique', etat: 'valide' })).toBe(p.bouge!.apres.n);
    for (const m of v.moteurs) {
      const seul = pistes(v, [m.moteur]);
      if (seul.retard) {
        expect(seul.retard).toMatchObject({ moteur: m.moteur, ligne: { ecart: { net: true } } });
        expect(seul.retard.ligne.ecart!.points).toBeLessThan(0);
        expect(compte({ moteur: m.moteur, prompt: seul.retard.ligne.prompt.id, base: 'organique', etat: 'valide' })).toBe(seul.retard.ligne.cases[0]!.n);
      }
      if (m.moteur === 'gemini') expect(seul.source).toBeNull();
      if (seul.source) {
        expect(seul.source.ligne.sansVous).toBeGreaterThanOrEqual(5);
        expect(seul.source.ligne.proprietaire).toBeUndefined();
        expect(compte({ moteur: m.moteur, site: seul.source.ligne.domaine, base: 'organique', etat: 'sans-vous', web: 'oui' })).toBe(seul.source.ligne.sansVous);
      }
    }
  });
  it('n invente rien sans période d avant ni concurrent', () => {
    const { v } = demo();
    const moi = v.marques.filter((m) => m.cible);
    const p = pistes({ ...v, avant: [], marques: moi, lignes: v.lignes.map((l) => ({ ...l, mentions: l.mentions.filter((m) => m.marque_id === v.cible.id) })) }, ['openai']);
    expect(p).toMatchObject({ bouge: null, retard: null, source: null, comparaisons: 0 });
  });
});

it('compte des moteurs, pas des réponses', () => {
  const m = (moteur: 'openai' | 'perplexity' | 'gemini', domaines: [string, number][]) => ({ moteur, presence: wilson(5, 100), domaines: domaines.map(([domaine, reponses]) => ({ domaine, reponses })) });
  const r = partages([m('openai', [['a.fr', 90], ['b.fr', 10], ['c.fr', 9]]), m('perplexity', [['b.fr', 12], ['c.fr', 9]]), { moteur: 'gemini', presence: null, domaines: [] }]);
  expect(r.map((x) => [x.domaine, x.moteurs])).toEqual([['b.fr', 2], ['a.fr', 1]]);
});

describe('courbe', () => {
  it('garde les chiffres de l onglet, avec ou sans concurrent, et un point ouvre son compte', () => {
    const { v, compte } = demo();
    for (const m of v.moteurs) {
      const l = v.lignes.filter((x) => x.moteur === m.moteur);
      const seule = duelParJour(l, v.cible.id);
      expect(seule.map((p) => p.vous)).toEqual(m.serie.map((s) => s.presence));
      expect(seule.every((p) => p.lui === null)).toBe(true);
      for (const x of m.marques.filter((y) => !y.marque.cible)) {
        const d = duelParJour(l, v.cible.id, x.marque_id);
        expect(d.map((p) => p.vous)).toEqual(seule.map((p) => p.vous));
        // Les points de chaque marque font sa présence affichée dans « Face aux autres ».
        expect([d.reduce((a, p) => a + (p.lui?.oui ?? 0), 0), d.reduce((a, p) => a + (p.lui?.n ?? 0), 0)]).toEqual([x.presence!.oui, x.presence!.n]);
      }
      expect(m.marques.find((x) => x.marque.cible)!.presence).toEqual(m.presence);
      for (const p of seule) expect(compte({ moteur: m.moteur, base: 'organique', jour: p.jour, etat: p.vous.oui ? 'citee' : 'valide' })).toBe(p.vous.oui || p.vous.n);
    }
  });
});
