# Docker Compose

[English](#english) · [Français](#français) · [Commandes / Commands](#compose)

## English

Use Docker Compose v2 with Linux containers on a trusted single-user machine. Start with the [quick start](../README.md#quick-start). Open [LLM Radar](http://127.0.0.1:3210) and choose **Ouvrir la démo**. No keys required.

The [Compose service](../compose.yaml) publishes one port on IPv4 loopback. The app has no login. Other local users, privileged Docker users and containers sharing its network may be able to access it. Keep it on its own network. Never publish this port to the internet. See [security and data handling](../SECURITY.md#english).

- Set `RADAR_PORT` in your shell before starting if 3210 is busy. Set `RADAR_TZ` to an IANA time zone such as `America/Montreal` for schedules. The default is `Europe/Paris`. Keep both settings when recreating the service.
- The named volume `donnees` holds the database, automatic copies and any API keys in plain text under `/app/data`. This is separate from the native installation. Use one process per volume. Keep the same Compose project name to reuse your history. **Removing the volume erases the data.**
- You can close the browser. The host, network and Docker must stay up for scheduled runs. A restart policy can restart a stopped process. An unhealthy status alone does not restart it. After downtime, the scheduler makes at most one catch-up run per overdue monitor.
- Before updating, export and test a copy using the [commands below](#compose). Keep it on a separate protected disk. The export contains history and schedules, without API keys. Treat it as private. On a new version, the server can migrate the database and run due monitors at startup.
- To test recovery, use a **new project name** and stop the original service first. Verify dates, answers and schedules before adding keys. Never run two copies with the same live schedules. The original volume remains intact.

## Français

Utilisez Docker Compose v2 avec des conteneurs Linux sur une machine personnelle de confiance. Suivez [l’installation](../README.fr.md#installation), ouvrez [LLM Radar](http://127.0.0.1:3210) et choisissez **Ouvrir la démo**. Aucune clé requise.

Le [service Compose](../compose.yaml) publie un port sur la boucle locale IPv4. L’application n’a pas de connexion utilisateur. Les autres utilisateurs du poste, les administrateurs Docker et les conteneurs sur son réseau peuvent y avoir accès. Gardez son réseau séparé. N’exposez jamais ce port sur Internet. Voir la [gestion des données](../SECURITY.md#français).

- Si le port 3210 est occupé, définissez `RADAR_PORT` dans le terminal avant le lancement. Pour planifier les mesures, `RADAR_TZ` accepte un fuseau IANA comme `America/Montreal`. Le fuseau par défaut est `Europe/Paris`. Conservez les deux réglages à chaque recréation du service.
- Le volume nommé `donnees` conserve sous `/app/data` la base, les sauvegardes automatiques et les éventuelles clés en clair. Il est indépendant de l’installation native. Gardez un seul processus par volume et le même nom de projet Compose pour retrouver votre historique. **Supprimer ce volume efface les données.**
- Le navigateur peut être fermé. La machine, le réseau et Docker doivent rester disponibles pour les mesures programmées. Le redémarrage automatique peut relancer un processus arrêté. Un état dégradé seul ne déclenche aucun redémarrage. Après une coupure, chaque moniteur en retard effectue au plus un rattrapage.
- Avant une mise à jour, exportez et vérifiez une copie avec les [commandes ci-dessous](#compose). Gardez-la sur un autre disque protégé. Elle contient l’historique et les programmations, sans les clés. Elle reste confidentielle. La nouvelle version peut migrer la base et exécuter des mesures dues au démarrage.
- Pour vérifier une restauration, prenez un **nouveau nom de projet** et arrêtez le service d’origine. Vérifiez dates, réponses et programmations avant de saisir des clés. Ne faites jamais tourner deux copies avec les mêmes programmations réelles. Le volume initial reste intact.

## Compose

### 1. Status / État

`/sante` checks HTTP and SQLite without calling a provider. La sonde vérifie le serveur et SQLite sans appel à un moteur. Une réponse HTTP 204 indique le succès.

```sh
docker compose ps
docker compose logs --tail 30 radar
```

### 2. Export / Copie

The first command replaces the last manual export on the volume only after checking the new copy. Wait for it to print `/app/data/export.sqlite` before running the second command. Choose an unused private destination **outside the repository**.

La première commande remplace le dernier export manuel du volume après vérification de la nouvelle copie. Attendez l’affichage de `/app/data/export.sqlite` avant la seconde commande. Choisissez une destination privée et libre **hors du dépôt**.

```sh
docker compose exec -T radar node copie.mjs exporter
docker compose cp radar:/app/data/export.sqlite ../radar-copie.sqlite
```

### 3. Restore / Restauration

Use the same revision for the first check. Replace `radar-reprise` everywhere if already used. The import refuses to overwrite an existing database.

Faites la première vérification avec la même version. Remplacez partout `radar-reprise` si ce nom existe déjà. L’import refuse d’écraser une base existante.

```sh
docker compose stop
docker compose -p radar-reprise build
docker compose -p radar-reprise run --rm --no-deps -v ../radar-copie.sqlite:/copie.sqlite:ro radar node copie.mjs restaurer
docker compose -p radar-reprise up -d --wait
```

After inspecting the restored history, stop the test and return to the original. Après vérification de l’historique, arrêtez l’essai et revenez au volume initial.

```sh
docker compose -p radar-reprise down
docker compose up -d --wait
```

### 4. Update / Mise à jour

After the backup check, switch to the chosen revision, then rebuild. Après contrôle de la copie, passez à la version souhaitée puis reconstruisez l’image.

```sh
docker compose up --build -d --wait
```

[Container test / Test du conteneur](../scripts/verifier-docker.mjs) · [CI](../.github/workflows/controle.yml) · [Volumes](https://docs.docker.com/engine/storage/volumes/) · [Restart policies / Redémarrage](https://docs.docker.com/engine/containers/start-containers-automatically/)
