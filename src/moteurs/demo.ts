// Mode démo : réponses inventées sur des marques fictives, au format brut de chaque API.
// Elles passent par les mêmes lecteurs que les vraies réponses. Aucun appel réseau.
import { listerMarques } from '@/base/donnees';
import type { Marque, Moteur, Projet } from '@/base/types';
import { trouver } from '@/analyse/mentions';
import { lireReponseGemini } from './gemini';
import { lireReponseOpenAI } from './openai';
import { lireReponsePerplexity } from './perplexity';
import type { Resultat } from './types';

// Générateur pseudo-aléatoire à graine : la démo est la même chez tout le monde.
export function hasard(graine: string): () => number {
  let h = 2166136261;
  for (const c of graine) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MEDIAS = ['guide-croisiere.example', 'forum-marins.example', 'comparatif-voyages.example', 'mag-evasion.example'];
const DOSSIERS = [['dossier-croisieres', 'Dossier croisières'], ['avis-voyageurs', 'Avis de voyageurs'], ['comparatif-prix', 'Comparatif des prix']] as const;
const ATOUTS = [
  'des départs depuis Marseille et Le Havre', 'des cabines familiales bien pensées', 'un service client joignable le week-end',
  'des tarifs affichés sans supplément caché', 'des itinéraires courts pour une première croisière', 'des excursions en petit groupe',
];
const INTROS = [
  "Tout dépend de ton budget et de la période, mais quelques noms reviennent souvent.",
  'Voici les options les plus solides en ce moment.',
  'Pour comparer sans y passer la soirée, commence par ces pistes.',
];

// Probabilité que la marque suivie soit nommée, par moteur, au début puis à la fin de l'historique.
const PRESENCE: Record<Moteur, [number, number]> = { openai: [0.3, 0.52], perplexity: [0.42, 0.6], gemini: [0.12, 0.16] };
const CONCURRENTS = [0.72, 0.5, 0.34];

type Tache = { moteur: Moteur; modele: string; repetition: number; prompt_id: number };

export function simuler(projet: Projet, t: Tache, prompt: string, date: Date, avancement = 1): Resultat {
  const alea = hasard(`${prompt}|${t.moteur}|${t.repetition}|${date.toISOString()}`);
  const marques = listerMarques(projet.id);
  const cible = marques.find((m) => m.cible)!;
  const soufflees = new Set(trouver(prompt, marques).map((x) => x.id));
  const [debut, fin] = PRESENCE[t.moteur];
  const concurrents = marques.filter((m) => !m.cible);
  // Un couple prompt et moteur sur quatre monte ou baisse nettement, pour que la démo montre aussi de vrais écarts.
  const sort = hasard(`elan|${prompt}|${t.moteur}`)();
  const elan = sort < 0.125 ? -0.9 : sort < 0.25 ? 0.9 : 0;
  const suivie = Math.min(0.95, Math.max(0.03, debut + (fin - debut) * avancement + elan * (avancement - 0.5)));
  const chance = (m: Marque) => soufflees.has(m.id) ? 0.95 : m.cible ? suivie : (CONCURRENTS[concurrents.indexOf(m)] ?? 0.25);
  const citees = marques.filter((m) => alea() < chance(m)).map((m) => ({ m, ordre: alea() - (m.cible ? 0 : 0.25) })).sort((a, b) => a.ordre - b.ordre).map((x) => x.m);

  const web = t.moteur !== 'gemini';
  // Tirage à part : ajouter des pages ne change ni les textes ni les marques nommées.
  const autre = hasard(`pages|${prompt}|${t.moteur}|${t.repetition}|${date.toISOString()}`);
  const page = (d: string) => { const [adresse, titre] = DOSSIERS[Math.floor(autre() * DOSSIERS.length)]!; return { url: `https://www.${d}/${adresse}`, titre: `${titre}, ${d}` }; };
  // Un site peut servir de source sans que la marque soit nommée. Tirage à part lui aussi.
  const lu = hasard(`site|${prompt}|${t.moteur}|${t.repetition}|${date.toISOString()}`);
  const lues = marques.filter((m) => m.domaine && !citees.includes(m) && lu() < (m.cible ? 0.3 : 0.12));
  const sources = web ? [
    ...citees.filter((m) => m.domaine && alea() < 0.55).map((m) => ({ url: `https://www.${m.domaine}/`, titre: m.nom })),
    ...MEDIAS.filter(() => alea() < 0.5).map(page),
    ...lues.map((m) => ({ url: `https://www.${m.domaine}/guide`, titre: `Guide, ${m.nom}` })),
  ] : [];
  // Une partie des médias non cités servent de pages consultées.
  const consultees = web ? MEDIAS.filter((d) => !sources.some((s) => s.url.includes(`www.${d}/`)) && autre() < 0.6).map(page) : [];
  const choix = <T,>(l: T[]) => l[Math.floor(alea() * l.length)]!;
  const marqueur = (i: number) => {
    const s = sources[i];
    if (!s) return '';
    return t.moteur === 'perplexity' ? ` [${i + 1}]` : ` ([${new URL(s.url).hostname.replace('www.', '')}](${s.url}))`;
  };
  const points = citees.length
    ? citees.map((m, i) => `- **${m.nom}** : ${choix(ATOUTS)}.${marqueur(i)}`)
    : ['- Compare le prix total, taxes de port comprises.', '- Regarde la taille du navire et la durée des escales.'];
  const reste = sources.slice(points.length).map((_, i) => marqueur(points.length + i)).join('');
  const texte = `${choix(INTROS)}\n\n${points.join('\n')}\n\nAvant de réserver, vérifie les conditions d'annulation.${reste}`;
  const requetes = web ? [prompt.replace(/[?]/g, '').trim().toLowerCase(), 'croisière avis comparatif'] : [];

  let r: Resultat;
  if (t.moteur === 'openai') {
    r = lireReponseOpenAI(JSON.stringify({
      status: 'completed',
      output: [
        { type: 'web_search_call', status: 'completed', action: { type: 'search', queries: requetes, sources: [...sources, ...consultees].map((s) => ({ type: 'url', url: s.url })) } },
        { type: 'message', content: [{ type: 'output_text', text: texte, annotations: sources.map((s) => ({ type: 'url_citation', url: s.url, title: s.titre })) }] },
      ],
    }), t.modele);
  } else if (t.moteur === 'perplexity') {
    r = lireReponsePerplexity(JSON.stringify({
      status: 'completed',
      output: [
        { type: 'search_results', queries: requetes, results: [...sources, ...consultees].map((s, i) => ({ id: i + 1, url: s.url, title: s.titre })) },
        { type: 'message', content: [{ type: 'output_text', text: texte }] },
      ],
    }));
  } else {
    r = lireReponseGemini(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: texte }] } }] }), t.modele);
  }
  return { ...r, cout: null };
}
