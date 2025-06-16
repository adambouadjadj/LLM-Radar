const { savePrompts } = require('../db/db-manager'); // Sera potentiellement remplacé par un appel de service
const { analyzeSinglePrompt } = require('../monitors/llm-monitor'); // Sera potentiellement remplacé par un appel de service
const logger = require('../utils/logger');

/**
 * @desc    Sauvegarde les prompts générés pour un projet
 * @route   POST /api/prompts
 * @access  Private (à déterminer en fonction de la logique d'authentification future)
 */
async function saveGeneratedPrompts(req, res, next) {
  try {
    const { project_id, informationnels, transactionnels } = req.body;

    if (!project_id) {
      const error = new Error('ID de projet requis');
      error.statusCode = 400;
      throw error;
    }

    logger.info(`Sauvegarde des prompts pour le projet ID: ${project_id}`);
    // Pour l'instant, appel direct à db-manager. À terme, passer par un service.
    const result = await savePrompts(project_id, informationnels, transactionnels);

    res.status(201).json({ success: true, count: result.count });
  } catch (error) {
    logger.error(`Erreur lors de la sauvegarde des prompts: ${error.message}`, { error });
    next(error); // Transmettre l'erreur au middleware global
  }
}

/**
 * @desc    Analyse un prompt spécifique
 * @route   POST /api/prompts/:id/analyze
 * @access  Private (à déterminer)
 */
async function analyzeSpecificPrompt(req, res, next) {
  try {
    const { id: promptId } = req.params;

    if (!promptId) {
      const error = new Error('ID du prompt requis');
      error.statusCode = 400;
      throw error;
    }

    logger.info(`Début de l'analyse pour le prompt ID: ${promptId}`);
    // Pour l'instant, appel direct à llm-monitor. À terme, passer par un service.
    const result = await analyzeSinglePrompt(promptId);

    res.status(200).json({ success: true, result });
  } catch (error) {
    logger.error(`Erreur lors de l'analyse du prompt ID ${req.params.id}: ${error.message}`, { error });
    next(error); // Transmettre l'erreur au middleware global
  }
}

module.exports = {
  saveGeneratedPrompts,
  analyzeSpecificPrompt,
};
