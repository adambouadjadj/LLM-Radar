const logger = require('../utils/logger');
const { createCheckTableExistsFunction } = require('../migrations/create_check_table_exists_function');
const { createLlmRawLogsTable } = require('../migrations/create_llm_raw_logs_table');
const { createAnalysisRunsTable } = require('../migrations/create_analysis_runs_table');

/**
 * Initialise la base de données en s'assurant que les fonctions et tables nécessaires existent.
 */
async function initDatabase() {
  try {
    logger.info('Initialisation de la base de données...');

    // Créer la fonction check_table_exists si elle n'existe pas
    await createCheckTableExistsFunction();
    logger.info('Fonction check_table_exists vérifiée/créée.');

    // Créer la table llm_raw_logs si elle n'existe pas
    await createLlmRawLogsTable();
    logger.info('Table llm_raw_logs vérifiée/créée.');

    // Créer la table runs si elle n'existe pas
    await createAnalysisRunsTable();
    logger.info('Table analysis_runs vérifiée/créée.');

    logger.info('Initialisation de la base de données terminée avec succès.');
  } catch (error) {
    logger.error('Erreur détaillée lors de l\initialisation de la base de données:', { 
      message: error.message, 
      stack: error.stack,
      error
    });
    // Il est crucial de relancer l'erreur ou de gérer l'arrêt de l'application ici,
    // car une base de données non initialisée peut causer des problèmes majeurs.
    throw error; // Relancer pour que l'appelant (server.js) puisse la gérer
  }
}

module.exports = {
  initDatabase,
};
