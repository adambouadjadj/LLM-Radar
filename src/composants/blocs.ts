// Découpe le Markdown d'une réponse en blocs, par positions dans le texte d'origine : rien n'est réécrit,
// et les marques trouvées par l'analyse gardent leur place exacte.
export type Zone = { d: number; f: number };
export type Bloc =
  | ({ type: 'texte' | 'titre' } & Zone)
  | { type: 'filet'; d: number }
  | { type: 'liste'; d: number; items: (Zone & { repere: string; niveau: number })[] }
  | { type: 'table'; d: number; tete: Zone[]; lignes: Zone[][] };

const TITRE = /^\s{0,3}#{1,6}\s+/;
const FILET = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const ITEM = /^(\s*)([-*\u2022]|\d{1,3}[.)])\s+/;
const REGLE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

export function decouper(texte: string): Bloc[] {
  const lignes: Zone[] = [];
  for (let d = 0; d <= texte.length;) {
    const n = texte.indexOf('\n', d);
    const f = n < 0 ? texte.length : n;
    lignes.push({ d, f });
    d = f + 1;
  }
  const lire = (l?: Zone) => (l ? texte.slice(l.d, l.f) : '');
  const serrer = (d: number, f: number): Zone => {
    while (d < f && /\s/.test(texte[d]!)) d++;
    while (f > d && /\s/.test(texte[f - 1]!)) f--;
    return { d, f };
  };
  const cellules = (l: Zone): Zone[] => {
    const { d, f } = serrer(l.d, l.f);
    const r: Zone[] = [];
    let a = texte[d] === '|' ? d + 1 : d;
    for (let i = a; i < f; i++) if (texte[i] === '|' && texte[i - 1] !== '\\') { r.push(serrer(a, i)); a = i + 1; }
    if (a < f) r.push(serrer(a, f));
    return r;
  };

  const blocs: Bloc[] = [];
  let ouvert: Zone | null = null; // paragraphe en cours
  const fermer = () => { if (ouvert) blocs.push({ type: 'texte', ...serrer(ouvert.d, ouvert.f) }); ouvert = null; };
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i]!;
    const t = lire(l);
    if (!t.trim()) { fermer(); continue; }
    const suivante = lire(lignes[i + 1]);
    if (t.includes('|') && suivante.includes('|') && REGLE.test(suivante) && cellules(l).length === cellules(lignes[i + 1]!).length) {
      fermer();
      const corps: Zone[][] = [];
      let j = i + 2;
      while (j < lignes.length && lire(lignes[j]).includes('|')) corps.push(cellules(lignes[j++]!));
      blocs.push({ type: 'table', d: l.d, tete: cellules(l), lignes: corps });
      i = j - 1;
      continue;
    }
    const titre = TITRE.exec(t);
    if (titre) { fermer(); blocs.push({ type: 'titre', ...serrer(l.d + titre[0].length, l.f) }); continue; }
    if (FILET.test(t)) { fermer(); blocs.push({ type: 'filet', d: l.d }); continue; }
    const dernier = blocs.at(-1);
    const item = ITEM.exec(t);
    if (item) {
      const debutListe = !ouvert && dernier?.type === 'liste' ? dernier : null;
      fermer();
      const neuf = { ...serrer(l.d + item[0].length, l.f), repere: /\d/.test(item[2]!) ? item[2]! : '\u2022', niveau: Math.min(3, Math.floor(item[1]!.replaceAll('\t', '    ').length / 2)) };
      if (debutListe) debutListe.items.push(neuf);
      else blocs.push({ type: 'liste', d: l.d, items: [neuf] });
      continue;
    }
    // Suite d'une puce : ligne en retrait juste après elle.
    if (!ouvert && dernier?.type === 'liste' && /^\s/.test(t)) { dernier.items.at(-1)!.f = serrer(l.d, l.f).f; continue; }
    ouvert = { d: ouvert ? (ouvert as Zone).d : l.d, f: l.f };
  }
  fermer();
  return blocs;
}
