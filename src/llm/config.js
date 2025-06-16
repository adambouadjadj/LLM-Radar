/**
 * Configuration des modèles LLM
 * 
 * Ce fichier centralise la configuration des différents modèles de langage
 * utilisés dans l'application.
 */

const dotenv = require('dotenv');

// Charger les variables d'environnement
dotenv.config();

/**
 * Configuration par défaut pour tous les modèles
 */
const defaultConfig = {
  // Paramètres de génération par défaut
  temperature: 0.7,
  maxTokens: 2048,
  topP: 0.9,
  frequencyPenalty: 0,
  presencePenalty: 0,
  
  // Paramètres de sécurité
  maxRetries: 3,          // Nombre maximum de tentatives en cas d'échec
  requestTimeout: 30000,   // Délai d'attente en ms pour les requêtes API
  
  // Journalisation
  logLevel: process.env.LOG_LEVEL || 'info',
  logToFile: process.env.LOG_TO_FILE !== 'false',
  logToDB: process.env.LOG_TO_DB === 'true'
};

/**
 * Configuration spécifique à chaque fournisseur
 */
const providers = {
  openai: {
    // Configuration pour les modèles OpenAI
    apiKey: process.env.OPENAI_API_KEY,
    defaultModel: process.env.OPENAI_DEFAULT_MODEL || 'gpt-4o',
    
    // Paramètres spécifiques à l'API OpenAI
    organization: process.env.OPENAI_ORGANIZATION,
    project: process.env.OPENAI_PROJECT
  },
  
  anthropic: {
    // Configuration pour les modèles Anthropic (Claude)
    apiKey: process.env.ANTHROPIC_API_KEY,
    defaultModel: process.env.ANTHROPIC_DEFAULT_MODEL || 'claude-3-opus-20240229',
    
    // Paramètres spécifiques à l'API Anthropic
    version: '2023-06-01',
    maxTokens: 4096
  },
  
  // Configuration pour d'autres fournisseurs peut être ajoutée ici
};

/**
 * Configuration des modèles disponibles
 */
const models = {
  // Modèles OpenAI
  'gpt-4o': {
    provider: 'openai',
    contextWindow: 128000,
    maxOutputTokens: 4096,
    pricePer1KInput: 0.005,    // $ par 1K tokens d'entrée
    pricePer1KOutput: 0.015    // $ par 1K tokens de sortie
  },
  'gpt-4-turbo': {
    provider: 'openai',
    contextWindow: 128000,
    maxOutputTokens: 4096,
    pricePer1KInput: 0.01,
    pricePer1KOutput: 0.03
  },
  
  // Modèles Anthropic
  'claude-3-opus-20240229': {
    provider: 'anthropic',
    contextWindow: 200000,
    maxOutputTokens: 4096,
    pricePer1KInput: 0.015,
    pricePer1KOutput: 0.075
  },
  'claude-3-sonnet-20240229': {
    provider: 'anthropic',
    contextWindow: 200000,
    maxOutputTokens: 4096,
    pricePer1KInput: 0.003,
    pricePer1KOutput: 0.015
  },
  'swe-1': {
    provider: 'anthropic',
    contextWindow: 200000,
    maxOutputTokens: 4096,
    pricePer1KInput: 0.02,    // Prix estimé pour le modèle SWE-1
    pricePer1KOutput: 0.08    // Prix estimé pour le modèle SWE-1
  }
};

/**
 * Vérifie si un modèle est disponible et configuré correctement
 * @param {string} modelId - L'identifiant du modèle à vérifier
 * @returns {Object} - La configuration du modèle ou null s'il n'est pas disponible
 */
function getModelConfig(modelId) {
  const model = models[modelId];
  if (!model) {
    return null;
  }
  
  const provider = providers[model.provider];
  if (!provider || !provider.apiKey) {
    console.warn(`Fournisseur ${model.provider} non configuré pour le modèle ${modelId}`);
    return null;
  }
  
  return {
    ...defaultConfig,
    ...model,
    id: modelId,
    provider: {
      ...provider,
      id: model.provider
    }
  };
}

/**
 * Récupère la configuration du modèle par défaut
 * @param {string} [providerId] - Optionnel, le fournisseur à utiliser
 * @returns {Object} - La configuration du modèle par défaut
 */
function getDefaultModelConfig(providerId) {
  if (providerId && providers[providerId]) {
    const defaultModelId = providers[providerId].defaultModel;
    return getModelConfig(defaultModelId) || Object.values(models)
      .filter(m => m.provider === providerId)
      .map(m => getModelConfig(m.id))
      .find(Boolean);
  }
  
  // Essayer d'abord le modèle par défaut d'OpenAI
  const openaiDefault = getModelConfig(providers.openai.defaultModel);
  if (openaiDefault) return openaiDefault;
  
  // Sinon, retourner le premier modèle disponible
  return Object.values(models)
    .map(m => getModelConfig(m.id))
    .find(Boolean);
}

module.exports = {
  defaultConfig,
  providers,
  models,
  getModelConfig,
  getDefaultModelConfig
};
