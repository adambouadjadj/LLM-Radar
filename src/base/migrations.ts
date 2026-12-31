// Une entrée par version de schéma. On n'édite jamais une entrée publiée, on en ajoute une.
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE projets (
    id INTEGER PRIMARY KEY,
    nom TEXT NOT NULL,
    url TEXT NOT NULL,
    offre TEXT NOT NULL DEFAULT '',
    description_courte TEXT NOT NULL DEFAULT '',
    description_longue TEXT NOT NULL DEFAULT '',
    points_forts TEXT NOT NULL DEFAULT '[]',
    pays TEXT NOT NULL DEFAULT 'FR',
    demo INTEGER NOT NULL DEFAULT 0,
    cree_le TEXT NOT NULL
  );
  -- La marque suivie (cible = 1) et ses concurrents partagent la même table et la même détection.
  CREATE TABLE marques (
    id INTEGER PRIMARY KEY,
    projet_id INTEGER NOT NULL REFERENCES projets(id) ON DELETE CASCADE,
    nom TEXT NOT NULL,
    alias TEXT NOT NULL DEFAULT '[]',
    domaine TEXT NOT NULL DEFAULT '',
    sensible_casse INTEGER NOT NULL DEFAULT 0,
    cible INTEGER NOT NULL DEFAULT 0
  );
  CREATE UNIQUE INDEX marque_cible ON marques(projet_id) WHERE cible = 1;
  CREATE TABLE personas (
    id INTEGER PRIMARY KEY,
    projet_id INTEGER NOT NULL REFERENCES projets(id) ON DELETE CASCADE,
    nom TEXT NOT NULL,
    age TEXT NOT NULL DEFAULT '',
    profil TEXT NOT NULL DEFAULT '',
    objectifs TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE prompts (
    id INTEGER PRIMARY KEY,
    projet_id INTEGER NOT NULL REFERENCES projets(id) ON DELETE CASCADE,
    persona_id INTEGER REFERENCES personas(id) ON DELETE SET NULL,
    type TEXT NOT NULL CHECK (type IN ('info','transac','marque','concurrent')),
    texte TEXT NOT NULL,
    statut TEXT NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif','pause','archive')),
    cree_le TEXT NOT NULL
  );
  CREATE TABLE moniteurs (
    id INTEGER PRIMARY KEY,
    projet_id INTEGER NOT NULL REFERENCES projets(id) ON DELETE CASCADE,
    nom TEXT NOT NULL,
    moteurs TEXT NOT NULL,
    repetitions INTEGER NOT NULL CHECK (repetitions BETWEEN 1 AND 20),
    frequence TEXT NOT NULL CHECK (frequence IN ('quotidien','hebdomadaire')),
    jour INTEGER NOT NULL DEFAULT 1,
    heure TEXT NOT NULL DEFAULT '09:00',
    actif INTEGER NOT NULL DEFAULT 1,
    prochain_le TEXT NOT NULL
  );
  CREATE TABLE lancements (
    id INTEGER PRIMARY KEY,
    projet_id INTEGER NOT NULL REFERENCES projets(id) ON DELETE CASCADE,
    moniteur_id INTEGER REFERENCES moniteurs(id) ON DELETE SET NULL,
    origine TEXT NOT NULL CHECK (origine IN ('manuel','planifie','demo')),
    statut TEXT NOT NULL CHECK (statut IN ('en_cours','termine','interrompu','annule')),
    battement TEXT NOT NULL, -- rafraîchi pendant l'exécution, périmé si l'application s'est arrêtée
    cree_le TEXT NOT NULL,
    termine_le TEXT
  );
  CREATE TABLE reponses (
    id INTEGER PRIMARY KEY,
    lancement_id INTEGER NOT NULL REFERENCES lancements(id) ON DELETE CASCADE,
    projet_id INTEGER NOT NULL REFERENCES projets(id) ON DELETE CASCADE,
    prompt_id INTEGER NOT NULL REFERENCES prompts(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    moteur TEXT NOT NULL,
    modele TEXT NOT NULL,
    repetition INTEGER NOT NULL,
    statut TEXT NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente','en_cours','ok','erreur','annule')),
    texte TEXT,
    brut TEXT,
    requetes TEXT NOT NULL DEFAULT '[]',
    recherche_web INTEGER NOT NULL DEFAULT 0,
    erreur TEXT,
    cout REAL,
    duree_ms INTEGER,
    recu_le TEXT
  );
  CREATE INDEX reponses_projet ON reponses(projet_id, statut, recu_le);
  CREATE INDEX reponses_lancement ON reponses(lancement_id, statut);
  CREATE TABLE mentions (
    reponse_id INTEGER NOT NULL REFERENCES reponses(id) ON DELETE CASCADE,
    marque_id INTEGER NOT NULL REFERENCES marques(id) ON DELETE CASCADE,
    occurrences INTEGER NOT NULL,
    rang INTEGER NOT NULL,
    position REAL NOT NULL,
    PRIMARY KEY (reponse_id, marque_id)
  );
  CREATE TABLE sources (
    id INTEGER PRIMARY KEY,
    reponse_id INTEGER NOT NULL REFERENCES reponses(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    domaine TEXT NOT NULL,
    titre TEXT NOT NULL DEFAULT '',
    citee INTEGER NOT NULL,
    numero INTEGER -- marqueur [n] dans le texte de Perplexity
  );
  CREATE INDEX sources_reponse ON sources(reponse_id);
  CREATE TABLE reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
  `,
  `
  -- vue : la fin de la mesure a été vue. cout_echecs : ce qu'ont coûté les appels en échec relancés depuis.
  ALTER TABLE lancements ADD COLUMN vue INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE lancements ADD COLUMN cout_echecs REAL NOT NULL DEFAULT 0;
  `,
  `
  -- Expressions où le nom de la marque désigne autre chose, en JSON.
  ALTER TABLE marques ADD COLUMN exclusions TEXT NOT NULL DEFAULT '[]';
  `,
  `
  -- Suivi quotidien pendant des mois : trouver un moteur ou un modèle sans relire tout l'historique.
  CREATE INDEX reponses_moteur ON reponses(projet_id, moteur, statut);
  CREATE INDEX reponses_modele ON reponses(moteur, modele);
  -- Ce que les écrans lisent des sources tient dans l'index : la table entière n'est plus parcourue.
  DROP INDEX sources_reponse;
  CREATE INDEX sources_reponse ON sources(reponse_id, domaine, citee);
  `,
  `
  -- prevu_le : l'heure programmée d'une mesure, pour dire si elle est partie en retard.
  -- manque_le : l'heure du dernier passage qui n'a pas pu partir, vide si le dernier est parti.
  ALTER TABLE lancements ADD COLUMN prevu_le TEXT;
  -- manque_apres : la dernière mesure du projet à ce moment-là. Toute mesure suivante règle l'alerte.
  ALTER TABLE moniteurs ADD COLUMN manque_le TEXT;
  ALTER TABLE moniteurs ADD COLUMN manque_apres INTEGER NOT NULL DEFAULT 0;
  `,
  `
  -- surveille : les mesures d'avant l'alerte valent 0, un vieil échec ne se rappelle pas à l'ouverture.
  ALTER TABLE lancements ADD COLUMN surveille INTEGER NOT NULL DEFAULT 0;
  `,
  `
  -- Après une reprise, le prix du nouvel appel ne dit rien du premier.
  ALTER TABLE lancements ADD COLUMN cout_incertain INTEGER NOT NULL DEFAULT 0;
  UPDATE lancements SET statut='termine', termine_le=battement WHERE statut='interrompu'
    AND NOT EXISTS (SELECT 1 FROM reponses WHERE lancement_id=lancements.id AND statut IN ('attente','en_cours'));
  UPDATE lancements SET cout_incertain=1 WHERE statut='interrompu';
  `,
];
