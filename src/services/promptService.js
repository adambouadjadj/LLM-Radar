const { savePrompts: dbSavePrompts } = require('../db/db-manager');
const { analyzeSinglePrompt: monitorAnalyzeSinglePrompt } = require('../monitors/llm-monitor');
const logger = require('../utils/logger');

/**
 * @desc    Sauvegarde les prompts (informationnels et transactionnels) pour un projet donné.
 * @param   {string} projectId L'ID du projet.
 * @param   {Array<Object>} informationalPrompts Tableau des prompts informationnels.
 * @param   {Array<Object>} transactionalPrompts Tableau des prompts transactionnels.
 * @returns {Promise<Object>} Un objet contenant le nombre de prompts sauvegardés.
 * @throws  {Error} Si la sauvegarde en base de données échoue.
 */
async function saveProjectPrompts(projectId, informationalPrompts, transactionalPrompts) {
  logger.info(`[Service] Sauvegarde des prompts pour le projet ID: ${projectId}`);
  try {
    const result = await dbSavePrompts(projectId, informationalPrompts, transactionalPrompts);
    logger.info(`[Service] ${result.count} prompts sauvegardés pour le projet ID: ${projectId}`);
    return result;
  } catch (error) {
    logger.error(`[Service] Erreur lors de la sauvegarde des prompts pour le projet ID ${projectId}: ${error.message}`, {
      service: 'PromptService.saveProjectPrompts',
      projectId,
      error,
      stack: error.stack
    });
    throw error;
  }
}

/**
 * @desc    Lance l'analyse pour un prompt spécifique par son ID.
 * @param   {string} promptId L'ID du prompt à analyser.
 * @returns {Promise<Object>} Le résultat de l'analyse du prompt.
 * @throws  {Error} Si l'analyse du prompt échoue.
 */
async function analyzeSinglePromptById(promptId) {
  logger.info(`[Service] Début de l'analyse pour le prompt ID: ${promptId}`);
  try {
    const result = await monitorAnalyzeSinglePrompt(promptId);
    logger.info(`[Service] Analyse terminée pour le prompt ID: ${promptId}`);
    return result;
  } catch (error) {
    logger.error(`[Service] Erreur lors de l'analyse du prompt ID ${promptId}: ${error.message}`, {
      service: 'PromptService.analyzeSinglePromptById',
      promptId,
      error,
      stack: error.stack
    });
    throw error;
  }
}

module.exports = {
  saveProjectPrompts,
  analyzeSinglePromptById,
};
