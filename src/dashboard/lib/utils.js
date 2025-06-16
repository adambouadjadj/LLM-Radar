/**
 * Utilitaires pour les composants shadcn/ui
 */

// Fonction pour combiner des classes CSS
function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

module.exports = {
  cn
};
