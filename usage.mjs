export function clean(source) {
  const seen = new Set()
  const rows = [], notes = []
  for (const raw of source) {
    const row = {...raw, service: raw.service.trim().toLowerCase()}
    const key = [row.date, row.service, row.region].join(' ')
    const label = row.date + ' · ' + raw.service
    if (seen.has(key)) {
      notes.push(label + (rows.some(r => JSON.stringify(r) === JSON.stringify(row))
        ? ' — duplicate removed.'
        : ' — conflicting record excluded. Original service attribution is uncertain.'))
      continue
    }
    seen.add(key)
    if (row.cost_usd < 0) {
      notes.push(label + ' — negative cost excluded from spend pending review.')
      row.cost_usd = null
    }
    if (row.p95_ms == null) notes.push(label + ' — missing p95 left blank.')
    rows.push(row)
  }
  return {rows: rows.sort((a,b) => a.date.localeCompare(b.date)), notes}
}

export function summarize(rows) {
  const sum = key => rows.reduce((n,r) => n + (r[key] ?? 0), 0)
  const requests = sum('requests'), errors = sum('errors')
  return {
    requests, errors, rate: requests ? errors / requests * 100 : null,
    cost: rows.some(r => r.cost_usd != null) ? sum('cost_usd') : null
  }
}

// Compare adjacent equal windows, capped at a week.
export function trend(rows, dates) {
  const size = Math.min(7, Math.floor(dates.length / 2))
  if (!size) return null
  const windowRate = days => {
    const sample = rows.filter(r => days.includes(r.date))
    return new Set(sample.map(r => r.date)).size === size ? summarize(sample).rate : null
  }
  const before = windowRate(dates.slice(-2*size, -size))
  const after = windowRate(dates.slice(-size))
  if (before == null || after == null) return null
  const delta = after - before
  return {before, after, delta, size, alert: delta >= 0.5}
}
