/**
 * Module de gestion de l'analyse initiale du site web
 */

// Créer le namespace global pour l'analyse de site
window.AppSiteAnalysis = {};

// Variables privées du module
window.AppSiteAnalysis._elements = {
  urlForm: null,
  websiteUrlInput: null,
  saveBtn: null,
  descriptionCourte: null,
  descriptionLongue: null,
  featuresContainer: null,
  personaNom: null,
  personaAge: null,
  personaProfil: null,
  personaObjectifs: null
};

/**
 * Remplit le formulaire avec les résultats d'analyse reçus
 * @param {Object} data - Données d'analyse du site
 */
window.AppSiteAnalysis.populateResultsForm = function(data) {
  const elements = window.AppSiteAnalysis._elements;
  
  // Descriptions
  elements.descriptionCourte.value = data.description_courte || '';
  elements.descriptionLongue.value = data.description_longue || '';
  
  // Features
  elements.featuresContainer.innerHTML = '';
  if (data.features && Array.isArray(data.features)) {
    data.features.forEach((feature, index) => {
      const featureDiv = document.createElement('div');
      featureDiv.className = 'feature-item input-group mb-2';
      featureDiv.innerHTML = `
        <span class="input-group-text">${index + 1}</span>
        <input type="text" class="form-control feature-input" value="${feature}" data-index="${index}">
      `;
      elements.featuresContainer.appendChild(featureDiv);
    });
  }
  
  // Persona
  if (data.persona) {
    elements.personaNom.value = data.persona.nom || '';
    elements.personaAge.value = data.persona.age || '';
    elements.personaProfil.value = data.persona.profil || '';
    elements.personaObjectifs.value = data.persona.objectifs || '';
  }
};

/**
 * Charge les données d'un projet existant
 * @param {string} projectId - ID du projet à charger
 */
window.AppSiteAnalysis.loadProjectData = async function(projectId) {
  try {
    window.AppUtils.showLoading('loading-project');
    
    const response = await fetch(`/api/projects/${projectId}`);
    
    if (!response.ok) {
      throw new Error('Impossible de charger les données du projet');
    }
    
    const data = await response.json();
    console.log('Projet chargé:', data);
    
    // Mise à jour de l'état global
    window.appState.currentProjectId = projectId;
    window.appState.analysisResult = data;
    
    // Remplir le formulaire avec les données du projet
    window.AppSiteAnalysis.populateResultsForm(data);
    
    // Passer à l'étape 2
    window.AppStepper.goToStep(2);
  } catch (error) {
    console.error('Erreur lors du chargement du projet:', error);
    window.AppUtils.showError('Impossible de charger le projet: ' + error.message, 'project-error');
    
    // Supprimer l'ID invalide du localStorage
    localStorage.removeItem('currentProjectId');
  } finally {
    window.AppUtils.hideLoading('loading-project');
  }
}

/**
 * Initialise le module d'analyse de site
 */
window.AppSiteAnalysis.setupSiteAnalysis = function() {
  console.log('Initialisation du module site-analysis.js');
  
  const elements = window.AppSiteAnalysis._elements;
  
  // Récupérer les éléments DOM nécessaires
  elements.urlForm = document.getElementById('url-form');
  elements.websiteUrlInput = document.getElementById('website-url');
  elements.saveBtn = document.getElementById('save-btn');
  
  console.log('Éléments DOM récupérés :', { 
    urlForm: elements.urlForm ? 'trouvé' : 'non trouvé', 
    websiteUrlInput: elements.websiteUrlInput ? 'trouvé' : 'non trouvé',
    saveBtn: elements.saveBtn ? 'trouvé' : 'non trouvé'
  });
  
  // Champs du formulaire
  elements.descriptionCourte = document.getElementById('description-courte');
  elements.descriptionLongue = document.getElementById('description-longue');
  elements.featuresContainer = document.getElementById('features-container');
  elements.personaNom = document.getElementById('persona-nom');
  elements.personaAge = document.getElementById('persona-age');
  elements.personaProfil = document.getElementById('persona-profil');
  elements.personaObjectifs = document.getElementById('persona-objectifs');
  
  // Ajouter un bouton pour ajouter des features
  const addFeatureButton = document.getElementById('add-feature-btn');
  if (addFeatureButton) {
    addFeatureButton.addEventListener('click', () => {
      const featureItems = document.querySelectorAll('.feature-input');
      const newIndex = featureItems.length;
      
      const featureDiv = document.createElement('div');
      featureDiv.className = 'feature-item input-group mb-2';
      featureDiv.innerHTML = `
        <span class="input-group-text">${newIndex + 1}</span>
        <input type="text" class="form-control feature-input" data-index="${newIndex}">
      `;
      elements.featuresContainer.appendChild(featureDiv);
    });
  }
  
  // Si le formulaire existe, ajouter l'événement de soumission
  if (elements.urlForm) {
    elements.urlForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      console.log('Formulaire URL soumis');
      
      // Récupérer l'URL saisie par l'utilisateur
      const url = elements.websiteUrlInput.value.trim();
      if (!url) {
        window.AppUtils.showError('Veuillez entrer une URL valide', 'url-error');
        return;
      }
      
      // Validation d'URL basique
      try {
        new URL(url); // Vérifie que l'URL est dans un format valide
      } catch (error) {
        window.AppUtils.showError('URL invalide. Veuillez entrer une URL complète (ex: https://example.com)', 'url-error');
        return;
      }
      
      // Masquer les erreurs précédentes
      window.AppUtils.hideError('url-error');
      
      // Afficher l'indicateur de chargement
      window.AppUtils.showLoading();
      
      try {
        // Envoi de l'URL au serveur pour analyse
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ url })
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || `Erreur ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Résultats d\'analyse reçus:', data);
        
        // Mettre à jour l'état global avec les résultats
        window.appState.currentProjectId = data.project_id;
        window.appState.analysisResult = data;
        
        // Sauvegarder l'ID du projet dans localStorage pour récupération ultérieure
        localStorage.setItem('currentProjectId', data.project_id);
        
        // Remplir le formulaire avec les résultats reçus
        window.AppSiteAnalysis.populateResultsForm(data);
        
        // Passer à l'étape suivante
        window.AppStepper.goToStep(2);
      } catch (error) {
        console.error('Erreur lors de l\'analyse du site:', error);
        window.AppUtils.showError(`Erreur lors de l'analyse: ${error.message}`, 'url-error');
      } finally {
        window.AppUtils.hideLoading();
      }
    });
  } else {
    console.error('Formulaire URL non trouvé dans le DOM');
  }
  
  // Écouter les événements de mise à jour des données une fois qu'elles sont chargées
  if (elements.saveBtn) {
    elements.saveBtn.addEventListener('click', async () => {
      // S'assurer qu'un projet est ouvert
      if (!window.appState.currentProjectId) {
        console.error('Impossible de sauvegarder: aucun projet ouvert');
        return;
      }
      
      // Récupérer toutes les valeurs du formulaire
      const updatedData = {
        description_courte: elements.descriptionCourte.value,
        description_longue: elements.descriptionLongue.value,
        features: Array.from(document.querySelectorAll('.feature-input')).map(input => input.value),
        persona: {
          nom: elements.personaNom.value,
          age: elements.personaAge.value,
          profil: elements.personaProfil.value,
          objectifs: elements.personaObjectifs.value
        }
      };
      
      // Mise à jour de l'état global
      window.appState.analysisResult = updatedData;
      
      try {
        // Envoi des données mises à jour au serveur
        const response = await fetch('/api/projects/' + window.appState.currentProjectId, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            ...updatedData,
            project_id: window.appState.currentProjectId
          })
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Erreur lors de la sauvegarde');
        }
        
        // Affichage d'une confirmation sous forme de toast
        const successToast = document.createElement('div');
        successToast.className = 'alert alert-success alert-dismissible fade show mt-3';
        successToast.innerHTML = `
          <strong>Succès !</strong> Modifications enregistrées avec succès.
          <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fermer"></button>
        `;
        
        // Insérer le message après le bouton de sauvegarde
        elements.saveBtn.parentNode.insertBefore(successToast, elements.saveBtn.nextSibling);
        
        // Supprimer automatiquement le message après 4 secondes
        setTimeout(() => {
          successToast.classList.remove('show');
          setTimeout(() => successToast.remove(), 500);
        }, 4000);
        
        console.log('Données mises à jour pour le projet', window.appState.currentProjectId);
      } catch (error) {
        console.error('Erreur lors de la sauvegarde:', error);
        
        // Affichage d'une erreur sous forme de notification
        const errorToast = document.createElement('div');
        errorToast.className = 'alert alert-danger alert-dismissible fade show mt-3';
        errorToast.innerHTML = `
          <strong>Erreur !</strong> Impossible d'enregistrer les modifications: ${error.message}
          <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fermer"></button>
        `;
        
        // Insérer le message après le bouton de sauvegarde
        elements.saveBtn.parentNode.insertBefore(errorToast, elements.saveBtn.nextSibling);
        
        // Supprimer automatiquement le message après 6 secondes
        setTimeout(() => {
          errorToast.classList.remove('show');
          setTimeout(() => errorToast.remove(), 500);
        }, 6000);
      }
    });
  }
  
  // Charger les données du projet si un ID est présent dans localStorage
  const savedProjectId = localStorage.getItem('currentProjectId');
  if (savedProjectId) {
    window.AppSiteAnalysis.loadProjectData(savedProjectId);
  }
}

