import { marques, type Exemple, type Nom } from './corpus';

export type Prediction = { marque: Nom; eligible: boolean; mention: boolean; rang: number | null; citation: boolean | null };
type Comptes = { vp: number; fp: number; fn: number; vn: number };
export type Ecart = {
  id: string; marque: Nom; mesure: 'mention' | 'citation' | 'rang';
  attendu: boolean | number; obtenu: boolean | number | null;
};

const fraction = (n: number, total: number) => ({ n, total, taux: total ? n / total : null });

function scores({ vp, fp, fn, vn }: Comptes) {
  return { vp, fp, fn, vn, total: vp + fp + fn + vn, precision: fraction(vp, vp + fp), rappel: fraction(vp, vp + fn) };
}

function compter(compte: Comptes, attendu: boolean, obtenu: boolean) {
  if (attendu) compte[obtenu ? 'vp' : 'fn']++;
  else compte[obtenu ? 'fp' : 'vn']++;
}

// Les dénominateurs viennent des annotations. Une divergence de population invalide la comparaison.
export function mesurer(corpus: Exemple[], predictions: Map<string, Prediction[]>) {
  const mentions = { vp: 0, fp: 0, fn: 0, vn: 0 };
  const citations = { ...mentions };
  const ecarts: Ecart[] = [];
  let erreurs = 0, horsBase = 0, sansWeb = 0, sansSite = 0, rendus = 0, exacts = 0;
  const ids = new Set<string>();
  if (!corpus.length) throw Error('Corpus vide');
  for (const c of corpus) {
    const { id, attendu } = c;
    if (!id.trim() || ids.has(id)) throw Error(`Identifiant vide ou en double : ${id}`);
    ids.add(id);
    const lignes = predictions.get(id);
    if (attendu === 'erreur') {
      if (lignes) throw Error(`${id} : erreur comptée comme réponse`);
      erreurs++;
      continue;
    }
    if (!lignes || lignes.length !== marques.length) throw Error(`${id} : réponse ou marque manquante`);
    const { souffle = [], ordre, sites } = attendu;
    for (const liste of [souffle, ordre, sites ?? []]) {
      if (new Set(liste).size !== liste.length || liste.some(n => !marques.some(m => m.nom === n))) {
        throw Error(`${id} : annotation en double ou marque inconnue`);
      }
    }
    for (const { nom: marque, domaine } of marques) {
      const p = lignes.find(x => x.marque === marque);
      const eligible = c.type !== 'marque' && !souffle.includes(marque);
      const mention = ordre.includes(marque);
      const citation = sites?.includes(marque) ?? false;
      const contexte = `${id} / ${marque}`;
      if ((!eligible && (mention || citation)) || (!domaine && citation)) throw Error(`${contexte} : annotation hors base`);
      if (!p || p.eligible !== eligible) throw Error(`${contexte} : base organique incorrecte`);
      if (!eligible) { horsBase++; continue; }

      compter(mentions, mention, p.mention);
      if (mention !== p.mention) ecarts.push({ id, marque, mesure: 'mention', attendu: mention, obtenu: p.mention });
      if (mention) {
        const rang = ordre.indexOf(marque) + 1;
        if (p.rang !== null) rendus++;
        if (p.rang === rang) exacts++;
        else ecarts.push({ id, marque, mesure: 'rang', attendu: rang, obtenu: p.rang });
      }
      if ((p.citation === null) !== (sites === null || !domaine)) throw Error(`${contexte} : base de citation incorrecte`);
      if (sites === null) sansWeb++;
      else if (!domaine) sansSite++;
      else if (p.citation !== null) {
        compter(citations, citation, p.citation);
        if (citation !== p.citation) ecarts.push({ id, marque, mesure: 'citation', attendu: citation, obtenu: p.citation });
      }
    }
  }
  if (predictions.size !== corpus.length - erreurs) throw Error('Réponse inattendue');
  const attendus = mentions.vp + mentions.fn;
  const valides = corpus.length - erreurs;
  const paires = valides * marques.length;
  return {
    cas: corpus.length, erreurs, valides, horsBase, sansWeb, sansSite,
    couverture: {
      mentions: fraction(paires - horsBase, paires),
      citations: fraction(paires - horsBase - sansWeb - sansSite, paires - horsBase),
      rangs: fraction(rendus, attendus),
    },
    mentions: scores(mentions), citations: scores(citations), rangExact: fraction(exacts, attendus), ecarts,
  };
}

export type Bilan = ReturnType<typeof mesurer>;
