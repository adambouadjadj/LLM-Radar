const express = require('express');
const {
  updateProject,
  generateProjectPrompts,
  runProjectLLMAnalysis,
} = require('../controllers/projectController');

const router = express.Router();

// Route pour mettre à jour un projet
router.put('/:id', updateProject);

// Route pour générer des prompts à partir d'un projet
router.post('/:id/generate-prompts', generateProjectPrompts);

// Route pour lancer l'analyse LLM pour un projet
router.post('/:id/run-analysis', runProjectLLMAnalysis);

module.exports = router;
