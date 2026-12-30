---
type: fait
certitude: verifie
verifie_le: 2026-12-30
source: developers.openai.com/api/docs, docs.perplexity.ai, aistudio.google.com/docs (lus le 2026-12-30). Coûts moyens constatés à l'usage.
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

## Repères de coût et de refus

| | OpenAI | Perplexity | Gemini |
| --- | --- | --- | --- |
| Coût moyen par réponse | environ 0,06 $ | environ 0,01 $ | environ 0,007 $ |

- Un refus 429 de Gemini peut venir du crédit, d'une limite par jour ou par minute : `quotaId` et `retryDelay` le disent.
- OpenAI facture moins cher les tokens relus en cache (par million : 0,10 $, 0,05 $ et 0,01 $ pour `gpt-6.2-sol`, `gpt-6.1-terra` et `gpt-6-luna`). Leur écriture en cache coûte 25 % de plus.
- OpenAI donne sa limite par jour dans le message (« requests per day (RPD) »), sans code distinct de la limite par minute. Un pays refusé donne un 403 `unsupported_country_region_territory` : ce n'est pas la clé. Formes couvertes par des tests, pas encore vues en vrai.
- Perplexity laisse parfois dans son texte un repère de citation interne, en caractères privés Unicode. Il est masqué à l'affichage.

## Tarifs réduits pour une mesure qui peut attendre

Lu dans la doc officielle le 2026-12-30, pas encore essayé.

| | Remise | Avec la recherche web | Condition |
| --- | --- | --- | --- |
| OpenAI, `background: true` et `background_options.completion_window` | 30 % sur les tokens à `2h`, 40 % à `8h`. Les recherches restent à 10 $ les 1000 | Non précisé. La doc conseille le mode arrière-plan avec `web_search`, et ne cite que trois conditions pour la remise, sans parler des outils | `service_tier: default`, pas de `stream`. Bêta publique. Le délai est visé, pas garanti |
| OpenAI, Flex | aucune | sans objet | refusé par `gpt-6.2-sol` |
| Perplexity, Batch | aucune pour `perplexity/sonar` | oui | sans intérêt ici |
| Gemini, Flex ou Batch | 50 % sur les tokens | non utilisée | réponse plus lente |

- `store: false` : la doc ne dit pas combien de temps une réponse `2h` ou `8h` reste lisible. Avec la fenêtre par défaut, c'est environ 10 minutes. Pour la retrouver après une fermeture de l'application, l'essai part avec `store: true`.
- `scripts/essai-arriere-plan.mjs` fait l'essai avec un seul appel facturé, puis lit le résultat sans frais.

## Pourquoi

- `gpt-4o-search-preview` est arrêté depuis le 23/07/2026, `gpt-4o` s'arrête le 14/01/2027.
- Le support de Sonar Chat Completions a pris fin le 27/09/2026. L'Agent API le remplace.
- `gemini-2.5-flash` et `gemini-2.5-pro` sont arrêtés depuis le 01/12/2026.

## Comment l'appliquer

Les identifiants et les prix vivent dans `src/moteurs/catalogue.ts`. À revérifier avant de changer un modèle.

## Révisions
