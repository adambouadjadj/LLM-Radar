// Calculs purs des KPI, définis dans docs/brief.md. Aucune lecture de base ici.
import type { Moteur, TypePrompt } from '@/base/types';
import { ecartMoyen, wilson, type Ecart, type Taux, partageNet, tauxDifferents } from './stats';

export type Ligne = {
  id: number; prompt_id: number; lancement_id: number; repetition: number; type: TypePrompt; moteur: Moteur; modele: string; jour: string; recherche_web: boolean;
  // Marques déjà nommées dans le prompt : leur présence dans la réponse ne prouve rien.
  nommees: number[];
  mentions: { marque_id: number; rang: number }[];
  domaines: string[]; // domaines cités, sans doublon
  consultes: string[]; // domaines vus par la recherche du moteur, mais non cités dans cette réponse
  enSource: number[]; // marques suivies dont un domaine est cité
};

export const organiques = (l: Ligne[]) => l.filter((x) => x.type !== 'marque');
export const nomme = (l: Ligne, marque: number) => l.mentions.some((m) => m.marque_id === marque);

// Un concurrent que la question ne soufflait pas est nommé, pas la marque suivie.
export const concurrentSansVous = (l: Ligne, cible: number) => !nomme(l, cible) && l.mentions.some((m) => !l.nommees.includes(m.marque_id));

// Place parmi les marques que la question ne nomme pas. « Alternative à X » fait presque toujours redire X en premier :
// sans cette règle, la première vraie proposition passerait deuxième.
export const rangDe = (l: Ligne, marque: number): number | null => {
  const moi = l.mentions.find((m) => m.marque_id === marque);
  return moi ? 1 + l.mentions.filter((m) => m.rang < moi.rang && !l.nommees.includes(m.marque_id)).length : null;
};

// La règle commune à tous les KPI : une marque est jugée sur toutes les questions qui ne la nomment pas, elle.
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

// Deux marques face à face : seulement les questions qui ne nomment ni l'une ni l'autre.
const sansLesDeux = (l: Ligne[], a: number, b: number) => nonSoufflee(nonSoufflee(l, a), b);

export function position(l: Ligne[], cible: number): number | null {
  const rangs = nonSoufflee(l, cible).flatMap((x) => rangDe(x, cible) ?? []);
  return rangs.length ? rangs.reduce((a, b) => a + b, 0) / rangs.length : null;
}

export type PartDeVoix = { marque_id: number; reponses: number; part: number | null; presence: Taux | null };
// Les marques n'ont pas toutes le même nombre de questions : celle qu'une question nomme y perd une occasion d'être citée.
// La part se calcule donc sur les taux, pas sur les nombres de mentions. À bases égales, c'est le même résultat.
export function partDeVoix(l: Ligne[], marques: number[]): PartDeVoix[] {
  const taux = marques.map((id) => ({ marque_id: id, presence: presence(l, id) }));
  const total = taux.reduce((a, x) => a + (x.presence?.taux ?? 0), 0);
  return taux
    .map((x) => ({ ...x, reponses: x.presence?.oui ?? 0, part: total && x.presence ? x.presence.taux / total : null }))
    .sort((a, b) => (b.presence?.taux ?? -1) - (a.presence?.taux ?? -1));
}

type Compte = { domaine: string; reponses: number }[];

function compter(l: Ligne[], cle: 'domaines' | 'consultes'): Compte {
  const n = new Map<string, number>();
  for (const x of l) for (const d of x[cle]) n.set(d, (n.get(d) ?? 0) + 1);
  return [...n].map(([domaine, reponses]) => ({ domaine, reponses })).sort((a, b) => b.reponses - a.reponses || a.domaine.localeCompare(b.domaine));
}

export const domainesCites = (l: Ligne[]) => compter(l, 'domaines');
// Vide pour un moteur qui ne donne pas la liste des pages consultées.
export const domainesConsultes = (l: Ligne[]) => compter(l, 'consultes');

export const siteCite = (l: Ligne[], marque: number): Taux | null => {
  const avecRecherche = l.filter((x) => x.recherche_web);
  return wilson(avecRecherche.filter((x) => x.enSource.includes(marque)).length, avecRecherche.length);
};

// Points selon la place parmi les marques suivies : 1re, 2e, 3e, 4e ou après.
// Seul endroit où le barème est fixé : le changer change tout l'historique, rien n'est enregistré en base.
export const BAREME = [100, 75, 50, 25] as const;
export const MIN_NOTE = 10; // réponses où la marque est nommée. En dessous, une réponse de plus déplace trop la note
const placeDe = (rang: number) => Math.min(rang, BAREME.length);
export const pointsDe = (rang: number) => BAREME[placeDe(rang) - 1]!;

// La note ne regarde que les réponses où la marque est nommée. Elle se lit toujours avec `nommee` sur `n`.
export type Note = { note: number | null; nommee: number; n: number; places: number[] };
export function noter(l: Ligne[], marque: number): Note {
  const base = nonSoufflee(l, marque);
  const rangs = base.flatMap((x) => rangDe(x, marque) ?? []);
  return {
    note: rangs.length < MIN_NOTE ? null : Math.round(rangs.reduce((a, r) => a + pointsDe(r), 0) / rangs.length),
    nommee: rangs.length, n: base.length, places: BAREME.map((_, i) => rangs.filter((r) => placeDe(r) === i + 1).length),
  };
}

// Nommée dans le texte, prise comme source, les deux ou aucun. Rien si la réponse est arrivée sans recherche web :
// on ne sait alors pas si le site aurait servi de source.
export const CAS = ['nomme-source', 'nomme', 'source', 'absent'] as const;
export type Cas = (typeof CAS)[number];
export function casDe(l: Ligne, marque: number): Cas | null {
  if (!l.recherche_web) return null;
  const source = l.enSource.includes(marque);
  return nomme(l, marque) ? (source ? 'nomme-source' : 'nomme') : source ? 'source' : 'absent';
}
export type QuatreCas = { n: number; cas: Record<Cas, number>; sansSource: number; sansRecherche: number };
export function quatreCas(l: Ligne[], marque: number): QuatreCas {
  const base = nonSoufflee(l, marque);
  const lues = base.filter((x) => x.recherche_web);
  const cas = { 'nomme-source': 0, nomme: 0, source: 0, absent: 0 };
  for (const x of lues) cas[casDe(x, marque)!]++;
  return { n: lues.length, cas, sansSource: lues.filter((x) => !x.domaines.length).length, sansRecherche: base.length - lues.length };
}

// À périmètre constant : seuls comptent les couples prompt et modèle présents dans les deux périodes,
// avec le même poids. Ajouter un prompt ou changer de modèle ne passe donc pas pour une évolution.
export const MIN_PAR_PERIODE = 4;
export function couplesCommuns(avant: Ligne[], apres: Ligne[], marque: number) {
  const cle = (x: Ligne) => `${x.prompt_id}|${x.moteur}|${x.modele}`;
  const a = grouper(organiques(avant), cle);
  return [...grouper(organiques(apres), cle)].flatMap(([k, l]) => {
    const ta = presence(a.get(k) ?? [], marque);
    const tb = presence(l, marque);
    if (!ta || !tb) return [];
    const { prompt_id, moteur, modele } = l[0]!;
    return [{ prompt_id, moteur, modele, avant: ta, apres: tb, tropPeu: Math.min(ta.n, tb.n) < MIN_PAR_PERIODE }];
  });
}

// Même sélection que « Ce qui a bougé ». S'il reste un seul couple, Fisher doit confirmer.
export function ecartPeriodes(paires: ReturnType<typeof couplesCommuns>): Ecart & { tropPeu: boolean; ecartes: number } {
  const retenues = paires.filter((p) => !p.tropPeu);
  const ecartes = paires.length - retenues.length;
  // Sans couple suffisant, conserver l'écart descriptif interne, jamais affiché ni qualifié de net.
  const tropPeu = retenues.length === 0;
  const e = ecartMoyen(tropPeu ? paires : retenues)!;
  const net = !tropPeu && e.net && (retenues.length > 1 || tauxDifferents(retenues[0]!.avant, retenues[0]!.apres));
  return { ...e, net, tropPeu, ecartes };
}

export function evolution(avant: Ligne[], apres: Ligne[], marque: number) {
  const paires = couplesCommuns(avant, apres, marque);
  return paires.length ? ecartPeriodes(paires) : null;
}

// Combien de fois `autre` apparaît avant la marque suivie, quand la réponse nomme les deux.
export function duel(l: Ligne[], cible: number, autre: number): { devant: number; n: number } {
  const communes = sansLesDeux(l, cible, autre).filter((x) => nomme(x, cible) && nomme(x, autre));
  return { devant: communes.filter((x) => rangDe(x, autre)! < rangDe(x, cible)!).length, n: communes.length };
}

// Place de la marque suivie parmi les marques suivies, par taux de présence. Même taux, même rang.
export type Classement = { rang: number; total: number; oui: number; n: number; lien: 'egalite' | 'derriere' | 'devant' | 'proche'; voisins: number[] };
export function classer(l: Ligne[], marques: number[], cible: number): Classement | null {
  const scores = marques.flatMap((id) => { const p = presence(l, id); return p ? [{ id, oui: p.oui, n: p.n }] : []; });
  const moi = scores.find((s) => s.id === cible);
  if (!moi || scores.length < 2 || !scores.some((s) => s.oui > 0)) return null;
  // Les bases diffèrent d'une marque à l'autre : on compare des taux, en entiers pour que deux taux égaux le restent.
  const face = (a: { oui: number; n: number }, b: { oui: number; n: number }) => a.oui * b.n - b.oui * a.n;
  const autres = scores.filter((s) => s.id !== cible);
  const place = { rang: 1 + autres.filter((s) => face(s, moi) > 0).length, total: scores.length, oui: moi.oui, n: moi.n };
  const egaux = autres.filter((s) => face(s, moi) === 0);
  if (egaux.length) return { ...place, lien: 'egalite', voisins: egaux.map((s) => s.id) };
  // Voisin : la marque juste au-dessus, ou juste en dessous pour la première.
  const cote = (place.rang > 1 ? autres.filter((s) => face(s, moi) > 0) : autres).sort((a, b) => (place.rang > 1 ? face(a, b) : face(b, a)));
  const voisins = cote.filter((s) => face(s, cote[0]!) === 0).map((s) => s.id);
  const sens = place.rang > 1 ? -1 : 1;
  return { ...place, lien: voisins.every((v) => avantage(l, cible, v) === sens) ? (sens < 0 ? 'derriere' : 'devant') : 'proche', voisins };
}

// 1 si `a` est nettement plus citée que `b`, -1 si c'est l'inverse, 0 si rien n'est net. Les deux marques sont lues dans
// les mêmes réponses, à des questions qui ne nomment ni l'une ni l'autre : seules comptent celles qui citent l'une sans l'autre.
export function avantage(l: Ligne[], a: number, b: number): 1 | -1 | 0 {
  const seuls = sansLesDeux(l, a, b).filter((x) => nomme(x, a) !== nomme(x, b));
  const n = seuls.filter((x) => nomme(x, a)).length;
  return !partageNet(n, seuls.length - n) ? 0 : n * 2 > seuls.length ? 1 : -1;
}

// Toutes les marques, jour par jour, sur un même ensemble de prompts qui pèsent autant.
// Une marque n'est lue que sur les prompts qui ne la nomment pas. Un prompt manquant un jour y prend sa moyenne des autres jours gardés : le retirer ferait bouger la courbe
// sans qu'aucune réponse n'ait changé. Un jour trop incomplet est écarté, sans réduire les autres.
export type JourMarques = { jour: string; prompts: number; marques: Record<number, { presence: number | null; part: number | null; position: number | null }> };
export function parJour(l: Ligne[], marques: number[]): { points: JourMarques[]; prompts: number; ecartes: number } {
  const base = l.filter((x) => marques.some((id) => !x.nommees.includes(id)));
  const total = new Set(base.map((x) => x.jour)).size;
  // Un autre modèle n'est pas comparable : on suit celui de la réponse la plus récente.
  const modele = base.reduce<Ligne | null>((a, x) => (!a || x.jour > a.jour || (x.jour === a.jour && x.id > a.id) ? x : a), null)?.modele;
  let jours = [...grouper(base.filter((x) => x.modele === modele), (x) => x.jour)].sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([jour, x]) => ({ jour, prompts: grouper(x, (y) => y.prompt_id) }));
  let reference = new Set<number>();
  let gardes = jours;
  while (jours.length) {
    // Référence : les prompts mesurés au moins un jour sur deux.
    const presents = new Map<number, number>();
    for (const j of jours) for (const p of j.prompts.keys()) presents.set(p, (presents.get(p) ?? 0) + 1);
    reference = new Set([...presents].filter(([, n]) => n * 2 >= jours.length).map(([p]) => p));
    gardes = jours.filter((j) => reference.size > 0 && [...j.prompts.keys()].filter((p) => reference.has(p)).length * 3 >= reference.size * 2); // deux tiers au moins
    if (gardes.length * 2 >= jours.length) break;
    // Liste de prompts remplacée en cours de période : on repart des jours les plus récents.
    jours = jours.slice(1);
  }
  const moyenne = (v: number[]) => v.reduce((a, x) => a + x, 0) / v.length;
  // Par prompt et par jour : part des réponses qui nomment chaque marque, et rang cumulé par réponse.
  type Lue = { presence: number; rangs: number } | null; // rien si le prompt nomme la marque
  const lire = (g: Ligne[]) => marques.map((id): Lue => (g[0]!.nommees.includes(id) ? null : { presence: g.filter((x) => nomme(x, id)).length / g.length, rangs: g.reduce((a, x) => a + (rangDe(x, id) ?? 0), 0) / g.length }));
  const moyennes = (l: Lue[][]) => marques.map((_, k): Lue => {
    const v = l.flatMap((x) => x[k] ?? []);
    return v.length ? { presence: moyenne(v.map((x) => x.presence)), rangs: moyenne(v.map((x) => x.rangs)) } : null;
  });
  const lus = gardes.map(({ jour, prompts }) => ({ jour, valeurs: new Map([...prompts].filter(([p]) => reference.has(p)).map(([p, g]) => [p, lire(g)])) }));
  // Un prompt sans aucune réponse dans les jours gardés n'a pas de moyenne : il sort de la référence.
  const habituel = new Map([...reference].flatMap((p) => {
    const connus = lus.flatMap((j) => { const v = j.valeurs.get(p); return v ? [v] : []; });
    return connus.length ? [[p, moyennes(connus)] as const] : [];
  }));
  const points = lus.map(({ jour, valeurs }) => {
    const jourComplet = moyennes([...habituel].map(([p, m]) => valeurs.get(p) ?? m));
    const somme = jourComplet.reduce((a, m) => a + (m?.presence ?? 0), 0);
    return { jour, prompts: valeurs.size, marques: Object.fromEntries(jourComplet.map((m, k) => [marques[k]!, { presence: m?.presence ?? null, part: m && somme ? m.presence / somme : null, position: m?.presence ? m.rangs / m.presence : null }])) };
  });
  return { points, prompts: habituel.size, ecartes: total - gardes.length };
}
