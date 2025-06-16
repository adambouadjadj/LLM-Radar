const logger = require('../utils/logger'); // Assurez-vous que le chemin est correct

/**
 * Middleware global de gestion des erreurs.
 * Ce middleware doit être enregistré APRÈS toutes les autres routes et middlewares.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Log l'erreur (vous pouvez enrichir ce log avec plus de détails)
  logger.error({
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    body: req.body, // Attention à ne pas logger des données sensibles
    params: req.params,
    query: req.query
  });

  // Déterminer le statut HTTP
  // Si l'erreur a un statut défini (par exemple, une erreur personnalisée), l'utiliser.
  // Sinon, utiliser 500 (Internal Server Error) par défaut.
  const statusCode = err.statusCode || err.status || 500;

  // Construire la réponse d'erreur
  const errorResponse = {
    success: false,
    message: err.message || 'Une erreur interne est survenue.',
  };

  // En production, ne pas exposer les détails de la stack trace au client
  if (process.env.NODE_ENV !== 'production' && err.stack) {
    errorResponse.stack = err.stack;
  }

  // Ajouter des détails supplémentaires si disponibles et pertinents
  if (err.details) {
    errorResponse.details = err.details;
  }
  if (err.code) {
    errorResponse.code = err.code;
  }

  res.status(statusCode).json(errorResponse);
}

module.exports = errorHandler;
