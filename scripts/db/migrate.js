#!/usr/bin/env node

/**
 * Script de migration de la base de données
 * Exécute toutes les migrations dans l'ordre
 */

const fs = require('fs').promises;
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Erreur: SUPABASE_URL et SUPABASE_KEY doivent être définis dans le fichier .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runMigrations() {
  try {
    console.log('Démarrage des migrations...');
    
    // Lire les fichiers de migration
    const migrationsDir = path.join(__dirname, '../../src/migrations');
    const files = await fs.readdir(migrationsDir);
    
    // Trier les fichiers par ordre alphabétique
    const migrationFiles = files
      .filter(file => file.endsWith('.js') && file !== 'README.md')
      .sort();
    
    console.log(`\n${migrationFiles.length} migration(s) trouvée(s)`);
    
    // Exécuter chaque migration
    for (const file of migrationFiles) {
      console.log(`\nExécution de la migration: ${file}`);
      const migration = require(path.join(migrationsDir, file));
      await migration.up(supabase);
      console.log(`✓ ${file} terminée`);
    }
    
    console.log('\n✅ Toutes les migrations ont été exécutées avec succès');
    process.exit(0);
    
  } catch (error) {
    console.error('\n❌ Erreur lors de l\'exécution des migrations:', error);
    process.exit(1);
  }
}

runMigrations();
