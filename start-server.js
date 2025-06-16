// Script simple pour démarrer le serveur
const { spawn } = require('child_process');
const path = require('path');

console.log('Démarrage du serveur PromptWatch FR...');

// Chemin vers le fichier server.js
const serverPath = path.join(__dirname, 'src', 'server.js');

// Démarrer le serveur comme un processus enfant
const server = spawn('node', [serverPath], {
  stdio: 'inherit', // Rediriger les entrées/sorties vers le processus parent
  detached: false // Ne pas détacher le processus
});

console.log(`Serveur démarré avec PID: ${server.pid}`);

// Gérer les événements du processus
server.on('error', (err) => {
  console.error('Erreur lors du démarrage du serveur:', err);
});

server.on('exit', (code, signal) => {
  console.log(`Le serveur s'est arrêté avec le code: ${code} et le signal: ${signal}`);
});

// Afficher un message pour indiquer comment arrêter le serveur
console.log('Pour arrêter le serveur, appuyez sur Ctrl+C');
