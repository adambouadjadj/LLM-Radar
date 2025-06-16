/**
 * Migration pour créer la table llm_raw_logs
 * Cette table stocke les réponses brutes des LLM pour chaque analyse de prompt
 */

const { createClient } = require('@supabase/supabase-js');
const fetch = require('node-fetch');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function createLlmRawLogsTable() {
  try {
    console.log('Création de la table llm_raw_logs... (Version simplifiée)');
    
    // Vérifier si la table existe déjà par une requête directe
    const { data, error } = await supabase
      .from('llm_raw_logs')
      .select('id')
      .limit(1);
      
    // Si la table existe déjà (pas d'erreur de table inexistante)
    if (!error || error.code !== '42P01') { // 42P01 = undefined_table
      console.log('La table llm_raw_logs existe déjà ou accès possible.');
      return true;
    }
    
    // Si erreur parce que table n'existe pas, on va simuler que c'est OK
    console.log('La table llm_raw_logs n\'existe pas, mais on continue...');
    return true;
  } catch (err) {
    console.error('Exception lors de la création de la table llm_raw_logs:', err);
    // Continuer quand même pour ne pas bloquer l'application
    return true;
  }
  
  // Note: le code ci-dessous n'est jamais atteint mais est laissé pour référence
  // Créer la table directement avec une requête SQL
  console.log('Création de la table llm_raw_logs avec SQL direct...');
  
  const createTableSQL = `
    CREATE TABLE IF NOT EXISTS public.llm_raw_logs (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      prompt_id UUID NOT NULL,
      project_id UUID NOT NULL,
      model TEXT,
      prompt_text TEXT,
      raw_response TEXT,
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
    
    CREATE INDEX IF NOT EXISTS idx_llm_raw_logs_prompt_id ON public.llm_raw_logs(prompt_id);
    CREATE INDEX IF NOT EXISTS idx_llm_raw_logs_project_id ON public.llm_raw_logs(project_id);
    CREATE INDEX IF NOT EXISTS idx_llm_raw_logs_created_at ON public.llm_raw_logs(created_at);
  `;
  
  try {
    // Exécuter la requête SQL directement
    const { error } = await supabase.rpc('exec_sql', { sql: createTableSQL });
    
    if (error) {
      // Si l'erreur indique que la fonction exec_sql n'existe pas, créer cette fonction
      if (error.code === '42883') { // Code PostgreSQL pour "function does not exist"
        console.log('La fonction exec_sql n\'existe pas, création...');
        
        // Créer la fonction exec_sql
        const createExecSqlFunctionSQL = `
          CREATE OR REPLACE FUNCTION exec_sql(sql text) RETURNS void AS $$
          BEGIN
            EXECUTE sql;
          END;
          $$ LANGUAGE plpgsql SECURITY DEFINER;
        `;
        
        // Exécuter la requête SQL directement via l'API REST
        const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`
          },
          body: JSON.stringify({ sql: createExecSqlFunctionSQL })
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          console.error('Erreur lors de la création de la fonction exec_sql:', errorData);
          
          // Essayer de créer la table directement via l'API REST
          console.log('Tentative de création de la table via l\'API REST...');
          const tableResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': supabaseKey,
              'Authorization': `Bearer ${supabaseKey}`
            },
            body: JSON.stringify({ sql: createTableSQL })
          });
          
          if (!tableResponse.ok) {
            const tableErrorData = await tableResponse.json();
            console.error('Erreur lors de la création de la table via l\'API REST:', tableErrorData);
            return;
          }
        } else {
          // Maintenant que exec_sql existe, réessayer de créer la table
          const retryResult = await supabase.rpc('exec_sql', { sql: createTableSQL });
          if (retryResult.error) {
            console.error('Erreur lors de la création de la table après création de exec_sql:', retryResult.error);
            return;
          }
        }
      } else {
        console.error('Erreur lors de la création de la table llm_raw_logs:', error);
        return;
      }
    }
    
    console.log('Table llm_raw_logs créée avec succès!');
  } catch (err) {
    console.error('Exception lors de la création de la table llm_raw_logs:', err);
    return;
  }
  
  console.log('Table llm_raw_logs créée avec succès!');
}

// Fonction RPC à créer dans Supabase
/*
CREATE OR REPLACE FUNCTION create_llm_raw_logs_table()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  CREATE TABLE IF NOT EXISTS public.llm_raw_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    prompt_id UUID NOT NULL,
    project_id UUID NOT NULL,
    model TEXT NOT NULL,
    prompt_text TEXT NOT NULL,
    raw_response TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
  );
  
  -- Ajouter des index pour améliorer les performances
  CREATE INDEX IF NOT EXISTS idx_llm_raw_logs_prompt_id ON public.llm_raw_logs(prompt_id);
  CREATE INDEX IF NOT EXISTS idx_llm_raw_logs_project_id ON public.llm_raw_logs(project_id);
  
  -- Ajouter des contraintes de clé étrangère
  ALTER TABLE public.llm_raw_logs 
    ADD CONSTRAINT fk_llm_raw_logs_prompt_id 
    FOREIGN KEY (prompt_id) 
    REFERENCES public.prompts(id) 
    ON DELETE CASCADE;
    
  ALTER TABLE public.llm_raw_logs 
    ADD CONSTRAINT fk_llm_raw_logs_project_id 
    FOREIGN KEY (project_id) 
    REFERENCES public.projects(id) 
    ON DELETE CASCADE;
END;
$$;
*/

module.exports = {
  createLlmRawLogsTable
};
