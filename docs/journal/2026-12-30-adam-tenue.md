---
date: 2026-12-30
auteur: Adam
sujet: Tenue d'un suivi quotidien, sauvegardes et dates passées
---
# Tenue d'un suivi quotidien, sauvegardes et dates passées

Session menée par Claude Code, sur la branche `travail/tenue`.

## Fait

- Essai avec un an de mesures simulées, à 3 puis 6 moteurs : [chiffres](../connaissances/charge.md).
- Lecture limitée à la période affichée, calculs gardés tant que la base ne change pas, réponses brutes compressées à l'écriture.
- Planification : un passage dû pendant une autre mesure part juste après au lieu d'être perdu. Un appel jamais parti faute de réseau est réessayé.
- Sauvegarde automatique de la base, chaque semaine et avant chaque mise à jour du schéma, sans les clés.
- Prompts à date passée : version à venir proposée, pour un prompt ou pour tous, à relire puis enregistrer.
- Refus d'OpenAI pour plafond de dépense ou crédit épuisé, et de Gemini pour offre gratuite absente du pays : dits clairement, sans nouvel essai.
- Détection : domaine collé en fin de phrase compté comme source, « H & M », « E. Leclerc ».
- Écran Prompts : le moteur et le prompt sont dits dans le nom des liens de chiffres.
- Essayé avec de faux moteurs : passages en retard, corrections de dates, réglages, en clair et en sombre, à 375, 1440 et 3440 px, sans erreur console ni défaut axe.

## Décidé

Voir les lignes du jour dans [decisions.md](../decisions.md).

## Inconnues

- La mise en veille réelle du PC n'a pas été essayée, seulement une coupure réseau simulée et une application rouverte après des passages manqués.
- Les nouveaux refus viennent de la documentation, pas d'un vrai appel.

## Suite

- Relire puis fusionner `travail/tenue`.
- Choisir la proposition de dashboard avant de la coder.
