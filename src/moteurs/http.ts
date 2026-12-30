// Appel HTTP commun : délai maximal, nouvelles tentatives, messages sans secret.
import { ErreurMoteur } from './types';

const DELAI_MS = 180_000;
const TENTATIVES = 4;
const A_RETENTER = new Set([429, 500, 502, 503, 529]);

const attendre = (ms: number, signal?: AbortSignal) => new Promise<void>((ok, ko) => {
  const minuteur = setTimeout(ok, ms);
  signal?.addEventListener('abort', () => { clearTimeout(minuteur); ko(new ErreurMoteur('Annulé.')); }, { once: true });
});

// Un message d'API peut répéter une partie de la clé : on masque tout ce qui y ressemble.
export function masquer(message: string, cle: string): string {
  return message
    .split(cle).join('[clé]')
    .replace(/\b(sk|pplx)-[\w*.-]+/g, '[clé]')
    .replace(/\bAIza[\w*.-]+/g, '[clé]')
    .slice(0, 300);
}

// Un essai redirige les appels vers un faux serveur local. Toute autre adresse est refusée,
// pour qu'une variable d'environnement ne puisse jamais envoyer une clé ailleurs.
function adresse(url: string): string {
  const essai = process.env.LLM_RADAR_FAUX_SERVEUR;
  if (!essai) return url;
  const cible = new URL(essai);
  if (cible.hostname !== '127.0.0.1') throw new ErreurMoteur('LLM_RADAR_FAUX_SERVEUR doit pointer vers 127.0.0.1.', true);
  const origine = new URL(url);
  return `${cible.origin}/${origine.hostname}${origine.pathname}`;
}

function messageApi(corps: string): string {
  try {
    const j = JSON.parse(corps) as { error?: { message?: string } | string; detail?: unknown };
    if (typeof j.error === 'string') return j.error;
    return j.error?.message ?? (typeof j.detail === 'string' ? j.detail : '');
  } catch {
    return '';
  }
}

export async function appeler(url: string, entetes: Record<string, string>, corps: unknown, cle: string, signal?: AbortSignal): Promise<string> {
  for (let essai = 1; ; essai++) {
    const delai = AbortSignal.timeout(DELAI_MS);
    let statut: number;
    let texte: string;
    let pause: number | null = null;
    try {
      const r = await fetch(adresse(url), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...entetes },
        body: JSON.stringify(corps),
        signal: signal ? AbortSignal.any([signal, delai]) : delai,
        redirect: 'error',
      });
      statut = r.status;
      texte = await r.text();
      const attente = Number(r.headers.get('retry-after'));
      if (Number.isFinite(attente) && attente > 0) pause = Math.min(attente, 60) * 1000;
    } catch (err) {
      if (err instanceof ErreurMoteur) throw err;
      if (signal?.aborted) throw new ErreurMoteur('Annulé.');
      // Pas de nouvel essai après un délai dépassé : la première requête a pu être facturée.
      if (delai.aborted) throw new ErreurMoteur('Pas de réponse après 3 minutes.');
      throw new ErreurMoteur('Connexion impossible au moteur. Vérifiez votre connexion internet.');
    }
    if (statut >= 200 && statut < 300) return texte;

    const detail = masquer(messageApi(texte), cle);
    if (statut === 401 || statut === 403 || /API_KEY_INVALID|API key not valid/i.test(texte)) throw new ErreurMoteur(`Clé refusée (${statut}). Vérifiez-la dans les réglages.`, true);
    if (statut === 402 || /insufficient_quota|exceeded your current quota/i.test(texte)) throw new ErreurMoteur('Crédit épuisé ou facturation non activée chez ce fournisseur.', true);
    if (statut === 404) throw new ErreurMoteur(`Modèle introuvable ou non accessible avec cette clé. ${detail}`.trim(), true);
    if (!A_RETENTER.has(statut) || essai >= TENTATIVES) throw new ErreurMoteur(`Erreur ${statut}. ${detail}`.trim());
    await attendre(pause ?? 1000 * 2 ** (essai - 1) * (0.75 + Math.random() / 2), signal);
  }
}

export function lireJson(texte: string): unknown {
  try {
    return JSON.parse(texte);
  } catch {
    throw new ErreurMoteur('Réponse illisible du moteur.', false, texte);
  }
}
