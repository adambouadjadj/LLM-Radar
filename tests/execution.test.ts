// Parcours complet contre un faux serveur local : aucun appel réel, aucune vraie clé.
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { deplier } from '@/base/brut';
import { base, executer, ouvrir, tous, un, utiliserBase } from '@/base/connexion';
import { enregistrerCle } from '@/base/cles';
import { creerMarque, creerProjet, creerPrompt, lireLancement, listerMarques, listerPrompts, modifierMarque, modifierPrompt } from '@/base/donnees';
import { reanalyser } from '@/analyse/analyser';
import { relireSources } from '@/analyse/relire';
import { listerAlertes, partieEnRetard, retirerMoteur } from '@/execution/alertes';
import { annuler, attente, creerLancement, executerLancement, nettoyerOrphelins, relancerEchecs, reprendre } from '@/execution/lancements';
import { aDesReponses, derniereFin, finNonVue, listerEchecs, listerLancements, marquerVue, mesureActive, resteEstime, suivreMesure } from '@/execution/lecture';
import { pauses } from '@/moteurs/http';
import { prochainPassage, verifierMoniteurs } from '@/execution/planificateur';
import { creerDemo } from '@/generation/demo';
import { filtrer, type Filtre } from '@/kpi/filtre';
import { jourLocal } from '@/kpi/lignes';
import { vue, vueMesure } from '@/kpi/vue';
import { resumerEchecs } from '@/moteurs/causes';

type Recu = { chemin: string; entetes: Record<string, unknown>; corps: Record<string, unknown> };
let serveur: Server;
let recus: Recu[] = [];
let repondre: (r: Recu, n: number) => { statut: number; corps: unknown; entetes?: Record<string, string> };
const dossier = mkdtempSync(join(tmpdir(), 'radar-'));

const ok = (texte: string) => (r: Recu) => ({
  statut: 200,
  corps: r.chemin.includes('openai') ? { status: 'completed', output: [
    { type: 'web_search_call', action: { type: 'search', queries: ['q'], sources: [] } },
    { type: 'message', content: [{ type: 'output_text', text: texte, annotations: [{ type: 'url_citation', url: 'https://www.escale-bleue.example/', title: 'EB' }] }] }] }
    : r.chemin.includes('perplexity') ? { status: 'completed', output: [
      { type: 'search_results', queries: ['q'], results: [{ id: 1, url: 'https://media.example', title: 'M' }] },
      { type: 'message', content: [{ type: 'output_text', text: `${texte} [1]` }] }] }
      : { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: texte }] } }] },
});

beforeAll(async () => {
  process.env.LLM_RADAR_DATA = dossier;
  attente.demo = 0;
  pauses.reseau = [0, 0, 0];
  serveur = createServer((q, s) => {
    let t = '';
    q.on('data', (m) => (t += m));
    q.on('end', () => {
      const r = { chemin: q.url!, entetes: q.headers, corps: JSON.parse(t) as Record<string, unknown> };
      recus.push(r);
      const x = repondre(r, recus.length);
      s.writeHead(x.statut, { 'content-type': 'application/json', ...x.entetes }).end(JSON.stringify(x.corps));
    });
  });
  await new Promise<void>((f) => serveur.listen(0, '127.0.0.1', f));
  process.env.LLM_RADAR_FAUX_SERVEUR = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
  for (const m of ['openai', 'perplexity', 'gemini'] as const) enregistrerCle(m, `cle-essai-${m}`);
});
afterAll(() => {
  serveur.close();
  rmSync(dossier, { recursive: true, force: true });
});

let projet: number;
beforeEach(() => {
  recus = [];
  utiliserBase(ouvrir(':memory:'));
  projet = creerProjet({
    nom: 'Escale Bleue', url: 'https://escale-bleue.example', offre: 'croisières', description_courte: '', description_longue: '', points_forts: [], pays: 'FR',
    cible: { nom: 'Escale Bleue', alias: [], domaine: 'escale-bleue.example' }, concurrents: [{ nom: 'Cap Horizon', alias: [], domaine: '' }],
  });
  creerPrompt(projet, 'info', 'Quelle croisière choisir ?');
  creerPrompt(projet, 'marque', 'Que vaut Escale Bleue ?');
});
// Tout ce qui est en base, réponses brutes dépliées : une clé cachée dans un contenu compressé serait vue.
const toutEnClair = () => JSON.stringify(tous<{ brut: string | Uint8Array | null }>('SELECT * FROM reponses').map((r) => ({ ...r, brut: r.brut && deplier(r.brut) })));
const brutDe = (sql: string) => deplier(un<{ brut: string | Uint8Array }>(sql)!.brut);
const statuts = () => Object.fromEntries(tous<{ statut: string; n: number }>('SELECT statut, count(*) n FROM reponses GROUP BY statut').map((l) => [l.statut, l.n]));

describe('lancement', () => {
  it('interroge les trois moteurs avec le prompt nu et remplit les KPI', async () => {
    repondre = ok('Cap Horizon puis Escale Bleue');
    const id = creerLancement(projet, { moteurs: ['openai', 'perplexity', 'gemini'], repetitions: 2, origine: 'manuel' });
    await executerLancement(id);
    expect(statuts()).toEqual({ ok: 12 });
    expect(lireLancement(id)!.statut).toBe('termine');

    const o = recus.find((r) => r.chemin === '/api.openai.com/v1/responses')!;
    expect(o.corps).toMatchObject({ model: 'gpt-6.2-sol', input: 'Quelle croisière choisir ?', tool_choice: 'required', max_output_tokens: 25_000 });
    expect(o.corps).not.toHaveProperty('instructions');
    expect(o.entetes.authorization).toBe('Bearer cle-essai-openai');
    const g = recus.find((r) => r.chemin.includes('generativelanguage'))!;
    expect(g.entetes['x-goog-api-key']).toBe('cle-essai-gemini');
    expect(JSON.stringify(g.corps)).not.toContain('google_search');
    expect(recus.find((r) => r.chemin === '/api.perplexity.ai/v1/agent')!.corps).toMatchObject({ max_output_tokens: 25_000, tool_choice: 'required' });

    const v = vue(projet, 7);
    expect(v.lignes).toHaveLength(12);
    expect(v.moteurs.map((m) => m.moteur)).toEqual(['openai', 'perplexity', 'gemini']);
    for (const m of v.moteurs) expect(m).toMatchObject({ reponses: 4, organiques: 2, position: 2, presence: { oui: 2, n: 2 } });
    const [openai, , gemini] = v.moteurs;
    expect(gemini).toMatchObject({ siteCite: null, domaines: [], consultes: [] });
    const domaine = openai!.domaines[0]!;
    // Le chiffre affiché et la liste ouverte derrière lui donnent le même compte.
    expect(filtrer(v.lignes, v.erreurs, v.cible.id, { moteur: 'openai', base: 'organique', site: domaine.domaine, usage: 'citee' })).toHaveLength(domaine.reponses);
  });

  it('ne ressert un calcul que si rien n a changé en base', async () => {
    repondre = ok('Escale Bleue');
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    const v = vue(projet, 30);
    expect(vue(projet, 30)).toBe(v);
    expect(vue(projet, 7)).not.toBe(v);
    executer("UPDATE marques SET nom='Escale Verte' WHERE cible=1");
    expect(vue(projet, 30).cible.nom).toBe('Escale Verte');
  });

  it('suit une mesure trait par trait, erreurs comprises', async () => {
    const cible = listerMarques(projet).find((m) => m.cible)!.id;
    repondre = (r) => (String(r.corps.input).includes('Que vaut') ? { statut: 400, corps: { error: { message: 'non' } } } : ok('Cap Horizon puis Escale Bleue')(r));
    const id = creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' });
    expect(aDesReponses(projet)).toBe(false);
    expect(suivreMesure(id, cible)).toMatchObject([{ moteur: 'openai', recues: 0, erreurs: 0, cases: [{ etat: 'attente' }, { etat: 'attente' }] }]);
    await executerLancement(id);
    expect(suivreMesure(id, cible)).toMatchObject([{ recues: 2, erreurs: 1, enCours: 0, cases: [{ etat: 2 }, { etat: 'erreur' }] }]);
    expect(aDesReponses(projet)).toBe(true);
  });

  it('n estime le temps restant qu avec assez de réponses, sur le moteur le plus lent', () => {
    const m = (total: number, recues: number, duree: number, n = recues) => ({ cases: Array.from({ length: total }, (_, id) => ({ id, etat: 0 })), recues, durees: Array<number>(n).fill(duree) });
    expect(resteEstime([m(12, 2, 1000)])).toBeNull();
    expect(resteEstime([m(12, 3, 1000)])).toBe(3000);
    expect(resteEstime([m(12, 3, 1000), m(12, 6, 9000)])).toBe(18_000);
    expect(resteEstime([m(12, 12, 1000, 0), m(12, 3, 1000)])).toBe(3000);
    expect(resteEstime([m(3, 3, 1000)])).toBeNull();
  });

  it('relance vraiment un prompt déjà interrogé', async () => {
    repondre = ok('Rien');
    for (let i = 0; i < 2; i++) await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    expect(statuts()).toEqual({ ok: 4 });
  });

  it('compte une erreur à part, jamais comme une absence', async () => {
    repondre = (r) => (String(r.corps.input).includes('Que vaut') ? { statut: 400, corps: { error: { message: 'non' } } } : ok('Escale Bleue')(r));
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    const v = vue(projet, 7);
    expect(v.moteurs[0]).toMatchObject({ reponses: 1, erreurs: 1, presence: { oui: 1, n: 1 } });
    expect(filtrer(v.lignes, v.erreurs, v.cible.id, { etat: 'erreur' })).toHaveLength(1);
    expect(filtrer(v.lignes, v.erreurs, v.cible.id, { etat: 'absente' })).toHaveLength(0);
    // Le taux d'un prompt n'ouvre que les réponses qu'il compte.
    expect(filtrer(v.lignes, v.erreurs, v.cible.id, {})).toHaveLength(2);
    expect(filtrer(v.lignes, v.erreurs, v.cible.id, { etat: 'valide' })).toHaveLength(1);
  });

  it('réunit une page lue et citée par un lien en une seule source', async () => {
    repondre = () => ({ statut: 200, corps: { status: 'completed', output: [
      { type: 'search_results', queries: ['q'], results: [{ id: 1, url: 'https://www.escale-bleue.example', title: 'Accueil' }, { id: 2, url: 'https://media.example/a', title: 'M' }] },
      { type: 'message', content: [{ type: 'output_text', text: 'Voyez [Escale Bleue](https://www.escale-bleue.example/).' }] }] } });
    executer("UPDATE prompts SET statut='pause' WHERE type='marque'");
    await executerLancement(creerLancement(projet, { moteurs: ['perplexity'], repetitions: 1, origine: 'manuel' }));
    expect(tous('SELECT titre, citee, numero FROM sources ORDER BY id')).toEqual([{ titre: 'Accueil', citee: 1, numero: 1 }, { titre: 'M', citee: 0, numero: 2 }]);
    expect(vue(projet, 7).moteurs[0]!.siteCite).toMatchObject({ oui: 1, n: 1 });
  });

  it('recalcule une seule fois les sources déjà enregistrées, sans appel', async () => {
    repondre = ok('Escale Bleue, voir https://media.example/a');
    await executerLancement(creerLancement(projet, { moteurs: ['openai', 'perplexity'], repetitions: 1, origine: 'manuel' }));
    const lire = () => tous('SELECT reponse_id, url, domaine, titre, citee, numero FROM sources ORDER BY reponse_id, url');
    const attendu = lire();
    const appels = recus.length;
    executer('UPDATE sources SET citee = 1 - citee');
    executer("INSERT INTO sources (reponse_id, url, domaine, citee) SELECT id, 'https://invente.example/', 'invente.example', 1 FROM reponses");
    const marques = () => tous('SELECT * FROM mentions ORDER BY reponse_id, marque_id');
    const avant = marques();
    expect(avant.length).toBeGreaterThan(0);
    executer('DELETE FROM mentions');
    // Un brut illisible garde ses sources.
    const abimee = un<{ id: number }>("SELECT id FROM reponses WHERE moteur='openai' ORDER BY id")!.id;
    executer("UPDATE reponses SET brut='{' WHERE id=?", abimee);
    const garde = tous('SELECT * FROM sources WHERE reponse_id=?', abimee);
    expect(relireSources()).toBe(tous("SELECT id FROM reponses WHERE statut='ok'").length - 1);
    const sain = (l: unknown[]) => (l as { reponse_id: number }[]).filter((s) => s.reponse_id !== abimee);
    expect(sain(lire())).toEqual(sain(attendu));
    expect(marques()).toEqual(avant);
    expect(tous('SELECT * FROM sources WHERE reponse_id=?', abimee)).toEqual(garde);
    expect(relireSources()).toBe(0);
    expect(recus).toHaveLength(appels);
  });

  it('compte à part un site consulté sans être cité', async () => {
    repondre = () => ({ statut: 200, corps: { status: 'completed', output: [
      { type: 'search_results', queries: ['q'], results: [{ id: 1, url: 'https://media.example/a' }, { id: 2, url: 'https://media.example/b' }, { id: 3, url: 'https://www.escale-bleue.example/x' }, { id: 4, url: 'https://autre.example/' }] },
      { type: 'message', content: [{ type: 'output_text', text: 'Voir https://autre.example/page' }] }] } });
    executer("UPDATE prompts SET statut='pause' WHERE type='marque'");
    await executerLancement(creerLancement(projet, { moteurs: ['perplexity'], repetitions: 1, origine: 'manuel' }));
    const v = vue(projet, 7);
    // Deux pages du même site comptent une fois. Un site cité n'est pas aussi compté comme seulement consulté.
    expect(v.moteurs[0]).toMatchObject({
      siteCite: { oui: 0, n: 1 }, domaines: [{ domaine: 'autre.example', reponses: 1 }],
      consultes: [{ domaine: 'escale-bleue.example', reponses: 1 }, { domaine: 'media.example', reponses: 1 }],
    });
    expect(filtrer(v.lignes, v.erreurs, v.cible.id, { base: 'organique', site: 'media.example', usage: 'consultee' })).toHaveLength(1);
    expect(filtrer(v.lignes, v.erreurs, v.cible.id, { site: 'autre.example', usage: 'consultee' })).toHaveLength(0);
  });

  it('compte le coût d une réponse tronquée', async () => {
    repondre = () => ({ statut: 200, corps: { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output: [], usage: { cost: { total_cost: 0.07 } } } });
    const id = creerLancement(projet, { moteurs: ['perplexity'], repetitions: 1, origine: 'manuel' });
    await executerLancement(id);
    expect(un('SELECT statut, sum(cout) cout FROM reponses WHERE lancement_id=?', id)).toEqual({ statut: 'erreur', cout: 0.14 });
  });

  it('réessaie après une limite de débit', async () => {
    repondre = (r, n) => (n === 1 ? { statut: 429, corps: {}, entetes: { 'retry-after': '1' } } : ok('ok')(r));
    executer("UPDATE prompts SET statut='pause' WHERE type='marque'");
    await executerLancement(creerLancement(projet, { moteurs: ['gemini'], repetitions: 1, origine: 'manuel' }));
    expect(recus).toHaveLength(2);
    expect(statuts()).toEqual({ ok: 1 });
  });

  it('arrête un moteur dont la clé est refusée, sans écrire la clé', async () => {
    repondre = () => ({ statut: 401, corps: { error: { message: 'Incorrect API key: cle-essai-openai' } } });
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 10, origine: 'manuel' }));
    expect(statuts()).toEqual({ erreur: 20 });
    expect(recus.length).toBeLessThanOrEqual(3);
    expect(toutEnClair()).not.toContain('cle-essai');
  });

  it('garde le détail d un refus de quota, sans la clé', async () => {
    repondre = () => ({ statut: 429, corps: { error: { message: 'You exceeded your current quota. cle-essai-gemini', details: [{ violations: [{ quotaId: 'GenerateRequestsPerDay-FreeTier' }] }] } } });
    await executerLancement(creerLancement(projet, { moteurs: ['gemini'], repetitions: 5, origine: 'manuel' }));
    expect(recus.length).toBeLessThanOrEqual(3);
    expect(un('SELECT DISTINCT erreur FROM reponses')).toEqual({ erreur: expect.stringMatching(/^Limite du jour/) });
    expect(brutDe('SELECT brut FROM reponses WHERE brut IS NOT NULL')).toContain('PerDay');
    expect(toutEnClair()).not.toContain('cle-essai');
  });

  it.each([
    ['openai', 429, { type: 'insufficient_quota', code: 'project_spend_limit_exceeded', message: 'x' }, /^Plafond de dépense/],
    ['openai', 429, { code: 'credit_balance_exhausted', message: 'x' }, /^Crédit épuisé/],
    ['gemini', 400, { status: 'FAILED_PRECONDITION', message: 'Gemini API free tier is not available in your country. Please enable billing on your project in Google AI Studio.' }, /^Offre gratuite/],
  ] as const)('ne réessaie pas un refus qui dépend du compte : %s %i', async (moteur, statut, error, attendu) => {
    repondre = () => ({ statut, corps: { error } });
    const id = creerLancement(projet, { moteurs: [moteur], repetitions: 5, origine: 'manuel' });
    await executerLancement(id);
    expect(recus.length).toBeLessThanOrEqual(3);
    expect(un('SELECT DISTINCT erreur FROM reponses')).toEqual({ erreur: expect.stringMatching(attendu) });
    expect(resumerEchecs(listerEchecs(id))[0]!.quoi).not.toContain('non reconnue');
  });

  it('refait un appel jamais parti, au retour du réseau', async () => {
    repondre = ok('ok');
    const vrai = globalThis.fetch;
    let coupures = 0;
    globalThis.fetch = (...a) => (coupures++ < 3 ? Promise.reject(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } })) : vrai(...a));
    try {
      await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
      expect(statuts()).toEqual({ ok: 2 });
      // Connexion coupée après l'envoi : l'appel a pu être facturé, on ne le refait pas.
      let envois = 0;
      globalThis.fetch = () => { envois++; return Promise.reject(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } })); };
      await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
      expect(envois).toBe(2);
    } finally {
      globalThis.fetch = vrai;
    }
  });

  it('arrête un moteur qui ne répond plus, sans bloquer les autres', async () => {
    repondre = (r) => (r.chemin.includes('openai') ? { statut: 503, corps: {}, entetes: { 'retry-after': '0.01' } } : ok('ok')(r));
    await executerLancement(creerLancement(projet, { moteurs: ['openai', 'perplexity'], repetitions: 10, origine: 'manuel' }));
    expect(tous("SELECT moteur, statut, count(*) n FROM reponses GROUP BY 1, 2")).toEqual([{ moteur: 'openai', statut: 'erreur', n: 20 }, { moteur: 'perplexity', statut: 'ok', n: 20 }]);
    expect(recus.filter((r) => r.chemin.includes('openai')).length).toBeLessThanOrEqual(4 * 8);
    expect(un("SELECT count(*) n FROM reponses WHERE erreur LIKE 'Appel non envoyé%'")).toEqual({ n: expect.any(Number) });
  });

  it('arrête un moteur bloqué par sa limite par minute, sans épuiser les essais de chaque appel', async () => {
    repondre = () => ({ statut: 429, corps: { error: { message: 'Rate limit reached on requests per min (RPM)' } }, entetes: { 'retry-after': '0.01' } });
    const id = creerLancement(projet, { moteurs: ['gemini'], repetitions: 10, origine: 'manuel' });
    await executerLancement(id);
    expect(statuts()).toEqual({ erreur: 20 });
    expect(recus.length).toBeLessThanOrEqual(4 * 5);
    expect(resumerEchecs(listerEchecs(id))[0]!.quoi).toBe("Gemini : 20 pour trop d'appels par minute.");
  });

  it('arrête OpenAI sur une limite par jour ou un pays refusé, avec la bonne cause', async () => {
    for (const [statut, corps, dit] of [
      [429, { error: { code: 'rate_limit_exceeded', message: 'Rate limit reached for gpt-x on requests per day (RPD): Limit 200, Used 200, Requested 1.' } }, /^Limite du jour/],
      [403, { error: { code: 'unsupported_country_region_territory', message: 'Country, region, or territory not supported' } }, /^Pays non pris en charge/],
    ] as const) {
      recus = [];
      repondre = () => ({ statut, corps });
      const id = creerLancement(projet, { moteurs: ['openai'], repetitions: 5, origine: 'manuel' });
      await executerLancement(id);
      expect(recus.length).toBeLessThanOrEqual(3);
      expect(listerEchecs(id)).toEqual([{ moteur: 'openai', n: 10, erreur: expect.stringMatching(dit) }]);
    }
  });

  it('garde la date de la mesure pour un échec relancé plus tard', async () => {
    repondre = (r) => (String(r.corps.input).includes('choisir') ? { statut: 400, corps: {} } : ok('Escale Bleue')(r));
    const id = creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' });
    await executerLancement(id);
    const avant = new Date(Date.now() - 3 * 86_400_000);
    executer('UPDATE lancements SET cree_le=? WHERE id=?', avant.toISOString(), id);
    expect(vue(projet, 7).erreurs.map((e) => e.jour)).toEqual([jourLocal(avant)]);
    repondre = ok('Escale Bleue');
    relancerEchecs(id);
    await expect.poll(() => lireLancement(id)!.statut).toBe('termine');
    expect(vue(projet, 7).lignes.map((l) => l.jour)).toEqual([jourLocal(avant), jourLocal(avant)]);
  });

  const paye = (r: Recu) => ({ statut: 200, corps: { ...ok('Escale Bleue')(r).corps, usage: { cost: { total_cost: 0.01 } } } });
  it.each([401, 402, 429])('ne marque pas le coût partiel pour un refus %i et les appels non envoyés', async (statut) => {
    repondre = (r, n) => n === 1 ? paye(r) : { statut, corps: { error: { code: 'insufficient_quota' } } };
    const id = creerLancement(projet, { moteurs: ['perplexity'], repetitions: 6, origine: 'manuel' });
    await executerLancement(id);
    expect(recus.length).toBeLessThan(12);
    expect(derniereFin(projet)).toMatchObject({ valides: 1, erreurs: 11, cout: 0.01, coutIncomplet: 0 });
    repondre = paye;
    relancerEchecs(id);
    await expect.poll(() => lireLancement(id)!.statut).toBe('termine');
    expect(derniereFin(projet)).toMatchObject({ valides: 12, coutIncomplet: 0 });
    expect(derniereFin(projet)!.cout).toBeCloseTo(0.12);
  });

  it('distingue un appel jamais envoyé d’un délai dépassé, même après relance', async () => {
    const id = creerLancement(projet, { moteurs: ['perplexity'], repetitions: 1, origine: 'manuel' });
    executer("UPDATE lancements SET statut='termine' WHERE id=?", id);
    executer("UPDATE reponses SET statut='erreur', erreur='Appel non envoyé : le moteur ne répondait plus.'");
    expect(derniereFin(projet)).toMatchObject({ coutIncomplet: 0 });
    executer("UPDATE reponses SET erreur='Pas de réponse après 3 minutes.', duree_ms=180000 WHERE id=1");
    expect(derniereFin(projet)).toMatchObject({ coutIncomplet: 1 });
    repondre = paye;
    relancerEchecs(id);
    await expect.poll(() => lireLancement(id)!.statut).toBe('termine');
    expect(derniereFin(projet)).toMatchObject({ valides: 2, cout: 0.02, coutIncomplet: 1 });
  });

  it('annonce la fin, puis ne relance que les échecs et garde leur coût', async () => {
    const tronquee = { statut: 200, corps: { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output: [], usage: { cost: { total_cost: 0.07 } } } };
    repondre = (r) => (r.chemin.includes('perplexity') ? tronquee : ok('Escale Bleue')(r));
    const id = creerLancement(projet, { moteurs: ['openai', 'perplexity'], repetitions: 1, origine: 'manuel' });
    expect(finNonVue()).toBeUndefined();
    await executerLancement(id);
    const fin = finNonVue()!;
    expect(fin).toMatchObject({ id, valides: 2, erreurs: 2 });
    marquerVue(id, 'autre date');
    expect(finNonVue()).toBeDefined();
    marquerVue(id, fin.termine_le!);
    expect(finNonVue()).toBeUndefined();

    recus = [];
    repondre = ok('Escale Bleue');
    relancerEchecs(id);
    expect(() => relancerEchecs(id)).toThrow(/déjà en cours/);
    await expect.poll(() => lireLancement(id)!.statut).toBe('termine');
    expect(recus).toHaveLength(2);
    expect(recus.every((r) => r.chemin.includes('perplexity'))).toBe(true);
    expect(listerLancements(projet)[0]).toMatchObject({ valides: 4, erreurs: 0 });
    expect(listerLancements(projet)[0]!.cout).toBeCloseTo(0.14);
    expect(finNonVue()).toMatchObject({ id });
    expect(() => relancerEchecs(id)).toThrow(/Aucun appel/);
  });

  it('refuse un second lancement simultané et un lancement trop gros', () => {
    creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' });
    expect(() => creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' })).toThrow(/déjà en cours/);
    for (let i = 0; i < 30; i++) creerPrompt(projet, 'info', `Question ${i} ?`);
    expect(() => creerLancement(projet, { moteurs: ['openai'], repetitions: 20, origine: 'manuel' })).toThrow(/maximum/);
  });

  it('marque interrompu un lancement orphelin, puis le reprend sans repayer une réponse reçue', async () => {
    repondre = ok('Escale Bleue');
    const id = creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' });
    const brut = JSON.stringify(ok('Escale Bleue')({ chemin: 'openai', entetes: {}, corps: {} }).corps);
    executer("UPDATE reponses SET statut='en_cours', texte='Escale Bleue', brut=?, recu_le=? WHERE id=1", brut, new Date().toISOString());
    executer("UPDATE lancements SET battement='2020-01-01T00:00:00.000Z'");
    nettoyerOrphelins();
    expect(lireLancement(id)!.statut).toBe('interrompu');
    expect(statuts()).toEqual({ ok: 1, attente: 1 });
    expect(vue(projet, 7).moteurs[0]!.presence!.oui).toBe(1);
    expect(recus).toHaveLength(0); // rien ne repart tout seul
    reprendre(id);
    await expect.poll(() => lireLancement(id)!.statut).toBe('termine');
    expect(recus).toHaveLength(1);
  });
  it('une réponse brute illisible après une coupure ne bloque pas la mesure', () => {
    const id = creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' });
    executer("UPDATE reponses SET statut='en_cours', brut='{\"output\":' WHERE id=1");
    executer("UPDATE lancements SET battement='2020-01-01T00:00:00.000Z'");
    nettoyerOrphelins();
    expect(lireLancement(id)!.statut).toBe('interrompu');
    expect(statuts()).toEqual({ erreur: 1, attente: 1 });
  });
  it('ne propose pas de reprise quand tout a été reçu avant la coupure', () => {
    const id = creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' });
    executer("UPDATE reponses SET statut='ok', cout=0");
    nettoyerOrphelins(Date.now() + 120_000);
    expect(derniereFin(projet)).toMatchObject({ id, cout: 0, coutIncomplet: 0, statut: 'termine' });
    expect(listerAlertes()).toEqual([]);
    executer('UPDATE reponses SET cout=NULL WHERE id=1');
    expect(derniereFin(projet)).toMatchObject({ cout: 0, coutIncomplet: 1 });
    executer('UPDATE reponses SET cout=NULL');
    expect(derniereFin(projet)).toMatchObject({ cout: null, coutIncomplet: 1 });
  });
  it('garde la reprise disponible quand une clé manque et conserve les succès après abandon', () => {
    const id = creerLancement(projet, { moteurs: ['gemini'], repetitions: 1, origine: 'manuel' });
    executer("UPDATE reponses SET statut='ok', cout=0.07 WHERE id=1");
    nettoyerOrphelins(Date.now() + 120_000);
    enregistrerCle('gemini', null);
    try {
      expect(() => reprendre(id)).toThrow(/Clé manquante/);
      expect(mesureActive(projet)).toMatchObject({ id, restantes: 1, statut: 'interrompu' });
      annuler(id, true);
      reprendre(id);
      expect(derniereFin(projet)).toMatchObject({ valides: 1, annulees: 1, cout: 0.07, coutIncomplet: 0 });
      expect(recus).toHaveLength(0);
    } finally { enregistrerCle('gemini', 'cle-essai-gemini'); }
  });
  it('un lancement orphelin ne bloque ni l annulation ni un nouveau lancement', () => {
    const id = creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' });
    annuler(id);
    expect(lireLancement(id)!.statut).toBe('annule');
    creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' });
    executer("UPDATE lancements SET battement='2020-01-01T00:00:00.000Z'");
    expect(() => creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' })).not.toThrow();
  });
  it('une panne d analyse donne une erreur, pas une fausse absence', async () => {
    repondre = ok('Escale Bleue');
    base().exec("CREATE TRIGGER panne BEFORE INSERT ON mentions BEGIN SELECT RAISE(ABORT, 'panne'); END");
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    expect(statuts()).toEqual({ erreur: 2 });
    expect(brutDe('SELECT brut FROM reponses WHERE id=1')).toContain('Escale Bleue');
  });
});

describe('historique', () => {
  it('sort des taux un refus déjà enregistré comme réponse, et retire les messages intermédiaires', async () => {
    repondre = ok('Cap Horizon');
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    const brut = (output: object[]) => JSON.stringify({ status: 'completed', output });
    executer('UPDATE reponses SET brut=? WHERE id=1', brut([{ type: 'message', content: [{ type: 'refusal', refusal: 'Non.' }] }]));
    executer('UPDATE reponses SET brut=? WHERE id=2', brut([{ type: 'message', phase: 'commentary', content: [{ type: 'output_text', text: 'Je regarde Cap Horizon.' }] },
      { type: 'message', phase: 'final_answer', content: [{ type: 'output_text', text: 'Escale Bleue' }] }]));
    executer("DELETE FROM reglages WHERE cle='lecture.sources'");
    relireSources();
    expect(tous('SELECT statut, erreur FROM reponses ORDER BY id')).toEqual([{ statut: 'erreur', erreur: 'Refus de répondre du moteur.' }, { statut: 'ok', erreur: null }]);
    expect(tous('SELECT reponse_id, marque_id, rang FROM mentions')).toEqual([{ reponse_id: 2, marque_id: listerMarques(projet).find((m) => m.cible)!.id, rang: 1 }]);
  });
  it('recalcule les mentions quand un alias change, sans rappeler les moteurs', async () => {
    repondre = ok('Essaie EB Voyages');
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    expect(vue(projet, 7).moteurs[0]!.presence!.oui).toBe(0);
    const c = listerMarques(projet).find((m) => m.cible)!;
    modifierMarque(projet, c.id, { ...c, alias: ['EB Voyages'] });
    reanalyser(projet);
    expect(vue(projet, 7).moteurs[0]!.presence!.oui).toBe(1);
    expect(recus).toHaveLength(2);
  });
  it('archive un prompt déjà interrogé au lieu de le réécrire', async () => {
    repondre = ok('ok');
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    const p = listerPrompts(projet).find((x) => x.type === 'info')!;
    modifierPrompt(projet, p.id, 'info', 'Autre question ?');
    expect(un<{ texte: string; statut: string }>('SELECT texte, statut FROM prompts WHERE id=?', p.id)).toEqual({ texte: 'Quelle croisière choisir ?', statut: 'archive' });
    expect(listerPrompts(projet).map((x) => x.texte)).toContain('Autre question ?');
  });
});

describe('planification', () => {
  it('garde les 66 appels restants accessibles après rattrapage, même hors historique', async () => {
    repondre = ok('Escale Bleue');
    for (let i = 0; i < 2; i++) creerPrompt(projet, 'info', `Question ${i} ?`);
    const id = creerLancement(projet, { moteurs: ['openai'], repetitions: 18, origine: 'manuel' });
    executer("UPDATE lancements SET cree_le='2020-01-01T10:00:00.000Z' WHERE id=?", id);
    executer("UPDATE reponses SET statut='ok', texte='Déjà reçu', cout=0.01 WHERE id<=6");
    executer("UPDATE reponses SET statut='en_cours' WHERE id=7");
    executer("UPDATE lancements SET battement='2020-01-01T00:00:00.000Z'");
    nettoyerOrphelins();
    executer(`INSERT INTO moniteurs (projet_id, nom, moteurs, repetitions, frequence, prochain_le) VALUES (?, 'M', '["openai"]', 1, 'quotidien', '2020-01-01T00:00:00.000Z')`, projet);
    verifierMoniteurs();
    expect(() => reprendre(id)).toThrow(/déjà en cours/);
    await expect.poll(() => lireLancement(2)!.statut).toBe('termine');
    expect(recus).toHaveLength(4);
    expect(mesureActive(projet)).toMatchObject({ id, valides: 6, restantes: 66 });
    const autre = creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' });
    nettoyerOrphelins(Date.now() + 120_000);
    for (let i = 0; i < 31; i++) annuler(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    expect(listerLancements(projet).some((l) => l.id === id)).toBe(false);
    expect(listerAlertes()).toMatchObject([{ mesure: { id: autre } }, { mesure: { id, restantes: 66, coutIncomplet: 1 } }]);
    reprendre(id);
    reprendre(id);
    expect(() => annuler(id, true)).toThrow(/plus interrompue/);
    expect(mesureActive(projet)).toMatchObject({ id, statut: 'en_cours' });
    expect(() => reprendre(autre)).toThrow(/déjà en cours/);
    annuler(autre, true);
    expect(lireLancement(autre)!.statut).toBe('annule');
    await expect.poll(() => lireLancement(id)!.statut).toBe('termine');
    expect(recus).toHaveLength(4 + 66);
    expect(derniereFin(projet)).toMatchObject({ id, valides: 72, coutIncomplet: 1 });
    expect(vueMesure(projet, id).lignes).toHaveLength(72);
    expect(vue(projet, 365).lignes).toHaveLength(4);
    expect(un("SELECT count(*) n FROM reponses WHERE texte='Déjà reçu'")).toEqual({ n: 6 });
    expect(listerAlertes()).toEqual([]);
    expect(mesureActive(projet)).toBeUndefined();
    expect(un('SELECT actif FROM moniteurs')).toEqual({ actif: 1 });
  });
  it('calcule le prochain passage à l heure locale', () => {
    const mercredi = new Date(2026, 11, 30, 10, 0);
    expect(prochainPassage('quotidien', 0, '09:00', mercredi)).toEqual(new Date(2026, 11, 31, 9, 0));
    expect(prochainPassage('quotidien', 0, '10:30', mercredi)).toEqual(new Date(2026, 11, 30, 10, 30));
    expect(prochainPassage('hebdomadaire', 1, '09:00', mercredi)).toEqual(new Date(2027, 0, 4, 9, 0));
    expect(prochainPassage('hebdomadaire', 3, '09:00', mercredi)).toEqual(new Date(2027, 0, 6, 9, 0));
  });
  it('rattrape plusieurs passages manqués par un seul lancement', async () => {
    repondre = ok('ok');
    executer(`INSERT INTO moniteurs (projet_id, nom, moteurs, repetitions, frequence, prochain_le) VALUES (?, 'M', '["openai"]', 1, 'quotidien', '2020-01-01T00:00:00.000Z')`, projet);
    verifierMoniteurs();
    verifierMoniteurs();
    expect(un('SELECT count(*) n FROM lancements')).toEqual({ n: 1 });
    await expect.poll(() => lireLancement(1)!.statut).toBe('termine');
  });
  it('un passage dû pendant une autre mesure part après elle', async () => {
    repondre = ok('ok');
    for (const nom of ['A', 'B']) executer(`INSERT INTO moniteurs (projet_id, nom, moteurs, repetitions, frequence, prochain_le) VALUES (?, ?, '["openai"]', 1, 'hebdomadaire', '2020-01-01T00:00:00.000Z')`, projet, nom);
    verifierMoniteurs();
    expect(tous('SELECT moniteur_id FROM lancements')).toEqual([{ moniteur_id: 1 }]);
    expect(un('SELECT prochain_le FROM moniteurs WHERE id=2')).toEqual({ prochain_le: '2020-01-01T00:00:00.000Z' });
    await expect.poll(() => lireLancement(1)!.statut).toBe('termine');
    verifierMoniteurs();
    expect(tous('SELECT moniteur_id FROM lancements')).toEqual([{ moniteur_id: 1 }, { moniteur_id: 2 }]);
    await expect.poll(() => lireLancement(2)!.statut).toBe('termine');
    expect(tous('SELECT * FROM reglages')).toEqual([]);
  });
});

describe('alertes', () => {
  const moniteur = (moteurs: string, prochain = '2020-01-01T00:00:00.000Z') => executer(
    `INSERT INTO moniteurs (projet_id, nom, moteurs, repetitions, frequence, prochain_le) VALUES (?, 'M', ?, 1, 'quotidien', ?)`, projet, moteurs, prochain).id;
  const genres = () => listerAlertes(projet).map((a) => a.genre);

  const LOIN = '2099-01-01T00:00:00.000Z';

  it('un moteur bloqué reste signalé après lecture, et disparaît une fois relancé', async () => {
    moniteur('["openai","gemini"]', LOIN);
    repondre = (r) => (r.chemin.includes('gemini') || r.chemin.includes('googleapis') ? { statut: 402, corps: { error: { message: 'credit' } } } : ok('Escale Bleue')(r));
    const id = creerLancement(projet, { moteurs: ['openai', 'gemini'], repetitions: 1, origine: 'manuel' });
    expect(genres()).toEqual([]);
    await executerLancement(id);
    marquerVue(id, lireLancement(id)!.termine_le!);
    expect(listerAlertes()).toMatchObject([{ genre: 'echec', projet, mesure: { valides: 2, erreurs: 2 }, causes: [{ moteur: 'gemini', bloque: true, geste: 'compte' }] }]);
    repondre = ok('Escale Bleue');
    relancerEchecs(id);
    expect(genres()).toEqual([]);
    await expect.poll(() => lireLancement(id)!.statut).toBe('termine');
    expect(genres()).toEqual([]);
  });
  it('quelques échecs isolés ne déclenchent rien, une clé refusée oui', async () => {
    moniteur('["openai"]', LOIN);
    repondre = ok('Escale Bleue');
    const id = creerLancement(projet, { moteurs: ['openai'], repetitions: 5, origine: 'manuel' });
    await executerLancement(id);
    executer("UPDATE reponses SET statut='erreur', erreur='Refus de répondre du moteur.' WHERE id=1");
    expect(genres()).toEqual([]);
    executer("UPDATE reponses SET erreur='Clé refusée (401). Vérifiez-la dans les réglages.' WHERE id=1");
    expect(listerAlertes()).toMatchObject([{ genre: 'echec', causes: [{ geste: 'reglages' }] }]);
    executer("UPDATE reponses SET erreur='Refus de répondre du moteur.', statut='erreur' WHERE id<=2");
    expect(genres()).toEqual(['echec']);
    repondre = ok('Escale Bleue');
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    expect(genres()).toEqual([]);
  });
  describe('une mesure où Gemini a échoué', () => {
    let id: number;
    beforeEach(async () => {
      moniteur('["openai","gemini"]', LOIN);
      moniteur('["gemini"]', LOIN);
      repondre = (r) => (r.chemin.includes('google') ? { statut: 402, corps: { error: { message: 'credit' } } } : ok('Escale Bleue')(r));
      id = creerLancement(projet, { moteurs: ['openai', 'gemini'], repetitions: 1, origine: 'manuel' });
      await executerLancement(id);
      expect(genres()).toEqual(['echec']);
    });
    it('ne dit rien si elle date d avant l alerte', () => {
      executer('UPDATE lancements SET surveille=0');
      expect(genres()).toEqual([]);
      // La fin de mesure reste annoncée une fois, avec ses échecs.
      expect(finNonVue()).toMatchObject({ id, erreurs: 2 });
    });
    it('est réglée quand la clé est retirée', () => {
      enregistrerCle('gemini', null);
      expect(genres()).toEqual([]);
      enregistrerCle('gemini', 'cle-essai-gemini');
      expect(genres()).toEqual(['echec']);
    });
    it('est réglée quand plus aucun moniteur actif ne l interroge', () => {
      executer('UPDATE moniteurs SET actif=0 WHERE id=2');
      expect(genres()).toEqual(['echec']);
      executer("UPDATE moniteurs SET moteurs='[\"openai\"]' WHERE id=1");
      expect(genres()).toEqual([]);
    });
    it('« Ne plus utiliser » retire le moteur partout, et met en pause un moniteur qui n avait que lui', () => {
      expect(retirerMoteur(projet, 'gemini')).toEqual({ retires: 2, pauses: 1 });
      expect(tous('SELECT moteurs, actif FROM moniteurs ORDER BY id')).toEqual([{ moteurs: '["openai"]', actif: 1 }, { moteurs: '["gemini"]', actif: 0 }]);
      expect(genres()).toEqual([]);
      expect(un("SELECT count(*) n FROM reponses WHERE moteur='gemini'")).toEqual({ n: 2 });
    });
  });
  it('signale une mesure coupée, même depuis un autre projet, mais pas une mesure arrêtée à la main', () => {
    const id = creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' });
    executer("UPDATE lancements SET battement='2020-01-01T00:00:00.000Z'");
    nettoyerOrphelins();
    expect(listerAlertes(999)).toMatchObject([{ genre: 'interrompue', projet }]);
    annuler(id);
    expect(genres()).toEqual([]);
  });
  it('signale un passage qui n a pas pu partir, dit si la cause est réglée, et s efface à la mesure suivante', async () => {
    repondre = ok('ok');
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    const m = moniteur('["perplexity"]');
    enregistrerCle('perplexity', null);
    verifierMoniteurs();
    expect(listerAlertes()).toMatchObject([{ genre: 'manquee', prevue: '2020-01-01T00:00:00.000Z', raison: expect.stringContaining('Clé manquante pour Perplexity'), encore: { genre: 'cle', moteurs: ['perplexity'] } }]);
    enregistrerCle('perplexity', 'cle-essai-perplexity');
    expect(listerAlertes()).toMatchObject([{ genre: 'manquee', encore: null }]);
    executer('UPDATE moniteurs SET actif=0 WHERE id=?', m);
    expect(genres()).toEqual([]);
    executer("UPDATE moniteurs SET actif=1, prochain_le='2020-01-02T00:00:00.000Z' WHERE id=?", m);
    verifierMoniteurs();
    expect(genres()).toEqual([]);
    expect(un('SELECT manque_le FROM moniteurs')).toEqual({ manque_le: null });
    await expect.poll(() => lireLancement(2)!.statut).toBe('termine');
  });
  it('un départ tardif est dit, sauf si une autre mesure le faisait attendre', async () => {
    repondre = ok('ok');
    moniteur('["openai"]');
    verifierMoniteurs();
    await expect.poll(() => lireLancement(1)!.statut).toBe('termine');
    expect(partieEnRetard(lireLancement(1)!)).toBe(true);
    moniteur('["openai"]');
    verifierMoniteurs();
    await expect.poll(() => lireLancement(2)!.statut).toBe('termine');
    expect(partieEnRetard(lireLancement(2)!)).toBe(false);
    expect(partieEnRetard({ ...lireLancement(1)!, prevu_le: null })).toBe(false);
  });
  it('la démo ne déclenche aucune alerte', () => {
    const d = creerDemo();
    executer("UPDATE lancements SET statut='interrompu' WHERE projet_id=?", d);
    expect(genres()).toEqual([]);
  });
});

describe('démo', () => {
  it('fournit deux périodes comparables, sans appel réseau ni coût', async () => {
    const id = creerDemo();
    expect(creerDemo()).toBe(id);
    const v = vue(id, 30);
    expect(v.vide).toBe(false);
    expect(v.moteurs.every((m) => m.presence && m.evolution)).toBe(true);
    for (const m of v.moteurs) {
      expect(m.marques.reduce((a, p) => a + p.part!, 0)).toBeCloseTo(1);
      const compte = (f: Filtre) => filtrer(v.lignes, v.erreurs, v.cible.id, { moteur: m.moteur, ...f }).length;
      expect(compte({ base: 'organique', etat: 'citee' })).toBe(m.presence!.oui);
      expect(compte({ base: 'organique' })).toBe(m.presence!.n);
      expect(compte({ etat: 'erreur' })).toBe(m.erreurs);
      m.rangs.places.forEach((n, i) => expect(compte({ base: 'organique', rang: i + 1 })).toBe(n));
      for (const x of m.marques) expect(compte({ base: 'organique', etat: 'citee', marque: x.marque_id })).toBe(x.reponses);
      for (const x of m.marques.filter((y) => !y.marque.cible)) {
        expect(compte({ base: 'organique', etat: 'ensemble', marque: x.marque_id })).toBe(x.duel.n);
        expect(compte({ base: 'organique', etat: 'devant-vous', marque: x.marque_id })).toBe(x.duel.devant);
      }
      for (const x of m.serie) expect(compte({ base: 'organique', etat: 'citee', jour: x.jour })).toBe(x.presence.oui);
    }
    await executerLancement(creerLancement(id, { moteurs: ['openai', 'gemini'], repetitions: 1, origine: 'manuel' }));
    expect(recus).toHaveLength(0);
    expect(un('SELECT count(*) n FROM reponses WHERE projet_id=? AND cout IS NOT NULL', id)).toEqual({ n: 0 });
  });
  it('ajoute un concurrent sans casser l historique', () => {
    creerMarque(projet, { nom: 'Croisia', alias: [], domaine: '' });
    expect(reanalyser(projet)).toBe(0);
  });
});
