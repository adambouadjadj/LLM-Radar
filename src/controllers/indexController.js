const path = require('path');

/**
 * @desc    Sert la page d'accueil (index.html)
 * @route   GET /
 * @access  Public
 */
function getIndexPage(req, res) {
  // Utiliser path.join pour construire le chemin absolu vers index.html
  // __dirname ici pointera vers src/controllers, donc il faut remonter d'un niveau pour aller à src,
  // puis encore un pour aller à la racine du projet, et enfin descendre dans public.
  const indexPath = path.join(__dirname, '..', '..', 'public', 'index.html');
  res.sendFile(indexPath);
}

module.exports = {
  getIndexPage,
};
