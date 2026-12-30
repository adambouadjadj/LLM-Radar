# Décisions

La plus récente en haut. « Agent, à valider » : choix pris pendant le travail autonome, facile à changer.

| Date | Décision | Raison | Qui |
| --- | --- | --- | --- |
| 2026-12-30 | Gemini interrogé sans recherche web | Les conditions de l'API interdisent d'analyser les réponses ancrées sur Google Search, voir [la note](connaissances/gemini-recherche-interdite.md) | Agent, à valider |
| 2026-12-30 | Aucune consigne système ajoutée au prompt | L'ancienne demandait de citer des marques, donc faussait la mesure | Agent, à valider |
| 2026-12-30 | Prompts de type marque exclus du taux de présence | Le nom est dans la question, la réponse le reprend presque toujours | Agent, à valider |
| 2026-12-30 | Taux avec intervalle de Wilson et répétitions (3 par défaut) | Les réponses varient d'un lancement à l'autre, un seul essai ne dit rien | Agent, à valider |
| 2026-12-30 | Recherche web forcée chez OpenAI (`tool_choice: required`) | Sans elle, pas de sources ni de domaines cités comparables d'un lancement à l'autre | Agent, à valider |
| 2026-12-30 | Modèle OpenAI par défaut `gpt-6.2-sol`, modifiable | Présenté par OpenAI comme le modèle du quotidien. `gpt-6-luna` coûte 20 fois moins en tokens | Agent, à valider |
| 2026-12-30 | Next.js, `node:sqlite`, graphiques SVG maison | Stack déjà connue d'Adam, installation sans module natif, aucune ressource tierce | Agent, à valider |
| 2026-12-30 | Clés dans `data/cles.json`, en clair, sur la machine | Un chiffrement local avec la clé à côté ne protégerait rien. Dit clairement dans l'interface | Agent, à valider |
| 2026-12-30 | Score 0 à 1 de l'ancienne version abandonné | Barème arbitraire. Remplacé par présence, position et part de voix | Agent, à valider |
| 2026-12-30 | Mode démo avec marques fictives | Montrer l'outil sans clé ni chiffre inventé sur de vraies marques | Agent, à valider |
| 2026-12-30 | Repartir de zéro en gardant le parcours et le visuel | Aucune version plus complète trouvée, voir [ancienne version](connaissances/ancienne-version.md) | Adam |
| 2026-12-30 | Usage local, chacun ses clés, sans compte | Multi-utilisateur et connexion plus tard si besoin | Adam |
| 2026-12-30 | Même méthode de travail sur tous les projets : règles, journal, coffre Obsidian, /reprise, /fin-session | Garder le contexte d'une session à l'autre. Chaque projet garde ses infos chez lui | Adam |
