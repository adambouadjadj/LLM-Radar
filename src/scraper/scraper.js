const puppeteer = require('puppeteer');

/**
 * Scrape les éléments clés d'un site web
 * @param {string} url - L'URL du site à scraper
 * @returns {string} - Le texte combiné des éléments scrapés
 */
async function scrapeWebsite(url) {
  console.log(`Démarrage du scraping pour: ${url}`);
  
  // Vérification de l'URL
  if (!url.startsWith('http')) {
    url = 'https://' + url;
  }
  
  let browser;
  try {
    // Lancement du navigateur
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    
    // Configuration d'un User-Agent réaliste
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.110 Safari/537.36');
    
    // Navigation vers l'URL
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    
    // Extraction des éléments demandés
    const scrapedData = await page.evaluate(() => {
      // Titre de la page
      const title = document.querySelector('title')?.innerText || '';
      
      // Meta description
      const metaDescription = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
      
      // Premier H1
      const h1 = document.querySelector('h1')?.innerText || '';
      
      // Premier paragraphe visible
      const firstParagraph = document.querySelector('p')?.innerText || '';
      
      // Autres textes visibles (optionnel pour enrichir l'analyse)
      const visibleTexts = Array.from(document.querySelectorAll('h2, h3, li'))
        .slice(0, 10)  // Limiter à 10 éléments pour éviter trop de contenu
        .map(el => el.innerText)
        .join(' ');
      
      return { title, metaDescription, h1, firstParagraph, visibleTexts };
    });
    
    console.log('Éléments scrapés avec succès');
    
    // Formatage du texte scrapé
    const scrapedText = `
      TITRE: ${scrapedData.title}
      
      META DESCRIPTION: ${scrapedData.metaDescription}
      
      H1: ${scrapedData.h1}
      
      PREMIER PARAGRAPHE: ${scrapedData.firstParagraph}
      
      TEXTES SUPPLÉMENTAIRES: ${scrapedData.visibleTexts}
    `;
    
    return scrapedText;
  } catch (error) {
    console.error('Erreur lors du scraping:', error);
    throw new Error(`Erreur de scraping: ${error.message}`);
  } finally {
    // Fermeture du navigateur
    if (browser) {
      await browser.close();
      console.log('Navigateur fermé');
    }
  }
}

module.exports = { scrapeWebsite };
