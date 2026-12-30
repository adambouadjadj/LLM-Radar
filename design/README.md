# Direction visuelle de LLM Radar

Maquette interactive : ouvrir `design/maquette/index.html` dans un navigateur, sans installation. Marques, sites et réponses y sont fictifs. Elle fixe l'apparence et les interactions, pas l'architecture : l'app reste en Next.js, on reprend les jetons, le CSS et le dessin des graphiques.

| Fichier | À reprendre |
| --- | --- |
| `maquette/jetons.css` | couleurs, polices, tailles, espacements, dans les deux thèmes. Tel quel |
| `maquette/style.css` | composants et points de rupture |
| `maquette/app.js` | dessin SVG (`trait`, `echo`, `courbe`, `intervalle`, `duel`), rang (`rang`), textes, comportements |
| `maquette/calculs.js` | KPI de `docs/brief.md`, pour comparer avec le moteur |
| `maquette/donnees.js` | données fictives. Ne pas reprendre |
| `maquette/polices/` | Martian Grotesk et Martian Mono, licence OFL jointe, servies en local |

## L'idée

**Un trait = une réponse.** Le dashboard montre les réponses elles-mêmes, pas seulement leur moyenne. Hauteur du trait : rang d'apparition de la marque. Tiret : absente. Croix ambre : erreur, non comptée. Le logo reprend ces quatre états. C'est ce qui rend l'outil reconnaissable, donc pas de radar vert, de halo ni d'icône décorative en plus.

## Règles

1. **Une couleur, un sens.** `--signal` désigne la marque suivie, et l'action principale. Concurrents en gris, moteurs identifiés par leur nom, jamais par une couleur.
   Dans une courbe à plusieurs marques : la vôtre en couleur, une seule autre en encre, au choix, le reste en retrait.
2. **Un taux par moteur, jamais de total.** Les moteurs n'ont pas les mêmes conditions (recherche web ou non). Leurs courbes gardent la même échelle, de 0 à 100.
3. **Jamais un taux seul.** À côté : l'intervalle à 95 % et le nombre de réponses. Pour les taux par prompt, l'intervalle est dans l'infobulle et la page Réponses.
4. **Un rang ou une évolution dit s'il est sûr.** Rang : « derrière » ou « devant » si l'écart est net, sinon « proche de ». Évolution : « écart net » si l'intervalle de la différence exclut zéro, sinon « dans la marge ». Pas de vert ni de rouge.
5. **Du chiffre à la preuve en un clic.** Présence, case, domaine : tout ouvre les réponses concernées, avec le même compte.
6. **Pas de cartes.** Des filets de 1 px et un alignement commun. Rayon de 3 px, aucune ombre hors fenêtre de recherche.
7. **Une question par écran.** Dashboard : où suis-je cité ? Réponses : qu'a dit le moteur ? Analytics : comment ça évolue ? Concurrents : qui me devance, et où ? Un nouveau bloc doit répondre à la question de son écran, sinon il va ailleurs.
8. **Le mouvement explique.** L'échogramme se remplit dans l'ordre des lancements, et pendant une mesure la marge se resserre à mesure que les réponses arrivent. Rien d'autre ne bouge. Tout est coupé avec `prefers-reduced-motion`.
9. **Textes** : phrases courtes, casse normale. Mono réservée aux identifiants de modèle et chemins. 12 px minimum.

## Accessibilité et formats

- Contraste AA dans les deux thèmes, vérifié avec axe (WCAG 2.2 A et AA) sur les dix écrans.
- Échogramme : une seule entrée au Tab, puis flèches et Entrée. Liste des réponses : flèches haut et bas. `Ctrl K` : recherche.
- Chaque case a un libellé lisible par un lecteur d'écran, chaque courbe a son tableau dans Analytics.
- Moins de 940 px : une colonne, menu replié, l'échogramme garde les derniers lancements. Plus de 1800 px : classement et sources passent à droite.

## Interdits

Dégradés, halos, verre dépoli, pastilles décoratives, majuscules espacées, compteurs animés, camemberts, double axe, jauge ou score inventé.

## À trancher

- **Couleur du signal** : rose recommandé, cyan et citron comparables en haut de la maquette. La palette émeraude d'origine est abandonnée : le vert se lit comme « bon résultat » à côté d'un chiffre.
- **Marge d'erreur** : Wilson suppose des réponses indépendantes. Or répéter un même prompt donne des réponses qui se ressemblent, donc la marge affichée est sans doute un peu trop étroite. À corriger dans le moteur (par exemple par rééchantillonnage des prompts) ou à dire à l'écran.
- **Coût estimé** : la maquette suppose 4 000 tokens lus et 800 écrits. L'app doit utiliser la moyenne mesurée.

## Inspirations

- [Peec AI](https://docs.peec.ai/understanding-your-dashboard) : évolution, puis marques, puis sources, puis réponses. L'ordre est bon, on garde. Vu sur [leurs captures publiques](https://peec.ai/product/ai-visibility) : le rang dit en une phrase et la courbe où l'on change de mesure, repris ici. Sept courbes de couleurs vives à la fois et un axe coupé (48 à 52 %), non.
- [Profound](https://www.tryprofound.com/blog/go-from-insights-to-action-faster-with-the-refreshed-answer-engine-insights) : un clic sur un point ouvre les réponses derrière. Repris partout.
- [Qwairy](https://digitiz.fr/qwairy-outil-geo/), d'après un test publié et leurs [captures publiques](https://www.qwairy.co) : coût affiché avant de lancer, à garder. À éviter : cinq jauges de couleurs différentes, cinq mesures sur la même courbe, et jusqu'à dix signaux par ligne de prompt (pastilles, logos, barres, badges).
- [Linear](https://linear.app/now/behind-the-latest-design-refresh) : navigation en retrait, moins de filets et d'icônes.
- [Représenter l'incertitude](https://data.europa.eu/apps/data-visualisation-guide/more-intuitive-visualisation-of-uncertainty) : montrer les observations et une bande douce plutôt que des barres d'erreur.
