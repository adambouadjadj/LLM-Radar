// Phrases du dashboard et barrière d'entrée de l'application.
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { comparer } from '@/composants/format';
import { wilson } from '@/kpi/stats';
import { proxy } from '@/proxy';

const m = (nom: string, oui: number, n: number) => ({ nom, presence: wilson(oui, n)! });
const dit = (...l: ReturnType<typeof m>[]) => comparer(l).replace(/\u00a0/g, ' ');

describe('phrase du dashboard', () => {
  it('désigne le plus et le moins', () => {
    expect(dit(m('A', 6, 10), m('B', 5, 10), m('C', 1, 10))).toBe('Le plus souvent cité chez A (60 %), le moins chez C (10 %).');
  });
  it('ne désigne personne à égalité', () => {
    expect(dit(m('A', 3, 3), m('B', 3, 3), m('C', 2, 2))).toBe('Cité aussi souvent chez A, B et C (100 %).');
    expect(dit(m('A', 0, 3), m('B', 0, 3))).toBe('Jamais cité chez A et B.');
  });
  it('nomme tous les premiers ou tous les derniers', () => {
    expect(dit(m('A', 3, 3), m('B', 3, 3), m('C', 0, 3))).toBe('Le plus souvent cité chez A et B (100 %), le moins chez C (0 %).');
    expect(dit(m('A', 3, 3), m('B', 0, 3), m('C', 0, 3))).toBe('Le plus souvent cité chez A (100 %), le moins chez B et C (0 %).');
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
