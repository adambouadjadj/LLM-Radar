/**
 * Composant Card de shadcn/ui
 * Adapté pour une utilisation sans React/JSX
 */

const { cn } = require('../../lib/utils');

/**
 * Crée une carte avec en-tête, contenu et pied de page optionnels
 */
const Card = {
  /**
   * Crée l'élément principal de la carte
   * @param {Object} options - Options de la carte
   * @param {string} options.className - Classes CSS additionnelles
   * @returns {HTMLDivElement} - Élément div de la carte
   */
  create(options = {}) {
    const { className = '' } = options;
    
    const card = document.createElement('div');
    card.className = cn(
      'rounded-lg border bg-card text-card-foreground shadow-sm',
      className
    );
    
    return card;
  },
  
  /**
   * Crée l'en-tête de la carte
   * @param {Object} options - Options de l'en-tête
   * @param {string} options.className - Classes CSS additionnelles
   * @param {string} options.title - Titre de la carte
   * @param {string} options.description - Description de la carte
   * @returns {HTMLDivElement} - Élément div de l'en-tête
   */
  createHeader(options = {}) {
    const { className = '', title = '', description = '' } = options;
    
    const header = document.createElement('div');
    header.className = cn(
      'flex flex-col space-y-1.5 p-6',
      className
    );
    
    if (title) {
      const titleEl = document.createElement('h3');
      titleEl.className = 'text-2xl font-semibold leading-none tracking-tight';
      titleEl.textContent = title;
      header.appendChild(titleEl);
    }
    
    if (description) {
      const descEl = document.createElement('p');
      descEl.className = 'text-sm text-muted-foreground';
      descEl.textContent = description;
      header.appendChild(descEl);
    }
    
    return header;
  },
  
  /**
   * Crée le contenu de la carte
   * @param {Object} options - Options du contenu
   * @param {string} options.className - Classes CSS additionnelles
   * @param {string} options.content - Contenu HTML ou texte
   * @returns {HTMLDivElement} - Élément div du contenu
   */
  createContent(options = {}) {
    const { className = '', content = '' } = options;
    
    const contentEl = document.createElement('div');
    contentEl.className = cn(
      'p-6 pt-0',
      className
    );
    
    if (content) {
      if (typeof content === 'string') {
        contentEl.innerHTML = content;
      } else if (content instanceof HTMLElement) {
        contentEl.appendChild(content);
      }
    }
    
    return contentEl;
  },
  
  /**
   * Crée le pied de page de la carte
   * @param {Object} options - Options du pied de page
   * @param {string} options.className - Classes CSS additionnelles
   * @returns {HTMLDivElement} - Élément div du pied de page
   */
  createFooter(options = {}) {
    const { className = '' } = options;
    
    const footer = document.createElement('div');
    footer.className = cn(
      'flex items-center p-6 pt-0',
      className
    );
    
    return footer;
  }
};

module.exports = Card;
