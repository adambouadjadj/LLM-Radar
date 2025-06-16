require('dotenv').config();
const fetch = require('node-fetch');

// Fonction pour tester l'API d'analyse LLM
async function testAnalysisAPI() {
  try {
    console.log('=== TEST API ANALYSE LLM ===');
    
    // Récupérer la liste des projets
    console.log('Récupération de la liste des projets...');
    const projectsResponse = await fetch('http://localhost:3000/api/projects');
    const projects = await projectsResponse.json();
    
    if (!projects || projects.length === 0) {
      console.log('Aucun projet trouvé. Veuillez créer un projet d\'abord.');
      return;
    }
    
    console.log(`${projects.length} projets trouvés:`);
    projects.forEach((project, index) => {
      console.log(`${index + 1}. ${project.id} - ${project.name || 'Sans nom'}`);
    });
    
    // Utiliser le premier projet pour le test
    const projectId = projects[0].id;
    console.log(`\nTest d'analyse LLM pour le projet ${projectId}...`);
    
    // Appeler l'API d'analyse LLM
    console.log('Appel de l\'API d\'analyse LLM...');
    const analysisResponse = await fetch(`http://localhost:3000/api/projects/${projectId}/run-analysis`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    // Afficher le statut de la réponse
    console.log(`Statut de la réponse: ${analysisResponse.status} ${analysisResponse.statusText}`);
    
    // Récupérer le corps de la réponse
    const responseText = await analysisResponse.text();
    console.log('Réponse brute:', responseText);
    
    try {
      // Essayer de parser la réponse comme du JSON
      const analysisResults = JSON.parse(responseText);
      console.log('Résultats d\'analyse:', JSON.stringify(analysisResults, null, 2));
      
      // Vérifier si les résultats contiennent des runs
      if (analysisResults.runs) {
        console.log(`${analysisResults.runs.length} runs trouvés dans les résultats.`);
      } else {
        console.log('Aucun run trouvé dans les résultats.');
      }
    } catch (parseError) {
      console.error('Erreur lors du parsing de la réponse JSON:', parseError);
    }
    
    console.log('\n=== TEST TERMINÉ ===');
  } catch (error) {
    console.error('Erreur lors du test de l\'API:', error);
  }
}

// Exécuter le test
testAnalysisAPI();
