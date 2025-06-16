const fs = require('fs');
const path = require('path');
const OpenAI = require('openai');
const { supabase } = require('../db/supabase-config');
const { getProjectById, getPromptsByProjectId } = require('../db/db-manager');

// Configuration des différentes APIs LLM
const LLM_CONFIGS = {
  'gpt-4o-search-preview': {
    provider: 'openai',
    client: new OpenAI({ apiKey: process.env.OPENAI_API_KEY }),
    usesRetry: false,
    generator: 'openai'
  },
  'gpt-4o': {
    provider: 'openai',
    client: new OpenAI({ apiKey: process.env.OPENAI_API_KEY }),
    usesRetry: false,
    generator: 'openai'
  },
  'sonar': {
    provider: 'perplexity',
    client: new OpenAI({ apiKey: process.env.PERPLEXITY_API_KEY, baseURL: 'https://api.perplexity.ai' }),
    usesRetry: false, 
    generator: 'perplexity'
  },
  'sonar-pro': {
    provider: 'perplexity',
    client: new OpenAI({ apiKey: process.env.PERPLEXITY_API_KEY, baseURL: 'https://api.perplexity.ai' }),
    usesRetry: false,
    generator: 'perplexity'
  }
};

// Fonction utilitaire pour obtenir le client LLM approprié
function getLLMClient(model) {
  if (!LLM_CONFIGS[model]) {
    throw new Error(`Modèle LLM non supporté: ${model}`);
  }
  return LLM_CONFIGS[model].client;
}

// Chargement des prompts système
const generatorPrompt = fs.readFileSync(path.join(__dirname, '../llm/llm-generate.llm'), 'utf8');
const monitorPrompt = fs.readFileSync(path.join(__dirname, '../llm/llm-monitor.llm'), 'utf8');

/**
 * Fonction utilitaire pour ajouter un délai
 * @param {number} ms - Délai en millisecondes
 * @returns {Promise} - Promise qui se résout après le délai
 */
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Wrapper pour les appels OpenAI avec retry et backoff exponentiel
 * @param {Function} apiCall - Fonction qui fait l'appel API
 * @param {number} maxRetries - Nombre max de retries (défaut: 5)
 * @param {number} initialDelay - Délai initial en ms (défaut: 1000ms)
 * @returns {Promise} - Résultat de l'appel API
 */
async function withExponentialBackoff(apiCall, maxRetries = 5, initialDelay = 1000) {
  let numRetries = 0;
  
  while (true) {
    try {
      return await apiCall();
    } catch (error) {
      // Si ce n'est pas une erreur de rate limit ou si on a dépassé le nombre max de retries, on la propage
      if ((error.status !== 429 && !error.message?.includes('exceeded your current quota')) || numRetries >= maxRetries) {
        throw error;
      }
      
      // Calcul du délai avec jitter (randomisation)
      const delay = initialDelay * Math.pow(2, numRetries) * (0.5 + Math.random() / 2);
      console.log(`Rate limit atteint. Retry ${numRetries + 1}/${maxRetries} après ${Math.round(delay / 1000)}s...`);
      
      await sleep(delay);
      numRetries++;
    }
  }
}

/**
 * Analyse un projet avec des modèles LLM et sauvegarde les résultats
 * @param {string} projectId - ID du projet à analyser
 * @param {Array<string>} modelNames - Noms des modèles à utiliser
 * @returns {Promise<Object>} - Résultats de l'analyse groupés par modèle
 */
async function runLLMAnalysis(projectId, modelNames = ['gpt-4o-search-preview', 'sonar']) {
  console.log(`©©© LLM-ANALYZER: Modèles sélectionnés pour l'analyse:`, modelNames);
  try {
    console.log(`Démarrage de l'analyse LLM pour le projet ${projectId} avec ${modelNames.length} modèles`);
    
    // Récupération des données du projet
    const project = await getProjectById(projectId);
    if (!project) {
      throw new Error(`Projet avec ID ${projectId} non trouvé`);
    }
    
    // Récupération des prompts du projet
    const prompts = await getPromptsByProjectId(projectId);
    if (!prompts || prompts.length === 0) {
      throw new Error(`Aucun prompt trouvé pour le projet ${projectId}`);
    }
    
    console.log(`Analyse de ${prompts.length} prompts pour le projet ${project.site_name}`);
    
    // Résultats groupés par modèle
    const resultsByModel = {};
    
    // Initialisation des résultats pour chaque modèle
    for (const model of modelNames) {
      console.log(`©©© LLM-ANALYZER: Initialisation du modèle ${model} pour l'analyse`);
      console.log(`©©© LLM-ANALYZER: Configuration pour ${model}:`, LLM_CONFIGS[model]);
      
      resultsByModel[model] = {
        total: prompts.length,
        processed: 0,
        errors: 0,
        runs: []
      };
    }
    
    // Analyse pour chaque prompt et chaque modèle
    for (const prompt of prompts) {
      console.log(`Analyse du prompt ${prompt.id}: ${prompt.prompt.substring(0, 50)}...`);
      
      for (const modelName of modelNames) {
        console.log(`©©© LLM-ANALYZER: Traitement du modèle ${modelName} pour le prompt ${prompt.id}`);
        try {
          // Vérification si une analyse existe déjà
          const existingRun = await checkExistingRun(projectId, prompt.id, modelName);
          if (existingRun) {
            console.log(`Une analyse existe déjà pour ce prompt avec le modèle ${modelName}`);
            resultsByModel[modelName].runs.push(existingRun);
            resultsByModel[modelName].processed++;
            continue;
          }
          
          // Exécution de l'analyse LLM en deux étapes
          console.log(`©©© LLM-ANALYZER: Début de l'analyse avec ${modelName} pour le prompt ${prompt.id}`);
          const analysisResult = await analyzeWithLLM(project, prompt, modelName);
          console.log(`©©© LLM-ANALYZER: Résultat d'analyse reçu pour ${modelName}:`, {
            model: analysisResult.model,
            is_visible: analysisResult.is_visible,
            score: analysisResult.score
          });
          
          // Sauvegarde du résultat
          const savedRun = await saveRunResult(analysisResult);
          
          resultsByModel[modelName].processed++;
          resultsByModel[modelName].runs.push(savedRun);
          
          console.log(`Prompt ${prompt.id} analysé avec succès avec ${modelName}, score: ${analysisResult.score}`);
        } catch (error) {
          console.error(`©©© LLM-ANALYZER: ERREUR pour le modèle ${modelName}, prompt ${prompt.id}:`, error);
          console.error(`©©© LLM-ANALYZER: Détails de l'erreur:`, error.message);
          resultsByModel[modelName].errors++;
        }
      }
    }
    
    // Rapport de fin d'analyse pour tous les modèles
    for (const model in resultsByModel) {
      const results = resultsByModel[model];
      console.log(`Analyse avec ${model} terminée: ${results.processed}/${results.total} prompts traités, ${results.errors} erreurs`);
    }
    
    return resultsByModel;
  } catch (error) {
    console.error(`Erreur lors de l'analyse LLM:`, error);
    throw error;
  }
}

/**
 * Vérifie si un prompt a déjà été analysé avec un modèle spécifique
 * @param {string} projectId - ID du projet
 * @param {string} promptId - ID du prompt
 * @param {string} model - Nom du modèle LLM
 * @returns {Promise<boolean>} - True si déjà analysé, false sinon
 */
async function checkExistingRun(projectId, promptId, model) {
  // Requête simplifiée pour vérifier l'existence d'un run
  // Utilise seulement les colonnes garanties de la nouvelle structure
  const { data, error } = await supabase
    .from('runs')
    .select('id, prompt_id, project_id, model')
    .eq('project_id', projectId)
    .eq('prompt_id', promptId)
    .eq('model', model)
    .limit(1);
  
  if (error) {
    console.error('Erreur lors de la vérification des runs existants:', error);
    throw new Error(`Erreur de base de données: ${error.message}`);
  }
  
  return data && data.length > 0;
}

/**
 * Analyse un prompt avec un modèle LLM
 * @param {Object} project - Données du projet
 * @param {Object} prompt - Données du prompt
 * @param {string} model - Nom du modèle LLM
 * @returns {Promise<Object>} - Résultat de l'analyse
 */
/**
 * Génère une réponse LLM pour un prompt donné
 * @param {Object} project - Données du projet
 * @param {Object} prompt - Données du prompt
 * @param {string} model - Nom du modèle LLM
 * @returns {Promise<string>} - Texte de la réponse générée
 */
async function generateLLMResponse(project, prompt, model) {
  console.log(`Génération de réponse LLM avec ${model} pour le prompt ${prompt.id}`);
  
  // Récupération du client LLM approprié
  console.log(`©©© LLM-ANALYZER: Génération de réponse - Récupération du client pour ${model}`);
  const llmClient = getLLMClient(model);
  const provider = LLM_CONFIGS[model].provider;
  
  // Appel à l'API appropriée pour générer une réponse
  const generationResponse = await llmClient.chat.completions.create({
    model: model,
    messages: [
      { role: 'system', content: generatorPrompt },
      { role: 'user', content: prompt.prompt }
    ],
    max_tokens: 2000  // Augmentation pour permettre des réponses plus complètes
  });
  
  // Récupération de la réponse textuelle brute
  return generationResponse.choices[0].message.content;
}

/**
 * Analyse une réponse LLM pour évaluer la visibilité d'un site
 * @param {string} responseText - Texte de la réponse à analyser
 * @param {Object} project - Données du projet
 * @param {string} model - Modèle LLM à utiliser pour l'analyse
 * @returns {Promise<Object>} - Résultats de l'analyse
 */
async function analyzeLLMResponse(responseText, project, model) {
  console.log(`Analyse de la visibilité pour le projet ${project.site_name}`);
  
  // Analyse directe si possible
  let isVisible = checkVisibility(responseText, project.site_name, project.site_url);
  let citationPosition = null;
  let score = 0;
  let webSources = extractWebSources(responseText);
  let jsonAnalysis = null;
  
  // Si le site est visible, on peut calculer directement la position et le score
  if (isVisible) {
    citationPosition = calculateCitationPosition(responseText, project.site_name, project.site_url);
    score = calculateVisibilityScore(responseText, project.site_name, project.site_url, citationPosition);
  } 
  // Sinon, on demande une analyse externe avec l'API
  else {
    try {
      // Pour l'analyse de visibilité, nous voulons toujours utiliser gpt-4o
      const analyzeModel = 'gpt-4o';
      const llmClient = getLLMClient(analyzeModel);
      
      // Appel à l'API pour l'analyse experte
      const analysisResponse = await llmClient.chat.completions.create({
        model: analyzeModel,
        messages: [
          { role: 'system', content: monitorPrompt },
          { role: 'user', content: responseText },
          { role: 'system', content: `Analyse la visibilité de ce site: ${project.site_name} (${project.site_url})` }
        ],
        max_tokens: 500
      });
      
      // Extraction du JSON depuis la réponse
      const analysisText = analysisResponse.choices[0].message.content;
      
      // Extraction du JSON entre les backticks
      const jsonMatch = analysisText.match(/```json\s*([\s\S]*?)\s*```/);
      
      if (jsonMatch && jsonMatch[1]) {
        try {
          // Parse du JSON extrait
          jsonAnalysis = JSON.parse(jsonMatch[1]);
          
          // Mise à jour des résultats d'analyse
          isVisible = jsonAnalysis.cited || false;
          citationPosition = jsonAnalysis.position || null;
          score = (jsonAnalysis.score || 0) / 100; // Conversion score 0-100 en 0-1
          if (jsonAnalysis.url_cited) webSources.push(jsonAnalysis.url_cited);
          
          console.log(`Analyse externe complétée: visible=${isVisible}, score=${score}`);
        } catch (parseError) {
          console.error('Erreur de parsing du JSON d\'analyse:', parseError);
        }
      }
    } catch (analysisError) {
      console.error('Erreur lors de l\'analyse externe:', analysisError);
    }
  }
  
  return {
    is_visible: isVisible,
    citation_position: citationPosition,
    score: score,
    web_sources: webSources,
    search_enabled: true
  };
}

/**
 * Analyse un prompt avec le modèle LLM en deux étapes : génération puis analyse
 * @param {Object} project - Données du projet
 * @param {Object} prompt - Données du prompt
 * @param {string} model - Nom du modèle LLM à utiliser
 * @returns {Promise<Object>} - Résultat complet de l'analyse
 */
async function analyzeWithLLM(project, prompt, model) {
  // Préparation des données de base pour l'analyse
  const analysisData = {
    project_id: project.id,
    prompt_id: prompt.id,
    model: model, // Modèle à utiliser pour les deux étapes
    prompt: prompt.prompt,
    site_name: project.site_name,
    site_url: project.site_url
  };
  
  try {
    // ÉTAPE 1: Génération de la réponse
    const responseText = await generateLLMResponse(project, prompt, model);
    
    // Plus besoin de délai entre les étapes maintenant que le compte est rechargé
    
    // ÉTAPE 2: Analyse de la visibilité dans cette réponse
    const analysisResults = await analyzeLLMResponse(responseText, project, model);
    
    // Combinaison des résultats
    return {
      ...analysisData,
      full_response: responseText,  // Stockage du texte brut uniquement
      ...analysisResults
    };
  } catch (error) {
    console.error(`Erreur lors de l'analyse en deux étapes:`, error);
    throw error;
  }
}

/**
 * Vérifie si le site est mentionné dans la réponse
 * @param {string} text - Texte de la réponse
 * @param {string} siteName - Nom du site
 * @param {string} siteUrl - URL du site
 * @returns {boolean} - True si le site est mentionné
 */
function checkVisibility(text, siteName, siteUrl) {
  const lowerText = text.toLowerCase();
  const lowerSiteName = siteName.toLowerCase();
  const lowerSiteUrl = siteUrl.toLowerCase();
  
  return lowerText.includes(lowerSiteName) || lowerText.includes(lowerSiteUrl);
}

/**
 * Calcule la position de la citation dans le texte
 * @param {string} text - Texte de la réponse
 * @param {string} siteName - Nom du site
 * @param {string} siteUrl - URL du site
 * @returns {string} - Position de la citation (haut, milieu, bas)
 */
function calculateCitationPosition(text, siteName, siteUrl) {
  const lowerText = text.toLowerCase();
  const lowerSiteName = siteName.toLowerCase();
  const lowerSiteUrl = siteUrl.toLowerCase();
  
  // Recherche de la première occurrence
  const siteNameIndex = lowerText.indexOf(lowerSiteName);
  const siteUrlIndex = lowerText.indexOf(lowerSiteUrl);
  
  // Utilisation de l'index le plus petit (première occurrence)
  let firstIndex = -1;
  if (siteNameIndex >= 0 && siteUrlIndex >= 0) {
    firstIndex = Math.min(siteNameIndex, siteUrlIndex);
  } else if (siteNameIndex >= 0) {
    firstIndex = siteNameIndex;
  } else if (siteUrlIndex >= 0) {
    firstIndex = siteUrlIndex;
  }
  
  // Calcul de la position relative
  const textLength = text.length;
  const relativePosition = firstIndex / textLength;
  
  // Détermination de la position
  if (relativePosition < 0.33) {
    return 'haut';
  } else if (relativePosition < 0.66) {
    return 'milieu';
  } else {
    return 'bas';
  }
}

/**
 * Extrait les sources web citées dans la réponse
 * @param {string} text - Texte de la réponse
 * @returns {Array} - Liste des sources trouvées
 */
function extractWebSources(text) {
  // Regex pour capturer les sources au format **(domain.com)**
  const sourcePattern = /\*\*\((.*?)\)\*\*/g;
  const sources = [];
  let match;
  
  while ((match = sourcePattern.exec(text)) !== null) {
    sources.push(match[1]);
  }
  
  return sources;
}

/**
 * Calcule le score de visibilité
 * @param {string} text - Texte de la réponse
 * @param {string} siteName - Nom du site
 * @param {string} siteUrl - URL du site
 * @param {string} position - Position de la citation
 * @returns {number} - Score de visibilité entre 0 et 1
 */
function calculateVisibilityScore(text, siteName, siteUrl, position) {
  // Si non visible, score = 0
  if (!position) return 0;
  
  // Score de base selon la position
  let score = 0;
  if (position === 'haut') {
    score = 1;
  } else if (position === 'milieu') {
    score = 0.7;
  } else if (position === 'bas') {
    score = 0.5;
  }
  
  // Ajustement selon le nombre d'occurrences
  const lowerText = text.toLowerCase();
  const lowerSiteName = siteName.toLowerCase();
  const lowerSiteUrl = siteUrl.toLowerCase();
  
  const siteNameOccurrences = (lowerText.match(new RegExp(lowerSiteName, 'g')) || []).length;
  const siteUrlOccurrences = (lowerText.match(new RegExp(lowerSiteUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  
  const totalOccurrences = siteNameOccurrences + siteUrlOccurrences;
  
  // Bonus pour les occurrences multiples (max +0.2)
  const occurrenceBonus = Math.min(0.2, (totalOccurrences - 1) * 0.05);
  
  // Score final (max 1)
  return Math.min(1, score + occurrenceBonus);
}

/**
 * Sauvegarde le résultat d'une analyse dans la base de données
 * @param {Object} runData - Données de l'analyse
 * @returns {Promise<Object>} - Données sauvegardées
 */
async function saveRunResult(runData) {
  try {
    // Assainir les données avant insertion pour éliminer les champs obsolètes
    const sanitizedData = {
      prompt_id: runData.prompt_id,
      project_id: runData.project_id,
      model: runData.model,
      prompt: runData.prompt,
      prompt_content: runData.prompt_content,
      full_response: runData.full_response,  // Contient maintenant uniquement le texte brut
      is_visible: runData.is_visible,
      citation_position: runData.citation_position,
      score: runData.score,
      web_sources: runData.web_sources || [],        // NOUVEAU: sources web
      search_enabled: runData.search_enabled || false // NOUVEAU: indicateur de recherche
      // Les champs obsolètes sont délibérément omis:
      // - response_raw
      // - full_text
      // - metadata
      // - status
      // - updated_at
    };
    
    const { error } = await supabase
      .from('runs')
      .insert(sanitizedData);
    
    if (error) {
      console.error('Erreur lors de la sauvegarde du résultat:', error);
      throw new Error(`Erreur de base de données: ${error.message}`);
    }
    
    return sanitizedData;
  } catch (error) {
    console.error('Erreur lors de la sauvegarde du résultat:', error);
    throw error;
  }
}

module.exports = { runLLMAnalysis };