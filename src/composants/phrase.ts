// La phrase du dashboard, calculée depuis la base. Elle ne dit un écart que s'il est net.
import { tauxDifferents, type Ecart, type Taux } from '@/kpi/stats';
import { enListe, MIN_COMPARER, nb, pct } from './format';

// Toujours le vrai chiffre : le compte pour un seul moteur, sinon le même pourcentage que son onglet. Jamais « environ une sur dix ».
function part(t: Taux, seul = false): { cle: string; court: string } {
  if (t.oui === 0) return { cle: 'jamais', court: 'jamais' };
  if (t.oui === t.n) return { cle: 'à chaque fois', court: 'à chaque fois' };
  return seul ? { cle: `dans ${nb(t.oui)} réponse${t.oui > 1 ? 's' : ''} sur ${nb(t.n)}`, court: '' } : { cle: `dans ${pct(t.taux)} des réponses`, court: `dans ${pct(t.taux)}` };
}
const citent = (noms: string[], p: ReturnType<typeof part>, dit = false) => {
  const s = noms.length > 1 ? 'nt' : '';
  if (p.cle === 'jamais') return `${enListe(noms)} ne vous cite${s} jamais`;
  return p.cle.startsWith('dans') && dit ? `${enListe(noms)} ${p.court}` : `${enListe(noms)} vous cite${s} ${p.cle}`;
};
const points = (e: Ecart) => { const p = Math.round(e.points * 100); return `${p > 0 ? '+' : p < 0 ? '\u2212' : ''}${Math.abs(p)} point${Math.abs(p) > 1 ? 's' : ''}`; };
const ordre = ['', 'un seul écart net', 'deux écarts nets'];

export type MoteurDit = { nom: string; presence: Taux; evolution: (Ecart & { tropPeu?: boolean }) | null };

// `rang` : la place de la marque, quand un seul moteur est affiché.
export function phrase(tous: MoteurDit[], jours: number, { seul = false, rang = '' } = {}): { presence: string; evolution: string } {
  const l = tous.filter((x) => x.presence.n >= MIN_COMPARER).sort((a, b) => b.presence.taux - a.presence.taux);
  const [haut, bas] = [l[0], l.at(-1)];
  if (!haut || !bas) {
    if (!tous.length) return { presence: '', evolution: '' };
    if (tous.some((x) => x.evolution && !x.evolution.tropPeu)) {
      return { presence: seul ? `Chez ${tous[0]!.nom}, votre marque apparaît dans ${nb(tous[0]!.presence.oui)} réponse${tous[0]!.presence.oui > 1 ? 's' : ''} sur ${nb(tous[0]!.presence.n)}.`
        : `Trop peu de réponses pour comparer les moteurs entre eux : il en faut au moins ${MIN_COMPARER} par moteur.`, evolution: '' };
    }
    return { presence: seul ? `${nb(tous[0]!.presence.n)} réponse${tous[0]!.presence.n > 1 ? 's' : ''} chez ${tous[0]!.nom} : trop peu pour conclure, il en faut au moins ${MIN_COMPARER}.` : `Trop peu de réponses pour conclure : il en faut au moins ${MIN_COMPARER} par moteur.`, evolution: '' };
  }

  let presence: string;
  if (seul) presence = `${citent([haut.nom], part(haut.presence, true))}${rang ? `, ${rang}` : ''}.`;
  else if (l.length <= 4) {
    const groupes = new Map<string, MoteurDit[]>();
    for (const x of l) { const { cle } = part(x.presence); groupes.set(cle, [...(groupes.get(cle) ?? []), x]); }
    let dit = false;
    presence = `${[...groupes.values()].map((g) => {
      const p = part(g[0]!.presence);
      const t = citent(g.map((x) => x.nom), p, dit);
      dit ||= p.cle.startsWith('dans');
      return t;
    }).join(', ')}.`;
  } else if (!tauxDifferents(haut.presence, bas.presence)) presence = `Vos ${l.length} moteurs vous citent à peu près autant.`;
  else {
    const [ph, pb] = [part(haut.presence), part(bas.presence)];
    const noms = (p: ReturnType<typeof part>) => l.filter((x) => part(x.presence).cle === p.cle).map((x) => x.nom);
    // Écart net, mais même pourcentage une fois arrondi : le tableau donne le détail.
    presence = ph.cle === pb.cle ? `Vos ${l.length} moteurs vous citent ${ph.cle}.`
      : `${enListe(noms(ph))} vous cite${noms(ph).length > 1 ? 'nt' : ''} le plus, ${ph.cle}. ${enListe(noms(pb))} le moins, ${pb.court}.`;
  }

  const connus = l.filter((x) => x.evolution && !x.evolution.tropPeu);
  const nets = connus.filter((x) => x.evolution!.net).sort((a, b) => Math.abs(b.evolution!.points) - Math.abs(a.evolution!.points));
  const face = `face aux ${jours} jours d'avant`;
  let evolution = '';
  if (!connus.length && l.some((x) => x.evolution?.tropPeu)) evolution = `Trop peu de réponses pour conclure ${face}.`;
  else if (seul && connus.length) evolution = nets.length ? `${points(nets[0]!.evolution!)} ${face}, écart net.` : `Rien de net n'a bougé ${face}.`;
  else if (connus.length) {
    const dits = enListe(nets.slice(0, 2).map((x) => `${points(x.evolution!)} chez ${x.nom}`));
    evolution = !nets.length ? `Rien de net n'a bougé ${face}.` : `F${face.slice(1)}, ${nets.length > 2 ? `${nets.length} écarts nets, dont ${dits}` : `${ordre[nets.length]} : ${dits}`}.`;
  }
  return { presence, evolution };
}
