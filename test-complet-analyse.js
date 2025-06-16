require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const { analyzeSinglePrompt } = require('./src/monitors/llm-monitor');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Fonction pour tester l'analyse d'un prompt
async function testAnalyseComplete() {
  try {
    console.log('=== TEST COMPLET D\'ANALYSE LLM ===');
    
    // 1. Créer un nouveau projet de test
    console.log('Création d\'un projet de test...');
    const projectData = {
      name: `Projet Test ${new Date().toISOString()}`,
      description: "Projet créé pour tester l'analyse LLM",
      created_at: new Date().toISOString()
    };
    
    const { data: newProject, error: projectError } = await supabase
      .from('projects')
      .insert(projectData)
      .select();
    
    if (projectError) {
      console.error('Erreur lors de la création du projet:', projectError);
      return;
    }
    
    const project = newProject[0];
    console.log(`Projet créé avec succès: ${project.id} - ${project.name}`);
    
    // 2. Créer un prompt de test avec du contenu valide
    console.log('Création d\'un prompt de test avec contenu valide...');
    const promptData = {
      project_id: project.id,
      content: "Voici un prompt de test avec du contenu valide pour l'analyse LLM. Ce texte contient des informations qui devraient être analysées correctement par le modèle GPT-4. Il est important de noter que ce prompt est créé spécifiquement pour tester la fonctionnalité d'analyse LLM dans PromptWatch FR.",
      name: "Prompt Test Valide",
      created_at: new Date().toISOString()
    };
    
    const { data: newPrompt, error: promptError } = await supabase
      .from('prompts')
      .insert(promptData)
      .select();
    
    if (promptError) {
      console.error('Erreur lors de la création du prompt:', promptError);
      return;
    }
    
    const prompt = newPrompt[0];
    console.log(`Prompt créé avec succès: ${prompt.id}`);
    console.log(`Contenu du prompt: ${prompt.content.substring(0, 50)}...`);
    
    // 3. Tester l'analyse du prompt
    console.log(`\nTest d'analyse sur le prompt ${prompt.id}...`);
    
    try {
      const result = await analyzeSinglePrompt(prompt.id, project.id, prompt.content);
      console.log('Résultat de l\'analyse:', result);
      
      // 4. Vérifier que l'analyse a été insérée dans la base de données
      console.log('\nVérification de l\'insertion en base de données...');
      const { data: runs, error: runsError } = await supabase
        .from('runs')
        .select('*')
        .eq('prompt_id', prompt.id);
      
      if (runsError) {
        console.error('Erreur lors de la vérification des runs:', runsError);
      } else if (!runs || runs.length === 0) {
        console.log('Aucun run trouvé pour ce prompt dans la base de données.');
      } else {
        console.log(`${runs.length} run(s) trouvé(s) pour ce prompt:`);
        console.log(JSON.stringify(runs, null, 2));
      }
    } catch (analysisError) {
      console.error('Erreur lors de l\'analyse du prompt:', analysisError);
    }
    
    console.log('\n=== TEST TERMINÉ ===');
  } catch (error) {
    console.error('Erreur lors du test complet d\'analyse:', error);
  }
}

// Exécuter le test
testAnalyseComplete();
