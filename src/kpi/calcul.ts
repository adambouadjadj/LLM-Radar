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

// Place de la marque suivie parmi les marques suivies, sur les prompts neutres. Même compte, même rang.
export type Classement = { rang: number; total: number; lien: 'egalite' | 'derriere' | 'devant' | 'proche'; voisins: number[] };
export function classer(l: Ligne[], marques: number[], cible: number): Classement | null {
  const base = neutres(l);
  const scores = marques.map((id) => ({ id, n: base.filter((x) => nomme(x, id)).length }));
  const moi = scores.find((s) => s.id === cible);
  if (!moi || marques.length < 2 || !scores.some((s) => s.n > 0)) return null;
  const autres = scores.filter((s) => s.id !== cible);
  const place = { rang: 1 + autres.filter((s) => s.n > moi.n).length, total: marques.length };
  const egaux = autres.filter((s) => s.n === moi.n);
  if (egaux.length) return { ...place, lien: 'egalite', voisins: egaux.map((s) => s.id) };
  // Voisin : la marque juste au-dessus, ou juste en dessous pour la première.
  const cote = place.rang > 1 ? autres.filter((s) => s.n > moi.n) : autres;
  const n = place.rang > 1 ? Math.min(...cote.map((s) => s.n)) : Math.max(...cote.map((s) => s.n));
  const voisins = cote.filter((s) => s.n === n).map((s) => s.id);
  return { ...place, lien: voisins.every((v) => ecartNet(base, cible, v)) ? (place.rang > 1 ? 'derriere' : 'devant') : 'proche', voisins };
}

// Les deux marques sont lues dans les mêmes réponses : seules comptent celles qui citent l'une sans l'autre.
// L'écart est net si l'intervalle à 95 % de leur partage ne contient pas la moitié.
function ecartNet(l: Ligne[], a: number, b: number): boolean {
  const seuls = l.filter((x) => nomme(x, a) !== nomme(x, b));
  const t = wilson(seuls.filter((x) => nomme(x, a)).length, seuls.length);
  return t !== null && (t.bas > 0.5 || t.haut < 0.5);
}

// Toutes les marques, jour par jour, à périmètre constant : seuls comptent les couples prompt et modèle présents
// à chaque jour gardé, avec le même poids. Un jour qui partage moins de la moitié des couples gardés est écarté.
export type JourMarques = { jour: string; marques: Record<number, { presence: number; part: number | null; position: number | null }> };
export function parJour(l: Ligne[], marques: number[]): { points: JourMarques[]; prompts: number; ecartes: number } {
  const jours = [...grouper(neutres(l), (x) => x.jour)].sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([jour, x]) => ({ jour, couples: grouper(x, (y) => `${y.prompt_id}|${y.modele}`) }));
  let communs = [...(jours[0]?.couples.keys() ?? [])];
  const gardes = jours.filter(({ couples }) => {
    const partages = communs.filter((c) => couples.has(c));
    if (partages.length * 2 < communs.length) return false;
    communs = partages;
    return true;
  });
  const moyenne = (v: number[]) => v.reduce((a, x) => a + x, 0) / v.length;
  const points = gardes.toReversed().map(({ jour, couples }) => {
    const groupes = communs.map((c) => couples.get(c)!);
    const mesures = marques.map((id) => {
      const presence = moyenne(groupes.map((g) => g.filter((x) => nomme(x, id)).length / g.length));
      const rangs = moyenne(groupes.map((g) => g.reduce((a, x) => a + (rangDe(x, id) ?? 0), 0) / g.length));
      return { id, presence, position: presence ? rangs / presence : null };
    });
    const total = mesures.reduce((a, m) => a + m.presence, 0);
    return { jour, marques: Object.fromEntries(mesures.map((m) => [m.id, { presence: m.presence, part: total ? m.presence / total : null, position: m.position }])) };
  });
  return { points, prompts: new Set(communs.map((c) => c.split('|')[0])).size, ecartes: jours.length - gardes.length };
}
