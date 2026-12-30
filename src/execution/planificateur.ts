// Relances planifiées. Actives seulement tant que l'application tourne.
import { executer, tous } from '@/base/connexion';
import { lireMoniteur } from '@/base/donnees';
import type { Frequence } from '@/base/types';
import { demarrer, nettoyerOrphelins } from './lancements';

// Prochain passage strictement après `apres`, à l'heure locale. setDate gère les changements d'heure.
export function prochainPassage(frequence: Frequence, jour: number, heure: string, apres: Date): Date {
  const [h, m] = heure.split(':').map(Number) as [number, number];
  const d = new Date(apres);
  d.setHours(h, m, 0, 0);
  if (frequence === 'quotidien') {
    if (d <= apres) d.setDate(d.getDate() + 1);
  } else {
    d.setDate(d.getDate() + ((jour - d.getDay() + 7) % 7));
    if (d <= apres) d.setDate(d.getDate() + 7);
  }
  return d;
}

export function verifierMoniteurs(maintenant = new Date()) {
  const dus = tous<{ id: number; prochain_le: string }>('SELECT id, prochain_le FROM moniteurs WHERE actif=1 AND prochain_le <= ?', maintenant.toISOString());
  for (const { id, prochain_le } of dus) {
    const m = lireMoniteur(id)!;
    // Prise atomique : deux processus ne lancent pas le même passage. Plusieurs passages manqués
    // pendant que l'app était fermée ne donnent qu'un seul lancement.
    const suivant = prochainPassage(m.frequence, m.jour, m.heure, maintenant).toISOString();
    if (!executer('UPDATE moniteurs SET prochain_le=? WHERE id=? AND prochain_le=? AND actif=1', suivant, id, prochain_le).changements) continue;
    try {
      demarrer(m.projet_id, { moteurs: m.moteurs, repetitions: m.repetitions, origine: 'planifie', moniteur: id });
      executer("DELETE FROM reglages WHERE cle=?", `moniteur.erreur.${id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur inconnue.';
      executer('INSERT INTO reglages (cle, valeur) VALUES (?,?) ON CONFLICT(cle) DO UPDATE SET valeur=excluded.valeur', `moniteur.erreur.${id}`, message);
    }
  }
}

const partage = globalThis as unknown as { __radarPlanificateur?: NodeJS.Timeout };
export function demarrerPlanificateur() {
  if (partage.__radarPlanificateur) return;
  const passe = () => {
    try {
      nettoyerOrphelins();
      verifierMoniteurs();
    } catch (err) {
      console.error('Planificateur', err instanceof Error ? err.message : '');
    }
  };
  partage.__radarPlanificateur = setInterval(passe, 30_000);
  partage.__radarPlanificateur.unref();
  passe();
}
