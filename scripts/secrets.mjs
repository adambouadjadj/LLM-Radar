// Noms et contenus à ne jamais publier. Partagé par sync.mjs, ia.mjs et avis.mjs.
import { SENSIBLES } from './projet.mjs';

export const NOMS_SUSPECTS = [
  /(^|\/)\.env(\.(?!example$)[^/]+)?$/i,
  /(^|\/)\.dev\.vars[^/]*$/i,
  /(^|\/)(\.termes-prives|\.relais)(\.json)?$/i,
  /\.(pem|key|p12|pfx|keystore|sqlite3?|db)$/i,
  /(^|\/)id_(rsa|dsa|ecdsa|ed25519)$/i,
  /(credentials?|service[-_]?account)[^/]*\.json$/i,
  ...SENSIBLES,
];
export const CONTENUS_SUSPECTS = [
  ['clé privée', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['jeton GitHub', /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ['clé OpenAI ou Anthropic', /\bsk-[A-Za-z0-9_-]{20,}/],
  ['clé Perplexity', /\bpplx-[A-Za-z0-9]{20,}/],
  ['clé Google', /\bAIza[A-Za-z0-9_-]{30,}/],
  ['clé AWS', /\b(AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['clé Stripe', /\b[sr]k_live_[A-Za-z0-9]{16,}/],
  ['jeton HubSpot', /\bpat-(na|eu|ap)\d-[0-9a-f]{8}-[0-9a-f-]{20,}/i],
  ['jeton npm', /\bnpm_[A-Za-z0-9]{36}\b/],
  ['jeton Slack', /\bxox[a-z]-[A-Za-z0-9-]{10,}/],
  ['webhook Discord', /discord(app)?\.com\/api\/webhooks\/\d+\/[\w-]{20,}/i],
  ['jeton JWT', /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
  ['mot de passe dans une URL', /:\/\/[^\s/:@]+:[^\s/@]{6,}@/],
  // Le suffixe attrape aussi STRIPE_SECRET_KEY= ou AWS_SECRET_ACCESS_KEY=.
  ['clé, jeton ou mot de passe', /(api[_-]?key|secret|token|passw(or)?d|mot_de_passe)[\w-]{0,40}["']?\s*[:=]\s*["']?(?=[A-Za-z_\-/+]*\d)[A-Za-z0-9_\-/+]{16,}/i],
];
