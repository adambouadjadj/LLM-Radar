/**
 * Module de gestion de la navigation entre les étapes (stepper)
 */

// Créer le namespace global pour le stepper
window.AppStepper = {};

// Variable pour stocker une référence au callback de génération de prompts
window.AppStepper._generatePromptsCallback = null;

/**
 * Navigue vers une étape spécifique
 * @param {number} stepNumber - Numéro de l'étape à afficher
 */
window.AppStepper.goToStep = function(stepNumber) {
  // Récupérer les éléments DOM
  const steps = document.querySelectorAll('.step');
  const stepContents = document.querySelectorAll('.step-content');
  
  // Masquer toutes les étapes
  stepContents.forEach(content => content.classList.add('d-none'));
  
  // Réinitialiser le drapeau d'analyse auto si on n'est pas à l'étape 4 ou si on quitte l'étape 4
  if (stepNumber !== 4 && window.appState) {
    window.appState.llmAnalysisRunForCurrentStep4View = false;
  }
  
  // Afficher l'étape demandée
  const currentStepElement = document.getElementById(`step-${stepNumber}`);
  currentStepElement.classList.remove('d-none');
  
  // Les actions spécifiques à l'étape 3 sont gérées plus bas dans la fonction
  
  // Mettre à jour le stepper
  steps.forEach((step, index) => {
    if (index + 1 < stepNumber) {
      // Étapes précédentes (complétées)
      step.classList.remove('active');
      step.classList.add('completed');
    } else if (index + 1 === stepNumber) {
      // Étape actuelle
      step.classList.add('active');
      step.classList.remove('completed');
    } else {
      // Étapes suivantes (non complétées)
      step.classList.remove('active');
      step.classList.remove('completed');
    }
  });
  
  // Si on passe à l'étape 3 et qu'il y a des prompts générés, les afficher
  if (stepNumber === 3) {
    console.log('%c === INSPECTION COMPLÈTE DE L\'\u00c9TAPE 3 ===', 'background: #ff0000; color: white; font-size: 16px; font-weight: bold;');
    console.log('Visibilité actuelle des étapes:', {
      'étape 1': !document.getElementById('step-1').classList.contains('d-none') ? 'visible' : 'cachée',
      'étape 2': !document.getElementById('step-2').classList.contains('d-none') ? 'visible' : 'cachée', 
      'étape 3': !document.getElementById('step-3').classList.contains('d-none') ? 'visible' : 'cachée',
      'étape 4': !document.getElementById('step-4').classList.contains('d-none') ? 'visible' : 'cachée'
    });
    
    // Inspection complète du DOM pour l'étape 3
    console.log('Inspection de l\'\u00e9tape 3:', document.getElementById('step-3'));
    console.log('Structure HTML de l\'\u00e9tape 3:', document.getElementById('step-3').innerHTML);
    
    // Vérifier la structure interne
    const promptsSection = document.getElementById('prompts-section');
    console.log('Inspection du conteneur parent (prompts-section):', promptsSection);
    if (promptsSection) {
      console.log('Contenu HTML du conteneur parent:', promptsSection.innerHTML);
    }
    
    // Vérifier la présence du conteneur global de prompts
    console.log('Recherche du conteneur de prompts (all-prompts-container)...');
    const promptsContainer = document.getElementById('all-prompts-container');
    
    if (!promptsContainer) {
      console.error("ERREUR CRITIQUE: Le conteneur 'all-prompts-container' est introuvable dans le DOM");
      console.log('Structure du DOM pour l\'\u00e9tape 3:', document.getElementById('step-3').innerHTML);
      return false;
    } else {
      console.log("Conteneur de prompts trouvé:", promptsContainer);
    }
    
    // Vérifier l'état global
    console.log('Vérification de window.appState:', window.appState ? 'existe' : 'n\'existe pas');
    console.log('Contenu de window.appState:', window.appState);
    
    // Vérifier s'il existe des prompts générés dans l'état global
    if (window.appState && window.appState.generatedPrompts) {
      console.log('Prompts trouvés dans l\'\u00e9tat global:', {
        'informationnels': (window.appState.generatedPrompts.informationnels || []).length + ' prompts',
        'transactionnels': (window.appState.generatedPrompts.transactionnels || []).length + ' prompts',
        'marque': (window.appState.generatedPrompts.marque || []).length + ' prompts',
        'concurrentiel': (window.appState.generatedPrompts.concurrentiel || []).length + ' prompts'
      });
      
      // Vérifier la disponibilité de la fonction d'affichage
      console.log('Vérification de AppPromptsManager:', {
        'module existe': !!window.AppPromptsManager,
        'fonction displayPrompts existe': window.AppPromptsManager && typeof window.AppPromptsManager.displayPrompts === 'function'
      });
      
      // Essayer d'afficher les prompts générés avec un petit délai pour s'assurer que le DOM est prêt
      try {
        if (window.AppPromptsManager && window.AppPromptsManager.displayPrompts) {
          console.log('Planification de l\'affichage des prompts avec un délai de 100ms...');
          setTimeout(() => {
            console.log('Appel de la fonction displayPrompts avec les prompts :', window.appState.generatedPrompts);
            window.AppPromptsManager.displayPrompts(window.appState.generatedPrompts);
            console.log('Fonction displayPrompts terminée');
            
            // Vérifier si le conteneur a été rempli (après affichage)
            setTimeout(() => {
              console.log('Contenu du conteneur après affichage:', {
                'HTML': promptsContainer.innerHTML,
                'nombre d\'enfants': promptsContainer.childNodes.length
              });
            }, 100);
          }, 100); // Délai de 100ms pour s'assurer que le DOM est bien prêt
        } else {
          console.error('ERREUR CRITIQUE: La fonction displayPrompts n\'est pas disponible!');
        }
      } catch (error) {
        console.error('ERREUR CRITIQUE lors de l\'affichage des prompts:', error);
      }
    } else {
      console.warn('ATTENTION: Aucun prompt généré disponible pour affichage, vérifiez generatePrompts');
      console.log('Structure de window.appState:', window.appState);
    }
    console.log('========== FIN TRAITEMENT ÉTAPE 3 ==========');
    // Ne pas ajouter de message supplémentaire, ils sont déjà gérés ailleurs
    if (window.appState.pendingSuccessMessage) {
      // Nettoyer le message en attente sans l'afficher
      delete window.appState.pendingSuccessMessage;
    }
  }
  
  // Gestion spécifique pour l'étape 4 (affichage des résultats d'analyse uniquement)
  if (stepNumber === 4) {
    console.log('%c === INSPECTION COMPLÈTE DE L\'\u00c9TAPE 4 ===', 'background: #ff5500; color: white; font-size: 16px; font-weight: bold;');
    console.log('Visibilité actuelle de l\'\u00e9tape 4:', !document.getElementById('step-4').classList.contains('d-none') ? 'visible' : 'cachée');
    
    // Vérifier si des résultats d'analyse sont disponibles
    if (window.appState && window.appState.analysisResults) {
      console.log('Résultats d\'analyse disponibles:', window.appState.analysisResults);
      
      // Vérifier si le conteneur des résultats est présent
      const analysisResults = document.getElementById('analysis-results');
      if (analysisResults) {
        // Rendre visible le conteneur des résultats
        analysisResults.classList.remove('d-none');
        console.log('Conteneur des résultats d\'analyse rendu visible');
        
        // Afficher les résultats s'ils ne sont pas déjà affichés
        if (window.AppResultsDisplay && typeof window.AppResultsDisplay.displayAnalysisResults === 'function') {
          console.log('Appel de la fonction displayAnalysisResults pour afficher les résultats');
          window.AppResultsDisplay.displayAnalysisResults(window.appState.analysisResults);
          window.AppResultsDisplay.highlightAnalysisResults();
        } else {
          console.error('Module AppResultsDisplay non disponible');
        }
      } else {
        console.error('Conteneur des résultats d\'analyse introuvable');
      }
    } else {
      console.warn('Aucun résultat d\'analyse disponible dans window.appState.analysisResults');
    }
    
    // Initialisation du module d'analyse LLM (sans lancer d'analyse automatique)
    console.log('Initialisation du module d\'analyse LLM pour l\'étape 4');
    if (window.AppLLMAnalysis && typeof window.AppLLMAnalysis.setupLLMAnalysis === 'function') {
      if (!window.AppLLMAnalysis._elements || !window.AppLLMAnalysis._elements.runAnalysisBtn) {
        console.log('Tentative d\'initialisation tardive des éléments DOM pour l\'analyse LLM.');
        window.AppLLMAnalysis.setupLLMAnalysis();
      }
    }
    
    // SUPPRESSION DE L'APPEL AUTOMATIQUE À runLLMAnalysis
    // L'analyse LLM ne sera lancée que lorsque l'utilisateur clique sur le bouton à l'étape 3
    console.log('Aucune analyse LLM automatique à l\'étape 4 - l\'utilisateur doit la lancer manuellement à l\'étape 3');
  }
  
  // Sauvegarder l'étape courante dans le localStorage
  localStorage.setItem('currentStep', stepNumber);
};

/**
 * Réinitialise l'application et retourne à l'étape 1
 */
window.AppStepper.resetApplication = function() {
  if (confirm('Voulez-vous vraiment recommencer l\'analyse ? Toutes les données non sauvegardées seront perdues.')) {
    // Réinitialiser les formulaires et les conteneurs
    document.getElementById('url-form').reset();
    document.getElementById('edit-form').reset();
    
    // Vider le conteneur de prompts
    const promptsContainer = document.getElementById('all-prompts-container');
    if (promptsContainer) {
      promptsContainer.innerHTML = '';
    }
    
    // Vider le conteneur de fonctionnalités s'il existe
    const featuresContainer = document.getElementById('features-container');
    if (featuresContainer) {
      featuresContainer.innerHTML = '';
    }
    
    // Masquer les messages d'erreur et les résultats
    document.getElementById('error-message').classList.add('d-none');
    document.getElementById('analysis-error').classList.add('d-none');
    document.getElementById('analysis-results').classList.add('d-none');
    
    // Réinitialiser l'état global
    window.appState.currentProjectId = null;
    window.appState.analysisResult = null;
    window.appState.generatedPrompts = null;
    window.appState.normalizedRunsByModel = {};
    
    // Nettoyer le localStorage
    localStorage.removeItem('currentProjectId');
    localStorage.removeItem('currentStep');
    
    // Retourner à l'étape 1
    window.AppStepper.goToStep(1);
    
    // Afficher un message de confirmation
    alert('L\'analyse a été réinitialisée avec succès.');
  }
};

/**
 * Initialise le stepper
 * @param {Function} generatePromptsFunc - Callback pour la fonction de génération de prompts
 */
window.AppStepper.setupStepper = function(generatePromptsFunc) {
  // Stocker la référence au callback de génération de prompts
  window.AppStepper._generatePromptsCallback = generatePromptsFunc;
  
  // Récupérer les boutons de navigation
  const nextButtons = document.querySelectorAll('.next-step');
  const prevButtons = document.querySelectorAll('.prev-step');
  const restartBtn = document.getElementById('restart-btn');
  
  // Événements pour les boutons suivant/précédent
  nextButtons.forEach(button => {
    button.addEventListener('click', async () => {
      const nextStep = parseInt(button.dataset.next);
      console.log(`Bouton Suivant cliqué, étape cible: ${nextStep}`);
      
      // Si on est à l'étape 2 et qu'on passe à l'étape 3, générer les prompts d'abord
      if (button.closest('#nav-step-2') && nextStep === 3) {
        console.log('Navigation de l\'\u00e9tape 2 à l\'\u00e9tape 3 détectée...');
        
        // Vérifier que le callback existe
        if (!window.AppStepper._generatePromptsCallback) {
          console.error('ERREUR: Le callback de génération de prompts n\'est pas défini!');
          alert('Erreur: Impossible de générer les prompts. Vérifiez la console pour plus de détails.');
          return;
        }
        
        console.log('Appel du callback de génération de prompts...');
        
        try {
          // Générer les prompts avant de passer à l'étape suivante
          const success = await window.AppStepper._generatePromptsCallback();
          console.log('Résultat de la génération de prompts:', success);
          
          if (success) {
            console.log('Génération réussie, navigation vers l\'\u00e9tape 3...');
            window.AppStepper.goToStep(nextStep);
          } else {
            console.warn('La génération des prompts a échoué, on reste à l\'\u00e9tape 2');
            // Pas besoin d'alert ici car la fonction generatePrompts affiche déjà une erreur
          }
        } catch (error) {
          console.error('Erreur lors de l\'appel au callback de génération:', error);
          alert('Une erreur s\'est produite lors de la génération des prompts. Veuillez réessayer.');
        }
      } else {
        // Comportement normal pour les autres étapes
        console.log(`Navigation standard vers l'étape ${nextStep}`);
        window.AppStepper.goToStep(nextStep);
      }
    });
  });
  
  prevButtons.forEach(button => {
    button.addEventListener('click', () => {
      const prevStep = parseInt(button.dataset.prev);
      window.AppStepper.goToStep(prevStep);
    });
  });
  
  // Événement pour le bouton de réinitialisation
  if (restartBtn) {
    restartBtn.addEventListener('click', window.AppStepper.resetApplication);
  }
};

/**
 * Initialise le stepper au chargement de la page
 */
window.AppStepper.initStepper = function() {
  // Pour débogage: toujours commencer à l'étape 1 pendant la migration
  console.log('Initialisaton du stepper, forcer létape 1');
  
  // Nettoyage de la sauvegarde de l'étape courante
  localStorage.removeItem('currentStep');
  
  // Forcer l'affichage de l'étape 1 pour s'assurer que l'application démarre correctement
  window.AppStepper.goToStep(1);
  
  // Vérifier si un ID de projet est sauvegardé - commenté pour debug
  /*
  const savedProjectId = localStorage.getItem('currentProjectId');
  if (savedProjectId) {
    window.appState.currentProjectId = savedProjectId;
    console.log('Projet chargé depuis localStorage:', window.appState.currentProjectId);
  }
  */
  
  // Débogage: s'assurer que l'étape 1 est visible
  setTimeout(() => {
    console.log('Vérification délaiée de l\'affichage de létape 1');
    const step1 = document.getElementById('step-1');
    if (step1) {
      if (step1.classList.contains('d-none')) {
        console.log('Force l\'affichage de l\'étape 1 qui était cachée');
        document.querySelectorAll('.step-content').forEach(content => content.classList.add('d-none'));
        step1.classList.remove('d-none');
      } else {
        console.log('L\'étape 1 est déjà visible');
      }
    } else {
      console.error('Élément step-1 non trouvé dans le DOM');
    }
  }, 100);
};
