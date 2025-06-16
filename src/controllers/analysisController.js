const { scrapeWebsite } = require('../scraper/scraper'); // À terme, via un service
const { analyzeWithGPT } = require('../agents/gpt-analyzer'); // À terme, via un service
const { saveProject } = require('../db/db-manager'); // À terme, via un service
const logger = require('../utils/logger');

/**
 * @desc    Analyse une URL, scrape son contenu, l'analyse avec GPT et sauvegarde le projet.
 * @route   POST /api/analyze
 * @access  Private (à déterminer)
 */
async function analyzeUrl(req, res, next) {
  try {
    const { url } = req.body;

    if (!url) {
      const error = new Error('URL requise');
      error.statusCode = 400;
      throw error;
    }

    logger.info(`Début de l'analyse pour l'URL: ${url}`);

    // Scrape du site web
    logger.info(`Scraping de l'URL: ${url}`);
    const scrapedData = await scrapeWebsite(url);
    logger.info(`Scraping terminé pour l'URL: ${url}`);

    // Analyse avec GPT-4
    logger.info(`Analyse GPT-4 des données scrapées pour: ${url}`);
    const analysisResult = await analyzeWithGPT(scrapedData);
    logger.info(`Analyse GPT-4 terminée pour: ${url}`);

    // Préparation des données du projet pour la sauvegarde
    const projectData = {
      url,
      description_courte: analysisResult.description_courte,
      description_longue: analysisResult.description_longue,
      features: analysisResult.features,
      persona: analysisResult.persona,
    };

    // Sauvegarde du projet et récupération de l'ID
    logger.info(`Sauvegarde du projet pour l'URL: ${url}`);
    const savedProject = await saveProject(projectData); // db-manager gère déjà le log de l'ID projet
    logger.info(`Projet sauvegardé avec l'ID: ${savedProject.id} pour l'URL: ${url}`);

    // Ajout de l'ID du projet au résultat à renvoyer
    const result = {
      ...analysisResult,
      project_id: savedProject.id,
    };

    res.status(201).json(result);
  } catch (error) {
    logger.error(`Erreur détaillée lors de l'analyse de l'URL ${req.body.url || 'inconnue'}: ${error.message}`, { 
      error,
      stack: error.stack,
      url: req.body.url 
    });
    next(error); // Transmettre l'erreur au middleware global
  }
}

module.exports = {
  analyzeUrl,
};
