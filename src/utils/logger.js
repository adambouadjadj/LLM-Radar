const fs = require('fs').promises;
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Configuration
const LOG_DIR = path.join(__dirname, '../../logs');
const LOG_FILE = path.join(LOG_DIR, `llm-analysis-${new Date().toISOString().replace(/[:.]/g, '-')}.log`);

// Initialiser Supabase si les variables d'environnement sont définies
let supabase;
if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) {
  supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
}

/**
 * Journalise une analyse dans un fichier de log
 * @param {Object} data Données à journaliser
 */
async function logToFile(data) {
  try {
    await fs.mkdir(LOG_DIR, { recursive: true });
    
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      ...data,
      // Ne pas logger le contenu complet des réponses volumineuses
      response: data.response ? data.response.substring(0, 1000) + '...' : null
    };
    
    await fs.appendFile(LOG_FILE, JSON.stringify(logEntry) + '\n');
    
  } catch (error) {
    console.error('Erreur lors de l\'écriture dans le fichier de log:', error);
  }
}

/**
 * Journalise une analyse dans la base de données Supabase
 * @param {Object} data Données à journaliser
 */
async function logToDatabase(data) {
  if (!supabase) return;
  
  try {
    const { error } = await supabase
      .from('llm_analysis_logs')
      .insert([
        {
          model: data.model,
          prompt: data.prompt,
          response: data.response,
          processing_time_ms: data.processingTime,
          options: data.options || {},
          metadata: {
            timestamp: new Date().toISOString(),
            environment: process.env.NODE_ENV || 'development',
            version: process.env.npm_package_version || 'unknown'
          }
        }
      ]);
    
    if (error) {
      console.error('Erreur lors de la journalisation dans la base de données:', error);
    }
    
  } catch (error) {
    console.error('Erreur lors de la journalisation dans la base de données:', error);
  }
}

/**
 * Journalise une analyse
 * @param {Object} data Données à journaliser
 */
async function logAnalysis(data) {
  try {
    // Journaliser dans un fichier
    await logToFile(data);
    
    // Journaliser dans la base de données si configuré
    if (supabase) {
      await logToDatabase(data);
    }
    
  } catch (error) {
    console.error('Erreur lors de la journalisation:', error);
  }
}

/**
 * Récupère les logs d'analyse
 * @param {Object} options Options de filtrage
 * @returns {Promise<Array>} Liste des logs
 */
async function getAnalysisLogs(options = {}) {
  const {
    limit = 100,
    offset = 0,
    model = null,
    startDate = null,
    endDate = null
  } = options;
  
  try {
    if (supabase) {
      // Récupérer depuis la base de données
      let query = supabase
        .from('llm_analysis_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
      
      if (model) {
        query = query.eq('model', model);
      }
      
      if (startDate) {
        query = query.gte('created_at', new Date(startDate).toISOString());
      }
      
      if (endDate) {
        query = query.lte('created_at', new Date(endDate).toISOString());
      }
      
      const { data, error, count } = await query;
      
      if (error) throw error;
      
      return { data, count };
      
    } else {
      // Lire depuis le fichier de log si pas de base de données
      const logContent = await fs.readFile(LOG_FILE, 'utf-8');
      const logs = logContent
        .split('\n')
        .filter(Boolean)
        .map(line => JSON.parse(line));
      
      // Filtrer les logs
      let filteredLogs = logs;
      
      if (model) {
        filteredLogs = filteredLogs.filter(log => log.model === model);
      }
      
      if (startDate) {
        const start = new Date(startDate);
        filteredLogs = filteredLogs.filter(log => new Date(log.timestamp) >= start);
      }
      
      if (endDate) {
        const end = new Date(endDate);
        filteredLogs = filteredLogs.filter(log => new Date(log.timestamp) <= end);
      }
      
      // Pagination
      const paginatedLogs = filteredLogs.slice(offset, offset + limit);
      
      return {
        data: paginatedLogs,
        count: filteredLogs.length
      };
    }
    
  } catch (error) {
    console.error('Erreur lors de la récupération des logs:', error);
    return { data: [], count: 0 };
  }
}

module.exports = {
  logAnalysis,
  getAnalysisLogs
};
