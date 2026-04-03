# Habits

A personal habit tracker with a Go + SQLite backend and a React frontend.

**Today view** — check off habits for any day, navigate back through previous days, and add or remove habits on the fly.

**History view** — a monthly grid showing a coloured square for each completed habit per day, with per-habit completion totals.

---

## Tech stack

| Layer    | Technology                          |
|----------|-------------------------------------|
| Backend  | Go 1.22 · `net/http` · SQLite (`modernc.org/sqlite`) |
| Frontend | React 18 · TypeScript · Vite · Tailwind CSS |

---

## Local development

### Prerequisites

- [Go 1.22+](https://go.dev/dl/)
- [Node 18+](https://nodejs.org/) (with npm)

### 1. Start the backend

```bash
cd backend
go mod tidy       # first run only — downloads dependencies
go run main.go
```

The API is now available at `http://localhost:8080`.  
The SQLite database file (`habits.db`) is created automatically on first run.

### 2. Start the frontend

In a second terminal:

```bash
cd frontend
npm install       # first run only
npm run dev
```

Open `http://localhost:5173` in your browser.  
The Vite dev server proxies `/api` requests to the Go backend automatically.

### Optional: seed sample data

With the backend running, populate March 2026 with realistic dummy data:

```bash
cd backend
go run seed.go
```

---

## Docker

A single Docker image builds the React frontend, embeds it into the Go binary's working directory, and serves everything on port `8080`.

### Docker Compose (recommended)

```bash
docker compose up --build
```

On subsequent starts the image is already built, so just:

```bash
docker compose up
```

To stop:

```bash
docker compose down
```

Data is persisted in a named Docker volume (`habits-data`) and survives container restarts.

### Manual Docker

```bash
docker build -t habits .
docker run -p 8080:8080 -v habits-data:/app habits
```

---

Open `http://localhost:8080` in your browser.
