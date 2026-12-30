// Lectures et écritures des objets du projet. Les tableaux sont stockés en JSON.
import { executer, tous, transaction, un } from './connexion';
import type { Lancement, Marque, Moniteur, Persona, Projet, Prompt, TypePrompt } from './types';

const maintenant = () => new Date().toISOString();
type Brut<T> = { [K in keyof T]: T[K] extends string[] ? string : T[K] extends boolean ? number : T[K] };

const versProjet = (l: Brut<Projet>): Projet => ({ ...l, points_forts: JSON.parse(l.points_forts) as string[], demo: Boolean(l.demo) });
const versMarque = (l: Brut<Marque>): Marque => ({
  ...l, alias: JSON.parse(l.alias) as string[], exclusions: JSON.parse(l.exclusions) as string[], sensible_casse: Boolean(l.sensible_casse), cible: Boolean(l.cible),
});
type BrutMoniteur = Omit<Moniteur, 'moteurs' | 'actif'> & { moteurs: string; actif: number };
const versMoniteur = (l: BrutMoniteur): Moniteur => ({ ...l, moteurs: JSON.parse(l.moteurs) as Moniteur['moteurs'], actif: Boolean(l.actif) });

export const listerProjets = () => tous<Brut<Projet>>('SELECT * FROM projets ORDER BY demo, id').map(versProjet);
export const lireProjet = (id: number) => {
  const l = un<Brut<Projet>>('SELECT * FROM projets WHERE id = ?', id);
  return l && versProjet(l);
};
export const listerMarques = (projet: number) => tous<Brut<Marque>>('SELECT * FROM marques WHERE projet_id = ? ORDER BY cible DESC, nom COLLATE NOCASE', projet).map(versMarque);
export const listerPersonas = (projet: number) => tous<Persona>('SELECT * FROM personas WHERE projet_id = ? ORDER BY id', projet);
export const listerPrompts = (projet: number, avecArchives = false) =>
  tous<Prompt>(`SELECT * FROM prompts WHERE projet_id = ? ${avecArchives ? '' : "AND statut <> 'archive'"} ORDER BY type, id`, projet);
export const listerMoniteurs = (projet: number) => tous<BrutMoniteur>('SELECT * FROM moniteurs WHERE projet_id = ? ORDER BY id', projet).map(versMoniteur);
export const lireMoniteur = (id: number) => {
  const l = un<BrutMoniteur>('SELECT * FROM moniteurs WHERE id = ?', id);
  return l && versMoniteur(l);
};
export const lireLancement = (id: number) => un<Lancement>('SELECT * FROM lancements WHERE id = ?', id);

export type NouvelleMarque = { nom: string; alias: string[]; domaine: string; sensible_casse?: boolean; exclusions?: string[] };
export type NouveauProjet = {
  nom: string; url: string; offre: string; description_courte: string; description_longue: string; points_forts: string[]; pays: string;
  demo?: boolean; cible: NouvelleMarque; concurrents: NouvelleMarque[];
};

export function creerProjet(p: NouveauProjet): number {
  return transaction(() => {
    const { id } = executer(
      `INSERT INTO projets (nom, url, offre, description_courte, description_longue, points_forts, pays, demo, cree_le) VALUES (?,?,?,?,?,?,?,?,?)`,
      p.nom, p.url, p.offre, p.description_courte, p.description_longue, JSON.stringify(p.points_forts), p.pays, p.demo ? 1 : 0, maintenant());
    creerMarque(id, p.cible, true);
    for (const c of p.concurrents) creerMarque(id, c);
    return id;
  });
}

export function modifierProjet(id: number, p: Omit<NouveauProjet, 'demo' | 'cible' | 'concurrents'>) {
  executer('UPDATE projets SET nom=?, url=?, offre=?, description_courte=?, description_longue=?, points_forts=?, pays=? WHERE id=?',
    p.nom, p.url, p.offre, p.description_courte, p.description_longue, JSON.stringify(p.points_forts), p.pays, id);
}
export const supprimerProjet = (id: number) => executer('DELETE FROM projets WHERE id = ?', id);

export const creerMarque = (projet: number, m: NouvelleMarque, cible = false) =>
  executer('INSERT INTO marques (projet_id, nom, alias, domaine, sensible_casse, exclusions, cible) VALUES (?,?,?,?,?,?,?)',
    projet, m.nom, JSON.stringify(m.alias), m.domaine, m.sensible_casse ? 1 : 0, JSON.stringify(m.exclusions ?? []), cible ? 1 : 0).id;
export const modifierMarque = (projet: number, id: number, m: NouvelleMarque) =>
  executer('UPDATE marques SET nom=?, alias=?, domaine=?, sensible_casse=?, exclusions=? WHERE id=? AND projet_id=?',
    m.nom, JSON.stringify(m.alias), m.domaine, m.sensible_casse ? 1 : 0, JSON.stringify(m.exclusions ?? []), id, projet);
export const supprimerConcurrent = (projet: number, id: number) => executer('DELETE FROM marques WHERE id=? AND projet_id=? AND cible=0', id, projet);

export function enregistrerPersona(projet: number, id: number | null, p: Omit<Persona, 'id' | 'projet_id'>): number {
  if (id === null) return executer('INSERT INTO personas (projet_id, nom, age, profil, objectifs) VALUES (?,?,?,?,?)', projet, p.nom, p.age, p.profil, p.objectifs).id;
  executer('UPDATE personas SET nom=?, age=?, profil=?, objectifs=? WHERE id=? AND projet_id=?', p.nom, p.age, p.profil, p.objectifs, id, projet);
  return id;
}
export const supprimerPersona = (projet: number, id: number) => executer('DELETE FROM personas WHERE id=? AND projet_id=?', id, projet);

export const creerPrompt = (projet: number, type: TypePrompt, texte: string, persona: number | null = null) =>
  executer('INSERT INTO prompts (projet_id, persona_id, type, texte, cree_le) VALUES (?,?,?,?,?)', projet, persona, type, texte, maintenant()).id;

// Un prompt déjà interrogé n'est jamais réécrit : l'ancien est archivé, le nouveau repart de zéro.
// Ses anciennes réponses restent ainsi rattachées à la question vraiment posée.
export const lirePrompt = (projet: number, id: number) => un<Prompt>("SELECT * FROM prompts WHERE id=? AND projet_id=? AND statut <> 'archive'", id, projet);
export function modifierPrompt(projet: number, id: number, type: TypePrompt, texte: string) {
  transaction(() => {
    const p = un<Prompt>('SELECT * FROM prompts WHERE id=? AND projet_id=?', id, projet);
    if (!p || (p.texte === texte && p.type === type)) return;
    if (un('SELECT 1 FROM reponses WHERE prompt_id=? LIMIT 1', id)) {
      executer("UPDATE prompts SET statut='archive' WHERE id=?", id);
      const nouveau = creerPrompt(projet, type, texte, p.persona_id);
      if (p.statut === 'pause') executer("UPDATE prompts SET statut='pause' WHERE id=?", nouveau);
    } else executer('UPDATE prompts SET type=?, texte=? WHERE id=?', type, texte, id);
  });
}
export const changerStatutPrompt = (projet: number, id: number, statut: 'actif' | 'pause') =>
  executer("UPDATE prompts SET statut=? WHERE id=? AND projet_id=? AND statut <> 'archive'", statut, id, projet);
export function retirerPrompt(projet: number, id: number) {
  transaction(() => {
    if (un('SELECT 1 FROM reponses WHERE prompt_id=? LIMIT 1', id)) executer("UPDATE prompts SET statut='archive' WHERE id=? AND projet_id=?", id, projet);
    else executer('DELETE FROM prompts WHERE id=? AND projet_id=?', id, projet);
  });
}

export const lireReglage = (cle: string) => un<{ valeur: string }>('SELECT valeur FROM reglages WHERE cle=?', cle)?.valeur;
export const ecrireReglage = (cle: string, valeur: string) =>
  executer('INSERT INTO reglages (cle, valeur) VALUES (?,?) ON CONFLICT(cle) DO UPDATE SET valeur=excluded.valeur', cle, valeur);
