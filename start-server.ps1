Write-Host "Démarrage du serveur PromptWatch FR..." -ForegroundColor Green
Set-Location -Path $PSScriptRoot
node src/server.js
