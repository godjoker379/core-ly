# core-ly — iPhone Notes-Style Todo, Search & Study Focus App

A full-stack Apple Notes-inspired todo list and study focus timer built with **Python (FastAPI)**, **MongoDB + Mongoose (Node.js/Express)**, **React (Vite + Tailwind CSS)**, **Flutter**, and **Docker Compose**.

## Features
- **iPhone Notes-style UI** — Warm paper aesthetic, circular interactive checklists, progress bar, pinning, priorities, folders (`Study`, `Personal`, `Work`), and tags.
- **Instant Search (`Ctrl+K` / `Cmd+K`)** — Live search across note titles, bodies, folders, tags, and every checklist item, plus sorting (`Updated`, `Created`, `Title`).
- **5 Built-in Themes** — Paper (Light), OLED (Dark), Sepia (Study), Sage (Mint), and Ocean (Slate), persisted locally and synced to MongoDB.
- **Study Focus Timer (Pomodoro)** — Focus `25m`, Deep Study `50m`, Short Break `5m`, Long Break `15m`, or custom duration, with circular progress ring, persistent mini-timer pill, Web Audio chime, and daily focus session tracking.
- **Extra Utilities** — Duplicate note, export as Markdown (`.md`), reorder/clear completed tasks, offline `localStorage` fallback.

## Project Structure
```text
core-ly/
├── docker-compose.yml        # MongoDB + Python API + Mongoose API + React Nginx
├── .env.example              # Environment configuration template
├── backend-py/               # Python FastAPI + Motor async MongoDB backend (port 8000)
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── db.py
│       ├── models.py
│       └── main.py
├── backend-mongoose/         # Node.js + Express + Mongoose ODM service (port 5000)
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── models.js         # Mongoose schemas & text search indexes
│       └── server.js
├── web-react/                # React 18 + Vite + Tailwind CSS web app (port 3000)
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── src/
│       ├── api.js            # API client with offline localStorage fallback
│       ├── themes.js         # 5 Apple-inspired themes
│       ├── components/FocusTimerModal.jsx
│       └── App.jsx
└── mobile-flutter/           # Flutter (Dart, Material 3) iOS/Android app
    ├── pubspec.yaml
    └── lib/
        ├── api_service.dart
        ├── models.dart
        ├── themes.dart
        └── main.dart
```

## Run Everything with Docker (Recommended)
```bash
cd core-ly
docker compose up --build
```
- **React Web App:** http://localhost:3000
- **Python FastAPI Swagger Docs:** http://localhost:8000/docs
- **Mongoose DB API Health:** http://localhost:5000/api/health
- **MongoDB:** `mongodb://localhost:27017/corely`

## Run Locally Without Docker

### 1. Python Backend (`backend-py`)
```bash
cd backend-py
python -m venv .venv
.venv\Scripts\activate      # Windows (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Mongoose DB Service (`backend-mongoose`)
```bash
cd backend-mongoose
npm install
npm run dev
```

### 3. React Web App (`web-react`)
```bash
cd web-react
npm install
npm run dev
```
*(Works even without the backend running thanks to automatic `localStorage` fallback!)*

### 4. Flutter Mobile App (`mobile-flutter`)
```bash
cd mobile-flutter
flutter create .            # Generates platform android/ios runner folders if needed
flutter pub get
flutter run
```
> On an Android emulator, update `baseUrl` in `lib/api_service.dart` from `localhost` to `10.0.2.2`.
