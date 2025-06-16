/**
 * Script de débogage pour capturer les logs d'analyse LLM
 * Exécuter avec: node debug-llm-logs.js
 */

const fs = require('fs');
const path = require('path');
const { runLLMAnalysis } = require('./src/monitors/llm-monitor');

// Créer un dossier de logs s'il n'existe pas
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// Rediriger console.log vers un fichier
const originalConsoleLog = console.log;
console.log = function() {
  // Écrire dans le fichier
  const logFile = path.join(logsDir, `llm-analysis-${new Date().toISOString().replace(/:/g, '-')}.log`);
  const args = Array.from(arguments);
  let logString = args.map(arg => {
    if (typeof arg === 'object') {
      return JSON.stringify(arg, null, 2);
    }
    return arg;
  }).join(' ') + '\n';
  
  fs.appendFileSync(logFile, logString);
  
  // Conserver le comportement normal de console.log
  originalConsoleLog.apply(console, arguments);
};

// Fonction pour exécuter une analyse LLM et capturer tous les logs
async function debugLLMAnalysis(projectId) {
  console.log('='.repeat(80));
  console.log(`DÉBUT DEBUG ANALYSE LLM - PROJET ${projectId} - ${new Date().toISOString()}`);
  console.log('='.repeat(80));
  
  try {
    const results = await runLLMAnalysis(projectId);
    console.log('='.repeat(80));
    console.log('RÉSULTATS FINAUX:', results);
    console.log('='.repeat(80));
    return results;
  } catch (error) {
    console.log('='.repeat(80));
    console.log('ERREUR ANALYSE LLM:', error);
    console.log('='.repeat(80));
    throw error;
  }
}

// Si exécuté directement (node debug-llm-logs.js PROJECT_ID)
if (require.main === module) {
  const projectId = process.argv[2];
  if (!projectId) {
    console.log('Usage: node debug-llm-logs.js PROJECT_ID');
    process.exit(1);
  }
  
  console.log(`Démarrage du débogage d'analyse LLM pour le projet ${projectId}`);
  debugLLMAnalysis(projectId)
    .then(() => {
      console.log('Débogage terminé, consultez le dossier logs/');
      process.exit(0);
    })
    .catch(err => {
      console.error('Erreur lors du débogage:', err);
      process.exit(1);
    });
}

module.exports = { debugLLMAnalysis };
