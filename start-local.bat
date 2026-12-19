@echo off
setlocal
echo === RO AI - Demarrage independant (Windows) ===

if not exist ".env" (
  if exist ".env.example" (
    copy ".env.example" ".env" >nul
    echo [INFO] Fichier .env cree depuis .env.example.
    echo [INFO] Ouvrez .env si vous voulez changer de moteur IA.
  )
)

where docker >nul 2>nul
if %errorlevel%==0 (
  if "%~1"=="--ollama" (
    echo [INFO] Lancement Docker + Ollama 100%% local...
    docker compose -f docker-compose.local.yml up -d --build
    docker compose -f docker-compose.local.yml exec ollama ollama pull llama3.2
  ) else (
    echo [INFO] Lancement Docker de RO AI...
    docker compose up -d --build
  )
  echo [OK] RO AI est disponible sur http://localhost:3000
  pause
  exit /b 0
)

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERREUR] Installez Docker Desktop ou Node.js 22+ pour lancer RO AI.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [INFO] Installation des dependances...
  call npm install
)

if not exist "dist" (
  echo [INFO] Compilation de l'interface...
  call npm run build
)

if not exist "data" mkdir data
echo [OK] RO AI demarre sur http://localhost:3000
call npx tsx server.ts
pause
