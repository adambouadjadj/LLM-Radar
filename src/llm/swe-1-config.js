/**
 * Configuration pour le modèle SWE-1 (Anthropic)
 * 
 * Ce fichier contient la configuration spécifique pour l'utilisation du modèle SWE-1
 * pour l'analyse de code et la génération de contenu.
 */

const swe1Config = {
  // Paramètres par défaut pour le modèle SWE-1
  model: 'swe-1',
  
  // Paramètres de génération
  temperature: 0.7,
  maxTokens: 2048,
  topP: 0.9,
  
  // Paramètres spécifiques à l'analyse de code
  codeAnalysis: {
    maxContextLength: 8000,  // Nombre maximum de tokens de contexte
    preferredLanguages: [
      'javascript', 'typescript', 'python', 'java', 'c++', 'go', 'rust', 'ruby', 'php'
    ],
    
    // Paramètres pour l'analyse de qualité de code
    codeQuality: {
      maxIssues: 50,           // Nombre maximum de problèmes à rapporter
      minSeverity: 'info',     // Niveau de sévérité minimum (info, warning, error)
      includeSuggestions: true // Inclure des suggestions de correction
    }
  },
  
  // Paramètres pour les réponses structurées
  responseFormat: {
    structured: true,         // Renvoyer des réponses structurées (JSON)
    includeMetadata: true,    // Inclure des métadonnées dans la réponse
    prettyPrint: false        // Formater la sortie pour la lisibilité
  },
  
  // Paramètres de sécurité
  safetySettings: {
    filterHarmfulContent: true,
    blockSensitiveData: true,
    maxResponseTime: 30       // Temps maximum en secondes pour une réponse
  },
  
  // Paramètres de débogage
  debug: {
    logRequests: process.env.NODE_ENV !== 'production',
    logResponses: process.env.NODE_ENV !== 'production',
    logTimings: true
  }
};

module.exports = swe1Config;
