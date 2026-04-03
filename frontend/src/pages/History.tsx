import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { api, Habit, HabitEvent } from '../api/client'

type SortOrder = 'created_at' | 'name'

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

function toDateStr(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function getDayOfWeek(year: number, month: number, day: number): string {
  return new Date(year, month, day).toLocaleDateString('en-US', { weekday: 'short' })
}

function sortHabits(habits: Habit[], sort: SortOrder): Habit[] {
  return [...habits].sort((a, b) =>
    sort === 'name' ? a.name.localeCompare(b.name) : a.id - b.id
  )
}

// Portal tooltip — renders on document.body so overflow:hidden/auto containers can't clip it
function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  function show() {
    if (!ref.current) return
    const r = ref.current.getBoundingClientRect()
    setPos({ x: r.left + r.width / 2, y: r.top })
  }

  function hide() {
    setPos(null)
  }

  return (
    <div ref={ref} onMouseEnter={show} onMouseLeave={hide} className="flex justify-center">
      {children}
      {pos && createPortal(
        <div
          className="fixed z-50 pointer-events-none"
          style={{ left: pos.x, top: pos.y }}
        >
          <div className="bg-gray-800 dark:bg-gray-950 text-white text-xs rounded px-2 py-1 whitespace-nowrap -translate-x-1/2 -translate-y-full -mt-1.5">
            {text}
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

function NotebookIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-4 h-4"
    >
      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
      <rect x="9" y="3" width="6" height="4" rx="1" />
      <line x1="9" y1="12" x2="15" y2="12" />
      <line x1="9" y1="16" x2="12" y2="16" />
    </svg>
  )
}

export default function History() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())
  const [habits, setHabits] = useState<Habit[]>([])
  const [events, setEvents] = useState<HabitEvent[]>([])
  const [sort, setSort] = useState<SortOrder>('created_at')

  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth()
  const isCurrentMonth = year === currentYear && month === currentMonth

  const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`

  const todayStr = (() => {
    const d = new Date()
    return toDateStr(d.getFullYear(), d.getMonth(), d.getDate())
  })()

  const loadData = useCallback(async () => {
    const [h, e] = await Promise.all([
      api.habits.list(),
      api.events.listByMonth(monthStr),
    ])
    setHabits(h)
    setEvents(e)
  }, [monthStr])

  useEffect(() => {
    loadData()
  }, [loadData])

  function shiftMonth(delta: number) {
    setMonth(prev => {
      const next = prev + delta
      if (next < 0) {
        setYear(y => y - 1)
        return 11
      }
      if (next > 11) {
        setYear(y => y + 1)
        return 0
      }
      return next
    })
  }

  const monthName = new Date(year, month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
  const daysInMonth = getDaysInMonth(year, month)
  const sorted = sortHabits(habits, sort)

  const doneSet = new Set(events.map(e => `${e.habit_id}-${e.date}`))
  const completionCount = (habitId: number) =>
    events.filter(e => e.habit_id === habitId).length

  return (
    <div>
      {/* Month navigation */}
      <div className="flex items-center justify-center gap-4 mb-4">
        <button
          onClick={() => shiftMonth(-1)}
          className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 text-lg transition-colors"
          aria-label="Previous month"
        >
          ←
        </button>
        <span className="font-semibold text-gray-800 dark:text-gray-100 w-40 text-center">{monthName}</span>
        <button
          onClick={() => shiftMonth(1)}
          disabled={isCurrentMonth}
          className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 text-lg transition-colors disabled:opacity-25 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          aria-label="Next month"
        >
          →
        </button>
      </div>

      {/* Sort controls */}
      <div className="flex items-center justify-end gap-1 mb-4">
        <span className="text-xs text-gray-400 dark:text-gray-500 mr-0.5">Sort:</span>
        <button
          onClick={() => setSort('created_at')}
          className={`text-xs px-2 py-1 rounded transition-colors ${
            sort === 'created_at'
              ? 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-medium'
              : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
        >
          Date added
        </button>
        <button
          onClick={() => setSort('name')}
          className={`text-xs px-2 py-1 rounded transition-colors ${
            sort === 'name'
              ? 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-medium'
              : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
        >
          Name
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="text-gray-400 dark:text-gray-500 text-center py-10 text-sm">
          No habits yet — add some on the Today page.
        </div>
      ) : (
        <div className="overflow-x-auto -mx-4 px-4">
          <table className="border-collapse w-full table-fixed text-sm" style={{ minWidth: `${60 + sorted.length * 36}px` }}>
            <colgroup>
              <col style={{ width: '60px' }} />
              {sorted.map(h => <col key={h.id} style={{ minWidth: '28px' }} />)}
            </colgroup>
            <thead>
              <tr>
                <th className="text-left text-gray-400 dark:text-gray-500 font-normal text-xs pb-2 sticky left-0 bg-gray-50 dark:bg-gray-900">
                  Day
                </th>
                {sorted.map(h => (
                  <th key={h.id} className="pb-2 px-0.5 text-gray-400 dark:text-gray-500">
                    <Tooltip text={h.name}>
                      <NotebookIcon />
                    </Tooltip>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                const dateStr = toDateStr(year, month, day)
                const isToday = dateStr === todayStr
                const dow = getDayOfWeek(year, month, day)
                const isWeekend = dow === 'Sat' || dow === 'Sun'

                return (
                  <tr key={day}>
                    <td
                      className={`text-xs py-0.5 sticky left-0 font-mono ${
                        isToday
                          ? 'text-blue-600 dark:text-blue-400 font-bold bg-blue-50 dark:bg-blue-950/40'
                          : isWeekend
                          ? 'text-gray-400 dark:text-gray-600 bg-gray-50/80 dark:bg-gray-900'
                          : 'text-gray-400 dark:text-gray-500 bg-gray-50 dark:bg-gray-900'
                      }`}
                    >
                      <span className="text-gray-300 dark:text-gray-700 mr-1">{dow}</span>
                      {String(day).padStart(2, '0')}
                    </td>
                    {sorted.map(h => {
                      const done = doneSet.has(`${h.id}-${dateStr}`)
                      const label = done ? `${h.name} ✓` : h.name
                      return (
                        <td key={h.id} className="p-0.5">
                          <Tooltip text={label}>
                            <div
                              className={`w-full rounded-sm transition-colors ${!done ? 'bg-gray-200 dark:bg-gray-700' : ''}`}
                              style={{
                                height: '20px',
                                ...(done ? { backgroundColor: h.color } : {}),
                              }}
                            />
                          </Tooltip>
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-gray-200 dark:border-gray-700">
                <td className="text-xs text-gray-400 dark:text-gray-500 pt-2 sticky left-0 bg-gray-50 dark:bg-gray-900">
                  Total
                </td>
                {sorted.map(h => (
                  <td key={h.id} className="text-center pt-2 px-0.5">
                    <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                      {completionCount(h.id)}
                    </span>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  )
}
