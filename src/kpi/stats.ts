export type Taux = { oui: number; n: number; taux: number; bas: number; haut: number };

const Z = 1.959964; // 95 %

// Intervalle de Wilson : reste juste avec peu de réponses et près de 0 ou 100 %.
export function wilson(oui: number, n: number): Taux | null {
  if (n === 0) return null;
  const p = oui / n;
  const z2 = Z * Z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const demi = (Z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return { oui, n, taux: p, bas: oui === 0 ? 0 : Math.max(0, centre - demi), haut: oui === n ? 1 : Math.min(1, centre + demi) };
}

export type Ecart = { points: number; bas: number; haut: number; net: boolean };

// Écart entre deux taux, méthode de Newcombe. « net » : l'intervalle ne contient pas zéro.
export function ecart(avant: Taux, apres: Taux): Ecart {
  const d = apres.taux - avant.taux;
  const bas = d - Math.hypot(apres.taux - apres.bas, avant.haut - avant.taux);
  const haut = d + Math.hypot(apres.haut - apres.taux, avant.taux - avant.bas);
  return { points: d, bas, haut, net: bas > 0 || haut < 0 };
}
