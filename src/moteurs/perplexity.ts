// Perplexity, Agent API avec l'outil web_search.
import { z } from 'zod';
import { domaineDe } from '@/analyse/domaines';
import { appeler, lireJson } from './http';
import { ErreurMoteur, MAX_SORTIE, PLAFOND_ATTEINT, type Demande, type Resultat, type Source } from './types';

const Reponse = z.looseObject({
  status: z.string().optional(),
  incomplete_details: z.looseObject({ reason: z.string().nullish() }).nullish(),
  output: z.array(z.looseObject({
    type: z.string(),
    queries: z.array(z.string()).nullish(),
    results: z.array(z.looseObject({ id: z.number().optional(), url: z.string(), title: z.string().nullish() })).nullish(),
    content: z.array(z.looseObject({ type: z.string(), text: z.string().optional() })).nullish(),
  })),
  usage: z.looseObject({ cost: z.looseObject({ total_cost: z.number() }).nullish() }).nullish(),
});

// Marqueurs de citation dans le texte : [1], [web:1], [1, 2].
export function numerosCites(texte: string): Set<number> {
  const n = new Set<number>();
  for (const m of texte.matchAll(/\[((?:web:)?\d+(?:\s*,\s*(?:web:)?\d+)*)\]/g)) {
    for (const p of m[1]!.split(',')) n.add(Number(p.replace(/\D/g, '')));
  }
  return n;
}

// Sans consigne de notre part, Perplexity cite souvent par un lien écrit dans le texte, sans marqueur [n].
// L'hôte s'arrête au premier signe étranger à un nom de domaine. Une image n'est pas une citation.
export function liensCites(texte: string): string[] {
  const sansImages = texte.replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, '');
  return [...sansImages.matchAll(/https?:\/\/[\p{L}\p{N}.:-]+(?:[/?#](?:[^\s()<>\]"`\u2019\u00ab\u00bb]|\([^\s()<>]*\))*)?/gu)].map((m) => m[0].replace(/[.,;:!?'*]+$/, ''));
}

export function lireReponsePerplexity(brut: string): Resultat {
  const lu = Reponse.safeParse(lireJson(brut));
  if (!lu.success) throw new ErreurMoteur('Format de réponse Perplexity inattendu.', false, brut);
  const r = lu.data;
  const cout = r.usage?.cost?.total_cost ?? null;
  if (r.incomplete_details?.reason === 'max_output_tokens') throw new ErreurMoteur(PLAFOND_ATTEINT, false, brut, cout);
  if (r.status && r.status !== 'completed') throw new ErreurMoteur(`Réponse incomplète (${r.status}).`, false, brut, cout);

  const texte = r.output.filter((e) => e.type === 'message').flatMap((e) => e.content ?? []).map((c) => c.text ?? '').join('\n\n').trim();
  if (!texte) throw new ErreurMoteur('Réponse vide.', false, brut, cout);
  const recherches = r.output.filter((e) => e.type === 'search_results');
  const cites = numerosCites(texte);
  const sources = new Map<string, Source>();
  for (const s of recherches.flatMap((e) => e.results ?? [])) {
    const citee = s.id !== undefined && cites.has(s.id);
    if (citee || !sources.has(s.url)) sources.set(s.url, { url: s.url, titre: s.title ?? '', citee, ...(s.id !== undefined && { numero: s.id }) });
  }
  // Une même page lue et citée par un lien ne fera qu'une source : les adresses sont rapprochées à l'enregistrement.
  // Un lien vers un site que la recherche n'a pas renvoyé peut être inventé ou servir d'exemple : il ne compte pas.
  const trouves = new Set([...sources.keys()].map(domaineDe));
  const liens = liensCites(texte).filter((url) => trouves.has(domaineDe(url))).map((url) => ({ url, titre: '', citee: true }));
  return {
    texte, brut, sources: [...sources.values(), ...liens],
    requetes: [...new Set(recherches.flatMap((e) => e.queries ?? []))],
    rechercheWeb: recherches.length > 0,
    cout,
  };
}

const URL_API = 'https://api.perplexity.ai/v1/agent';
const entetes = (cle: string) => ({ Authorization: `Bearer ${cle}` });

export async function interrogerPerplexity(d: Demande): Promise<Resultat> {
  const brut = await appeler(URL_API, entetes(d.cle), {
    model: d.modele,
    input: d.prompt,
    max_steps: 3,
    max_output_tokens: MAX_SORTIE,
    tools: [{ type: 'web_search', user_location: { country: d.pays } }],
    tool_choice: 'required',
  }, d.cle, d.signal);
  return lireReponsePerplexity(brut);
}

export async function jsonPerplexity(cle: string, modele: string, consigne: string, donnees: string, schema: object): Promise<string> {
  const brut = await appeler(URL_API, entetes(cle), {
    model: modele, instructions: consigne, input: donnees, max_output_tokens: MAX_SORTIE,
    response_format: { type: 'json_schema', json_schema: { name: 'resultat', schema } },
  }, cle);
  return lireReponsePerplexity(brut).texte;
}
