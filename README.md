# SinaDiag
L'application de diagnostic médical propulsée par l'Intelligence Artificielle.

## Prérequis
- Node.js (v18 ou supérieur)
- Python 3.9+

## Installation
1. Installer les dépendances du frontend :
   ```bash
   npm install
   ```
2. Installer les dépendances du backend :
   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

## Démarrage
Lancer les deux serveurs en parallèle :
- Frontend (React) : `npm run dev`
- Backend (FastAPI) : `cd backend && uvicorn main:app --reload --port 8000`

## Technologies
- React, TypeScript, Tailwind CSS, Shadcn UI
- Frontend connecté à une API REST FastApi
- ML via Scikit-Learn (Simulation Random Forest)
