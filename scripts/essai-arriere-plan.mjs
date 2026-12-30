// Essai réel, un seul appel facturé : le mode arrière-plan à tarif réduit d'OpenAI accepte-t-il la recherche web ?
//   node scripts/essai-arriere-plan.mjs lancer   envoie la question, une fois pour toutes
//   node scripts/essai-arriere-plan.mjs lire     lit le résultat, gratuit, autant de fois que voulu
// La clé n'est ni affichée ni copiée. L'identifiant et la réponse restent dans data/, hors du dépôt.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dossier = process.env.LLM_RADAR_DATA ?? 'data';
const suivi = join(dossier, 'essai-arriere-plan.json');
const essai = process.env.LLM_RADAR_FAUX_SERVEUR;
if (essai && new URL(essai).hostname !== '127.0.0.1') sortir('LLM_RADAR_FAUX_SERVEUR doit pointer vers 127.0.0.1.');
const URL_API = essai ? `${new URL(essai).origin}/api.openai.com/v1/responses` : 'https://api.openai.com/v1/responses';

// Même demande que src/moteurs/openai.ts, avec les trois réglages du tarif réduit et la conservation chez OpenAI,
// sans laquelle rien ne garantit qu'une réponse attende la réouverture de l'application.
const CORPS = {
  model: 'gpt-6.2-sol',
  input: 'Quels sont les meilleurs sites pour réserver une croisière en Méditerranée ?',
  tools: [{ type: 'web_search', user_location: { type: 'approximate', country: 'FR' } }],
  tool_choice: 'required',
  include: ['web_search_call.action.sources'],
  max_output_tokens: 25_000,
  store: true,
  background: true,
  background_options: { completion_window: '8h' },
  service_tier: 'default',
};

function sortir(message) { console.error(message); process.exit(1); }
function cle() {
  try {
    const c = JSON.parse(readFileSync(join(dossier, 'cles.json'), 'utf8')).openai;
    if (c) return c;
  } catch { /* le message ci-dessous suffit, sans rien montrer du fichier */ }
  return sortir('Aucune clé OpenAI enregistrée dans ce dossier.');
}
async function appel(url, options = {}) {
  const c = cle();
  const r = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(60_000), headers: { Authorization: `Bearer ${c}`, 'Content-Type': 'application/json' } });
  const texte = (await r.text()).split(c).join('[clé]').replace(/\bsk-[\w*.-]+/g, '[clé]');
  return { statut: r.status, texte };
}

async function lancer() {
  // Marqué avant l'envoi : même coupé en plein appel, l'essai ne part jamais deux fois.
  if (existsSync(suivi)) sortir(`Essai déjà lancé. Lisez-le avec « lire », ou supprimez ${suivi} pour repayer un appel.`);
  cle();
  writeFileSync(suivi, JSON.stringify({ envoye: new Date().toISOString() }));
  const { statut, texte } = await appel(URL_API, { method: 'POST', body: JSON.stringify(CORPS) });
  if (statut < 200 || statut >= 300) {
    writeFileSync(suivi, JSON.stringify({ envoye: new Date().toISOString(), refus: statut, texte }));
    sortir(`Refusé par OpenAI (${statut}). ${texte.slice(0, 600)}`);
  }
  const r = JSON.parse(texte);
  writeFileSync(suivi, JSON.stringify({ envoye: new Date().toISOString(), id: r.id }));
  console.log(`Accepté, statut ${r.status}. Fenêtre rendue : ${JSON.stringify(r.background_options ?? null)}. Réponse visée sous 8 heures.`);
}

async function lire() {
  if (!existsSync(suivi)) sortir('Aucun essai lancé dans ce dossier.');
  const s = JSON.parse(readFileSync(suivi, 'utf8'));
  if (!s.id) sortir(s.refus ? `L'envoi a été refusé (${s.refus}).` : "Envoi coupé avant la réponse d'OpenAI : vérifiez votre consommation sur leur site.");
  const { statut, texte } = await appel(`${URL_API}/${encodeURIComponent(s.id)}`);
  if (statut !== 200) sortir(`Lecture refusée (${statut}). ${texte.slice(0, 600)}`);
  const r = JSON.parse(texte);
  if (r.status === 'queued' || r.status === 'in_progress') return console.log(`Toujours en attente (${r.status}).`);
  writeFileSync(join(dossier, 'essai-arriere-plan-reponse.json'), texte);
  const recherches = r.output.filter((e) => e.type === 'web_search_call');
  const facturees = recherches.filter((e) => e.action?.type === 'search').length;
  const notes = r.output.flatMap((e) => e.content ?? []).flatMap((c) => c.annotations ?? []).filter((a) => a.type === 'url_citation');
  const u = r.usage;
  const lus = u?.input_tokens_details?.cached_tokens ?? 0;
  const ecrits = u?.input_tokens_details?.cache_write_tokens ?? 0;
  const jetons = u ? ((u.input_tokens - lus - ecrits) * 2 + lus * 0.1 + ecrits * 2.5 + u.output_tokens * 10) / 1e6 : null;
  console.log([
    `Statut : ${r.status}, traitement ${r.service_tier}, fenêtre ${JSON.stringify(r.background_options ?? null)}`,
    `Recherches facturées : ${facturees}. Pages consultées : ${recherches.flatMap((e) => e.action?.sources ?? []).length}. Sources citées : ${notes.length}`,
    u ? `Tokens : ${u.input_tokens} en entrée, dont ${lus} relus en cache, ${u.output_tokens} en sortie` : 'Aucun compte de tokens rendu',
    jetons === null ? '' : `Coût calculé : ${(jetons + facturees * 0.01).toFixed(4)} $ au tarif normal, ${(jetons * 0.6 + facturees * 0.01).toFixed(4)} $ si la remise de 40 % est appliquée`,
    'La remise réelle se lit dans la page Usage du compte OpenAI.',
  ].filter(Boolean).join('\n'));
}

if (process.argv[2] === 'lancer') await lancer();
else if (process.argv[2] === 'lire') await lire();
else sortir('Usage : node scripts/essai-arriere-plan.mjs lancer | lire');
