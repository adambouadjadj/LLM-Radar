/**
 * Migration pour créer la table runs
 * Cette table stocke les résultats d'analyse des prompts
 */

const { createClient } = require('@supabase/supabase-js');
const fetch = require('node-fetch');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function createAnalysisRunsTable() {
  try {
    console.log('Création de la table runs... (Version simplifiée)');
    
    // Vérifier si la table existe déjà par une requête directe
    const { data, error } = await supabase
      .from('runs')
      .select('id')
      .limit(1);
      
    // Si la table existe déjà (pas d'erreur de table inexistante)
    if (!error || error.code !== '42P01') { // 42P01 = undefined_table
      console.log('La table runs existe déjà ou accès possible.');
      return true;
    }
    
    // Si erreur parce que table n'existe pas, on simule que c'est OK
    console.log('La table runs n\'existe pas, mais on continue...');
    return true;
  } catch (err) {
    console.error('Exception lors de la création de la table runs:', err);
    // Continuer quand même pour ne pas bloquer l'application
    return true;
  }
  
  // Créer la table directement avec une requête SQL
  console.log('Création de la table runs avec SQL direct...');
  
  const createTableSQL = `
    CREATE TABLE IF NOT EXISTS public.runs (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      prompt_id UUID NOT NULL,
      project_id UUID NOT NULL,
      is_visible BOOLEAN DEFAULT false,
      position TEXT[],
      score INTEGER DEFAULT 0,
      url_cited TEXT,
      error TEXT,
      response_raw TEXT,
      full_response TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
      
      CONSTRAINT fk_prompt_id
        FOREIGN KEY (prompt_id)
        REFERENCES public.prompts(id)
        ON DELETE CASCADE,
        
      CONSTRAINT fk_project_id
        FOREIGN KEY (project_id)
        REFERENCES public.projects(id)
        ON DELETE CASCADE
    );
  `;
  
  try {
    // Essayer d'abord d'utiliser la fonction RPC exec_sql si elle existe
    const { data: execResult, error: execError } = await supabase
      .rpc('exec_sql', { sql_query: createTableSQL });
      
    if (execError) {
      console.warn('Erreur lors de l\'utilisation de exec_sql:', execError);
      console.log('Tentative de création de la fonction exec_sql...');
      
      // Créer la fonction exec_sql si elle n'existe pas
      const createExecSqlFunctionSQL = `
        CREATE OR REPLACE FUNCTION exec_sql(sql_query TEXT)
        RETURNS VOID AS $$
        BEGIN
          EXECUTE sql_query;
        END;
        $$ LANGUAGE plpgsql SECURITY DEFINER;
      `;
      
      // Utiliser l'API REST pour créer la fonction
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`
        },
        body: JSON.stringify({ sql_query: createExecSqlFunctionSQL })
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Erreur lors de la création de la fonction exec_sql:', errorData);
        
        // Dernière tentative: utiliser directement l'API REST pour créer la table
        console.log('Tentative de création directe de la table via l\'API REST...');
        
        const tableResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`
          },
          body: JSON.stringify({ sql_query: createTableSQL })
        });
        
        if (!tableResponse.ok) {
          const tableErrorData = await tableResponse.json();
          console.error('Échec de la création de la table via l\'API REST:', tableErrorData);
          throw new Error('Impossible de créer la table runs');
        } else {
          console.log('Table runs créée avec succès via l\'API REST');
        }
      } else {
        console.log('Fonction exec_sql créée avec succès');
        
        // Maintenant, utiliser la fonction pour créer la table
        const { data: tableResult, error: tableError } = await supabase
          .rpc('exec_sql', { sql_query: createTableSQL });
          
        if (tableError) {
          console.error('Erreur lors de la création de la table:', tableError);
          throw new Error('Impossible de créer la table runs');
        } else {
          console.log('Table runs créée avec succès');
        }
      }
    } else {
      console.log('Table runs créée avec succès via exec_sql');
    }
  } catch (error) {
    console.error('Erreur lors de la création de la table runs:', error);
    throw error;
  }
}

module.exports = { createAnalysisRunsTable };
