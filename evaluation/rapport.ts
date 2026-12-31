import { corpus } from './corpus';
import { mesurer, type Bilan, type Ecart } from './mesurer';
import { rejouer } from './rejouer';

// Liste fermée et séparée des annotations. Chaque écart reste compté.
const connus: Ecart[] = [
  { id: 'homonyme', marque: 'Sillage', mesure: 'mention', attendu: false, obtenu: true },
  { id: 'mise-en-valeur', marque: 'Piste Opale', mesure: 'mention', attendu: true, obtenu: false },
  { id: 'mise-en-valeur', marque: 'Piste Opale', mesure: 'rang', attendu: 1, obtenu: null },
  { id: 'mise-en-valeur', marque: 'Vélune', mesure: 'rang', attendu: 2, obtenu: 1 },
  { id: 'fin-de-phrase', marque: 'Vélune', mesure: 'mention', attendu: false, obtenu: true },
  { id: 'indication-clavier', marque: 'Sillage', mesure: 'citation', attendu: false, obtenu: true },
  { id: 'references-separees', marque: 'Piste Opale', mesure: 'citation', attendu: true, obtenu: false },
];

export function controler(b: Bilan, reference = connus) {
  const absentsDe = (liste: Ecart[], autre: Ecart[]) => liste.filter(e => !autre.some(x =>
    x.id === e.id && x.marque === e.marque && x.mesure === e.mesure && x.attendu === e.attendu && x.obtenu === e.obtenu));
  const nouveaux = absentsDe(b.ecarts, reference);
  const resolus = absentsDe(reference, b.ecarts);
  // Ne pas gagner de points en retirant des positifs ou des négatifs du corpus initial.
  const insuffisant = b.valides < 34 || b.erreurs < 2
    || b.mentions.rappel.total < 30 || b.mentions.vn + b.mentions.fp < 98
    || b.citations.rappel.total < 17 || b.citations.vn + b.citations.fp < 35;
  return { ok: !nouveaux.length && !resolus.length && !insuffisant, insuffisant, nouveaux, resolus };
}

export function evaluer() {
  const bilan = mesurer(corpus, rejouer(corpus));
  return { ...bilan, controle: controler(bilan) };
}

const taux = ({ n, total, taux }: Bilan['rangExact']) =>
  (taux === null ? 'indéfini' : (100 * taux).toFixed(1).replace('.', ',') + ' %') + ` (${n}/${total})`;

export function rapport(b: ReturnType<typeof evaluer>) {
  const ligne = (nom: string, c: Bilan['mentions']) =>
    `${nom} (${c.total}) : précision ${taux(c.precision)}, rappel ${taux(c.rappel)}. VP ${c.vp}, FP ${c.fp}, FN ${c.fn}, VN ${c.vn}.`;
  const valeur = (v: Ecart['obtenu']) => typeof v === 'boolean' ? (v ? 'oui' : 'non') : v ?? 'absent';
  const detail = (e: Ecart) => `${e.id} / ${e.marque} / ${e.mesure} : attendu ${valeur(e.attendu)}, obtenu ${valeur(e.obtenu)}`;
  const { couverture, controle } = b;
  return [
    'Évaluation hors ligne sur exemples fictifs. Aucune estimation en production.',
    `${b.cas} cas, ${b.erreurs} erreurs exclues, ${b.valides} réponses valides.`,
    `Paires réponse et marque : ${b.horsBase} hors base, puis ${b.sansWeb} sans web et ${b.sansSite} sans site pour les citations.`,
    `Couverture : mentions / paires valides ${taux(couverture.mentions)}, citations / paires éligibles ${taux(couverture.citations)}.`,
    ligne('Mentions', b.mentions), ligne('Citations', b.citations),
    `Rang exact ${taux(b.rangExact)}, rang fourni ${taux(couverture.rangs)} sur les mentions attendues.`,
    `Écarts (${b.ecarts.length})`, ...b.ecarts.map(e => (controle.nouveaux.includes(e) ? 'NOUVEAU ' : 'Connu ') + detail(e)),
    ...controle.resolus.map(e => 'Référence à revoir : ' + detail(e)),
    ...(controle.insuffisant ? ['Couverture insuffisante.'] : []),
    controle.ok ? 'Contrôle réussi.' : 'Échec du contrôle.',
  ].join('\n');
}
