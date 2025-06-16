require('dotenv').config();
const { runLLMAnalysis } = require('./src/monitors/llm-monitor');
const { createClient } = require('@supabase/supabase-js');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

console.log('Initialisation de la connexion Supabase...');

async function debugAnalysis() {
  try {
    // Remplacez par l'ID de votre projet
    const projectId = process.argv[2];
    
    if (!projectId) {
      console.error('Usage: node debug-analysis.js PROJECT_ID');
      process.exit(1);
    }
    
    // Récupérer les informations du projet
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();
    
    if (projectError) {
      console.error(`Erreur lors de la récupération du projet: ${projectError.message}`);
      process.exit(1);
    }
    
    if (!project) {
      console.error(`Projet avec ID ${projectId} non trouvé`);
      process.exit(1);
    }
    
    console.log(`Projet: ${project.site_name} (ID: ${projectId})`);
    
    // Récupérer les prompts du projet
    const { data: prompts, error: promptsError } = await supabase
      .from('prompts')
      .select('*')
      .eq('project_id', projectId);
    
    if (promptsError) {
      console.error(`Erreur lors de la récupération des prompts: ${promptsError.message}`);
      process.exit(1);
    }
    
    console.log(`Nombre de prompts trouvés: ${prompts.length}`);
    prompts.forEach((prompt, index) => {
      console.log(`\n--- Prompt ${index + 1} ---`);
      console.log(`ID: ${prompt.id}`);
      console.log(`Contenu: ${prompt.content.substring(0, 100)}...`);
    });
    
    console.log(`\nLancement de l'analyse pour le projet ${projectId}...`);
    
    // Exécuter l'analyse
    const results = await runLLMAnalysis(projectId);
    
    console.log('=== RÉSULTATS DE L\'ANALYSE ===');
    console.log(`Total: ${results.total}`);
    console.log(`Traités: ${results.processed}`);
    console.log(`Erreurs: ${results.errors}`);
    console.log('Runs:');
    
    if (results.runs && results.runs.length > 0) {
      results.runs.forEach((run, index) => {
        console.log(`\n--- Run ${index + 1} ---`);
        console.log(`ID: ${run.id}`);
        console.log(`Visible: ${run.is_visible}`);
        console.log(`Position: ${run.citation_position}`);
        console.log(`Score: ${run.score}`);
        console.log(`URL citée: ${run.url_cited || 'Aucune'}`);
        console.log(`Aperçu du prompt: ${run.prompt_preview}`);
        console.log(`Aperçu de la réponse: ${run.full_response ? run.full_response.substring(0, 100) + '...' : 'Aucune'}`);
      });
    } else {
      console.log('Aucun résultat d\'analyse disponible');
    }
    
  } catch (error) {
    console.error('Erreur lors du débogage:', error);
  }
}

debugAnalysis();
