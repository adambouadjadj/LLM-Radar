# Intégration du modèle SWE-1

Ce document explique comment intégrer et utiliser le modèle SWE-1 d'Anthropic dans le projet PromptWatch FR.

## Prérequis

1. Avoir un compte développeur Anthropic et une clé API valide
2. Ajouter la clé API dans le fichier `.env` :
   ```
   ANTHROPIC_API_KEY=votre-cle-api-anthropic
   ```

## Installation des dépendances

Le SDK Anthropic est nécessaire pour interagir avec le modèle SWE-1 :

```bash
npm install @anthropic-ai/sdk
```

## Utilisation de base

### Initialisation

```javascript
const SWEAnalyzer = require('./src/agents/swe-analyzer');

// Initialiser l'analyseur avec votre clé API
const analyzer = new SWEAnalyzer(process.env.ANTHROPIC_API_KEY);
```

### Analyse de code

```javascript
// Code à analyser
const code = `
function example() {
  return "Hello, World!";
}
`;

// Options d'analyse
const options = {
  prompt: code,
  context: 'Ceci est une fonction JavaScript simple',
  options: {
    instructions: 'Analyser la qualité du code et suggérer des améliorations',
    language: 'javascript'
  }
};

// Exécuter l'analyse
const result = await analyzer.analyze(options);
console.log('Résultat de l\'analyse:', result);
```

## Configuration avancée

Vous pouvez personnaliser le comportement de l'analyseur en modifiant le fichier `src/llm/swe-1-config.js` :

```javascript
{
  model: 'swe-1',
  temperature: 0.7,         // Contrôle le caractère aléatoire (0-1)
  maxTokens: 2048,         // Nombre maximum de tokens à générer
  topP: 0.9,               // Échantillonnage du noyau (0-1)
  
  codeAnalysis: {
    maxContextLength: 8000,
    preferredLanguages: ['javascript', 'typescript', 'python'],
    codeQuality: {
      maxIssues: 50,
      minSeverity: 'info',
      includeSuggestions: true
    }
  },
  
  // ... autres paramètres
}
```

## Exemple complet

Voir le fichier `examples/test-swe-analyzer.js` pour un exemple complet d'utilisation.

## Bonnes pratiques

1. **Gestion des erreurs** : Toujours envelopper les appels à l'API dans un bloc try/catch
2. **Journalisation** : Utilisez le module de journalisation intégré pour suivre les analyses
3. **Limites de taux** : Respectez les limites de taux de l'API Anthropic
4. **Cache** : Mettez en cache les résultats lorsque c'est possible pour réduire les coûts

## Dépannage

### Erreurs courantes

- **Clé API manquante** : Vérifiez que `ANTHROPIC_API_KEY` est définie dans `.env`
- **Dépassement du quota** : Vérifiez votre utilisation de l'API dans le tableau de bord Anthropic
- **Délai d'attente** : Augmentez le timeout si nécessaire dans la configuration

### Journalisation

Les erreurs et les analyses sont enregistrées dans le dossier `logs/`. Activez le mode débogage pour plus d'informations :

```bash
DEBUG=swe-analyzer* node votre-script.js
```

## Références

- [Documentation de l'API Anthropic](https://docs.anthropic.com/)
- [SDK Anthropic pour Node.js](https://github.com/anthropics/anthropic-sdk-typescript)
