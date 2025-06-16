# Scraper

Ce dossier contient les scripts de scraping web utilisant Puppeteer ou Playwright.

## Contenu

- `scraper.js` : Module principal pour l'extraction de données des sites web
  - Fonction principale : `scrapeWebsite(url)`
  - Extrait les métadonnées, le contenu et les fonctionnalités des sites web
  - Utilise Puppeteer pour naviguer et extraire les données

## Utilisation

```javascript
const { scrapeWebsite } = require('./scraper/scraper');

// Scraper un site web
const websiteData = await scrapeWebsite('https://example.com');
```
