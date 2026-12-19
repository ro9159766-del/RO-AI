# RO AI

**© 2026 RO AI — Propriété exclusive de son créateur (`ro9159766@gmail.com`). Tous droits réservés.**

RO AI est une application web et mobile (responsive) multilingue au service de l'Afrique et du monde :
- **5 langues d'interface** (`FR`, `EN`, `ES`, `PT`, `AR` avec support RTL) et **17 langues de discussion**.
- **Mode vocal complet**, analyse de **photos et PDF**, **quiz interactifs**, **outils commerce multi-devises**, **actualités Monde & Afrique** et **Studio Visuel**.
- **Espace Propriétaire intégré** (dans *Paramètres*) protégé par votre mot de passe personnel pour contrôler votre nom, slogan, bannière, modules visibles, instructions IA et tarifs.

---

## Indépendance totale : ne dépendre d'aucune plateforme

RO AI est conçu pour tourner **chez vous** (ordinateur personnel, serveur privé / VPS, ou n'importe quel hébergeur) avec **le moteur IA de votre choix**.

### Option 1 — Démarrage en 1 clic (le plus simple)

- **Windows** : double-cliquez sur `start-local.bat` (ou lancez `start-local.bat --ollama` pour le mode 100 % local sans aucune clé API).
- **Linux / macOS / VPS** : lancez `./start-local.sh` (ou `./start-local.sh --ollama` pour le mode 100 % local).

Le script crée `.env` automatiquement, choisit Docker si installé (sinon Node.js), compile l'application et démarre RO AI sur `http://localhost:3000`.

### Option 2 — 100 % local avec Ollama (zéro clé API, zéro abonnement externe)

Lancez directement la configuration toute prête (aucun fichier à modifier) :

```bash
cp .env.example .env
docker compose -f docker-compose.local.yml up -d --build
docker compose -f docker-compose.local.yml exec ollama ollama pull llama3.2
```

> **Note importante** : Avec Ollama ou un fournisseur compatible OpenAI, la discussion texte (et les images si le modèle le supporte) fonctionne de façon 100 % autonome. Les fonctions avancées spécifiques (lecture native PDF, quiz structurés, génération d'images/vidéos IA et synthèse vocale serveur) utilisent Gemini lorsqu'une `GEMINI_API_KEY` est fournie ; la voix navigateur fonctionne gratuitement sans clé.

### Option 3 — Changer librement de fournisseur IA (sans dépendre d'un seul géant)

Dans `.env`, basculez vers **Mistral**, **DeepSeek**, **Groq**, **OpenAI** ou **OpenRouter** à tout moment :

```env
AI_PROVIDER=openai-compatible
AI_BASE_URL=https://api.mistral.ai/v1
AI_MODEL=mistral-small-latest
OPENAI_API_KEY=votre_cle_personnelle
```

Pour rester sur **Gemini** avec votre propre clé de facturation :

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=votre_cle_gemini
```

### Option 4 — Lancer sans Docker (Node.js 22+)

```bash
cp .env.example .env
npm install
npm run build
npx tsx server.ts
```

---

## Sécurité et contrôle propriétaire

- Toutes les clés API et URL de moteurs IA restent **exclusivement côté serveur** (jamais exposées dans le navigateur).
- Au premier démarrage, ouvrez **Paramètres → Espace Propriétaire** pour définir votre mot de passe maître (minimum 8 caractères, stocké chiffré dans `data/owner-config.json`).
- Optionnel : définissez `ROAI_OWNER_KEY` dans `.env` pour utiliser une clé secrète serveur impossible à écraser depuis l'interface.
