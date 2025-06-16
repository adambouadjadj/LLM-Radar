require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function removeDuplicateColumn() {
  try {
    console.log('Début de la migration pour supprimer la colonne redondante...');
    
    // 1. Copier les données de response_raw vers full_response si nécessaire
    console.log('Copie des données de response_raw vers full_response...');
    const { data: updateData, error: updateError } = await supabase
      .rpc('exec_sql', { 
        sql_query: `
          UPDATE public.runs 
          SET full_response = response_raw 
          WHERE full_response IS NULL AND response_raw IS NOT NULL;
        `
      });
      
    if (updateError) {
      console.error('Erreur lors de la copie des données:', updateError);
    } else {
      console.log('Données copiées avec succès');
    }
    
    // 2. Supprimer la colonne response_raw
    console.log('Suppression de la colonne response_raw...');
    const { data: dropData, error: dropError } = await supabase
      .rpc('exec_sql', { 
        sql_query: `
          ALTER TABLE public.runs DROP COLUMN IF EXISTS response_raw;
        `
      });
      
    if (dropError) {
      console.error('Erreur lors de la suppression de la colonne:', dropError);
    } else {
      console.log('Colonne response_raw supprimée avec succès');
    }
    
    console.log('Migration terminée');
  } catch (error) {
    console.error('Erreur:', error);
  }
}

// Exécuter la fonction
removeDuplicateColumn();
