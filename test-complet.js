require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const OpenAI = require('openai');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Configuration OpenAI
const apiKey = process.env.OPENAI_API_KEY;
const openai = new OpenAI({
  apiKey: apiKey,
});

// Vérification des configurations
console.log('=== VÉRIFICATION DES CONFIGURATIONS ===');
console.log(`Supabase URL: ${supabaseUrl ? '✓ Configurée' : '❌ Non configurée'}`);
console.log(`Supabase Key: ${supabaseKey ? '✓ Configurée' : '❌ Non configurée'}`);
console.log(`OpenAI API Key: ${apiKey ? '✓ Configurée' : '❌ Non configurée'}`);

async function testOpenAI() {
  console.log('\n=== TEST DE L\'API OPENAI ===');
  try {
    console.log('Envoi d\'une requête test à l\'API OpenAI...');
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { role: "user", content: "Analyse ce prompt et retourne un JSON avec les champs: cited (boolean), position (string), score (number de 0 à 10)" }
      ],
      max_tokens: 150
    });

    const response = completion.choices[0].message.content;
    console.log('Réponse reçue:', response);
    
    try {
      // Tenter de parser la réponse en JSON
      const jsonResponse = JSON.parse(response);
      console.log('Parsing JSON réussi:', jsonResponse);
      return jsonResponse;
    } catch (parseError) {
      console.error('Erreur de parsing JSON:', parseError);
      return null;
    }
  } catch (error) {
    console.error('Erreur lors de l\'appel à l\'API OpenAI:', error);
    return null;
  }
}

async function testSupabaseInsert(data) {
  console.log('\n=== TEST D\'INSERTION DANS SUPABASE ===');
  
  if (!data) {
    console.log('Aucune donnée à insérer, création de données de test');
    data = {
      cited: false,
      position: "none",
      score: 5
    };
  }
  
  // Créer un enregistrement de test avec la nouvelle structure de table
  const testRecord = {
    project_id: 'test-project',
    prompt_id: 'test-prompt-' + Date.now(),
    model: 'gpt-3.5-turbo',
    is_visible: data.cited || false,  // now using is_visible instead of cited
    citation_position: data.position || 'none', // now using citation_position instead of position
    score: data.score || 0,
    full_response: JSON.stringify(data),  // now using full_response instead of response_raw
    prompt: 'Test prompt content', // new field
    response_text: JSON.stringify(data) // new field to replace response_raw
  };
  
  console.log('Tentative de création de la table runs si elle n\'existe pas...');
  try {
    // Essayer de créer la table runs avec la nouvelle structure
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS runs (
        id SERIAL PRIMARY KEY,
        project_id TEXT NOT NULL,
        prompt_id TEXT NOT NULL,
        model TEXT NOT NULL,
        is_visible BOOLEAN DEFAULT false,         -- renamed from cited
        citation_position TEXT,                   -- renamed from position
        score INTEGER DEFAULT 0,
        url_cited TEXT,
        prompt TEXT,                              -- nouveau champ
        prompt_content TEXT,                      -- nouveau champ
        full_response TEXT,                       -- nouveau champ qui remplace response_raw
        response_text TEXT,                       -- nouveau champ
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        -- colonnes supprimées: response_raw, full_text, metadata, status, updated_at
      );
    `;
    
    // Exécuter la requête SQL via l'API rpc de Supabase si disponible
    try {
      await supabase.rpc('exec_sql', { sql: createTableSQL });
      console.log('Table runs créée ou vérifiée avec succès via RPC');
    } catch (rpcError) {
      console.log('RPC non disponible, tentative d\'insertion directe');
    }
  } catch (tableError) {
    console.error('Erreur lors de la création de la table:', tableError);
  }
  
  console.log('Tentative d\'insertion dans la table runs:', testRecord);
  try {
    const { data: insertedData, error: insertError } = await supabase
      .from('runs')
      .insert(testRecord);
    
    if (insertError) {
      console.error('Erreur lors de l\'insertion:', insertError);
    } else {
      console.log('Insertion réussie!');
    }
    
    // Vérifier si l'insertion a fonctionné en récupérant les données
    console.log('Vérification des données insérées...');
    const { data: retrievedData, error: retrieveError } = await supabase
      .from('runs')
      .select('*')
      .eq('prompt_id', testRecord.prompt_id);
    
    if (retrieveError) {
      console.error('Erreur lors de la récupération des données:', retrieveError);
    } else {
      console.log('Données récupérées:', retrievedData);
    }
  } catch (error) {
    console.error('Erreur lors de l\'opération Supabase:', error);
  }
}

async function runTests() {
  const openaiResult = await testOpenAI();
  await testSupabaseInsert(openaiResult);
  console.log('\n=== TESTS TERMINÉS ===');
}

runTests();
