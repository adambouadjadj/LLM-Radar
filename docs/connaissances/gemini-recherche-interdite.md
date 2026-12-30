---
type: fait
certitude: verifie
verifie_le: 2026-12-30
source: https://ai.google.dev/gemini-api/terms (conditions en vigueur au 23/03/2026), section Grounding with Google Search
---
# Conditions d'usage de Gemini avec recherche

## Conclusion

Les conditions de l'API interdisent d'analyser, de mettre en cache ou d'extraire les liens des réponses Gemini ancrées sur Google Search. C'est exactement ce que fait un outil de suivi. LLM Radar interroge donc Gemini sans recherche web.

## Pourquoi

La restriction vise les « Grounded Results ». Les réponses sans ancrage n'y sont pas soumises (lecture du texte, pas une confirmation de Google).

## Comment l'appliquer

- Le connecteur Gemini n'envoie jamais l'outil `google_search`.
- L'interface dit que Gemini répond de mémoire, sans source : son taux de présence mesure ce que le modèle connaît, pas ce que Google affiche.
- Conditions lues pour OpenAI et Perplexity : aucune clause équivalente trouvée dans les pages consultées. Ce n'est pas un avis juridique.

## Révisions
