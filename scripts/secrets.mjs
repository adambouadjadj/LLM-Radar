// Noms et contenus à ne jamais publier. Partagé par sync.mjs, ia.mjs et avis.mjs.
export const NOMS_SUSPECTS = [
  /(^|\/)\.env(\.(?!example$)[^/]+)?$/i,
  /^data\//i,
  /(^|\/)(cles|\.termes-prives|\.relais)(\.json)?$/i,
  /\.(pem|key|p12|pfx|sqlite3?|db)$/i,
];
export const CONTENUS_SUSPECTS = [
  ['clé privée', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['jeton GitHub', /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ['clé OpenAI ou Anthropic', /\bsk-[A-Za-z0-9_-]{20,}/],
  ['clé Perplexity', /\bpplx-[A-Za-z0-9]{20,}/],
  ['clé Google', /\bAIza[A-Za-z0-9_-]{30,}/],
  ['jeton JWT', /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
  ['clé, jeton ou mot de passe', /(api[_-]?key|secret|token|passw(or)?d|mot_de_passe)["']?\s*[:=]\s*["']?(?=[A-Za-z_\-/+]*\d)[A-Za-z0-9_\-/+]{20,}/i],
];
