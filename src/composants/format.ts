import type { Taux } from '@/kpi/stats';

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const un = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const monnaie = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const nb = (n: number) => nombre.format(n);
export const dec = (n: number) => un.format(n);
export const pct = (t: number) => `${Math.round(t * 100)}\u00a0%`;
export const intervalle = (t: Taux) => `entre ${pct(t.bas)} et ${pct(t.haut)}`;
export const marge = (t: Taux) => `\u00b1\u00a0${Math.round((t.haut - t.bas) * 50)}\u00a0pts`;
export const dollars = (n: number) => (n > 0 && n < 0.01 ? 'moins de 0,01\u00a0$' : `${monnaie.format(n)}\u00a0$`);
export const dateHeure = (iso: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export const jourCourt = (jour: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(`${jour}T12:00:00`));
export const jourLong = (jour: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${jour}T12:00:00`));
export const pluriel = (n: number, mot: string) => `${nb(n)} ${mot.split(' ').map((m) => (n > 1 ? `${m}s` : m)).join(' ')}`;
export const rang = (n: number) => (n === 1 ? '1re' : `${n}e`);
export const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
