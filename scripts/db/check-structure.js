#!/usr/bin/env node

/**
 * Vérifie la structure de la base de données
 */

const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Erreur: SUPABASE_URL et SUPABASE_KEY doivent être définis dans le fichier .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTableStructure() {
  try {
    console.log('Vérification de la structure de la base de données...\n');
    
    // Vérifier la table 'projects'
    await checkTable('projects', [
      'id', 'created_at', 'name', 'url', 'description', 'status'
    ]);
    
    // Vérifier la table 'prompts'
    await checkTable('prompts', [
      'id', 'created_at', 'project_id', 'type', 'prompt', 'is_active'
    ]);
    
    // Vérifier la table 'runs'
    await checkTable('runs', [
      'id', 'created_at', 'prompt_id', 'project_id', 'prompt_content',
      'is_visible', 'citation_position', 'score', 'model', 'full_response'
    ]);
    
    console.log('\n✅ Vérification terminée avec succès');
    process.exit(0);
    
  } catch (error) {
    console.error('\n❌ Erreur lors de la vérification de la structure:', error);
    process.exit(1);
  }
}

async function checkTable(tableName, expectedColumns) {
  try {
    console.log(`Vérification de la table '${tableName}'...`);
    
    // Récupérer les colonnes de la table
    const { data: columns, error } = await supabase
      .rpc('get_table_columns', { table_name: tableName });
    
    if (error) throw error;
    
    const columnNames = columns.map(col => col.column_name);
    console.log(`  Colonnes trouvées: ${columnNames.join(', ')}`);
    
    // Vérifier les colonnes manquantes
    const missingColumns = expectedColumns.filter(col => !columnNames.includes(col));
    
    if (missingColumns.length > 0) {
      console.warn(`  ⚠️  Colonnes manquantes: ${missingColumns.join(', ')}`);
    } else {
      console.log('  ✓ Toutes les colonnes attendues sont présentes');
    }
    
  } catch (error) {
    console.error(`  ❌ Erreur lors de la vérification de la table '${tableName}':`, error.message);
    throw error;
  }
}

// Ajouter la fonction RPC si elle n'existe pas
async function createCheckTableFunction() {
  const { data, error } = await supabase.rpc('get_table_columns', {
    table_name: 'pg_tables' // Table système pour tester
  });
  
  if (error && error.code === '42883') { // Fonction non trouvée
    console.log('Création de la fonction get_table_columns...');
    
    const { error: createError } = await supabase.rpc('create_or_replace_get_table_columns');
    if (createError) throw createError;
    
    console.log('Fonction get_table_columns créée avec succès');
  }
}

// Exécuter la vérification
(async () => {
  await createCheckTableFunction();
  await checkTableStructure();
})();
