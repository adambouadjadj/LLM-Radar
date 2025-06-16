const { scrapeWebsite } = require('../scraper/scraper');
const { analyzeWithGPT } = require('../agents/gpt-analyzer');
const { saveProject } = require('../db/db-manager');
const logger = require('../utils/logger');

/**
 * @desc    Orchestre l'analyse complète d'une URL : scraping, analyse GPT et sauvegarde du projet.
 * @param   {string} url L'URL à analyser.
 * @returns {Promise<Object>} L'objet projet enrichi avec l'ID du projet sauvegardé.
 * @throws  {Error} Si une étape de l'analyse échoue.
 */
async function performUrlAnalysis(url) {
  logger.info(`[Service] Début de l'analyse complète pour l'URL: ${url}`);

  try {
    // Scrape du site web
    logger.info(`[Service] Scraping de l'URL: ${url}`);
    const scrapedData = await scrapeWebsite(url);
    logger.info(`[Service] Scraping terminé pour l'URL: ${url}. Données: ${JSON.stringify(scrapedData).substring(0,100)}...`);

    // Analyse avec GPT-4
    logger.info(`[Service] Analyse GPT-4 des données scrapées pour: ${url}`);
    const analysisResult = await analyzeWithGPT(scrapedData);
    logger.info(`[Service] Analyse GPT-4 terminée pour: ${url}. Résultat: ${JSON.stringify(analysisResult).substring(0,100)}...`);

    // Préparation des données du projet pour la sauvegarde
    const projectDataToSave = {
      url,
      description_courte: analysisResult.description_courte,
      description_longue: analysisResult.description_longue,
      features: analysisResult.features,
      persona: analysisResult.persona,
    };

    // Sauvegarde du projet et récupération de l'ID
    logger.info(`[Service] Sauvegarde du projet pour l'URL: ${url}`);
    const savedProject = await saveProject(projectDataToSave);
    logger.info(`[Service] Projet sauvegardé avec l'ID: ${savedProject.id} pour l'URL: ${url}`);

    // Ajout de l'ID du projet au résultat à renvoyer
    const finalResult = {
      ...analysisResult,
      project_id: savedProject.id,
    };

    return finalResult;

  } catch (error) {
    logger.error(`[Service] Erreur lors de l'analyse de l'URL ${url}: ${error.message}`, {
      service: 'AnalysisService.performUrlAnalysis',
      url,
      error,
      stack: error.stack
    });
    // Relancer l'erreur pour que le contrôleur puisse la gérer (et la transmettre à errorHandler)
    throw error; 
  }
}

module.exports = {
  performUrlAnalysis,
};
