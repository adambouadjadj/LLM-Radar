require('dotenv').config();
const SWEAnalyzer = require('../src/agents/swe-analyzer');

// Exemple de code à analyser
const sampleCode = `
function calculateTotal(items) {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    total += items[i].price * items[i].quantity;
  }
  return total;
}

// Exemple d'utilisation
const cart = [
  { id: 1, name: 'Laptop', price: 999.99, quantity: 1 },
  { id: 2, name: 'Mouse', price: 29.99, quantity: 2 },
  { id: 3, name: 'Keyboard', price: 59.99, quantity: 1 }
];

const total = calculateTotal(cart);
console.log('Total:', total);
`;

async function testSWEAnalyzer() {
  try {
    // Vérifier que la clé API est définie
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('La variable d\'environnement ANTHROPIC_API_KEY doit être définie');
    }

    console.log('Initialisation de l\'analyseur SWE-1...');
    const analyzer = new SWEAnalyzer(process.env.ANTHROPIC_API_KEY);
    
    console.log('Analyse du code...');
    const result = await analyzer.analyze({
      prompt: sampleCode,
      context: 'Ce code est une fonction de calcul de panier d\'achat',
      options: {
        instructions: 'Analyser la qualité du code et suggérer des améliorations',
        language: 'javascript'
      }
    });
    
    console.log('\n=== Résultats de l\'analyse ===');
    console.log('Analyse:', result.analysis);
    
    if (result.issues && result.issues.length > 0) {
      console.log('\nProblèmes identifiés:');
      result.issues.forEach((issue, i) => {
        console.log(`${i + 1}. ${issue}`);
      });
    }
    
    if (result.suggestions && result.suggestions.length > 0) {
      console.log('\nSuggestions d\'amélioration:');
      result.suggestions.forEach((suggestion, i) => {
        console.log(`${i + 1}. ${suggestion}`);
      });
    }
    
    if (result.qualityScore !== null) {
      console.log(`\nScore de qualité: ${result.qualityScore}/100`);
    }
    
  } catch (error) {
    console.error('Erreur lors du test de l\'analyseur SWE-1:', error.message);
    if (error.response) {
      console.error('Détails de l\'erreur:', error.response.data);
    }
  }
}

// Exécuter le test
testSWEAnalyzer();
