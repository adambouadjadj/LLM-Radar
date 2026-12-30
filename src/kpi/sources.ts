// Écran Sources : quels sites et quelles pages nourrissent les réponses d'un moteur, et ce qu'il a cherché.
import { tous } from '@/base/connexion';
import { appartientA } from '@/analyse/domaines';
import type { Marque } from '@/base/types';
import { concurrentSansVous, neutres, nomme, nonSoufflee, organiques, presence, type Ligne } from './calcul';

export type PageVue = { cle: string; domaine: string; titre: string; citee: boolean };
export type Detail = { pages: PageVue[]; requetes: string[] };
export type Details = Map<number, Detail>;

const SUIVI = ['gclid', 'fbclid', 'srsltid', 'msclkid'];

// Même page malgré une ancre, une barre finale ou un marqueur publicitaire. Les autres paramètres peuvent changer la page.
export function clePage(url: string): string {
  try {
    const u = new URL(url);
    u.hash = '';
    for (const p of [...u.searchParams.keys()]) if (SUIVI.includes(p.toLowerCase())) u.searchParams.delete(p);
    return `${u.origin}${u.pathname.replace(/\/+$/, '')}${u.search}`;
  } catch {
    return url;
  }
}

export const cleRequete = (q: string) => q.toLowerCase().replace(/\s+/g, ' ').trim();

// Pages et recherches de chaque réponse, une fois chacune. Citée l'emporte sur consultée.
export function chargerDetails(projet: number): Details {
  const d: Details = new Map(tous<{ id: number; requetes: string }>("SELECT id, requetes FROM reponses WHERE projet_id = ? AND statut = 'ok'", projet)
    .map((r) => [r.id, { pages: [], requetes: [...new Set((JSON.parse(r.requetes) as string[]).map(cleRequete).filter(Boolean))] }]));
  for (const s of tous<{ reponse_id: number; url: string; domaine: string; titre: string; citee: number }>(
    'SELECT s.reponse_id, s.url, s.domaine, s.titre, s.citee FROM sources s JOIN reponses r ON r.id = s.reponse_id WHERE r.projet_id = ? ORDER BY s.id', projet)) {
    const pages = d.get(s.reponse_id)?.pages;
    if (!pages) continue;
    const cle = clePage(s.url);
    const deja = pages.find((p) => p.cle === cle);
    if (!deja) pages.push({ cle, domaine: s.domaine, titre: s.titre, citee: Boolean(s.citee) });
    else {
      deja.citee ||= Boolean(s.citee);
      deja.titre ||= s.titre;
    }
  }
  return d;
}

// Réponses organiques valides, obtenues avec recherche web.
export const baseSources = (l: Ligne[], cible: number) => nonSoufflee(organiques(l), cible).filter((x) => x.recherche_web);

export type LigneSource = {
  cle: string; domaine: string; titre: string; proprietaire?: Marque;
  citee: number; consultee: number;
  // Sur les prompts neutres seulement : un prompt qui nomme une marque fausserait le compte.
  neutres: number; vous: number; sansVous: number;
};

export function classerSources(base: Ligne[], details: Details, marques: Marque[], cible: number, niveau: 'domaines' | 'pages'): LigneSource[] {
  const parCle = new Map<string, LigneSource>();
  const libres = new Set(neutres(base).map((x) => x.id));
  // Le site le plus précis gagne, si une marque suivie est hébergée chez une autre.
  const parSite = marques.filter((m) => m.domaine).sort((a, b) => b.domaine.length - a.domaine.length);
  for (const x of base) {
    const vues: PageVue[] = niveau === 'pages' ? details.get(x.id)?.pages ?? []
      : [...x.domaines.map((d) => ({ d, citee: true })), ...x.consultes.map((d) => ({ d, citee: false }))].map(({ d, citee }) => ({ cle: d, domaine: d, titre: '', citee }));
    for (const v of vues) {
      let s = parCle.get(v.cle);
      if (!s) {
        s = { cle: v.cle, domaine: v.domaine, titre: '', proprietaire: parSite.find((m) => appartientA(v.domaine, m.domaine)), citee: 0, consultee: 0, neutres: 0, vous: 0, sansVous: 0 };
        parCle.set(v.cle, s);
      }
      s.titre = v.titre || s.titre;
      if (v.citee) s.citee++;
      else s.consultee++;
      if (!libres.has(x.id)) continue;
      s.neutres++;
      if (nomme(x, cible)) s.vous++;
      if (concurrentSansVous(x, cible)) s.sansVous++;
    }
  }
  return [...parCle.values()].sort((a, b) => (b.citee + b.consultee) - (a.citee + a.consultee) || b.citee - a.citee || a.cle.localeCompare(b.cle));
}

// Sites tiers présents quand un concurrent est nommé sans la marque suivie.
export const manques = (l: LigneSource[]) => l.filter((s) => s.sansVous > 0 && !s.proprietaire)
  .sort((a, b) => b.sansVous - a.sansVous || a.vous - b.vous || a.cle.localeCompare(b.cle));

export function classerRequetes(base: Ligne[], details: Details): { requete: string; reponses: number; prompts: { id: number; reponses: number }[] }[] {
  const g = new Map<string, Map<number, number>>();
  for (const x of base) for (const q of details.get(x.id)?.requetes ?? []) {
    const p = g.get(q) ?? new Map<number, number>();
    g.set(q, p.set(x.prompt_id, (p.get(x.prompt_id) ?? 0) + 1));
  }
  return [...g].map(([requete, p]) => ({
    requete, reponses: [...p.values()].reduce((a, n) => a + n, 0), prompts: [...p].map(([id, reponses]) => ({ id, reponses })).sort((a, b) => b.reponses - a.reponses),
  })).sort((a, b) => b.reponses - a.reponses || a.requete.localeCompare(b.requete));
}

export const presenceNeutre = (base: Ligne[], cible: number) => presence(neutres(base), cible);
