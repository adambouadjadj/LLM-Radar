import type { Taux } from '@/kpi/stats';
import { segments } from './jours';

type Point = { jour: string; x: number; presence: Taux };

// Même découpage pour le dashboard, ses miniatures et Analytics. Les points isolés gardent leur intervalle.
export function Trace({ points, y, mini, rival }: {
  points: Point[]; y: (v: number) => number; mini?: boolean; rival?: boolean;
}) {
  const couleur = rival ? 'var(--encre-2)' : 'var(--signal)';
  const chemin = (l: Point[], champ: 'haut' | 'bas' | 'taux') =>
    l.map((p) => `${p.x.toFixed(1)} ${y(p.presence[champ]).toFixed(1)}`).join('L');
  return segments(points).map((s) => {
    const der = s.at(-1)!;
    const t = der.presence;
    return (
      <g key={der.jour}>
        {!rival && (s.length > 1
          ? <path d={`M${chemin(s, 'haut')}L${chemin(s.toReversed(), 'bas')}Z`} fill="var(--lavis)" />
          : <rect x={der.x - 3} width="6" y={y(t.haut)} height={Math.max(2, y(t.bas) - y(t.haut))} fill="var(--lavis)" />)}
        {s.length > 1 && <path d={`M${chemin(s, 'taux')}`} fill="none" stroke={couleur} strokeWidth={rival ? 1.5 : 2} strokeLinejoin="round" />}
        <circle cx={der.x} cy={y(t.taux)} r={mini ? 2 : 4} fill={couleur} stroke="var(--surface)" strokeWidth={mini ? 0 : 1.5} />
      </g>
    );
  });
}
