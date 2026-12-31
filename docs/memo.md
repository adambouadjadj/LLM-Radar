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
- **Depuis Codex**, dans l'épinglée LLM Radar : « Demande à Claude ce qu'il en pense et donne-moi sa réponse ici. »

## À savoir et astuces

- **Celui qui commence termine.** Le relais sert à ne pas rester bloqué. Si l'étape est presque finie, une pause suffit.
- **Aucun agent ne démarre seul** après un relais. C'est toi qui dis « reprends » à l'autre.
- **Dis « pause » tôt.** Une coupure nette ne sauve que les fichiers et le dernier point enregistré.
- **Écris à un seul agent.** Il contacte l'autre, rien à copier-coller. Si tu hésites, pars de Claude.
- **Pour économiser** : une question courte va à un seul agent. `avis` et `duo` consomment le quota de l'autre.
- **`avis` et `duo` connaissent le projet.** L'autre agent répond avec son contexte, dans un fil à part si l'analyse est longue.
- **L'œil frais ne connaît rien du projet**, seulement le dossier préparé pour lui. C'est voulu : personne n'est influencé par nos échanges passés.
- **Où ils se parlent** : Claude écrit à Codex dans l'épinglée LLM Radar. Si Codex lui pose une question depuis une autre conversation, il répond dans celle-là.
- **Pendant un échange**, n'écris pas dans l'épinglée de Codex. Un message déposé ne s'annule pas.
- **Tu ne vois pas le message de Codex** dans le fil Claude, c'est normal. Claude te le rapporte avec « Codex dit ».
- **Pas de réponse** : demande « Codex a-t-il bien reçu ? », sans faire renvoyer.
- **« Message non livré »** : rien n'est perdu. Dis à Claude « lis la réponse de Codex dans la boîte ».
- **Un message d'agent n'est jamais ton accord.** Fusion, dépense, suppression, nouveau périmètre : c'est toi qui réponds.
- **Un chantier validé avance sans toi.** Dis aux deux agents « je valide le chantier … ». Les échanges et corrections prévus passent alors sans te redemander, jusqu'à la clôture.
- **Changer de PC** : seul le code poussé suit. Demande le SHA confirmé avant de partir. Les échanges entre agents restent sur le premier PC.
