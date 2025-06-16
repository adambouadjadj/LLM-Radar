const { supabase } = require('../db/supabase-config');
const { getProjectById: dbGetProjectById, getPromptsByProjectId: dbGetPromptsByProjectId, savePrompts: dbSavePrompts } = require('../db/db-manager');
const { generatePrompts: coreGeneratePrompts } = require('../prompts/prompt-generator');
const { runLLMAnalysis: monitorRunLLMAnalysis } = require('../monitors/llm-monitor');
const logger = require('../utils/logger');

const ANALYSIS_TIMEOUT_MS = process.env.ANALYSIS_TIMEOUT_MS || 5 * 60 * 1000; // 5 minutes par défaut

/**
 * @desc    Met à jour les détails d'un projet existant.
 * @param   {string} projectId L'ID du projet à mettre à jour.
 * @param   {Object} projectDetails Les détails à mettre à jour (description_courte, description_longue, features, persona).
 * @returns {Promise<Object>} Les données du projet mis à jour.
 * @throws  {Error} Si la mise à jour échoue ou si le projet n'est pas trouvé.
 */
async function updateProjectDetails(projectId, projectDetails) {
  logger.info(`[Service] Mise à jour du projet ID: ${projectId}`);
  const { description_courte, description_longue, features, persona } = projectDetails;
  try {
    const { data, error: dbError } = await supabase
      .from('projects')
      .update({
        description_courte,
        description_longue,
        features: Array.isArray(features) ? features : [],
        persona: persona || {},
      })
      .eq('id', projectId)
      .select();

    if (dbError) {
      const error = new Error(`Erreur de base de données lors de la mise à jour du projet: ${dbError.message}`);
      error.statusCode = 500;
      error.details = dbError;
      throw error;
    }
    if (!data || data.length === 0) {
      logger.warn(`[Service] Aucun projet trouvé avec l'ID: ${projectId} pour la mise à jour, ou aucune donnée modifiée.`);
      // Optionnel: lancer une erreur 404 si aucun projet n'est trouvé
      const error = new Error(`Projet non trouvé avec l'ID: ${projectId} ou aucune donnée modifiée.`);
      error.statusCode = 404;
      throw error;
    }
    logger.info(`[Service] Projet ID: ${projectId} mis à jour avec succès.`);
    return data[0];
  } catch (error) {
    logger.error(`[Service] Erreur lors de la mise à jour du projet ID ${projectId}: ${error.message}`, { error });
    throw error;
  }
}

/**
 * @desc    Génère et sauvegarde les prompts pour un projet donné.
 * @param   {string} projectId L'ID du projet.
 * @returns {Promise<Object>} Un objet contenant les prompts générés (informationnels, transactionnels, etc.).
 * @throws  {Error} Si le projet n'est pas trouvé ou si la génération/sauvegarde échoue.
 */
async function generateAndSavePromptsForProject(projectId) {
  logger.info(`[Service] Début de la génération et sauvegarde de prompts pour le projet ID: ${projectId}`);
  try {
    const projectData = await dbGetProjectById(projectId);
    if (!projectData) {
      const error = new Error(`Projet non trouvé avec l'ID: ${projectId}`);
      error.statusCode = 404;
      throw error;
    }

    const generatedPrompts = await coreGeneratePrompts(projectData);
    logger.info(`[Service] Prompts générés pour projet ID ${projectId}: ${generatedPrompts.informationnels?.length} info, ${generatedPrompts.transactionnels?.length} transac`);
    
    // Sauvegarde des prompts générés
    await dbSavePrompts(
      projectId, 
      generatedPrompts.informationnels,
      generatedPrompts.transactionnels,
      generatedPrompts.marque || [], // Assurer que les tableaux existent
      generatedPrompts.concurrentiel || []
    );
    logger.info(`[Service] Prompts sauvegardés pour projet ID ${projectId}`);

    return { project_id: projectId, ...generatedPrompts };
  } catch (error) {
    logger.error(`[Service] Erreur lors de la génération/sauvegarde des prompts pour projet ID ${projectId}: ${error.message}`, { error });
    throw error;
  }
}

/**
 * @desc    Exécute l'analyse LLM complète pour tous les prompts d'un projet.
 * @param   {string} projectId L'ID du projet.
 * @param   {Array<string>|null} modelsToAnalyze Liste des modèles à utiliser, ou null pour tous les modèles configurés.
 * @returns {Promise<Object>} Les résultats de l'analyse formatés par modèle.
 * @throws  {Error} Si le projet ou les prompts ne sont pas trouvés, ou si l'analyse échoue.
 */
async function runFullLLMAnalysisForProject(projectId, modelsToAnalyze) {
  logger.info(`[Service] Lancement de l'analyse LLM complète pour le projet ${projectId}`, { modelsToAnalyze });
  try {
    const project = await dbGetProjectById(projectId);
    if (!project) {
      const error = new Error(`Projet non trouvé: ${projectId}`);
      error.statusCode = 404;
      throw error;
    }

    const prompts = await dbGetPromptsByProjectId(projectId);
    if (!prompts || prompts.length === 0) {
      const error = new Error(`Aucun prompt trouvé pour le projet ${projectId}. Veuillez d'abord générer des prompts.`);
      error.statusCode = 404; // Not Found, mais pourrait aussi être un 400 Bad Request si l'action est considérée comme invalide sans prompts
      throw error;
    }
    logger.info(`[Service] ${prompts.length} prompts trouvés pour projet ${projectId}. Démarrage de l'analyse LLM.`);

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`L'analyse LLM a dépassé le délai de ${ANALYSIS_TIMEOUT_MS / 1000}s`)), ANALYSIS_TIMEOUT_MS)
    );

    const analysisPromise = monitorRunLLMAnalysis(projectId, modelsToAnalyze);
    const analysisResultsByModel = await Promise.race([analysisPromise, timeoutPromise]);
    logger.info(`[Service] Analyse LLM terminée pour projet ${projectId} avec ${Object.keys(analysisResultsByModel).length} modèles.`);

    // Formatage des résultats (identique à ce qui était dans le contrôleur)
    const formattedResultsByModel = {};
    for (const modelName in analysisResultsByModel) {
      const modelResults = analysisResultsByModel[modelName];
      formattedResultsByModel[modelName] = {
        total: modelResults.total || 0,
        processed: modelResults.processed || 0,
        errors: modelResults.errors || 0,
        runs: modelResults.runs?.map(run => ({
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
        })) || [],
      };
      logger.info(`[Service] Résultats pour ${modelName} (projet ${projectId}): ${formattedResultsByModel[modelName].runs.length} runs traités`);
    }
    return formattedResultsByModel;
  } catch (error) {
    logger.error(`[Service] Erreur lors de l'analyse LLM complète pour projet ${projectId}: ${error.message}`, { error });
    throw error;
  }
}

module.exports = {
  updateProjectDetails,
  generateAndSavePromptsForProject,
  runFullLLMAnalysisForProject,
};
