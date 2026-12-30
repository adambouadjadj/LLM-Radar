// Parcours complet contre un faux serveur local : aucun appel réel, aucune vraie clé.
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { base, executer, ouvrir, tous, un, utiliserBase } from '@/base/connexion';
import { enregistrerCle } from '@/base/cles';
import { creerMarque, creerProjet, creerPrompt, lireLancement, listerMarques, listerPrompts, modifierMarque, modifierPrompt } from '@/base/donnees';
import { reanalyser } from '@/analyse/analyser';
import { annuler, creerLancement, executerLancement, nettoyerOrphelins, reprendre } from '@/execution/lancements';
import { prochainPassage, verifierMoniteurs } from '@/execution/planificateur';
import { creerDemo } from '@/generation/demo';
import { vue } from '@/kpi/vue';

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
const statuts = () => Object.fromEntries(tous<{ statut: string; n: number }>('SELECT statut, count(*) n FROM reponses GROUP BY statut').map((l) => [l.statut, l.n]));

describe('lancement', () => {
  it('interroge les trois moteurs avec le prompt nu et remplit les KPI', async () => {
    repondre = ok('Cap Horizon puis Escale Bleue');
    const id = creerLancement(projet, { moteurs: ['openai', 'perplexity', 'gemini'], repetitions: 2, origine: 'manuel' });
    await executerLancement(id);
    expect(statuts()).toEqual({ ok: 12 });
    expect(lireLancement(id)!.statut).toBe('termine');

    const o = recus.find((r) => r.chemin === '/api.openai.com/v1/responses')!;
    expect(o.corps).toMatchObject({ model: 'gpt-6.2-sol', input: 'Quelle croisière choisir ?', tool_choice: 'required' });
    expect(o.corps).not.toHaveProperty('instructions');
    expect(o.entetes.authorization).toBe('Bearer cle-essai-openai');
    const g = recus.find((r) => r.chemin.includes('generativelanguage'))!;
    expect(g.entetes['x-goog-api-key']).toBe('cle-essai-gemini');
    expect(JSON.stringify(g.corps)).not.toContain('google_search');
    expect(recus.some((r) => r.chemin === '/api.perplexity.ai/v1/agent')).toBe(true);

    const v = vue(projet, 7, 'web');
    expect(v).toMatchObject({ reponses: 12, reponsesOrganiques: 6, mentionsOrganiques: 6 });
    expect(v.cadre.reponses).toBe(4); // Gemini reste à part
    expect(v.cadre.position).toBe(2);
    expect(v.cadre.siteCite).toMatchObject({ oui: 2, n: 4 });
    expect(v.cadre.domaines).toContainEqual({ domaine: 'media.example', reponses: 2 });
  });

  it('relance vraiment un prompt déjà interrogé', async () => {
    repondre = ok('Rien');
    for (let i = 0; i < 2; i++) await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    expect(statuts()).toEqual({ ok: 4 });
  });

  it('compte une erreur à part, jamais comme une absence', async () => {
    repondre = (r) => (String(r.corps.input).includes('Que vaut') ? { statut: 400, corps: { error: { message: 'non' } } } : ok('Escale Bleue')(r));
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    expect(vue(projet, 7, 'web')).toMatchObject({ reponses: 1, erreurs: 1 });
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
    expect(JSON.stringify(tous('SELECT * FROM reponses'))).not.toContain('cle-essai');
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
    expect(vue(projet, 7, 'web').mentionsOrganiques).toBe(1);
    expect(recus).toHaveLength(0); // rien ne repart tout seul
    reprendre(id);
    await expect.poll(() => lireLancement(id)!.statut).toBe('termine');
    expect(recus).toHaveLength(1);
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
    expect(un<{ brut: string }>('SELECT brut FROM reponses WHERE id=1')!.brut).toContain('Escale Bleue');
  });
});

describe('historique', () => {
  it('recalcule les mentions quand un alias change, sans rappeler les moteurs', async () => {
    repondre = ok('Essaie EB Voyages');
    await executerLancement(creerLancement(projet, { moteurs: ['openai'], repetitions: 1, origine: 'manuel' }));
    expect(vue(projet, 7, 'web').mentionsOrganiques).toBe(0);
    const c = listerMarques(projet).find((m) => m.cible)!;
    modifierMarque(projet, c.id, { ...c, alias: ['EB Voyages'] });
    reanalyser(projet);
    expect(vue(projet, 7, 'web').mentionsOrganiques).toBe(1);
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
});

describe('démo', () => {
  it('fournit deux périodes comparables, sans appel réseau ni coût', async () => {
    const id = creerDemo();
    expect(creerDemo()).toBe(id);
    const v = vue(id, 30, 'web');
    expect(v.vide).toBe(false);
    expect(v.parMoteur.every((m) => m.presence && m.evolution)).toBe(true);
    expect(v.cadre.partDeVoix.reduce((a, p) => a + p.part!, 0)).toBeCloseTo(1);
    await executerLancement(creerLancement(id, { moteurs: ['openai', 'gemini'], repetitions: 1, origine: 'manuel' }));
    expect(recus).toHaveLength(0);
    expect(un('SELECT count(*) n FROM reponses WHERE projet_id=? AND cout IS NOT NULL', id)).toEqual({ n: 0 });
  });
  it('ajoute un concurrent sans casser l historique', () => {
    creerMarque(projet, { nom: 'Croisia', alias: [], domaine: '' });
    expect(reanalyser(projet)).toBe(0);
  });
});
