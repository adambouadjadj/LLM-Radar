const { supabase } = require('./supabase-config');

// Vérification de la connexion à Supabase
console.log('Initialisation de la connexion Supabase...');
supabase.auth.getSession().then(({ data, error }) => {
  if (error) {
    console.error('Erreur de connexion à Supabase:', error);
  } else {
    console.log('Connexion à Supabase établie avec succès');
  }
});

/**
 * Module de gestion des opérations avec la base de données Supabase
 */

/**
 * Sauvegarde un nouveau projet dans la base de données
 * @param {Object} projectData - Données du projet à sauvegarder
 * @returns {Promise<Object>} - Le projet créé avec son ID
 */
async function saveProject(projectData) {
  try {
    console.log('Tentative de sauvegarde du projet dans Supabase...');
    console.log('Données du projet:', JSON.stringify(projectData, null, 2));
    
    // Extraction des données du projet
    const {
      url: site_url,
      description_courte,
      description_longue,
      features,
      persona
    } = projectData;

    // Extraction du nom du site à partir de l'URL
    const site_name = extractSiteName(site_url);
    console.log('Nom du site extrait:', site_name);

    // Préparation des données à insérer
    const projectToInsert = {
      site_url,
      site_name,
      description_courte,
      description_longue,
      features: Array.isArray(features) ? features : [],
      persona: persona || {}
    };
    
    console.log('Données à insérer:', JSON.stringify(projectToInsert, null, 2));
    
    // Insertion dans la table projects
    console.log('Exécution de la requête d\'insertion...');
    const { error: insertError } = await supabase
      .from('projects')
      .insert(projectToInsert);
      
    if (insertError) {
      console.error('Erreur lors de l\'insertion du projet:', insertError);
      throw new Error(`Erreur de base de données: ${insertError.message}`);
    }
    
    // Récupération du projet inséré
    console.log('Récupération du projet inséré...');
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('site_url', site_url)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (error) {
      console.error('Erreur lors de la sauvegarde du projet:', error);
      throw new Error(`Erreur de base de données: ${error.message}`);
    }

    console.log('Projet sauvegardé avec succès, ID:', data.id);
    return data;
  } catch (error) {
    console.error('Erreur lors de la sauvegarde du projet:', error);
    throw error;
  }
}

/**
 * Sauvegarde des prompts pour un projet
 * @param {string} projectId - ID du projet
 * @param {Array} infoPrompts - Prompts informationnels
 * @param {Array} transacPrompts - Prompts transactionnels
 * @returns {Promise<Object>} - Résultat de l'opération
 */
async function savePrompts(projectId, infoPrompts = [], transacPrompts = [], marquePrompts = [], concurrentielPrompts = []) {
  try {
    // Traiter les prompts qui peuvent être soit des chaînes de caractères, soit des objets
    const promptsToInsert = [
      // Prompts informationnels
      ...infoPrompts.map(prompt => {
        const promptText = typeof prompt === 'object' && prompt.prompt ? prompt.prompt : prompt;
        return {
          project_id: projectId,
          type: 'info',
          prompt: promptText
        };
      }),
      // Prompts transactionnels
      ...transacPrompts.map(prompt => {
        const promptText = typeof prompt === 'object' && prompt.prompt ? prompt.prompt : prompt;
        return {
          project_id: projectId,
          type: 'transac',
          prompt: promptText
        };
      }),
      // Prompts marque
      ...marquePrompts.map(prompt => {
        const promptText = typeof prompt === 'object' && prompt.prompt ? prompt.prompt : prompt;
        return {
          project_id: projectId,
          type: 'marque',
          prompt: promptText
        };
      }),
      // Prompts concurrentiels
      ...concurrentielPrompts.map(prompt => {
        const promptText = typeof prompt === 'object' && prompt.prompt ? prompt.prompt : prompt;
        return {
          project_id: projectId,
          type: 'concurrent',
          prompt: promptText
        };
      })
    ];

    if (promptsToInsert.length === 0) {
      return { count: 0 };
    }

    // Insertion des prompts sans utiliser select('count')
    const { error } = await supabase
      .from('prompts')
      .insert(promptsToInsert);

    if (error) {
      console.error('Erreur lors de la sauvegarde des prompts:', error);
      throw new Error(`Erreur de base de données: ${error.message}`);
    }

    console.log(`${promptsToInsert.length} prompts sauvegardés pour le projet ${projectId}`);
    return { count: promptsToInsert.length };
  } catch (error) {
    console.error('Erreur lors de la sauvegarde des prompts:', error);
    throw error;
  }
}

/**
 * Récupère un projet par son ID
 * @param {string} projectId - ID du projet
 * @returns {Promise<Object>} - Le projet
 */
async function getProjectById(projectId) {
  try {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();

    if (error) {
      console.error('Erreur lors de la récupération du projet:', error);
      throw new Error(`Erreur de base de données: ${error.message}`);
    }

    return data;
  } catch (error) {
    console.error('Erreur lors de la récupération du projet:', error);
    throw error;
  }
}

/**
 * Récupère tous les prompts liés à un projet
 * @param {string} projectId - ID du projet
 * @returns {Promise<Array>} - Liste des prompts
 */
async function getPromptsByProjectId(projectId) {
  try {
    const { data, error } = await supabase
      .from('prompts')
      .select('*')
      .eq('project_id', projectId);

    if (error) {
      console.error('Erreur lors de la récupération des prompts:', error);
      throw new Error(`Erreur de base de données: ${error.message}`);
    }

    return data;
  } catch (error) {
    console.error('Erreur lors de la récupération des prompts:', error);
    throw error;
  }
}

/**
 * Récupère les prompts d'un projet
 * @param {string} projectId - ID du projet
 * @param {string} type - Type de prompts (info, transac, ou null pour tous)
 * @returns {Promise<Array>} - Liste des prompts
 */
async function getPromptsByProjectId(projectId, type = null) {
  try {
    let query = supabase
      .from('prompts')
      .select('*')
      .eq('project_id', projectId);

    if (type) {
      query = query.eq('type', type);
    }

    const { data, error } = await query.order('created_at', { ascending: true });

    if (error) {
      console.error('Erreur lors de la récupération des prompts:', error);
      throw new Error(`Erreur de base de données: ${error.message}`);
    }

    return data;
  } catch (error) {
    console.error('Erreur lors de la récupération des prompts:', error);
    throw error;
  }
}

/**
 * Extrait le nom du site à partir de l'URL
 * @param {string} url - URL du site
 * @returns {string} - Nom du site
 */
function extractSiteName(url) {
  try {
    // Suppression du protocole
    let hostname = url.replace(/^(https?:\/\/)?(www\.)?/i, '');
    
    // Suppression du chemin et des paramètres
    hostname = hostname.split('/')[0];
    
    // Suppression du TLD
    const parts = hostname.split('.');
    if (parts.length > 1) {
      return parts[parts.length - 2]; // Retourne le nom de domaine sans TLD
    }
    
    return hostname;
  } catch (error) {
    console.error('Erreur lors de l\'extraction du nom de site:', error);
    return url; // Retourne l'URL complète en cas d'erreur
  }
}

module.exports = {
  saveProject,
  savePrompts,
  getProjectById,
  getPromptsByProjectId
};

