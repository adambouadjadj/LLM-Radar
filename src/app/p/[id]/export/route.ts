// Export CSV de toutes les réponses, lisible par un tableur en français (point-virgule, UTF-8 avec BOM).
import { tous } from '@/base/connexion';
import { lireProjet, listerMarques } from '@/base/donnees';
import { NOMS_CAS } from '@/composants/format';
import { casDe, nonSoufflee, organiques, pointsDe, rangDe } from '@/kpi/calcul';
import { chargerLignes } from '@/kpi/lignes';
import { NOM_TYPE, type TypePrompt } from '@/base/types';

// Un texte qui commence par =, +, - ou @ serait exécuté comme une formule par le tableur.
const cellule = (v: unknown) => {
  const t = v === null || v === undefined ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v);
  const sur = typeof v !== 'number' && /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
  return /[";\n\r]/.test(sur) ? `"${sur.replaceAll('"', '""')}"` : sur;
};

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || !lireProjet(id)) return new Response('Suivi introuvable.', { status: 404 });
  const marques = listerMarques(id);
  const valides = chargerLignes(id);
  const parId = new Map(valides.map((x) => [x.id, x]));
  const lignes = tous<Record<string, string | number | null>>(
    `SELECT r.id, r.recu_le, r.lancement_id, p.texte prompt, r.type, r.moteur, r.modele, r.repetition, r.statut, r.recherche_web, r.cout, r.erreur, r.texte,
       (SELECT group_concat(domaine, ' ') FROM (SELECT DISTINCT domaine FROM sources WHERE reponse_id = r.id AND citee = 1)) domaines,
       (SELECT group_concat(domaine, ' ') FROM (SELECT domaine FROM sources WHERE reponse_id = r.id GROUP BY domaine HAVING MAX(citee) = 0)) consultes
     FROM reponses r JOIN prompts p ON p.id = r.prompt_id WHERE r.projet_id = ? AND r.statut IN ('ok','erreur') ORDER BY r.id`, id);
  // Cas et points de la marque suivie, sur les seules réponses qui comptent pour elle : questions qui ne la nomment pas.
  const cible = marques.find((m) => m.cible)!;
  const lues = new Map(nonSoufflee(organiques(valides), cible.id).map((x) => [x.id, x]));
  const notation = (r: number) => {
    const x = lues.get(r);
    if (!x) return [null, null];
    const place = rangDe(x, cible.id);
    const cas = cible.domaine ? casDe(x, cible.id) : null;
    return [cas ? NOMS_CAS[cas] : place ? 'Nommé' : 'Non nommé', place && pointsDe(place)];
  };
  const entetes = ['id', 'recue_le', 'mesure', 'prompt', 'categorie', 'moteur', 'modele', 'essai', 'statut', 'recherche_web', 'cout_dollars', 'erreur', 'domaines_cites', 'domaines_consultes', 'cas', 'points', ...marques.map((m) => `rang ${m.nom}`), 'reponse'];
  const corps = lignes.map((l) => [
    l.id, l.recu_le, l.lancement_id, l.prompt, NOM_TYPE[l.type as TypePrompt], l.moteur, l.modele, l.repetition, l.statut, l.statut === 'ok' ? (l.recherche_web ? 'oui' : 'non') : '', l.cout, l.erreur, l.domaines, l.consultes, ...notation(Number(l.id)),
    // Vide : marque absente. Une réponse en erreur n'a ni rang ni absence.
    ...marques.map((m) => { const x = parId.get(Number(l.id)); return x ? rangDe(x, m.id) : null; }), l.texte,
  ]);
  return new Response(`\uFEFF${[entetes, ...corps].map((l) => l.map(cellule).join(';')).join('\r\n')}\r\n`, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="llm-radar-${id}.csv"`, 'Cache-Control': 'no-store' },
  });
}
