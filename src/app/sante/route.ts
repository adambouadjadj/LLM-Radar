import { un } from '@/base/connexion';

export const dynamic = 'force-dynamic';

// La sonde vérifie le serveur et le schéma SQLite sans lire de réponse ni appeler un moteur.
export function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    un('SELECT 1 FROM projets LIMIT 1');
    return new Response(null, { status: 204, headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
