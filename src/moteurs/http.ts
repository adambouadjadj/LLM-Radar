// Appel HTTP commun : délai maximal, nouvelles tentatives, messages sans secret.
import { ErreurMoteur, LimiteMoteur, PanneMoteur } from './types';

const DELAI_MS = 180_000;
const TENTATIVES = 4;
const A_RETENTER = new Set([429, 500, 502, 503, 529]);
// Réseau pas encore revenu, à la sortie de veille par exemple : la demande n'est jamais partie, la refaire ne coûte rien.
const NON_ENVOYEE = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ENETUNREACH', 'ENETDOWN', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT']);
export const pauses = { reseau: [5_000, 20_000, 40_000] }; // les tests les mettent à zéro
const codeReseau = (err: unknown): string => {
  const c = (err as { cause?: { code?: string; errors?: { code?: string }[] } })?.cause;
  return c?.code ?? c?.errors?.[0]?.code ?? '';
};

const attendre = (ms: number, signal?: AbortSignal) => new Promise<void>((ok, ko) => {
  const minuteur = setTimeout(ok, ms);
  signal?.addEventListener('abort', () => { clearTimeout(minuteur); ko(new ErreurMoteur('Annulé.')); }, { once: true });
});

// Un message d'API peut répéter une partie de la clé : on masque tout ce qui y ressemble.
export function masquer(message: string, cle: string): string {
  return message
    .split(cle).join('[clé]')
    .replace(/\b(sk|pplx)-[\w*.-]+/g, '[clé]')
    .replace(/\bAIza[\w*.-]+/g, '[clé]');
}

// Un refus 429 a trois sens : trop d'appels par minute (on attend), limite du jour ou crédit (inutile d'insister).
// Google écrit « exceeded your current quota » dans les trois cas : seul le détail joint les distingue.
export function lireLimite(texte: string): { genre: 'credit' | 'plafond' | 'jour' | 'minute' | 'inconnu'; pause: number | null } {
  const delai = Number(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(texte)?.[1]);
  const pause = delai > 0 ? Math.min(delai, 60) * 1000 : null;
  if (/spend_limit_exceeded/i.test(texte)) return { genre: 'plafond', pause };
  if (/insufficient_quota|credit_balance_exhausted/i.test(texte)) return { genre: 'credit', pause };
  if (/PerDay|(?:requests|tokens) per day|\((?:RPD|TPD)\)/i.test(texte)) return { genre: 'jour', pause };
  if (/PerMinute/.test(texte) || pause) return { genre: 'minute', pause };
  return { genre: /exceeded your current quota/i.test(texte) ? 'inconnu' : 'minute', pause };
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
      if (delai.aborted) throw new PanneMoteur('Pas de réponse après 3 minutes.');
      if (essai < TENTATIVES && NON_ENVOYEE.has(codeReseau(err))) {
        await attendre(pauses.reseau[essai - 1]!, signal);
        continue;
      }
      throw new PanneMoteur('Connexion impossible au moteur. Vérifiez votre connexion internet.');
    }
    if (statut >= 200 && statut < 300) return texte;

    const detail = masquer(messageApi(texte), cle).slice(0, 300);
    // Le refus complet est gardé, sans la clé : c'est lui qui dit quelle limite a été atteinte.
    const refus = masquer(texte, cle).slice(0, 4000);
    if (/free tier is not available in your country/i.test(texte)) throw new ErreurMoteur('Offre gratuite non disponible dans votre pays.', true, refus);
    if (/unsupported_country|(?:country|region|territory|location)[^"]{0,60} (?:is )?not supported/i.test(texte)) throw new ErreurMoteur('Pays non pris en charge par ce fournisseur, d\'après votre connexion.', true, refus);
    if (statut === 401 || statut === 403 || /API_KEY_INVALID|API key not valid/i.test(texte)) throw new ErreurMoteur(`Clé refusée (${statut}). Vérifiez-la dans les réglages.`, true, refus);
    const limite = statut === 429 ? lireLimite(texte) : null;
    if (limite?.genre === 'plafond') throw new ErreurMoteur('Plafond de dépense atteint chez ce fournisseur.', true, refus);
    if (statut === 402 || limite?.genre === 'credit') throw new ErreurMoteur('Crédit épuisé ou facturation non activée chez ce fournisseur.', true, refus);
    if (limite?.genre === 'jour') throw new ErreurMoteur('Limite du jour atteinte chez ce fournisseur. Elle dépend de votre offre.', true, refus);
    if (limite?.genre === 'inconnu') throw new ErreurMoteur("Quota atteint chez ce fournisseur : limite d'appels ou crédit.", true, refus);
    if (statut === 404) throw new ErreurMoteur(`Modèle introuvable ou non accessible avec cette clé. ${detail}`.trim(), true, refus);
    if (!A_RETENTER.has(statut) || essai >= TENTATIVES) {
      if (limite) throw new LimiteMoteur(`Trop d'appels par minute pour votre offre. ${detail}`.trim(), false, refus);
      throw new (statut >= 500 ? PanneMoteur : ErreurMoteur)(`Erreur ${statut}. ${detail}`.trim(), false, refus);
    }
    // Sans délai annoncé, les trois attentes d'une limite par minute couvrent un peu plus d'une minute.
    await attendre(pause ?? limite?.pause ?? (limite ? [5, 20, 40][essai - 1]! * 1000 : 1000 * 2 ** (essai - 1) * (0.75 + Math.random() / 2)), signal);
  }
}

export function lireJson(texte: string): unknown {
  try {
    return JSON.parse(texte);
  } catch {
    throw new ErreurMoteur('Réponse illisible du moteur.', false, texte);
  }
}
