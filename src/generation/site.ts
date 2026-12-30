// Lit la page d'accueil d'un site pour préremplir la fiche de marque.
import { lookup } from 'node:dns';
import { request as http, type IncomingMessage } from 'node:http';
import { request as https } from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib';
import { domaineDe } from '@/analyse/domaines';

const MAX_OCTETS = 2_000_000;
const DELAI_MS = 20_000; // pour tous les essais
const CONNEXION_MS = 6_000; // au-delà, on passe à l'adresse suivante

export type PageLue = { url: string; domaine: string; titre: string; description: string; nomSite: string; titres: string[]; texte: string };

// Un site public uniquement : une redirection ne doit pas mener vers la box ou un service de la machine.
export function adressePrivee(ip: string): boolean {
  const v4 = ip.toLowerCase().replace(/^::ffff:/, '');
  if (isIP(v4) === 4) {
    const [a, b] = v4.split('.').map(Number) as [number, number];
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168);
  }
  return !/^[23]/.test(v4); // en IPv6, seules les adresses 2000::/3 sont publiques
}

// Aucune page reçue : une autre écriture de l'adresse peut encore marcher. Un refus du site n'en est pas un.
export class SansReponse extends Error {
  constructor(message: string, readonly code = '') { super(message); }
}
const CERTIFICAT = /CERT|SIGNATURE|ISSUER|SSL|TLS|PURPOSE|INVALID_CA|CRL/;
// Seules pannes après lesquelles http est essayé. Tout le reste, dont un certificat refusé, l'interdit.
const PANNES = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND']);

// Dit la vraie cause d'un échec réseau, au lieu d'un « pas de réponse » qui n'aide personne.
export function expliquer(err: NodeJS.ErrnoException, hote: string): string {
  const code = err.code ?? '';
  if (code === 'ENOTFOUND') return `Site introuvable : ${hote}. Vérifiez l'adresse.`;
  if (code === 'EAI_AGAIN') return `Impossible de chercher ${hote}. Vérifiez votre connexion internet.`;
  if (code === 'ERR_TLS_CERT_ALTNAME_INVALID') return `Le certificat de sécurité présenté par ${hote} est prévu pour un autre site.`;
  if (CERTIFICAT.test(code)) return `Le certificat de sécurité présenté par ${hote} n'est pas valable.`;
  if (code === 'ECONNREFUSED') return `${hote} refuse la connexion.`;
  if (code === 'ECONNRESET') return `${hote} a coupé la connexion.`;
  if (code === 'ABORT_ERR' || code === 'ETIMEDOUT' || err.name === 'TimeoutError') return `${hote} n'a pas répondu à temps.`;
  return `La connexion à ${hote} a échoué${code ? ` (${code})` : ''}.`;
}

// L'adresse contrôlée est celle qui sert vraiment à la connexion : un DNS qui change de réponse
// entre le contrôle et l'appel ne passe pas.
const resoudre: LookupFunction = (hote, options, rappel) => {
  lookup(hote, { ...options, all: true }, (err, ips) => {
    if (err) return rappel(err, '');
    if (ips.some((i) => adressePrivee(i.address))) return rappel(new Error('Cette adresse pointe vers un réseau privé.'), '');
    if (options.all) return (rappel as unknown as (e: null, l: typeof ips) => void)(null, ips);
    rappel(null, ips[0]!.address, ips[0]!.family);
  });
};

function ouvrirPage(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Adresse invalide : elle doit commencer par http ou https.');
  // Une adresse IP écrite en clair ne passe pas par la résolution de noms.
  const hote = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(hote) && adressePrivee(hote)) throw new Error('Cette adresse pointe vers un réseau privé.');
  return new Promise((ok, ko) => {
    const demande = (url.protocol === 'https:' ? https : http)(url, {
      signal, lookup: resoudre,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LLMRadar/2.0)', Accept: 'text/html', 'Accept-Language': 'fr,en;q=0.7', 'Accept-Encoding': 'gzip, br, identity' },
    }, ok);
    demande.on('error', (err) => ko(/réseau privé/.test(err.message) ? err : new SansReponse(expliquer(err, hote), (err as NodeJS.ErrnoException).code)));
    demande.on('socket', (prise) => {
      if (!prise.connecting) return;
      const attente = setTimeout(() => demande.destroy(Object.assign(new Error('délai'), { code: 'ETIMEDOUT' })), CONNEXION_MS);
      prise.once('connect', () => clearTimeout(attente)).once('close', () => clearTimeout(attente));
    });
    demande.end();
  });
}

export async function lireCorps(r: IncomingMessage, signal: AbortSignal): Promise<string> {
  const morceaux: Buffer[] = [];
  let taille = 0;
  try {
    for await (const m of r as AsyncIterable<Buffer>) {
      morceaux.push(m);
      taille += m.length;
      if (taille > MAX_OCTETS) throw new Error('trop gros');
    }
    let b: Buffer = Buffer.concat(morceaux);
    const options = { maxOutputLength: 4 * MAX_OCTETS };
    const codage = r.headers['content-encoding'];
    if (codage === 'gzip') b = gunzipSync(b, options);
    else if (codage === 'br') b = brotliDecompressSync(b, options);
    else if (codage === 'deflate') b = inflateSync(b, options);
    const jeu = r.headers['content-type']?.match(/charset=["']?([\w-]+)/i)?.[1] ?? 'utf-8';
    return new TextDecoder(jeu).decode(b);
  } catch {
    if (signal.aborted) throw new Error("Le site n'a pas envoyé sa page à temps.");
    throw new Error('Page illisible ou trop lourde.');
  }
}

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç', rsquo: "'" };
const decoder = (t: string) => t
  .replace(/&#(x?)([0-9a-f]+);/gi, (tout, x: string, n: string) => {
    const code = parseInt(n, x ? 16 : 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : tout;
  })
  .replace(/&(\w+);/g, (tout, n: string) => ENTITES[n.toLowerCase()] ?? tout);
const propre = (t: string) => decoder(t).replace(/\s+/g, ' ').trim();

const IGNOREES = new Set(['script', 'style', 'noscript', 'svg', 'template']);
const MAX_BALISE = 4000;

function attribut(balise: string, nom: string): string {
  const m = balise.match(new RegExp(`\\s${nom}=(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m?.[1] ?? m?.[2] ?? '';
}

// Lecture en une passe, de gauche à droite : une page piégée ne peut pas bloquer l'application.
export function extraire(html: string, url: string): PageLue {
  const bas = html.replace(/[A-Z]+/g, (x) => x.toLowerCase());
  const metas = new Map<string, string>();
  const titres: string[] = [];
  const texte: string[] = [];
  let titre = '';
  let capture: { nom: string; texte: string[] } | null = null;
  let dansTete = false;
  let i = 0;
  while (i < html.length) {
    const debut = html.indexOf('<', i);
    const morceau = html.slice(i, debut < 0 ? undefined : debut);
    capture?.texte.push(morceau);
    if (!dansTete) texte.push(morceau);
    if (debut < 0) break;
    if (html.startsWith('<!--', debut)) {
      const f = html.indexOf('-->', debut);
      if (f < 0) break;
      i = f + 3;
      continue;
    }
    const fin = html.indexOf('>', debut);
    if (fin < 0) break;
    i = fin + 1;
    const balise = html.slice(debut, Math.min(fin + 1, debut + MAX_BALISE));
    const [, ferme, nomBalise] = balise.slice(0, 20).match(/^<(\/?)([a-z][a-z0-9]*)/i) ?? [];
    const nom = nomBalise?.toLowerCase();
    if (!nom) continue;
    if (!ferme && IGNOREES.has(nom)) {
      const f = bas.indexOf(`</${nom}`, i);
      if (f < 0) break;
      i = f;
      continue;
    }
    if (nom === 'head') dansTete = !ferme;
    if (nom === 'body') dansTete = false;
    if (nom === 'meta') {
      const cle = (attribut(balise, 'name') || attribut(balise, 'property')).toLowerCase();
      if (cle && !metas.has(cle)) metas.set(cle, propre(attribut(balise, 'content')));
    }
    if (nom === 'title' || nom === 'h1' || nom === 'h2') {
      if (!ferme) capture = { nom, texte: [] };
      else if (capture?.nom === nom) {
        const t = propre(capture.texte.join(' '));
        if (nom === 'title') titre ||= t;
        else if (t && titres.length < 15) titres.push(t);
        capture = null;
      }
    }
  }
  return {
    url, domaine: domaineDe(url), titre, titres,
    description: metas.get('description') || metas.get('og:description') || '',
    nomSite: metas.get('og:site_name') ?? '',
    texte: propre(texte.join(' ')).slice(0, 6000),
  };
}

// Beaucoup de sites ne répondent correctement qu'avec www. Comme un navigateur, on essaie aussi http
// quand la personne n'a rien précisé : le site renvoie en général vers sa bonne adresse.
export function adressesPossibles(saisie: string): URL[] {
  const t = saisie.trim();
  const precise = /^https?:\/\//i.test(t);
  let url: URL;
  try {
    url = new URL(precise ? t : `https://${t}`);
  } catch {
    throw new Error('Adresse invalide. Exemple : exemple.fr');
  }
  const liste = [url];
  const nom = !url.port && !isIP(url.hostname.replace(/^\[|\]$/g, '')) && url.hostname.includes('.');
  if (nom && !url.hostname.startsWith('www.')) {
    const www = new URL(url);
    www.hostname = `www.${url.hostname}`;
    liste.push(www);
  }
  if (nom && !precise) {
    const clair = new URL(url);
    clair.protocol = 'http:';
    clair.username = clair.password = '';
    liste.push(clair);
  }
  return liste;
}

export async function lireSite(saisie: string, lire: (url: URL, signal: AbortSignal) => Promise<PageLue> = lirePage): Promise<PageLue> {
  let premiere: SansReponse | undefined;
  let clairPermis = true;
  const signal = AbortSignal.timeout(DELAI_MS);
  for (const url of adressesPossibles(saisie)) {
    // Un certificat refusé ne se contourne pas par une lecture non chiffrée.
    if (premiere && (signal.aborted || (url.protocol === 'http:' && !clairPermis))) break;
    try {
      return await lire(url, signal);
    } catch (err) {
      if (!(err instanceof SansReponse)) throw err;
      clairPermis &&= PANNES.has(err.code);
      premiere ??= err; // la cause utile est celle de l'adresse saisie
    }
  }
  throw premiere;
}

// Suit une redirection. Une adresse mal formée donne un message clair.
export function suivre(vers: string, depuis: URL): URL {
  try {
    return new URL(vers, depuis);
  } catch {
    throw new Error('Le site renvoie vers une adresse mal formée.');
  }
}

async function lirePage(url: URL, signal: AbortSignal): Promise<PageLue> {
  for (let saut = 0; saut < 6; saut++) {
    const r = await ouvrirPage(url, signal);
    const statut = r.statusCode ?? 0;
    if (statut >= 300 && statut < 400 && r.headers.location) {
      r.destroy();
      url = suivre(r.headers.location, url);
      continue;
    }
    if (statut !== 200) {
      r.destroy();
      if ([401, 403, 429].includes(statut)) throw new Error(`Le site refuse la lecture automatique (code ${statut}).`);
      if (statut === 404 || statut === 410) throw new Error(`Cette page n'existe pas (code ${statut}). Vérifiez l'adresse.`);
      throw new Error(`Le site a répondu par une erreur (code ${statut}).`);
    }
    if (!/html/i.test(r.headers['content-type'] ?? '')) {
      r.destroy();
      throw new Error("Cette adresse n'est pas une page web.");
    }
    return extraire(await lireCorps(r, signal), url.href);
  }
  throw new Error('Trop de redirections.');
}
