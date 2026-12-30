// Écran Sources : base de chaque colonne, regroupement, et même compte derrière chaque lien.
import { beforeEach, describe, expect, it } from 'vitest';
import { presence } from '@/kpi/calcul';
import { executer, ouvrir, utiliserBase } from '@/base/connexion';
import { creerMarque, listerMarques } from '@/base/donnees';
import { enregistrerMentions, enregistrerSources } from '@/analyse/analyser';
import { GET } from '@/app/p/[id]/export/route';
import { lireFiltre } from '@/composants/adresse';
import { creerDemo } from '@/generation/demo';
import { filtrer, type Filtre } from '@/kpi/filtre';
import { baseSources, chargerDetails, classerRequetes, classerSources, clePage, manques } from '@/kpi/sources';
import { vue } from '@/kpi/vue';

let projet = 0;
let lancement = 0;
const prompts: Record<string, number> = {};
type Src = [url: string, citee: boolean];

beforeEach(() => {
  utiliserBase(ouvrir(':memory:'));
  projet = executer("INSERT INTO projets (nom, url, cree_le) VALUES ('Escale','https://escale.example','')").id;
  for (const [nom, cible] of [['Escale', 1], ['Nautivoile', 0]] as const) executer('INSERT INTO marques (projet_id, nom, domaine, cible) VALUES (?,?,?,?)', projet, nom, `${nom.toLowerCase()}.example`, cible);
  for (const [cle, type, texte] of [['neutre', 'info', 'Quelle croisière ?'], ['rival', 'concurrent', 'Alternatives à Nautivoile ?'], ['marque', 'marque', 'Que vaut Escale ?'], ['mal', 'info', 'Escale ou une autre ?']] as const)
    prompts[cle] = executer("INSERT INTO prompts (projet_id, type, texte, cree_le) VALUES (?,?,?,'')", projet, type, texte).id;
  lancement = executer("INSERT INTO lancements (projet_id, origine, statut, battement, cree_le) VALUES (?,'manuel','termine','',?)", projet, new Date().toISOString()).id;
});

function repondre(prompt: string, texte: string, sources: Src[], x: { statut?: string; web?: number; requetes?: string[]; moteur?: string } = {}) {
  const id = executer('INSERT INTO reponses (lancement_id, projet_id, prompt_id, type, moteur, modele, repetition, statut, texte, requetes, recherche_web, recu_le) VALUES (?,?,?,(SELECT type FROM prompts WHERE id=?),?,?,1,?,?,?,?,?)',
    lancement, projet, prompts[prompt]!, prompts[prompt]!, x.moteur ?? 'perplexity', 'm', x.statut ?? 'ok', texte, JSON.stringify(x.requetes ?? []), x.web ?? 1, new Date().toISOString()).id;
  enregistrerMentions(id, texte, listerMarques(projet));
  enregistrerSources(id, sources.map(([url, citee]) => ({ url, citee, titre: '' })));
}
function lire(niveau: 'domaines' | 'pages' = 'domaines', moteur = 'perplexity') {
  const v = vue(projet, 30);
  const base = baseSources(v.lignes.filter((l) => l.moteur === moteur), v.cible.id);
  const details = chargerDetails(v.lignes, { pages: true, requetes: true });
  const compte = (f: Filtre) => filtrer(v.lignes, v.erreurs, v.cible.id, { moteur: moteur as 'perplexity', base: 'organique', web: 'oui', ...f }, details).length;
  return { v, base, details, compte, lignes: classerSources(base, details, v.marques, v.cible.id, niveau) };
}

describe('sources', () => {
  it('compte chaque colonne sur sa base', () => {
    const media: Src = ['https://media.example/a', true];
    repondre('neutre', 'Escale et Nautivoile', [media]);
    repondre('neutre', 'Nautivoile', [['https://media.example/a', false]]);
    repondre('neutre', 'Personne', [media]);
    // La question nomme Nautivoile : la réponse compte, mais Nautivoile n'y est pas « un concurrent sans vous ».
    repondre('rival', 'Nautivoile', [media]);
    // Écartées : prompt qui nomme la marque, erreur, réponse sans recherche, autre moteur.
    repondre('marque', 'Escale', [media]);
    repondre('neutre', '', [media], { statut: 'erreur' });
    repondre('neutre', 'Nautivoile', [media], { web: 0 });
    repondre('neutre', 'Nautivoile', [media], { moteur: 'openai' });
    const { lignes, base, v } = lire();
    expect(lignes).toMatchObject([{ cle: 'media.example', citee: 3, consultee: 1, reponses: 4, vous: 1, sansVous: 1 }]);
    expect(presence(base, v.cible.id)).toMatchObject({ oui: 1, n: 4 });
  });
  it('écarte partout un prompt qui nomme la marque sans être classé « Marque »', () => {
    repondre('mal', 'Escale', [['https://escale.example/', true], ['https://media.example/', false]]);
    repondre('neutre', 'x', [['https://a.example/', true]]);
    const { v, lignes } = lire();
    expect(v.moteurs[0]).toMatchObject({ siteCite: { oui: 0, n: 1 }, presence: { oui: 0, n: 1 }, domaines: [{ domaine: 'a.example', reponses: 1 }], consultes: [] });
    expect(lignes.map((l) => l.cle)).toEqual(['a.example']);
  });
  it('compte une fois un domaine cité et consulté dans la même réponse', () => {
    repondre('neutre', 'Nautivoile', [['https://media.example/a', true], ['https://media.example/b', false], ['https://media.example/b#bas', false]]);
    expect(lire().lignes).toMatchObject([{ citee: 1, consultee: 0, reponses: 1 }]);
    expect(lire('pages').lignes).toMatchObject([{ cle: 'https://media.example/a', citee: 1, consultee: 0 }, { cle: 'https://media.example/b', citee: 0, consultee: 1 }]);
  });
  it('regroupe les adresses d une même page', () => {
    for (const u of ['https://a.example/x', 'https://a.example/x/', 'https://a.example/x#bas', 'https://a.example/x/?gclid=1&srsltid=2', 'https://a.example/x?fbclid=1&msclkid=3']) expect(clePage(u)).toBe('https://a.example/x');
    expect(clePage('https://a.example/x?id=2&gclid=1')).toBe('https://a.example/x?id=2');
    expect(clePage('https://a.example/?p=1')).not.toBe(clePage('https://a.example/?p=2'));
    expect(clePage('https://a.example/')).toBe('https://a.example');
  });
  it('écarte les sites suivis de « là où vous manquez »', () => {
    repondre('neutre', 'Nautivoile', [['https://blog.nautivoile.example/', true], ['https://escale.example/', false], ['https://b.example/', true], ['https://a.example/', false]]);
    repondre('neutre', 'Nautivoile', [['https://a.example/', false]]);
    repondre('neutre', 'Escale', [['https://c.example/', true]]);
    const { lignes } = lire();
    expect(lignes.find((l) => l.cle === 'blog.nautivoile.example')!.proprietaire!.nom).toBe('Nautivoile');
    expect(manques(lignes).map((l) => l.cle)).toEqual(['a.example', 'b.example']);
  });
  it('regroupe les recherches et compte une réponse une fois', () => {
    repondre('neutre', 'x', [], { requetes: ['Croisière  pas chère', 'croisière pas chère ', 'Autre'] });
    repondre('rival', 'x', [], { requetes: ['CROISIÈRE PAS CHÈRE'] });
    const { base, details, compte } = lire();
    const l = classerRequetes(base, details);
    expect(l).toMatchObject([{ requete: 'croisière pas chère', reponses: 2 }, { requete: 'autre', reponses: 1 }]);
    expect(l[0]!.prompts).toHaveLength(2);
    expect(compte({ requete: 'croisière pas chère' })).toBe(2);
  });
  it('ouvre exactement les réponses comptées, sur toute la démo', () => {
    projet = creerDemo();
    creerMarque(projet, { nom: 'Média', alias: [], domaine: 'mag-evasion.example' } as Parameters<typeof creerMarque>[1]);
    for (const moteur of ['openai', 'perplexity']) for (const niveau of ['domaines', 'pages'] as const) {
      const { lignes, compte, base, details } = lire(niveau, moteur);
      expect(lignes.length).toBeGreaterThan(4);
      for (const s of lignes) {
        const ici: Filtre = niveau === 'pages' ? { url: s.cle } : { site: s.cle };
        expect([compte({ ...ici, usage: 'citee' }), compte({ ...ici, usage: 'consultee' }), compte({ ...ici, base: 'organique' }), compte({ ...ici, base: 'organique', etat: 'citee' }), compte({ ...ici, base: 'organique', etat: 'sans-vous' })])
          .toEqual([s.citee, s.consultee, s.reponses, s.vous, s.sansVous]);
      }
      for (const q of classerRequetes(base, details)) {
        expect(compte({ requete: q.requete })).toBe(q.reponses);
        for (const x of q.prompts) expect(compte({ requete: q.requete, prompt: x.id })).toBe(x.reponses);
      }
    }
    expect(manques(lire().lignes).length).toBeGreaterThan(0);
  });
  it('relit les filtres depuis l adresse et n ajoute pas les erreurs', () => {
    expect(lireFiltre({ url: 'https://a.example/x?id=2', usage: 'citee', web: 'oui', etat: 'sans-vous' })).toMatchObject({ url: 'https://a.example/x?id=2', usage: 'citee', web: 'oui', etat: 'sans-vous' });
    repondre('neutre', '', [], { statut: 'erreur' });
    const { v } = lire();
    expect(filtrer(v.lignes, v.erreurs, v.cible.id, {})).toHaveLength(1);
    for (const f of [{ web: 'oui' }, { site: 'a' }, { url: 'a' }, { requete: 'a' }, { etat: 'sans-vous' }] as Filtre[]) expect(filtrer(v.lignes, v.erreurs, v.cible.id, f)).toHaveLength(0);
  });
  it('exporte les domaines consultés à part', async () => {
    repondre('neutre', 'x', [['https://a.example/', true], ['https://a.example/2', false], ['https://b.example/', false]]);
    const [entetes, ligne] = (await (await GET(new Request('http://127.0.0.1/'), { params: Promise.resolve({ id: String(projet) }) })).text()).split('\r\n').map((l) => l.split(';'));
    const i = entetes!.indexOf('domaines_cites');
    expect(entetes![i + 1]).toBe('domaines_consultes');
    expect(ligne!.slice(i, i + 2)).toEqual(['a.example', 'b.example']);
  });
});
