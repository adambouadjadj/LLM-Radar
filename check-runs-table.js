require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// URL et clé API Supabase
const SUPABASE_URL = 'https://yeppljeqwicrfnhkdnii.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY;

// Création du client Supabase
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function checkRunsTable() {
  try {
    console.log('Vérification de la structure de la table runs...');
    
    // Vérifier si la table runs existe
    const { data: tableExists, error: tableError } = await supabase
      .rpc('exec_sql', { 
        sql_query: "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'runs')"
      });
    
    if (tableError) {
      console.error('Erreur lors de la vérification de l\'existence de la table:', tableError);
      return;
    }
    
    if (!tableExists || !tableExists[0] || !tableExists[0].exists) {
      console.error('La table runs n\'existe pas!');
      return;
    }
    
    console.log('La table runs existe.');
    
    // Obtenir la structure de la table
    const { data: columns, error: columnsError } = await supabase
      .rpc('exec_sql', { 
        sql_query: "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'runs'"
      });
    
    if (columnsError) {
      console.error('Erreur lors de la récupération des colonnes:', columnsError);
      return;
    }
    
    console.log('Structure de la table runs:');
    console.log('---------------------------');
    console.log('Colonne\t\tType\t\tObligatoire');
    console.log('---------------------------');
    
    columns.forEach(col => {
      const required = col.is_nullable === 'NO' ? '✅' : '❌';
      console.log(`${col.column_name}\t\t${col.data_type}\t\t${required}`);
    });
    
    // Vérifier les entrées dans la table
    const { data: entries, error: entriesError } = await supabase
      .from('runs')
      .select('*')
      .limit(5);
    
    if (entriesError) {
      console.error('Erreur lors de la récupération des entrées:', entriesError);
      return;
    }
    
    console.log('\nNombre d\'entrées dans la table runs:', entries ? entries.length : 0);
    
    if (entries && entries.length > 0) {
      console.log('\nDernière entrée:');
      const lastEntry = entries[0];
      console.log(`ID: ${lastEntry.id}`);
      console.log(`Project ID: ${lastEntry.project_id}`);
      console.log(`Prompt ID: ${lastEntry.prompt_id}`);
      console.log(`Model: ${lastEntry.model}`);
      console.log(`Is Visible: ${lastEntry.is_visible}`);
      console.log(`Score: ${lastEntry.score}`);
      console.log(`Created At: ${lastEntry.created_at}`);
      console.log(`Full Response: ${lastEntry.full_response ? lastEntry.full_response.substring(0, 100) + '...' : 'Non défini'}`);
    } else {
      console.log('Aucune entrée trouvée dans la table runs.');
    }
    
  } catch (error) {
    console.error('Erreur lors de la vérification de la table runs:', error);
  }
}

checkRunsTable();
