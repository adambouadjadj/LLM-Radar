// OpenAI, API Responses avec l'outil web_search.
import { z } from 'zod';
import { coutTokens, CATALOGUE, trouverModele } from './catalogue';
import { appeler, lireJson } from './http';
import { ErreurMoteur, MAX_SORTIE, PLAFOND_ATTEINT, RefusMoteur, type Demande, type Resultat, type Source } from './types';

const Annotation = z.looseObject({ type: z.string(), url: z.string().optional(), title: z.string().nullish() });
const Reponse = z.looseObject({
  status: z.string().optional(),
  incomplete_details: z.looseObject({ reason: z.string().nullish() }).nullish(),
  output: z.array(z.looseObject({
    type: z.string(),
    // commentary : ce que le modèle dit pendant qu'il cherche, avant sa réponse.
    phase: z.string().nullish(),
    action: z.looseObject({
      type: z.string().optional(),
      query: z.string().nullish(),
      queries: z.array(z.string()).nullish(),
      sources: z.array(z.looseObject({ url: z.string().optional() })).nullish(),
    }).nullish(),
    content: z.array(z.looseObject({
      type: z.string(), text: z.string().optional(), refusal: z.string().optional(), annotations: z.array(Annotation).nullish(),
    })).nullish(),
  })),
  usage: z.looseObject({
    input_tokens: z.number(), output_tokens: z.number(),
    input_tokens_details: z.looseObject({ cached_tokens: z.number().nullish(), cache_write_tokens: z.number().nullish() }).nullish(),
  }).nullish(),
});

export function lireReponseOpenAI(brut: string, modele: string): Resultat {
  const lu = Reponse.safeParse(lireJson(brut));
  if (!lu.success) throw new ErreurMoteur("Format de réponse OpenAI inattendu.", false, brut);
  const r = lu.data;
  // Le coût est calculé avant tout refus : une réponse tronquée est facturée comme une autre.
  const recherches = r.output.filter((e) => e.type === 'web_search_call' && e.action?.type === 'search').length;
  const cout = r.usage
    ? coutTokens(trouverModele('openai', modele), r.usage.input_tokens, r.usage.output_tokens, r.usage.input_tokens_details?.cached_tokens ?? 0, r.usage.input_tokens_details?.cache_write_tokens ?? 0) + recherches * CATALOGUE.openai.prixRecherche
    : null;
  if (r.incomplete_details?.reason === 'max_output_tokens') throw new ErreurMoteur(PLAFOND_ATTEINT, false, brut, cout);
  if (r.status && r.status !== 'completed') throw new ErreurMoteur(`Réponse incomplète (${r.status}).`, false, brut, cout);

  const textes: string[] = [];
  const requetes: string[] = [];
  const sources = new Map<string, Source>();
  for (const e of r.output) {
    if (e.type === 'web_search_call') {
      const q = e.action?.queries?.length ? e.action.queries : e.action?.query ? [e.action.query] : [];
      requetes.push(...q);
      for (const s of e.action?.sources ?? []) if (s.url && !sources.has(s.url)) sources.set(s.url, { url: s.url, titre: '', citee: false });
    }
    if (e.type !== 'message' || e.phase === 'commentary') continue;
    for (const c of e.content ?? []) {
      if (c.type === 'refusal' || c.refusal) throw new RefusMoteur('Refus de répondre du moteur.', false, brut, cout);
      if (c.text) textes.push(c.text);
      for (const a of c.annotations ?? []) if (a.type === 'url_citation' && a.url) sources.set(a.url, { url: a.url, titre: a.title ?? '', citee: true });
    }
  }
  const texte = textes.join('\n\n').trim();
  if (!texte) throw new ErreurMoteur('Réponse vide.', false, brut, cout);
  return { texte, brut, requetes: [...new Set(requetes)], sources: [...sources.values()], rechercheWeb: recherches > 0, cout };
}

const URL_API = 'https://api.openai.com/v1/responses';
const entetes = (cle: string) => ({ Authorization: `Bearer ${cle}` });

export async function interrogerOpenAI(d: Demande): Promise<Resultat> {
  const brut = await appeler(URL_API, entetes(d.cle), {
    model: d.modele,
    input: d.prompt,
    tools: [{ type: 'web_search', user_location: { type: 'approximate', country: d.pays } }],
    tool_choice: 'required',
    include: ['web_search_call.action.sources'],
    max_output_tokens: MAX_SORTIE,
    store: false,
  }, d.cle, d.signal);
  return lireReponseOpenAI(brut, d.modele);
}

export async function jsonOpenAI(cle: string, modele: string, consigne: string, donnees: string, schema: object): Promise<string> {
  const brut = await appeler(URL_API, entetes(cle), {
    model: modele, instructions: consigne, input: donnees, store: false, max_output_tokens: MAX_SORTIE,
    text: { format: { type: 'json_schema', name: 'resultat', schema, strict: true } },
  }, cle);
  return lireReponseOpenAI(brut, modele).texte;
}
