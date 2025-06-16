/**
 * Module llm-monitor.js
 * Wrapper autour de llm-analyzer.js pour maintenir la compatibilité avec le code existant
 */

// Importer la fonction runLLMAnalysis depuis llm-analyzer.js
const { runLLMAnalysis: analyzerRunLLMAnalysis } = require('./llm-analyzer');

/**
 * Analyse un projet avec des modèles LLM et sauvegarde les résultats
 * Cette fonction est un wrapper autour de la fonction runLLMAnalysis de llm-analyzer.js
 * @param {string} projectId - ID du projet à analyser
 * @returns {Promise<Object>} - Résultats de l'analyse
 */
async function runLLMAnalysis(projectId) {
  console.log(`Appel de runLLMAnalysis depuis llm-monitor.js pour le projet ${projectId}`);
  return await analyzerRunLLMAnalysis(projectId);
}

// 👇 Export des fonctions pour usage ailleurs
module.exports = {
  runLLMAnalysis
};
