export type Source = { url: string; titre: string; citee: boolean; numero?: number };
export type Resultat = {
  texte: string;
  brut: string;
  requetes: string[];
  sources: Source[];
  rechercheWeb: boolean;
  cout: number | null;
};
export type Demande = { prompt: string; modele: string; pays: string; cle: string; signal?: AbortSignal };

// fatale : inutile d'insister sur ce moteur (clé refusée, crédit épuisé, modèle inconnu).
// brut : ce que l'API a renvoyé, gardé même quand la réponse est inutilisable.
export class ErreurMoteur extends Error {
  constructor(message: string, readonly fatale = false, readonly brut: string | null = null) {
    super(message);
    this.name = 'ErreurMoteur';
  }
}
