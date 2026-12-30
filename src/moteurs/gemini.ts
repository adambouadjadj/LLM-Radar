// Gemini, generateContent SANS Google Search.
// Ne jamais ajouter l'outil google_search : voir docs/connaissances/gemini-recherche-interdite.md
import { z } from 'zod';
import { coutTokens, trouverModele } from './catalogue';
import { appeler, lireJson } from './http';
import { ErreurMoteur, type Demande, type Resultat } from './types';

const Reponse = z.looseObject({
  candidates: z.array(z.looseObject({
    finishReason: z.string().optional(),
    content: z.looseObject({ parts: z.array(z.looseObject({ text: z.string().optional(), thought: z.boolean().optional() })).optional() }).optional(),
  })).optional(),
  promptFeedback: z.looseObject({ blockReason: z.string().optional() }).optional(),
  usageMetadata: z.looseObject({
    promptTokenCount: z.number().optional(), candidatesTokenCount: z.number().optional(), thoughtsTokenCount: z.number().optional(),
  }).optional(),
});

export function lireReponseGemini(brut: string, modele: string): Resultat {
  const lu = Reponse.safeParse(lireJson(brut));
  if (!lu.success) throw new ErreurMoteur('Format de réponse Gemini inattendu.', false, brut);
  const r = lu.data;
  const u = r.usageMetadata;
  const cout = u ? coutTokens(trouverModele('gemini', modele), u.promptTokenCount ?? 0, (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0)) : null;
  if (r.promptFeedback?.blockReason) throw new ErreurMoteur(`Prompt bloqué par Gemini (${r.promptFeedback.blockReason}).`, false, brut, cout);
  const c = r.candidates?.[0];
  if (c?.finishReason && c.finishReason !== 'STOP') throw new ErreurMoteur(`Réponse incomplète (${c.finishReason}).`, false, brut, cout);
  const texte = (c?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('').trim();
  if (!texte) throw new ErreurMoteur('Réponse vide.', false, brut, cout);
  return { texte, brut, requetes: [], sources: [], rechercheWeb: false, cout };
}

const url = (modele: string) => `https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`;

export async function interrogerGemini(d: Demande): Promise<Resultat> {
  const brut = await appeler(url(d.modele), { 'x-goog-api-key': d.cle }, { contents: [{ role: 'user', parts: [{ text: d.prompt }] }] }, d.cle, d.signal);
  return lireReponseGemini(brut, d.modele);
}

export async function jsonGemini(cle: string, modele: string, consigne: string, donnees: string, schema: object): Promise<string> {
  const brut = await appeler(url(modele), { 'x-goog-api-key': cle }, {
    systemInstruction: { parts: [{ text: consigne }] },
    contents: [{ role: 'user', parts: [{ text: donnees }] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema },
  }, cle);
  return lireReponseGemini(brut, modele).texte;
}
