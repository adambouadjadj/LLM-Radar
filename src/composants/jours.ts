// Les dates sont déjà locales. Le calcul sur leurs libellés ISO évite les journées de 23 ou 25 heures.
const JOUR = 86_400_000;
export const calendrier = (du: string, au: string) => {
  const debut = Date.parse(du);
  return Array.from({ length: 1 + (Date.parse(au) - debut) / JOUR }, (_, i) =>
    new Date(debut + i * JOUR).toISOString().slice(0, 10));
};

// Ni trait, ni bande de confiance entre deux jours non consécutifs.
export function segments<T extends { jour: string }>(points: T[]): T[][] {
  const groupes: T[][] = [];
  for (const p of points) {
    const dernier = groupes.at(-1);
    if (dernier && Date.parse(p.jour) - Date.parse(dernier.at(-1)!.jour) === JOUR) dernier.push(p);
    else groupes.push([p]);
  }
  return groupes;
}

// Une date sans valeur ne doit pas ouvrir les réponses de la veille ou du lendemain.
export function zoneJour(x: number, pas: number, debut: number, fin: number) {
  const rayon = Math.max(1, Math.min(24, pas / 2));
  const a = Math.max(debut, x - rayon);
  return { x: a, width: Math.min(fin, x + rayon) - a };
}
