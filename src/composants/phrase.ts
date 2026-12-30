// La phrase du dashboard, calculée depuis la base. Elle ne dit un écart que s'il est net.
import { tauxDifferents, type Ecart, type Taux } from '@/kpi/stats';
import { enListe, MIN_COMPARER, nb } from './format';

const PARTS: [number, string, string][] = [[0.1, 'une', 'dix'], [0.2, 'une', 'cinq'], [0.25, 'une', 'quatre'], [1 / 3, 'une', 'trois'], [0.5, 'une', 'deux'], [2 / 3, 'deux', 'trois'], [0.75, 'trois', 'quatre'], [0.9, 'neuf', 'dix']];

// La fraction la plus proche. Zéro et cent pour cent sont dits tels quels, jamais arrondis à une fraction.
function part(t: Taux): { cle: string; complet: string; court: string } {
  const mot = (cle: string) => ({ cle, complet: cle, court: cle });
  if (t.oui === 0) return mot('jamais');
  if (t.oui === t.n) return mot('à chaque fois');
  if (t.taux < 0.05) return mot('presque jamais');
  if (t.taux > 0.95) return mot('presque à chaque fois');
  const [, a, b] = PARTS.reduce((x, y) => (Math.abs(y[0] - t.taux) < Math.abs(x[0] - t.taux) ? y : x));
  return { cle: `${a}/${b}`, complet: `dans environ ${a} réponse${a === 'une' ? '' : 's'} sur ${b}`, court: `dans ${a} sur ${b}` };
}
const citent = (noms: string[], p: ReturnType<typeof part>, dit: boolean) => {
  const s = noms.length > 1 ? 'nt' : '';
  if (p.cle.endsWith('jamais')) return `${enListe(noms)} ne vous cite${s} ${p.cle}`;
  return p.cle.includes('/') && dit ? `${enListe(noms)} ${p.court}` : `${enListe(noms)} vous cite${s} ${p.complet}`;
};
const points = (e: Ecart) => { const p = Math.round(e.points * 100); return `${p > 0 ? '+' : p < 0 ? '\u2212' : ''}${Math.abs(p)} point${Math.abs(p) > 1 ? 's' : ''}`; };
const ordre = ['', 'un seul écart net', 'deux écarts nets'];

export type MoteurDit = { nom: string; presence: Taux; evolution: Ecart | null };

// `rang` : la place de la marque, quand un seul moteur est affiché.
export function phrase(tous: MoteurDit[], jours: number, { seul = false, rang = '' } = {}): { presence: string; evolution: string } {
  const l = tous.filter((x) => x.presence.n >= MIN_COMPARER).sort((a, b) => b.presence.taux - a.presence.taux);
  const [haut, bas] = [l[0], l.at(-1)];
  if (!haut || !bas) {
    if (!tous.length) return { presence: '', evolution: '' };
    return { presence: seul ? `${nb(tous[0]!.presence.n)} réponse${tous[0]!.presence.n > 1 ? 's' : ''} chez ${tous[0]!.nom} : trop peu pour conclure, il en faut au moins ${MIN_COMPARER}.` : `Trop peu de réponses pour conclure : il en faut au moins ${MIN_COMPARER} par moteur.`, evolution: '' };
  }

  let presence: string;
  if (seul) presence = `${citent([haut.nom], part(haut.presence), false)}${rang ? `, ${rang}` : ''}.`;
  else if (l.length <= 4) {
    const groupes = new Map<string, MoteurDit[]>();
    for (const x of l) { const { cle } = part(x.presence); groupes.set(cle, [...(groupes.get(cle) ?? []), x]); }
    let dit = false;
    presence = `${[...groupes.values()].map((g) => {
      const p = part(g[0]!.presence);
      const t = citent(g.map((x) => x.nom), p, dit);
      dit ||= p.cle.includes('/');
      return t;
    }).join(', ')}.`;
  } else if (!tauxDifferents(haut.presence, bas.presence)) presence = `Vos ${l.length} moteurs vous citent à peu près autant.`;
  else {
    const [ph, pb] = [part(haut.presence), part(bas.presence)];
    const noms = (p: ReturnType<typeof part>) => l.filter((x) => part(x.presence).cle === p.cle).map((x) => x.nom);
    // Écart net, mais même fraction une fois arrondi : la fraction suffit, le tableau donne les taux.
    presence = ph.cle === pb.cle ? `Vos ${l.length} moteurs vous citent ${ph.complet}.`
      : `${enListe(noms(ph))} vous cite${noms(ph).length > 1 ? 'nt' : ''} le plus, ${ph.complet}. ${enListe(noms(pb))} le moins, ${pb.court}.`;
  }

  const connus = l.filter((x) => x.evolution);
  const nets = connus.filter((x) => x.evolution!.net).sort((a, b) => Math.abs(b.evolution!.points) - Math.abs(a.evolution!.points));
  const face = `face aux ${jours} jours d'avant`;
  let evolution = '';
  if (seul && connus.length) evolution = nets.length ? `${points(nets[0]!.evolution!)} ${face}, écart net.` : `Rien de net n'a bougé ${face}.`;
  else if (connus.length) {
    const dits = enListe(nets.slice(0, 2).map((x) => `${points(x.evolution!)} chez ${x.nom}`));
    evolution = !nets.length ? `Rien de net n'a bougé ${face}.` : `F${face.slice(1)}, ${nets.length > 2 ? `${nets.length} écarts nets, dont ${dits}` : `${ordre[nets.length]} : ${dits}`}.`;
  }
  return { presence, evolution };
}
