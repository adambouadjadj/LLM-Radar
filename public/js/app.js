/**
 * Script principal pour PromptWatch FR - Point d'entrée de l'application
 */

// Dans ce fichier, nous n'avons plus besoin d'importer les modules
// car ils sont désormais disponibles via leurs namespaces globaux :
// - window.AppResultsDisplay
// - window.AppSiteAnalysis
// - window.AppPromptsManager
// - window.AppLLMAnalysis
// - window.AppStepper
// - window.AppUtils

// Initialiser l'état global de l'application
window.appState = {
  currentProjectId: null,
  analysisResult: null,
  generatedPrompts: null,
  normalizedRunsByModel: {},
  pendingSuccessMessage: null,
  llmAnalysisRunForCurrentStep4View: false // Drapeau pour l'analyse auto à l'étape 4
};

// Fonction principale d'initialisation
document.addEventListener('DOMContentLoaded', () => {
  console.log('Initialisation de PromptWatch FR...', new Date().toISOString());
  
  // Pour déboguer la migration ES6 → namespaces globaux: nettoyer toutes les données locales
  console.log('Nettoyage du localStorage pour nouvelle initialisation');
  localStorage.clear();
  
  // Fonction améliorée pour supprimer les messages "nullnullnullnull" qui apparaissent à gauche de l'écran
  function removeNullMessages() {
    // Sélecteur plus large pour capturer tous les éléments contenant du texte null
    const nullSelectors = [
      'body > div:not([class]):not([id])',                 // Divs sans classe ni id directement sous body
      'div:not([class]):not([id]):contains("null")',       // Éléments contenant le texte "null"
      'div:empty:not([class]):not([id])',                  // Divs vides sans classe ni id
      '*:not(script):not(style):contains("nullnullnull")'  // Tout élément contenant "nullnullnull"
    ];
    
    // Implémentation personnalisée de :contains car ce n'est pas standard
    const textNodes = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while (node = walk.nextNode()) {
      if (node.nodeValue && node.nodeValue.includes('null') && node.parentNode && 
          node.parentNode.nodeName !== 'SCRIPT' && node.parentNode.nodeName !== 'STYLE') {
        textNodes.push(node.parentNode);
      }
    }
    
    // Supprimer les éléments standards sans classe ni id
    const nullMessages = document.querySelectorAll('body > div:not([class]):not([id])');
    if (nullMessages.length > 0) {
      console.log(`Suppression de ${nullMessages.length} messages "null" indésirables (sélecteur standard)`);
      nullMessages.forEach(el => el.remove());
    }
    
    // Supprimer les éléments contenant du texte null
    if (textNodes.length > 0) {
      console.log(`Suppression de ${textNodes.length} éléments contenant du texte "null"`);
      textNodes.forEach(el => {
        // Vérifier que ce n'est pas un élément important de l'interface
        if (!el.id && (!el.className || el.className === '')) {
          el.remove();
        } else {
          // Si c'est un élément avec id ou classe, nettoyer juste le texte
          el.childNodes.forEach(child => {
            if (child.nodeType === Node.TEXT_NODE && child.nodeValue && child.nodeValue.includes('null')) {
              child.nodeValue = child.nodeValue.replace(/null/g, '');
            }
          });
        }
      });
    }
  }
  
  // Exécuter la suppression des messages null au démarrage
  removeNullMessages();
  
  // Exécuter la suppression périodiquement pour éviter leur réapparition
  setInterval(removeNullMessages, 500); // Exécution plus fréquente (toutes les 500ms)
  
  // Force l'affichage de l'étape 1 au démarrage
  localStorage.removeItem('currentStep');
  localStorage.removeItem('currentProjectId');
  
  // Vérifier que les namespaces globaux sont disponibles avant de continuer
  if (!window.AppUtils || !window.AppStepper) {
    console.error('ERREUR CRITIQUE: Les namespaces globaux requis ne sont pas disponibles');
    alert('Erreur de chargement des scripts. Veuillez actualiser la page.');
    return;
  }
  console.log('Vérification de la disponibilité des éléments DOM:', {
    urlForm: document.getElementById('url-form') ? 'disponible' : 'non disponible',
    websiteUrlInput: document.getElementById('website-url') ? 'disponible' : 'non disponible',
    saveBtn: document.getElementById('save-btn') ? 'disponible' : 'non disponible'
  });
  
  // Initialiser les modules de manière séquentielle et vérifier leurs retours
  console.log('Initialisation séquentielle des modules...');
  let allModulesInitialized = true;
  
  try {
    // 1. Initialiser SiteAnalysis en premier
    console.log('Démarrage initialisation de site-analysis.js');
    const siteAnalysisInitialized = window.AppSiteAnalysis.setupSiteAnalysis();
    if (!siteAnalysisInitialized) {
      console.warn('Initialisation partielle de site-analysis.js');
      allModulesInitialized = false;
    } else {
      console.log('site-analysis.js initialisé avec succès');
    }
    
    // 2. Vérifier si results-display est disponible (optionnel)
    console.log('Démarrage initialisation de results-display.js');
    if (window.AppResultsDisplay && typeof window.AppResultsDisplay.setupResultsDisplay === 'function') {
      const resultsDisplayInitialized = window.AppResultsDisplay.setupResultsDisplay();
      if (resultsDisplayInitialized) {
        console.log('results-display.js initialisé avec succès');
      }
    } else {
      console.warn('Module results-display non disponible ou pas encore converti en namespace');
      // Ce n'est pas critique pour la navigation entre étapes
    }
    
    // 3. Initialiser LLMAnalysis
    console.log('Démarrage initialisation de llm-analysis.js');
    const llmAnalysisInitialized = window.AppLLMAnalysis.setupLLMAnalysis();
    if (!llmAnalysisInitialized) {
      console.warn('Initialisation partielle de llm-analysis.js - Les éléments DOM ne sont peut-être pas encore disponibles');
      allModulesInitialized = false;
    } else {
      console.log('llm-analysis.js initialisé avec succès');
    }
    
    // 4. Initialiser PromptsManager
    console.log('Démarrage initialisation de prompts-manager.js');
    const promptsManagerInitialized = window.AppPromptsManager.setup();
    if (!promptsManagerInitialized) {
      console.warn('Initialisation partielle de prompts-manager.js - Les éléments DOM ne sont peut-être pas encore disponibles');
      allModulesInitialized = false;
    } else {
      console.log('prompts-manager.js initialisé avec succès');
    }
  } catch (error) {
    console.error('Erreur critique lors de l\'initialisation des modules:', error);
    allModulesInitialized = false;
  }
  
  // Configurer le stepper avec le callback de génération de prompts
  console.log('Configuration du stepper avec le callback generatePrompts:', 
    window.AppPromptsManager && window.AppPromptsManager.generatePrompts ? 'Fonction disponible' : 'Fonction NON disponible');
  
  // Vérifier que la fonction generatePrompts est bien définie
  if (!window.AppPromptsManager || typeof window.AppPromptsManager.generatePrompts !== 'function') {
    console.error('Erreur critique: La fonction generatePrompts n\'est pas disponible!');
  } else {
    console.log('La fonction generatePrompts est correctement définie');
    // Créer un wrapper autour de la fonction pour ajouter des logs
    const originalGeneratePrompts = window.AppPromptsManager.generatePrompts;
    window.AppPromptsManager.generatePrompts = async function() {
      console.log('Début de la génération des prompts...');
      try {
        const result = await originalGeneratePrompts.apply(window.AppPromptsManager);
        console.log('Résultat de génération des prompts:', result);
        return result;
      } catch (error) {
        console.error('Erreur pendant l\'exécution de generatePrompts:', error);
        return false;
      }
    };
  }
  
  // Passer la fonction au stepper
  window.AppStepper.setupStepper(window.AppPromptsManager.generatePrompts);
  
  // Vérifier s'il y a un ID de projet dans l'URL (pour compatibilité avec les routes directes)
  const urlParams = new URLSearchParams(window.location.search);
  const projectIdFromUrl = urlParams.get('project_id');
  
  if (projectIdFromUrl) {
    console.log(`ID de projet détecté dans l'URL: ${projectIdFromUrl}`);
    window.appState.currentProjectId = projectIdFromUrl;
    
    // Charger les données du projet
    window.AppSiteAnalysis.loadProjectData(projectIdFromUrl)
      .then(() => {
        // Si nous avons également un paramètre pour aller à l'étape des prompts ou de l'analyse
        const goToPrompts = urlParams.get('prompts') === 'true';
        const goToAnalysis = urlParams.get('analysis') === 'true';
        
        if (goToAnalysis) {
          window.AppStepper.goToStep(4);
        } else if (goToPrompts) {
          window.AppStepper.goToStep(3);
        } else {
          window.AppStepper.goToStep(2);  // Par défaut, aller à l'étape d'édition des données
        }
      })
      .catch(error => {
        console.error('Erreur lors du chargement du projet depuis l\'URL:', error);
        window.AppUtils.showError('Impossible de charger le projet spécifié dans l\'URL.');
      });
  } else {
    // Initialiser le stepper normalement
    window.AppStepper.initStepper();
  }
  
  // Gestion du bouton d'analyse LLM (navigation directe vers l'étape 4)
  const runAnalysisBtn = document.getElementById('run-analysis-btn');
  if (runAnalysisBtn) {
    runAnalysisBtn.addEventListener('click', async function() {
      const projectId = window.appState.currentProjectId;
      
      // Vérifier si nous avons un ID de projet valide
      if (!projectId) {
        alert('Veuillez d\'abord analyser un site web et générer des prompts.');
        return;
      }
      
      console.log(`Navigation vers l'étape d'analyse LLM pour le projet ${projectId}`);
      
      // Passer à l'étape 4
      window.AppStepper.goToStep(4);
    });
  } else {
    console.warn('Bouton d\'analyse LLM non disponible lors de l\'initialisation. Les événements seront ajoutés dans les modules respectifs.');
  }
  
  console.log('PromptWatch FR initialisé avec succès !');
});
