// Réponses recopiées de la forme donnée par les docs officielles (docs/connaissances/api-moteurs.md).
import { describe, expect, it } from 'vitest';
import { lireReponseGemini } from '@/moteurs/gemini';
import { lireReponseOpenAI } from '@/moteurs/openai';
import { lireReponsePerplexity, liensCites, numerosCites } from '@/moteurs/perplexity';
import { coutTokens, trouverModele } from '@/moteurs/catalogue';
import { peutEtreFactures, resumerEchecs } from '@/moteurs/causes';
import { lireLimite, masquer } from '@/moteurs/http';

const openai = (extra: object = {}) => JSON.stringify({
  id: 'resp_1', status: 'completed',
  output: [
    { type: 'reasoning', id: 'rs_1', summary: [] },
    { type: 'web_search_call', id: 'ws_1', status: 'completed', action: { type: 'search', queries: ['croisière', 'croisière'], sources: [{ type: 'url', url: 'https://a.example' }, { type: 'url', url: 'https://b.example' }] } },
    { type: 'web_search_call', id: 'ws_2', status: 'completed', action: { type: 'open_page', url: 'https://a.example' } },
    { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Bonjour', annotations: [{ type: 'url_citation', start_index: 0, end_index: 3, url: 'https://a.example', title: 'A' }] }] },
  ],
  usage: { input_tokens: 1_000_000, output_tokens: 100_000, total_tokens: 1_100_000 }, ...extra,
});

describe('OpenAI', () => {
  it('lit texte, requêtes, sources citées ou consultées, et coût', () => {
    const r = lireReponseOpenAI(openai(), 'gpt-6.2-sol');
    expect(r).toMatchObject({ texte: 'Bonjour', requetes: ['croisière'], rechercheWeb: true });
    expect(r.sources).toEqual([{ url: 'https://a.example', titre: 'A', citee: true }, { url: 'https://b.example', titre: '', citee: false }]);
    expect(r.cout).toBeCloseTo(3.01, 6); // 2 $ + 1 $ + une recherche ; ouvrir une page n'en est pas une
  });
  it('traite un refus en erreur et ignore un message intermédiaire', () => {
    const message = (phase: string | undefined, c: object) => ({ type: 'message', ...(phase && { phase }), content: [c] });
    const lire = (...output: object[]) => lireReponseOpenAI(JSON.stringify({ status: 'completed', output }), 'x');
    expect(() => lire(message(undefined, { type: 'refusal', refusal: 'Je ne peux pas.' }))).toThrow(/^Refus de répondre/);
    expect(lire(message('commentary', { type: 'output_text', text: 'Je cherche.', annotations: [{ type: 'url_citation', url: 'https://a.example' }] }), message('final_answer', { type: 'output_text', text: 'Voilà.' })))
      .toMatchObject({ texte: 'Voilà.', sources: [] });
  });
  it('refuse une réponse tronquée ou vide en gardant le brut', () => {
    expect(() => lireReponseOpenAI(openai({ status: 'incomplete' }), 'x')).toThrow(/incomplète/);
    expect(() => lireReponseOpenAI(openai({ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }), 'x')).toThrow(/plafond/);
    try {
      lireReponseOpenAI('{"output":[]}', 'x');
      expect.unreachable();
    } catch (err) {
      expect(err).toMatchObject({ message: 'Réponse vide.', brut: '{"output":[]}' });
    }
  });
});

const erreurDe = (f: () => unknown) => { try { f(); } catch (err) { return err; } return null; };
it('garde le coût d une réponse tronquée', () => {
  const limite = { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } };
  expect(erreurDe(() => lireReponseOpenAI(openai(limite), 'gpt-6.2-sol'))).toMatchObject({ cout: 3.01, message: expect.stringMatching(/plafond/) });
  expect(erreurDe(() => lireReponsePerplexity(JSON.stringify({ ...limite, output: [], usage: { cost: { total_cost: 0.07 } } })))).toMatchObject({ cout: 0.07, message: expect.stringMatching(/plafond/) });
  expect(erreurDe(() => lireReponseGemini('{"candidates":[{"finishReason":"MAX_TOKENS"}],"usageMetadata":{"candidatesTokenCount":1000000}}', 'gemini-3.5-flash-lite'))).toMatchObject({ cout: 2.5 });
  // Coût inconnu : on ne l'invente pas.
  expect(erreurDe(() => lireReponsePerplexity(JSON.stringify({ ...limite, output: [] })))).toMatchObject({ cout: null });
});

describe('Perplexity', () => {
  it('reconnaît les marqueurs de citation', () => {
    expect([...numerosCites('a [1][web:3] b [4, 5] c [2024 fut] [6](x)')]).toEqual([1, 3, 4, 5, 6]);
    expect([...numerosCites('a [1-3] [5\u20136] [web:8-web:9, 12] [2024-2026] [10-900]')].filter((n) => n < 13)).toEqual([1, 2, 3, 5, 6, 8, 9, 12, 10, 11]);
  });
  it('garde une réponse dont un résultat a un numéro en texte ou pas d adresse', () => {
    const r = lireReponsePerplexity(JSON.stringify({ output: [
      { type: 'search_results', results: [{ id: '1', url: 'https://a.example' }, { id: 'web:2', url: 'https://b.example' }, { id: 3, title: 'Sans adresse' }, { url: 'https://c.example' }] },
      { type: 'message', content: [{ type: 'output_text', text: 'Oui [1-3].' }] },
    ] }));
    expect(r.sources).toEqual([{ url: 'https://a.example', titre: '', citee: true, numero: 1 }, { url: 'https://b.example', titre: '', citee: true, numero: 2 }, { url: 'https://c.example', titre: '', citee: false }]);
  });
  it('sépare sources citées et consultées, prend le coût fourni', () => {
    const r = lireReponsePerplexity(JSON.stringify({
      status: 'completed', model: 'perplexity/sonar',
      output: [
        { type: 'search_results', queries: ['q'], results: [{ id: 1, url: 'https://a.example', title: 'A', snippet: '', date: null }, { id: 2, url: 'https://b.example', title: 'B' }] },
        { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Oui [2].', annotations: [] }] },
      ],
      usage: { input_tokens: 1, output_tokens: 1, cost: { currency: 'USD', total_cost: 0.0023 } },
    }));
    expect(r.sources.map((s) => s.citee)).toEqual([false, true]);
    expect(r).toMatchObject({ cout: 0.0023, rechercheWeb: true });
  });
  it('compte comme citée une page liée dans le texte, comme dans les vraies réponses', () => {
    expect(liensCites('Voir [A](https://a.example/x). Ou https://b.example/w_(c), et (https://d.example/).')).toEqual(['https://a.example/x', 'https://b.example/w_(c)', 'https://d.example/']);
    const r = lireReponsePerplexity(JSON.stringify({
      status: 'completed', incomplete_details: null, error: null,
      output: [
        { type: 'search_results', queries: ['q'], results: [{ id: 1, url: 'https://a.example/x', title: 'A' }, { id: 2, url: 'https://b.example', title: 'B' }] },
        { type: 'message', content: [{ type: 'output_text', text: 'Essayez [ce site](https://a.example/x).', annotations: [] }] },
      ],
    }));
    expect(r.sources.filter((s) => s.citee).map((s) => s.url)).toEqual(['https://a.example/x']);
  });
  it('ignore un lien vers un site absent des résultats de recherche', () => {
    const lire = (text: string) => lireReponsePerplexity(JSON.stringify({ output: [
      { type: 'search_results', queries: ['q'], results: [{ id: 1, url: 'https://www.a.example/x', title: 'A' }] },
      { type: 'message', content: [{ type: 'output_text', text }] },
    ] })).sources.filter((s) => s.citee).map((s) => s.url);
    expect(lire('Voir https://invente.example/page, https://faux-a.example/ et ![logo](https://a.example/logo.png).')).toEqual([]);
    // Une autre page d'un site trouvé compte, avec ou sans www.
    expect(lire('Voir https://a.example/autre.')).toEqual(['https://a.example/autre']);
    expect(lire('`https://a.example`')).toEqual(['https://a.example']);
  });
  it('coupe une adresse collée à une apostrophe ou à un accent grave', () => {
    expect(liensCites("https://a.example's `https://b.example` 'https://c.example/x' https://d.example/y\u2019s **https://e.example** `https://f.example/z`."))
      .toEqual(['https://a.example', 'https://b.example', 'https://c.example/x', 'https://d.example/y', 'https://e.example', 'https://f.example/z']);
  });
  it('signale une réponse sans recherche', () => {
    expect(lireReponsePerplexity(JSON.stringify({ output: [{ type: 'message', content: [{ type: 'output_text', text: 'Oui' }] }] })).rechercheWeb).toBe(false);
  });
});

describe('Gemini', () => {
  it('ignore les pensées et compte leurs tokens', () => {
    const r = lireReponseGemini(JSON.stringify({
      candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text: 'hmm', thought: true }, { text: 'Oui' }] } }],
      usageMetadata: { promptTokenCount: 0, candidatesTokenCount: 500_000, thoughtsTokenCount: 500_000 },
    }), 'gemini-3.5-flash-lite');
    expect(r).toMatchObject({ texte: 'Oui', rechercheWeb: false, cout: 2.5, sources: [] });
  });
  it('traite un blocage comme une erreur, pas comme une absence', () => {
    expect(() => lireReponseGemini('{"promptFeedback":{"blockReason":"SAFETY"}}', 'x')).toThrow(/bloqué/);
    expect(() => lireReponseGemini('{"candidates":[{"finishReason":"MAX_TOKENS","content":{"parts":[{"text":"Ou"}]}}]}', 'x')).toThrow(/incomplète/);
  });
});

it('distingue limite par minute, limite du jour et crédit', () => {
  const google = (quotaId: string, retry = '') => JSON.stringify({ error: { code: 429, message: 'You exceeded your current quota, please check your plan and billing details.', details: [
    { '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaId }] }, ...(retry ? [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: retry }] : []) ] } });
  expect(lireLimite(google('GenerateRequestsPerDayPerProjectPerModel-FreeTier', '31s')).genre).toBe('jour');
  expect(lireLimite(google('GenerateRequestsPerMinutePerProjectPerModel-FreeTier', '31.5s'))).toEqual({ genre: 'minute', pause: 31_500 });
  expect(lireLimite(google('x')).genre).toBe('inconnu');
  expect(lireLimite('{"error":{"code":"insufficient_quota","message":"You exceeded your current quota"}}').genre).toBe('credit');
  expect(lireLimite('{"error":{"type":"insufficient_quota","code":"organization_spend_limit_exceeded"}}').genre).toBe('plafond');
  expect(lireLimite('Rate limit reached on tokens per min (TPM)').genre).toBe('minute');
  expect(lireLimite('')).toEqual({ genre: 'minute', pause: null });
});

it('applique la remise de cache au coût OpenAI', () => {
  const m = trouverModele('openai', 'gpt-6.2-sol');
  expect(coutTokens(m, 1_000_000, 0)).toBeCloseTo(2);
  expect(coutTokens(m, 1_000_000, 0, 1_000_000)).toBeCloseTo(0.1);
  expect(coutTokens(m, 1_000_000, 0, 0, 1_000_000)).toBeCloseTo(2.5);
});

it('dit les échecs en une phrase par moteur, et quoi faire', () => {
  expect(resumerEchecs([
    { moteur: 'gemini', erreur: 'Pas de réponse après 3 minutes.', n: 4 },
    { moteur: 'gemini', erreur: 'Crédit épuisé ou facturation non activée chez ce fournisseur.', n: 9 },
    { moteur: 'openai', erreur: null, n: 1 },
  ])).toEqual([
    { moteur: 'gemini', n: 13, bloque: true, geste: 'compte', quoi: 'Gemini : 9 pour quota ou crédit épuisé, 4 sans réponse.', faire: "Vérifiez l'offre et la facturation chez Gemini avant de relancer." },
    { moteur: 'openai', n: 1, bloque: false, geste: undefined, quoi: 'OpenAI : 1 pour une cause non reconnue.', faire: 'Le détail est dans les réponses en erreur.' },
  ]);
});

it('masque une clé dans un message d erreur', () => {
  const m = masquer('Incorrect key: maCleSecrete, sk-ab***yz', 'maCleSecrete');
  expect(m).toBe('Incorrect key: [clé], [clé]');
});

it('compte les appels sans réponse qui ont pu être facturés', () => {
  const l = ['Pas de réponse après 3 minutes.', 'Erreur 504.', 'Appel non envoyé : le moteur ne répondait plus.', 'Erreur 503.', null].map((erreur) => ({ moteur: 'gemini' as const, erreur, n: 2 }));
  expect(peutEtreFactures(l)).toBe(4);
});
