require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { scrapeWebsite } = require('./scraper/scraper');
const { analyzeWithGPT } = require('./agents/gpt-analyzer');
const { saveProject, savePrompts, getProjectById } = require('./db/db-manager');
const { supabase } = require('./db/supabase-config');
const { generatePrompts } = require('./prompts/prompt-generator');
const { runLLMAnalysis, analyzeSinglePrompt } = require('./monitors/llm-monitor');
const { createLlmRawLogsTable } = require('./migrations/create_llm_raw_logs_table');
const { createCheckTableExistsFunction } = require('./migrations/create_check_table_exists_function');
const { createAnalysisRunsTable } = require('./migrations/create_analysis_runs_table');

// Map pour tracker les analyses LLM en cours par projet
const runningAnalyses = new Map();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Route pour le dashboard
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/dashboard/index.html'));
});

// Route pour l'analyse d'URL
app.post('/api/analyze', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ error: 'URL requise' });
    }
    
    console.log(`Analyse de l'URL: ${url}`);
    
    // Scrape du site web
    const scrapedData = await scrapeWebsite(url);
    
    // Analyse avec GPT-4
    const analysisResult = await analyzeWithGPT(scrapedData);
    
    // Sauvegarde dans Supabase
    const projectData = {
      url,
      description_courte: analysisResult.description_courte,
      description_longue: analysisResult.description_longue,
      features: analysisResult.features,
      persona: analysisResult.persona
    };
    
    // Sauvegarde du projet et récupération de l'ID
    const savedProject = await saveProject(projectData);
    
    // Ajout de l'ID du projet au résultat
    const result = {
      ...analysisResult,
      project_id: savedProject.id
    };
    
    console.log(`Projet sauvegardé avec l'ID: ${savedProject.id}`);
    
    res.json(result);
  } catch (error) {
    console.error('Erreur lors de l\'analyse:', error);
    res.status(500).json({ 
      error: 'Erreur lors de l\'analyse', 
      message: error.message 
    });
  }
});

// Route pour sauvegarder les prompts générés
app.post('/api/prompts', async (req, res) => {
  try {
    const { project_id, informationnels, transactionnels } = req.body;
    
    if (!project_id) {
      return res.status(400).json({ error: 'ID de projet requis' });
    }
    
    // Sauvegarde des prompts
    const result = await savePrompts(project_id, informationnels, transactionnels);
    
    res.json({ success: true, count: result.count });
  } catch (error) {
    console.error('Erreur lors de la sauvegarde des prompts:', error);
    res.status(500).json({ 
      error: 'Erreur lors de la sauvegarde des prompts', 
      message: error.message 
    });
  }
});

// Route pour mettre à jour un projet
app.put('/api/projects/:id', async (req, res) => {
  try {
    const projectId = req.params.id;
    const { description_courte, description_longue, features, persona } = req.body;
    
    if (!projectId) {
      return res.status(400).json({ error: 'ID de projet requis' });
    }
    
    // Mise à jour du projet dans Supabase
    const { data, error } = await supabase
      .from('projects')
      .update({
        description_courte,
        description_longue,
        features: Array.isArray(features) ? features : [],
        persona: persona || {}
      })
      .eq('id', projectId);
    
    if (error) {
      throw new Error(`Erreur de base de données: ${error.message}`);
    }
    
    res.json({ success: true, message: 'Projet mis à jour avec succès' });
  } catch (error) {
    console.error('Erreur lors de la mise à jour du projet:', error);
    res.status(500).json({ 
      error: 'Erreur lors de la mise à jour du projet', 
      message: error.message 
    });
  }
});

// Route pour générer des prompts à partir d'un projet
app.post('/api/projects/:id/generate-prompts', async (req, res) => {
  try {
    const projectId = req.params.id;
    
    if (!projectId) {
      return res.status(400).json({ error: 'ID de projet requis' });
    }
    
    // Récupération des données du projet
    const projectData = await getProjectById(projectId);
    
    if (!projectData) {
      return res.status(404).json({ error: 'Projet non trouvé' });
    }
    
    // Génération des prompts
    const generatedPrompts = await generatePrompts(projectData);
    
    // Sauvegarde des prompts générés dans la base de données
    await savePrompts(
      projectId, 
      generatedPrompts.informationnels, 
      generatedPrompts.transactionnels,
      generatedPrompts.marque || [],
      generatedPrompts.concurrentiel || []
    );
    
    console.log(`Sauvegarde de ${generatedPrompts.informationnels?.length || 0} prompts informationnels, ${generatedPrompts.transactionnels?.length || 0} prompts transactionnels, ${generatedPrompts.marque?.length || 0} prompts marque, ${generatedPrompts.concurrentiel?.length || 0} prompts concurrentiels`);
    
    // Retour des prompts générés
    res.json({
      success: true,
      project_id: projectId,
      prompts: generatedPrompts
    });
  } catch (error) {
    console.error('Erreur lors de la génération des prompts:', error);
    res.status(500).json({ 
      error: 'Erreur lors de la génération des prompts', 
      message: error.message 
    });
  }
});

// Route pour lancer l'analyse LLM pour un projet
app.post('/api/projects/:id/run-analysis', async (req, res) => {
  try {
    const projectId = req.params.id;
    console.log(`Lancement de l'analyse LLM pour le projet ${projectId} à ${new Date().toISOString()}`);
    
    // Vérifier si une analyse est déjà en cours pour ce projet
    if (runningAnalyses.has(projectId)) {
      console.warn(`Une analyse LLM est déjà en cours pour le projet ${projectId}`);
      return res.status(409).json({
        success: false,
        message: 'Une analyse est déjà en cours pour ce projet',
        code: 'ANALYSIS_IN_PROGRESS'
      });
    }
    
    // Marquer l'analyse comme en cours
    runningAnalyses.set(projectId, true);
    
    // Vérifier que le projet existe
    console.log(`Vérification de l'existence du projet ${projectId}...`);
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();
      
    if (projectError || !project) {
      console.error(`Projet ${projectId} non trouvé:`, projectError || 'Aucun projet retourné');
      return res.status(404).json({
        success: false,
        message: `Projet ${projectId} non trouvé`
      });
    }
    
    console.log(`Projet ${projectId} trouvé, vérification des prompts...`);
    
    // Vérifier qu'il y a des prompts pour ce projet
    const { data: prompts, error: promptsError } = await supabase
      .from('prompts')
      .select('id')
      .eq('project_id', projectId);
      
    if (promptsError) {
      console.error(`Erreur lors de la vérification des prompts:`, promptsError);
      return res.status(500).json({
        success: false,
        message: `Erreur lors de la vérification des prompts: ${promptsError.message}`
      });
    }
    
    if (!prompts || prompts.length === 0) {
      console.log(`Aucun prompt trouvé pour le projet ${projectId}`);
      return res.status(404).json({
        success: false,
        message: `Aucun prompt trouvé pour le projet ${projectId}`
      });
    }
    
    console.log(`${prompts.length} prompts trouvés pour le projet ${projectId}, lancement de l'analyse...`);
    console.log('👁️ DEBUG - Liste complete des prompts:', prompts.map(p => p.id));
    
    // Récupérer la liste des modèles à analyser depuis la requête ou utiliser les modèles par défaut
    const { models } = req.body || {};
    const modelsToAnalyze = models && Array.isArray(models) && models.length > 0 
      ? models 
      : ['gpt-4o-search-preview', 'sonar']; // Par défaut GPT-4o et Perplexity Sonar
      
    console.log(`Modèles d'analyse sélectionnés:`, modelsToAnalyze);
    
    // Ajouter un timeout pour éviter les requêtes qui tournent indéfiniment
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Timeout lors de l\'analyse LLM (120s)')), 120000); // Plus long pour multiple modèles
    });
    
    const analysisPromise = runLLMAnalysis(projectId, modelsToAnalyze);
    
    // Utiliser Promise.race pour limiter le temps d'exécution
    console.log(`Attente des résultats d'analyse pour le projet ${projectId}...`);
    const analysisResultsByModel = await Promise.race([analysisPromise, timeoutPromise]);
    console.log(`Analyse LLM terminée pour le projet ${projectId} avec ${Object.keys(analysisResultsByModel).length} modèles`);
    
    // Marquer l'analyse comme terminée
    runningAnalyses.delete(projectId);
    
    // Format à retourner à l'interface: organisé par modèle
    const formattedResultsByModel = {};
    
    // Traiter les résultats pour chaque modèle
    for (const modelName in analysisResultsByModel) {
      const modelResults = analysisResultsByModel[modelName];
      console.log(`Traitement des résultats pour le modèle ${modelName}: ${modelResults.runs?.length || 0} runs`);
      
      formattedResultsByModel[modelName] = {
        total: modelResults.total || 0,
        processed: modelResults.processed || 0,
        errors: modelResults.errors || 0,
        runs: []
      };
      
      // Vérifier et normaliser chaque run pour ce modèle
      if (modelResults.runs && Array.isArray(modelResults.runs)) {
        formattedResultsByModel[modelName].runs = modelResults.runs.map(run => {
          // Normaliser les champs selon la nouvelle structure
          const normalizedRun = {
            prompt_id: run.prompt_id || '',
            project_id: run.project_id || projectId,
            prompt: run.prompt || '',
            prompt_content: run.prompt_content || run.prompt || '',
            model: run.model || modelName, // Utiliser le nom du modèle courant
            is_visible: typeof run.is_visible === 'boolean' ? run.is_visible : false,
            citation_position: run.citation_position || 'unknown',
            score: Number(run.score) || Number(run.visibility_score) || 0,
            url_cited: run.url_cited || '',
            full_response: run.full_response || run.response_text || '',
            response_text: run.response_text || run.full_response || ''
          };
          
          return normalizedRun;
        });
      }
      
      console.log(`Résultats pour ${modelName}: ${formattedResultsByModel[modelName].runs.length} runs traités`);
    }
    
    // Afficher des statistiques générales sur tous les modèles
    const totalRuns = Object.values(formattedResultsByModel)
      .reduce((sum, modelResult) => sum + modelResult.runs.length, 0);
      
    console.log(`Résultats formatés: ${totalRuns} runs au total sur ${Object.keys(formattedResultsByModel).length} modèles`);
    
    // Afficher les IDs des prompts analysés pour chaque modèle
    for (const modelName in formattedResultsByModel) {
      console.log(`👁️ DEBUG - IDs des prompts analysés avec ${modelName}:`, 
        formattedResultsByModel[modelName].runs.map(r => r.prompt_id));
    }
    
    res.json(formattedResultsByModel);
  } catch (error) {
    console.error(`Erreur lors de l'analyse LLM: ${error.message}`);
    
    // Marquer l'analyse comme terminée même en cas d'erreur
    if (req.params.id) {
      runningAnalyses.delete(req.params.id);
    }
    
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Route pour sauvegarder les prompts d'un projet
app.post('/api/projects/:id/save-prompts', async (req, res) => {
  try {
    const projectId = req.params.id;
    const { prompts } = req.body; // Le frontend envoie { prompts: updatedPrompts }

    if (!prompts) {
      return res.status(400).json({ success: false, message: 'Données des prompts manquantes' });
    }

    console.log(`Tentative de sauvegarde des prompts pour le projet ID: ${projectId}`);
    // Déstructurer l'objet prompts pour correspondre aux arguments attendus par la fonction savePrompts
    const { informationnels, transactionnels, marque, concurrentiel } = prompts;
    await savePrompts(projectId, informationnels, transactionnels, marque, concurrentiel);

    res.json({ success: true, message: 'Prompts enregistrés avec succès' });
  } catch (error) {
    console.error(`Erreur lors de la sauvegarde des prompts pour le projet ID ${req.params.id}:`, error.message);
    res.status(500).json({
      success: false,
      message: error.message || 'Erreur interne du serveur lors de la sauvegarde des prompts.'
    });
  }
});


// Route pour la page d'accueil
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Démarrage du serveur

// Route pour analyser un prompt spécifique
app.post('/api/prompts/:id/analyze', async (req, res) => {
try {
  const promptId = req.params.id;
  
  if (!promptId) {
    return res.status(400).json({ error: 'ID du prompt requis' });
  }
  
  console.log(`Analyse du prompt: ${promptId}`);
  
  // Analyser le prompt
  const result = await analyzeSinglePrompt(promptId);
  
  return res.status(200).json({ success: true, result });
} catch (error) {
  console.error(`Erreur lors de l'analyse du prompt: ${error.message}`);
  return res.status(500).json({ error: error.message });
}
});

// Initialisation de la base de données
async function initDatabase() {
try {
  console.log('Initialisation de la base de données...');
  
  // Créer la fonction check_table_exists si elle n'existe pas
  await createCheckTableExistsFunction();
  
  // Créer la table llm_raw_logs si elle n'existe pas
  await createLlmRawLogsTable();
  
  // Créer la table runs si elle n'existe pas
  await createAnalysisRunsTable();
  
  console.log('Initialisation de la base de données terminée avec succès');
} catch (error) {
  console.error('Erreur lors de l\'initialisation de la base de données:', error);
}
  try {
    console.log('Initialisation de la base de données...');
    
    // Créer la fonction check_table_exists si elle n'existe pas
    await createCheckTableExistsFunction();
    
    // Créer la table llm_raw_logs si elle n'existe pas
    await createLlmRawLogsTable();
    
    // Créer la table runs si elle n'existe pas
    await createAnalysisRunsTable();
    
    console.log('Initialisation de la base de données terminée avec succès');
  } catch (error) {
    console.error('Erreur lors de l\'initialisation de la base de données:', error);
  }
}

app.listen(PORT, async () => {
  console.log(`Serveur démarré sur http://localhost:${PORT}`);
  
  // Initialiser la base de données
  await initDatabase();
});

