// Ce qui demande une action sur les mesures. Tout est recalculé depuis la base : une alerte réglée disparaît seule.
import { executer, tous, transaction } from '@/base/connexion';
import { clesPresentes } from '@/base/cles';
import { lireReglage, listerMoniteurs, listerProjets, listerPrompts } from '@/base/donnees';
import type { Moniteur, Moteur } from '@/base/types';
import { resumerEchecs } from '@/moteurs/causes';
import { empechement, type Empechement } from './lancements';
import { interruptions, listerEchecs, listerLancements, type Bilan } from './lecture';

// En dessous, quelques échecs isolés ne changent pas la lecture : la fin de mesure les annonce déjà.
const PART_GRAVE = 1 / 5;
export const RETARD_MS = 15 * 60_000;

type Commun = { projet: number; nom: string };
export type Alerte = Commun & (
  | { genre: 'interrompue'; mesure: Bilan }
  | { genre: 'echec'; mesure: Bilan; causes: ReturnType<typeof resumerEchecs> }
  | { genre: 'manquee'; moniteur: Moniteur; prevue: string; raison: string; encore: Empechement | null }
);

export function listerAlertes(ouvert?: number): Alerte[] {
  const cles = clesPresentes();
  const projets = listerProjets().filter((p) => !p.demo).sort((a, b) => Number(b.id === ouvert) - Number(a.id === ouvert));
  return projets.flatMap((p): Alerte[] => {
    const commun = { projet: p.id, nom: p.nom };
    const alertes: Alerte[] = [];
    const moniteurs = listerMoniteurs(p.id).filter((m) => m.actif);
    for (const mesure of interruptions(p.id)) alertes.push({ ...commun, genre: 'interrompue', mesure });
    // Pour les échecs seulement, une nouvelle mesure réussie règle la précédente.
    const mesure = listerLancements(p.id, 1)[0];
    if (mesure?.statut === 'termine' && mesure.erreurs && mesure.surveille) {
      // Un moteur sans clé, ou que plus aucun moniteur actif n'interroge, ne reviendra pas échouer : c'est réglé.
      const encoreUtilise = (m: Moteur) => cles[m] && moniteurs.some((x) => x.moteurs.includes(m));
      const demandes = new Map(tous<{ moteur: string; n: number }>('SELECT moteur, count(*) n FROM reponses WHERE lancement_id=? GROUP BY moteur', mesure.id).map((x) => [x.moteur, x.n]));
      const causes = resumerEchecs(listerEchecs(mesure.id)).filter((c) => encoreUtilise(c.moteur)).filter((c) => c.bloque || c.n >= PART_GRAVE * demandes.get(c.moteur)!);
      if (causes.length) alertes.push({ ...commun, genre: 'echec', mesure, causes });
    }
    // Un passage manqué est réglé dès qu'une mesure est partie après lui, programmée ou non.
    const manques = moniteurs.filter((m) => m.manque_le && (mesure?.id ?? 0) <= m.manque_apres);
    for (const m of manques) {
      const prompts = listerPrompts(p.id).filter((x) => x.statut === 'actif').length;
      alertes.push({ ...commun, genre: 'manquee', moniteur: m, prevue: m.manque_le!, raison: lireReglage(`moniteur.erreur.${m.id}`) ?? 'Cause inconnue.', encore: empechement(p, m.moteurs, m.repetitions, prompts) });
    }
    return alertes;
  });
}

// Partie bien après l'heure prévue sans qu'une autre mesure du même projet l'ait fait attendre :
// l'application était fermée, ou l'ordinateur en veille.
export function partieEnRetard(l: Pick<Bilan, 'id' | 'projet_id' | 'prevu_le' | 'cree_le'>): boolean {
  if (!l.prevu_le || Date.parse(l.cree_le) - Date.parse(l.prevu_le) < RETARD_MS) return false;
  const debut = new Date(Date.parse(l.cree_le) - 2 * 60_000).toISOString();
  return !tous('SELECT 1 FROM lancements WHERE projet_id=? AND id<? AND cree_le<? AND termine_le>=? LIMIT 1', l.projet_id, l.id, l.cree_le, debut).length;
}

// Retire un moteur des mesures programmées d'un suivi. Un moniteur qui n'avait que lui est mis en pause, pas supprimé.
export function retirerMoteur(projet: number, moteur: Moteur): { retires: number; pauses: number } {
  return transaction(() => {
    const l = listerMoniteurs(projet).filter((m) => m.actif && m.moteurs.includes(moteur));
    for (const m of l) {
      const reste = m.moteurs.filter((x) => x !== moteur);
      if (reste.length) executer('UPDATE moniteurs SET moteurs=? WHERE id=?', JSON.stringify(reste), m.id);
      else executer('UPDATE moniteurs SET actif=0, manque_le=NULL WHERE id=?', m.id);
    }
    return { retires: l.length, pauses: l.filter((m) => m.moteurs.length === 1).length };
  });
}
