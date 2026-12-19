#!/usr/bin/env sh
set -eu

echo "=== RO AI - Demarrage independant ==="

# 1. Create .env automatically if missing
if [ ! -f ".env" ]; then
  if [ -f ".env.example" ]; then
    cp ".env.example" ".env"
    echo "[INFO] Fichier .env cree depuis .env.example."
    echo "[INFO] Ouvrez .env si vous voulez changer le moteur IA (Gemini, Ollama local, Mistral, DeepSeek, Groq, OpenAI)."
  else
    touch ".env"
  fi
fi

# 2. If Docker is installed, offer instant containerized launch
if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  if [ "${1:-}" = "--ollama" ]; then
    echo "[INFO] Lancement Docker + Ollama 100% local..."
    docker compose -f docker-compose.local.yml up -d --build
    echo "[INFO] Telechargement du modele llama3.2 (premiere fois uniquement)..."
    docker compose -f docker-compose.local.yml exec ollama ollama pull llama3.2
  else
    echo "[INFO] Lancement Docker de RO AI..."
    docker compose up -d --build
  fi
  echo "[OK] RO AI est disponible sur http://localhost:3000"
  exit 0
fi

# 3. Otherwise launch directly with Node.js
if ! command -v node >/dev/null 2>&1; then
  echo "[ERREUR] Installez Docker ou Node.js 22+ pour lancer RO AI sur votre machine."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "[INFO] Installation des dependances..."
  npm install
fi

if [ ! -d "dist" ]; then
  echo "[INFO] Compilation de l'interface..."
  npm run build
fi

mkdir -p data
echo "[OK] RO AI demarre sur http://localhost:3000"
exec npx tsx server.ts
