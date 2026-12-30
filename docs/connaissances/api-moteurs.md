---
type: fait
certitude: verifie
verifie_le: 2026-12-30
source: developers.openai.com/api/docs, docs.perplexity.ai, aistudio.google.com/docs (lus le 2026-12-30). Aucun appel réel effectué.
---
# API des moteurs

## Conclusion

| | OpenAI | Perplexity | Gemini |
| --- | --- | --- | --- |
| Endpoint | `POST api.openai.com/v1/responses` | `POST api.perplexity.ai/v1/agent` | `POST generativelanguage.googleapis.com/v1beta/models/{modele}:generateContent` |
| Modèle par défaut | `gpt-6.2-sol` | `perplexity/sonar` | `gemini-3.8-flash` |
| Recherche web | outil `web_search`, forcé par `tool_choice: "required"` | outil `web_search`, forcé de la même façon | non utilisée, voir [la note dédiée](gemini-recherche-interdite.md) |
| Sources | `annotations` de type `url_citation`, plus `action.sources` | élément `search_results`, marqueurs `[1]` ou `[web:1]` dans le texte | aucune |
| Requêtes lancées | `web_search_call.action.queries` | `search_results.queries` | aucune |
| Plafond de sortie | `max_output_tokens` à 25 000, raisonnement compris. Atteint : `status: incomplete`, facturé | `max_output_tokens` à 25 000. La doc parle d'un budget pour tout l'appel. Atteint : `status: incomplete`. Présence de `usage` dans ce cas : non documentée | non fixé |
| Coût | calculé depuis `usage` | fourni dans `usage.cost.total_cost` | calculé depuis `usageMetadata` |

Prix en dollars par million de tokens (entrée / sortie) : `gpt-6.2-sol` 2 / 10, `gpt-6.1-terra` 1 / 5, `gpt-6-luna` 0,10 / 0,50, `perplexity/sonar` 0,25 / 2,50, `gemini-3.8-flash` 0,75 / 3,75 jusqu'au 31/12/2026 puis 1,50 / 7,50, `gemini-3.5-flash-lite` 0,30 / 2,50. Recherche : 10 $ les 1000 appels chez OpenAI, 2,50 $ chez Perplexity.

## Pourquoi

- `gpt-4o-search-preview` est arrêté depuis le 23/07/2026, `gpt-4o` s'arrête le 14/01/2027.
- Le support de Sonar Chat Completions a pris fin le 27/09/2026. L'Agent API le remplace.
- `gemini-2.5-flash` et `gemini-2.5-pro` sont arrêtés depuis le 01/12/2026.

## Comment l'appliquer

Les identifiants et les prix vivent dans `src/moteurs/catalogue.ts`. À revérifier avant de changer un modèle.

## Révisions
