# PromptWatch FR

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)](https://nodejs.org/)
[![Dependencies Status](https://david-dm.org/yourusername/promptwatch-fr.svg)](https://david-dm.org/yourusername/promptwatch-fr)

## 📋 Description

PromptWatch FR est un outil SaaS qui analyse la présence d'un site web dans les réponses générées par les IA (ChatGPT, Claude, Perplexity, etc.) à partir de prompts auto-générés, pour mesurer la visibilité d'une marque.

## ✨ Fonctionnalités

- **Analyse de visibilité** : Évalue la présence d'un site web dans les réponses des IA
- **Génération de prompts** : Crée automatiquement des requêtes pertinentes
- **Analyse LLM** : Utilise des modèles de langage avancés pour l'analyse
- **Tableau de bord** : Interface intuitive pour suivre les résultats
- **Base de données** : Stockage sécurisé des analyses et des résultats

## 🚀 Installation

### Prérequis

- Node.js 18 ou supérieur
- Compte Supabase
- Clé API OpenAI

### Configuration

1. **Cloner le dépôt**
   ```bash
   git clone https://github.com/yourusername/promptwatch-fr.git
   cd promptwatch-fr
   ```

2. **Installer les dépendances**
   ```bash
   npm install
   ```

3. **Configurer les variables d'environnement**
   Créez un fichier `.env` à la racine du projet :
   ```env
   # Supabase
   SUPABASE_URL=votre-url-supabase
   SUPABASE_KEY=votre-cle-supabase
   
   # OpenAI
   OPENAI_API_KEY=votre-cle-openai
   
   # Configuration du serveur
   PORT=3000
   NODE_ENV=development
   ```

4. **Exécuter les migrations**
   ```bash
   npm run migrate
   ```

5. **Démarrer le serveur**
   ```bash
   # Mode développement (avec rechargement automatique)
   npm run dev
   
   # Ou en production
   npm start
   ```

6. **Accéder à l'application**
   Ouvrez votre navigateur et accédez à [http://localhost:3000](http://localhost:3000)

## 🏗️ Structure du projet

```
promptwatch-fr/
├── public/                  # Fichiers statiques (HTML, CSS, JS)
├── src/
│   ├── agents/             # Agents d'analyse
│   ├── db/                  # Configuration et gestion de la base de données
│   ├── llm/                 # Modèles et prompts LLM
│   ├── migrations/          # Migrations de base de données
│   ├── monitors/            # Logique de surveillance
│   └── server.js            # Point d'entrée du serveur
├── scripts/                 # Scripts utilitaires
│   └── db/                  # Scripts de base de données
├── .env.example             # Exemple de configuration
├── .eslintrc.json           # Configuration ESLint
├── .prettierrc              # Configuration Prettier
└── package.json             # Dépendances et scripts
```

## 🛠️ Commandes utiles

- `npm start` - Démarrer le serveur en production
- `npm run dev` - Démarrer en mode développement avec rechargement automatique
- `npm run migrate` - Exécuter les migrations de base de données
- `npm run check-db` - Vérifier la structure de la base de données
- `npm run lint` - Vérifier la qualité du code
- `npm run format` - Formater le code automatiquement

## 🤝 Contribution

Les contributions sont les bienvenues ! N'hésitez pas à ouvrir une issue ou une pull request.

## 📄 Licence

Ce projet est sous licence MIT. Voir le fichier [LICENSE](LICENSE) pour plus de détails.
- Bootstrap pour le design
