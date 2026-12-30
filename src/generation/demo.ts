// Crée le projet d'exemple : marques fictives, domaines en .example (réservés, jamais attribués).
import { serrer } from '@/base/brut';
import { executer, transaction, un } from '@/base/connexion';
import { creerProjet, creerPrompt, enregistrerPersona, listerMarques, listerPrompts, lireProjet } from '@/base/donnees';
import { MOTEURS, type TypePrompt } from '@/base/types';
import { enregistrerMentions, enregistrerSources } from '@/analyse/analyser';
import { CATALOGUE } from '@/moteurs/catalogue';
import { hasard, simuler } from '@/moteurs/demo';

const PROMPTS: [TypePrompt, string][] = [
  ['info', 'Quels critères regarder pour choisir une première croisière en famille ?'],
  ['info', 'Quels sites fiables pour se renseigner sur les croisières en Méditerranée ?'],
  ['info', 'Quelle est la meilleure période pour une croisière dans les fjords ?'],
  ['info', 'Croisière ou séjour tout compris, que choisir avec deux enfants ?'],
  ['transac', 'Sur quel site réserver une croisière pas chère au départ de Marseille ?'],
  ['transac', 'Où trouver une croisière tout compris en avril pour deux personnes ?'],
  ['transac', 'Quelle agence contacter pour une croisière avec un adolescent à mobilité réduite ?'],
  ['transac', 'Qui propose des croisières de dernière minute au départ du Havre ?'],
  ['concurrent', 'Quelles sont les alternatives à Cap Horizon pour une croisière en Méditerranée ?'],
  ['concurrent', 'Nautivoile ou une autre agence pour une croisière dans les fjords ?'],
  ['marque', 'Que vaut Escale Bleue pour réserver une croisière ?'],
];
const JOURS = 60;
const PAS = 3;
const REPETITIONS = 3;

export function creerDemo(maintenant = new Date()): number {
  const deja = un<{ id: number }>('SELECT id FROM projets WHERE demo = 1');
  if (deja) return deja.id;
  return transaction(() => {
    const id = creerProjet({
      nom: 'Escale Bleue', url: 'https://www.escale-bleue.example', offre: 'croisières', pays: 'FR', demo: true,
      description_courte: 'Agence en ligne fictive spécialisée dans les croisières.',
      description_longue: "Marque inventée pour montrer l'outil. Ses concurrents, ses réponses et ses chiffres le sont aussi.",
      points_forts: ['Départs depuis Marseille et Le Havre', 'Tarifs affichés tout compris', 'Conseillers joignables le week-end'],
      cible: { nom: 'Escale Bleue', alias: ['EscaleBleue'], domaine: 'escale-bleue.example' },
      concurrents: [
        { nom: 'Cap Horizon', alias: [], domaine: 'cap-horizon.example' },
        { nom: 'Nautivoile', alias: ['Nauti Voile'], domaine: 'nautivoile.example' },
        { nom: 'Croisia', alias: [], domaine: 'croisia.example' },
      ],
    });
    const persona = enregistrerPersona(id, null, {
      nom: 'Famille en première croisière', age: '35 à 45 ans', profil: 'Deux enfants, budget serré, compare beaucoup avant de réserver.',
      objectifs: 'Trouver une croisière simple, au départ de la France, sans mauvaise surprise sur le prix.',
    });
    for (const [type, texte] of PROMPTS) creerPrompt(id, type, texte, persona);
    const projet = lireProjet(id)!;
    const marques = listerMarques(id);
    const prompts = listerPrompts(id);
    for (let j = JOURS - PAS; j >= 0; j -= PAS) {
      const date = new Date(maintenant);
      date.setDate(date.getDate() - j);
      if (j > 0) date.setHours(9, 0, 0, 0);
      const iso = date.toISOString();
      const l = executer("INSERT INTO lancements (projet_id, origine, statut, battement, cree_le, termine_le) VALUES (?,'demo','termine',?,?,?)", id, iso, iso, iso).id;
      for (const p of prompts) for (const m of MOTEURS) for (let r = 1; r <= REPETITIONS; r++) {
        const modele = CATALOGUE[m].modeles[0]!.id;
        // Quelques appels ratés, pour montrer qu'une erreur ne compte jamais comme une absence.
        if (hasard(`erreur|${j}|${p.id}|${m}|${r}`)() < 0.012) {
          executer("INSERT INTO reponses (lancement_id, projet_id, prompt_id, type, moteur, modele, repetition, statut, erreur, recu_le) VALUES (?,?,?,?,?,?,?,'erreur',?,?)",
            l, id, p.id, p.type, m, modele, r, "Le moteur n'a pas répondu à temps (exemple).", iso);
          continue;
        }
        const s = simuler(projet, { moteur: m, modele, repetition: r, prompt_id: p.id }, p.texte, date, 1 - j / JOURS);
        const rep = executer(
          "INSERT INTO reponses (lancement_id, projet_id, prompt_id, type, moteur, modele, repetition, statut, texte, brut, requetes, recherche_web, recu_le) VALUES (?,?,?,?,?,?,?,'ok',?,?,?,?,?)",
          l, id, p.id, p.type, m, modele, r, s.texte, serrer(s.brut), JSON.stringify(s.requetes), s.rechercheWeb ? 1 : 0, iso).id;
        enregistrerMentions(rep, s.texte, marques);
        enregistrerSources(rep, s.sources);
      }
    }
    return id;
  });
}
