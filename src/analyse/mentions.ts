// Détection des marques dans une réponse. Sans accent ni casse, sur des mots entiers.
import { domaineDe } from './domaines';

export type Entite = { id: number; nom: string; alias: string[]; domaine: string; sensible_casse: boolean; exclusions?: string[] };
export type Trouvaille = { id: number; debut: number; fin: number };
type Brute = Trouvaille & { exacte: boolean };
export type Mention = { id: number; occurrences: number; rang: number; position: number };

// Trait d'union conditionnel, espaces de largeur nulle : invisibles à l'écran, ils ne doivent pas couper un nom.
const INVISIBLES = /[\u00ad\u200b-\u200d\u2060\ufeff]/;

const replier = (c: string) => (c === 'œ' ? 'oe' : c === 'Œ' ? 'OE' : c === 'æ' ? 'ae' : c === 'ß' ? 'ss' : c === '\u2019' ? "'"
  : c === '\u2010' || c === '\u2011' ? '-' : INVISIBLES.test(c) ? ''
  : c.normalize('NFD').replace(/\p{M}/gu, ''));
// Chaque caractère n'est replié qu'une fois : un an de réponses se relit à chaque concurrent ajouté.
const replis = new Map<string, string>();

// Replie accents et ligatures en gardant, pour chaque caractère, sa place dans le texte d'origine.
export function plier(texte: string): { plie: string; places: number[] } {
  let plie = '';
  const places: number[] = [];
  let i = 0;
  for (const c of texte) {
    let r = c < '\u0080' ? c : replis.get(c);
    if (r === undefined) {
      if (replis.size > 5000) replis.clear();
      replis.set(c, r = replier(c));
    }
    plie += r;
    for (let k = 0; k < r.length; k++) places.push(i);
    i += c.length;
  }
  places.push(texte.length);
  return { plie, places };
}

const blanc = (t: string) => ' '.repeat(t.length);

// Les longueurs sont bornées : un texte piégé (« [a](https:// » répété) ne doit pas bloquer l'analyse.
export const LIEN = String.raw`\[([^\]\n]{1,300})\]\((https?:\/\/[^\s)]{1,2000})(?:[^\S\n][^)\n]{0,300})?\)`;
const MOTS_SOURCE = /(?<!\p{L})(?:sources?|voir|via|cf|lire|selon|see|et|and)(?!\p{L})/giu;
const TITRE_SOURCES = /^(?:sources?|références)(?: (?:citées|consultées|utilisées))?$/i;
const PUCE = /^\s*(?:[-*+\u2022]|\d{1,3}[.)])\s+/;
const TETE = /^[\s#>*_]*(?:[-+\u2022]\s+|\d{1,3}[.)]\s+)?[\s*_]*/;
const COUVRE = '\u0001'; // tient la place d'un lien pendant l'examen de sa ligne

type Lieu = { debut: number; fin: number };
function couvrir(ligne: string, liens: Lieu[]): string {
  let nu = '';
  for (const l of liens) nu += ligne.slice(nu.length, l.debut) + COUVRE.repeat(l.fin - l.debut);
  return nu + ligne.slice(nu.length);
}

// Un lien dont le libellé est un domaine nomme le site au lecteur (« 1. [Booking.com](...) ») ou cite une source.
// Source : entre parenthèses avec d'autres liens seulement (là, même si le libellé est le nom d'une marque), après la fin d'une phrase en bout de ligne, collé à la fin d'une phrase que rien ne relie au site, ou dans une liste « Sources ».
function citations(ligne: string, nu: string, liens: Lieu[], dansSources: boolean): ('parenthese' | 'liste' | null)[] {
  if (dansSources) return liens.map(() => 'liste');
  const vide = (t: string) => /^[\s,;:.&+|*_\u0001-]*$/.test(t.replace(MOTS_SOURCE, ''));
  // « Une phrase finie. [site.fr](...) » : plus aucun mot après le point, seulement des liens.
  const tete = TETE.exec(ligne)![0].length;
  let k = nu.length;
  while (k > tete && /[\s,;.!?\u2026*_\u0001]/.test(nu[k - 1]!)) k--;
  const finale = k > tete && /[.!?\u2026]/.test(nu.slice(k).split(COUVRE, 1)[0]!);
  const groupes = new Map<number, boolean>();
  let ouverte = -1;
  let i = 0;
  return liens.map((l) => {
    for (; i < l.debut; i++) if (nu[i] === '(') ouverte = i; else if (nu[i] === ')') ouverte = -1;
    if (ouverte < 0) return finale && l.debut >= k ? 'liste' : null;
    if (!groupes.has(ouverte)) {
      const f = nu.indexOf(')', ouverte);
      groupes.set(ouverte, vide(nu.slice(ouverte + 1, f < 0 ? undefined : f)));
    }
    return groupes.get(ouverte) ? 'parenthese' : null;
  });
}

// « Les prix varient selon la saison [site.fr](...). » cite une source. « Réservez sur [site.fr](...). » nomme le site :
// un mot de liaison, un verbe de conseil ou un nom comme « agence » amène le domaine dans la phrase.
const AMENE = /(?:^|[^\p{L}])(?:a|à|au|aux|avec|chez|comme|contre|dans|de|des|du|d'|en|est|et|la|le|les|l'|mais|nomme|nommee?|appelee?|ou|par|pour|puis|qu'|que|sont|sur|un|une|vers|site|sites|agences?|plateformes?|comparateurs?|marques?|boutiques?|compagnies?|croisieristes?|enseignes?|voyagistes?|specialistes?|specialisee?|officielle?|officiel|leader|dont|notamment|exemple|trouvez?|citer|citons|choisir|choisissez|consultez|consulter|essayez|essayer|visitez|visiter|regardez|regarder|comparez|comparer|conseille|recommande|contactez|contacter|appelez|utilisez|utiliser|privilegiez|privilegier|propose|proposent|preferez)$/u;
function colleeEnFin(nu: string, l: Lieu): boolean {
  if (!/^[\s,\u0001]*(?:[.!?\u2026]|$)/.test(nu.slice(l.fin, l.fin + 5000))) return false;
  const avant = nu.slice(Math.max(0, l.debut - 5000), l.debut).trimEnd().replace(/[\s,\u0001]{1,5000}$/, '').slice(-300);
  const phrase = plier(avant.split(/[.!?\u2026:|]\s/).at(-1)!).plie.toLowerCase().trim();
  return phrase.split(/\s+/).length >= 4 && /[\p{L}\p{N}%)"\u00bb*_]$/u.test(phrase) && !AMENE.test(phrase.replace(/[*_]+$/, ''));
}

// Efface les adresses et les citations de sources, à longueur égale. Hors parenthèses, un lien dont le libellé est un vrai texte garde son libellé.
export function masquerSources(texte: string): string {
  let dansSources = false;
  return texte.split('\n').map((ligne) => {
    const titre = ligne.replace(PUCE, '').replace(/[#*_:]/g, '').trim();
    if (TITRE_SOURCES.test(titre)) dansSources = true;
    else if (titre && !PUCE.test(ligne) && !/^\s*\[/.test(ligne)) dansSources = false;
    const liens = [...ligne.matchAll(new RegExp(LIEN, 'g'))].map((m) => ({ debut: m.index, fin: m.index + m[0].length, libelle: m[1]!, url: m[2]! }));
    const nu = couvrir(ligne, liens);
    const sources = liens.length ? citations(ligne, nu, liens, dansSources || /^\W*(?:sources?|références)\W*:/i.test(ligne)) : [];
    let r = '';
    liens.forEach((l, i) => {
      r += ligne.slice(r.length, l.debut);
      const t = l.libelle.replace(/[*_`]/g, '').trim().toLowerCase();
      const domaine = !/\s/.test(t) && t.includes('.') ? domaineDe(t) : '';
      const source = /^https?:/.test(t) || sources[i] === 'parenthese' || (domaine !== '' && domaineDe(l.url).endsWith(domaine) && (sources[i] === 'liste' || colleeEnFin(nu, l)));
      r += source ? blanc(ligne.slice(l.debut, l.fin)) : ` ${l.libelle}${blanc(ligne.slice(l.debut + l.libelle.length + 1, l.fin))}`;
    });
    // Une adresse écrite en clair est une source, pas une façon de nommer la marque.
    return (r + ligne.slice(r.length)).replace(/https?:\/\/[^\s)\]>"']+/g, blanc);
  }).join('\n');
}

const echapper = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Entre deux mots d'un nom : espace, trait d'union, apostrophe ou point collé. Une fin de phrase, un retour à la ligne
// ou un « & » absent du nom séparent : « c'est ok. Voile » n'est pas « OK Voile ».
const ENTRE = "(?:[^\\S\\n]{1,3}|[-\\u2013_']|\\.(?!\\s))?";
const motifs = new Map<string, RegExp | null>();
function motifNom(nom: string, casse: boolean): RegExp | null {
  const cle = `${casse}|${nom}`;
  if (motifs.size > 2000) motifs.clear();
  if (!motifs.has(cle)) motifs.set(cle, construire(nom, casse));
  return motifs.get(cle)!;
}
function construire(nom: string, casse: boolean): RegExp | null {
  const p = plier(nom.trim()).plie;
  const mots = p.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!mots.length) return null;
  // « Cap Horizon », « Cap-Horizon » et « CapHorizon » se valent. Avec un mot d'une seule lettre
  // (« H&M »), les séparateurs d'origine sont exigés : « hm » n'est pas la marque.
  const strict = mots.some((m) => m.length === 1);
  // « Cap Horizon » et « Cap Horizons » se valent : les moteurs accordent un nom composé.
  // Un nom d'un seul mot reste exact, « Orange » n'est pas « oranges ».
  const accorde = !strict && mots.length > 1 && /^\p{L}{4,}$/u.test(mots.at(-1)!);
  // Un séparateur propre au nom (« Voile & Vent ») est accepté à sa place.
  const propres = p.replace(/^[^\p{L}\p{N}]+/u, '').split(/[\p{L}\p{N}]+/u).slice(1);
  const corps = strict
    ? strictement(p)
    : mots.map((m, i) => (i ? entre(propres[i - 1] ?? '') : '') + echapper(accorde && i === mots.length - 1 ? m.replace(/s$/i, '') : m)).join('');
  return new RegExp(`(?<![\\p{L}\\p{N}])${corps}${accorde ? 's?' : ''}(?![\\p{L}\\p{N}])`, casse ? 'gu' : 'giu');
}
// « H&M » se lit aussi « H & M », et « E.Leclerc » « E. Leclerc » ou « E Leclerc » : le signe reste, les espaces autour sont libres.
const strictement = (p: string) => p.split(/([^\p{L}\p{N}]+)/u).filter(Boolean).map((x) => {
  if (/[\p{L}\p{N}]/u.test(x)) return echapper(x);
  const signe = x.trim();
  if (!signe) return '[^\\S\\n]+';
  return signe === '.' ? '(?:\\.[^\\S\\n]{0,3}|[^\\S\\n]{1,3})' : `[^\\S\\n]{0,3}${echapper(signe)}[^\\S\\n]{0,3}`;
}).join('');
const entre = (propre: string) => (/^[\s\-_'.]?$/.test(propre) ? ENTRE : `(?:${propre.trim().split(/\s+/).map(echapper).map((x) => `[^\\S\\n]*${x}`).join('')}[^\\S\\n]*|${ENTRE})`);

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
    // Expressions où ce nom désigne autre chose, saisies pour cette marque : « Costa Rica » pour Costa.
    const exclues = (e.exclusions ?? []).flatMap((x) => { const m = motifNom(x, false); return m ? [...plie.matchAll(m)].map((y) => ({ debut: y.index, fin: y.index + y[0].length })) : []; });
    for (const x of domaines) if (d && (x.texte === d || x.texte.endsWith(`.${d}`))) brutes.push({ id: e.id, debut: x.debut, fin: x.fin, exacte: true });
    for (const nom of new Set([e.nom, ...e.alias])) {
      const motif = motifNom(nom, e.sensible_casse);
      if (!motif) continue;
      for (const m of plie.matchAll(motif)) {
        const fin = m.index + m[0].length;
        if (exclues.some((x) => m.index >= x.debut && fin <= x.fin)) continue;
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
