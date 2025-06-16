/**
 * Module de gestion des prompts (génération et affichage)
 */

// Créer le namespace global pour la gestion des prompts
window.AppPromptsManager = {};

// Éléments DOM (privés au module)
window.AppPromptsManager._elements = {
  infoPromptsContainer: null,
  transacPromptsContainer: null,
  copyPromptsBtn: null
};

/**
 * Affiche les prompts générés dans l'interface
 * @param {Object} prompts - Objet contenant les prompts générés par catégorie
 */
window.AppPromptsManager.displayPrompts = function(prompts) {
  // Supprimer les messages nullnullnull
  const nullMessages = document.querySelectorAll('body > div:not([class]):not([id])');
  nullMessages.forEach(el => el.remove());
  
  console.log('%c ========= DEBUT FONCTION DISPLAYPROMPTS V2 (REFACTORED) =========', 'background: #ff6600; color: white; font-size: 14px;');
  console.log('Type de prompts reçus :', typeof prompts);
  console.log('Structure de données reçue :', JSON.stringify(prompts, null, 2));
  
  // Vérifications de sécurité pour la structure des données
  if (!prompts) {
    console.error('ERREUR CRITIQUE: Objet prompts invalide ou vide');
    alert("Erreur d'affichage des prompts: données vides");
    return;
  }
  
  // Si prompts est une string, essayer de la parser en JSON
  let promptsData = prompts;
  if (typeof prompts === 'string') {
    try {
      console.log('Tentative de parsing JSON des prompts (reçus comme string)');
      promptsData = JSON.parse(prompts);
    } catch (e) {
      console.error('Erreur de parsing des prompts:', e);
    }
  }
  
  // Utiliser le conteneur global de prompts existant dans le HTML
  const promptsSection = document.getElementById('prompts-section');
  console.log('Conteneur parent (prompts-section):', promptsSection);
  
  if (!promptsSection) {
    console.error("ERREUR CRITIQUE: Conteneur parent 'prompts-section' introuvable dans le DOM");
    alert("Erreur critique d'affichage: conteneur parent introuvable");
    return;
  }
  
  // Focalisation sur l'étape 3 pour s'assurer qu'elle est visible
  const step3 = document.getElementById('step-3');
  if (step3) {
    console.log('Vérification de la visibilité de l\'\u00e9tape 3:', step3.classList.contains('d-none') ? 'cachée' : 'visible');
    if (step3.classList.contains('d-none')) {
      console.log('ATTENTION: L\'\u00e9tape 3 est cachée (classe d-none présente) lors de l\'appel à displayPrompts');
      // Forcer l'affichage de l'étape 3 si nécessaire
      step3.classList.remove('d-none');
      console.log('Visibilité de l\'\u00e9tape 3 forcée');
    }
  }
  
  // Vérifier l'existence du conteneur all-prompts-container ou le créer si absent
  let promptsContainer = document.getElementById('all-prompts-container');
  console.log('Récupération du conteneur DOM pour les prompts:', promptsContainer ? 'trouvé' : 'absent');
  
  if (!promptsContainer) {
    console.warn("Le conteneur 'all-prompts-container' n'existe pas dans le DOM, tentative de création...");
    // Créer le conteneur s'il n'existe pas
    promptsContainer = document.createElement('div');
    promptsContainer.id = 'all-prompts-container';
    promptsContainer.className = 'mb-3';
    promptsSection.appendChild(promptsContainer);
    console.log('Conteneur créé dynamiquement et ajouté au DOM');
  } else {
    console.log('Conteneur existant trouvé, utilisation pour l\'affichage');
  }
  
  console.log('Affichage des prompts dans le conteneur:', promptsContainer);
  
  // Vider le conteneur
  promptsContainer.innerHTML = '';
  
  // Compteur de prompts total affichés
  let promptCount = 0;
  
  // Debug: Traitement des données de prompts
  console.log('%c ANALYSE DES PROMPTS DANS DISPLAYPROMPTS (V2)', 'background: #0000ff; color: white; font-size: 14px;');
  
  // S'assurer que nous traitons le bon objet (promptsData ou prompts)
  const dataToProcess = promptsData || prompts;
  console.log('Structure finale des prompts à traiter:', dataToProcess);
  
  // Vérification des clés disponibles
  console.log('Clés disponibles dans l\'objet:', Object.keys(dataToProcess));
  
  // CORRECTION: Convertir les chaînes de caractères en tableaux
  console.log('%c CONVERSION STRING → ARRAY SI NÉCESSAIRE', 'background: #ff00ff; color: white; font-size: 14px;');
  
  // Fonction helper pour convertir une string en tableau d'un élément ou retourner le tableau existant
  function ensureArray(value) {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
      // Ne pas considérer "aucun" comme une valeur valide
      if (value === 'aucun' || value === 'null' || value === 'undefined' || value.trim() === '') {
        console.log('Valeur ignorée car invalide:', value);
        return [];
      }
      // Vérifier si la valeur est un JSON stringifié
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) {
          console.log('Conversion réussie de JSON string à array:', parsed);
          return parsed;
        }
      } catch (e) {
        // Si ce n'est pas du JSON valide, continuer avec la valeur d'origine
      }
      return [value]; // Convertir string en tableau avec un élément
    }
    return []; // Par défaut, retourner un tableau vide
  }
  
  // Convertir toutes les propriétés en tableaux si nécessaire
  if (dataToProcess.informationnels && !Array.isArray(dataToProcess.informationnels)) {
    console.log('Conversion: informationnels string → array');
    dataToProcess.informationnels = ensureArray(dataToProcess.informationnels);
  }
  
  if (dataToProcess.transactionnels && !Array.isArray(dataToProcess.transactionnels)) {
    console.log('Conversion: transactionnels string → array');
    dataToProcess.transactionnels = ensureArray(dataToProcess.transactionnels);
  }
  
  if (dataToProcess.marque && !Array.isArray(dataToProcess.marque)) {
    console.log('Conversion: marque string → array');
    dataToProcess.marque = ensureArray(dataToProcess.marque);
  }
  
  if (dataToProcess.concurrentiel && !Array.isArray(dataToProcess.concurrentiel)) {
    console.log('Conversion: concurrentiel string → array');
    dataToProcess.concurrentiel = ensureArray(dataToProcess.concurrentiel);
  }
  
  // S'assurer que toutes les propriétés sont des tableaux
  if (!Array.isArray(dataToProcess.informationnels)) dataToProcess.informationnels = [];
  if (!Array.isArray(dataToProcess.transactionnels)) dataToProcess.transactionnels = [];
  if (!Array.isArray(dataToProcess.marque)) dataToProcess.marque = [];
  if (!Array.isArray(dataToProcess.concurrentiel)) dataToProcess.concurrentiel = [];
  
  // Filtrer les valeurs null, undefined ou chaînes vides
  dataToProcess.informationnels = dataToProcess.informationnels.filter(p => p && p !== 'null' && p !== 'undefined' && p !== 'aucun');
  dataToProcess.transactionnels = dataToProcess.transactionnels.filter(p => p && p !== 'null' && p !== 'undefined' && p !== 'aucun');
  dataToProcess.marque = dataToProcess.marque.filter(p => p && p !== 'null' && p !== 'undefined' && p !== 'aucun');
  dataToProcess.concurrentiel = dataToProcess.concurrentiel.filter(p => p && p !== 'null' && p !== 'undefined' && p !== 'aucun');
  
  // Vérification des types de prompts disponibles après conversion
  const hasInformational = dataToProcess.informationnels.length > 0;
  const hasTransactional = dataToProcess.transactionnels.length > 0;
  const hasBrand = dataToProcess.marque.length > 0;
  const hasCompetitive = dataToProcess.concurrentiel.length > 0;
  
  console.log('Types de prompts disponibles après conversion:', {
    informationnels: hasInformational ? `${dataToProcess.informationnels.length} prompts` : 'aucun',
    transactionnels: hasTransactional ? `${dataToProcess.transactionnels.length} prompts` : 'aucun',
    marque: hasBrand ? `${dataToProcess.marque.length} prompts` : 'aucun',
    concurrentiel: hasCompetitive ? `${dataToProcess.concurrentiel.length} prompts` : 'aucun'
  });
  
  // Afficher un message si aucun prompt n'est disponible
  if (!hasInformational && !hasTransactional && !hasBrand && !hasCompetitive) {
    console.error('ERREUR: Aucun prompt valide trouvé dans les données!');
    promptsContainer.innerHTML = `
      <div class="alert alert-danger">
        <i class="bi bi-exclamation-triangle-fill me-2"></i>
        <strong>Aucun prompt n'a été trouvé.</strong> Veuillez régénérer les prompts ou réessayer.
      </div>
    `;
    return;
  }
  
  // Afficher les prompts informationnels
  console.log(`Traitement des prompts informationnels...`);
  const infoPrompts = dataToProcess.informationnels || [];
  console.log(`Nombre de prompts informationnels: ${infoPrompts.length}`);
  
  if (infoPrompts.length > 0) {
    // Ajouter une section pour les prompts informationnels
    const sectionTitle = document.createElement('h3');
    sectionTitle.className = 'h6 mb-3 mt-4';
    sectionTitle.textContent = 'Prompts informationnels';
    promptsContainer.appendChild(sectionTitle);
    console.log('Section de prompts informationnels ajoutée');
    
    infoPrompts.forEach((prompt, index) => {
      console.log(`Traitement du prompt informationnel #${index}:`, prompt);
      const promptDiv = document.createElement('div');
      promptDiv.className = 'card mb-3 prompt-card';
      promptDiv.innerHTML = `
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start">
            <div class="d-flex align-items-center">
              <i class="bi bi-info-circle-fill text-info me-2" style="font-size: 1.2rem;"></i>
              <span class="fw-bold">Prompt informationnel</span>
            </div>
            <button class="btn btn-sm btn-outline-secondary copy-prompt-btn" data-prompt-id="info-${index}">
              <i class="bi bi-clipboard"></i> Copier
            </button>
          </div>
          <div class="mt-3 p-2 border rounded" contenteditable="true" id="prompt-info-${index}" style="min-height: 60px; background-color: #f8f9fa;">${prompt}</div>
        </div>
      `;
      promptsContainer.appendChild(promptDiv);
      promptCount++;
    });
  }
  
  // Afficher les prompts transactionnels
  const transacPrompts = dataToProcess.transactionnels || [];
  if (transacPrompts.length > 0) {
    // Ajouter une section pour les prompts transactionnels
    const sectionTitle = document.createElement('h3');
    sectionTitle.className = 'h6 mb-3 mt-4';
    sectionTitle.textContent = 'Prompts transactionnels';
    promptsContainer.appendChild(sectionTitle);
    
    transacPrompts.forEach((prompt, index) => {
      const promptDiv = document.createElement('div');
      promptDiv.className = 'card mb-3 prompt-card';
      promptDiv.innerHTML = `
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start">
            <div class="d-flex align-items-center">
              <i class="bi bi-cart-fill text-success me-2" style="font-size: 1.2rem;"></i>
              <span class="fw-bold">Prompt transactionnel</span>
            </div>
            <button class="btn btn-sm btn-outline-secondary copy-prompt-btn" data-prompt-id="transac-${index}">
              <i class="bi bi-clipboard"></i> Copier
            </button>
          </div>
          <div class="mt-3 p-2 border rounded" contenteditable="true" id="prompt-transac-${index}" style="min-height: 60px; background-color: #f8f9fa;">${prompt}</div>
        </div>
      `;
      promptsContainer.appendChild(promptDiv);
      promptCount++;
    });
  }
  
  // Afficher les prompts de marque si disponibles
  const marquePrompts = dataToProcess.marque || [];
  if (marquePrompts.length > 0) {
    const sectionTitle = document.createElement('h3');
    sectionTitle.className = 'h6 mb-3 mt-4';
    sectionTitle.textContent = 'Prompt de marque';
    promptsContainer.appendChild(sectionTitle);
    
    marquePrompts.forEach((prompt, index) => {
      const promptDiv = document.createElement('div');
      promptDiv.className = 'card mb-3 prompt-card';
      promptDiv.innerHTML = `
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start">
            <div class="d-flex align-items-center">
              <i class="bi bi-building text-primary me-2" style="font-size: 1.2rem;"></i>
              <span class="fw-bold">Prompt de marque</span>
            </div>
            <button class="btn btn-sm btn-outline-secondary copy-prompt-btn" data-prompt-id="marque-${index}">
              <i class="bi bi-clipboard"></i> Copier
            </button>
          </div>
          <div class="mt-3 p-2 border rounded" contenteditable="true" id="prompt-marque-${index}" style="min-height: 60px; background-color: #f8f9fa;">${prompt}</div>
        </div>
      `;
      promptsContainer.appendChild(promptDiv);
      promptCount++;
    });
  }
  
  // Afficher les prompts concurrentiels si disponibles
  const concurrentielPrompts = dataToProcess.concurrentiel || [];
  if (concurrentielPrompts.length > 0) {
    const sectionTitle = document.createElement('h3');
    sectionTitle.className = 'h6 mb-3 mt-4';
    sectionTitle.textContent = 'Prompt concurrentiel';
    promptsContainer.appendChild(sectionTitle);
    
    concurrentielPrompts.forEach((prompt, index) => {
      const promptDiv = document.createElement('div');
      promptDiv.className = 'card mb-3 prompt-card';
      promptDiv.innerHTML = `
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start">
            <div class="d-flex align-items-center">
              <i class="bi bi-graph-up text-danger me-2" style="font-size: 1.2rem;"></i>
              <span class="fw-bold">Prompt concurrentiel</span>
            </div>
            <button class="btn btn-sm btn-outline-secondary copy-prompt-btn" data-prompt-id="concur-${index}">
              <i class="bi bi-clipboard"></i> Copier
            </button>
          </div>
          <div class="mt-3 p-2 border rounded" contenteditable="true" id="prompt-concur-${index}" style="min-height: 60px; background-color: #f8f9fa;">${prompt}</div>
        </div>
      `;
      promptsContainer.appendChild(promptDiv);
      promptCount++;
    });
  }
  
  // Mettre à jour le nombre de prompts dans le message d'information
  const infoElement = document.querySelector('#step-3 .alert-info strong');
  if (infoElement) {
    infoElement.textContent = `${promptCount} prompts`;
  }
  
  console.log(`${promptCount} prompts affichés au total`);
  const hasPrompts = promptCount > 0; // Définition correcte de hasPrompts
  
  // Vérifier si des prompts ont bien été affichés
  if (promptCount === 0) {
    console.error('ERREUR: Aucun prompt n\'a été affiché malgré des données apparemment valides');
    promptsContainer.innerHTML = `
      <div class="alert alert-warning">
        <i class="bi bi-exclamation-triangle-fill me-2"></i>
        <strong>Aucun prompt n'a été affiché.</strong> Veuillez régénérer les prompts.
      </div>
    `;
    // Ne pas ajouter d'alerte de succès ici pour éviter la duplication
  }
  
  // Ajouter les boutons pour copier et enregistrer tous les prompts
  if (hasPrompts) {
    // Bouton pour enregistrer les modifications
    const staticCopyButton = document.getElementById('copy-prompts-btn');
    if (staticCopyButton && staticCopyButton.parentNode) {
      const buttonWrapper = staticCopyButton.parentNode; // Ceci devrait être le div.d-grid.gap-2.mb-5

      // Supprimer l'ancien bouton "Enregistrer" s'il existe pour éviter la duplication
      const existingSaveButton = buttonWrapper.querySelector('#save-all-prompts');
      if (existingSaveButton) {
        existingSaveButton.remove();
      }

      const saveButton = document.createElement('button');
      saveButton.className = 'btn btn-success'; // Bootstrap s'occupera du reste via le parent d-grid
      saveButton.id = 'save-all-prompts';
      saveButton.innerHTML = '<i class="bi bi-save"></i> Enregistrer les modifications';
      
      // Ajouter le bouton Enregistrer dans le même conteneur que le bouton Copier statique
      buttonWrapper.appendChild(saveButton);
    } else {
      console.warn("Impossible de trouver le bouton de copie statique ou son parent pour y ajouter le bouton d'enregistrement.");
      // Fallback: créer et ajouter le bouton de sauvegarde de manière isolée si la structure attendue n'est pas trouvée
      const fallbackSaveButton = document.getElementById('save-all-prompts');
      if(fallbackSaveButton) fallbackSaveButton.remove(); // Eviter duplication du fallback

      const saveButton = document.createElement('button');
      saveButton.className = 'btn btn-success mt-3';
      saveButton.id = 'save-all-prompts';
      saveButton.innerHTML = '<i class="bi bi-save"></i> Enregistrer les modifications';
      promptsContainer.parentNode.appendChild(saveButton);
    }
  }
  
  // Ajouter les gestionnaires d'événements pour les boutons de copie
  document.querySelectorAll('.copy-prompt-btn').forEach(button => {
    button.onclick = function() {
      const promptId = this.getAttribute('data-prompt-id');
      const promptElement = document.getElementById(`prompt-${promptId}`);
      
      if (promptElement) {
        console.log(`Copie du prompt ${promptId} en cours...`);
        // Copier le contenu dans le presse-papier
        const textToCopy = promptElement.innerText || promptElement.textContent;
        console.log('Texte à copier:', textToCopy);
        
        const originalText = this.innerHTML;
        
        navigator.clipboard.writeText(textToCopy)
          .then(() => {
            this.innerHTML = '<i class="bi bi-check-circle"></i> Copié!';
            console.log('Copie réussie!');
            
            setTimeout(() => {
              this.innerHTML = originalText;
            }, 2000);
          })
          .catch(err => {
            console.error(`Erreur lors de la copie du prompt ${promptId}:`, err);
            alert('Erreur lors de la copie du prompt.');
          });
      } else {
        console.error(`Élément avec ID prompt-${promptId} non trouvé`);
      }
    };
  });
  
  // Gestionnaire d'événement pour le bouton "Copier tous les prompts"
  const copyAllButton = document.getElementById('copy-prompts-btn');
  if (copyAllButton) {
    copyAllButton.onclick = function() {
      // Récupérer tous les prompts (pas besoin de cases à cocher maintenant)
      const allPrompts = [];
      document.querySelectorAll('[id^="prompt-"]').forEach(promptElement => {
        if (promptElement) {
          allPrompts.push(promptElement.innerText || promptElement.textContent);
        }
      });
      
      if (allPrompts.length === 0) {
        alert('Aucun prompt disponible.');
        return;
      }
      
      console.log(`Copie de ${allPrompts.length} prompts...`);
      
      // Copier tous les prompts dans le presse-papier
      navigator.clipboard.writeText(allPrompts.join('\n\n'))
        .then(() => {
          const originalText = copyAllButton.textContent;
          copyAllButton.innerHTML = '<i class="bi bi-check-circle"></i> Prompts copiés!';
          console.log('Copie de tous les prompts réussie!');
          
          setTimeout(() => {
            copyAllButton.innerHTML = '<i class="bi bi-clipboard"></i> Copier tous les prompts';
          }, 2000);
        })
        .catch(err => {
          console.error('Erreur lors de la copie de tous les prompts:', err);
          alert('Erreur lors de la copie des prompts.');
        });
    };
  } else {
    console.error("Le bouton 'copy-all-prompts' n'a pas été trouvé dans le DOM");
  }
  
  // Gestionnaire d'événement pour le bouton "Enregistrer les modifications"
  const saveButton = document.getElementById('save-all-prompts');
  if (saveButton) {
    saveButton.onclick = async function() {
      // Désactiver le bouton pendant la sauvegarde
      saveButton.disabled = true;
      saveButton.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Sauvegarde en cours...';
      
      try {
        // Récupérer tous les prompts modifiés
        const updatedPrompts = {
          informationnels: [],
          transactionnels: [],
          marque: [],
          concurrentiel: []
        };
        
        // Rechercher les prompts par catégorie
        document.querySelectorAll('[id^="prompt-info-"]').forEach(el => {
          updatedPrompts.informationnels.push(el.innerText || el.textContent);
        });
        
        document.querySelectorAll('[id^="prompt-transac-"]').forEach(el => {
          updatedPrompts.transactionnels.push(el.innerText || el.textContent);
        });
        
        document.querySelectorAll('[id^="prompt-marque-"]').forEach(el => {
          updatedPrompts.marque.push(el.innerText || el.textContent);
        });
        
        document.querySelectorAll('[id^="prompt-concur-"]').forEach(el => {
          updatedPrompts.concurrentiel.push(el.innerText || el.textContent);
        });
        
        console.log('Prompts mis à jour à enregistrer:', updatedPrompts);
        
        // Envoyer les prompts mis à jour à l'API
        const response = await fetch(`/api/projects/${window.appState.currentProjectId}/save-prompts`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ prompts: updatedPrompts })
        });
        
        if (!response.ok) {
          const contentType = response.headers.get('content-type');
          let errorMessageText;
          if (contentType && contentType.includes('application/json')) {
            const errorData = await response.json();
            errorMessageText = errorData.message || `Erreur serveur (JSON) lors de la sauvegarde: ${response.status}`;
          } else {
            let errorResponseText = "Réponse inattendue du serveur.";
            try {
              errorResponseText = await response.text();
              console.error("Réponse brute du serveur (non-JSON) lors de la sauvegarde:", errorResponseText); // Log pour le débogage
              // Tronquer pour l'alerte si trop long
              if (errorResponseText.length > 100) errorResponseText = errorResponseText.substring(0, 97) + "...";
            } catch (e) {
              console.error("Impossible de lire la réponse texte de l'erreur serveur:", e);
            }
            errorMessageText = `Erreur ${response.status} du serveur: L'endpoint de sauvegarde semble indisponible ou retourne un format inattendu. (${errorResponseText})`;
          }
          throw new Error(errorMessageText);
        }
        
        const result = await response.json();
        console.log('Résultat de la sauvegarde:', result);
        
        // Mettre à jour l'état global avec les prompts mis à jour
        window.appState.generatedPrompts = updatedPrompts;
        
        // Afficher un message de succès
        const successMessage = document.createElement('div');
        successMessage.className = 'alert alert-success mt-3';
        successMessage.innerHTML = '<i class="bi bi-check-circle-fill me-2"></i>Prompts enregistrés avec succès!';
        const promptsSection = document.querySelector('.prompts-section');
        
        if (promptsSection) {
          // Vérifier si un message de succès existe déjà
          const existingSuccess = promptsSection.querySelector('.alert-success');
          if (existingSuccess) {
            existingSuccess.remove();
          }
          
          promptsSection.appendChild(successMessage);
          
          // Faire défiler jusqu'au message
          successMessage.scrollIntoView({ behavior: 'smooth' });
          
          // Supprimer le message après 3 secondes
          setTimeout(() => {
            successMessage.classList.add('fade');
            setTimeout(() => successMessage.remove(), 500);
          }, 3000);
        }
      } catch (error) {
        console.error('Erreur lors de l\'enregistrement des prompts:', error);
        alert(`Erreur lors de l'enregistrement des prompts: ${error.message}`);
      } finally {
        // Rétablir le bouton
        saveButton.disabled = false;
        saveButton.innerHTML = '<i class="bi bi-save"></i> Enregistrer les modifications';
      }
    };
  } else {
    console.error("Le bouton 'save-all-prompts' n'a pas été trouvé dans le DOM");
  }
}

/**
 * Génère des prompts pour un projet
 * @returns {Promise<boolean>} - Promesse résolue avec true si réussi, false sinon
 */
window.AppPromptsManager.generatePrompts = async function() {
  // Vérification de l'ID du projet
  if (!window.appState.currentProjectId) {
    // Afficher un message d'erreur sous le bouton au lieu d'une alerte
    const errorDiv = document.createElement('div');
    errorDiv.className = 'alert alert-danger mt-3';
    errorDiv.textContent = 'Aucun projet n\'est actuellement chargé. Veuillez d\'abord analyser un site web.';
    
    const navContainer = document.getElementById('nav-step-2');
    navContainer.parentNode.insertBefore(errorDiv, navContainer.nextSibling);
    
    // Supprimer le message après 5 secondes
    setTimeout(() => {
      errorDiv.classList.add('fade');
      setTimeout(() => errorDiv.remove(), 500);
    }, 5000);
    
    return false;
  }
  
  // Vérification des données d'analyse
  if (!window.appState.analysisResult) {
    // Afficher un message d'erreur sous le bouton au lieu d'une alerte
    const errorDiv = document.createElement('div');
    errorDiv.className = 'alert alert-danger mt-3';
    errorDiv.textContent = 'Aucune donnée d\'analyse n\'est disponible. Veuillez recommencer l\'analyse du site.';
    
    const navContainer = document.getElementById('nav-step-2');
    navContainer.parentNode.insertBefore(errorDiv, navContainer.nextSibling);
    
    // Supprimer le message après 5 secondes
    setTimeout(() => {
      errorDiv.classList.add('fade');
      setTimeout(() => errorDiv.remove(), 500);
    }, 5000);
    
    return false;
  }
  
  try {
    // Désactiver le bouton et afficher un indicateur de chargement
    const nextButton = document.querySelector('#nav-step-2 .next-step');
    nextButton.disabled = true;
    nextButton.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Génération en cours...';
    
    // Créer un overlay de chargement pour l'étape 2
    const step2Element = document.getElementById('step-2');
    const loadingOverlay = document.createElement('div');
    loadingOverlay.className = 'position-absolute w-100 h-100 d-flex justify-content-center align-items-center bg-white bg-opacity-75';
    loadingOverlay.style.top = '0';
    loadingOverlay.style.left = '0';
    loadingOverlay.style.zIndex = '1000';
    loadingOverlay.innerHTML = `
      <div class="text-center">
        <div class="spinner-border text-primary" role="status" style="width: 3rem; height: 3rem;">
          <span class="visually-hidden">Chargement...</span>
        </div>
        <p class="mt-3 fw-bold">Génération des prompts en cours...</p>
        <p class="text-muted">Merci de patienter, cela peut prendre jusqu'à 30 secondes.</p>
      </div>
    `;
    step2Element.style.position = 'relative';
    step2Element.appendChild(loadingOverlay);
    
    // Récupérer les données du site
    const analysisData = window.appState.analysisResult;
    
    console.log('Génération des prompts pour le projet', window.appState.currentProjectId);
    
    // Envoyer les données au serveur pour générer les prompts
    const response = await fetch(`/api/projects/${window.appState.currentProjectId}/generate-prompts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(analysisData)
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || `Erreur lors de la génération des prompts: ${response.status}`);
    }
    
    const generatedPrompts = await response.json();
    console.log('%c ANALYSE DÉTAILLÉE DES DONNÉES REÇUES', 'background: #ff0000; color: white; font-size: 16px;');
    console.log('1. Prompts bruts généréss:', generatedPrompts);
    console.log('2. Type de données reçues:', typeof generatedPrompts);
    console.log('3. Clés disponibles dans l\'objet:', Object.keys(generatedPrompts));
    console.log('4. Vérification de la propriété "prompts":', generatedPrompts.prompts ? 'Existe' : 'N\'existe pas');
    
    if (generatedPrompts.prompts) {
      console.log('5. Structure de generatedPrompts.prompts:', generatedPrompts.prompts);
      console.log('6. Type de generatedPrompts.prompts:', typeof generatedPrompts.prompts);
      console.log('7. Prompts informationnels:', generatedPrompts.prompts.prompts_informationnels || 'Non disponible');
      console.log('8. Prompts transactionnels:', generatedPrompts.prompts.prompts_transactionnels || 'Non disponible');
    } else {
      console.log('5. Structure directe des prompts:', {
        'prompts_informationnels': generatedPrompts.prompts_informationnels || 'Non disponible',
        'prompts_transactionnels': generatedPrompts.prompts_transactionnels || 'Non disponible',
        'prompt_marque': generatedPrompts.prompt_marque || 'Non disponible',
        'prompt_concurrentiel': generatedPrompts.prompt_concurrentiel || 'Non disponible',
      });
    }
    
    // Supprimer l'overlay de chargement
    loadingOverlay.remove();
    
    // Rétablir le bouton
    nextButton.disabled = false;
    nextButton.innerHTML = 'Suivant <i class="bi bi-arrow-right"></i>';
    
    // Extraire les prompts de la réponse API
    console.log('Structure complète des prompts reçus:', generatedPrompts);
    
    // Les prompts sont encapsulés dans un objet "prompts" retourné par l'API
    const prompts = generatedPrompts.prompts || generatedPrompts;
    console.log('Objet prompts après extraction:', prompts);
    
    // Mettre à jour l'état global avec les prompts générés
    // CORRECTION : S'assurer que toutes les valeurs sont des tableaux valides
    function ensureArrayForPrompts(value) {
      if (Array.isArray(value)) return value;
      if (typeof value === 'string') {
        if (value === 'aucun' || value === 'null' || value === 'undefined' || value === 'Non disponible' || value.trim() === '') {
          return [];
        }
        try {
          const parsed = JSON.parse(value);
          if (Array.isArray(parsed)) return parsed;
        } catch (e) {}
        return [value]; // Convertir string en tableau avec un élément
      }
      return [];
    }
    
    window.appState.generatedPrompts = {
      informationnels: ensureArrayForPrompts(prompts.informationnels || prompts.prompts_informationnels), 
      transactionnels: ensureArrayForPrompts(prompts.transactionnels || prompts.prompts_transactionnels),
      marque: ensureArrayForPrompts(prompts.marque || prompts.prompt_marque),
      concurrentiel: ensureArrayForPrompts(prompts.concurrentiel || prompts.prompt_concurrentiel)
    };
    
    // Vérifier la structure finale des prompts
    console.log('Vérification de la structure des prompts après traitement:');
    for (const [key, value] of Object.entries(window.appState.generatedPrompts)) {
      if (!Array.isArray(value)) {
        console.error(`ERREUR: La propriété ${key} n'est pas un tableau!`, value);
        window.appState.generatedPrompts[key] = [];
      } else {
        console.log(`La propriété ${key} est un tableau valide avec ${value.length} éléments`);
      }
    }
    
    console.log('%c STRUCTURE FINALE DES PROMPTS POUR AFFICHAGE', 'background: #00ff00; color: black; font-size: 14px;');
    
    console.log('Prompts structurés pour l\'affichage:', window.appState.generatedPrompts);
    
    // NOTE: Le pré-affichage a été supprimé car il essayait de remplir un conteneur
    // qui nétait pas encore visible/disponible dans le DOM au moment de léxécution.
    // L'affichage est désormais géré uniquement dans stepper.js lorsque l'étape 3 est visible.
    
    // Sauvegarder un message pour afficher à l'étape 3
    window.appState.pendingSuccessMessage = {
      text: 'Les prompts ont été générés avec succès!'
    };
    
    return true;
  } catch (error) {
    console.error('Erreur lors de la génération des prompts:', error);
    
    // Supprimer l'overlay de chargement en cas d'erreur
    const loadingOverlayError = document.querySelector('#step-2 > div.position-absolute');
    if (loadingOverlayError) {
      loadingOverlayError.remove();
    }
    
    // Rétablir le bouton en cas d'erreur
    const nextButton = document.querySelector('#nav-step-2 .next-step');
    nextButton.disabled = false;
    nextButton.innerHTML = 'Suivant <i class="bi bi-arrow-right"></i>';
    
    // Afficher un message d'erreur sous le bouton
    const errorDiv = document.createElement('div');
    errorDiv.className = 'alert alert-danger mt-3';
    errorDiv.innerHTML = `
      <strong>Erreur :</strong> ${error.message || 'Une erreur est survenue lors de la génération des prompts'}.
      <p class="mb-0 mt-2">Veuillez vérifier les données saisies et réessayer.</p>
    `;
    
    // Insérer le message d'erreur après les boutons de navigation
    const navContainer = document.getElementById('nav-step-2');
    navContainer.parentNode.insertBefore(errorDiv, navContainer.nextSibling);
    
    // Supprimer le message après 8 secondes
    setTimeout(() => {
      errorDiv.classList.add('fade');
      setTimeout(() => errorDiv.remove(), 500);
    }, 8000);
    
    return false;
  }
}

/**
 * Configure le module de gestion des prompts
 */
window.AppPromptsManager.setup = function() {
  // Vérifier l'existence du conteneur principal de prompts
  const promptsContainer = document.getElementById('all-prompts-container');
  if (!promptsContainer) {
    console.warn("Le conteneur principal des prompts 'all-prompts-container' est introuvable dans le DOM");
    return false;
  } else {
    console.log("Conteneur de prompts trouvé avec succès:", promptsContainer);
  }
  
  // Vérifier l'existence du bouton de copie
  const copyPromptsBtn = document.getElementById('copy-prompts-btn');
  if (!copyPromptsBtn) {
    console.warn("Le bouton 'Copier tous les prompts' est introuvable dans le DOM");
  } else {
    console.log("Bouton de copie trouvé avec succès:", copyPromptsBtn);
  }
  
  return true;
}


// L'initialisation automatique est désactivée pour permettre à app.js de contrôler le timing
