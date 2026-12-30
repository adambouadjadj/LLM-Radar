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

// Une réponse compte à la date de sa mesure : un échec relancé trois jours plus tard ne crée pas un nouveau point.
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
  const sour = parReponse(tous<{ reponse_id: number; domaine: string; citee: number }>(
    'SELECT s.reponse_id, s.domaine, MAX(s.citee) citee FROM sources s JOIN reponses r ON r.id = s.reponse_id WHERE r.projet_id = ? GROUP BY s.reponse_id, s.domaine', projet));

  return tous<{ id: number; prompt_id: number; lancement_id: number; repetition: number; type: TypePrompt; moteur: Moteur; modele: string; cree_le: string; recherche_web: number }>(
    "SELECT r.id, r.prompt_id, r.lancement_id, r.repetition, r.type, r.moteur, r.modele, l.cree_le, r.recherche_web FROM reponses r JOIN lancements l ON l.id = r.lancement_id WHERE r.projet_id = ? AND r.statut = 'ok' ORDER BY l.cree_le, r.id", projet)
    .map((r) => {
      const vus = sour.get(r.id) ?? [];
      const domaines = vus.filter((s) => s.citee).map((s) => s.domaine);
      return {
        id: r.id, prompt_id: r.prompt_id, lancement_id: r.lancement_id, repetition: r.repetition, type: r.type, moteur: r.moteur, modele: r.modele, jour: jourLocal(new Date(r.cree_le)), recherche_web: Boolean(r.recherche_web),
        nommees: nommees.get(r.prompt_id) ?? [],
        mentions: (ment.get(r.id) ?? []).map((m) => ({ marque_id: m.marque_id, rang: m.rang })),
        domaines,
        consultes: vus.filter((s) => !s.citee).map((s) => s.domaine),
        siteCite: Boolean(cible) && domaines.some((d) => appartientA(d, cible!.domaine)),
      };
    });
}

// Appels en erreur : jamais dans un taux, mais toujours visibles.
export type Erreur = Pick<Ligne, 'id' | 'prompt_id' | 'lancement_id' | 'repetition' | 'type' | 'moteur' | 'modele' | 'jour'>;
export const chargerErreurs = (projet: number): Erreur[] =>
  tous<Omit<Erreur, 'jour'> & { cree_le: string }>(
    "SELECT r.id, r.prompt_id, r.lancement_id, r.repetition, r.type, r.moteur, r.modele, l.cree_le FROM reponses r JOIN lancements l ON l.id = r.lancement_id WHERE r.projet_id = ? AND r.statut = 'erreur' ORDER BY l.cree_le, r.id", projet)
    .map(({ cree_le, ...r }) => ({ ...r, jour: jourLocal(new Date(cree_le)) }));
