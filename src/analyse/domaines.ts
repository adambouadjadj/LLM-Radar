// Domaine lisible d'une URL ou d'une saisie : « https://www.Exemple.fr/page » donne « exemple.fr ».
export function domaineDe(saisie: string): string {
  const s = saisie.trim();
  if (!s) return '';
  try {
    const h = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`).hostname.toLowerCase();
    return h.replace(/^www\./, '').replace(/\.$/, '');
  } catch {
    return '';
  }
}

export const appartientA = (domaine: string, racine: string) =>
  racine !== '' && (domaine === racine || domaine.endsWith(`.${racine}`));

// Seules les adresses web sont gardées : un lien « javascript: » ne doit jamais arriver à l'écran.
export function nettoyerUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    for (const p of [...u.searchParams.keys()]) if (p.startsWith('utm_')) u.searchParams.delete(p);
    return u.href;
  } catch {
    return null;
  }
}
