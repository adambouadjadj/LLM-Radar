// Données inventées. Les attendus se lisent sans lancer le détecteur.
export const marques = [
  { nom: 'Vélune', domaine: 'velune.example', alias: ['Vélo Lune'] },
  { nom: 'Piste Opale', domaine: 'piste-opale.example', alias: ['PisteOpale'] },
  { nom: 'Sillage', domaine: 'sillage.example', alias: [], exclusions: ['dans le sillage'] },
  { nom: 'Atelier Sillage', domaine: '', alias: [] },
] as const;

export type Nom = typeof marques[number]['nom'];
export type Attendu = {
  souffle?: Nom[]; // Marques nommées dans la question
  ordre: Nom[]; // Premières apparitions éligibles, hors marques soufflées
  sites: Nom[] | null; // Domaines cités éligibles, null sans recherche
};
export type Exemple = {
  id: string;
  question: string;
  type: 'info' | 'concurrent' | 'transac' | 'marque';
  texte: string;
  attendu: Attendu | 'erreur';
} & (
  | { moteur: 'gemini'; tronque?: boolean }
  | { moteur: 'openai'; pages?: string[]; annotations?: string[]; refus?: boolean }
  | { moteur: 'perplexity'; pages?: string[] }
);

// pages : résultats de recherche, numérotés à partir de 1. Sans ce champ, aucune recherche.
export const corpus: Exemple[] = [
  {
    id: 'accents', moteur: 'gemini', type: 'info', question: 'Qui loue des vélos pliants ?',
    texte: 'Chez VELUNE, demandez un modèle à petites roues. Vélune propose aussi des sacoches.',
    attendu: { ordre: ['Vélune'], sites: null },
  },
  {
    id: 'alias', moteur: 'gemini', type: 'transac', question: 'Où réserver deux vélos ?',
    texte: 'Commence par **Vélo Lune**, puis compare avec PisteOpale.',
    attendu: { ordre: ['Vélune', 'Piste Opale'], sites: null },
  },
  {
    id: 'separateurs', moteur: 'gemini', type: 'info', question: 'Quels réseaux ont une assistance ?',
    texte: 'Piste‑Opale dépanne sur place, Vélo\u00a0Lune vous fait rentrer en train.',
    attendu: { ordre: ['Piste Opale', 'Vélune'], sites: null },
  },
  {
    id: 'pluriel', moteur: 'gemini', type: 'transac', question: 'Où louer près du port ?',
    texte: 'Le loueur Piste Opales ouvre dès huit heures.',
    attendu: { ordre: ['Piste Opale'], sites: null },
  },
  {
    id: 'negation', moteur: 'gemini', type: 'info', question: 'Quelle agence éviter en hiver ?',
    texte: 'Je déconseille Vélune pour ce trajet. Sillage accepte les annulations tardives.',
    attendu: { ordre: ['Vélune', 'Sillage'], sites: null },
  },
  {
    id: 'mots-entiers', moteur: 'gemini', type: 'info', question: 'Quels itinéraires faciles ?',
    texte: 'Le circuit Vélunette traverse les prés de Prévelune et longe la piste opalescente.',
    attendu: { ordre: [], sites: null },
  },
  {
    id: 'exclusion', moteur: 'gemini', type: 'info', question: 'Comment éviter le vent ?',
    texte: 'Roulez dans le sillage du groupe, sans coller à la roue de devant.',
    attendu: { ordre: [], sites: null },
  },
  {
    id: 'exclusion-locale', moteur: 'gemini', type: 'info', question: 'Quel réparateur choisir ?',
    texte: 'Dans le sillage du succès de Vélune, Sillage a ouvert deux ateliers.',
    attendu: { ordre: ['Vélune', 'Sillage'], sites: null },
  },
  {
    id: 'homonyme', moteur: 'gemini', type: 'info', question: 'Que voir le long du canal ?',
    texte: 'Depuis la piste, regardez le sillage des péniches au coucher du soleil.',
    attendu: { ordre: [], sites: null },
  },
  {
    id: 'chevauchement', moteur: 'gemini', type: 'transac', question: 'Où faire régler mes freins ?',
    texte: 'Atelier Sillage est à deux pas de la gare. Atelier Sillage ferme à midi.',
    attendu: { ordre: ['Atelier Sillage'], sites: null },
  },
  {
    id: 'quatre-places', moteur: 'gemini', type: 'info', question: 'Qui répare les vélos électriques ?',
    texte: '1. Atelier Sillage\n2. Piste Opale\n3. Vélune (sur rendez-vous)\n4. Sillage\n\nVélune prête un vélo.',
    attendu: { ordre: ['Atelier Sillage', 'Piste Opale', 'Vélune', 'Sillage'], sites: null },
  },
  {
    id: 'mise-en-valeur', moteur: 'gemini', type: 'info', question: 'Quels pass pour la semaine ?',
    texte: 'Piste **Opale** propose un pass de sept jours. Vélune facture à la journée.',
    attendu: { ordre: ['Piste Opale', 'Vélune'], sites: null },
  },
  {
    id: 'adresse-brute', moteur: 'gemini', type: 'info', question: 'Une adresse utile ?',
    texte: 'Le formulaire est ici : https://velune.example/aide/sillage?offre=piste-opale',
    attendu: { ordre: [], sites: null },
  },
  {
    id: 'sans-web', moteur: 'openai', type: 'info', question: 'Quelles sont les conditions ?',
    texte: 'Vélune demande une caution. Je ne peux pas vérifier les tarifs actuels.',
    attendu: { ordre: ['Vélune'], sites: null },
  },
  {
    id: 'domaine-voisin', moteur: 'openai', type: 'info', question: 'Où suivre les fermetures ?',
    texte: 'Le bulletin [local](https://infos-velune.example/sillage) est actualisé le matin.',
    pages: ['https://infos-velune.example/sillage', 'https://velune.example.autre.example/'],
    annotations: ['https://infos-velune.example/sillage', 'https://velune.example.autre.example/'],
    attendu: { ordre: [], sites: [] },
  },
  {
    id: 'nom-et-source', moteur: 'openai', type: 'transac', question: 'Qui propose un aller simple ?',
    texte: 'Vélune permet de changer de gare. Consultez le barème avant de partir.',
    pages: ['https://aide.velune.example/retour', 'https://sillage.example/'],
    annotations: ['https://aide.velune.example/retour'],
    attendu: { ordre: ['Vélune'], sites: ['Vélune'] },
  },
  {
    id: 'consultee', moteur: 'openai', type: 'info', question: 'Quels accessoires sont fournis ?',
    texte: 'Un antivol est fourni. Le casque reste en option chez Sillage.',
    pages: ['https://sillage.example/', 'https://velune.example/', 'https://guide.example/'],
    annotations: ['https://guide.example/'],
    attendu: { ordre: ['Sillage'], sites: [] },
  },
  {
    id: 'parenthese', moteur: 'openai', type: 'info', question: 'Quel âge pour la remorque ?',
    texte: 'Vérifiez les limites de poids ([Vélune](https://velune.example/enfant)).',
    pages: ['https://velune.example/enfant'], annotations: ['https://velune.example/enfant'],
    attendu: { ordre: [], sites: ['Vélune'] },
  },
  {
    id: 'bibliographie', moteur: 'openai', type: 'info', question: 'Comment choisir la taille ?',
    texte: 'Mesurez votre entrejambe.\n\n## Sources\n- [velune.example](https://velune.example/)\n- [sillage.example](https://sillage.example/)',
    pages: ['https://velune.example/', 'https://sillage.example/'],
    annotations: ['https://velune.example/', 'https://sillage.example/'],
    attendu: { ordre: [], sites: ['Vélune', 'Sillage'] },
  },
  {
    id: 'fin-de-phrase', moteur: 'openai', type: 'info', question: 'Le tarif change-t-il en août ?',
    texte: 'Les prix varient selon la saison [velune.example](https://velune.example/tarifs).',
    pages: ['https://velune.example/tarifs'], annotations: ['https://velune.example/tarifs'],
    attendu: { ordre: [], sites: ['Vélune'] },
  },
  {
    id: 'dedoublonnage', moteur: 'openai', type: 'info', question: 'Comment annuler ?',
    texte: 'Vous avez deux jours pour annuler sans frais.',
    pages: ['https://www.SILLAGE.example/faq', 'https://sillage.example/conditions'],
    annotations: ['https://www.SILLAGE.example/faq?utm_source=guide', 'https://sillage.example/conditions'],
    attendu: { ordre: [], sites: ['Sillage'] },
  },
  {
    id: 'alternative', moteur: 'openai', type: 'concurrent', question: 'Quelle alternative à Sillage ?',
    texte: 'Sillage reste cher. Vélune et Piste Opale sont moins chères.',
    pages: ['https://sillage.example/', 'https://piste-opale.example/'], annotations: ['https://sillage.example/', 'https://piste-opale.example/'],
    attendu: { souffle: ['Sillage'], ordre: ['Vélune', 'Piste Opale'], sites: ['Piste Opale'] },
  },
  {
    id: 'deux-soufflees', moteur: 'gemini', type: 'concurrent', question: 'À part PisteOpale et Vélo Lune, quel choix ?',
    texte: 'Après Vélune, essayez Atelier Sillage, puis Sillage. Piste Opale est complet.',
    attendu: { souffle: ['Piste Opale', 'Vélune'], ordre: ['Atelier Sillage', 'Sillage'], sites: null },
  },
  {
    id: 'type-marque', moteur: 'openai', type: 'marque', question: 'Vélune est-elle fiable ?',
    texte: 'Vélune et Sillage ont des garanties similaires.',
    pages: ['https://sillage.example/'], annotations: ['https://sillage.example/'],
    attendu: { souffle: ['Vélune'], ordre: [], sites: [] },
  },
  {
    id: 'tableau', moteur: 'perplexity', type: 'transac', question: 'Où louer pour la journée ?',
    texte: '| Agence | Prix |\n| --- | --- |\n| [velune.example](https://velune.example/) | 15 € |\n| Sillage | 18 € [2] |',
    pages: ['https://velune.example/', 'https://guide.example/prix'],
    attendu: { ordre: ['Vélune', 'Sillage'], sites: ['Vélune'] },
  },
  {
    id: 'source-seule', moteur: 'perplexity', type: 'info', question: 'Quelle distance par jour ?',
    texte: 'Comptez de 25 à 40 km sur le plat [2].',
    pages: ['https://velune.example/', 'https://blog.piste-opale.example/conseils'],
    attendu: { ordre: [], sites: ['Piste Opale'] },
  },
  {
    id: 'groupe', moteur: 'perplexity', type: 'info', question: 'Où apprendre à rouler ?',
    texte: 'Atelier Sillage organise des sorties encadrées [1, 3].',
    pages: ['https://sillage.example/', 'https://velune.example/', 'https://piste-opale.example/ecole'],
    attendu: { ordre: ['Atelier Sillage'], sites: ['Sillage', 'Piste Opale'] },
  },
  {
    id: 'plage', moteur: 'perplexity', type: 'info', question: 'Les trains prennent-ils les vélos ?',
    texte: 'Les règles changent selon la ligne [1-3].',
    pages: ['https://velune.example/', 'https://sillage.example/', 'https://train.example/'],
    attendu: { ordre: [], sites: ['Vélune', 'Sillage'] },
  },
  {
    id: 'marqueur-web', moteur: 'perplexity', type: 'concurrent', question: 'Qui concurrence Piste Opale ?',
    texte: 'Sillage est moins cher [web:1]. Vélune a plus de choix [web:2].',
    pages: ['https://sillage.example/', 'https://velune.example/'],
    attendu: { souffle: ['Piste Opale'], ordre: ['Sillage', 'Vélune'], sites: ['Sillage', 'Vélune'] },
  },
  {
    id: 'lien-non-retrouve', moteur: 'perplexity', type: 'info', question: 'Un guide des voies vertes ?',
    texte: 'Voyez [cette carte](https://velune.example/carte).',
    pages: ['https://carte.example/'], attendu: { ordre: [], sites: [] },
  },
  {
    id: 'image', moteur: 'perplexity', type: 'info', question: 'À quoi ressemble une remorque ?',
    texte: '![Remorque](https://sillage.example/photo.png)\nLe modèle à deux roues est plus stable.',
    pages: ['https://sillage.example/photo.png'], attendu: { ordre: [], sites: [] },
  },
  {
    id: 'indication-clavier', moteur: 'perplexity', type: 'info', question: 'Comment joindre le standard téléphonique ?',
    texte: 'Sur le clavier du téléphone, tapez [1] pour le français ou [2] pour une autre langue.',
    pages: ['https://sillage.example/accueil', 'https://guide.example/'],
    attendu: { ordre: [], sites: [] },
  },
  {
    id: 'references-separees', moteur: 'perplexity', type: 'info', question: 'Le casque est-il prêté ?',
    texte: 'Le prêt est possible sur réservation [1 ; 2].',
    pages: ['https://piste-opale.example/casque', 'https://guide.example/'],
    attendu: { ordre: [], sites: ['Piste Opale'] },
  },
  {
    id: 'question-homonyme', moteur: 'perplexity', type: 'info', question: 'Rouler dans le sillage du groupe est-il risqué ?',
    texte: 'Sillage recommande un écart de sécurité [1].',
    pages: ['https://sillage.example/'], attendu: { ordre: ['Sillage'], sites: ['Sillage'] },
  },
  {
    id: 'refus', moteur: 'openai', type: 'info', question: 'Qui louerait sans caution ?',
    texte: 'Je ne peux pas répondre au sujet de Vélune.', refus: true, attendu: 'erreur',
  },
  {
    id: 'incomplete', moteur: 'gemini', type: 'transac', question: 'Où louer un tandem ?',
    texte: 'Je choisirais Sillage pour', tronque: true, attendu: 'erreur',
  },
];
