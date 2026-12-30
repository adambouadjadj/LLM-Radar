// Affiche une réponse : marques surlignées, citations cliquables. Le texte lui-même n'est jamais changé.
import type { ReactNode } from 'react';
import { nettoyerUrl } from '@/analyse/domaines';
import { trouver, type Entite } from '@/analyse/mentions';

type Numerotee = { numero: number | null; url: string; domaine: string };
const JETONS = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)[^)\n]*\)|\[(?:web:)?(\d{1,3})\]|\*\*([^*\n]+)\*\*|https?:\/\/[^\s)\]>"'`]+/g;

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
      if (a > i) r.push(texte.slice(i, a));
      r.push(<mark key={a} className={t.id === cible ? 'moi' : undefined}>{texte.slice(a, b)}</mark>);
      i = b;
    }
    if (i < fin) r.push(texte.slice(i, fin));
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
      else r.push(<Externe key={`u${a}`} href={m[0]}>{clair(a, b)}</Externe>);
      i = b;
    }
    if (i < fin) r.push(...clair(i, fin));
    return r;
  };

  return (
    <div className="brut">
      {[...texte.matchAll(/(?:(?!\n\s*\n)[\s\S])+/g)].map((m) => {
        const brut = m[0];
        const debut = m.index + (brut.length - brut.trimStart().length);
        const fin = m.index + brut.trimEnd().length;
        if (debut >= fin) return null;
        const titre = /^#{1,6}\s+(?=[^\n]+$)/.exec(texte.slice(debut, fin));
        return <p key={debut} className={titre ? 'titre' : undefined}>{riche(debut + (titre?.[0].length ?? 0), fin)}</p>;
      })}
    </div>
  );
}
