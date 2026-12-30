import type { Moteur } from '@/base/types';
import { interrogerGemini, jsonGemini, lireReponseGemini } from './gemini';
import { interrogerOpenAI, jsonOpenAI, lireReponseOpenAI } from './openai';
import { interrogerPerplexity, jsonPerplexity, lireReponsePerplexity } from './perplexity';
import type { Demande, Resultat } from './types';

export const INTERROGER: Record<Moteur, (d: Demande) => Promise<Resultat>> = {
  openai: interrogerOpenAI,
  perplexity: interrogerPerplexity,
  gemini: interrogerGemini,
};

// Relit une réponse brute déjà enregistrée, sans rappeler le moteur.
export const RELIRE: Record<Moteur, (brut: string, modele: string) => Resultat> = {
  openai: lireReponseOpenAI,
  perplexity: lireReponsePerplexity,
  gemini: lireReponseGemini,
};

export const EN_JSON: Record<Moteur, (cle: string, modele: string, consigne: string, donnees: string, schema: object) => Promise<string>> = {
  openai: jsonOpenAI,
  perplexity: jsonPerplexity,
  gemini: jsonGemini,
};
