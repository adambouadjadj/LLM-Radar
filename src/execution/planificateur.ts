// Relances planifiées. Actives seulement tant que l'application tourne.
import { join } from 'node:path';
import { base, dossierDonnees, executer, tous, un } from '@/base/connexion';
import { copierSiBesoin } from '@/base/sauvegarde';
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
    // Une mesure tourne déjà sur ce projet : ce passage reste dû et partira juste après, au lieu d'être perdu.
    if (un("SELECT 1 FROM lancements WHERE projet_id=? AND statut='en_cours'", m.projet_id)) continue;
    // Prise atomique : deux processus ne lancent pas le même passage. Plusieurs passages manqués
    // pendant que l'app était fermée ne donnent qu'un seul lancement.
    const suivant = prochainPassage(m.frequence, m.jour, m.heure, maintenant).toISOString();
    if (!executer('UPDATE moniteurs SET prochain_le=? WHERE id=? AND prochain_le=? AND actif=1', suivant, id, prochain_le).changements) continue;
    try {
      demarrer(m.projet_id, { moteurs: m.moteurs, repetitions: m.repetitions, origine: 'planifie', moniteur: id, prevu: prochain_le });
      executer('UPDATE moniteurs SET manque_le=NULL WHERE id=?', id);
      executer("DELETE FROM reglages WHERE cle=?", `moniteur.erreur.${id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur inconnue.';
      executer('UPDATE moniteurs SET manque_le=?, manque_apres=(SELECT coalesce(max(id), 0) FROM lancements WHERE projet_id=?) WHERE id=?', prochain_le, m.projet_id, id);
      executer('INSERT INTO reglages (cle, valeur) VALUES (?,?) ON CONFLICT(cle) DO UPDATE SET valeur=excluded.valeur', `moniteur.erreur.${id}`, message);
    }
  }
}

// Une copie impossible (disque plein) ne doit pas arrêter les mesures : elle est dite dans les réglages, puis retentée.
export const dossierCopies = () => join(dossierDonnees(), 'sauvegardes');
let reessai = 0;
function sauvegarder() {
  if (Date.now() < reessai) return;
  void copierSiBesoin(base(), dossierCopies()).then(
    (faite) => { if (faite) executer("DELETE FROM reglages WHERE cle='sauvegarde.erreur'"); },
    (err: unknown) => {
      reessai = Date.now() + 3_600_000;
      const message = err instanceof Error ? err.message : 'Erreur inconnue.';
      console.error('Sauvegarde', message);
      executer("INSERT INTO reglages (cle, valeur) VALUES ('sauvegarde.erreur',?) ON CONFLICT(cle) DO UPDATE SET valeur=excluded.valeur", message);
    });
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
    sauvegarder();
  };
  partage.__radarPlanificateur = setInterval(passe, 30_000);
  partage.__radarPlanificateur.unref();
  passe();
}
