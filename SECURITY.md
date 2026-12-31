# Security and local data

[English](#english) · [Français](#français) · [README](README.md)

Using Compose? Follow the [Docker volume instructions](docs/docker.md#english) for storage and recovery. Avec Compose, suivez le [guide du volume Docker](docs/docker.md#français) pour le stockage et la restauration.

## English

**Use LLM Radar on a trusted, single-user computer.** There is no login. The supplied start command binds to loopback. [Host and origin checks](src/proxy.ts) do not protect against other users or processes on the same machine. Keep the port off public networks and do not forward it through a proxy.

### What leaves the machine?

| Action | Destination and data |
| --- | --- |
| Open the demo | [Simulated answers](src/moteurs/demo.ts) are generated locally without contacting model providers. Clicking an external link in the browser can still contact that site. |
| Import a brand or competitor | The server [fetches the public page](src/generation/site.ts) and may follow redirects. Use a public URL without tokens or private query parameters. |
| Request AI assistance | The [assistant](src/generation/assistant.ts) uses the first configured provider in application order. For a profile it sends the URL and extracted page content. For questions it sends brand details, competitor names, country and personas. These calls can be billed separately. |
| Run a live measurement | [Selected providers](src/moteurs/index.ts) receive their API credentials and the unchanged prompt. OpenAI and Perplexity also receive the configured country for web search. Review each provider’s data terms before sending sensitive content. |

Next.js has its own telemetry. Set `NEXT_TELEMETRY_DISABLED=1` before building and running to opt out.

### Storage and recovery

- The [data directory](src/base/connexion.ts) defaults to `data/`. To isolate a run, set `LLM_RADAR_DATA` to a private absolute directory outside the repository before starting. Git ignores the default folder. Custom locations may have different rules.
- `cles.json` stores API keys **in plaintext**. Saved keys are never sent back to the browser. Restrict access to the folder. If a key leaks, revoke it at the provider, then replace it in **Réglages**.
- `radar.sqlite` holds prompts, profiles, raw responses and history. Treat exports and backups as sensitive. [Automatic copies](src/base/sauvegarde.ts) in `sauvegardes/` exclude the key file. The app keeps four routine copies and two pre-migration copies. It checks weekly coverage while running and makes a copy after the first completed non-demo run with valid answers. Keep a protected copy on another disk.
- **Restore** by stopping the server and setting aside the current `radar.sqlite`, `radar.sqlite-wal` and `radar.sqlite-shm` together if present. Copy a backup into the data directory as `radar.sqlite`. Check the restored history in an isolated folder without keys first. Restored schedules may be due as soon as the server starts.
- Deleting a project leaves earlier backups intact. To remove local records, stop the server, verify the selected directory and remove the app’s database files, key file and backups. Account for separately saved CSV files and copies.

### Report a vulnerability

Use **Security → Report a vulnerability** on GitHub if available. If no private channel is listed, use a public issue only to request one, without disclosing the flaw. Share the affected revision, impact and minimal steps using fictional data privately. Never attach credentials, a database, raw logs or real answers.

## Français

**Utilisez LLM Radar sur une machine de confiance, pour une seule personne.** Il n’y a pas d’authentification. La commande de démarrage écoute sur la boucle locale. Les [contrôles de l’hôte et de l’origine](src/proxy.ts) ne protègent pas des autres utilisateurs ou processus locaux. Gardez le port hors des réseaux publics et ne le relayez pas via un proxy.

### Que transmet l’application ?

| Action | Destinataire et données |
| --- | --- |
| Ouvrir la démo | Les [réponses simulées](src/moteurs/demo.ts) sont produites localement, sans appel aux moteurs. Un clic sur un lien externe peut toutefois contacter le site. |
| Importer une marque ou un concurrent | Le serveur [lit la page publique](src/generation/site.ts) et peut suivre des redirections. Utilisez une URL publique sans jeton ni paramètre privé. |
| Demander l’aide d’une IA | L’[assistant](src/generation/assistant.ts) utilise le premier fournisseur configuré dans l’ordre de l’application. Pour la fiche, il envoie l’URL et le contenu extrait de la page. Pour les questions, il transmet des éléments de la fiche, les noms des concurrents, le pays et les personas. Ces appels peuvent être facturés séparément. |
| Lancer une mesure réelle | Les [fournisseurs choisis](src/moteurs/index.ts) reçoivent chacun leur clé et le prompt tel quel. OpenAI et Perplexity reçoivent aussi le pays choisi pour la recherche web. Vérifiez leurs conditions avant d’envoyer un contenu sensible. |

Next.js a sa propre télémétrie. Pour la désactiver, définissez `NEXT_TELEMETRY_DISABLED=1` avant la compilation et le démarrage.

### Stockage et restauration

- Le [dossier de données](src/base/connexion.ts) est `data/` par défaut. Pour isoler un essai, définissez `LLM_RADAR_DATA` avant le lancement avec le chemin absolu d’un dossier privé hors dépôt. Git ignore le dossier par défaut. Cette règle ne couvre pas forcément un autre emplacement.
- `cles.json` contient les clés API **en clair**. Le serveur ne renvoie jamais les clés enregistrées au navigateur. Limitez l’accès au dossier. En cas de fuite, révoquez la clé chez le fournisseur puis remplacez-la dans **Réglages**.
- `radar.sqlite` contient les prompts, les fiches, les réponses brutes et l’historique. Protégez les exports et les sauvegardes. Les [copies automatiques](src/base/sauvegarde.ts) dans `sauvegardes/` excluent le fichier de clés. L’application garde quatre copies courantes et deux d’avant migration. Elle veille à faire une copie par semaine quand elle tourne et une après la première mesure hors démo terminée avec des réponses valides. Gardez une copie protégée sur un autre disque.
- **Pour restaurer**, arrêtez le serveur et mettez de côté ensemble `radar.sqlite`, `radar.sqlite-wal` et `radar.sqlite-shm` s’ils existent. Copiez une sauvegarde dans le dossier de données sous le nom `radar.sqlite`. Vérifiez d’abord l’historique restauré dans un dossier isolé sans clés. Des mesures programmées peuvent être dues dès le démarrage.
- Supprimer un suivi conserve les sauvegardes précédentes. Pour tout effacer localement, arrêtez le serveur, vérifiez le dossier choisi et retirez les fichiers de base de l’application, les clés et les sauvegardes. Pensez aussi aux CSV et copies conservés ailleurs.

### Signaler une faille

Sur GitHub, utilisez **Security → Report a vulnerability** si cette option est disponible. Si aucun canal privé n’est indiqué, demandez-en un dans une issue publique sans décrire la faille. Transmettez en privé la révision concernée, l’impact et les étapes minimales sur données fictives. Ne joignez jamais de clé, de base, de journaux bruts ou de réponses réelles.
