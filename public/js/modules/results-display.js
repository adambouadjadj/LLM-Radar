/**
 * Module de gestion de l'affichage des résultats d'analyse LLM multi-modèles
 */

// Créer le namespace global pour la gestion des résultats
window.AppResultsDisplay = {};

// Éléments DOM privés au module
window.AppResultsDisplay._elements = {
  analysisResultsDiv: null,
  analysisSummary: null,
  analysisResults: null,
  copyPromptBtn: null,
  copyResponseBtn: null
};

/**
 * Fonction pour obtenir le nom d'affichage d'un modèle LLM
 * @param {string} modelId - Identifiant du modèle
 * @returns {string} - Nom d'affichage du modèle
 */
window.AppResultsDisplay.getModelDisplayName = function(modelId) {
  const modelDisplayNames = {
    'gpt-4o': 'GPT-4o',
    'gpt-4o-search-preview': 'GPT-4o Search',
    'gpt-4': 'GPT-4',
    'gpt-3.5-turbo': 'GPT-3.5 Turbo',
    'sonar': 'Perplexity Sonar',
    'sonar-pro': 'Perplexity Sonar Pro',
    'claude-3-opus': 'Claude 3 Opus',
    'claude-3-sonnet': 'Claude 3 Sonnet'
  };
  
  return modelDisplayNames[modelId] || modelId;
}

/**
 * Affiche les résultats d'analyse LLM groupés par modèle dans une interface à onglets
 * @param {Object} resultsByModel - Résultats d'analyse groupés par modèle
 */
window.AppResultsDisplay.displayAnalysisResults = function(resultsByModel) {
  console.log('Résultats d\'analyse reçus par modèle:', resultsByModel);
  
  // Vérifier que les éléments DOM existent avant de les utiliser
  const elements = this._elements;
  // Corriger les références pour correspondre aux IDs réels dans le HTML
  elements.analysisResultsDiv = document.getElementById('step-4'); // Conteneur de l'étape 4
  elements.analysisSummary = document.getElementById('analysis-summary'); // ID réel dans le HTML
  elements.analysisResults = document.getElementById('analysis-results');
  
  console.log('DOM check pour résultats:', {
    'step-4': elements.analysisResultsDiv ? 'trouvé' : 'manquant',
    'analysis-summary': elements.analysisSummary ? 'trouvé' : 'manquant',
    'analysis-results': elements.analysisResults ? 'trouvé' : 'manquant'
  });
  
  // Si le conteneur principal des résultats est introuvable, on ne peut pas continuer
  if (!elements.analysisResults) {
    console.error('Erreur: Conteneur principal des résultats (analysis-results) manquant');
    return;
  }
  
  // Initialiser le stockage pour les résultats normalisés
  window.appState.normalizedRunsByModel = {};

  // Rendre visible le conteneur des résultats et vider son contenu
  elements.analysisResults.classList.remove('d-none');
  elements.analysisResults.innerHTML = '';
  
  // Vérifier si on a des résultats à afficher
  if (!resultsByModel || Object.keys(resultsByModel).length === 0) {
    elements.analysisResults.innerHTML = `
      <div class="alert alert-info">
        Aucun résultat d'analyse disponible.
      </div>
    `;
    return;
  }
  
  // Calculer les totaux
  const models = Object.keys(resultsByModel);
  let totalRuns = 0;
  let uniquePrompts = new Set();
  
  // Compter les runs et prompts uniques
  Object.values(resultsByModel).forEach(modelData => {
    if (modelData.runs) {
      totalRuns += modelData.runs.length;
      modelData.runs.forEach(run => {
        if (run.prompt_id) uniquePrompts.add(run.prompt_id);
      });
    }
  });
  
  // Affichage du résumé global
  const summaryDiv = document.createElement('div');
  summaryDiv.className = 'mb-3';
  summaryDiv.innerHTML = `
    <h3 class="h6">Résumé</h3>
    <div class="alert alert-info">
      <p class="mb-0">
        ${totalRuns} résultats d'analyse sur ${uniquePrompts.size} prompts avec ${models.length} modèles LLM.
      </p>
    </div>
  `;
  elements.analysisResults.appendChild(summaryDiv);
  
  // Créer les conteneurs pour les onglets
  const tabsNav = document.createElement('ul');
  tabsNav.className = 'nav nav-tabs mb-3';
  tabsNav.id = 'models-tabs';
  tabsNav.setAttribute('role', 'tablist');
  
  const tabsContent = document.createElement('div');
  tabsContent.className = 'tab-content';
  tabsContent.id = 'models-tabs-content';
  
  // Générer les onglets et leur contenu pour chaque modèle
  models.forEach((model, index) => {
    const isActive = index === 0;
    const id = `model-${model.replace(/[^a-z0-9]/gi, '-')}`;
    const displayName = this.getModelDisplayName(model);
    const modelData = resultsByModel[model];
    const runs = modelData.runs || [];
    window.appState.normalizedRunsByModel[model] = runs;
    
    // Créer l'onglet
    const tabItem = document.createElement('li');
    tabItem.className = 'nav-item';
    tabItem.setAttribute('role', 'presentation');
    
    const tabButton = document.createElement('button');
    tabButton.className = `nav-link ${isActive ? 'active' : ''}`;
    tabButton.id = `${id}-tab`;
    tabButton.setAttribute('data-bs-toggle', 'tab');
    tabButton.setAttribute('data-bs-target', `#${id}-content`);
    tabButton.setAttribute('type', 'button');
    tabButton.setAttribute('role', 'tab');
    tabButton.setAttribute('aria-controls', `${id}-content`);
    tabButton.setAttribute('aria-selected', isActive ? 'true' : 'false');
    
    // Ajouter un logo pour chaque modèle
    let logoHTML = '';
    if (model.includes('gpt-4')) {
      logoHTML = '<img src="https://upload.wikimedia.org/wikipedia/commons/0/04/ChatGPT_logo.svg" alt="OpenAI Logo" style="height: 18px; width: auto; margin-right: 5px; vertical-align: middle;">';
    } else if (model === 'sonar') {
      logoHTML = '<img src="https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/perplexity-ai-icon.svg" alt="Perplexity Logo" style="height: 18px; width: auto; margin-right: 5px; vertical-align: middle;">';
    }
    
    tabButton.innerHTML = logoHTML + displayName;
    
    tabItem.appendChild(tabButton);
    tabsNav.appendChild(tabItem);
    
    // Créer le contenu de l'onglet
    const tabPane = document.createElement('div');
    tabPane.className = `tab-pane fade ${isActive ? 'show active' : ''}`;
    tabPane.id = `${id}-content`;
    tabPane.setAttribute('role', 'tabpanel');
    tabPane.setAttribute('aria-labelledby', `${id}-tab`); // Correction de l'erreur de syntaxe
    
    if (runs.length === 0) {
      // Aucun résultat pour ce modèle
      tabPane.innerHTML = `
        <div class="alert alert-warning">
          Aucun résultat pour le modèle ${displayName}.
        </div>
      `;
    } else {
      // Créer un tableau pour afficher les résultats
      const tableWrap = document.createElement('div');
      tableWrap.className = 'table-responsive';
      
      const table = document.createElement('table');
      table.className = 'table table-hover';
      
      const thead = document.createElement('thead');
      thead.innerHTML = `
        <tr>
          <th>Prompt</th>
          <th>Modèle</th>
          <th>Visible</th>
          <th>Position</th>
          <th>Score</th>
          <th>Actions</th>
        </tr>
      `;
      
      const tbody = document.createElement('tbody');
      
      // Ajouter chaque run comme une ligne du tableau
      runs.forEach((run, index) => {
        const tr = document.createElement('tr');
        tr.setAttribute('data-run-id', index.toString());
        tr.setAttribute('data-model', model);
        
        const promptContent = run.prompt || 'Non disponible';
        const promptPreview = promptContent.length > 70 ? promptContent.substring(0, 70) + '...' : promptContent;
        // Formater le score à 2 décimales
        const score = typeof run.score === 'number' ? Number(run.score).toFixed(2) : 'N/A';
        // Utiliser citation_position en priorité, puis position comme fallback
        const position = run.citation_position || run.position || 'unknown';
        const isVisible = run.is_visible || false;
        
        // Formater la position pour l'affichage
        let positionDisplay = 'Non cité';
        if (isVisible) {
          switch(position) {
            case 'top':
            case 'haut':
              positionDisplay = 'Haut ⬆️';
              break;
            case 'middle':
            case 'milieu':
              positionDisplay = 'Milieu ➡️';
              break;
            case 'bottom':
            case 'bas':
              positionDisplay = 'Bas ⬇️';
              break;
            default:
              positionDisplay = 'Visible ✔️';
          }
        }
        
        // Appliquer les couleurs de fond selon la visibilité
        if (isVisible) {
          tr.classList.add('table-success'); // Fond vert pour visible/citée
        } else {
          tr.classList.add('table-danger'); // Fond rouge pour non visible/non citée
        }
        
        // Si lignes alternées sont requises, ajouter une classe supplémentaire
        if (index % 2 !== 0) {
          tr.classList.add('table-striped-row');
        }
        
        // Déterminer le logo du modèle
        let logoHTML = '';
        if (model.includes('gpt-4')) {
          logoHTML = '<img src="https://upload.wikimedia.org/wikipedia/commons/0/04/ChatGPT_logo.svg" alt="OpenAI Logo" style="height: 20px; width: auto; vertical-align: middle;">';
        } else if (model === 'sonar') {
          logoHTML = '<img src="https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/perplexity-ai-icon.svg" alt="Perplexity Logo" style="height: 20px; width: auto; vertical-align: middle;">';
        }
        
        tr.innerHTML = `
          <td>
            <span class="prompt-preview" data-run-id="${index}" data-model="${model}" style="cursor: pointer;">
              ${promptPreview}
            </span>
          </td>
          <td class="text-center">${logoHTML}</td>
          <td>
            <span class="badge ${isVisible ? 'badge-visible' : 'badge-not-visible'}">
              ${isVisible ? 'Oui' : 'Non'}
            </span>
          </td>
          <td><span style="white-space: nowrap;">${positionDisplay}</span></td>
          <td class="${score >= 0.7 ? 'text-success' : (score >= 0.4 ? 'text-warning' : 'text-danger')}">
            <strong>${score}</strong>
          </td>
          <td>
            <button class="btn btn-sm btn-primary view-details-btn" data-bs-toggle="modal" data-bs-target="#responseModal" data-run-id="${index}" data-model="${model}">
              <i class="bi bi-eye"></i>
            </button>
          </td>
        `;
        
        tbody.appendChild(tr);
      });
      
      table.appendChild(thead);
      table.appendChild(tbody);
      tableWrap.appendChild(table);
      tabPane.appendChild(tableWrap);
    }
    
    tabsContent.appendChild(tabPane);
  });
  
  // Ajouter les onglets et leur contenu au DOM
  elements.analysisResults.appendChild(tabsNav);
  elements.analysisResults.appendChild(tabsContent);
  
  // Attendre que le DOM soit complètement chargé
  setTimeout(() => {
    // Ajouter des gestionnaires d'événements pour les boutons de détails et les textes de prompts
    document.querySelectorAll('.view-details-btn, .prompt-preview').forEach(el => {
      el.addEventListener('click', function() {
        const runId = this.getAttribute('data-run-id');
        const model = this.getAttribute('data-model');
        
        // Utiliser la fonction pour afficher les détails
        displayResponseDetails(runId, model);
      });
    });
  }, 100);
  
  // Définir la fonction d'affichage des détails
  function displayResponseDetails(runId, model) {
    console.log(`Affichage des détails pour le run ${runId} du modèle ${model}`);
    
    const runs = window.appState.normalizedRunsByModel[model] || [];
    const run = runs[parseInt(runId)];
    
    if (!run) {
      console.error(`Run ${runId} introuvable dans le modèle ${model}`);
      return;
    }
    
    // Mettre à jour le modal avec les détails du run
    const modalEl = document.getElementById('responseModal');
    
    // S'assurer qu'il n'y a pas d'instance existante du modal
    if (window.currentModal) {
      window.currentModal.dispose();
    }
    
    // Créer une nouvelle instance et la stocker globalement
    const modal = new bootstrap.Modal(modalEl);
    window.currentModal = modal;
    
    // Ajouter un gestionnaire pour nettoyer quand le modal est caché
    modalEl.addEventListener('hidden.bs.modal', function() {
      // Retirer l'overlay/backdrop manuellement si nécessaire
      const backdrop = document.querySelector('.modal-backdrop');
      if (backdrop) {
        backdrop.remove();
      }
      document.body.classList.remove('modal-open');
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    }, { once: true });
    
    // Mettre à jour le titre du modal pour indiquer le modèle
    const modalTitle = document.getElementById('responseModalLabel');
    if (modalTitle) {
      modalTitle.textContent = `Conversation complète avec ${model}`;
    }
    
    // Mettre à jour les métadonnées
    if (document.getElementById('modal-prompt-id')) {
      document.getElementById('modal-prompt-id').textContent = run.prompt_id || 'Non disponible';
    }
    
    if (document.getElementById('modal-score')) {
      document.getElementById('modal-score').textContent = typeof run.score === 'number' ? Number(run.score).toFixed(2) : 'N/A';
    }
    
    if (document.getElementById('modal-position')) {
      // Utiliser la même logique que dans le tableau pour l'affichage de la position
      const position = run.citation_position || run.position || 'unknown';
      let positionDisplay = 'Non cité';
      
      if (run.is_visible) {
        switch(position) {
          case 'top':
          case 'haut':
            positionDisplay = 'Haut ⬆️';
            break;
          case 'middle':
          case 'milieu':
            positionDisplay = 'Milieu ➡️';
            break;
          case 'bottom':
          case 'bas':
            positionDisplay = 'Bas ⬇️';
            break;
          default:
            positionDisplay = 'Visible ✔️';
        }
      }
      
      document.getElementById('modal-position').textContent = positionDisplay;
    }
    
    // Ajouter les champs manquants pour le modèle et la visibilité s'ils n'existent pas
    const metadataDiv = modalEl.querySelector('.response-metadata');
    
    if (metadataDiv) {
      // Vérifier si le champ modèle existe, sinon le créer
      if (!document.getElementById('modal-model')) {
        const modelDiv = document.createElement('div');
        modelDiv.innerHTML = `<strong>Modèle:</strong> <span id="modal-model">${model}</span>`;
        metadataDiv.appendChild(modelDiv);
      } else {
        document.getElementById('modal-model').textContent = model;
      }
      
      // Vérifier si le champ visibilité existe, sinon le créer
      if (!document.getElementById('modal-visibility')) {
        const visibilityDiv = document.createElement('div');
        visibilityDiv.innerHTML = `<strong>Visibilité:</strong> <span id="modal-visibility">${run.is_visible ? 'Visible ✅' : 'Non visible ❌'}</span>`;
        metadataDiv.appendChild(visibilityDiv);
      } else {
        document.getElementById('modal-visibility').textContent = run.is_visible ? 'Visible ✅' : 'Non visible ❌';
      }
    }
    
    // Contenu du prompt et réponse
    const promptContent = document.getElementById('prompt-content');
    const responseContent = document.getElementById('raw-response-content');
    
    // Afficher le prompt
    if (promptContent) {
      const promptText = run.prompt || 'Non disponible';
      promptContent.textContent = promptText;
    }
    
    // Afficher la réponse
    if (responseContent) {
      const responseText = run.llm_response || run.full_response || run.response_text || run.response || 'Non disponible';
      responseContent.textContent = responseText;
    }
    
    // Configurer les boutons de copie
    const copyPromptBtn = document.getElementById('copy-prompt');
    const copyResponseBtn = document.getElementById('copy-response');
    
    if (copyPromptBtn) {
      copyPromptBtn.onclick = function() {
        const text = document.getElementById('prompt-content').textContent;
        navigator.clipboard.writeText(text)
          .then(() => {
            this.innerHTML = '<i class="bi bi-check2"></i> Copié';
            setTimeout(() => {
              this.innerHTML = '<i class="bi bi-clipboard"></i> Copier';
            }, 2000);
          });
      };
    }
    
    if (copyResponseBtn) {
      copyResponseBtn.onclick = function() {
        const text = document.getElementById('raw-response-content').textContent;
        navigator.clipboard.writeText(text)
          .then(() => {
            this.innerHTML = '<i class="bi bi-check2"></i> Copié';
            setTimeout(() => {
              this.innerHTML = '<i class="bi bi-clipboard"></i> Copier';
            }, 2000);
          });
      };
    }
    
    // Ouvrir le modal
    modal.show();
  }
}

/**
 * Fonction pour copier du texte dans le presse-papier
 * @param {string} text - Texte à copier
 * @param {HTMLElement} button - Bouton qui a déclenché la copie
 */
window.AppResultsDisplay.copyToClipboard = function(text, button) {
  navigator.clipboard.writeText(text || '');
  button.textContent = 'Copié !';
  button.classList.add('copied');
  
  setTimeout(() => {
    button.textContent = 'Copier';
    button.classList.remove('copied');
  }, 2000);
}

/**
 * Met en évidence la section des résultats d'analyse et scroll vers elle
 */
window.AppResultsDisplay.highlightAnalysisResults = function() {
  const elements = this._elements;
  elements.analysisResultsDiv = document.getElementById('analysisResultsSection');
  
  if (elements.analysisResultsDiv) {
    // Ajouter un highlight temporaire pour attirer l'attention
    elements.analysisResultsDiv.classList.add('highlight-animation');
    
    // Scroll vers la section
    elements.analysisResultsDiv.scrollIntoView({ behavior: 'smooth' });
    
    // Retirer le highlight après 2 secondes
    setTimeout(() => {
      elements.analysisResultsDiv.classList.remove('highlight-animation');
    }, 2000);
  } else {
    console.error('Erreur: Élément de résultats d\'analyse non trouvé');
  }
}

/**
 * Initialise les gestionnaires d'événements pour les boutons de copie dans le modal
 */
window.AppResultsDisplay._initializeModalCopyButtons = function() {
  const elements = this._elements;
  
  // Ajouter des gestionnaires pour les boutons de copie dans le modal
  elements.copyPromptBtn = document.getElementById('copy-prompt');
  if (elements.copyPromptBtn) {
    elements.copyPromptBtn.addEventListener('click', () => {
      const promptContent = document.getElementById('prompt-content');
      this.copyToClipboard(promptContent.textContent, elements.copyPromptBtn);
    });
  }
  
  elements.copyResponseBtn = document.getElementById('copy-response');
  if (elements.copyResponseBtn) {
    elements.copyResponseBtn.addEventListener('click', () => {
      const responseContent = document.getElementById('raw-response-content');
      this.copyToClipboard(responseContent.textContent, elements.copyResponseBtn);
    });
  }
}

/**
 * Fonction principale d'initialisation du module
 * @returns {boolean} - true si l'initialisation a réussi, false sinon
 */
window.AppResultsDisplay.setupResultsDisplay = function() {
  try {
    // Récupérer les éléments DOM principaux
    const elements = this._elements;
    elements.analysisResultsDiv = document.getElementById('analysisResultsSection');
    elements.analysisSummary = document.getElementById('analysisSummary');
    elements.analysisResults = document.getElementById('analysisResults');
    
    // Vérifier la disponibilité des éléments de base
    // Ces éléments ne sont peut-être pas encore disponibles dans le DOM
    // car ils ne sont affichés qu'à l'étape 4
    if (!elements.analysisResultsDiv && !elements.analysisSummary && !elements.analysisResults) {
      console.warn('Les éléments DOM pour l\'affichage des résultats ne sont pas encore disponibles.');
      // Ce n'est pas critique car ces éléments seront accessibles uniquement à l'étape 4
    }
    
    // Initialiser les boutons de copie pour le modal (ils existent dès le début)
    this._initializeModalCopyButtons();
    
    console.log('Module d\'affichage des résultats initialisé avec succès');
    return true;
  } catch (error) {
    console.error('Erreur lors de l\'initialisation du module résultats:', error);
    return false;
  }
};

// L'initialisation automatique est désactivée pour permettre à app.js de contrôler le timing
