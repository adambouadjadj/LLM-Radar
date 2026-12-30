import { describe, expect, it } from 'vitest';
import { ficheSansIA, trier } from '@/generation/assistant';
import { adressePrivee, extraire, lireSite } from '@/generation/site';
import type { Marque } from '@/base/types';

describe('lecture d un site', () => {
  const p = extraire(`<html><head><title>Escale Bleue | Croisi&egrave;res</title><meta content="Tout l'été en mer" name="description"></head>
    <body><script>var x = "<h1>non</h1>"</script><h1>Partir <b>loin</b></h1><p>Texte&#8239;utile</p></body></html>`, 'https://www.escale-bleue.example/');
  it('extrait titre, description, titres et texte sans script', () => {
    expect(p).toMatchObject({ titre: 'Escale Bleue | Croisières', description: "Tout l'été en mer", titres: ['Partir loin'], domaine: 'escale-bleue.example' });
    expect(p.texte).toBe('Partir loin Texte utile');
    expect(ficheSansIA(p).nom).toBe('Escale Bleue');
  });
  it('reste rapide sur une page piégée', () => {
    const debut = performance.now();
    for (const x of ['<!--', '<script>', '<h1>', '<', '<title', '<meta name=']) extraire(x.repeat(300_000), 'https://a.example');
    expect(performance.now() - debut).toBeLessThan(3000);
  });
  it('ne se connecte pas à la machine locale', async () => {
    await expect(lireSite('http://localhost:1')).rejects.toThrow(/réseau privé/);
    await expect(lireSite('http://127.0.0.1:1')).rejects.toThrow(/réseau privé/);
    await expect(lireSite('http://[::1]:1')).rejects.toThrow(/réseau privé/);
  });
  it('refuse les adresses privées', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.1.1', '172.20.0.1', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fe80::1', 'fd00::1']) expect(adressePrivee(ip)).toBe(true);
    for (const ip of ['8.8.8.8', '172.32.0.1', '2606:4700::1111']) expect(adressePrivee(ip)).toBe(false);
  });
});

it('écarte un prompt proposé qui nomme la marque hors catégorie marque', () => {
  const cible = { id: 1, nom: 'Escale Bleue', alias: [], domaine: '', sensible_casse: false } as unknown as Marque;
  expect(trier({ info: ['Escale Bleue ou autre ?', 'Quelle croisière ?'], transac: [], marque: ['Que vaut Escale Bleue ?', 'Avis ?'], concurrent: [] }, cible, 3))
    .toEqual([{ type: 'info', texte: 'Quelle croisière ?' }, { type: 'marque', texte: 'Que vaut Escale Bleue ?' }]);
});
