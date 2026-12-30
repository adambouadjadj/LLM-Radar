# Direction visuelle de LLM Radar

Maquette interactive : ouvrir `design/maquette/index.html` dans un navigateur, sans installation. Marques, sites et réponses y sont fictifs. Elle fixe l'apparence et les interactions, pas l'architecture : l'app reste en Next.js, on reprend les jetons, le CSS et le dessin des graphiques.

| Fichier | À reprendre |
| --- | --- |
| `maquette/jetons.css` | couleurs, polices, tailles, espacements, dans les deux thèmes. Tel quel |
| `maquette/style.css` | composants et points de rupture |
| `maquette/app.js` | dessin SVG (`trait`, `echo`, `courbe`, `intervalle`, `duel`), rang (`rang`), textes, comportements |
| `maquette/calculs.js` | KPI de `docs/brief.md`, pour comparer avec le moteur |
| `dashboard.md` | tout ce que la maquette ne montre pas : calculs, états vides, erreurs, 1 à 10 moteurs, mobile |
| `maquette/donnees.js` | données fictives. Ne pas reprendre |
| `maquette/polices/` | Martian Grotesk et Martian Mono, licence OFL jointe, servies en local |

Le bandeau de la maquette permet de passer de 3 à 7 moteurs, et de comparer deux versions : **Proposition**, celle à coder, et **Actuelle**, gardée pour comparer.

## L'idée

**Un trait = une réponse.** Le dashboard montre les réponses elles-mêmes, pas seulement leur moyenne. Hauteur du trait : rang d'apparition de la marque. Tiret : absente. Croix ambre : erreur, non comptée. Le logo reprend ces quatre états. C'est ce qui rend l'outil reconnaissable, donc pas de radar vert, de halo ni d'icône décorative en plus.

## Règles

1. **Une couleur, un sens.** `--signal` désigne la marque suivie, et l'action principale. Cyan retenu : `#3CC8E8` en sombre, `#00708C` en clair. Concurrents en gris, moteurs identifiés par leur nom, jamais par une couleur. La palette émeraude d'origine est abandonnée : le vert se lit comme « bon résultat » à côté d'un chiffre.
   Dans une courbe à plusieurs marques : la vôtre en couleur, une seule autre en encre, au choix, le reste en retrait.
2. **Un taux par moteur, jamais de total.** Les moteurs n'ont pas les mêmes conditions (recherche web ou non). Leurs courbes gardent la même échelle, de 0 à 100.
3. **Jamais un taux seul.** À côté : l'intervalle à 95 % et le nombre de réponses. Pour les taux par prompt, l'intervalle est dans l'infobulle et la page Réponses.
4. **Un rang ou une évolution dit s'il est sûr.** Rang : « derrière » ou « devant » si l'écart est net, sinon « proche de ». Évolution : « écart net » si l'intervalle de la différence exclut zéro, sinon « dans la marge ». Pas de vert ni de rouge.
5. **Du chiffre à la preuve en un clic.** Présence, case, domaine : tout ouvre les réponses concernées, avec le même compte.
6. **Pas de cartes.** Des filets de 1 px et un alignement commun. Rayon de 3 px, aucune ombre hors recherche et volet de lecture.
7. **Une question par écran.** Dashboard : où suis-je cité ? Réponses : qu'a dit le moteur ? Analytics : comment ça évolue ? Concurrents : qui me devance, et où ? Sources : que lit le moteur, et où je manque ? Un nouveau bloc doit répondre à la question de son écran, sinon il va ailleurs.
8. **Le mouvement explique.** L'échogramme se remplit dans l'ordre des lancements, et pendant une mesure la marge se resserre à mesure que les réponses arrivent. Chaque réponse reçue fait pousser son trait, et les appels en cours cherchent leur hauteur. Au dashboard, la courbe se déforme quand on change de moteur et le volet glisse. Rien d'autre ne bouge. Tout est coupé avec `prefers-reduced-motion`.
9. **Les commandes s'effacent.** Le choix actif est un contour, pas un aplat blanc : seules les données sont vives.
10. **Un taux se lit sur un repère vertical**, la bande autour donne l'intervalle. Même forme que les traits de l'échogramme.
11. **Textes** : police à 94 % de largeur, titres à 100 %, phrases courtes, casse normale. Mono réservée aux identifiants de modèle et chemins. 12 px minimum.

## Accessibilité et formats

- Contraste AA dans les deux thèmes, vérifié avec axe (WCAG 2.2 A et AA) sur les onze écrans.
- Échogramme : une seule entrée au Tab, puis flèches et Entrée. Liste des réponses : flèches haut et bas. `Ctrl K` : recherche.
- Chaque case a un libellé lisible par un lecteur d'écran, chaque courbe a son tableau dans Analytics.
- Moins de 940 px : une colonne, menu replié, l'échogramme garde les derniers lancements. Dashboard : voir [dashboard.md](dashboard.md).

## Écrans ajoutés le 2026-12-30

- **Sources** : premier ajout choisi. Trois vues, un moteur à la fois. La barre montre qui est nommé quand la source est là, le repère vertical reporte le taux moyen de la marque. Moins de 10 réponses : pas de barre, seulement « x sur n ».
- **Ce qui a bougé** (Analytics) : validé le 2026-12-30. Seuls les écarts nets sont listés, avec le nombre de faux écarts attendus par hasard.
- **Qui est cité, prompt par prompt** (Concurrents) : validé le 2026-12-30, à la place du tableau « Là où un concurrent vous devance ».
- **Guide de création** : quatre étapes en tête d'écran et une barre en bas, avec un seul gros bouton qui nomme la suite et la raison quand il est bloqué. Elle suit aussi dans Prompts, Moniteurs et Réglages jusqu'à la première mesure.
- **Mesure en cours** (Moniteurs) : un trait par appel, un mur par moteur, à la place d'un indicateur d'attente générique. Le temps restant n'apparaît qu'une fois calculé.
- **Lancer une mesure** : bouton distinct sous Moniteurs. Il montre l'avancement depuis tous les écrans.
- **Fin de mesure** : une bande en tête de tous les écrans, avec les comptes, la cause des erreurs et quoi faire. Elle part quand les résultats sont ouverts ou le message fermé.
- **Bilan de la fiche** (étape 2) : trouvé, à compléter, facultatif. Chaque manque mène à son champ.
- **Ajout de concurrents** : un seul champ pour un ou plusieurs sites, puis une ligne à corriger par concurrent.
- **Dashboard** : version « Proposition » validée par Adam le 2026-12-30. Tout est dans [dashboard.md](dashboard.md).

## Interdits

Dégradés, halos, verre dépoli, pastilles décoratives, majuscules espacées, compteurs animés, camemberts, double axe, jauge ou score inventé.

## À trancher

- **Marge d'erreur** : tranché, voir les limites dans [le brief](../docs/brief.md). L'intervalle est plutôt trop large pour les prompts suivis et ne dit rien des autres questions. Dit à l'écran dans Analytics.
- **Coût estimé** : la maquette suppose 4 000 tokens lus et 800 écrits. L'app doit utiliser la moyenne mesurée.

## Inspirations

- [Peec AI](https://docs.peec.ai/understanding-your-dashboard) : évolution, puis marques, puis sources, puis réponses. L'ordre se lit bien. D'après leurs [captures publiques](https://peec.ai/product/ai-visibility), un rang dit en une phrase se comprend plus vite qu'un chiffre seul. Sept courbes de couleurs vives à la fois et un axe coupé (48 à 52 %), non.
- [Profound](https://docs.tryprofound.com/answer-engine-insights/interpret) : un clic sur un point ouvre les réponses derrière, un principe qu'on suit aussi. Hausses et baisses listées, utile à condition de ne garder que les écarts nets. Matrice colorée, lisible si elle tient en une seule teinte. Axe coupé où une baisse de 4 points ressemble à une chute, non.
- [Ahrefs Brand Radar](https://help.ahrefs.com/en/articles/11064852-what-is-brand-radar-and-how-to-use-it) : barre partagée entre « la marque » et « les autres seulement », claire du premier coup d'œil. Douze marques sur une courbe, non.
- [Semrush](https://www.semrush.com/blog/ai-search-with-semrush-one/) : score sur 100 dans une jauge, sans calcul visible à l'écran, non.
- [Qwairy](https://digitiz.fr/qwairy-outil-geo/), d'après un test publié et leurs [captures publiques](https://www.qwairy.co) : coût affiché avant de lancer, à garder. À éviter : cinq jauges de couleurs différentes, cinq mesures sur la même courbe, et jusqu'à dix signaux par ligne de prompt (pastilles, logos, barres, badges).
- [Linear](https://linear.app/now/behind-the-latest-design-refresh) : navigation en retrait, moins de filets et d'icônes.
- [Représenter l'incertitude](https://data.europa.eu/apps/data-visualisation-guide/more-intuitive-visualisation-of-uncertainty) : montrer les observations et une bande douce plutôt que des barres d'erreur.
