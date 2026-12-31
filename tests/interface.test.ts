// Phrases du dashboard et barrière d'entrée de l'application.
import { NextRequest } from 'next/server';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Trace } from '@/composants/trace';
import { Evolution } from '@/composants/base';
import { describe, expect, it } from 'vitest';
import { marge, pct, tauxOuCompte, typo } from '@/composants/format';
import { calendrier, segments, zoneJour } from '@/composants/jours';
import { phrase } from '@/composants/phrase';
import { wilson, type Ecart } from '@/kpi/stats';
import { proxy } from '@/proxy';

const net = (points: number, n = true): Ecart => ({ points, bas: points - 0.05, haut: points + 0.05, net: n });
const m = (nom: string, oui: number, n: number, evolution: Ecart | null = null) => ({ nom, presence: wilson(oui, n)!, evolution });
const dit = (l: ReturnType<typeof m>[], o = {}) => { const p = phrase(l, 30, o); return [p.presence, p.evolution].filter(Boolean).join(' ').replace(/\u00a0%/g, '_%'); };

describe('phrase du dashboard', () => {
  it('signale les couples écartés à côté du verdict du moteur', () => {
    const afficher = (ecartes: number) => renderToStaticMarkup(createElement(Evolution, { e: { ...net(0.25), ecartes } }));
    expect(afficher(0)).not.toContain('écarté');
    expect(afficher(1)).toMatch(/écart net.*1 couple écarté/);
    expect(afficher(2)).toContain('2 couples écartés');
  });
  it('ne présente pas un manque de données comme une stabilité', () => {
    const moteur = { ...m('A', 12, 12), evolution: { ...net(1, false), tropPeu: true } };
    expect(phrase([moteur], 7, { seul: true }).evolution).toMatch(/^Trop peu de réponses/);
  });
  it('distingue la comparaison entre moteurs du test sur un prompt commun', () => {
    const moteur = m('A', 4, 4, net(1));
    expect(dit([moteur], { seul: true })).toContain('4 réponses sur 4');
    expect(dit([moteur, m('B', 0, 3)])).toContain('comparer les moteurs entre eux');
  });
  it('donne les bornes de Wilson, même aux extrêmes', () => {
    expect(marge(wilson(0, 10)!)).toBe('0\u00a0% à 28\u00a0%');
    expect(marge(wilson(10, 10)!)).toBe('72\u00a0% à 100\u00a0%');
    expect(marge(wilson(1, 10)!)).toBe('2\u00a0% à 40\u00a0%');
  });
  it('relie trois mesures hebdomadaires sans étendre leur intervalle aux jours vides', () => {
    const points = ['2026-03-22', '2026-03-29', '2026-04-05'].map((jour, i) =>
      ({ jour, x: i * 70, presence: wilson(i, 4)! }));
    for (const options of [{}, { mini: true }, { rival: true }]) {
      const svg = renderToStaticMarkup(createElement(Trace, { points, y: v => 100 - 100 * v, ...options }));
      expect(svg.match(/<line /g)).toHaveLength(2);
      expect(svg.match(/<circle /g)).toHaveLength(3);
      expect(svg.match(/<rect /g) ?? []).toHaveLength('rival' in options ? 0 : 3);
      expect(svg).not.toContain('<path');
    }
  });
  it('ne crée pas de point cliquable entre deux mesures, même au changement d’heure', () => {
    const jours = calendrier('2026-03-28', '2026-03-31');
    expect(jours).toEqual(['2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31']);
    const points = jours.filter((_, i) => i !== 2).map((jour) => ({ jour, taux: 0 }));
    expect(segments(points)).toEqual([points.slice(0, 2), points.slice(2)]);
    expect(zoneJour(40, 40, 0, 120)).toEqual({ x: 20, width: 40 });
    expect(segments([])).toEqual([]);
  });
  it('dit chaque moteur jusqu à quatre, du plus au moins présent', () => {
    expect(dit([m('C', 3, 30), m('A', 15, 30), m('B', 14, 30)])).toBe('A vous cite dans 50_% des réponses, B dans 47_%, C dans 10_%.');
    expect(dit([m('A', 27, 30), m('B', 1, 40), m('C', 0, 30), m('D', 30, 30)])).toBe('D vous cite à chaque fois, A vous cite dans 90_% des réponses, B dans 3_%, C ne vous cite jamais.');
  });
  it('donne le vrai compte pour un seul moteur', () => {
    expect(dit([m('A', 2, 27)], { seul: true })).toBe('A vous cite dans 2 réponses sur 27.');
    expect(dit([m('A', 1, 28)], { seul: true })).toBe('A vous cite dans 1 réponse sur 28.');
  });
  it('au-delà de quatre, dit le plus haut et le plus bas seulement si le test les sépare', () => {
    const cinq = (a: number, b: number) => [m('A', a, 40), m('B', a, 40), m('C', 12, 40), m('D', 12, 40), m('E', b, 40)];
    expect(dit(cinq(30, 4))).toBe('A et B vous citent le plus, dans 75_% des réponses. E le moins, dans 10_%.');
    expect(dit(cinq(14, 10))).toBe('Vos 5 moteurs vous citent à peu près autant.');
  });
  it('laisse de côté un moteur qui a trop peu de réponses', () => {
    expect(dit([m('G', 2, 5), m('O', 10, 20)])).toBe('O vous cite dans 50_% des réponses.');
    expect(dit([m('G', 2, 5), m('O', 1, 9)])).toBe('Trop peu de réponses pour conclure : il en faut au moins 10 par moteur.');
    expect(dit([m('G', 2, 5)], { seul: true })).toBe('5 réponses chez G : trop peu pour conclure, il en faut au moins 10.');
  });
  it('ne dit une évolution que si elle est nette, deux au plus', () => {
    const l = (...e: (Ecart | null)[]) => dit(e.map((x, i) => m('ABCD'[i]!, 15, 30, x))).split('. ')[1];
    expect(l(null, null)).toBeUndefined();
    expect(l(net(0.1, false), null)).toBe("Rien de net n'a bougé face aux 30 jours d'avant.");
    expect(l(net(0.12), net(-0.2))).toBe("Face aux 30 jours d'avant, deux écarts nets : \u221220 points chez B et +12 points chez A.");
    expect(l(net(0.12), net(-0.2), net(0.3))).toBe("Face aux 30 jours d'avant, 3 écarts nets, dont +30 points chez C et \u221220 points chez B.");
  });
  it('ne parle que du moteur choisi', () => {
    expect(dit([m('A', 15, 30, net(-0.1))], { seul: true, rang: '2e sur 3' })).toBe("A vous cite dans 15 réponses sur 30, 2e sur 3. \u221210 points face aux 30 jours d'avant, écart net.");
  });
  it('pose les espaces insécables sans changer la longueur', () => {
    const t = 'Moins de 2 500 euros ? « Oui » : 12 345 678 €, en 2026 et 3 nuits';
    expect(typo(t)).toHaveLength(t.length);
    expect(typo(t).replace(/\u00a0/g, '_')).toBe('Moins de 2_500 euros_? «_Oui_»_: 12_345_678_€, en 2026 et 3 nuits');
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

it('écrit le compte plutôt qu un pourcentage sous dix réponses', () => {
  expect([tauxOuCompte(wilson(2, 6)!), tauxOuCompte(wilson(0, 9)!), tauxOuCompte(wilson(5, 10)!).replace(/\u00a0/g, ' ')]).toEqual(['2 sur 6', '0 sur 9', '50 %']);
});
