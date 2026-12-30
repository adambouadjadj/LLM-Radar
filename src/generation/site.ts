// Lit la page d'accueil d'un site pour préremplir la fiche de marque.
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { domaineDe } from '@/analyse/domaines';

const MAX_OCTETS = 2_000_000;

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

async function verifier(url: URL) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Adresse invalide : elle doit commencer par http ou https.');
  const hote = url.hostname.replace(/^\[|\]$/g, '');
  let ips: { address: string }[];
  try {
    ips = isIP(hote) ? [{ address: hote }] : await lookup(hote, { all: true });
  } catch {
    throw new Error(`Site introuvable : ${hote}.`);
  }
  if (ips.some((i) => adressePrivee(i.address))) throw new Error('Cette adresse pointe vers un réseau privé.');
}

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç', rsquo: "'" };
const decoder = (t: string) => t
  .replace(/&#(x?)([0-9a-f]+);/gi, (tout, x: string, n: string) => {
    const code = parseInt(n, x ? 16 : 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : tout;
  })
  .replace(/&(\w+);/g, (tout, n: string) => ENTITES[n.toLowerCase()] ?? tout);
const propre = (t: string) => decoder(t.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

function meta(html: string, nom: string): string {
  for (const [balise] of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (!new RegExp(`(?:name|property)\\s*=\\s*["']${nom}["']`, 'i').test(balise)) continue;
    const c = balise.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (c) return propre(c[1] ?? c[2] ?? '');
  }
  return '';
}

export function extraire(html: string, url: string): PageLue {
  const corps = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ');
  return {
    url, domaine: domaineDe(url),
    titre: propre(corps.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ''),
    description: meta(corps, 'description') || meta(corps, 'og:description'),
    nomSite: meta(corps, 'og:site_name'),
    titres: [...corps.matchAll(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/gi)].map((m) => propre(m[1]!)).filter(Boolean).slice(0, 15),
    texte: propre(corps.replace(/<head\b[\s\S]*?<\/head>/i, ' ')).slice(0, 6000),
  };
}

export async function lireSite(saisie: string): Promise<PageLue> {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(saisie.trim()) ? saisie.trim() : `https://${saisie.trim()}`);
  } catch {
    throw new Error('Adresse invalide.');
  }
  const signal = AbortSignal.timeout(20_000);
  for (let saut = 0; saut < 6; saut++) {
    await verifier(url);
    let r: Response;
    try {
      r = await fetch(url, { redirect: 'manual', signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LLMRadar/2.0)', Accept: 'text/html', 'Accept-Language': 'fr,en;q=0.7' } });
    } catch {
      throw new Error("Le site n'a pas répondu.");
    }
    const suite = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && suite) {
      await r.body?.cancel();
      url = new URL(suite, url);
      continue;
    }
    if (!r.ok) throw new Error(`Le site a répondu ${r.status}, il bloque peut-être les robots.`);
    if (!/html/i.test(r.headers.get('content-type') ?? '')) throw new Error("Cette adresse n'est pas une page web.");
    const morceaux: Uint8Array[] = [];
    let taille = 0;
    try {
      for await (const m of r.body as unknown as AsyncIterable<Uint8Array>) {
        morceaux.push(m);
        taille += m.length;
        if (taille > MAX_OCTETS) break;
      }
    } catch {
      throw new Error('La lecture du site a été interrompue.');
    }
    return extraire(Buffer.concat(morceaux).toString('utf8'), url.href);
  }
  throw new Error('Trop de redirections.');
}
