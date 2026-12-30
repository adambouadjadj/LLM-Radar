// Affiche une réponse : marques surlignées, citations cliquables. Seule la mise en forme Markdown est rendue, le texte enregistré n'est jamais changé.
import type { ReactNode } from 'react';
import { nettoyerUrl } from '@/analyse/domaines';
import { trouver, type Entite } from '@/analyse/mentions';
import { decouper, type Zone } from './blocs';
import { typo } from './format';

type Numerotee = { numero: number | null; url: string; domaine: string };
// Dernier cas : repère de citation interne que Perplexity laisse parfois dans son texte, illisible à l'écran.
const JETONS = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)[^)\n]*\)|\[(?:web:)?(\d{1,3})\]|\*\*([^*\n]+)\*\*|https?:\/\/[^\s)\]>"'`]+|(?<![\w*])\*([^*\s](?:[^*\n]*[^*\s])?)\*(?![\w*])|\ue200[^\ue201\n]*\ue201/g;

const Externe = ({ href, children, nom }: { href: string; children: ReactNode; nom?: string }) => {
  const url = nettoyerUrl(href);
  return url ? <a href={url} target="_blank" rel="noopener noreferrer" aria-label={nom}>{children}</a> : <>{children}</>;
};

export function Texte({ texte, marques, cible, sources = [] }: { texte: string; marques: Entite[]; cible: number; sources?: Numerotee[] }) {
  const trouvailles = trouver(texte, marques);

  // Texte simple entre deux positions, avec les marques surlignées aux places exactes trouvées par l'analyse.
  const clair = (debut: number, fin: number): ReactNode[] => {
    const r: ReactNode[] = [];
    let i = debut;
    for (const t of trouvailles) {
      if (t.fin <= i || t.debut >= fin) continue;
      const a = Math.max(t.debut, i);
      const b = Math.min(t.fin, fin);
      if (a > i) r.push(typo(texte.slice(i, a)));
      r.push(<mark key={a} className={t.id === cible ? 'moi' : undefined}>{texte.slice(a, b)}</mark>);
      i = b;
    }
    if (i < fin) r.push(typo(texte.slice(i, fin)));
    return r;
  };
  const riche = (debut: number, fin: number): ReactNode[] => {
    const r: ReactNode[] = [];
    let i = debut;
    for (const m of texte.slice(debut, fin).matchAll(JETONS)) {
      const a = debut + m.index;
      const b = a + m[0].length;
      if (a > i) r.push(...clair(i, a));
      if (m[2]) r.push(<Externe key={`l${a}`} href={m[2]}>{clair(a + 1, a + 1 + m[1]!.length)}</Externe>);
      else if (m[3]) {
        const s = sources.find((x) => x.numero === Number(m[3]));
        r.push(s ? <Externe key={`n${a}`} href={s.url} nom={`Source ${m[3]}, ${s.domaine}`}>{m[0]}</Externe> : m[0]);
      } else if (m[4]) r.push(<strong key={`g${a}`}>{riche(a + 2, b - 2)}</strong>);
      else if (m[5]) r.push(<em key={`i${a}`}>{riche(a + 1, b - 1)}</em>);
      else if (m[0][0] !== '\ue200') r.push(<Externe key={`u${a}`} href={m[0]}>{clair(a, b)}</Externe>);
      i = b;
    }
    if (i < fin) r.push(...clair(i, fin));
    return r;
  };

  const zone = (z: Zone) => riche(z.d, z.f);
  return (
    <div className="brut">
      {decouper(texte).map((b) => {
        if (b.type === 'filet') return <hr key={b.d} />;
        if (b.type === 'liste') return <ul key={b.d}>{b.items.map((x) => <li key={x.d} style={{ '--niveau': x.niveau } as React.CSSProperties}><span>{x.repere}</span><div>{zone(x)}</div></li>)}</ul>;
        if (b.type === 'table') return (
          <div key={b.d} className="scroll" role="region" aria-label="Tableau de la réponse" tabIndex={0}><table>
            <thead><tr>{b.tete.map((c, i) => <th key={i}>{zone(c)}</th>)}</tr></thead>
            <tbody>{b.lignes.map((l, i) => <tr key={i}>{l.map((c, k) => <td key={k}>{zone(c)}</td>)}</tr>)}</tbody>
          </table></div>
        );
        return <p key={b.d} className={b.type === 'titre' ? 'titre' : undefined}>{zone(b)}</p>;
      })}
    </div>
  );
}
