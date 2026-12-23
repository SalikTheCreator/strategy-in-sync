export function greetingFor(date: Date, firstName: string): string {
  const hour = date.getHours()
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
  return `Good ${part}, ${firstName}`
}

export function formatDayLabel(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export function isoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseIso(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1)
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

export function startOfWeek(date: Date): Date {
  const next = new Date(date)
  const day = next.getDay()
  next.setDate(next.getDate() - day)
  next.setHours(0, 0, 0, 0)
  return next
}

export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1)
  const start = startOfWeek(first)
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

export function datesInRange(start: string, end: string): string[] {
  const dates: string[] = []
  let cursor = parseIso(start)
  const last = parseIso(end)
  while (cursor <= last) {
    dates.push(isoDate(cursor))
    cursor = addDays(cursor, 1)
  }
  return dates
}

export function syncedLabel(from: number, now: number): string {
  const delta = Math.max(0, now - from)
  if (delta < 45_000) return 'Synced just now'
  const minutes = Math.round(delta / 60_000)
  if (minutes < 60) return `Synced ${minutes} min ago`
  return 'Synced earlier today'
}
