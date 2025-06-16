const fs = require('fs');
const path = require('path');
const { OpenAI } = require('openai');
require('dotenv').config();

// Initialisation de l'API OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/**
 * Génère des prompts conversationnels à partir des données d'un projet
 * @param {Object} projectData - Données du projet
 * @returns {Promise<Object>} - Prompts générés (informationnels et transactionnels)
 */
async function generatePrompts(projectData) {
  try {
    // Lecture du prompt système
    const systemPrompt = fs.readFileSync(
      path.join(__dirname, '../llm/prompt-generator.llm'),
      'utf8'
    );

    // Préparation des données pour le prompt
    const userPrompt = JSON.stringify({
      description_courte: projectData.description_courte,
      description_longue: projectData.description_longue,
      features: projectData.features,
      persona: projectData.persona
    });

    console.log('Génération de prompts pour:', projectData.description_courte);

    // Appel à l'API OpenAI avec format de réponse JSON forcé
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7,
      response_format: { type: "json_object" } // Force une réponse au format JSON
    });

    // Récupération et parsing de la réponse
    const responseContent = response.choices[0].message.content;
    console.log('Réponse brute de GPT:', responseContent);

    // Nettoyage de la réponse pour enlever les balises ```json et ``` si présentes
    // et tout texte avant ou après le JSON
    let cleanedResponse = responseContent.trim();
    
    // Recherche du premier { et du dernier } pour extraire uniquement le JSON
    const firstBrace = cleanedResponse.indexOf('{');
    const lastBrace = cleanedResponse.lastIndexOf('}');
    
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleanedResponse = cleanedResponse.substring(firstBrace, lastBrace + 1);
    } else {
      // Si on ne trouve pas de structure JSON, on essaie quand même d'enlever les balises markdown
      cleanedResponse = cleanedResponse.replace(/^```json\s*/, '').replace(/```$/, '');
    }
    
    console.log('Réponse nettoyée:', cleanedResponse);
    
    // Tentative de parsing JSON
    try {
      const parsedResponse = JSON.parse(cleanedResponse);
      
      // Vérification de la structure attendue pour les types de base
      if (!parsedResponse.informationnels || !parsedResponse.transactionnels) {
        throw new Error('Structure de réponse invalide - types de base manquants');
      }
      
      // Retourner tous les types de prompts, avec des tableaux vides par défaut pour les nouveaux types
      return {
        informationnels: parsedResponse.informationnels,
        transactionnels: parsedResponse.transactionnels,
        marque: parsedResponse.marque || [],
        concurrentiel: parsedResponse.concurrentiel || []
      };
    } catch (parseError) {
      console.error('Erreur de parsing JSON:', parseError);
      
      // Tentative de récupération manuelle des prompts si le format JSON est incorrect
      const infoMatch = responseContent.match(/informationnels"?\s*:\s*\[([\s\S]*?)\]/);
      const transacMatch = responseContent.match(/transactionnels"?\s*:\s*\[([\s\S]*?)\]/);
      const marqueMatch = responseContent.match(/marque"?\s*:\s*\[([\s\S]*?)\]/);
      const concurrentielMatch = responseContent.match(/concurrentiel"?\s*:\s*\[([\s\S]*?)\]/);
      
      const informationnels = infoMatch ? 
        extractPromptsFromString(infoMatch[1]) : [];
      
      const transactionnels = transacMatch ? 
        extractPromptsFromString(transacMatch[1]) : [];
        
      const marque = marqueMatch ? 
        extractPromptsFromString(marqueMatch[1]) : [];
        
      const concurrentiel = concurrentielMatch ? 
        extractPromptsFromString(concurrentielMatch[1]) : [];
      
      return { informationnels, transactionnels, marque, concurrentiel };
    }
  } catch (error) {
    console.error('Erreur lors de la génération des prompts:', error);
    throw error;
  }
}

/**
 * Extrait les prompts d'une chaîne de caractères mal formatée
 * @param {string} str - Chaîne contenant les prompts
 * @returns {Array} - Liste des prompts
 */
function extractPromptsFromString(str) {
  // Recherche des chaînes entre guillemets
  const matches = str.match(/"([^"]*)"/g) || [];
  return matches.map(match => match.replace(/"/g, '').trim());
}

module.exports = { generatePrompts };

