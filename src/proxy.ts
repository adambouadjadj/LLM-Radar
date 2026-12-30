// L'application n'a pas de connexion : elle ne répond qu'à cette machine.
// Refuser les autres noms d'hôte bloque un site web qui ferait pointer son domaine vers 127.0.0.1.
import { NextResponse, type NextRequest } from 'next/server';

const LOCAUX = new Set(['localhost', '127.0.0.1', '[::1]']);

// Aucune ressource d'un autre serveur : une réponse de moteur ne peut ni charger une image ni envoyer de données.
const SOURCES = `default-src 'self'; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;

export function proxy(r: NextRequest) {
  const hote = (r.headers.get('host') ?? '').replace(/:\d+$/, '').toLowerCase();
  if (!LOCAUX.has(hote)) return new NextResponse('LLM Radar ne répond que sur cette machine.', { status: 403 });
  // Une écriture doit venir d'une page de l'application. Un navigateur envoie toujours l'origine d'un POST.
  if (r.method !== 'GET' && r.method !== 'HEAD' && r.headers.get('origin')?.toLowerCase() !== `http://${r.headers.get('host')?.toLowerCase()}`) {
    return new NextResponse("Requête refusée : elle ne vient pas de l'application.", { status: 403 });
  }
  const s = NextResponse.next();
  s.headers.set('Content-Security-Policy', SOURCES);
  s.headers.set('X-Frame-Options', 'DENY');
  s.headers.set('X-Content-Type-Options', 'nosniff');
  s.headers.set('Referrer-Policy', 'same-origin');
  return s;
}
