const { supabase } = require('../db/supabase-config'); // Directement utilisé pour l'update, à terme via service
const { getProjectById, getPromptsByProjectId } = require('../db/db-manager'); // À terme via service
const { generatePrompts } = require('../prompts/prompt-generator'); // À terme via service
const { runLLMAnalysis } = require('../monitors/llm-monitor'); // À terme via service
const logger = require('../utils/logger');

const ANALYSIS_TIMEOUT_MS = process.env.ANALYSIS_TIMEOUT_MS || 5 * 60 * 1000; // 5 minutes par défaut

/**
 * @desc    Met à jour un projet existant
 * @route   PUT /api/projects/:id
 * @access  Private (à déterminer)
 */
async function updateProject(req, res, next) {
  try {
    const projectId = req.params.id;
    const { description_courte, description_longue, features, persona } = req.body;

    if (!projectId) {
      const error = new Error('ID de projet requis pour la mise à jour');
      error.statusCode = 400;
      throw error;
    }

    logger.info(`Mise à jour du projet ID: ${projectId}`);
    // Appel direct à Supabase, à terme via un service
    const { data, error: dbError } = await supabase
      .from('projects')
      .update({
        description_courte,
        description_longue,
        features: Array.isArray(features) ? features : [],
        persona: persona || {},
      })
      .eq('id', projectId)
      .select(); // Ajout de select() pour retourner les données mises à jour si nécessaire

    if (dbError) {
      const error = new Error(`Erreur de base de données lors de la mise à jour du projet: ${dbError.message}`);
      error.statusCode = 500; // Ou un code plus spécifique si possible
      error.details = dbError;
      throw error;
    }
    
    // Vérifier si quelque chose a été mis à jour
    if (!data || data.length === 0) {
        logger.warn(`Aucun projet trouvé avec l'ID: ${projectId} pour la mise à jour, ou aucune donnée modifiée.`);
        // Optionnel: retourner une erreur 404 si aucun projet n'est trouvé
        // const error = new Error(`Projet non trouvé avec l'ID: ${projectId}`);
        // error.statusCode = 404;
        // throw error;
    }

    res.json({ success: true, message: 'Projet mis à jour avec succès', data: data ? data[0] : null });
  } catch (error) {
    logger.error(`Erreur lors de la mise à jour du projet ID ${req.params.id}: ${error.message}`, { error });
    next(error);
  }
}

/**
 * @desc    Génère des prompts à partir des données d'un projet
 * @route   POST /api/projects/:id/generate-prompts
 * @access  Private (à déterminer)
 */
async function generateProjectPrompts(req, res, next) {
  try {
    const projectId = req.params.id;

    if (!projectId) {
      const error = new Error('ID de projet requis pour la génération de prompts');
      error.statusCode = 400;
      throw error;
    }

    logger.info(`Début de la génération de prompts pour le projet ID: ${projectId}`);
    const projectData = await getProjectById(projectId); // À terme via service

    if (!projectData) {
      const error = new Error(`Projet non trouvé avec l'ID: ${projectId}`);
      error.statusCode = 404;
      throw error;
    }

    const prompts = await generatePrompts(projectData); // À terme via service
    logger.info(`Prompts générés pour le projet ID: ${projectId}, ${prompts.informationnels.length} informationnels, ${prompts.transactionnels.length} transactionnels`);

    res.json({
      success: true,
      project_id: projectId,
      ...prompts,
    });
  } catch (error) {
    logger.error(`Erreur lors de la génération des prompts pour le projet ID ${req.params.id}: ${error.message}`, { error });
    next(error);
  }
}

/**
 * @desc    Lance l'analyse LLM complète pour un projet
 * @route   POST /api/projects/:id/run-analysis
 * @access  Private (à déterminer)
 */
async function runProjectLLMAnalysis(req, res, next) {
  const projectId = req.params.id;
  const { modelsToAnalyze } = req.body; // ex: ['gpt-4', 'claude-2'] ou null pour tous
  
  logger.info(`Lancement de l'analyse LLM pour le projet ${projectId} à ${new Date().toISOString()}`, { projectId, modelsToAnalyze });

  try {
    if (!projectId) {
      const error = new Error('ID de projet requis pour lancer l\'analyse');
      error.statusCode = 400;
      throw error;
    }

    const project = await getProjectById(projectId);
    if (!project) {
      const error = new Error(`Projet non trouvé: ${projectId}`);
      error.statusCode = 404;
      throw error;
    }
    logger.info(`Projet ${projectId} trouvé, vérification des prompts...`);

    const prompts = await getPromptsByProjectId(projectId);
    if (!prompts || prompts.length === 0) {
      logger.warn(`Aucun prompt trouvé pour le projet ${projectId}. Analyse annulée.`);
      return res.status(404).json({
        success: false,
        message: `Aucun prompt trouvé pour le projet ${projectId}. Veuillez d'abord générer des prompts.`,
      });
    }
    logger.info(`${prompts.length} prompts trouvés pour le projet ${projectId}. Démarrage de l'analyse LLM.`);

    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error(`L'analyse LLM a dépassé le délai de ${ANALYSIS_TIMEOUT_MS / 1000}s`)), ANALYSIS_TIMEOUT_MS)
    );

    const analysisPromise = runLLMAnalysis(projectId, modelsToAnalyze);
    logger.info(`Attente des résultats d'analyse pour le projet ${projectId}...`);

    const analysisResultsByModel = await Promise.race([analysisPromise, timeoutPromise]);
    logger.info(`Analyse LLM terminée pour le projet ${projectId} avec ${Object.keys(analysisResultsByModel).length} modèles.`);

    const formattedResultsByModel = {};
    for (const modelName in analysisResultsByModel) {
      const modelResults = analysisResultsByModel[modelName];
      logger.info(`Traitement des résultats pour le modèle ${modelName}: ${modelResults.runs?.length || 0} runs`, { projectId, modelName });

      formattedResultsByModel[modelName] = {
        total: modelResults.total || 0,
        processed: modelResults.processed || 0,
        errors: modelResults.errors || 0,
        runs: [],
      };

      if (modelResults.runs && Array.isArray(modelResults.runs)) {
        formattedResultsByModel[modelName].runs = modelResults.runs.map(run => ({
          prompt_id: run.prompt_id || '',
          project_id: run.project_id || projectId,
          prompt: run.prompt || '',
          prompt_content: run.prompt_content || run.prompt || '',
          model: run.model || modelName,
          is_visible: typeof run.is_visible === 'boolean' ? run.is_visible : false,
          citation_position: run.citation_position || 'unknown',
          score: Number(run.score) || Number(run.visibility_score) || 0,
          url_cited: run.url_cited || '',
          full_response: run.full_response || run.response_text || '',
          response_text: run.response_text || run.full_response || '',
        }));
      }
      logger.info(`Résultats pour ${modelName}: ${formattedResultsByModel[modelName].runs.length} runs traités`, { projectId, modelName });
    }

    const totalRuns = Object.values(formattedResultsByModel)
      .reduce((sum, modelResult) => sum + modelResult.runs.length, 0);
    logger.info(`Résultats formatés: ${totalRuns} runs au total sur ${Object.keys(formattedResultsByModel).length} modèles pour le projet ${projectId}.`);

    // DEBUG log pour les IDs des prompts
    // for (const modelName in formattedResultsByModel) {
    //   logger.debug(`👁️ DEBUG - IDs des prompts analysés avec ${modelName} pour projet ${projectId}:`, 
    //     formattedResultsByModel[modelName].runs.map(r => r.prompt_id));
    // }

    res.json(formattedResultsByModel);
  } catch (error) {
    logger.error(`Erreur détaillée lors de l'analyse LLM pour le projet ${projectId}: ${error.message}`, { 
      error,
      stack: error.stack,
      projectId 
    });
    next(error);
  }
}

module.exports = {
  updateProject,
  generateProjectPrompts,
  runProjectLLMAnalysis,
};
