# Kickoff : refonte de LLM Radar

Lire d'abord `AGENTS.md`, `docs/brief.md` et `docs/decisions.md`. Une étape = une branche `travail/...` poussée, avec journal et état à jour.

1. **Fondations.** Règles, skills, docs, scripts de synchro et de suivi. Ancien code retiré.
2. **Moteur.** Base SQLite, connecteurs OpenAI, Perplexity et Gemini, détection des mentions, KPI, file d'exécution. Tests sur réponses simulées.
3. **Interface.** Parcours de création, dashboard et tous les écrans du brief, branchés sur la base. Mode démo étiqueté.
4. **Planification et finition.** Relances automatiques, export, essai de bout en bout dans un navigateur, README.
5. **Publication.** Licence MIT, contrôle automatique GitHub Actions (`npm run check` et `npm run build`).
6. **Essai avec de vraies clés.** Par Adam : un lancement court par moteur, puis comparaison avec la note `docs/connaissances/api-moteurs.md`.
