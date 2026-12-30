// Détection des marques dans une réponse. Sans accent ni casse, sur des mots entiers.
import { domaineDe } from './domaines';

export type Entite = { id: number; nom: string; alias: string[]; domaine: string; sensible_casse: boolean };
export type Trouvaille = { id: number; debut: number; fin: number };
type Brute = Trouvaille & { exacte: boolean };
export type Mention = { id: number; occurrences: number; rang: number; position: number };

// Replie accents et ligatures en gardant, pour chaque caractère, sa place dans le texte d'origine.
export function plier(texte: string): { plie: string; places: number[] } {
  let plie = '';
  const places: number[] = [];
  let i = 0;
  for (const c of texte) {
    const r = c === 'œ' ? 'oe' : c === 'Œ' ? 'OE' : c === 'æ' ? 'ae' : c === 'ß' ? 'ss' : c === '\u2019' ? "'"
      : c.normalize('NFD').replace(/\p{M}/gu, '');
    plie += r;
    for (let k = 0; k < r.length; k++) places.push(i);
    i += c.length;
  }
  places.push(texte.length);
  return { plie, places };
}

const blanc = (t: string) => ' '.repeat(t.length);

// Efface les citations de sources, à longueur égale : « ([site.fr](https://...)) » n'est pas une mention.
// Un lien dont le libellé est un vrai texte garde son libellé.
export function masquerSources(texte: string): string {
  return texte
    .replace(/\[([^\]\n]*)\]\((https?:\/\/[^\s)]+)[^)\n]*\)/g, (tout, libelle: string, url: string) => {
      const l = libelle.trim().toLowerCase();
      const estSource = /^https?:/.test(l) || (!/\s/.test(l) && l.includes('.') && domaineDe(l) !== '' && domaineDe(url).endsWith(domaineDe(l)));
      return estSource ? blanc(tout) : ` ${libelle}${blanc(tout.slice(libelle.length + 1))}`;
    })
    // Adresse écrite en clair : seul le nom de domaine reste lisible.
    .replace(/https?:\/\/([^\s/)\]>"'?#]+)([^\s)\]>"']*)/g, (tout, hote: string, reste: string) => blanc(tout.slice(0, tout.length - hote.length - reste.length)) + hote + blanc(reste));
}

const echapper = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function motifNom(nom: string, casse: boolean): RegExp | null {
  const p = plier(nom.trim()).plie;
  const mots = p.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!mots.length) return null;
  // « Cap Horizon », « Cap-Horizon » et « CapHorizon » se valent. Avec un mot d'une seule lettre
  // (« H&M »), les séparateurs d'origine sont exigés : « hm » n'est pas la marque.
  const strict = mots.some((m) => m.length === 1);
  // « Cap Horizon » et « Cap Horizons » se valent : les moteurs accordent un nom composé.
  // Un nom d'un seul mot reste exact, « Orange » n'est pas « oranges ».
  const dernier = mots.at(-1)!;
  if (!strict && mots.length > 1 && /^\p{L}{4,}$/u.test(dernier)) mots[mots.length - 1] = dernier.replace(/s$/i, '');
  const accord = !strict && mots.length > 1 && /^\p{L}{4,}$/u.test(dernier) ? 's?' : '';
  const corps = strict
    ? p.split(/\s+/).map(echapper).join('\\s+')
    : mots.map(echapper).join("[\\s\\-_.'&]{0,3}");
  return new RegExp(`(?<![\\p{L}\\p{N}])${corps}${accord}(?![\\p{L}\\p{N}])`, casse ? 'gu' : 'giu');
}

const compact = (t: string) => plier(t).plie.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export function trouver(texte: string, entites: Entite[]): Trouvaille[] {
  const { plie, places } = plier(masquerSources(texte));
  // Noms de domaine écrits dans le texte : « croisière » ne doit pas être trouvée dans « ma-croisiere.fr ».
  // « Booking.com » en est un, « fin.Costa » (espace oubliée après un point) non.
  const domaines = [...plie.matchAll(/(?<![\p{L}\p{N}@._-])(?:(?:[A-Za-z0-9-]+\.)+[a-z]{2,12}|(?:[A-Z0-9-]+\.)+[A-Z]{2,12})(?![\p{L}\p{N}-])/gu)]
    .map((m) => ({ debut: m.index, fin: m.index + m[0].length, texte: m[0].toLowerCase().replace(/^www\./, '') }));

  const brutes: Brute[] = [];
  for (const e of entites) {
    const d = e.domaine.toLowerCase();
    for (const x of domaines) if (d && (x.texte === d || x.texte.endsWith(`.${d}`))) brutes.push({ id: e.id, debut: x.debut, fin: x.fin, exacte: true });
    for (const nom of new Set([e.nom, ...e.alias])) {
      const motif = motifNom(nom, e.sensible_casse);
      if (!motif) continue;
      for (const m of plie.matchAll(motif)) {
        const fin = m.index + m[0].length;
        const dans = domaines.find((x) => m.index >= x.debut && fin <= x.fin);
        // Dans un nom de domaine, on accepte seulement si le domaine porte exactement ce nom.
        if (dans && compact(dans.texte) !== compact(nom) && compact(dans.texte.replace(/\.[^.]+$/, '')) !== compact(nom)) continue;
        brutes.push({ id: e.id, debut: m.index, fin, exacte: compact(m[0]) === compact(nom) });
      }
    }
  }
  // Chevauchement : la correspondance la plus longue l'emporte, puis le nom écrit exactement, toutes marques confondues.
  brutes.sort((a, b) => (b.fin - b.debut) - (a.fin - a.debut) || Number(b.exacte) - Number(a.exacte) || a.debut - b.debut);
  const gardees: Trouvaille[] = [];
  for (const t of brutes) if (!gardees.some((g) => t.debut < g.fin && g.debut < t.fin)) gardees.push(t);
  return gardees
    .sort((a, b) => a.debut - b.debut)
    .map((t) => ({ id: t.id, debut: places[t.debut]!, fin: places[t.fin]! }));
}

export function mentions(texte: string, entites: Entite[]): Mention[] {
  const parMarque = new Map<number, Mention>();
  for (const t of trouver(texte, entites)) {
    const m = parMarque.get(t.id);
    if (m) m.occurrences++;
    else parMarque.set(t.id, { id: t.id, occurrences: 1, rang: parMarque.size + 1, position: texte.length ? t.debut / texte.length : 0 });
  }
  return [...parMarque.values()];
}

export const contient = (texte: string, entite: Entite) => trouver(texte, [entite]).length > 0;
