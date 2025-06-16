require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTableStructure() {
  try {
    // Vérifier la structure de la table runs
    console.log('Vérification de la structure de la table runs...');
    
    const { data, error } = await supabase
      .rpc('exec_sql', { 
        sql_query: `
          SELECT column_name, data_type, is_nullable
          FROM information_schema.columns
          WHERE table_name = 'runs' AND table_schema = 'public'
          ORDER BY ordinal_position;
        `
      });
      
    if (error) {
      console.error('Erreur lors de la vérification de la structure de la table:', error);
      
      // Essayer une autre approche si exec_sql n'est pas disponible
      console.log('Tentative alternative: récupérer un enregistrement pour voir les colonnes...');
      
      const { data: sampleData, error: sampleError } = await supabase
        .from('runs')
        .select('*')
        .limit(1);
        
      if (sampleError) {
        console.error('Erreur lors de la récupération d\'un échantillon:', sampleError);
      } else if (sampleData && sampleData.length > 0) {
        console.log('Colonnes disponibles dans la table runs:');
        console.log(Object.keys(sampleData[0]));
      } else {
        console.log('La table runs est vide ou n\'existe pas.');
      }
    } else {
      console.log('Structure de la table runs:');
      console.log(data);
    }
  } catch (error) {
    console.error('Erreur:', error);
  }
}

// Exécuter la fonction
checkTableStructure();
