require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const { runLLMAnalysis } = require('./src/monitors/llm-monitor');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Fonction pour déboguer l'analyse LLM
async function debugLLMAnalysis() {
  try {
    console.log('=== DÉBOGAGE ANALYSE LLM ===');
    
    // 1. Récupérer tous les projets
    console.log('Récupération des projets...');
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('*');
    
    if (projectsError) {
      console.error('Erreur lors de la récupération des projets:', projectsError);
      return;
    }
    
    if (!projects || projects.length === 0) {
      console.log('Aucun projet trouvé. Création d\'un projet de test...');
      
      // Créer un projet de test
      const { data: newProject, error: newProjectError } = await supabase
        .from('projects')
        .insert({
          name: `Projet Test ${new Date().toISOString()}`,
          description: "Projet créé pour déboguer l'analyse LLM"
        })
        .select();
      
      if (newProjectError) {
        console.error('Erreur lors de la création du projet:', newProjectError);
        return;
      }
      
      console.log(`Projet créé: ${newProject[0].id}`);
      
      // Créer un prompt de test
      const { data: newPrompt, error: newPromptError } = await supabase
        .from('prompts')
        .insert({
          project_id: newProject[0].id,
          content: "Ceci est un prompt de test pour l'analyse LLM.",
          name: "Test Prompt"
        })
        .select();
      
      if (newPromptError) {
        console.error('Erreur lors de la création du prompt:', newPromptError);
        return;
      }
      
      console.log(`Prompt créé: ${newPrompt[0].id}`);
      
      // Utiliser le nouveau projet pour l'analyse
      await testAnalysisForProject(newProject[0].id);
    } else {
      // Utiliser le premier projet existant
      const project = projects[0];
      console.log(`Utilisation du projet existant: ${project.id}`);
      
      // Vérifier si le projet a des prompts
      const { data: prompts, error: promptsError } = await supabase
        .from('prompts')
        .select('*')
        .eq('project_id', project.id);
      
      if (promptsError) {
        console.error('Erreur lors de la récupération des prompts:', promptsError);
        return;
      }
      
      if (!prompts || prompts.length === 0) {
        console.log(`Aucun prompt trouvé pour le projet ${project.id}. Création d'un prompt de test...`);
        
        // Créer un prompt de test
        const { data: newPrompt, error: newPromptError } = await supabase
          .from('prompts')
          .insert({
            project_id: project.id,
            content: "Ceci est un prompt de test pour l'analyse LLM.",
            name: "Test Prompt"
          })
          .select();
        
        if (newPromptError) {
          console.error('Erreur lors de la création du prompt:', newPromptError);
          return;
        }
        
        console.log(`Prompt créé: ${newPrompt[0].id}`);
      } else {
        console.log(`${prompts.length} prompts trouvés pour le projet ${project.id}`);
      }
      
      // Tester l'analyse pour ce projet
      await testAnalysisForProject(project.id);
    }
  } catch (error) {
    console.error('Erreur lors du débogage:', error);
  }
}

// Fonction pour tester l'analyse LLM pour un projet spécifique
async function testAnalysisForProject(projectId) {
  console.log(`\nTest d'analyse LLM pour le projet ${projectId}...`);
  
  try {
    // Exécuter l'analyse LLM
    console.log('Exécution de runLLMAnalysis...');
    const results = await runLLMAnalysis(projectId);
    
    console.log('Résultats de l\'analyse:', results);
    
    // Vérifier les résultats dans la base de données
    console.log('\nVérification des résultats dans la base de données...');
    const { data: runs, error: runsError } = await supabase
      .from('runs')
      .select('*')
      .eq('project_id', projectId);
    
    if (runsError) {
      console.error('Erreur lors de la récupération des runs:', runsError);
    } else if (!runs || runs.length === 0) {
      console.log('Aucun run trouvé dans la base de données pour ce projet.');
    } else {
      console.log(`${runs.length} run(s) trouvé(s) dans la base de données:`);
      console.log(JSON.stringify(runs[0], null, 2)); // Afficher seulement le premier run pour éviter trop de logs
    }
  } catch (error) {
    console.error('Erreur lors de l\'analyse:', error);
  }
}

// Exécuter le débogage
debugLLMAnalysis().then(() => {
  console.log('\n=== DÉBOGAGE TERMINÉ ===');
});
