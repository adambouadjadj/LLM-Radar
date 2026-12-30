import type { Classement } from '@/kpi/calcul';
import { tauxDifferents, type Taux } from '@/kpi/stats';

// Espaces insécables du français, posées à l'affichage seulement : « 2 500 » et « ? » ne passent plus seuls à la ligne.
// Même longueur que l'original : les positions des marques restent justes.
export const typo = (t: string) => t.replace(/ (?=[?!:;\u00bb%\u20ac])|(?<=\u00ab) |(?<=\d) (?=\d{3}(?!\d))/g, '\u00a0');

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const un = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const monnaie = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const nb = (n: number) => nombre.format(n);
export const dec = (n: number) => un.format(n);
const entier = (t: number) => `${Math.round(t * 100)}\u00a0%`;
// 1 sur 300 n'est pas zéro, 299 sur 300 n'est pas tout. Les bornes d'une marge, elles, restent arrondies.
export const pct = (t: number) => (t > 0 && t < 0.005 ? 'moins de 1\u00a0%' : t < 1 && t >= 0.995 ? 'plus de 99\u00a0%' : entier(t));
export const bornesPct = (t: Taux) => [entier(t.bas), entier(t.haut)] as const;
export const intervalle = (t: Taux) => `entre ${entier(t.bas)} et ${entier(t.haut)}`;
export const marge = (t: Taux) => `\u00b1\u00a0${Math.round((t.haut - t.bas) * 50)}\u00a0pts`;
export const dollars = (n: number) => (n > 0 && n < 0.01 ? 'moins de 0,01\u00a0$' : `${monnaie.format(n)}\u00a0$`);
export const dateHeure = (iso: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export const jourCourt = (jour: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(`${jour}T12:00:00`));
export const jourLong = (jour: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${jour}T12:00:00`));
export const pluriel = (n: number, mot: string) => `${nb(n)} ${mot.split(' ').map((m) => (n > 1 ? `${m}s` : m)).join(' ')}`;
// Durée restante, arrondie vers le haut : une estimation n'a pas de secondes.
export const duree = (ms: number) => (ms < 60_000 ? "moins d'une minute" : `environ ${nb(Math.ceil(ms / 60_000))}\u00a0min`);
export const poids = (octets: number) => (octets >= 1e9 ? `${dec(octets / 1e9)}\u00a0Go` : `${nb(Math.max(1, Math.round(octets / 1e6)))}\u00a0Mo`);
export const rang = (n: number) => (n === 1 ? '1re' : `${n}e`);
export const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

// Résume la présence, moteurs triés du plus au moins cité. À égalité une fois arrondi, on ne désigne pas de gagnant.
const liste = new Intl.ListFormat('fr', { type: 'conjunction' });
export const enListe = (l: string[]) => liste.format(l);
export const MIN_COMPARER = 10; // En dessous, un taux tient à une ou deux réponses : le comparer ferait passer le hasard pour un écart.
export function comparer(tous: { nom: string; presence: Taux }[]): string {
  const l = tous.length > 1 ? tous.filter((x) => x.presence.n >= MIN_COMPARER) : tous;
  const peu = tous.filter((x) => !l.includes(x));
  if (peu.length && !l.length) return `Trop peu de réponses pour comparer les moteurs : il en faut au moins ${MIN_COMPARER} chacun.`;
  return classerMoteurs(l) + (peu.length ? ` Trop peu de réponses pour comparer ${enListe(peu.map((x) => `${x.nom} (${nb(x.presence.n)})`))}.` : '');
}
function classerMoteurs(l: { nom: string; presence: Taux }[]): string {
  const [haut, bas] = [l[0], l.at(-1)];
  if (!haut || !bas) return 'Aucune réponse valide sur cette période.';
  if (l.length === 1) return `${pluriel(haut.presence.n, 'réponse')} chez ${haut.nom}, dont ${nb(haut.presence.oui)} où vous êtes cité.`;
  const a = (t: Taux) => pct(t.taux);
  const noms = (t: Taux) => enListe(l.filter((x) => a(x.presence) === a(t)).map((x) => x.nom));
  if (haut.presence.oui === 0) return `Jamais cité chez ${noms(haut.presence)}.`;
  if (a(haut.presence) === a(bas.presence)) return `Cité aussi souvent chez ${noms(haut.presence)} (${a(haut.presence)}).`;
  // Le premier et le dernier ne se distinguent pas du hasard : on donne les taux, sans désigner de gagnant.
  if (!tauxDifferents(haut.presence, bas.presence)) return `Cité chez ${enListe(l.map((x) => `${x.nom} (${a(x.presence)})`))} : écart trop petit pour les départager.`;
  return `Le plus souvent cité chez ${noms(haut.presence)} (${a(haut.presence)}), le moins chez ${noms(bas.presence)} (${a(bas.presence)}).`;
}

// Le rang ne dit « derrière » ou « devant » que si l'écart est net, sinon « proche de ».
export function phraseRang(c: Classement, nom: (id: number) => string): string {
  if (!c.oui) return `Jamais cité sur les ${c.n} réponses aux prompts sans marque`;
  const mots = { egalite: 'à égalité avec', derriere: 'derrière', devant: 'devant', proche: 'proche de' };
  return `${rang(c.rang)} sur ${c.total} hors prompts avec marque, ${mots[c.lien]} ${enListe(c.voisins.map(nom))}`;
}
