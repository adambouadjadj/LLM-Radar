// Notation : la note quand la marque est nommée, et les quatre cas. Marques fictives.
import { beforeEach, describe, expect, it } from 'vitest';
import { enregistrerMentions, enregistrerSources } from '@/analyse/analyser';
import { executer, ouvrir, utiliserBase } from '@/base/connexion';
import { creerProjet, creerPrompt, lireProjet, listerMarques } from '@/base/donnees';
import type { Moteur } from '@/base/types';
import { lireFiltre } from '@/composants/adresse';
import { bareme, direManque, direPlaces, sourceLisible } from '@/composants/notation';
import { creerDemo } from '@/generation/demo';
import { GET } from '@/app/p/[id]/export/route';
import { BAREME, CAS, casDe, noter, pointsDe, quatreCas, type Ligne } from '@/kpi/calcul';
import { filtrer, type Filtre } from '@/kpi/filtre';
import { periodeSuffisante } from '@/kpi/lignes';
import { bornes, vue } from '@/kpi/vue';

let n = 0;
const ligne = (x: Partial<Ligne> = {}): Ligne => ({
  id: ++n, prompt_id: 1, lancement_id: 1, repetition: 1, type: 'info', moteur: 'openai', modele: 'm', jour: '2026-12-01', recherche_web: true,
  nommees: [], mentions: [], domaines: ['media.example'], consultes: [], enSource: [], ...x,
});
// La marque 1 à ce rang, derrière d'autres marques suivies.
const rangs = (l: (number | null)[]) => l.map((rang) => ligne({ mentions: rang ? Array.from({ length: rang }, (_, i) => ({ marque_id: i + 1 === rang ? 1 : i + 2, rang: i + 1 })) : [] }));
const fois = (k: number, rang: number | null) => Array<number | null>(k).fill(rang);

describe('la note', () => {
  // Les quatre marques de la fiche, chacune sur 40 réponses.
  it.each([
    ['Escale Bleue', [5, 5, 4, 0], 77, [6, 8, 10, 16]],
    ['Cap Horizon', [17, 7, 2, 0], 89, [12, 14, 4, 10]],
    ['Nautivoile', [6, 9, 5, 0], 76, [7, 13, 3, 17]],
    ['Croisia', [1, 0, 0, 0], null, [0, 1, 0, 39]],
  ])('retrouve l exemple de la fiche : %s', (_, places, note, cas) => {
    const l = rangs([...places.flatMap((k, i) => fois(k, i + 1)), ...fois(40 - places.reduce((a, b) => a + b, 0), null)]);
    l.filter((x) => x.mentions.length).slice(0, cas[0]).forEach((x) => { x.enSource = [1]; });
    l.filter((x) => !x.mentions.length).slice(0, cas[2]).forEach((x) => { x.enSource = [1]; });
    expect(noter(l, 1)).toEqual({ note, nommee: places.reduce((a, b) => a + b, 0), n: 40, places });
    const q = quatreCas(l, 1);
    expect(CAS.map((c) => q.cas[c])).toEqual(cas);
    expect(CAS.reduce((a, c) => a + q.cas[c], 0)).toBe(q.n);
  });
  it('reste masquée sous dix réponses nommées, et dit quoi lire à la place', () => {
    const dire = (l: (number | null)[]) => { const x = noter(rangs(l), 1); return [x.note, direPlaces(x).map((p) => p.texte).join(', '), direManque(x, true)]; };
    expect(dire(fois(40, null))).toEqual([null, '', 'pas encore nommé sur 40 réponses']);
    expect(dire([1, ...fois(39, null)])).toEqual([null, '1 fois première', 'encore 9 réponses où vous êtes nommé avant la note']);
    expect(dire([1, 3, ...fois(38, null)])).toEqual([null, '1 fois première, 1 fois troisième', 'encore 8 réponses où vous êtes nommé avant la note']);
    expect(dire([...fois(8, 2), 7])).toEqual([null, '8 fois deuxième, 1 fois quatrième ou après', 'encore 1 réponse où vous êtes nommé avant la note']);
    expect(dire(fois(10, 2))).toEqual([75, '10 fois deuxième', '']);
    expect(direManque(noter(rangs([1]), 1), false)).toBe('encore 9 réponses où elle est nommée avant la note');
    expect(direManque(noter([], 1), true)).toBe('aucune réponse pour la calculer');
  });
  it('n a qu un barème, lu partout', () => {
    expect([1, 2, 3, 4, 9].map(pointsDe)).toEqual([...BAREME, BAREME.at(-1)]);
    expect(bareme()).toBe('1re 100, 2e 75, 3e 50, 4e ou après 25');
  });
  it('ignore la source et les questions qui nomment la marque, pas celles qui nomment une autre', () => {
    const l = rangs(fois(10, 1));
    expect(noter(l.map((x) => ({ ...x, enSource: [1] })), 1)).toEqual(noter(l, 1));
    const avec = (nommees: number[]) => [...l, ...rangs(fois(10, 3)).map((x) => ({ ...x, nommees }))];
    expect([noter(avec([1]), 1), quatreCas(avec([1]), 1).n]).toMatchObject([{ note: 100, n: 10 }, 10]);
    expect([noter(avec([9]), 1), quatreCas(avec([9]), 1).n]).toMatchObject([{ note: 75, n: 20 }, 20]);
  });
});

it('laisse hors des cas une réponse arrivée sans recherche, et compte celles sans source', () => {
  const l = [ligne({ enSource: [1] }), ligne({ domaines: [] }), ligne({ recherche_web: false, domaines: [] })];
  expect(quatreCas(l, 1)).toEqual({ n: 2, cas: { 'nomme-source': 0, nomme: 0, source: 1, absent: 1 }, sansSource: 1, sansRecherche: 1 });
  expect(casDe(l[2]!, 1)).toBeNull();
  expect(noter(l, 1).n).toBe(3);
});

describe('depuis la base', () => {
  beforeEach(() => utiliserBase(ouvrir(':memory:')));
  const jour = new Date(2026, 11, 30, 12);
  function suivi() {
    const projet = creerProjet({
      nom: 'Escale Bleue', url: '', offre: 'croisières', description_courte: '', description_longue: '', points_forts: [], pays: 'FR',
      cible: { nom: 'Escale Bleue', alias: [], domaine: 'escale-bleue.example' }, concurrents: [{ nom: 'Cap Horizon', alias: [], domaine: 'cap-horizon.example' }, { nom: 'Croisia', alias: [], domaine: '' }],
    });
    creerPrompt(projet, 'info', 'Quelle croisière choisir ?');
    creerPrompt(projet, 'concurrent', 'Une alternative à Cap Horizon ?');
    const marques = listerMarques(projet);
    const repondre = (texte: string, sources: [string, boolean][] = [], { moteur = 'openai' as Moteur, web = true, statut = 'ok', neutre = true, le = jour } = {}) => {
      const l = executer("INSERT INTO lancements (projet_id, origine, statut, battement, cree_le, termine_le) VALUES (?,'manuel','termine',?,?,?)", projet, le.toISOString(), le.toISOString(), le.toISOString()).id;
      const r = executer(`INSERT INTO reponses (lancement_id, projet_id, prompt_id, type, moteur, modele, repetition, statut, texte, recherche_web, recu_le)
        VALUES (?,?,(SELECT id FROM prompts WHERE projet_id=? AND type=?),?,?,'m',1,?,?,?,?)`, l, projet, projet, neutre ? 'info' : 'concurrent', neutre ? 'info' : 'concurrent', moteur, statut, texte, web ? 1 : 0, le.toISOString()).id;
      enregistrerMentions(r, texte, marques);
      enregistrerSources(r, sources.map(([d, citee], i) => ({ url: `https://${d}/`, titre: d, citee, numero: i + 1 })));
    };
    return { projet, marques, repondre };
  }
  it('range chaque réponse dans un seul cas, et chaque nombre ouvre sa liste', () => {
    const { projet, marques, repondre } = suivi();
    const [moi, cap, croisia] = marques as [typeof marques[number], typeof marques[number], typeof marques[number]];
    repondre('Escale Bleue est une option.', [['blog.escale-bleue.example', true]]); // sous-domaine : nommé et source
    repondre('Cap Horizon puis Escale Bleue.', [['escale-bleue.example', false], ['media.example', true]]); // seulement consulté
    repondre('Regardez les avis.', [['www.escale-bleue.example', true]]); // source seulement
    repondre('Regardez les avis.', []); // aucune source
    repondre('Escale Bleue.', [], { web: false }); // sans recherche malgré la demande
    repondre('Escale Bleue.', [['escale-bleue.example', true]], { neutre: false }); // « alternative à Cap Horizon » : compte pour vous, pas pour Cap Horizon
    repondre('', [], { statut: 'erreur' });
    repondre('Escale Bleue.', [], { moteur: 'gemini', web: false });
    const v = vue(projet, 30, jour);
    const [openai, gemini] = v.moteurs;
    const chez = (m: typeof openai, id: number) => m!.marques.find((x) => x.marque_id === id)!;
    expect(chez(openai, moi.id).source).toEqual({ n: 5, cas: { 'nomme-source': 2, nomme: 1, source: 1, absent: 1 }, sansSource: 1, sansRecherche: 1 });
    expect(chez(openai, moi.id).note).toMatchObject({ nommee: 4, n: 6, places: [3, 1, 0, 0] });
    expect(chez(openai, cap.id).source.cas).toEqual({ 'nomme-source': 0, nomme: 1, source: 0, absent: 3 });
    expect([sourceLisible(openai!, chez(openai, moi.id)), sourceLisible(openai!, chez(openai, croisia.id)), sourceLisible(gemini!, chez(gemini, moi.id))]).toEqual([true, false, false]);
    expect(chez(gemini, moi.id)).toMatchObject({ note: { nommee: 1, n: 1 }, source: { n: 0, sansRecherche: 1 } });
  });
  it('propose la période plus longue qui suffit, sans nouvelle mesure', () => {
    const { projet, marques, repondre } = suivi();
    for (let i = 0; i < 10; i++) repondre('Escale Bleue.', [], { le: new Date(2026, 11, 30 - i * 8, 12) });
    const suffit = (jours: number[], moteur: Moteur = 'openai') => periodeSuffisante(projet, marques[0]!.id, moteur, jours.map((j) => ({ jours: j, du: bornes(j, jour).du })), 10);
    expect(vue(projet, 30, jour).moteurs[0]!.marques.find((x) => x.marque.cible)!.note).toMatchObject({ note: null, nommee: 4 });
    expect(suffit([90, 365])).toBe(90);
    expect(suffit([30])).toBeUndefined();
    expect(suffit([90, 365], 'gemini')).toBeUndefined();
  });
  it('la démo montre les quatre cas, et tous ses nombres ouvrent le même compte', async () => {
    const id = creerDemo(jour);
    const v = vue(id, 30, jour);
    const compte = (f: Filtre) => filtrer(v.lignes, v.erreurs, v.cible.id, lireFiltre(Object.fromEntries(Object.entries(f).map(([k, x]) => [k, String(x)])))).length;
    for (const m of v.moteurs) for (const x of m.marques) {
      const f = { moteur: m.moteur, base: 'organique' as const, marque: x.marque_id };
      expect(compte({ ...f, etat: 'citee' })).toBe(x.note.nommee);
      x.note.places.forEach((k, i) => expect(compte({ ...f, rang: i + 1 })).toBe(k));
      for (const cas of CAS) expect(compte({ ...f, cas })).toBe(x.source.cas[cas]);
      if (m.moteur !== 'gemini' && x.marque.cible) expect(Math.min(...Object.values(x.source.cas))).toBeGreaterThan(0);
    }
    expect(lireProjet(id)!.demo).toBe(true);
    const [entetes, ...corps] = (await (await GET(new Request('http://127.0.0.1/'), { params: Promise.resolve({ id: String(id) }) })).text()).replace(/"(?:[^"]|"")*"/g, 'x').split('\r\n').map((l) => l.split(';'));
    const [cas, points] = [entetes!.indexOf('cas'), entetes!.indexOf('points')];
    expect(new Set(corps.map((l) => l[cas]).filter(Boolean))).toEqual(new Set(['Nommé et source', 'Nommé seulement', 'Source seulement', 'Absent', 'Nommé', 'Non nommé']));
    expect(corps.every((l) => !l[points] || l[cas]!.startsWith('Nommé'))).toBe(true);
  });
});
