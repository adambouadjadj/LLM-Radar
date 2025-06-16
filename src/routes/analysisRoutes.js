const express = require('express');
const { analyzeUrl } = require('../controllers/analysisController');

const router = express.Router();

// Route pour l'analyse d'URL
router.post('/', analyzeUrl);

module.exports = router;
