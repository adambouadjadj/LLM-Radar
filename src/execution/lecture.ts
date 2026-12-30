// Lectures sur les lancements, pour l'historique et l'avancement.
import { tous } from '@/base/connexion';
import { MOTEURS, type Lancement, type Moteur } from '@/base/types';

type Bilan = Lancement & {
  total: number; valides: number; erreurs: number; annulees: number; restantes: number; recues: number;
  prompts: number; repetitions: number; cout: number | null; moteurs: Moteur[];
};

export function listerLancements(projet: number, limite = 30): Bilan[] {
  return tous<Omit<Bilan, 'moteurs' | 'recues'> & { moteurs: string }>(
    `SELECT l.*, count(r.id) total, sum(r.statut='ok') valides, sum(r.statut='erreur') erreurs, sum(r.statut='annule') annulees,
       sum(r.statut IN ('attente','en_cours')) restantes, count(DISTINCT r.prompt_id) prompts, max(r.repetition) repetitions,
       sum(r.cout) cout, group_concat(DISTINCT r.moteur) moteurs
     FROM lancements l JOIN reponses r ON r.lancement_id = l.id WHERE l.projet_id = ? GROUP BY l.id ORDER BY l.id DESC LIMIT ?`, projet, limite)
    .map((l) => ({ ...l, moteurs: MOTEURS.filter((m) => l.moteurs.split(',').includes(m)), recues: l.total - l.restantes }));
}

// La mesure qui tourne, sinon la dernière si elle a été coupée.
export function mesureActive(projet: number): Bilan | undefined {
  const l = listerLancements(projet, 10);
  return l.find((x) => x.statut === 'en_cours') ?? (l[0]?.statut === 'interrompu' ? l[0] : undefined);
}

export type ReponseLue = {
  id: number; prompt_id: number; prompt: string; type: string; lancement_id: number; moteur: Moteur; modele: string; repetition: number; statut: string;
  texte: string | null; requetes: string[]; recherche_web: boolean; erreur: string | null; cout: number | null; duree_ms: number | null; recu_le: string;
  sources: { id: number; url: string; domaine: string; titre: string; citee: number; numero: number | null }[];
};
export function lireReponse(projet: number, id: number): ReponseLue | undefined {
  const [r] = tous<Omit<ReponseLue, 'sources' | 'requetes' | 'recherche_web'> & { requetes: string; recherche_web: number }>(
    `SELECT r.id, r.prompt_id, p.texte prompt, r.type, r.lancement_id, r.moteur, r.modele, r.repetition, r.statut, r.texte, r.requetes, r.recherche_web, r.erreur, r.cout, r.duree_ms, r.recu_le
     FROM reponses r JOIN prompts p ON p.id = r.prompt_id WHERE r.projet_id = ? AND r.id = ? AND r.statut IN ('ok','erreur')`, projet, id);
  return r && {
    ...r, requetes: JSON.parse(r.requetes) as string[], recherche_web: Boolean(r.recherche_web),
    sources: tous('SELECT id, url, domaine, titre, citee, numero FROM sources WHERE reponse_id = ? ORDER BY citee DESC, numero IS NULL, numero, id', id),
  };
}
