// Écrit en base l'analyse d'une réponse : marques nommées et sources.
import { executer, tous, transaction } from '@/base/connexion';
import { listerMarques } from '@/base/donnees';
import type { Marque } from '@/base/types';
import type { Source } from '@/moteurs/types';
import { domaineDe, nettoyerUrl } from './domaines';
import { mentions } from './mentions';

export function enregistrerMentions(reponse: number, texte: string, marques: Marque[]) {
  executer('DELETE FROM mentions WHERE reponse_id = ?', reponse);
  for (const m of mentions(texte, marques)) {
    executer('INSERT INTO mentions (reponse_id, marque_id, occurrences, rang, position) VALUES (?,?,?,?,?)', reponse, m.id, m.occurrences, m.rang, m.position);
  }
}

export function enregistrerSources(reponse: number, sources: Source[]) {
  const parUrl = new Map<string, Source>();
  for (const s of sources) {
    const url = nettoyerUrl(s.url);
    if (!url) continue;
    const deja = parUrl.get(url);
    parUrl.set(url, { url, titre: s.titre || deja?.titre || '', citee: s.citee || Boolean(deja?.citee), numero: s.numero ?? deja?.numero });
  }
  for (const s of parUrl.values()) {
    executer('INSERT INTO sources (reponse_id, url, domaine, titre, citee, numero) VALUES (?,?,?,?,?,?)', reponse, s.url, domaineDe(s.url), s.titre, s.citee ? 1 : 0, s.numero ?? null);
  }
}

// À appeler après tout changement de nom, d'alias ou de domaine : l'historique est recalculé
// depuis les réponses brutes, sans nouvel appel aux moteurs.
export function reanalyser(projet: number): number {
  const marques = listerMarques(projet);
  return transaction(() => {
    const lignes = tous<{ id: number; texte: string }>("SELECT id, texte FROM reponses WHERE projet_id=? AND statut='ok'", projet);
    for (const l of lignes) enregistrerMentions(l.id, l.texte, marques);
    return lignes.length;
  });
}
