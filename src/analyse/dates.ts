// Repère dans un prompt une période déjà passée : le moteur répond alors surtout que c'est trop tard.
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const FIN_SAISON: Record<string, number> = { printemps: 6, ete: 9, automne: 12, hiver: 12 }; // dernier mois, l'hiver finit l'année suivante
const sansAccent = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const RANG = new Map(MOIS.map((m, i) => [sansAccent(m), i + 1]));
// Une année seule suivie d'une monnaie est un prix, et « depuis 2020 » ne vise pas une date de voyage ou d'achat.
const PERIODE = new RegExp(`(?<!\\p{L})(depuis\\s+)?(?:(${[...RANG.keys(), ...Object.keys(FIN_SAISON)].join('|')})\\s+)?(20\\d\\d)(?![\\d\\p{L}]|\\s*(?:€|\\$|euros?\\b|dollars?\\b))`, 'gu');
const PRESQUE_FINIE = 15; // jours : « en 2026 » demandé le 30 décembre 2026 n'a plus de sens

export function datePassee(texte: string, maintenant = new Date()): string | null {
  // Les accents retirés un signe à la fois gardent les positions, donc le passage d'origine peut être cité.
  const plie = [...texte.normalize('NFC')].map((c) => sansAccent(c)[0] ?? ' ').join('');
  const limite = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + PRESQUE_FINIE);
  for (const m of plie.matchAll(PERIODE)) {
    if (m[1]) continue;
    const nom = m[2];
    const an = Number(m[3]) + (nom === 'hiver' ? 1 : 0);
    const mois = !nom ? 12 : nom === 'hiver' ? 3 : RANG.get(nom) ?? FIN_SAISON[nom]!;
    if (new Date(an, mois, 1) <= limite) return [...texte.normalize('NFC')].slice(m.index, m.index + m[0].length).join('');
  }
  return null;
}

// Ces rendez-vous ne reviennent pas chaque année : « Coupe du monde 2027 » n'existerait pas. La date reste signalée, sans proposition.
const PAS_ANNUEL = /(?<!\p{L})(?:coupes? du monde|mondial 20\d\d|jeux (?:olympiques|paralympiques)|j\.?o\.?|euro 20\d\d|coupe d['\u2019]afrique|biennales?|triennales?|elections?|presidentielles?|legislatives|municipales|europeennes 20\d\d|exposition universelle)(?!\p{L})/u;

// Même question, à venir : toutes ses périodes avancent d'autant d'années, pour garder un écart comme « 2026-2027 ».
export function avancerDates(texte: string, maintenant = new Date()): string | null {
  let t = texte.normalize('NFC');
  if (!datePassee(t, maintenant) || PAS_ANNUEL.test(sansAccent(t))) return null;
  for (let ans = 0; ans < 30 && datePassee(t, maintenant); ans++) {
    const lettres = [...t];
    const plie = lettres.map((c) => sansAccent(c)[0] ?? ' ').join('');
    for (const m of plie.matchAll(PERIODE)) {
      if (m[1]) continue;
      const debut = m.index + m[0].length - 4;
      lettres.splice(debut, 4, ...String(Number(m[3]) + 1));
    }
    t = lettres.join('');
  }
  return datePassee(t, maintenant) ? null : t;
}

export const dateEnClair = (d = new Date()) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
