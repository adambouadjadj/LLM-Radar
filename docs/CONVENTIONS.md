# Conventions de Nommage et de Codage - PromptWatch FR

Ce document décrit les conventions de nommage et de codage à suivre pour le projet PromptWatch FR afin d'assurer la cohérence et la maintenabilité du code.

## 1. Nommage des Fichiers

- **Routes :** Utiliser le suffixe `-Routes.js`. Le nom du fichier doit être au pluriel si la route gère une collection de ressources, ou au singulier si elle gère une ressource spécifique ou une action. Préférer le camelCase pour le nom de la ressource.
  - *Exemple :* `projectRoutes.js`, `analysisRoutes.js`, `indexRoutes.js`

- **Contrôleurs :** Utiliser le suffixe `-Controller.js`. Le nom du fichier doit correspondre à la ressource gérée, en camelCase.
  - *Exemple :* `projectController.js`, `analysisController.js`

- **Services :** Utiliser le suffixe `-Service.js`. Le nom du fichier doit correspondre au domaine métier ou à la ressource gérée, en camelCase.
  - *Exemple :* `projectService.js`, `analysisService.js`, `databaseService.js`

- **Middlewares :** Utiliser le suffixe `-Middleware.js` ou un nom descriptif en camelCase suivi de `.js`.
  - *Exemple :* `errorHandler.js`, `authMiddleware.js`

- **Modèles de Base de Données (si applicable) :** Nom de la table/collection au singulier, en PascalCase, suivi de `.model.js`.
  - *Exemple :* `Project.model.js`

- **Utilitaires :** Nom descriptif en camelCase, suivi de `.js`.
  - *Exemple :* `logger.js`, `validationUtils.js`

- **Tests :** Utiliser le suffixe `.test.js` ou `.spec.js` et placer les fichiers de test à côté des fichiers qu'ils testent ou dans un dossier `__tests__` dédié.
  - *Exemple :* `projectService.test.js`

## 2. Nommage des Variables et Fonctions

- **Variables :** Utiliser `camelCase`.
  - *Exemple :* `const projectId = ...;`
- **Fonctions :** Utiliser `camelCase`.
  - *Exemple :* `async function getProjectById(id) { ... }`
- **Classes :** Utiliser `PascalCase`.
  - *Exemple :* `class ProjectService { ... }`
- **Constantes :** Utiliser `UPPER_SNAKE_CASE`.
  - *Exemple :* `const DEFAULT_PORT = 3000;`

## 3. Style de Code

- Utiliser un formateur de code (comme Prettier) et un linter (comme ESLint) avec une configuration partagée pour maintenir un style de code uniforme.
- Préférer `async/await` pour la gestion de l'asynchronisme.
- Utiliser des commentaires clairs et concis pour expliquer la logique complexe.

## 4. Structure des Modules

- **Routes :** Doivent uniquement gérer la définition des routes et appeler les fonctions des contrôleurs correspondantes.
- **Contrôleurs :** Doivent extraire les paramètres de la requête (`req.params`, `req.body`, `req.query`), appeler les services appropriés, et formater la réponse (`res.status().json()`). La validation des entrées peut également y être effectuée.
- **Services :** Doivent contenir la logique métier principale, interagir avec la base de données (via des gestionnaires de base de données ou des ORM/ODMs), et effectuer des opérations complexes. Ils ne doivent pas dépendre directement de `req` ou `res` d'Express.

## 5. Gestion des Erreurs

- Utiliser un middleware global de gestion des erreurs pour centraliser la logique de réponse en cas d'erreur.
- Les services doivent lancer des erreurs spécifiques (ou des erreurs avec des codes/types spécifiques) que le middleware peut interpréter pour renvoyer des réponses HTTP appropriées.

---
*Ce document est évolutif et sera mis à jour au besoin.*