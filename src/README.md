# PromptWatch FR - Structure du projet

Ce dossier contient l'ensemble du code source de l'application PromptWatch FR, organisé selon une structure modulaire.

## Structure des dossiers

- `llm/` : Tous les prompts système au format `.llm`
- `prompts/` : Scripts liés à la génération de prompts
- `monitors/` : Scripts liés à l'analyse IA et au scoring de visibilité
- `db/` : Connexion et gestion de la base de données Supabase
- `scraper/` : Scripts de scraping web avec Puppeteer
- `agents/` : Agents LLM réutilisables et logique intermodulaire
- `server.js` : Point d'entrée principal de l'application

## Démarrage du serveur

Pour lancer le serveur, exécutez la commande suivante depuis la racine du projet :

```bash
node src/server.js
```

## Bonnes pratiques

Toutes les règles d'organisation, de structure et de bonnes pratiques sont définies dans le fichier `llm/project-guidelines.llm`. Consultez ce fichier avant d'ajouter ou de modifier des modules.

## Fonctionnalités principales

1. **Analyse de sites web** : Extraction des métadonnées et du contenu
2. **Génération de prompts** : Création de prompts informationnels et transactionnels
3. **Analyse LLM** : Évaluation de la visibilité des marques dans les réponses des modèles LLM
4. **Stockage des données** : Sauvegarde des projets, prompts et résultats d'analyse dans Supabase
