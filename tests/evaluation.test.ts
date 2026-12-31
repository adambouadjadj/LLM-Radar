import { describe, expect, it } from 'vitest';
import { corpus, type Exemple } from '../evaluation/corpus';
import { mesurer, type Prediction } from '../evaluation/mesurer';
import { controler, evaluer, rapport } from '../evaluation/rapport';
import { rejouer } from '../evaluation/rejouer';

const exemple: Exemple = {
  id: 'temoin', type: 'info', question: 'Où louer ?', moteur: 'perplexity',
  texte: 'Vélune puis Sillage [1, 2].', pages: ['https://velune.example/', 'https://sillage.example/'],
  attendu: { ordre: ['Vélune', 'Sillage'], sites: ['Sillage', 'Vélune'] },
};

// Sortie volontairement fausse, indépendante de la détection.
const predictions: Prediction[] = [
  { marque: 'Vélune', eligible: true, mention: false, rang: null, citation: true },
  { marque: 'Piste Opale', eligible: true, mention: true, rang: 2, citation: true },
  { marque: 'Sillage', eligible: true, mention: true, rang: 1, citation: false },
  { marque: 'Atelier Sillage', eligible: true, mention: false, rang: null, citation: null },
];

const essai = (lignes: Prediction[]) => mesurer([exemple], new Map([[exemple.id, lignes]]));

describe('évaluation sur références manuelles', () => {
  it('compte chaque paire, y compris le rang absent et le rang incorrect', () => {
    const b = essai(predictions);
    expect(b.mentions).toEqual({
      vp: 1, fp: 1, fn: 1, vn: 1, total: 4,
      precision: { n: 1, total: 2, taux: 0.5 }, rappel: { n: 1, total: 2, taux: 0.5 },
    });
    expect(b.citations).toEqual({ ...b.mentions, vn: 0, total: 3 });
    expect(b.couverture.rangs).toEqual({ n: 1, total: 2, taux: 0.5 });
    expect(b.rangExact).toEqual({ n: 0, total: 2, taux: 0 });
    expect(b.ecarts).toHaveLength(6);
    expect(b.ecarts).toContainEqual({ id: 'temoin', marque: 'Vélune', mesure: 'rang', attendu: 1, obtenu: null });
    expect(controler(b, b.ecarts).ok).toBe(false);
  });

  it('distingue précision et rappel, résultat nul et dénominateur vide', () => {
    const b = essai(predictions.map(p => ({ ...p, mention: p.marque === 'Sillage', citation: p.citation === null ? null : false })));
    expect(b.mentions.precision.taux).toBe(1);
    expect(b.mentions.rappel.taux).toBe(0.5);
    expect(b.citations.precision.taux).toBeNull();
    expect(b.citations.rappel.taux).toBe(0);
    const negatif: Exemple = { ...exemple, texte: 'Aucun choix.', attendu: { ordre: [], sites: [] } };
    expect(mesurer([negatif], rejouer([negatif])).rangExact.taux).toBeNull();
  });

  it('contrôle le véritable lecteur, les questions, les erreurs, le web et les marques sans site', () => {
    const cas = [exemple, ...corpus.filter(c => ['alternative', 'type-marque', 'refus', 'incomplete', 'sans-web'].includes(c.id))];
    const p = rejouer(cas);
    const b = mesurer(cas, p);
    expect(b).toMatchObject({
      cas: 6, valides: 4, erreurs: 2, horsBase: 5, sansSite: 2, sansWeb: 4,
      mentions: { total: 11, vp: 5 }, citations: { total: 5, vp: 3 }, rangExact: { n: 5, total: 5 }, ecarts: [],
    });
    expect(p.get('alternative')?.find(x => x.marque === 'Vélune')?.rang).toBe(1);
    p.set('refus', predictions);
    expect(() => mesurer(cas, p)).toThrow(/refus/);
  });

  it('refuse les doublons et les disparitions silencieuses de la base', () => {
    const p = new Map([[exemple.id, predictions]]);
    expect(() => mesurer([], p)).toThrow(/vide/);
    expect(() => mesurer([exemple, exemple], p)).toThrow(/double/);
    expect(() => mesurer([{ ...exemple, attendu: { ordre: ['Sillage', 'Sillage'], sites: [] } }], p)).toThrow(/double/);
    expect(() => mesurer([exemple], new Map())).toThrow(/temoin/);
    expect(() => essai(predictions.map(x => ({ ...x, eligible: false })))).toThrow(/base organique/);
    expect(() => essai(predictions.map(x => ({ ...x, citation: null })))).toThrow(/base de citation/);
  });

  it('signale un écart déplacé à scores égaux et une référence périmée', () => {
    const b = { ...evaluer(), ecarts: essai(predictions).ecarts };
    const reference = [{ ...b.ecarts[0]!, id: 'ancien' }, ...b.ecarts.slice(1)];
    expect(controler(b, b.ecarts).ok).toBe(true);
    const controle = controler(b, reference);
    expect(controle).toMatchObject({ ok: false, nouveaux: [b.ecarts[0]], resolus: [reference[0]] });
    expect(rapport({ ...b, controle })).toContain('NOUVEAU ' + b.ecarts[0]!.id);
    expect(controler(b, reference.slice(1)).ok).toBe(false);
    expect(controler(b, [...b.ecarts, reference[0]!]).ok).toBe(false);
  });

  it('reproduit la même sortie machine et les mêmes effectifs sans état persistant', () => {
    const b = evaluer();
    expect(JSON.stringify(evaluer())).toBe(JSON.stringify(b));
    expect(b.couverture.mentions.n).toBe(b.mentions.total);
    expect(b.couverture.citations.n).toBe(b.citations.total);
    expect(b.rangExact.total).toBe(b.mentions.rappel.total);
  });
});
