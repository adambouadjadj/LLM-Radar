// Phrases du dashboard et barrière d'entrée de l'application.
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { comparer, typo, pct } from '@/composants/format';
import { wilson } from '@/kpi/stats';
import { proxy } from '@/proxy';

const m = (nom: string, oui: number, n: number) => ({ nom, presence: wilson(oui, n)! });
const dit = (...l: ReturnType<typeof m>[]) => comparer(l).replace(/\u00a0/g, ' ');

describe('phrase du dashboard', () => {
  it('désigne le plus et le moins', () => {
    expect(dit(m('A', 18, 30), m('B', 15, 30), m('C', 3, 30))).toBe('Le plus souvent cité chez A (60 %), le moins chez C (10 %).');
  });
  it('ne désigne personne à égalité', () => {
    expect(dit(m('A', 30, 30), m('B', 30, 30), m('C', 20, 20))).toBe('Cité aussi souvent chez A, B et C (100 %).');
    expect(dit(m('A', 0, 30), m('B', 0, 30))).toBe('Jamais cité chez A et B.');
  });
  it('nomme tous les premiers ou tous les derniers', () => {
    expect(dit(m('A', 30, 30), m('B', 30, 30), m('C', 0, 30))).toBe('Le plus souvent cité chez A et B (100 %), le moins chez C (0 %).');
    expect(dit(m('A', 30, 30), m('B', 0, 30), m('C', 0, 30))).toBe('Le plus souvent cité chez A (100 %), le moins chez B et C (0 %).');
  });
  it('ne désigne pas de gagnant quand l\'écart tient au hasard', () => {
    expect(dit(m('A', 4, 40), m('B', 3, 40))).toBe('Cité chez A (10 %) et B (8 %) : écart trop petit pour les départager.');
  });
  it('pose les espaces insécables sans changer la longueur', () => {
    const t = 'Moins de 2 500 euros ? « Oui » : 12 345 678 €, en 2026 et 3 nuits';
    expect(typo(t)).toHaveLength(t.length);
    expect(typo(t).replace(/\u00a0/g, '_')).toBe('Moins de 2_500 euros_? «_Oui_»_: 12_345_678_€, en 2026 et 3 nuits');
  });
  it('ne compare pas un moteur qui a trop peu de réponses', () => {
    expect(dit(m('G', 2, 5), m('O', 10, 20), m('P', 0, 20))).toBe('Le plus souvent cité chez O (50 %), le moins chez P (0 %). Trop peu de réponses pour comparer G (5).');
    expect(dit(m('G', 2, 5), m('O', 6, 40))).toBe('40 réponses chez O, dont 6 où vous êtes cité. Trop peu de réponses pour comparer G (5).');
    expect(dit(m('G', 2, 5), m('O', 1, 9))).toBe('Trop peu de réponses pour comparer les moteurs : il en faut au moins 10 chacun.');
    expect(dit(m('G', 2, 5))).toBe('5 réponses chez G, dont 2 où vous êtes cité.');
  });
});

describe('proxy', () => {
  const statut = (method: string, entetes: Record<string, string>) => proxy(new NextRequest('http://127.0.0.1:3210/', { method, headers: { host: '127.0.0.1:3210', ...entetes } })).status;
  it('laisse passer les pages et les écritures de l\'application', () => {
    expect(statut('GET', {})).toBe(200);
    expect(statut('POST', { origin: 'http://127.0.0.1:3210' })).toBe(200);
  });
  it('refuse une écriture sans origine ou venue d\'ailleurs, et un autre nom d\'hôte', () => {
    for (const e of [{}, { origin: 'null' }, { origin: 'http://site.example' }, { origin: 'http://127.0.0.1:9999' }]) expect(statut('POST', e as Record<string, string>)).toBe(403);
    expect(statut('GET', { host: 'site.example' })).toBe(403);
  });
});

it('ne montre pas 0 % ou 100 % quand ce n est pas exact', () => {
  expect([0, 1 / 300, 0.006, 0.5, 0.99, 299 / 300, 1].map(pct).map((t) => t.replace(/\u00a0/g, ' '))).toEqual(['0 %', 'moins de 1 %', '1 %', '50 %', '99 %', 'plus de 99 %', '100 %']);
});
