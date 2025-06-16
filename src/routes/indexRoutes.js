const express = require('express');
const { getIndexPage } = require('../controllers/indexController');

const router = express.Router();

// Route pour la page d'accueil
router.get('/', getIndexPage);

module.exports = router;
