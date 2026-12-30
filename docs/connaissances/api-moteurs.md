---
type: fait
certitude: verifie
verifie_le: 2026-12-30
source: developers.openai.com/api/docs, docs.perplexity.ai, aistudio.google.com/docs (lus le 2026-12-30). Constats sur une première mesure réelle le 2026-12-30, 36 appels par moteur.
---
# API des moteurs

## Conclusion

| | OpenAI | Perplexity | Gemini |
| --- | --- | --- | --- |
| Endpoint | `POST api.openai.com/v1/responses` | `POST api.perplexity.ai/v1/agent` | `POST generativelanguage.googleapis.com/v1beta/models/{modele}:generateContent` |
| Modèle par défaut | `gpt-6.2-sol` | `perplexity/sonar` | `gemini-3.8-flash` |
| Recherche web | outil `web_search`, forcé par `tool_choice: "required"` | outil `web_search`, forcé de la même façon | non utilisée, voir [la note dédiée](gemini-recherche-interdite.md) |
| Sources | `annotations` de type `url_citation`, plus `action.sources` | élément `search_results`, marqueurs `[1]` ou `[web:1]`, ou liens écrits dans le texte | aucune |
| Requêtes lancées | `web_search_call.action.queries` | `search_results.queries` | aucune |
| Plafond de sortie | `max_output_tokens` à 25 000, raisonnement compris. Atteint : `status: incomplete`, facturé | `max_output_tokens` à 25 000. La doc parle d'un budget pour tout l'appel. Atteint : `status: incomplete`. Présence de `usage` dans ce cas : non documentée | non fixé |
| Coût | calculé depuis `usage` | fourni dans `usage.cost.total_cost` | calculé depuis `usageMetadata` |

Prix en dollars par million de tokens (entrée / sortie) : `gpt-6.2-sol` 2 / 10, `gpt-6.1-terra` 1 / 5, `gpt-6-luna` 0,10 / 0,50, `perplexity/sonar` 0,25 / 2,50, `gemini-3.8-flash` 0,75 / 3,75 jusqu'au 31/12/2026 puis 1,50 / 7,50, `gemini-3.5-flash-lite` 0,30 / 2,50. Recherche : 10 $ les 1000 appels chez OpenAI, 2,50 $ chez Perplexity.

## Constaté avec Perplexity, 3 appels réels

- Sans consigne ajoutée, aucune réponse ne portait de marqueur `[n]`. Une sur trois citait par des liens dans le texte, deux ne citaient rien malgré 15 et 30 pages consultées. `annotations` était vide. Trois réponses ne permettent pas de conclure sur la fréquence des citations.
- Une ou deux séries de recherches par réponse, malgré `tool_choice: required` : la boucle s'arrête bien avant 3 étapes.
- Coût total 0,0198 $, pour 0,02 $ estimé. Le cache de lecture est déjà inclus dans `total_cost`.
- Réponses de 294 à 519 tokens, loin du plafond, en 5 à 7 secondes.

## Constaté sur la première mesure réelle, 36 appels par moteur

| | OpenAI | Perplexity | Gemini |
| --- | --- | --- | --- |
| Réponses reçues | 36 | 36 | 4 |
| Coût moyen par réponse | environ 0,056 $ | 0,0095 $ | 0,0068 $ |
| Estimation d'avant | 0,036 $ | 0,007 $ | 0,0057 $ |

- Les 72 réponses d'OpenAI et de Perplexity sont complètes, avec un texte identique à celui de l'API : 71 à 459 mots, 155 en médiane.
- Gemini : 12 appels sans réponse pendant 3 minutes, puis un refus de quota. Cause probable, non confirmée : la limite du palier gratuit. Le détail du refus n'était pas enregistré, il l'est maintenant.
- Un refus 429 de Gemini peut venir du crédit, d'une limite par jour ou par minute : `quotaId` et `retryDelay` le disent.
- OpenAI facture moins cher les tokens relus en cache (par million : 0,10 $, 0,05 $ et 0,01 $ pour `gpt-6.2-sol`, `gpt-6.1-terra` et `gpt-6-luna`). Leur écriture en cache coûte 25 % de plus.
- Perplexity laisse parfois dans son texte un repère de citation interne, en caractères privés Unicode. Il est masqué à l'affichage.

## Pourquoi

- `gpt-4o-search-preview` est arrêté depuis le 23/07/2026, `gpt-4o` s'arrête le 14/01/2027.
- Le support de Sonar Chat Completions a pris fin le 27/09/2026. L'Agent API le remplace.
- `gemini-2.5-flash` et `gemini-2.5-pro` sont arrêtés depuis le 01/12/2026.

## Comment l'appliquer

Les identifiants et les prix vivent dans `src/moteurs/catalogue.ts`. À revérifier avant de changer un modèle.

## Révisions
