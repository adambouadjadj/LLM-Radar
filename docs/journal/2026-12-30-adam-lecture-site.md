---
date: 2026-12-30
auteur: Adam
sujet: Lecture du site bloquée dans « Nouveau suivi »
---
# Lecture du site bloquée dans « Nouveau suivi »

Session menée par Claude Code en autonomie, sur `travail/lecture-site`.

## Fait

- « Lire le site » essaie l'adresse saisie, puis avec www, puis en http si rien n'est précisé, seulement après une panne connue, et la fiche le signale. 20 s au total, 6 s pour se connecter.
- Le message dit la vraie cause : certificat, site introuvable, connexion refusée, délai, refus de lecture automatique.
- Après un échec, « Continuer à la main » passe en bouton principal et garde l'adresse.

## Décidé

« Lire le site essaie aussi www », dans [decisions.md](../decisions.md).

## Appris

abcroisiere.com sans www présente en https un certificat prévu pour un autre site (`ERR_TLS_CERT_ALTNAME_INVALID`). Avec www, la page répond normalement. L'app remplaçait toute erreur réseau par « Le site n'a pas répondu. ».

## Inconnues

- La fiche complétée par OpenAI à partir de cette page : pas essayée ici, l'appel est payant.
- Un site qui refuse vraiment les robots : le code le prévoit, pas essayé sur un vrai site.

## Suite

Relecture, fusion dans `master`, puis essai par Adam.
