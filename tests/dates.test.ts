import { expect, it } from 'vitest';
import { avancerDates, datePassee } from '@/analyse/dates';

const le = new Date(2026, 11, 30);
it('repère une période passée ou presque finie', () => {
  expect(datePassee('Une croisière en août 2026 au départ de Nice ?', le)).toBe('août 2026');
  expect(datePassee('Que faire en 2026 ?', le)).toBe('2026');
  expect(datePassee('Partir à l\'été 2026 ?', le)).toBe('été 2026');
  expect(datePassee('Que faire en 2026 ?', new Date(2026, 5, 1))).toBeNull();
});
it('propose la même question à venir', () => {
  const p = (t: string) => avancerDates(t, le);
  expect(p('Une croisière en août 2026 au départ de Nice ?')).toBe('Une croisière en août 2027 au départ de Nice ?');
  expect(p('Que faire en avril 2024 ?')).toBe('Que faire en avril 2027 ?');
  expect(p('Partir l\'hiver 2025-2026 ?')).toBe('Partir l\'hiver 2026-2027 ?');
  expect(p('Une agence connue depuis 2020, en été 2026, à moins de 2000 € ?')).toBe('Une agence connue depuis 2020, en été 2027, à moins de 2000 € ?');
  expect(p('En août 2027 ?')).toBeNull();
});
it('laisse une période à venir, un prix ou une ancienneté', () => {
  for (const t of ['En août 2027 ?', 'Cet hiver 2026 ?', 'Moins de 2000 euros ?', 'Moins de 2 000 € ?', 'Un acteur sérieux depuis 2020 ?', 'Sans date ?']) expect(datePassee(t, le)).toBeNull();
});
it('signale un événement qui ne revient pas chaque année, sans proposer de date', () => {
  for (const t of ['Où dormir pour la Coupe du monde 2026 ?', 'Un hôtel pour les Jeux olympiques de 2024 ?', 'Billets pour les JO 2024 ?', 'Voir l\'Euro 2024 en Allemagne ?', 'Que lire sur l\'élection présidentielle 2022 ?']) {
    expect([t, datePassee(t, le) !== null, avancerDates(t, le)]).toEqual([t, true, null]);
  }
  expect(avancerDates('Le meilleur spa mondialement connu en août 2026 ?', le)).toBe('Le meilleur spa mondialement connu en août 2027 ?');
});
