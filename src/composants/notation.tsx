// La note d'une marque quand elle est nommée, et les quatre cas : nommée, source, les deux ou aucun.
// Deux lectures séparées : la source n'entre jamais dans la note.
import { BAREME, MIN_NOTE, pointsDe, type Cas, type Note, type QuatreCas } from '@/kpi/calcul';
import type { Mesure, Vue } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';
import { adresse } from './adresse';
import { Compte, Lien } from './base';
import { MIN_COMPARER, nb, NOMS_CAS, pct, pluriel, rang } from './format';

const ORDINAUX = ['première', 'deuxième', 'troisième', 'quatrième'];
const derniere = (i: number) => i === BAREME.length - 1;
export const nomPlace = (i: number) => `${rang(i + 1)}${derniere(i) ? ' ou après' : ''}`;
export const bareme = () => BAREME.map((_, i) => `${nomPlace(i)} ${pointsDe(i + 1)}`).join(', ');

// Sous le seuil : ses places une par une, sans les places à zéro.
export const direPlaces = (n: Note) => n.places.flatMap((k, i) => (k ? [{ place: i + 1, texte: `${nb(k)} fois ${ORDINAUX[i] ?? rang(i + 1)}${derniere(i) ? ' ou après' : ''}` }] : []));
export function direManque(n: Note, vous: boolean): string {
  if (!n.n) return 'aucune réponse pour la calculer';
  if (!n.nommee) return `pas encore ${vous ? 'nommé' : 'nommée'} sur ${pluriel(n.n, 'réponse')}`;
  const reste = MIN_NOTE - n.nommee;
  return reste > 0 ? `encore ${pluriel(reste, 'réponse')} où ${vous ? 'vous êtes nommé' : 'elle est nommée'} avant la note` : '';
}

type Marquee = Mesure['marques'][number];
type Ici = { jours: number; moteur: Mesure['moteur'] };
const vers = (reponses: string, ici: Ici, x: Marquee, f: Record<string, string | number>) => adresse(reponses, { ...ici, base: 'organique', ...(x.marque.cible ? {} : { marque: x.marque_id }), ...f });

export const Places = ({ x, reponses, ici }: { x: Marquee; reponses: string; ici: Ici }) => <>{direPlaces(x.note).map((p, i) => (
  <span key={p.place}>{i > 0 && ', '}<Lien href={vers(reponses, ici, x, { rang: p.place })}>{p.texte}</Lien></span>
))}</>;

// Dans un tableau : la note et le nombre de réponses qui la portent, ou ce qui en tient la place.
export function CaseNote({ x, reponses, ici }: { x: Marquee; reponses: string; ici: Ici }) {
  const { note, nommee, n } = x.note;
  if (note !== null) return <><b>{note}</b><small className="sous">{x.marque.cible ? 'nommé' : 'nommée'} {nb(nommee)} sur {nb(n)}</small></>;
  return <>{nommee ? <span className="places"><Places x={x} reponses={reponses} ici={ici} /></span> : '\u2013'}<small className="sous">{direManque(x.note, Boolean(x.marque.cible))}</small></>;
}

const PISTES: Record<Cas, string> = {
  'nomme-source': "Le meilleur cas : on parle de vous et on s'appuie sur vous.",
  nomme: "On vous connaît, mais la réponse s'appuie sur d'autres sites. À travailler : le contenu de votre site.",
  source: "On vous lit sans vous nommer. À travailler : l'image de marque et la légitimité.",
  absent: 'Ni nommé, ni pris comme source.',
};

// L'axe source n'existe que si le moteur cherche sur le web, qu'il l'a fait, et que le site de la marque est connu.
export const sourceLisible = (m: Pick<Mesure, 'moteur'>, x: { marque: { domaine: string }; source: QuatreCas }) => CATALOGUE[m.moteur].rechercheWeb && x.marque.domaine !== '' && x.source.n > 0;

export function NommeOuSource({ v, m, chemin, rival }: { v: Vue; m: Mesure; chemin: string; rival?: Marquee }) {
  const moi = m.marques.find((x) => x.marque.cible)!;
  if (!moi.note.n) return null;
  const reponses = `${chemin}/reponses`;
  const ici = { jours: v.jours, moteur: m.moteur };
  const web = CATALOGUE[m.moteur].rechercheWeb;
  const nom = CATALOGUE[m.moteur].nom;
  const axe = sourceLisible(m, moi);
  const lui = rival?.presence && (!axe || sourceLisible(m, rival)) ? rival : undefined;
  // Chaque marque a sa propre base : les questions qui ne la nomment pas.
  const base = (x: Marquee) => (axe ? x.source.n : x.note.n);
  type Rangee = { cle: string; titre: string; piste: string; compte: (x: Marquee) => number; filtre: Record<string, string> };
  const lignes: Rangee[] = axe
    ? (['nomme-source', 'nomme', 'source', 'absent'] as const).map((cas) => ({ cle: cas, titre: NOMS_CAS[cas], piste: PISTES[cas], compte: (x) => x.source.cas[cas], filtre: { cas } }))
    : [{ cle: 'nomme', titre: 'Nommé', piste: 'Votre nom est dans la réponse.', compte: (x) => x.note.nommee, filtre: { etat: 'citee' } },
      { cle: 'absent', titre: 'Absent', piste: "Votre nom n'est pas dans la réponse.", compte: (x) => x.note.n - x.note.nommee, filtre: { etat: 'absente' } }];
  const nombre = (x: Marquee, l: Rangee) => {
    const n = l.compte(x);
    return <><Compte n={n} href={vers(reponses, ici, x, l.filtre)} quoi={`${x.marque.nom}, ${l.titre.toLowerCase()}`} />{base(x) >= MIN_COMPARER && <small className="sous">{pct(n / base(x))}</small>}</>;
  };
  const { sansSource, sansRecherche } = moi.source;
  return (
    <section className="zone">
      <div className="entete"><div><h2>Nommé, source, ou les deux</h2>
        <p>{pluriel(base(moi), 'réponse')} de {nom} aux questions qui ne vous nomment pas{axe && sansRecherche > 0 && ', avec recherche web'}. Chaque réponse tombe dans un seul cas.</p></div></div>
      <table className="cas">
        <thead><tr><th>Cas</th><th className="barre"><span className="vh">Part de vos réponses</span></th><th className="num">Vous{lui && <small className="sous">sur {nb(base(moi))}</small>}</th>{lui && <th className="num">{lui.marque.nom}<small className="sous">sur {nb(base(lui))}</small></th>}</tr></thead>
        <tbody>{lignes.map((l) => (
          <tr key={l.cle}><th scope="row">{l.titre}<small>{l.piste}</small></th>
            <td className="barre" aria-hidden="true"><i style={{ width: `${(l.compte(moi) / base(moi)) * 100}%` }} /></td>
            <td className="num"><b>{nombre(moi, l)}</b></td>{lui && <td className="num">{nombre(lui, l)}</td>}</tr>
        ))}</tbody>
      </table>
      <div className="aide">
        {!web ? <p>Source : sans objet, {nom} est interrogé sans recherche web.</p>
          : !moi.marque.domaine ? <p>Votre site n&apos;est pas renseigné. <Lien href={`${chemin}/marque`}>Ajoutez son site</Lien> pour voir s&apos;il sert de source.</p>
          : !axe ? <p>Aucune de ces réponses n&apos;a fait de recherche web : impossible de dire si votre site aurait servi de source.</p>
          : <>
            {sansSource > 0 && <p>{sansSource > 1 ? `${nb(sansSource)} de ces réponses ne citent` : '1 de ces réponses ne cite'} aucune source : personne ne pouvait y être pris comme source.</p>}
            {sansRecherche > 0 && <p>{pluriel(sansRecherche, 'autre')} {sansRecherche > 1 ? 'réponses sont arrivées' : 'réponse est arrivée'} sans recherche web : hors de ce compte.</p>}
            {rival && !lui && <p>{rival.marque.nom} n&apos;a pas de site renseigné. <Lien href={`${chemin}/concurrents#suivis`}>Ajoutez son site</Lien> pour comparer.</p>}
            <p>Une page consultée sans être citée ne compte pas comme source.</p>
          </>}
      </div>
    </section>
  );
}
