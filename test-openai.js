require('dotenv').config();
const OpenAI = require('openai');

// Afficher la clé API (partiellement masquée)
const apiKey = process.env.OPENAI_API_KEY;
if (apiKey) {
  console.log(`Clé API trouvée: ${apiKey.substring(0, 7)}...${apiKey.substring(apiKey.length - 4)}`);
} else {
  console.error('Aucune clé API trouvée dans les variables d\'environnement');
  process.exit(1);
}

// Initialiser le client OpenAI
const openai = new OpenAI({
  apiKey: apiKey,
});

async function testOpenAI() {
  try {
    console.log('Envoi d\'une requête test à l\'API OpenAI...');
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { role: "user", content: "Dis bonjour en français" }
      ],
      max_tokens: 50
    });

    console.log('Réponse reçue:');
    console.log(completion.choices[0].message.content);
    console.log('\nDétails complets de la réponse:');
    console.log(JSON.stringify(completion, null, 2));
  } catch (error) {
    console.error('Erreur lors de l\'appel à l\'API OpenAI:');
    console.error(error);
  }
}

testOpenAI();
