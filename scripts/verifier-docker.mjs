// Test local à Docker Compose, avec deux projets jetables et des données fictives.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const projet = 'essai-' + randomUUID();
const reprise = projet + '-reprise';
const dossier = mkdtempSync(join(tmpdir(), 'radar-'));
const copie = join(dossier, 'copie.sqlite');

function commande(dans, ...args) {
  // Port attribué par Docker pour ne pas solliciter une installation existante.
  return execFileSync('docker', ['compose', '-f', 'compose.yaml', '-p', dans, ...args], {
    env: { ...process.env, RADAR_PORT: '0' }, encoding: 'utf8',
    stdio: ['ignore', 'pipe', args[0] === 'run' ? 'pipe' : 'inherit'], windowsHide: true,
  }).trim();
}

function demarrer(dans) {
  commande(dans, 'up', '--build', '--detach', '--wait', '--wait-timeout', '120');
  const adresse = commande(dans, 'port', 'radar', '3210');
  assert.match(adresse, /^127\.0\.0\.1:[1-9]\d*$/);
  assert.notEqual(commande(dans, 'exec', '-T', 'radar', 'id', '-u'), '0');
  return 'http://' + adresse;
}

async function retrouver(url) {
  const accueil = await fetch(url);
  assert.equal(accueil.status, 200);
  assert.equal(accueil.url, url + '/p/1');
  assert.match(await accueil.text(), /Escale Bleue/);
}

try {
  const url = demarrer(projet);
  assert.equal((await fetch(url + '/sante')).status, 204);
  assert.equal((await fetch(url + '/nouveau', {
    method: 'POST', headers: { Origin: 'https://ailleurs.example' },
  })).status, 403);
  const page = await (await fetch(url + '/nouveau')).text();
  const style = page.match(/href="(\/_next\/static\/[^"]+\.css[^"]*)"/)?.[1];
  assert.ok(style);
  assert.equal((await fetch(url + style)).status, 200);
  // Envoyer le véritable formulaire de création de démo sans JavaScript.
  const formulaire = page.match(/<form\b[^>]*>[\s\S]*?<\/form>/g)?.find(f => f.includes('Ouvrir la démo'));
  const action = formulaire?.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
  assert.ok(action);
  const body = new FormData();
  body.set(action, '');
  const creation = await fetch(url + '/nouveau', { method: 'POST', headers: { Origin: url }, body, redirect: 'manual' });
  assert.equal(creation.status, 303);
  await retrouver(url);
  console.log('Serveur non privilégié, port local, santé, origine, styles et démo vérifiés.');

  commande(projet, 'down');
  await retrouver(demarrer(projet));
  console.log('Démo retrouvée après recréation du conteneur.');
  const chemin = commande(projet, 'exec', '-T', 'radar', 'node', 'copie.mjs', 'exporter');
  assert.match(chemin, /^\/tmp\/radar-[\w-]+\/copie\.sqlite$/);
  commande(projet, 'cp', 'radar:' + chemin, copie);
  commande(reprise, 'build');
  const restaurer = () => commande(reprise, 'run', '--rm', '--no-deps', '-v',
    copie + ':/copie.sqlite:ro', 'radar', 'node', 'copie.mjs', 'restaurer');
  restaurer();
  await retrouver(demarrer(reprise));
  commande(reprise, 'stop');
  assert.throws(restaurer, e => /Utilisez un volume neuf/.test(e.stderr));
  console.log('Restauration dans un volume neuf et refus du second import vérifiés.');
} finally {
  // Noms aléatoires créés pour cette seule exécution.
  for (const nom of [reprise, projet]) commande(nom, 'down', '--volumes', '--rmi', 'local');
  rmSync(dossier, { recursive: true, force: true });
}
