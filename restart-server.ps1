Write-Host "Redémarrage du serveur PromptWatch FR..." -ForegroundColor Cyan

# Arrêter tous les processus Node.js existants
Write-Host "Arrêt des processus Node.js existants..." -ForegroundColor Yellow
$nodeProcesses = Get-Process -Name "node" -ErrorAction SilentlyContinue
if ($nodeProcesses) {
    $nodeProcesses | ForEach-Object {
        Write-Host "Arrêt du processus Node.js avec PID: $($_.Id)" -ForegroundColor Yellow
        Stop-Process -Id $_.Id -Force
    }
    # Attendre que tous les processus soient arrêtés
    Start-Sleep -Seconds 2
}
else {
    Write-Host "Aucun processus Node.js en cours d'exécution." -ForegroundColor Green
}

# Définir le répertoire courant comme le répertoire du script
Set-Location -Path $PSScriptRoot

# Démarrer le serveur
Write-Host "Démarrage du serveur..." -ForegroundColor Green
$process = Start-Process -FilePath "node" -ArgumentList "src/server.js" -PassThru -NoNewWindow

Write-Host "Serveur démarré avec PID: $($process.Id)" -ForegroundColor Green
Write-Host "Pour arrêter le serveur, appuyez sur Ctrl+C ou fermez cette fenêtre" -ForegroundColor Cyan
Write-Host "Application accessible à l'adresse: http://localhost:3000" -ForegroundColor Magenta

# Attendre que le processus se termine
$process.WaitForExit()
