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
export type Paire = { avant: { oui: number; n: number }; apres: { oui: number; n: number } };

// Écart moyen entre deux périodes, chaque paire (un prompt sur un modèle) pesant autant.
// Sans ce poids égal, changer le nombre de répétitions d'un prompt ferait bouger le total.
// Variance de chaque taux lissée par (oui + 1) / (n + 2) : jamais nulle avec 0 ou 100 %.
export function ecartMoyen(paires: Paire[]): Ecart | null {
  if (!paires.length) return null;
  const variance = ({ oui, n }: { oui: number; n: number }) => {
    const p = (oui + 1) / (n + 2);
    return (p * (1 - p)) / n;
  };
  const points = paires.reduce((a, { avant, apres }) => a + apres.oui / apres.n - avant.oui / avant.n, 0) / paires.length;
  const demi = (Z * Math.sqrt(paires.reduce((a, x) => a + variance(x.avant) + variance(x.apres), 0))) / paires.length;
  const bas = Math.max(-1, points - demi);
  const haut = Math.min(1, points + demi);
  return { points, bas, haut, net: bas > 0 || haut < 0 };
}

// Test binomial exact, bilatéral : partage a contre b aussi inégal que celui-ci par pur hasard moins d'une fois sur vingt ?
// Avec peu de réponses il faut au moins 6 contre 0. Passage par les logarithmes : 0,5^n disparaît quand n est grand.
export function partageNet(a: number, b: number): boolean {
  const n = a + b;
  let log = -n * Math.LN2;
  let queue = Math.exp(log);
  for (let k = 1; k <= Math.min(a, b); k++) {
    log += Math.log((n - k + 1) / k);
    queue += Math.exp(log);
  }
  return a !== b && 2 * queue < 0.05;
}

// Test exact de Fisher, bilatéral, à 5 % : ces deux taux diffèrent-ils plus que le hasard ne le ferait ?
// Il faut au moins 4 réponses de chaque côté, et un passage de 0 à 100 %, pour qu'il réponde oui.
export function tauxDifferents(a: { oui: number; n: number }, b: { oui: number; n: number }): boolean {
  const total = a.oui + b.oui;
  const log = [0];
  for (let i = 1; i <= a.n + b.n; i++) log.push(log[i - 1]! + Math.log(i));
  const choix = (n: number, k: number) => log[n]! - log[k]! - log[n - k]!;
  const proba = (k: number) => Math.exp(choix(a.n, k) + choix(b.n, total - k) - choix(a.n + b.n, total));
  const vue = proba(a.oui) * (1 + 1e-9); // Tolérance d'arrondi entre deux cas aussi probables.
  let somme = 0;
  for (let k = Math.max(0, total - b.n); k <= Math.min(a.n, total); k++) if (proba(k) <= vue) somme += proba(k);
  return somme < 0.05;
}
