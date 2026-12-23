export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function toCsv(rows: Record<string, string | number | undefined>[]): string {
  if (!rows.length) return ''
  const headers = Object.keys(rows[0] ?? {})
  const escape = (value: string | number | undefined) => {
    const text = value == null ? '' : String(value)
    if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`
    return text
  }
  return [headers.join(','), ...rows.map((row) => headers.map((header) => escape(row[header])).join(','))].join('\n')
}

export function stamp(): string {
  return new Date().toISOString().slice(0, 19).replaceAll(':', '')
}
