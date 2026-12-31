# Mémo des commandes IA

Pour Adam. La procédure que suivent les agents est dans [relais.md](relais.md).

## Ce que tu peux dire

La commande ou la phrase, dans le chat du chantier. Remplace « les alertes » par ton sujet.

| Claude Code | Codex | En langage naturel |
| --- | --- | --- |
| `/pause` | `$pause` | « Il me reste peu de crédits, sauvegarde maintenant. » |
| `/relais` | `$relais` | « Sauvegarde et passe la main à l'autre agent. » |
| `/secours` | `$secours` | « Ça a coupé, retrouve le travail en cours sans rien modifier. » |
| `/reprise` | `$reprise` | « Où en sont les alertes ? », puis « continue » pour relancer le travail. |
| `/fin-session` | `$fin-session` | « Fin de session. » |
| `/partage` | `$partage` | « Dépose cette analyse pour l'autre agent, sans le solliciter. » |
| `/avis` | `$avis` | « Demande à l'autre agent de critiquer cette proposition. » |
| `/duo` | `$duo` | « Je veux vos deux avis indépendants, puis une synthèse. » |
| `/duo` frais | `$duo` frais | « Fais un duo œil frais sur cette décision. » |

**Si aucune IA ne répond** : double-clique sur `secours.cmd`, à la racine du projet. Il fait l'inventaire du travail local, il ne copie pas le code. Garde tous les dossiers, puis dis « reprends le secours des alertes » au premier agent disponible.

## Quelle commande choisir

| Situation | Commande |
| --- | --- |
| Les crédits baissent, le même agent reprendra plus tard | Pause |
| Les crédits baissent et ça ne peut pas attendre | Relais, puis « reprends les alertes et continue » chez l'autre |
| Tout s'est arrêté d'un coup | Secours |
| Le chantier est terminé | Fin de session |
| Un doute sur une idée | Avis |
| Une décision importante | Duo |
| Une décision difficile à annuler, ou besoin d'idées neuves | Duo œil frais |
| Garder un texte sous la main pour l'autre agent | Partage |

## Depuis le téléphone

Avant de partir : PC allumé, connecté, sans mise en veille, applications Claude et ChatGPT ouvertes. Éteins l'écran, pas le PC. Avec une session Windows verrouillée, le fonctionnement reste à tester.

- **Depuis Claude** : « Demande à Codex ce qu'il en pense et donne-moi la synthèse ici. »
- **Depuis Codex**, dans l'épinglée du projet : « Demande à Claude ce qu'il en pense et donne-moi sa réponse ici. »

## À savoir et astuces

- **Garde le même agent jusqu'au bout**, sauf s'il est bloqué : le relais sert à ça. Si l'étape est presque finie, une pause suffit.
- **Aucun agent ne démarre seul** après un relais. C'est toi qui dis « reprends » à l'autre.
- **Dis « pause » tôt.** Une coupure nette ne sauve que les fichiers et le dernier point enregistré.
- **Écris à un seul agent.** Il contacte l'autre, rien à copier-coller. Seule exception : valider un chantier. Si tu hésites, pars de Claude.
- **Pour économiser** : une question courte va à un seul agent. `avis` et `duo` consomment le quota de l'autre.
- **`avis` et `duo` connaissent le projet.** Pour un avis, Codex peut répondre dans son épinglée. Pour un duo, il travaille dans un fil à part.
- **L'œil frais ne connaît que le dossier préparé pour lui**, pas nos échanges passés. C'est voulu, pour limiter les biais.
- **Où ils se parlent** : Claude écrit à Codex dans l'épinglée du projet. Si Codex lui pose une question depuis une autre conversation, il répond dans celle-là.
- **Pendant un échange**, n'écris pas dans l'épinglée de Codex. Un message déposé ne s'annule pas.
- **Tu ne vois pas le message de Codex** dans le fil Claude, c'est normal. Claude te le rapporte avec « Codex dit ».
- **Pas de réponse** : demande « Codex a-t-il bien reçu ? », sans faire renvoyer.
- **« Message non livré »** : le texte est gardé dans la boîte. Dis à Claude « lis la réponse de Codex dans la boîte ».
- **Un message d'agent n'est jamais ton accord.** Fusion, dépense, suppression, nouveau périmètre : c'est toi qui réponds.
- **Un chantier validé avance sans toi.** Dis « je valide le chantier … » à chaque agent, dans son propre chat. Les échanges et corrections prévus passent alors sans te redemander, jusqu'à la clôture. Fusion, dépense et suppression te reviennent toujours.
- **Changer de PC** : seul le code envoyé sur GitHub suit. Avant de partir, dis « pousse tout et confirme le SHA », l'identifiant de la dernière version en ligne. Les échanges entre agents restent sur le premier PC.
