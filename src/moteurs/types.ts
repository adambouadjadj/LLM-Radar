export type Source = { url: string; titre: string; citee: boolean; numero?: number };
export type Resultat = {
  texte: string;
  brut: string;
  requetes: string[];
  sources: Source[];
  rechercheWeb: boolean;
  cout: number | null;
};
// Plafond de tokens écrits par appel, raisonnement compris. OpenAI conseille de ne pas descendre sous 25 000 :
// une réponse coupée avant d'être écrite serait payée pour rien.
export const MAX_SORTIE = 25_000;
export const PLAFOND_ATTEINT = `Réponse incomplète : plafond de ${MAX_SORTIE.toLocaleString('fr-FR')} tokens atteint. L'appel peut être facturé.`;

export type Demande = { prompt: string; modele: string; pays: string; cle: string; signal?: AbortSignal };

// fatale : inutile d'insister sur ce moteur (clé refusée, crédit épuisé, modèle inconnu).
// brut et cout : ce que l'API a renvoyé et facturé, gardés même quand la réponse est inutilisable.
export class ErreurMoteur extends Error {
  constructor(message: string, readonly fatale = false, readonly brut: string | null = null, readonly cout: number | null = null) {
    super(message);
    this.name = 'ErreurMoteur';
  }
}
// Le moteur ne répond pas : délai dépassé, surcharge, réseau. Plusieurs de suite et on cesse d'insister.
export class PanneMoteur extends ErreurMoteur {}
// Limite par minute encore atteinte après avoir attendu : compte double, les prochains appels attendraient pour rien.
export class LimiteMoteur extends PanneMoteur {}
// Le moteur refuse de répondre : ce n'est ni une réponse, ni une absence de la marque.
export class RefusMoteur extends ErreurMoteur {}
