// Signes dessinés en SVG. Un trait = une réponse : sa hauteur dit le rang de la marque.
import type { ReactNode } from 'react';
import type { Taux } from '@/kpi/stats';
import { intervalle, pct } from './format';

export const ABSENTE = 0;
export const ERREUR = -1;
const HAUTEURS = [20, 14, 10, 6];

// `rang` : 1 et plus si la marque est citée, 0 si elle est absente, -1 si l'appel a échoué.
export function Trait({ rang, x = 0, l = 5 }: { rang: number; x?: number; l?: number }) {
  if (rang === ERREUR) return <path d={`M${x} 16l${l} 5m0 -5l${-l} 5`} stroke="var(--alerte)" strokeWidth="1.5" />;
  if (rang === ABSENTE) return <rect x={x} y="20" width={l} height="2" fill="var(--creux)" />;
  const h = HAUTEURS[Math.min(rang, 4) - 1]!;
  return <rect x={x} y={22 - h} width={l} height={h} fill="var(--signal)" />;
}
export const Picto = ({ rang }: { rang: number }) => <svg width="6" height="22" viewBox="0 0 6 22" aria-hidden="true"><Trait rang={rang} /></svg>;
export const Croix = () => <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true"><path d="M1 1l6 6m0-6l-6 6" stroke="currentColor" strokeWidth="1.6" /></svg>;

export const Legende = ({ children }: { children?: ReactNode }) => (
  <div className="legende">
    <span><Picto rang={1} />citée en 1er</span><span><Picto rang={2} />2e</span><span><Picto rang={3} />3e</span><span><Picto rang={4} />4e ou après</span>
    <span><Picto rang={ABSENTE} />absente</span><span><Picto rang={ERREUR} />erreur, non comptée</span>{children}
  </div>
);

export const Logo = () => (
  <svg width="30" height="22" viewBox="0 0 30 22" aria-hidden="true">
    <rect width="5" height="22" fill="var(--signal)" /><rect x="8" y="7" width="5" height="15" fill="var(--signal)" />
    <rect x="16" y="13" width="5" height="9" fill="var(--signal)" /><rect x="24" y="19" width="5" height="3" fill="var(--encre-3)" />
  </svg>
);

// Bande = intervalle à 95 %, point = taux mesuré, toujours sur une échelle de 0 à 100.
export function Intervalle({ t, moi = true, l = 170 }: { t: Taux | null; moi?: boolean; l?: number }) {
  if (!t) return <span className="pale">pas de réponse</span>;
  const x = (v: number) => 4 + v * (l - 8);
  const c = moi ? 'var(--signal)' : 'var(--neutre)';
  return (
    <svg className="ic" width={l} height="16" viewBox={`0 0 ${l} 16`} role="img" aria-label={`${pct(t.taux)}, ${intervalle(t)}`}>
      <rect x="4" y="7.5" width={l - 8} height="1" fill="var(--trait)" />
      <rect x={x(t.bas)} y="5" width={Math.max(2, x(t.haut) - x(t.bas))} height="6" rx="1" fill={c} opacity=".38" />
      <circle cx={x(t.taux)} cy="8" r="5" fill={c} stroke="var(--surface)" strokeWidth="2" />
    </svg>
  );
}
