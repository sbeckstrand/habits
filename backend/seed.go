//go:build ignore

package main

import (
	"database/sql"
	"fmt"
	"log"
	"math/rand"
	"time"

	_ "modernc.org/sqlite"
)

func main() {
	db, err := sql.Open("sqlite", "./habits.db")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	db.Exec("PRAGMA foreign_keys=ON")

	// Load existing habits
	rows, err := db.Query("SELECT id, name FROM habits ORDER BY id")
	if err != nil {
		log.Fatal(err)
	}
	type habit struct {
		id   int
		name string
	}
	var habits []habit
	for rows.Next() {
		var h habit
		rows.Scan(&h.id, &h.name)
		habits = append(habits, h)
	}
	rows.Close()

	if len(habits) == 0 {
		log.Fatal("no habits found — add some habits in the app first")
	}
	fmt.Printf("Seeding %d habit(s) for March 2026...\n", len(habits))

	rng := rand.New(rand.NewSource(time.Now().UnixNano()))

	// Give each habit its own base completion rate (55–88%) so they feel distinct
	type habitMeta struct {
		baseRate   float64 // weekday completion probability
		weekendDip float64 // multiplier on weekends (0.5–0.9)
		streak     int     // internal: current consecutive days done
	}
	meta := make([]habitMeta, len(habits))
	for i := range meta {
		meta[i] = habitMeta{
			baseRate:   0.55 + rng.Float64()*0.33,
			weekendDip: 0.50 + rng.Float64()*0.40,
		}
	}

	inserted := 0
	for day := 1; day <= 31; day++ {
		date := fmt.Sprintf("2026-03-%02d", day)
		dow := time.Date(2026, 3, day, 0, 0, 0, 0, time.UTC).Weekday()
		isWeekend := dow == time.Saturday || dow == time.Sunday

		for i, h := range habits {
			rate := meta[i].baseRate
			if isWeekend {
				rate *= meta[i].weekendDip
			}
			// Momentum: a streak makes the next day slightly more likely
			if meta[i].streak >= 3 {
				rate = rate*0.7 + 0.3 // pull toward 70% floor when on a roll
			}

			done := rng.Float64() < rate
			if done {
				meta[i].streak++
				_, err := db.Exec(
					"INSERT OR IGNORE INTO habit_events (habit_id, date) VALUES (?, ?)",
					h.id, date,
				)
				if err != nil {
					log.Printf("  error %s habit %d: %v", date, h.id, err)
				} else {
					inserted++
				}
			} else {
				meta[i].streak = 0
			}
		}
	}

	fmt.Printf("Done — inserted %d events across %d habit(s).\n", inserted, len(habits))

	// Print a quick summary per habit
	fmt.Println()
	for _, h := range habits {
		var count int
		db.QueryRow(
			"SELECT COUNT(*) FROM habit_events WHERE habit_id = ? AND date LIKE '2026-03-%'",
			h.id,
		).Scan(&count)
		bar := ""
		for i := 0; i < count; i++ {
			bar += "█"
		}
		fmt.Printf("  %-20s %2d/31  %s\n", h.name, count, bar)
	}
}
