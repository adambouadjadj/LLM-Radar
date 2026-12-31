# Roadmap

[English](#english) · [Français](#français) · [README](README.md)

## English

The [project status](docs/etat.md) tracks work in progress and pending decisions. The [product brief](docs/brief.md) defines scope. Both are maintained in French.

| Status | What that means |
| --- | --- |
| Available in this tree | Single-user local monitoring with three API adapters, scheduled runs, answer inspection, source analysis, CSV export and [offline evaluation](docs/evaluation.md). |
| Needs validation | Can users explain a change between periods, spot a competitor’s advantage on one prompt and distinguish consulted pages from cited sources? Try **Analytics**, **Concurrents** and **Sources** in the demo. |
| Open decisions | Identifying brands outside the tracking list and adding another engine require separate approval. Neither has a delivery date. |
| Outside the current scope | Hosted accounts, multi-user access and sentiment analysis. A mention alone says nothing about whether the model recommends a brand. |

To help, [report a reproducible case](CONTRIBUTING.md) where a displayed result is hard to interpret. Include the prompt, selected engine, period and expected outcome using only fictional data.

## Français

L’[état du projet](docs/etat.md) recense les travaux en cours et les décisions en attente. Le [brief](docs/brief.md) définit le périmètre.

| État | Ce que cela signifie |
| --- | --- |
| Disponible dans cette version | Suivi individuel en local, trois connecteurs API, planification, lecture des réponses, analyse des sources, export CSV et [évaluation hors ligne](docs/evaluation.md). |
| À vérifier à l’usage | Peut-on expliquer un écart entre périodes, repérer l’avantage d’un concurrent sur un prompt et distinguer pages consultées et sources citées ? Essayez **Analytics**, **Concurrents** et **Sources** dans la démo. |
| À décider | Repérer des marques hors de la liste suivie et ajouter un autre moteur nécessitent chacun une validation. Aucune date annoncée. |
| Hors périmètre actuel | Comptes hébergés, accès multi-utilisateur et analyse de sentiment. Une mention seule ne permet pas de conclure à une recommandation. |

Pour aider, [signalez un cas reproductible](CONTRIBUTING.md#français) où un chiffre reste difficile à interpréter. Indiquez le prompt, le moteur, la période et le résultat attendu sur des données fictives uniquement.
