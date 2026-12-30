// Ce qui demande une action sur les mesures. Tout est recalculé depuis la base : une alerte réglée disparaît seule.
import { tous } from '@/base/connexion';
import { lireReglage, listerMoniteurs, listerProjets, listerPrompts } from '@/base/donnees';
import type { Moniteur } from '@/base/types';
import { resumerEchecs } from '@/moteurs/causes';
import { empechement, type Empechement } from './lancements';
import { listerEchecs, listerLancements, type Bilan } from './lecture';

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
  const projets = listerProjets().filter((p) => !p.demo).sort((a, b) => Number(b.id === ouvert) - Number(a.id === ouvert));
  return projets.flatMap((p): Alerte[] => {
    const commun = { projet: p.id, nom: p.nom };
    const alertes: Alerte[] = [];
    // Seule la dernière mesure compte : une nouvelle, réussie, règle la précédente.
    const mesure = listerLancements(p.id, 1)[0];
    if (mesure?.statut === 'interrompu') alertes.push({ ...commun, genre: 'interrompue', mesure });
    if (mesure?.statut === 'termine' && mesure.erreurs) {
      const demandes = new Map(tous<{ moteur: string; n: number }>('SELECT moteur, count(*) n FROM reponses WHERE lancement_id=? GROUP BY moteur', mesure.id).map((x) => [x.moteur, x.n]));
      const causes = resumerEchecs(listerEchecs(mesure.id)).filter((c) => c.bloque || c.n >= PART_GRAVE * demandes.get(c.moteur)!);
      if (causes.length) alertes.push({ ...commun, genre: 'echec', mesure, causes });
    }
    // Un passage manqué est réglé dès qu'une mesure est partie après lui, programmée ou non.
    const manques = listerMoniteurs(p.id).filter((m) => m.actif && m.manque_le && (mesure?.id ?? 0) <= m.manque_apres);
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
