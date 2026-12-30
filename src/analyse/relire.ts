// Recalcule le texte, les marques, les sources et le coût OpenAI déjà enregistrés depuis les réponses brutes, sans appel aux moteurs.
import { deplier } from '@/base/brut';
import { executer, tous, transaction, un } from '@/base/connexion';
import { ecrireReglage, lireReglage } from '@/base/donnees';
import type { Moteur } from '@/base/types';
import { RELIRE } from '@/moteurs';
import { RefusMoteur } from '@/moteurs/types';
import { enregistrerSources, reanalyser } from './analyser';

// À augmenter quand la lecture des marques, des sources ou du coût change : chaque base est alors relue une fois, au démarrage suivant.
const LECTURE = '8';

export function relireSources(): number {
  if (lireReglage('lecture.sources') === LECTURE) return 0;
  const relues = transaction(() => {
    let n = 0;
    // Une réponse brute à la fois : elles sont lourdes, la liste n'en garde que les numéros.
    for (const { id } of tous<{ id: number }>("SELECT id FROM reponses WHERE statut='ok' AND brut IS NOT NULL")) {
      const r = un<{ moteur: Moteur; modele: string; brut: string | Uint8Array }>('SELECT moteur, modele, brut FROM reponses WHERE id=?', id)!;
      let lu;
      try {
        lu = RELIRE[r.moteur](deplier(r.brut), r.modele);
      } catch (err) {
        // Un refus passait pour une réponse sans la marque : il devient une erreur, hors calcul.
        if (err instanceof RefusMoteur) {
          executer("UPDATE reponses SET statut='erreur', erreur=? WHERE id=?", err.message, id);
          executer('DELETE FROM mentions WHERE reponse_id=?', id);
          executer('DELETE FROM sources WHERE reponse_id=?', id);
        }
        continue; // Brut illisible : ce qui est déjà lu reste en place.
      }
      executer('UPDATE reponses SET texte=? WHERE id=?', lu.texte, id);
      executer('DELETE FROM sources WHERE reponse_id=?', id);
      enregistrerSources(id, lu.sources);
      // OpenAI seul : la remise de cache était ignorée. Le tarif de Gemini change avec la date, on n'y touche pas.
      if (r.moteur === 'openai') executer('UPDATE reponses SET cout=? WHERE id=? AND cout IS NOT NULL', lu.cout, id);
      n++;
    }
    return n;
  });
  // Les marques se lisent dans le texte : après lui.
  for (const { id } of tous<{ id: number }>('SELECT id FROM projets')) reanalyser(id);
  ecrireReglage('lecture.sources', LECTURE);
  return relues;
}
