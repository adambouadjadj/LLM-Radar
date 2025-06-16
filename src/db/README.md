# Database

Ce dossier contient les modules de connexion et gestion de la base de données Supabase.

## Contenu

- `supabase-config.js` : Configuration de la connexion à Supabase
- `db-manager.js` : Fonctions CRUD pour interagir avec les tables Supabase
  - Gestion des projets
  - Gestion des prompts
  - Récupération des données pour l'analyse

## Tables principales

- `projects` : Informations sur les sites web analysés
- `prompts` : Prompts générés pour chaque projet
- `runs` : Résultats des analyses LLM sur la visibilité des marques

## Utilisation

```javascript
const { saveProject, savePrompts, getProjectById } = require('./db/db-manager');
const { supabase } = require('./db/supabase-config');

// Exemple d'utilisation
const projectId = await saveProject({ name: 'Mon Site', url: 'https://example.com' });
```
