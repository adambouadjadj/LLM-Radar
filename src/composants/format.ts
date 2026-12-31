import type { Classement } from '@/kpi/calcul';
import type { Cas } from '@/kpi/calcul';
import type { Taux } from '@/kpi/stats';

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
// La marge prévisionnelle est centrée sur 50 %. Une mesure observée peut être très asymétrique.
export const marge = (t: Taux) => bornesPct(t).join(' à ');
export const margeAttendue = (t: Taux) => `\u00b1\u00a0${Math.round((t.haut - t.bas) * 50)}\u00a0pts`;
export const dollars = (n: number) => (n > 0 && n < 0.01 ? 'moins de 0,01\u00a0$' : `${monnaie.format(n)}\u00a0$`);
export const dateHeure = (iso: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export const jourCourt = (jour: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(`${jour}T12:00:00`));
export const jourLong = (jour: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${jour}T12:00:00`));
export const pluriel = (n: number, mot: string) => `${nb(n)} ${mot.split(' ').map((m) => (n > 1 ? `${m}s` : m)).join(' ')}`;
// Durée restante, arrondie vers le haut : une estimation n'a pas de secondes.
export const duree = (ms: number) => (ms < 60_000 ? "moins d'une minute" : `environ ${nb(Math.ceil(ms / 60_000))}\u00a0min`);
export const poids = (octets: number) => (octets >= 1e9 ? `${dec(octets / 1e9)}\u00a0Go` : `${nb(Math.max(1, Math.round(octets / 1e6)))}\u00a0Mo`);
export const rang = (n: number) => (n === 1 ? '1re' : `${n}e`);
export const NOMS_CAS: Record<Cas, string> = { 'nomme-source': 'Nommé et source', nomme: 'Nommé seulement', source: 'Source seulement', absent: 'Absent' };
export const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

const liste = new Intl.ListFormat('fr', { type: 'conjunction' });
export const enListe = (l: string[]) => liste.format(l);
// Dite partout où des marques se comparent.
export const REGLE = 'Chaque marque, la vôtre comme les autres, est jugée sur toutes les questions qui ne la nomment pas.';
export const MIN_COMPARER = 10; // En dessous, un taux tient à une ou deux réponses : le comparer ferait passer le hasard pour un écart.
// Sous ce seuil, un pourcentage donnerait une précision qui n'existe pas : le compte est écrit à sa place.
export const tauxOuCompte = (t: Taux) => (t.n < MIN_COMPARER ? `${nb(t.oui)} sur ${nb(t.n)}` : pct(t.taux));

// Le rang ne dit « derrière » ou « devant » que si l'écart est net, sinon « proche de ».
export function phraseRang(c: Classement, nom: (id: number) => string): string {
  if (!c.oui) return `Jamais cité sur les ${c.n} réponses`;
  const mots = { egalite: 'à égalité avec', derriere: 'derrière', devant: 'devant', proche: 'proche de' };
  return `${rang(c.rang)} sur ${c.total} marques suivies, ${mots[c.lien]} ${enListe(c.voisins.map(nom))}`;
}
