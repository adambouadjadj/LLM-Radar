/**
 * Module contenant les fonctions utilitaires communes
 */

// Créer le namespace global pour les utilitaires
window.AppUtils = {};

/**
 * Affiche un message d'erreur
 * @param {string} message - Message d'erreur à afficher
 * @param {string} containerId - ID du conteneur où afficher l'erreur
 */
window.AppUtils.showError = function(message, containerId = 'error-message') {
  const errorContainer = document.getElementById(containerId);
  if (errorContainer) {
    errorContainer.textContent = message;
    errorContainer.classList.remove('d-none');
  } else {
    console.error(`Élément d'erreur avec ID '${containerId}' non trouvé`);
  }
};

/**
 * Masque un message d'erreur
 * @param {string} containerId - ID du conteneur où masquer l'erreur
 */
window.AppUtils.hideError = function(containerId = 'error-message') {
  const errorContainer = document.getElementById(containerId);
  if (errorContainer) {
    errorContainer.classList.add('d-none');
  } else {
    console.error(`Élément d'erreur avec ID '${containerId}' non trouvé`);
  }
};

/**
 * Affiche un indicateur de chargement
 * @param {string} containerId - ID du conteneur de chargement
 */
window.AppUtils.showLoading = function(containerId = 'loading') {
  const loadingContainer = document.getElementById(containerId);
  if (loadingContainer) {
    loadingContainer.classList.remove('d-none');
  } else {
    console.error(`Élément de chargement avec ID '${containerId}' non trouvé`);
  }
};

/**
 * Masque un indicateur de chargement
 * @param {string} containerId - ID du conteneur de chargement
 */
window.AppUtils.hideLoading = function(containerId = 'loading') {
  const loadingContainer = document.getElementById(containerId);
  if (loadingContainer) {
    loadingContainer.classList.add('d-none');
  } else {
    console.error(`Élément de chargement avec ID '${containerId}' non trouvé`);
  }
};

/**
 * Fonction pour effectuer des requêtes fetch avec timeout
 * @param {string} url - URL de la requête
 * @param {Object} options - Options pour fetch
 * @param {number} timeout - Délai avant timeout en ms
 * @returns {Promise} - Promesse de la requête
 */
window.AppUtils.fetchWithTimeout = async function(url, options = {}, timeout = 30000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  
  options.signal = controller.signal;
  
  try {
    const response = await fetch(url, options);
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    if (error.name === 'AbortError') {
      throw new Error('La requête a pris trop de temps et a été annulée.');
    }
    throw error;
  }
};
