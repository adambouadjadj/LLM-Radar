// Recalcule les sources déjà enregistrées depuis les réponses brutes, sans appel aux moteurs.
import { executer, tous, transaction, un } from '@/base/connexion';
import { ecrireReglage, lireReglage } from '@/base/donnees';
import type { Moteur } from '@/base/types';
import { RELIRE } from '@/moteurs';
import { enregistrerSources } from './analyser';

// À augmenter quand la lecture des sources change : chaque base est alors relue une fois, au démarrage suivant.
const LECTURE = '2';

export function relireSources(): number {
  if (lireReglage('lecture.sources') === LECTURE) return 0;
  return transaction(() => {
    let relues = 0;
    // Une réponse brute à la fois : elles sont lourdes, la liste n'en garde que les numéros.
    for (const { id } of tous<{ id: number }>("SELECT id FROM reponses WHERE statut='ok' AND brut IS NOT NULL")) {
      const r = un<{ moteur: Moteur; modele: string; brut: string }>('SELECT moteur, modele, brut FROM reponses WHERE id=?', id)!;
      let sources;
      try {
        sources = RELIRE[r.moteur](r.brut, r.modele).sources;
      } catch {
        continue; // Brut illisible : ses sources actuelles restent en place.
      }
      executer('DELETE FROM sources WHERE reponse_id=?', id);
      enregistrerSources(id, sources);
      relues++;
    }
    ecrireReglage('lecture.sources', LECTURE);
    return relues;
  });
}
