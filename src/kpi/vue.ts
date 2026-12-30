// Assemble les KPI affichés sur une période, moteur par moteur. Les moteurs ne sont jamais additionnés.
import { listerMarques, listerPrompts } from '@/base/donnees';
import { MOTEURS, type Marque, type Moteur } from '@/base/types';
import { CATALOGUE } from '@/moteurs/catalogue';
import { classer, domainesCites, domainesConsultes, duel, evolution, grouper, neutres, nonSoufflee, organiques, parJour, partDeVoix, position, presence, rangDe, siteCite, type Ligne } from './calcul';
import { chargerErreurs, chargerLignes, jourLocal, type Erreur } from './lignes';



export function bornes(jours: number, maintenant = new Date()) {
  const jour = (n: number) => {
    const d = new Date(maintenant);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - n);
    return jourLocal(d);
  };
  return { du: jour(jours - 1), au: jour(0), avantDu: jour(2 * jours - 1), avantAu: jour(jours) };
}

function mesurer(moteur: Moteur, toutes: Ligne[], avant: Ligne[], erreurs: Erreur[], marques: Marque[], cible: Marque) {
  const l = organiques(toutes);
  const base = neutres(l);
  const rangs = base.map((x) => rangDe(x, cible.id));
  return {
    moteur,
    reponses: toutes.length,
    organiques: l.length,
    neutres: base.length,
    erreurs: erreurs.length,
    presence: presence(l, cible.id),
    evolution: evolution(organiques(avant), l, cible.id),
    // Perplexity ou OpenAI peuvent répondre sans chercher : on le dit au lieu de le cacher.
    sansRecherche: CATALOGUE[moteur].rechercheWeb ? l.filter((x) => !x.recherche_web).length : 0,
    position: position(l, cible.id),
    siteCite: siteCite(nonSoufflee(l, cible.id)),
    domaines: domainesCites(nonSoufflee(l, cible.id)),
    consultes: domainesConsultes(nonSoufflee(l, cible.id)),
    marques: partDeVoix(l, marques.map((m) => m.id)).map((p) => ({
      ...p, marque: marques.find((m) => m.id === p.marque_id)!, position: position(l, p.marque_id), duel: duel(l, cible.id, p.marque_id),
    })),
    classement: classer(l, marques.map((m) => m.id), cible.id),
    parJour: parJour(l, marques.map((m) => m.id)),
    parType: (['info', 'transac', 'concurrent'] as const).map((type) => ({ type, presence: presence(l.filter((x) => x.type === type), cible.id) })),
    rangs: { places: [1, 2, 3, 4].map((r) => rangs.filter((x) => x !== null && (r === 4 ? x >= 4 : x === r)).length), absente: rangs.filter((x) => x === null).length },
    serie: [...grouper(l, (x) => x.jour)].flatMap(([jour, x]) => {
      const p = presence(x, cible.id);
      return p ? [{ jour, presence: p }] : [];
    }),
  };
}
export type Mesure = ReturnType<typeof mesurer>;

export function vue(projet: number, jours: number, maintenant = new Date()) {
  const marques = listerMarques(projet);
  const cible = marques.find((m) => m.cible)!;
  const toutes = chargerLignes(projet);
  const echecs = chargerErreurs(projet);
  const b = bornes(jours, maintenant);
  const dedans = <T extends { jour: string }>(l: T[]) => l.filter((x) => x.jour >= b.du && x.jour <= b.au);
  const lignes = dedans(toutes);
  const erreurs = dedans(echecs);
  const avant = toutes.filter((l) => l.jour >= b.avantDu && l.jour <= b.avantAu);
  const parPrompt = grouper(lignes, (l) => l.prompt_id);

  return {
    bornes: b, jours, cible, marques, lignes, avant, erreurs,
    vide: toutes.length + echecs.length === 0,
    // Seuls les moteurs déjà interrogés prennent de la place à l'écran.
    moteurs: MOTEURS.filter((m) => toutes.some((l) => l.moteur === m) || echecs.some((l) => l.moteur === m))
      .map((m) => mesurer(m, lignes.filter((l) => l.moteur === m), avant.filter((l) => l.moteur === m), erreurs.filter((l) => l.moteur === m), marques, cible)),
    prompts: listerPrompts(projet, true).filter((p) => p.statut !== 'archive' || parPrompt.has(p.id)).map((prompt) => {
      const l = parPrompt.get(prompt.id) ?? [];
      // Sur un prompt marque, on montre si le nom est repris, sans jamais l'ajouter aux taux.
      const base = prompt.type === 'marque' ? l.map((x) => ({ ...x, nommees: [] })) : l;
      return { prompt, lignes: l, presence: (m: Moteur) => presence(base.filter((x) => x.moteur === m), cible.id) };
    }),
  };
}
export type Vue = ReturnType<typeof vue>;
