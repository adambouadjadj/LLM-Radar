/**
 * Module pour la gestion des analyses LLM
 */

// Créer le namespace global pour la gestion des analyses LLM
window.AppLLMAnalysis = {};

// Éléments DOM privés au module
window.AppLLMAnalysis._elements = {
  runAnalysisBtn: null,
  analysisLoading: null,
  analysisError: null,
  analysisResults: null
};

// Flag pour éviter les appels multiples simultanés
window.AppLLMAnalysis._isAnalysisRunning = false;

/**
 * Affiche l'indicateur de chargement pour l'analyse
 */
window.AppLLMAnalysis._showAnalysisLoading = function() {
  const elements = this._elements;
  if (elements.analysisLoading) {
    elements.analysisLoading.classList.remove('d-none');
  }
  if (elements.runAnalysisBtn) {
    elements.runAnalysisBtn.disabled = true;
    elements.runAnalysisBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Analyse en cours...';
  }
};

/**
 * Masque l'indicateur de chargement pour l'analyse
 */
window.AppLLMAnalysis._hideAnalysisLoading = function() {
  const elements = this._elements;
  if (elements.analysisLoading) {
    elements.analysisLoading.classList.add('d-none');
  }
  if (elements.runAnalysisBtn) {
    elements.runAnalysisBtn.disabled = false;
    elements.runAnalysisBtn.innerHTML = 'Lancer l\'analyse LLM';
  }
};

/**
 * Affiche un message d'erreur spécifique à l'analyse
 * @param {string} message - Message d'erreur à afficher
 */
window.AppLLMAnalysis._showAnalysisError = function(message) {
  const elements = this._elements;
  if (elements.analysisError) {
    elements.analysisError.textContent = message;
    elements.analysisError.classList.remove('d-none');
  } else {
    console.error('Message d\'erreur:', message);
  }
};

/**
 * Masque le message d'erreur de l'analyse
 */
window.AppLLMAnalysis._hideAnalysisError = function() {
  const elements = this._elements;
  if (elements.analysisError) {
    elements.analysisError.textContent = '';
    elements.analysisError.classList.add('d-none');
  }
};

/**
 * Lance l'analyse LLM pour les prompts générés
 */
window.AppLLMAnalysis.runLLMAnalysis = async function() {
  // Protection contre les appels multiples simultanés
  if (this._isAnalysisRunning) {
    console.warn('Une analyse LLM est déjà en cours. Veuillez patienter.');
    return Promise.reject(new Error('Analyse déjà en cours'));
  }
  
  const projectId = window.appState?.currentProjectId;
  
  if (!projectId) {
    this._showAnalysisError('Aucun projet sélectionné. Veuillez d\'abord créer ou sélectionner un projet.');
    return Promise.reject(new Error('Aucun projet sélectionné'));
  }
  
  // Récupérer les prompts sélectionnés
  // Note: Dans une future version, nous implémenterons la sélection des prompts
  // Pour l'instant, nous utilisons tous les prompts générés dans l'appState
  const generatedPrompts = window.appState.generatedPrompts;
  if (!generatedPrompts || !generatedPrompts.informationnels || !generatedPrompts.transactionnels) {
    this._showAnalysisError('Aucun prompt disponible. Veuillez d\'abord générer des prompts.');
    return Promise.reject(new Error('Aucun prompt disponible'));
  }
  
  // Préparer la liste des prompts à analyser
  const selectedPrompts = [];
  
  // Ajouter les prompts informationnels
  generatedPrompts.informationnels.forEach(prompt => {
    selectedPrompts.push({
      id: prompt.id,
      content: prompt.content
    });
  });
  
  // Ajouter les prompts transactionnels
  generatedPrompts.transactionnels.forEach(prompt => {
    selectedPrompts.push({
      id: prompt.id,
      content: prompt.content
    });
  });

  if (selectedPrompts.length === 0) {
    this._showAnalysisError('Aucun prompt sélectionné pour l\'analyse');
    return Promise.reject(new Error('Aucun prompt sélectionné'));
  }

  this._hideAnalysisError();
  this._showAnalysisLoading();
  
  // Activer le flag d'analyse en cours
  this._isAnalysisRunning = true;
  
  try {
    // Construire la requête
    const requestBody = {
      prompts: selectedPrompts
    };

    console.log(`Envoi de la demande d'analyse LLM pour ${selectedPrompts.length} prompts...`);

    // Appel API avec timeout étendu (car l'analyse peut prendre du temps)
    const response = await window.AppUtils.fetchWithTimeout(
      `/api/projects/${projectId}/run-analysis`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      },
      120000 // 2 minutes timeout
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`${response.status}: ${errorText}`);
    }

    const resultsByModel = await response.json();
    console.log('Résultats d\'analyse par modèle reçus:', resultsByModel);

    // Stocker les résultats dans l'état global (utiliser analysisResults au pluriel pour la cohérence)
    window.appState.analysisResults = resultsByModel;
    console.log('Résultats stockés dans window.appState.analysisResults:', window.appState.analysisResults);

    // S'assurer que le conteneur d'analyse est bien visible
    const analysisResults = document.getElementById('analysis-results');
    if (analysisResults) {
      analysisResults.classList.remove('d-none');
      console.log('Conteneur des résultats d\'analyse rendu visible');
    } else {
      console.error('Conteneur des résultats d\'analyse introuvable');
    }

    // Afficher les résultats
    // Note: Comme results-display.js n'a pas encore été converti, nous utilisons la référence globale
    if (window.AppResultsDisplay && typeof window.AppResultsDisplay.displayAnalysisResults === 'function') {
      console.log('Appel de la fonction displayAnalysisResults avec les résultats');
      window.AppResultsDisplay.displayAnalysisResults(resultsByModel);
      window.AppResultsDisplay.highlightAnalysisResults();
    } else {
      console.error('Les fonctions d\'affichage des résultats ne sont pas disponibles');
    }
    
  } catch (error) {
    console.error('Erreur lors de l\'analyse LLM:', error);
    
    let errorMessage = 'Une erreur est survenue lors de l\'analyse LLM.';
    
    if (error.message.includes('404')) {
      errorMessage = "Ressource introuvable. Vérifiez que le projet existe toujours dans la base de données.";
    } else if (error.message.includes('500')) {
      errorMessage = "Erreur interne du serveur. Vérifiez les logs du serveur pour plus de détails.";
    } else if (error.message.includes('annulée')) {
      errorMessage = "L'analyse a pris trop de temps et a été annulée. Essayez avec moins de prompts ou contactez l'administrateur.";
    } else {
      errorMessage = `Erreur lors de l'analyse LLM: ${error.message}`;
    }
    
    this._showAnalysisError(errorMessage);
  } finally {
    // Désactiver le flag d'analyse en cours, même en cas d'erreur
    this._isAnalysisRunning = false;
    this._hideAnalysisLoading();
  }
};

/**
 * Initialise le module d'analyse LLM
 */
window.AppLLMAnalysis.setupLLMAnalysis = function() {
  try {
    // Récupérer les éléments DOM
    const runAnalysisBtn = document.getElementById('run-analysis-btn');
    const analysisLoading = document.getElementById('analysis-loading');
    const analysisError = document.getElementById('analysis-error');
    const analysisResults = document.getElementById('analysis-results');
    
    // Vérifier la disponibilité des éléments DOM essentiels
    if (!runAnalysisBtn || !analysisLoading || !analysisError || !analysisResults) {
      console.warn('Certains éléments DOM pour l\'analyse LLM ne sont pas encore disponibles.');
      console.log('Éléments LLM: ', {
        runAnalysisBtn: runAnalysisBtn ? 'ok' : 'manquant',
        analysisLoading: analysisLoading ? 'ok' : 'manquant',
        analysisError: analysisError ? 'ok' : 'manquant',
        analysisResults: analysisResults ? 'ok' : 'manquant'
      });
      
      // L'initialisation sera complétée ultérieurement quand les éléments seront disponibles
      return false;
    }
    
    // Stocker les références aux éléments DOM dans l'objet
    window.AppLLMAnalysis._elements = {
      runAnalysisBtn,
      analysisLoading,
      analysisError,
      analysisResults
    };
    
    // Gestion du clic sur le bouton d'analyse
    runAnalysisBtn.addEventListener('click', window.AppLLMAnalysis.runLLMAnalysis.bind(window.AppLLMAnalysis));
    
    console.log('Module d\'analyse LLM initialisé avec succès');
    return true;
  } catch (error) {
    console.error('Erreur lors de l\'initialisation du module d\'analyse LLM:', error);
    return false;
  }
};

// L'initialisation automatique est désactivée pour permettre à app.js de contrôler le timing
// L'initialisation sera faite par app.js quand tout le DOM sera chargé
