const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

// URL et clé API Supabase
const SUPABASE_URL = 'https://yeppljeqwicrfnhkdnii.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY;

// Création du client Supabase
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

module.exports = { supabase };
