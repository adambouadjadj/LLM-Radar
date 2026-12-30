// Assemble les KPI affichés, pour une période et un groupe de moteurs.
import { un } from '@/base/connexion';
import { listerMarques, listerMoniteurs, listerPrompts } from '@/base/donnees';
import { MOTEURS, type Moteur } from '@/base/types';
import { CATALOGUE } from '@/moteurs/catalogue';
import { domainesCites, evolution, grouper, neutres, organiques, partDeVoix, position, presence, siteCite } from './calcul';
import { chargerLignes, jourLocal } from './lignes';

export const PERIODES = [7, 30, 90, 365] as const;
// « web » : moteurs qui cherchent sur le web. Gemini, qui répond de mémoire, ne s'y mélange jamais.
export type Portee = 'web' | Moteur;
export const moteursDe = (p: Portee): Moteur[] => (p === 'web' ? MOTEURS.filter((m) => CATALOGUE[m].rechercheWeb) : [p]);

export function bornes(jours: number, maintenant = new Date()) {
  const jour = (n: number) => {
    const d = new Date(maintenant);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - n);
    return jourLocal(d);
  };
  return { du: jour(jours - 1), au: jour(0), avantDu: jour(2 * jours - 1), avantAu: jour(jours) };
}

export function listeJours(du: string, au: string): string[] {
  const l: string[] = [];
  for (const d = new Date(`${du}T12:00:00`); jourLocal(d) <= au; d.setDate(d.getDate() + 1)) l.push(jourLocal(d));
  return l;
}

export function vue(projet: number, jours: number, portee: Portee, maintenant = new Date()) {
  const marques = listerMarques(projet);
  const cible = marques.find((m) => m.cible)!;
  const prompts = listerPrompts(projet, true);
  const toutes = chargerLignes(projet);
  const b = bornes(jours, maintenant);
  const periode = toutes.filter((l) => l.jour >= b.du && l.jour <= b.au);
  const avant = toutes.filter((l) => l.jour >= b.avantDu && l.jour <= b.avantAu);
  const orga = organiques(periode);
  const orgaAvant = organiques(avant);
  const choix = new Set(moteursDe(portee));
  const cadre = orga.filter((l) => choix.has(l.moteur));
  const cadreAvant = orgaAvant.filter((l) => choix.has(l.moteur));

  const parMoteur = MOTEURS.map((m) => {
    const l = orga.filter((x) => x.moteur === m);
    return {
      moteur: m, reponses: periode.filter((x) => x.moteur === m).length, presence: presence(l, cible.id),
      evolution: evolution(orgaAvant.filter((x) => x.moteur === m), l, cible.id),
      sansRecherche: CATALOGUE[m].rechercheWeb ? l.filter((x) => !x.recherche_web).length : 0,
    };
  });
  const erreurs = un<{ n: number }>("SELECT count(*) n FROM reponses WHERE projet_id=? AND statut='erreur' AND recu_le >= ?", projet, new Date(`${b.du}T00:00:00`).toISOString())!.n;

  const parJour = grouper(orga, (l) => `${l.jour}|${l.moteur}`);
  const volume = grouper(periode, (l) => `${l.jour}|${l.moteur}`);
  const parPrompt = grouper(periode, (l) => l.prompt_id);
  return {
    bornes: b, cible, marques, vide: toutes.length === 0,
    moniteursActifs: listerMoniteurs(projet).filter((m) => m.actif).length,
    promptsActifs: prompts.filter((p) => p.statut === 'actif').length,
    reponses: periode.length, erreurs,
    mentionsOrganiques: orga.filter((l) => l.mentions.some((m) => m.marque_id === cible.id)).length,
    reponsesOrganiques: orga.length,
    parMoteur,
    cadre: {
      reponses: cadre.length, neutres: neutres(cadre).length, position: position(cadre, cible.id), siteCite: siteCite(cadre), domaines: domainesCites(cadre),
      partDeVoix: partDeVoix(cadre, marques.map((m) => m.id)).map((p) => ({
        ...p, marque: marques.find((m) => m.id === p.marque_id)!, evolution: evolution(neutres(cadreAvant), neutres(cadre), p.marque_id),
      })),
      parType: (['info', 'transac', 'concurrent'] as const).map((type) => ({ type, presence: presence(cadre.filter((l) => l.type === type), cible.id) })),
    },
    serie: listeJours(b.du, b.au).map((jour) => ({
      jour,
      moteurs: Object.fromEntries(MOTEURS.map((m) => [m, {
        presence: presence(parJour.get(`${jour}|${m}`) ?? [], cible.id), reponses: volume.get(`${jour}|${m}`)?.length ?? 0,
      }])) as Record<Moteur, { presence: ReturnType<typeof presence>; reponses: number }>,
    })),
    parPrompt: prompts.filter((p) => p.statut !== 'archive' || parPrompt.has(p.id)).map((p) => {
      const l = parPrompt.get(p.id) ?? [];
      // Sur un prompt marque, on montre si la marque est reprise, sans l'ajouter aux taux organiques.
      const brut = (x: typeof l) => (p.type === 'marque' ? presence(x.map((y) => ({ ...y, nommees: [] })), cible.id) : presence(x, cible.id));
      return { prompt: p, reponses: l.length, moteurs: Object.fromEntries(MOTEURS.map((m) => [m, brut(l.filter((x) => x.moteur === m))])) as Record<Moteur, ReturnType<typeof presence>> };
    }),
  };
}
export type Vue = ReturnType<typeof vue>;
