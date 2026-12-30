// Export CSV de toutes les réponses, lisible par un tableur en français (point-virgule, UTF-8 avec BOM).
import { tous } from '@/base/connexion';
import { lireProjet, listerMarques } from '@/base/donnees';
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
  const rangs = new Map(tous<{ reponse_id: number; marque_id: number; rang: number }>(
    'SELECT m.reponse_id, m.marque_id, m.rang FROM mentions m JOIN reponses r ON r.id = m.reponse_id WHERE r.projet_id = ?', id).map((m) => [`${m.reponse_id}|${m.marque_id}`, m.rang]));
  const lignes = tous<Record<string, string | number | null>>(
    `SELECT r.id, r.recu_le, r.lancement_id, p.texte prompt, r.type, r.moteur, r.modele, r.repetition, r.statut, r.recherche_web, r.cout, r.erreur, r.texte,
       (SELECT group_concat(domaine, ' ') FROM (SELECT DISTINCT domaine FROM sources WHERE reponse_id = r.id AND citee = 1)) domaines,
       (SELECT group_concat(domaine, ' ') FROM (SELECT domaine FROM sources WHERE reponse_id = r.id GROUP BY domaine HAVING MAX(citee) = 0)) consultes
     FROM reponses r JOIN prompts p ON p.id = r.prompt_id WHERE r.projet_id = ? AND r.statut IN ('ok','erreur') ORDER BY r.id`, id);
  const entetes = ['id', 'recue_le', 'mesure', 'prompt', 'categorie', 'moteur', 'modele', 'essai', 'statut', 'recherche_web', 'cout_dollars', 'erreur', 'domaines_cites', 'domaines_consultes', ...marques.map((m) => `rang ${m.nom}`), 'reponse'];
  const corps = lignes.map((l) => [
    l.id, l.recu_le, l.lancement_id, l.prompt, NOM_TYPE[l.type as TypePrompt], l.moteur, l.modele, l.repetition, l.statut, l.statut === 'ok' ? (l.recherche_web ? 'oui' : 'non') : '', l.cout, l.erreur, l.domaines, l.consultes,
    // Vide : marque absente. Une réponse en erreur n'a ni rang ni absence.
    ...marques.map((m) => rangs.get(`${l.id}|${m.id}`) ?? null), l.texte,
  ]);
  return new Response(`\uFEFF${[entetes, ...corps].map((l) => l.map(cellule).join(';')).join('\r\n')}\r\n`, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="llm-radar-${id}.csv"`, 'Cache-Control': 'no-store' },
  });
}
