# Monitors

Ce dossier contient les fonctions liées à l'analyse IA et au scoring de visibilité.  
Inclut les modules de traitement des réponses GPT, Claude, Perplexity...

## Contenu

- `llm-analyzer.js` : Module principal pour l'analyse de visibilité des marques dans les réponses LLM
  - Fonction principale : `runLLMAnalysis(projectId)`
  - Analyse chaque prompt avec GPT-4
  - Calcule les scores de visibilité et positions
  - Sauvegarde les résultats dans la table `runs`

## Utilisation

```javascript
const { runLLMAnalysis } = require('./monitors/llm-analyzer');

// Lancer une analyse pour un projet
const results = await runLLMAnalysis(projectId);
```
