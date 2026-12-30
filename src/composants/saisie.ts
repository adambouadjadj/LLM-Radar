// Lit ce que la personne tape ou colle pour ses concurrents : des sites, des noms, ou « nom site », une ou plusieurs lignes.
import { domaineDe } from '@/analyse/domaines';

export type Concurrent = { nom: string; domaine: string; alias: string[]; sensible_casse: boolean };
export const MAX_CONCURRENTS = 20;
const SITE = /^(?:https?:\/\/)?[^\s/.]+(?:\.[^\s/.]+)*\.[a-z]{2,}(?:[/?#]\S*)?$/i;

export function lireSaisie(texte: string): { nom: string; domaine: string }[] {
  const vus = new Set<string>();
  return texte.slice(0, 10_000).split('\n').flatMap((ligne) => {
    const mots = ligne.split(/[\s,;|]+/).filter(Boolean);
    const sites = mots.filter((m) => SITE.test(m)).map((m) => domaineDe(m));
    const nom = mots.filter((m) => !SITE.test(m)).join(' ').replace(/^[-:\u2013\u2022*\s]+|[-:\u2013(\s]+$/g, '').slice(0, 100);
    if (!sites.length) return ligne.split(/[,;|]/).map((n) => ({ nom: n.trim().slice(0, 100), domaine: '' })).filter((x) => x.nom);
    return sites.map((domaine) => ({ nom: sites.length === 1 ? nom : '', domaine }));
  }).filter((x) => { const cle = x.domaine || x.nom.toLowerCase(); return vus.has(cle) ? false : Boolean(vus.add(cle)); }).slice(0, MAX_CONCURRENTS);
}
