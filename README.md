# Hide and Seek (3D Online Multiplayer)

A 3D online multiplayer Hide and Seek game.

## Tech Stack

- **Frontend:** React, Vite, TypeScript, Three.js, React Three Fiber, Drei, lucide-react
- **Backend:** Node.js, TypeScript, Colyseus, Express

## Project Structure

```text
.
├── frontend/
│   └── src/
│       ├── components/   # Reusable UI components
│       ├── pages/        # Route/screen-level views
│       ├── game/         # 3D scene, game logic, and Colyseus client integration
│       ├── assets/       # Models, textures, audio, and other static assets
│       └── styles/       # Global and component styles
├── backend/
│   └── src/
│       ├── rooms/        # Colyseus room definitions and matchmaking logic
│       ├── schemas/      # Colyseus state schemas for multiplayer sync
│       └── game/         # Authoritative server-side game rules and logic
├── .gitignore
├── package.json
└── README.md
```

## Getting Started

Install all dependencies from the project root:

```bash
npm run install:all
```

### Run Locally

- **Frontend dev server** (`http://localhost:5173`):
  ```bash
  npm run dev:frontend
  ```
- **Backend dev server** (`http://localhost:2567`):
  ```bash
  npm run dev:backend
  ```
- **Backend health check:** `GET http://localhost:2567/health`

### Build & Typecheck

```bash
npm run typecheck
npm run build
```

To run the compiled backend server:

```bash
npm run build:backend
npm run start:backend
```
