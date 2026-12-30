// Calculs purs des KPI, définis dans docs/brief.md. Aucune lecture de base ici.
import type { Moteur, TypePrompt } from '@/base/types';
import { ecart, wilson, type Ecart, type Taux } from './stats';

export type Ligne = {
  id: number; prompt_id: number; type: TypePrompt; moteur: Moteur; jour: string; recherche_web: boolean;
  // Marques déjà nommées dans le prompt : leur présence dans la réponse ne prouve rien.
  nommees: number[];
  mentions: { marque_id: number; rang: number }[];
  domaines: string[]; // domaines cités, sans doublon
  siteCite: boolean;
};

export const organiques = (l: Ligne[]) => l.filter((x) => x.type !== 'marque');
const nomme = (l: Ligne, marque: number) => l.mentions.some((m) => m.marque_id === marque);

const nonSoufflee = (l: Ligne[], marque: number) => l.filter((x) => !x.nommees.includes(marque));

export function presence(l: Ligne[], marque: number): Taux | null {
  const base = nonSoufflee(l, marque);
  return wilson(base.filter((x) => nomme(x, marque)).length, base.length);
}

export function grouper<C extends string | number>(l: Ligne[], cle: (x: Ligne) => C): Map<C, Ligne[]> {
  const g = new Map<C, Ligne[]>();
  for (const x of l) {
    const c = cle(x);
    const t = g.get(c);
    if (t) t.push(x);
    else g.set(c, [x]);
  }
  return g;
}

export function position(l: Ligne[], cible: number): number | null {
  const rangs = nonSoufflee(l, cible)
    .filter((x) => nomme(x, cible))
    .map((x) => {
      const rang = x.mentions.find((m) => m.marque_id === cible)!.rang;
      // Rang recalculé sans les marques soufflées par le prompt.
      return rang - x.mentions.filter((m) => m.rang < rang && x.nommees.includes(m.marque_id)).length;
    });
  return rangs.length ? rangs.reduce((a, b) => a + b, 0) / rangs.length : null;
}

export type PartDeVoix = { marque_id: number; reponses: number; part: number | null; presence: Taux | null };
export function partDeVoix(l: Ligne[], marques: number[]): PartDeVoix[] {
  const comptes = marques.map((id) => {
    const p = presence(l, id);
    return { id, n: p?.oui ?? 0, p };
  });
  const total = comptes.reduce((a, c) => a + c.n, 0);
  return comptes
    .map((c) => ({ marque_id: c.id, reponses: c.n, part: total ? c.n / total : null, presence: c.p }))
    .sort((a, b) => b.reponses - a.reponses);
}

export function domainesCites(l: Ligne[]): { domaine: string; reponses: number }[] {
  const n = new Map<string, number>();
  for (const x of l) for (const d of x.domaines) n.set(d, (n.get(d) ?? 0) + 1);
  return [...n].map(([domaine, reponses]) => ({ domaine, reponses })).sort((a, b) => b.reponses - a.reponses || a.domaine.localeCompare(b.domaine));
}

export const siteCite = (l: Ligne[]): Taux | null => {
  const avecRecherche = l.filter((x) => x.recherche_web);
  return wilson(avecRecherche.filter((x) => x.siteCite).length, avecRecherche.length);
};

// À périmètre constant : seuls comptent les couples prompt et moteur présents dans les deux périodes.
// Sinon, ajouter un prompt ou un moteur ferait bouger le taux sans que rien n'ait changé.
export function evolution(avant: Ligne[], apres: Ligne[], cible: number): Ecart | null {
  const cle = (x: Ligne) => `${x.prompt_id}|${x.moteur}`;
  const a = new Set(avant.map(cle));
  const b = new Set(apres.map(cle));
  const ta = presence(avant.filter((x) => b.has(cle(x))), cible);
  const tb = presence(apres.filter((x) => a.has(cle(x))), cible);
  return ta && tb ? ecart(ta, tb) : null;
}
