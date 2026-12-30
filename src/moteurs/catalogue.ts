// Moteurs, modèles et prix. Source et date de vérification : docs/connaissances/api-moteurs.md
import type { Moteur } from '@/base/types';

export type Modele = { id: string; nom: string; entree: number; sortie: number; cache?: number };
export type InfoMoteur = {
  id: Moteur; nom: string; rechercheWeb: boolean; modeles: Modele[]; modeleUtilitaire: string;
  prixRecherche: number; urlCle: string; note: string;
};

// Prix en dollars par million de tokens. Le tarif de gemini-3.8-flash double le 1er janvier 2027.
const nouveauTarifGemini = Date.now() >= Date.UTC(2027, 0, 1);

export const CATALOGUE: Record<Moteur, InfoMoteur> = {
  openai: {
    id: 'openai', nom: 'OpenAI', rechercheWeb: true, modeleUtilitaire: 'gpt-6-luna', prixRecherche: 0.01,
    urlCle: 'https://platform.openai.com/api-keys',
    note: 'API Responses avec recherche web. Proche de ChatGPT, sans en être la copie exacte.',
    modeles: [
      { id: 'gpt-6.2-sol', nom: 'GPT-6.2 Sol', entree: 2, sortie: 10, cache: 0.1 },
      { id: 'gpt-6.1-terra', nom: 'GPT-6.1 Terra', entree: 1, sortie: 5, cache: 0.05 },
      { id: 'gpt-6-luna', nom: 'GPT-6 Luna', entree: 0.1, sortie: 0.5, cache: 0.01 },
    ],
  },
  perplexity: {
    id: 'perplexity', nom: 'Perplexity', rechercheWeb: true, modeleUtilitaire: 'perplexity/sonar', prixRecherche: 0.0025,
    urlCle: 'https://console.perplexity.ai',
    note: 'Agent API avec recherche web.',
    modeles: [{ id: 'perplexity/sonar', nom: 'Sonar', entree: 0.25, sortie: 2.5 }],
  },
  gemini: {
    id: 'gemini', nom: 'Gemini', rechercheWeb: false, modeleUtilitaire: 'gemini-3.5-flash-lite', prixRecherche: 0,
    urlCle: 'https://aistudio.google.com/apikey',
    note: "Sans recherche web : les conditions de Google interdisent d'analyser ses réponses appuyées sur Search. Mesure ce que le modèle connaît de la marque, sans source citée.",
    modeles: [
      { id: 'gemini-3.8-flash', nom: 'Gemini 3.8 Flash', entree: nouveauTarifGemini ? 1.5 : 0.75, sortie: nouveauTarifGemini ? 7.5 : 3.75 },
      { id: 'gemini-3.5-flash-lite', nom: 'Gemini 3.5 Flash-Lite', entree: 0.3, sortie: 2.5 },
    ],
  },
};

export function trouverModele(m: Moteur, id: string): Modele {
  const info = CATALOGUE[m];
  return info.modeles.find((x) => x.id === id) ?? info.modeles[0]!;
}

// relus : part de l'entrée déjà en cache, moins chère. gardes : part écrite en cache, 25 % plus chère chez OpenAI.
export function coutTokens(modele: Modele, entree: number, sortie: number, relus = 0, gardes = 0): number {
  return (entree * modele.entree + sortie * modele.sortie - relus * (modele.entree - (modele.cache ?? modele.entree)) + gardes * modele.entree * 0.25) / 1_000_000;
}

// Ordre de grandeur avant tout historique, d'après la première mesure réelle du 2026-12-30 :
// 2 recherches, 18 000 tokens lus et 600 écrits avec recherche web, 1 800 écrits sans (raisonnement compris).
export function estimationParDefaut(m: Moteur, modele: Modele): number {
  const info = CATALOGUE[m];
  return coutTokens(modele, info.rechercheWeb ? 18_000 : 50, info.rechercheWeb ? 600 : 1800) + 2 * info.prixRecherche;
}
