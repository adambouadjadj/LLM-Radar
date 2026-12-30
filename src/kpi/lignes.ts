// Charge les réponses valides d'un projet sous la forme attendue par les calculs.
import { tous } from '@/base/connexion';
import { listerMarques, listerPrompts } from '@/base/donnees';
import type { Moteur, TypePrompt } from '@/base/types';
import { appartientA } from '@/analyse/domaines';
import { trouver } from '@/analyse/mentions';
import type { Ligne } from './calcul';

// Jour local de la machine, pas le jour UTC : un lancement à 23 h 30 reste sur sa date.
export function jourLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function chargerLignes(projet: number): Ligne[] {
  const marques = listerMarques(projet);
  const cible = marques.find((m) => m.cible);
  const nommees = new Map(listerPrompts(projet, true).map((p) => [p.id, [...new Set(trouver(p.texte, marques).map((t) => t.id))]]));

  const parReponse = <T extends { reponse_id: number }>(l: T[]) => {
    const g = new Map<number, T[]>();
    for (const x of l) g.set(x.reponse_id, [...(g.get(x.reponse_id) ?? []), x]);
    return g;
  };
  const ment = parReponse(tous<{ reponse_id: number; marque_id: number; rang: number }>(
    'SELECT m.reponse_id, m.marque_id, m.rang FROM mentions m JOIN reponses r ON r.id = m.reponse_id WHERE r.projet_id = ?', projet));
  const sour = parReponse(tous<{ reponse_id: number; domaine: string }>(
    'SELECT DISTINCT s.reponse_id, s.domaine FROM sources s JOIN reponses r ON r.id = s.reponse_id WHERE r.projet_id = ? AND s.citee = 1', projet));

  return tous<{ id: number; prompt_id: number; type: TypePrompt; moteur: Moteur; modele: string; recu_le: string; recherche_web: number }>(
    "SELECT id, prompt_id, type, moteur, modele, recu_le, recherche_web FROM reponses WHERE projet_id = ? AND statut = 'ok' ORDER BY recu_le", projet)
    .map((r) => {
      const domaines = (sour.get(r.id) ?? []).map((s) => s.domaine);
      return {
        id: r.id, prompt_id: r.prompt_id, type: r.type, moteur: r.moteur, modele: r.modele, jour: jourLocal(new Date(r.recu_le)), recherche_web: Boolean(r.recherche_web),
        nommees: nommees.get(r.prompt_id) ?? [],
        mentions: (ment.get(r.id) ?? []).map((m) => ({ marque_id: m.marque_id, rang: m.rang })),
        domaines,
        siteCite: Boolean(cible) && domaines.some((d) => appartientA(d, cible!.domaine)),
      };
    });
}
