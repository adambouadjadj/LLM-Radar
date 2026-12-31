export const TYPES_PROMPT = ['info', 'transac', 'marque', 'concurrent'] as const;
export type TypePrompt = (typeof TYPES_PROMPT)[number];
export const NOM_TYPE: Record<TypePrompt, string> = {
  info: 'Informationnel',
  transac: 'Transactionnel',
  marque: 'Marque',
  concurrent: 'Concurrent',
};

export const MOTEURS = ['openai', 'perplexity', 'gemini'] as const;
export type Moteur = (typeof MOTEURS)[number];

export type Projet = {
  id: number; nom: string; url: string; offre: string; description_courte: string; description_longue: string;
  points_forts: string[]; pays: string; demo: boolean; cree_le: string;
};
export type Marque = {
  id: number; projet_id: number; nom: string; alias: string[]; domaine: string; sensible_casse: boolean; exclusions: string[]; cible: boolean;
};
export type Persona = { id: number; projet_id: number; nom: string; age: string; profil: string; objectifs: string };
export type Prompt = {
  id: number; projet_id: number; persona_id: number | null; type: TypePrompt; texte: string;
  statut: 'actif' | 'pause' | 'archive'; cree_le: string;
};
export type Frequence = 'quotidien' | 'hebdomadaire';
export type Moniteur = {
  id: number; projet_id: number; nom: string; moteurs: Moteur[]; repetitions: number; frequence: Frequence;
  jour: number; heure: string; actif: boolean; prochain_le: string; manque_le: string | null; manque_apres: number;
};
export type Lancement = {
  id: number; projet_id: number; moniteur_id: number | null; origine: 'manuel' | 'planifie' | 'demo';
  statut: 'en_cours' | 'termine' | 'interrompu' | 'annule'; battement: string; cree_le: string; termine_le: string | null;
  vue: number; cout_echecs: number; cout_incertain: number; prevu_le: string | null; surveille: number;
};
