// Assemble les KPI affichés sur une période, moteur par moteur. Les moteurs ne sont jamais additionnés.
import { base, etatBase } from '@/base/connexion';
import { lireLancement, listerMarques, listerPrompts } from '@/base/donnees';
import type { Marque, Moteur } from '@/base/types';
import { CATALOGUE } from '@/moteurs/catalogue';
import { classer, domainesCites, domainesConsultes, duel, evolution, grouper, nonSoufflee, noter, organiques, parJour, partDeVoix, position, presence, quatreCas, rangDe, siteCite, type Ligne } from './calcul';
import { chargerErreurs, chargerLignes, jourLocal, moteursVus, type Erreur } from './lignes';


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
  const base = nonSoufflee(l, cible.id);
  const rangs = base.map((x) => rangDe(x, cible.id));
  return {
    moteur,
    reponses: toutes.length,
    organiques: l.length,
    erreurs: erreurs.length,
    presence: presence(l, cible.id),
    periodePrecedente: avant.length > 0,
    evolution: evolution(avant, l, cible.id),
    // Perplexity ou OpenAI peuvent répondre sans chercher : on le dit au lieu de le cacher.
    sansRecherche: CATALOGUE[moteur].rechercheWeb ? l.filter((x) => !x.recherche_web).length : 0,
    position: position(l, cible.id),
    siteCite: siteCite(nonSoufflee(l, cible.id), cible.id),
    domaines: domainesCites(nonSoufflee(l, cible.id)),
    consultes: domainesConsultes(nonSoufflee(l, cible.id)),
    marques: partDeVoix(l, marques.map((m) => m.id)).map((p) => ({
      ...p, marque: marques.find((m) => m.id === p.marque_id)!, position: position(l, p.marque_id), duel: duel(l, cible.id, p.marque_id), note: noter(l, p.marque_id), source: quatreCas(l, p.marque_id),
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

// D'un écran à l'autre, la base n'a le plus souvent pas bougé : les derniers calculs resservent, et la moindre écriture les jette tous.
let memoire: { db: unknown; etat: string; vues: Map<string, Vue> } | null = null;
export function vue(projet: number, jours: number, maintenant = new Date()): Vue {
  const [db, etat] = [base(), etatBase()];
  if (memoire?.db !== db || memoire.etat !== etat) memoire = { db, etat, vues: new Map() };
  const cle = `${projet}|${jours}|${jourLocal(maintenant)}`;
  const deja = memoire.vues.get(cle);
  if (deja) return deja;
  const v = assembler(projet, jours, maintenant);
  if (memoire.vues.size >= 3) memoire.vues.delete(memoire.vues.keys().next().value!);
  memoire.vues.set(cle, v);
  return v;
}

// Une mesure choisie dans Moniteurs peut dater de plus d'un an. Ne charger que ses réponses.
export function vueMesure(projet: number, lancement: number) {
  const l = lireLancement(lancement);
  return assembler(projet, 1, l?.projet_id === projet ? new Date(l.cree_le) : new Date(), lancement);
}

function assembler(projet: number, jours: number, maintenant: Date, lancement?: number) {
  const marques = listerMarques(projet);
  const cible = marques.find((m) => m.cible)!;
  const b = bornes(jours, maintenant);
  // Rien avant la période de comparaison : le temps d'ouverture ne dépend pas de l'âge du suivi.
  const toutes = chargerLignes(projet, { depuis: b.avantDu, sitesDepuis: b.du, lancement });
  const echecs = chargerErreurs(projet, { depuis: b.du, lancement });
  const moteurs = moteursVus(projet);
  const dedans = <T extends { jour: string }>(l: T[]) => l.filter((x) => x.jour >= b.du && x.jour <= b.au);
  const lignes = dedans(toutes);
  const erreurs = dedans(echecs);
  const avant = toutes.filter((l) => l.jour >= b.avantDu && l.jour <= b.avantAu);
  const parPrompt = grouper(lignes, (l) => l.prompt_id);

  return {
    bornes: b, jours, cible, marques, lignes, avant, erreurs,
    vide: moteurs.length === 0,
    // Seuls les moteurs déjà interrogés prennent de la place à l'écran.
    moteurs: moteurs
      .map((m) => mesurer(m, lignes.filter((l) => l.moteur === m), avant.filter((l) => l.moteur === m), erreurs.filter((l) => l.moteur === m), marques, cible)),
    prompts: listerPrompts(projet, true).filter((p) => p.statut !== 'archive' || parPrompt.has(p.id)).map((prompt) => {
      const l = parPrompt.get(prompt.id) ?? [];
      // Sur un prompt marque, on montre si le nom est repris, sans jamais l'ajouter aux taux.
      const base = prompt.type === 'marque' ? l.map((x) => ({ ...x, nommees: [] })) : l;
      return { prompt, lignes: l, presence: (m: Moteur) => presence(base.filter((x) => x.moteur === m), cible.id) };
    }),
  };
}
export type Vue = ReturnType<typeof assembler>;
