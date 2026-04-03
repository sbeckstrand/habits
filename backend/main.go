package main

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	_ "modernc.org/sqlite"
)

type Habit struct {
	ID        int    `json:"id"`
	Name      string `json:"name"`
	Color     string `json:"color"`
	CreatedAt string `json:"created_at"`
}

type HabitEvent struct {
	ID      int    `json:"id"`
	HabitID int    `json:"habit_id"`
	Date    string `json:"date"`
}

var db *sql.DB

func main() {
	var err error
	if err := os.MkdirAll("./data", 0755); err != nil {
		log.Fatal(err)
	}
	db, err = sql.Open("sqlite", "./data/habits.db")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	db.Exec("PRAGMA journal_mode=WAL")
	db.Exec("PRAGMA foreign_keys=ON")

	_, err = db.Exec(`
		CREATE TABLE IF NOT EXISTS habits (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			color TEXT NOT NULL DEFAULT '#22c55e',
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);
		CREATE TABLE IF NOT EXISTS habit_events (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			habit_id INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
			date TEXT NOT NULL,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			UNIQUE(habit_id, date)
		);
	`)
	if err != nil {
		log.Fatal(err)
	}

	// migrate existing DBs that predate the color column
	db.Exec("ALTER TABLE habits ADD COLUMN color TEXT NOT NULL DEFAULT '#22c55e'")

	mux := http.NewServeMux()
	mux.HandleFunc("/api/habits", withCORS(habitsHandler))
	mux.HandleFunc("/api/habits/", withCORS(habitHandler))
	mux.HandleFunc("/api/events", withCORS(eventsHandler))
	mux.HandleFunc("/api/events/", withCORS(eventHandler))

	// Serve built frontend static files when the ./static directory exists (Docker / production).
	// In local dev the Vite dev server handles the frontend instead.
	if info, err := os.Stat("./static"); err == nil && info.IsDir() {
		mux.Handle("/", http.FileServer(http.Dir("./static")))
		log.Println("Serving frontend from ./static")
	}

	log.Println("Server listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", mux))
}

func withCORS(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		h(w, r)
	}
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func habitsHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		rows, err := db.Query("SELECT id, name, color, created_at FROM habits ORDER BY created_at")
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		defer rows.Close()
		habits := []Habit{}
		for rows.Next() {
			var h Habit
			rows.Scan(&h.ID, &h.Name, &h.Color, &h.CreatedAt)
			habits = append(habits, h)
		}
		writeJSON(w, 200, habits)

	case http.MethodPost:
		var body struct {
			Name  string `json:"name"`
			Color string `json:"color"`
		}
		json.NewDecoder(r.Body).Decode(&body)
		if strings.TrimSpace(body.Name) == "" {
			http.Error(w, "name required", 400)
			return
		}
		if body.Color == "" {
			body.Color = "#6366f1"
		}
		res, err := db.Exec("INSERT INTO habits (name, color) VALUES (?, ?)", strings.TrimSpace(body.Name), body.Color)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()
		var h Habit
		db.QueryRow("SELECT id, name, color, created_at FROM habits WHERE id = ?", id).Scan(&h.ID, &h.Name, &h.Color, &h.CreatedAt)
		writeJSON(w, 201, h)

	default:
		http.Error(w, "method not allowed", 405)
	}
}

func habitHandler(w http.ResponseWriter, r *http.Request) {
	idStr := strings.TrimPrefix(r.URL.Path, "/api/habits/")
	id, err := strconv.Atoi(idStr)
	if err != nil || id <= 0 {
		http.Error(w, "invalid id", 400)
		return
	}

	switch r.Method {
	case http.MethodPut:
		var body struct {
			Name  string `json:"name"`
			Color string `json:"color"`
		}
		json.NewDecoder(r.Body).Decode(&body)
		if strings.TrimSpace(body.Name) == "" {
			http.Error(w, "name required", 400)
			return
		}
		if body.Color == "" {
			body.Color = "#6366f1"
		}
		_, err := db.Exec("UPDATE habits SET name = ?, color = ? WHERE id = ?", strings.TrimSpace(body.Name), body.Color, id)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		var h Habit
		db.QueryRow("SELECT id, name, color, created_at FROM habits WHERE id = ?", id).Scan(&h.ID, &h.Name, &h.Color, &h.CreatedAt)
		writeJSON(w, 200, h)

	case http.MethodDelete:
		_, err := db.Exec("DELETE FROM habits WHERE id = ?", id)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		w.WriteHeader(http.StatusNoContent)

	default:
		http.Error(w, "method not allowed", 405)
	}
}

func eventsHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		date := r.URL.Query().Get("date")
		month := r.URL.Query().Get("month")

		var rows *sql.Rows
		var err error

		if date != "" {
			rows, err = db.Query("SELECT id, habit_id, date FROM habit_events WHERE date = ? ORDER BY id", date)
		} else if month != "" {
			rows, err = db.Query("SELECT id, habit_id, date FROM habit_events WHERE date LIKE ? ORDER BY date", month+"-%")
		} else {
			http.Error(w, "date or month query param required", 400)
			return
		}

		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		defer rows.Close()

		events := []HabitEvent{}
		for rows.Next() {
			var e HabitEvent
			rows.Scan(&e.ID, &e.HabitID, &e.Date)
			events = append(events, e)
		}
		writeJSON(w, 200, events)

	case http.MethodPost:
		var body struct {
			HabitID int    `json:"habit_id"`
			Date    string `json:"date"`
		}
		json.NewDecoder(r.Body).Decode(&body)
		if body.HabitID <= 0 || body.Date == "" {
			http.Error(w, "habit_id and date required", 400)
			return
		}
		if _, err := time.Parse("2006-01-02", body.Date); err != nil {
			http.Error(w, "date must be YYYY-MM-DD", 400)
			return
		}

		res, err := db.Exec("INSERT OR IGNORE INTO habit_events (habit_id, date) VALUES (?, ?)", body.HabitID, body.Date)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()

		var e HabitEvent
		if id == 0 {
			// already existed — return it
			db.QueryRow("SELECT id, habit_id, date FROM habit_events WHERE habit_id = ? AND date = ?", body.HabitID, body.Date).Scan(&e.ID, &e.HabitID, &e.Date)
			writeJSON(w, 200, e)
			return
		}
		db.QueryRow("SELECT id, habit_id, date FROM habit_events WHERE id = ?", id).Scan(&e.ID, &e.HabitID, &e.Date)
		writeJSON(w, 201, e)

	default:
		http.Error(w, "method not allowed", 405)
	}
}

func eventHandler(w http.ResponseWriter, r *http.Request) {
	idStr := strings.TrimPrefix(r.URL.Path, "/api/events/")
	id, err := strconv.Atoi(idStr)
	if err != nil || id <= 0 {
		http.Error(w, "invalid id", 400)
		return
	}

	switch r.Method {
	case http.MethodDelete:
		_, err := db.Exec("DELETE FROM habit_events WHERE id = ?", id)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		w.WriteHeader(http.StatusNoContent)

	default:
		http.Error(w, "method not allowed", 405)
	}
}
