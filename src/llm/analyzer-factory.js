const { getModelConfig } = require('./config');
const SWEAnalyzer = require('../agents/swe-analyzer');
const { logAnalysis } = require('../utils/logger');

/**
 * Fabrique pour créer des analyseurs LLM
 */
class AnalyzerFactory {
  /**
   * Crée un nouvel analyseur pour le modèle spécifié
   * @param {string} modelId - L'identifiant du modèle à utiliser
   * @param {Object} options - Options supplémentaires pour l'analyseur
   * @returns {Object} Une instance de l'analyseur demandé
   * @throws {Error} Si le modèle n'est pas pris en charge ou mal configuré
   */
  static createAnalyzer(modelId, options = {}) {
    const modelConfig = getModelConfig(modelId);
    
    if (!modelConfig) {
      throw new Error(`Modèle non pris en charge ou mal configuré: ${modelId}`);
    }
    
    // Créer l'analyseur approprié en fonction du fournisseur
    switch (modelConfig.provider.id) {
      case 'anthropic':
        return this._createAnthropicAnalyzer(modelConfig, options);
      case 'openai':
        return this._createOpenAIAnalyzer(modelConfig, options);
      default:
        throw new Error(`Fournisseur non pris en charge: ${modelConfig.provider.id}`);
    }
  }
  
  /**
   * Crée un analyseur pour les modèles Anthropic (Claude, SWE-1, etc.)
   * @private
   */
  static _createAnthropicAnalyzer(modelConfig, options) {
    const { apiKey, defaultModel } = modelConfig.provider;
    
    // Pour le modèle SWE-1, utiliser le SWEAnalyzer personnalisé
    if (modelConfig.id === 'swe-1') {
      return new SWEAnalyzer(apiKey, {
        ...modelConfig,
        ...options
      });
    }
    
    // Pour les autres modèles Anthropic, utiliser une implémentation générique
    return {
      async analyze({ prompt, context = '', options: analyzeOptions = {} }) {
        const Anthropic = require('@anthropic-ai/sdk');
        const client = new Anthropic({
          apiKey,
          timeout: modelConfig.requestTimeout
        });
        
        try {
          const startTime = Date.now();
          
          const response = await client.messages.create({
            model: modelConfig.id,
            max_tokens: modelConfig.maxTokens,
            temperature: modelConfig.temperature,
            system: context,
            messages: [
              {
                role: 'user',
                content: prompt
              }
            ],
            ...options
          });
          
          const processingTime = Date.now() - startTime;
          const responseText = response.content[0]?.text || '';
          
          // Journaliser l'analyse
          if (modelConfig.logToFile || modelConfig.logToDB) {
            await logAnalysis({
              model: modelConfig.id,
              prompt,
              response: responseText,
              processingTime,
              options: analyzeOptions
            });
          }
          
          return {
            text: responseText,
            raw: response,
            model: modelConfig.id,
            processingTime,
            usage: response.usage || {}
          };
          
        } catch (error) {
          console.error(`Erreur lors de l'analyse avec ${modelConfig.id}:`, error);
          throw error;
        }
      }
    };
  }
  
  /**
   * Crée un analyseur pour les modèles OpenAI (GPT-4, etc.)
   * @private
   */
  static _createOpenAIAnalyzer(modelConfig, options) {
    const { apiKey } = modelConfig.provider;
    const OpenAI = require('openai');
    
    const client = new OpenAI({
      apiKey,
      organization: modelConfig.provider.organization,
      project: modelConfig.provider.project
    });
    
    return {
      async analyze({ prompt, context = '', options: analyzeOptions = {} }) {
        try {
          const startTime = Date.now();
          
          const messages = [];
          
          // Ajouter le contexte comme message système s'il est fourni
          if (context) {
            messages.push({
              role: 'system',
              content: context
            });
          }
          
          // Ajouter le prompt de l'utilisateur
          messages.push({
            role: 'user',
            content: prompt
          });
          
          const response = await client.chat.completions.create({
            model: modelConfig.id,
            messages,
            max_tokens: modelConfig.maxTokens,
            temperature: modelConfig.temperature,
            top_p: modelConfig.topP,
            frequency_penalty: modelConfig.frequencyPenalty,
            presence_penalty: modelConfig.presencePenalty,
            ...options
          });
          
          const processingTime = Date.now() - startTime;
          const responseText = response.choices[0]?.message?.content || '';
          
          // Journaliser l'analyse
          if (modelConfig.logToFile || modelConfig.logToDB) {
            await logAnalysis({
              model: modelConfig.id,
              prompt,
              response: responseText,
              processingTime,
              options: analyzeOptions
            });
          }
          
          return {
            text: responseText,
            raw: response,
            model: modelConfig.id,
            processingTime,
            usage: response.usage || {}
          };
          
        } catch (error) {
          console.error(`Erreur lors de l'analyse avec ${modelConfig.id}:`, error);
          throw error;
        }
      }
    };
  }
  
  /**
   * Récupère la configuration du modèle par défaut
   * @param {string} [providerId] - Optionnel, le fournisseur à utiliser
   * @returns {Object} La configuration du modèle par défaut
   */
  static getDefaultModelConfig(providerId) {
    const { getDefaultModelConfig } = require('./config');
    return getDefaultModelConfig(providerId);
  }
  
  /**
   * Récupère la liste des modèles disponibles
   * @returns {Array} Liste des configurations de modèles disponibles
   */
  static getAvailableModels() {
    const { models, getModelConfig } = require('./config');
    return Object.entries(models)
      .map(([id, _]) => getModelConfig(id))
      .filter(Boolean);
  }
}

module.exports = AnalyzerFactory;
