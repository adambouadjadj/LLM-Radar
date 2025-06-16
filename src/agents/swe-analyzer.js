const Anthropic = require('@anthropic-ai/sdk');
const swe1Config = require('../llm/swe-1-config');
const { logAnalysis } = require('../utils/logger');

class SWEAnalyzer {
  constructor(apiKey) {
    if (!apiKey) {
      throw new Error('Clé API Anthropic manquante');
    }
    
    this.anthropic = new Anthropic({
      apiKey: apiKey,
      timeout: 30000 // 30 secondes de timeout
    });
    
    this.config = {
      ...swe1Config,
      model: process.env.ANTHROPIC_MODEL || swe1Config.model
    };
  }
  
  /**
   * Analyse un prompt avec le modèle SWE-1
   * @param {Object} params Paramètres d'analyse
   * @param {string} params.prompt Le prompt à analyser
   * @param {string} params.context Contexte supplémentaire pour l'analyse
   * @param {Object} params.options Options supplémentaires
   * @returns {Promise<Object>} Résultats de l'analyse
   */
  async analyze({ prompt, context = '', options = {} }) {
    try {
      const startTime = Date.now();
      
      // Construire le message complet avec le contexte
      const systemPrompt = this.buildSystemPrompt(context);
      const userMessage = this.buildUserMessage(prompt, options);
      
      // Appeler l'API Anthropic
      const response = await this.anthropic.messages.create({
        model: this.config.model,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: userMessage
          }
        ]
      });
      
      const endTime = Date.now();
      const processingTime = endTime - startTime;
      
      // Journaliser l'analyse
      await logAnalysis({
        model: this.config.model,
        prompt: prompt,
        response: response.content[0].text,
        processingTime,
        options
      });
      
      // Parser et retourner la réponse
      return this.parseResponse(response.content[0].text);
      
    } catch (error) {
      console.error('Erreur lors de l\'analyse avec SWE-1:', error);
      throw new Error(`Échec de l'analyse: ${error.message}`);
    }
  }
  
  /**
   * Construit le prompt système pour l'analyse
   * @private
   */
  buildSystemPrompt(context) {
    return `
      Vous êtes un expert en analyse de code et en génération de contenu technique.
      
      Contexte : ${context || 'Aucun contexte supplémentaire fourni.'}
      
      Votre tâche est d'analyser le code fourni et de fournir des réponses précises et utiles.
      Si vous n'êtes pas sûr d'une réponse, dites-le clairement au lieu de deviner.
    `;
  }
  
  /**
   * Construit le message utilisateur pour l'analyse
   * @private
   */
  buildUserMessage(prompt, options) {
    return `
      Voici le code ou la question à analyser :
      
      ${prompt}
      
      Instructions spécifiques :
      ${options.instructions || 'Fournissez une analyse détaillée et des suggestions d\'amélioration.'}
      
      Format de réponse attendu :
      - Analyse : [votre analyse détaillée]
      - Problèmes identifiés : [liste des problèmes]
      - Suggestions : [suggestions d'amélioration]
      - Score de qualité : [score sur 100]
    `;
  }
  
  /**
   * Parse la réponse du modèle en un format structuré
   * @private
   */
  parseResponse(responseText) {
    try {
      // Essayer de parser la réponse comme du JSON si elle est structurée
      if (responseText.trim().startsWith('{') || responseText.trim().startsWith('[')) {
        return JSON.parse(responseText);
      }
      
      // Sinon, extraire les sections clés avec une expression régulière
      const analysisMatch = /Analyse :\s*([\s\S]*?)(?=\n- Problèmes|$)/i.exec(responseText);
      const issuesMatch = /Problèmes identifiés :\s*([\s\S]*?)(?=\n- Suggestions|$)/i.exec(responseText);
      const suggestionsMatch = /Suggestions :\s*([\s\S]*?)(?=\n- Score|$)/i.exec(responseText);
      const scoreMatch = /Score de qualité :\s*(\d+)/i.exec(responseText);
      
      return {
        analysis: analysisMatch ? analysisMatch[1].trim() : responseText,
        issues: issuesMatch ? issuesMatch[1].trim().split('\n').filter(Boolean) : [],
        suggestions: suggestionsMatch ? suggestionsMatch[1].trim().split('\n').filter(Boolean) : [],
        qualityScore: scoreMatch ? parseInt(scoreMatch[1], 10) : null,
        rawResponse: responseText
      };
      
    } catch (error) {
      console.error('Erreur lors du parsing de la réponse:', error);
      return {
        analysis: responseText,
        issues: [],
        suggestions: [],
        qualityScore: null,
        rawResponse: responseText,
        error: 'Erreur lors du parsing de la réponse'
      };
    }
  }
}

module.exports = SWEAnalyzer;
