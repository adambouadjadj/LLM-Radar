const fs = require('fs');
const path = require('path');
const { OpenAI } = require('openai');

// Initialisation du client OpenAI avec la clé API
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});



/**
 * Analyse le contenu scrapé avec GPT-4 en utilisant le prompt système
 * @param {string} scrapedText - Le texte scrapé du site web
 * @returns {object} - L'objet JSON analysé
 */
async function analyzeWithGPT(scrapedText) {
  try {
    console.log('Démarrage de l\'analyse GPT...');
    
    // Lecture du prompt système depuis le fichier .llm
    const systemPrompt = fs.readFileSync(
      path.join(__dirname, '../llm/gpt-analysis-prompt.llm'),
      'utf8'
    );
    
    // Log du contenu exact envoyé à GPT-4
    console.log('\n=== CONTENU EXACT ENVOYÉ À GPT-4 ===');
    console.log('=== PROMPT SYSTÈME ===');
    console.log(systemPrompt);
    console.log('\n=== MESSAGE UTILISATEUR ===');
    console.log(scrapedText);
    console.log('===============================\n');
    
    // Appel à l'API OpenAI
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: scrapedText }
      ],
      temperature: 0.7,
      max_tokens: 1000
    });
    
    // Extraction de la réponse
    const gptResponse = response.choices[0].message.content;
    
    // Log de la réponse brute reçue
    console.log('\n=== RÉPONSE BRUTE REÇUE DE GPT-4 ===');
    console.log(gptResponse);
    console.log('====================================\n');
    
    console.log('Réponse GPT reçue');
    
    // Parsing du JSON
    try {
      // Extraction du JSON si la réponse contient du texte supplémentaire
      const jsonMatch = gptResponse.match(/({[\s\S]*})/);
      const jsonString = jsonMatch ? jsonMatch[0] : gptResponse;
      
      const parsedResult = JSON.parse(jsonString);
      return parsedResult;
    } catch (parseError) {
      console.error('Erreur de parsing JSON:', parseError);
      console.log('Réponse brute:', gptResponse);
      throw new Error('Impossible de parser la réponse JSON de GPT');
    }
  } catch (error) {
    console.error('Erreur lors de l\'analyse GPT:', error);
    throw new Error(`Erreur d'analyse GPT: ${error.message}`);
  }
}

module.exports = { analyzeWithGPT };

