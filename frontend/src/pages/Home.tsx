import { useState, useEffect, useCallback } from 'react'
import { api, Habit, HabitEvent } from '../api/client'

type SortOrder = 'created_at' | 'name'

const PALETTE = [
  '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6',
  '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899',
]

function randomColor(existing: Habit[]): string {
  const usedColors = new Set(existing.map(h => h.color))
  const available = PALETTE.filter(c => !usedColors.has(c))
  const pool = available.length > 0 ? available : PALETTE
  return pool[Math.floor(Math.random() * pool.length)]
}

function toDateStr(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatDisplay(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function sortHabits(habits: Habit[], sort: SortOrder): Habit[] {
  return [...habits].sort((a, b) =>
    sort === 'name' ? a.name.localeCompare(b.name) : a.id - b.id
  )
}

function HabitColorInput({
  color,
  onColorChange,
  onSave,
}: {
  color: string
  onColorChange: (c: string) => void
  onSave: (c: string) => void
}) {
  return (
    <label className="relative flex-shrink-0 w-5 h-5 cursor-pointer block" title="Change color">
      <span
        className="block w-5 h-5 rounded-full ring-1 ring-gray-300 dark:ring-gray-600 pointer-events-none"
        style={{ backgroundColor: color }}
      />
      <input
        type="color"
        value={color}
        onChange={e => onColorChange(e.target.value)}
        onBlur={() => onSave(color)}
        className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
      />
    </label>
  )
}

function HabitRow({
  habit,
  done,
  onToggle,
  onDelete,
  onColorSave,
}: {
  habit: Habit
  done: boolean
  onToggle: () => void
  onDelete: () => void
  onColorSave: (color: string) => Promise<void>
}) {
  const [displayColor, setDisplayColor] = useState(habit.color)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => { setDisplayColor(habit.color) }, [habit.color])

  return (
    <div
      className={`flex items-center p-3 rounded-xl border group transition-colors ${
        done
          ? 'bg-gray-50 dark:bg-gray-700/40 border-gray-200 dark:border-gray-700'
          : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
      }`}
    >
      <HabitColorInput
        color={displayColor}
        onColorChange={setDisplayColor}
        onSave={color => onColorSave(color)}
      />
      <button
        onClick={onToggle}
        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center mx-3 flex-shrink-0 transition-colors ${
          !done ? 'border-gray-300 dark:border-gray-600' : ''
        }`}
        style={done ? { backgroundColor: displayColor, borderColor: displayColor } : undefined}
        aria-label={done ? 'Mark incomplete' : 'Mark complete'}
      >
        {done && (
          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        )}
      </button>
      <span className={`flex-1 min-w-0 truncate ${done ? 'line-through text-gray-400 dark:text-gray-500' : 'text-gray-700 dark:text-gray-200'}`}>
        {habit.name}
      </span>
      {confirming ? (
        <div className="flex items-center gap-2 ml-2 flex-shrink-0">
          <span className="text-xs text-gray-500 dark:text-gray-400">Delete?</span>
          <button
            onClick={onDelete}
            className="text-xs font-medium text-red-500 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300 transition-colors"
          >
            Yes
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="text-xs font-medium text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300 transition-colors"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={() => setConfirming(true)}
          className="flex-shrink-0 text-gray-300 dark:text-gray-600 hover:text-red-400 ml-2 text-xl leading-none transition-all sm:opacity-0 sm:group-hover:opacity-100"
          aria-label="Delete habit"
        >
          ×
        </button>
      )}
    </div>
  )
}

function SortToggle({ sort, onChange }: { sort: SortOrder; onChange: (s: SortOrder) => void }) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-xs text-gray-400 dark:text-gray-500 mr-0.5">Sort:</span>
      <button
        onClick={() => onChange('created_at')}
        className={`text-xs px-2 py-1 rounded transition-colors ${
          sort === 'created_at'
            ? 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-medium'
            : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'
        }`}
      >
        Date added
      </button>
      <button
        onClick={() => onChange('name')}
        className={`text-xs px-2 py-1 rounded transition-colors ${
          sort === 'name'
            ? 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-medium'
            : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'
        }`}
      >
        Name
      </button>
    </div>
  )
}

export default function Home() {
  const [currentDate, setCurrentDate] = useState(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  })
  const [habits, setHabits] = useState<Habit[]>([])
  const [events, setEvents] = useState<HabitEvent[]>([])
  const [newHabitName, setNewHabitName] = useState('')
  const [loading, setLoading] = useState(true)
  const [sort, setSort] = useState<SortOrder>('created_at')

  const dateStr = toDateStr(currentDate)
  const todayStr = toDateStr(new Date())
  const isToday = dateStr === todayStr

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [h, e] = await Promise.all([
        api.habits.list(),
        api.events.listByDate(dateStr),
      ])
      setHabits(h)
      setEvents(e)
    } finally {
      setLoading(false)
    }
  }, [dateStr])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function toggleHabit(habit: Habit) {
    const existing = events.find(e => e.habit_id === habit.id)
    if (existing) {
      await api.events.delete(existing.id)
      setEvents(prev => prev.filter(e => e.id !== existing.id))
    } else {
      const newEvent = await api.events.create(habit.id, dateStr)
      setEvents(prev => [...prev, newEvent])
    }
  }

  async function createHabit(e: React.FormEvent) {
    e.preventDefault()
    if (!newHabitName.trim()) return
    const habit = await api.habits.create(newHabitName.trim(), randomColor(habits))
    setHabits(prev => [...prev, habit])
    setNewHabitName('')
  }

  async function deleteHabit(id: number) {
    await api.habits.delete(id)
    setHabits(prev => prev.filter(h => h.id !== id))
    setEvents(prev => prev.filter(e => e.habit_id !== id))
  }

  async function changeColor(habit: Habit, color: string) {
    const updated = await api.habits.update(habit.id, habit.name, color)
    setHabits(prev => prev.map(h => h.id === updated.id ? updated : h))
  }

  function shiftDay(delta: number) {
    setCurrentDate(prev => {
      const d = new Date(prev)
      d.setDate(d.getDate() + delta)
      return d
    })
  }

  const doneIds = new Set(events.map(e => e.habit_id))
  const sorted = sortHabits(habits, sort)

  return (
    <div>
      {/* Date navigation */}
      <div className="flex items-center gap-2 mb-6">
        <button
          onClick={() => shiftDay(-1)}
          className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 text-lg transition-colors"
          aria-label="Previous day"
        >
          ←
        </button>
        <div className="flex-1 text-center min-w-0">
          <div className="font-semibold text-gray-800 dark:text-gray-100 text-sm sm:text-base leading-tight">
            {formatDisplay(currentDate)}
          </div>
          {isToday && (
            <div className="text-xs text-blue-500 dark:text-blue-400 font-medium mt-0.5">Today</div>
          )}
        </div>
        <button
          onClick={() => shiftDay(1)}
          disabled={isToday}
          className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 text-lg transition-colors disabled:opacity-25 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          aria-label="Next day"
        >
          →
        </button>
      </div>

      {/* Sort + habits list */}
      <div className="flex items-center justify-end mb-3">
        <SortToggle sort={sort} onChange={setSort} />
      </div>
      <div className="space-y-2 mb-8">
        {loading ? (
          <div className="text-gray-400 dark:text-gray-500 text-center py-10 text-sm">Loading...</div>
        ) : sorted.length === 0 ? (
          <div className="text-gray-400 dark:text-gray-500 text-center py-10 text-sm">
            No habits yet — add one below.
          </div>
        ) : (
          sorted.map(habit => (
            <HabitRow
              key={habit.id}
              habit={habit}
              done={doneIds.has(habit.id)}
              onToggle={() => toggleHabit(habit)}
              onDelete={() => deleteHabit(habit.id)}
              onColorSave={color => changeColor(habit, color)}
            />
          ))
        )}
      </div>

      {/* Add habit form */}
      <form onSubmit={createHabit} className="flex gap-2">
        <input
          type="text"
          value={newHabitName}
          onChange={e => setNewHabitName(e.target.value)}
          placeholder="New habit..."
          className="flex-1 min-w-0 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:border-blue-400 dark:focus:border-blue-500 focus:ring-1 focus:ring-blue-400 dark:focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
        />
        <button
          type="submit"
          disabled={!newHabitName.trim()}
          className="flex-shrink-0 px-4 py-2 bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Add
        </button>
      </form>
    </div>
  )
}
