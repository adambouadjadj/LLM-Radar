const express = require('express');
const {
  saveGeneratedPrompts,
  analyzeSpecificPrompt,
} = require('../controllers/promptController');

const router = express.Router();

// Route pour sauvegarder les prompts générés
router.post('/', saveGeneratedPrompts);

// Route pour analyser un prompt spécifique
router.post('/:id/analyze', analyzeSpecificPrompt);

module.exports = router;
