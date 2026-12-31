// Même chemin que la démo : lecture du brut, enregistrement et lecture des KPI.
import { enregistrerMentions, enregistrerSources } from '@/analyse/analyser';
import { serrer } from '@/base/brut';
import { executer, ouvrir, utiliserBase } from '@/base/connexion';
import { creerProjet, creerPrompt, listerMarques, type NouvelleMarque } from '@/base/donnees';
import { casDe, nomme, nonSoufflee, organiques, rangDe } from '@/kpi/calcul';
import { chargerLignes } from '@/kpi/lignes';
import { RELIRE } from '@/moteurs';
import { ErreurMoteur } from '@/moteurs/types';
import { marques, type Exemple, type Nom } from './corpus';
import type { Prediction } from './mesurer';

// Les champs du moteur sont construits uniquement à partir des entrées du cas.
function brut(c: Exemple): string {
  if (c.moteur === 'gemini') return JSON.stringify({
    candidates: [{ finishReason: c.tronque ? 'MAX_TOKENS' : 'STOP', content: { parts: [{ text: c.texte }] } }],
  });
  const output: unknown[] = [];
  if (c.pages) {
    const pages = c.pages.map((url, i) => ({ id: i + 1, url }));
    output.push(c.moteur === 'perplexity'
      ? { type: 'search_results', results: pages }
      : { type: 'web_search_call', action: { type: 'search', sources: pages } });
  }
  const annotations = c.moteur === 'openai' ? c.annotations?.map(url => ({ type: 'url_citation', url })) : undefined;
  const contenu = c.moteur === 'openai' && c.refus
    ? { type: 'refusal', refusal: c.texte }
    : { type: 'output_text', text: c.texte, annotations };
  output.push({ type: 'message', content: [contenu] });
  return JSON.stringify({ status: 'completed', output });
}

function configuration(m: typeof marques[number]): NouvelleMarque {
  return { ...m, alias: [...m.alias], exclusions: 'exclusions' in m ? [...m.exclusions] : [] };
}

export function rejouer(corpus: Exemple[]): Map<string, Prediction[]> {
  const db = ouvrir(':memory:');
  utiliserBase(db);
  try {
    const [cible, ...concurrents] = marques;
    const projet = creerProjet({
      nom: cible.nom, url: 'https://' + cible.domaine, offre: 'Location', pays: 'FR', demo: true,
      description_courte: '', description_longue: '', points_forts: [],
      cible: configuration(cible), concurrents: concurrents.map(configuration),
    });
    const suivies = listerMarques(projet);
    const date = '2026-01-01T12:00:00Z';
    const lancement = executer(
      "INSERT INTO lancements (projet_id, origine, statut, battement, cree_le) VALUES (?, 'demo', 'termine', ?, ?)",
      projet, date, date).id;
    const ids = new Map<number, string>();
    for (const c of corpus) {
      const prompt = creerPrompt(projet, c.type, c.question);
      const b = brut(c);
      const id = executer(
        "INSERT INTO reponses (lancement_id, projet_id, prompt_id, type, moteur, modele, repetition, brut) VALUES (?,?,?,?,?,'test',1,?)",
        lancement, projet, prompt, c.type, c.moteur, serrer(b)).id;
      ids.set(id, c.id);
      let lu;
      try {
        lu = RELIRE[c.moteur](b, 'test');
      } catch (e) {
        if (!(e instanceof ErreurMoteur)) throw e;
        executer("UPDATE reponses SET statut='erreur', erreur=? WHERE id=?", e.message, id);
        continue;
      }
      executer("UPDATE reponses SET statut='ok', texte=?, recherche_web=? WHERE id=?", lu.texte, Number(lu.rechercheWeb), id);
      enregistrerMentions(id, lu.texte, suivies);
      enregistrerSources(id, lu.sources);
    }
    const predictions = new Map<string, Prediction[]>();
    for (const l of chargerLignes(projet)) {
      const lignes = organiques([l]);
      predictions.set(ids.get(l.id)!, suivies.map(m => {
        const cas = casDe(l, m.id);
        return {
          marque: m.nom as Nom, eligible: nonSoufflee(lignes, m.id).length > 0,
          mention: nomme(l, m.id), rang: rangDe(l, m.id),
          citation: !m.domaine || cas === null ? null : cas === 'source' || cas === 'nomme-source',
        };
      }));
    }
    return predictions;
  } finally {
    db.close();
  }
}
