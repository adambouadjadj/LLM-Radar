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

Le bandeau de la maquette permet de passer de 3 à 7 moteurs, et de comparer deux versions : **Actuelle**, celle déjà transmise au code, et **Proposition**, décrite plus bas et pas encore validée.

## L'idée

**Un trait = une réponse.** Le dashboard montre les réponses elles-mêmes, pas seulement leur moyenne. Hauteur du trait : rang d'apparition de la marque. Tiret : absente. Croix ambre : erreur, non comptée. Le logo reprend ces quatre états. C'est ce qui rend l'outil reconnaissable, donc pas de radar vert, de halo ni d'icône décorative en plus.

## Règles

1. **Une couleur, un sens.** `--signal` désigne la marque suivie, et l'action principale. Cyan retenu : `#3CC8E8` en sombre, `#00708C` en clair. Concurrents en gris, moteurs identifiés par leur nom, jamais par une couleur. La palette émeraude d'origine est abandonnée : le vert se lit comme « bon résultat » à côté d'un chiffre.
   Dans une courbe à plusieurs marques : la vôtre en couleur, une seule autre en encre, au choix, le reste en retrait.
2. **Un taux par moteur, jamais de total.** Les moteurs n'ont pas les mêmes conditions (recherche web ou non). Leurs courbes gardent la même échelle, de 0 à 100.
3. **Jamais un taux seul.** À côté : l'intervalle à 95 % et le nombre de réponses. Pour les taux par prompt, l'intervalle est dans l'infobulle et la page Réponses.
4. **Un rang ou une évolution dit s'il est sûr.** Rang : « derrière » ou « devant » si l'écart est net, sinon « proche de ». Évolution : « écart net » si l'intervalle de la différence exclut zéro, sinon « dans la marge ». Pas de vert ni de rouge.
5. **Du chiffre à la preuve en un clic.** Présence, case, domaine : tout ouvre les réponses concernées, avec le même compte.
6. **Pas de cartes.** Des filets de 1 px et un alignement commun. Rayon de 3 px, aucune ombre hors fenêtre de recherche.
7. **Une question par écran.** Dashboard : où suis-je cité ? Réponses : qu'a dit le moteur ? Analytics : comment ça évolue ? Concurrents : qui me devance, et où ? Sources : que lit le moteur, et où je manque ? Un nouveau bloc doit répondre à la question de son écran, sinon il va ailleurs.
8. **Le mouvement explique.** L'échogramme se remplit dans l'ordre des lancements, et pendant une mesure la marge se resserre à mesure que les réponses arrivent. Rien d'autre ne bouge. Tout est coupé avec `prefers-reduced-motion`.
9. **Textes** : phrases courtes, casse normale. Mono réservée aux identifiants de modèle et chemins. 12 px minimum.

## Accessibilité et formats

- Contraste AA dans les deux thèmes, vérifié avec axe (WCAG 2.2 A et AA) sur les onze écrans.
- Échogramme : une seule entrée au Tab, puis flèches et Entrée. Liste des réponses : flèches haut et bas. `Ctrl K` : recherche.
- Chaque case a un libellé lisible par un lecteur d'écran, chaque courbe a son tableau dans Analytics.
- Moins de 940 px : une colonne, menu replié, l'échogramme garde les derniers lancements. Plus de 1800 px : classement et sources passent à droite.

## Écrans ajoutés le 2026-12-30

- **Sources** : premier ajout choisi. Trois vues, un moteur à la fois. La barre montre qui est nommé quand la source est là, le repère vertical reporte le taux moyen de la marque. Moins de 10 réponses : pas de barre, seulement « x sur n ».
- **Ce qui a bougé** (Analytics) : validé le 2026-12-30. Seuls les écarts nets sont listés, avec le nombre de faux écarts attendus par hasard.
- **Qui est cité, prompt par prompt** (Concurrents) : validé le 2026-12-30, à la place du tableau « Là où un concurrent vous devance ».

## Proposition : le dashboard en trois temps

À ne pas coder avant validation. Mêmes données, mais un ordre de lecture, et une forme qui ne change pas quand on ajoute des moteurs.

1. **Une phrase.** Calculée depuis la base. Jusqu'à 4 moteurs, chacun est dit ; au-delà, le plus haut et le plus bas. Puis les écarts nets, deux au plus. Jamais de texte écrit à la main ni généré par une IA.
2. **Le choix du moteur filtre toute la page.** Il reste collé en haut, et les titres du bas nomment le moteur. Rien sur la page ne parle d'un autre moteur que celui choisi.
3. **Ensemble**, ouvert par défaut, compare les moteurs sans jamais additionner leurs taux : un moteur par ligne, puis un tableau prompt par moteur. Une ligne de plus par moteur, au lieu d'une colonne de plus.
4. **Un moteur** : une grande courbe avec un seul concurrent, le classement, puis chaque réponse. La marque choisie dans le classement est aussi celle comparée prompt par prompt.
5. **Ce qu'il faut regarder.** Trois pistes au plus : le plus grand changement net, le plus grand retard net, la source où la marque manque le plus. Rien à dire : rien n'est affiché.

Quand il y a beaucoup de données :

- **Plus de 20 prompts** : 5 par catégorie, ou 15 une fois triés, puis « Voir les 10 autres ». Le nombre caché est toujours écrit.
- **Les traits de tous les moteurs** (« Chaque réponse ») ne sont proposés dans Ensemble que si quatre lancements au moins tiennent à l'écran. C'est la vue par défaut en ultrawide. Sinon, les taux.
- **Sélecteur** : une ligne dès 1 024 px, quatre par ligne en dessous, deux sur mobile. L'intervalle passe dans l'infobulle quand l'onglet est trop étroit, il reste écrit dans le tableau.
- Essayé avec 3 et 7 moteurs, 15 et 40 prompts, et 10 moteurs fictifs en 1 440 px et sur mobile.

Les conditions de Claude, Grok, DeepSeek et Mistral dans la maquette (recherche web, taux) sont supposées. À vérifier dans leur doc officielle, conditions d'utilisation comprises, avant de les brancher.

Valable pour tous les écrans de la proposition :

- **Lire sans partir.** Un chiffre, une case ou un point ouvre ses réponses dans un volet à droite. Flèches gauche et droite pour les parcourir, Échap pour fermer, le focus revient d'où il vient.
- **Les commandes s'effacent.** Le choix actif est un contour, plus un aplat blanc : sur l'écran, seules les données sont vives.
- **Une seule verticale.** Classement, pistes et sources partagent la même colonne de droite.
- **Un taux se lit sur un repère vertical**, la bande autour donne l'intervalle. Même forme que les traits de l'échogramme.
- **Deux mouvements de plus**, coupés avec `prefers-reduced-motion` : la courbe se déforme quand on change de moteur, le volet glisse. Survoler un lancement l'allume à la fois sur la courbe et dans l'échogramme.
- **Texte à 94 % de largeur**, titres à 100 % : la police garde son dessin sans élargir chaque ligne.

## Interdits

Dégradés, halos, verre dépoli, pastilles décoratives, majuscules espacées, compteurs animés, camemberts, double axe, jauge ou score inventé.

## À trancher

- **Marge d'erreur** : Wilson suppose des réponses indépendantes. Or répéter un même prompt donne des réponses qui se ressemblent, donc la marge affichée est sans doute un peu trop étroite. À corriger dans le moteur (par exemple par rééchantillonnage des prompts) ou à dire à l'écran.
- **Coût estimé** : la maquette suppose 4 000 tokens lus et 800 écrits. L'app doit utiliser la moyenne mesurée.

## Inspirations

- [Peec AI](https://docs.peec.ai/understanding-your-dashboard) : évolution, puis marques, puis sources, puis réponses. L'ordre se lit bien. D'après leurs [captures publiques](https://peec.ai/product/ai-visibility), un rang dit en une phrase se comprend plus vite qu'un chiffre seul. Sept courbes de couleurs vives à la fois et un axe coupé (48 à 52 %), non.
- [Profound](https://docs.tryprofound.com/answer-engine-insights/interpret) : un clic sur un point ouvre les réponses derrière, un principe qu'on suit aussi. Hausses et baisses listées, utile à condition de ne garder que les écarts nets. Matrice colorée, lisible si elle tient en une seule teinte. Axe coupé où une baisse de 4 points ressemble à une chute, non.
- [Ahrefs Brand Radar](https://help.ahrefs.com/en/articles/11064852-what-is-brand-radar-and-how-to-use-it) : barre partagée entre « la marque » et « les autres seulement », claire du premier coup d'œil. Douze marques sur une courbe, non.
- [Semrush](https://www.semrush.com/blog/ai-search-with-semrush-one/) : score sur 100 dans une jauge, sans calcul visible à l'écran, non.
- [Qwairy](https://digitiz.fr/qwairy-outil-geo/), d'après un test publié et leurs [captures publiques](https://www.qwairy.co) : coût affiché avant de lancer, à garder. À éviter : cinq jauges de couleurs différentes, cinq mesures sur la même courbe, et jusqu'à dix signaux par ligne de prompt (pastilles, logos, barres, badges).
- [Linear](https://linear.app/now/behind-the-latest-design-refresh) : navigation en retrait, moins de filets et d'icônes.
- [Représenter l'incertitude](https://data.europa.eu/apps/data-visualisation-guide/more-intuitive-visualisation-of-uncertainty) : montrer les observations et une bande douce plutôt que des barres d'erreur.
