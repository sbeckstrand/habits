const BASE_URL = '/api'

export interface Habit {
  id: number
  name: string
  color: string
  created_at: string
}

export interface HabitEvent {
  id: number
  habit_id: number
  date: string
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, options)
  if (res.status === 204) return undefined as T
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export const api = {
  habits: {
    list: () => request<Habit[]>('/habits'),
    create: (name: string, color?: string) =>
      request<Habit>('/habits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color }),
      }),
    update: (id: number, name: string, color: string) =>
      request<Habit>(`/habits/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color }),
      }),
    delete: (id: number) =>
      request<void>(`/habits/${id}`, { method: 'DELETE' }),
  },
  events: {
    listByDate: (date: string) =>
      request<HabitEvent[]>(`/events?date=${date}`),
    listByMonth: (month: string) =>
      request<HabitEvent[]>(`/events?month=${month}`),
    create: (habit_id: number, date: string) =>
      request<HabitEvent>('/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ habit_id, date }),
      }),
    delete: (id: number) =>
      request<void>(`/events/${id}`, { method: 'DELETE' }),
  },
}
