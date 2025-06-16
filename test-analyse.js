require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const { analyzeSinglePrompt, runLLMAnalysis } = require('./src/monitors/llm-monitor');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Fonction pour tester l'analyse d'un prompt
async function testAnalyse() {
  try {
    console.log('=== TEST D\'ANALYSE LLM ===');
    
    // Récupérer un projet existant
    console.log('Récupération d\'un projet existant...');
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('*')
      .limit(1);
    
    if (projectsError || !projects || projects.length === 0) {
      console.error('Erreur ou aucun projet trouvé:', projectsError || 'Aucun projet');
      return;
    }
    
    const project = projects[0];
    console.log(`Projet trouvé: ${project.id} - ${project.name}`);
    
    // Récupérer un prompt de ce projet
    console.log(`Récupération d'un prompt du projet ${project.id}...`);
    const { data: prompts, error: promptsError } = await supabase
      .from('prompts')
      .select('*')
      .eq('project_id', project.id)
      .limit(1);
    
    if (promptsError || !prompts || prompts.length === 0) {
      console.error('Erreur ou aucun prompt trouvé:', promptsError || 'Aucun prompt');
      
      // Créer un prompt de test si nécessaire
      console.log('Création d\'un prompt de test...');
      const testPrompt = {
        project_id: project.id,
        content: "Ceci est un prompt de test pour l'analyse LLM. Il contient des informations importantes qui devraient être analysées correctement.",
        name: "Test Prompt",
        created_at: new Date().toISOString()
      };
      
      const { data: newPrompt, error: newPromptError } = await supabase
        .from('prompts')
        .insert(testPrompt)
        .select();
      
      if (newPromptError) {
        console.error('Erreur lors de la création du prompt de test:', newPromptError);
        return;
      }
      
      console.log('Prompt de test créé:', newPrompt[0]);
      
      // Utiliser le nouveau prompt
      const prompt = newPrompt[0];
      console.log(`Test d'analyse sur le prompt ${prompt.id}...`);
      
      // Tester l'analyse d'un seul prompt
      const result = await analyzeSinglePrompt(prompt.id, project.id, prompt.content);
      console.log('Résultat de l\'analyse:', result);
    } else {
      const prompt = prompts[0];
      console.log(`Prompt trouvé: ${prompt.id}`);
      console.log(`Test d'analyse sur le prompt ${prompt.id}...`);
      
      // Tester l'analyse d'un seul prompt
      const result = await analyzeSinglePrompt(prompt.id, project.id, prompt.content);
      console.log('Résultat de l\'analyse:', result);
    }
    
    console.log('\n=== TEST TERMINÉ ===');
  } catch (error) {
    console.error('Erreur lors du test d\'analyse:', error);
  }
}

// Exécuter le test
testAnalyse();
