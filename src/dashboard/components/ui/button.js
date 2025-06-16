/**
 * Composant Button de shadcn/ui
 * Adapté pour une utilisation sans React/JSX
 */

const { cn } = require('../../lib/utils');

/**
 * Crée un bouton stylisé selon les variantes spécifiées
 * @param {Object} options - Options du bouton
 * @param {string} options.variant - Variante du bouton (default, outline, ghost, link)
 * @param {string} options.size - Taille du bouton (default, sm, lg)
 * @param {string} options.className - Classes CSS additionnelles
 * @param {boolean} options.disabled - État désactivé
 * @param {string} options.text - Texte du bouton
 * @returns {HTMLButtonElement} - Élément bouton
 */
function Button(options = {}) {
  const {
    variant = 'default',
    size = 'default',
    className = '',
    disabled = false,
    text = 'Button',
    onClick = () => {}
  } = options;

  // Classes de base pour tous les boutons
  const baseClasses = 'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background';
  
  // Classes spécifiques aux variantes
  const variantClasses = {
    default: 'bg-primary text-primary-foreground hover:bg-primary/90',
    destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
    outline: 'border border-input hover:bg-accent hover:text-accent-foreground',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
    ghost: 'hover:bg-accent hover:text-accent-foreground',
    link: 'underline-offset-4 hover:underline text-primary'
  };
  
  // Classes spécifiques aux tailles
  const sizeClasses = {
    default: 'h-10 py-2 px-4',
    sm: 'h-9 px-3 rounded-md',
    lg: 'h-11 px-8 rounded-md'
  };
  
  // Création du bouton
  const button = document.createElement('button');
  button.className = cn(
    baseClasses,
    variantClasses[variant] || variantClasses.default,
    sizeClasses[size] || sizeClasses.default,
    className
  );
  button.disabled = disabled;
  button.textContent = text;
  button.addEventListener('click', onClick);
  
  return button;
}

module.exports = Button;
