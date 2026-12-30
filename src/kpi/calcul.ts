// Calculs purs des KPI, définis dans docs/brief.md. Aucune lecture de base ici.
import type { Moteur, TypePrompt } from '@/base/types';
import { ecartMoyen, wilson, type Ecart, type Taux } from './stats';

export type Ligne = {
  id: number; prompt_id: number; lancement_id: number; repetition: number; type: TypePrompt; moteur: Moteur; modele: string; jour: string; recherche_web: boolean;
  // Marques déjà nommées dans le prompt : leur présence dans la réponse ne prouve rien.
  nommees: number[];
  mentions: { marque_id: number; rang: number }[];
  domaines: string[]; // domaines cités, sans doublon
  siteCite: boolean;
};

export const organiques = (l: Ligne[]) => l.filter((x) => x.type !== 'marque');
export const nomme = (l: Ligne, marque: number) => l.mentions.some((m) => m.marque_id === marque);

export const rangDe = (l: Ligne, marque: number) => l.mentions.find((m) => m.marque_id === marque)?.rang ?? null;

export const nonSoufflee = (l: Ligne[], marque: number) => l.filter((x) => !x.nommees.includes(marque));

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

// Prompts neutres : ils ne nomment aucune marque suivie. Seul terrain où comparer les marques entre
// elles, car « alternatives à X » avantage soit X, soit tous les autres.
export const neutres = (l: Ligne[]) => l.filter((x) => x.nommees.length === 0);

export function position(l: Ligne[], cible: number): number | null {
  const rangs = neutres(l).flatMap((x) => x.mentions.filter((m) => m.marque_id === cible).map((m) => m.rang));
  return rangs.length ? rangs.reduce((a, b) => a + b, 0) / rangs.length : null;
}

export type PartDeVoix = { marque_id: number; reponses: number; part: number | null; presence: Taux | null };
export function partDeVoix(l: Ligne[], marques: number[]): PartDeVoix[] {
  const base = neutres(l);
  const comptes = marques.map((id) => {
    const p = presence(base, id);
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

// À périmètre constant : seuls comptent les couples prompt et modèle présents dans les deux périodes,
// avec le même poids. Ajouter un prompt ou changer de modèle ne passe donc pas pour une évolution.
export function evolution(avant: Ligne[], apres: Ligne[], marque: number): Ecart | null {
  const cle = (x: Ligne) => `${x.prompt_id}|${x.moteur}|${x.modele}`;
  const a = grouper(avant, cle);
  const paires = [...grouper(apres, cle)].flatMap(([k, l]) => {
    const ta = presence(a.get(k) ?? [], marque);
    const tb = presence(l, marque);
    return ta && tb ? [{ avant: ta, apres: tb }] : [];
  });
  return ecartMoyen(paires);
}

// Combien de fois `autre` apparaît avant la marque suivie, quand la réponse nomme les deux.
export function duel(l: Ligne[], cible: number, autre: number): { devant: number; n: number } {
  const communes = neutres(l).filter((x) => nomme(x, cible) && nomme(x, autre));
  return { devant: communes.filter((x) => rangDe(x, autre)! < rangDe(x, cible)!).length, n: communes.length };
}
