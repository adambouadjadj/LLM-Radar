import { createServer, get } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { autresEcritures, ficheSansIA, trier } from '@/generation/assistant';
import { adressePrivee, adressesPossibles, expliquer, extraire, lireCorps, lireSite, SansReponse, suivre } from '@/generation/site';
import type { Marque } from '@/base/types';

describe('lecture d un site', () => {
  const p = extraire(`<html><head><title>Escale Bleue | Croisi&egrave;res</title><meta content="Tout l'été en mer" name="description"></head>
    <body><script>var x = "<h1>non</h1>"</script><h1>Partir <b>loin</b></h1><p>Texte&#8239;utile</p></body></html>`, 'https://www.escale-bleue.example/');
  it('extrait titre, description, titres et texte sans script', () => {
    expect(p).toMatchObject({ titre: 'Escale Bleue | Croisières', description: "Tout l'été en mer", titres: ['Partir loin'], domaine: 'escale-bleue.example' });
    expect(p.texte).toBe('Partir loin Texte utile');
    expect(ficheSansIA(p).nom).toBe('Escale Bleue');
  });
  it('propose les autres écritures du nom lues sur la page', () => {
    const page = extraire('<title>Croisières 2026 : départs - AB Océan</title><h1>AB OCEAN</h1>', 'https://www.abocean.example/');
    expect(ficheSansIA(page)).toMatchObject({ nom: 'AB Océan', alias: ['abocean'] });
    expect(autresEcritures(page, 'abocean')).toEqual(['AB Océan']);
    expect(autresEcritures(page, 'Autre nom')).toEqual([]);
  });
  it('reste rapide sur une page piégée', () => {
    const debut = performance.now();
    for (const x of ['<!--', '<script>', '<h1>', '<', '<title', '<meta name=']) extraire(x.repeat(300_000), 'https://a.example');
    expect(performance.now() - debut).toBeLessThan(3000);
  });
  it('borne la recherche du nom sur une page piégée', () => {
    const debut = performance.now();
    const f = ficheSansIA({ ...p, nomSite: 'n'.repeat(300_000), titre: 'a - '.repeat(300_000), titres: Array(15).fill('b | '.repeat(100_000)) });
    expect(f.nom.length).toBeLessThanOrEqual(100);
    expect(performance.now() - debut).toBeLessThan(500);
  });
  it('ne se connecte pas à la machine locale', async () => {
    await expect(lireSite('http://localhost:1')).rejects.toThrow(/réseau privé/);
    await expect(lireSite('http://127.0.0.1:1')).rejects.toThrow(/réseau privé/);
    await expect(lireSite('http://[::1]:1')).rejects.toThrow(/réseau privé/);
  });
  it('essaie www puis http quand l adresse saisie ne répond pas', async () => {
    const liste = (x: string) => adressesPossibles(x).map((u) => u.href);
    expect(liste('exemple.fr')).toEqual(['https://exemple.fr/', 'https://www.exemple.fr/', 'http://exemple.fr/']);
    expect(liste('https://exemple.fr/a')).toEqual(['https://exemple.fr/a', 'https://www.exemple.fr/a']);
    expect(liste('www.exemple.fr')).toEqual(['https://www.exemple.fr/', 'http://www.exemple.fr/']);
    expect(liste('http://127.0.0.1')).toHaveLength(1);
    const lire = async (u: URL) => { if (u.hostname === 'exemple.fr') throw new SansReponse('certificat'); return { ...p, url: u.href }; };
    expect((await lireSite('exemple.fr', lire)).url).toBe('https://www.exemple.fr/');
  });
  it('s arrête à un refus du site, et garde la cause de l adresse saisie', async () => {
    const vues: string[] = [];
    await expect(lireSite('exemple.fr', async (u) => { vues.push(u.href); throw new Error('refus'); })).rejects.toThrow('refus');
    expect(vues).toHaveLength(1);
    await expect(lireSite('exemple.fr', async (u) => { throw new SansReponse(u.href); })).rejects.toThrow(/^https:\/\/exemple\.fr\/$/);
  });
  it('n essaie http qu après une panne connue', async () => {
    const essais = async (code: string) => {
      const vues: string[] = [];
      await lireSite('exemple.fr', async (u) => { vues.push(u.protocol); throw new SansReponse('x', code); }).catch(() => {});
      return vues;
    };
    for (const c of ['ERR_TLS_CERT_ALTNAME_INVALID', 'INVALID_PURPOSE', 'INCONNU', '']) expect(await essais(c)).toEqual(['https:', 'https:']);
    for (const c of ['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT']) expect(await essais(c)).toEqual(['https:', 'https:', 'http:']);
  });
  it('dit le délai dépassé quand la page se bloque en route', async () => {
    const serveur = createServer((_, r) => { r.writeHead(200); r.write('<html>'); });
    await new Promise<void>((ok) => serveur.listen(0, '127.0.0.1', ok));
    const signal = AbortSignal.timeout(300);
    const lu = new Promise((ok, ko) => get({ host: '127.0.0.1', port: (serveur.address() as AddressInfo).port, signal }, (r) => lireCorps(r, signal).then(ok, ko)).on('error', () => {}));
    await expect(lu).rejects.toThrow(/à temps/);
    serveur.closeAllConnections();
    serveur.close();
  });
  it('explique une redirection mal formée', () => {
    expect(() => suivre('http://[', new URL('https://exemple.fr'))).toThrow(/mal formée/);
    expect(suivre('/fr', new URL('https://exemple.fr')).href).toBe('https://exemple.fr/fr');
  });
  it('dit la vraie cause d un échec réseau', () => {
    const e = (code: string) => expliquer(Object.assign(new Error('x'), { code }), 'exemple.fr');
    expect(e('ERR_TLS_CERT_ALTNAME_INVALID')).toContain('prévu pour un autre site');
    expect(e('CERT_HAS_EXPIRED')).toContain('certificat');
    expect(e('ENOTFOUND')).toContain('introuvable');
    expect(e('ABORT_ERR')).toContain('à temps');
    expect(e('EPIPE')).toContain('EPIPE');
  });
  it('refuse les adresses privées', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.1.1', '172.20.0.1', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fe80::1', 'fd00::1']) expect(adressePrivee(ip)).toBe(true);
    for (const ip of ['8.8.8.8', '172.32.0.1', '2606:4700::1111']) expect(adressePrivee(ip)).toBe(false);
  });
});

it('écarte un prompt proposé qui nomme la marque hors catégorie marque', () => {
  const cible = { id: 1, nom: 'Escale Bleue', alias: [], domaine: '', sensible_casse: false } as unknown as Marque;
  expect(trier({ info: ['Escale Bleue ou autre ?', 'Quelle croisière en avril 2021 ?', 'Quelle croisière ?'], transac: [], marque: ['Que vaut Escale Bleue ?', 'Avis ?'], concurrent: [] }, cible, 3))
    .toEqual([{ type: 'info', texte: 'Quelle croisière ?' }, { type: 'marque', texte: 'Que vaut Escale Bleue ?' }]);
});
