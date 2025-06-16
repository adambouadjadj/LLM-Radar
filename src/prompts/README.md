# Prompts

Ce dossier contient les scripts liés à la génération de prompts conversationnels.

## Contenu

- `prompt-generator.js` : Module de génération de prompts informationnels et transactionnels
  - Fonction principale : `generatePrompts(projectData)`
  - Utilise GPT pour générer des prompts naturels basés sur les données du site
  - Catégorise les prompts en informationnels et transactionnels

## Utilisation

```javascript
const { generatePrompts } = require('./prompts/prompt-generator');

// Générer des prompts pour un projet
const prompts = await generatePrompts({
  name: 'Mon Site',
  url: 'https://example.com',
  description: 'Description du site',
  features: ['Feature 1', 'Feature 2', 'Feature 3', 'Feature 4', 'Feature 5'],
  persona: {
    name: 'John Doe',
    age: 35,
    profile: 'Professionnel',
    goals: 'Objectifs'
  }
});
```
