import type { Moteur } from '@/base/types';
import { interrogerGemini, jsonGemini } from './gemini';
import { interrogerOpenAI, jsonOpenAI } from './openai';
import { interrogerPerplexity, jsonPerplexity } from './perplexity';
import type { Demande, Resultat } from './types';

export const INTERROGER: Record<Moteur, (d: Demande) => Promise<Resultat>> = {
  openai: interrogerOpenAI,
  perplexity: interrogerPerplexity,
  gemini: interrogerGemini,
};

export const EN_JSON: Record<Moteur, (cle: string, modele: string, consigne: string, donnees: string, schema: object) => Promise<string>> = {
  openai: jsonOpenAI,
  perplexity: jsonPerplexity,
  gemini: jsonGemini,
};
