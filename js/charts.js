// Small inline-SVG charts. The plot area stretches to its box (preserveAspectRatio="none") and every
// stroke uses vector-effect="non-scaling-stroke", so lines stay crisp at any width; dots are
// zero-length round-capped lines, which stay circular however the plot is stretched.

import { esc, score } from './format.js'

const ROW = 10

/**
 * Rank progression ("bump chart"): one line per player through the standings after each round.
 * Names sit in an HTML column on the right, in the current order. Tapping a name or a line
 * highlights that player (wired up in app.js through [data-series]).
 */
export function bumpChart(history, { totalRounds, highlight = null } = {}) {
  if (!history.length) return ''
  const last = history.at(-1).rows
  const n = last.length
  const cols = Math.max(history.length, Math.min(totalRounds ?? history.length, history.length + 1), 2)
  const x = (i) => 4 + (i / (cols - 1)) * 92
  const y = (rank) => (rank - 0.5) * ROW
  const seats = new Map(last.map((r) => [r.player.id, r.player.seat]))

  const grid = last.map((_, i) => `<line class="grid" x1="0" x2="100" y1="${y(i + 1)}" y2="${y(i + 1)}" vector-effect="non-scaling-stroke"/>`).join('')
  const series = last.map((row) => {
    const id = row.player.id
    const pts = history.map((h, i) => [x(i), y(h.rows.find((r) => r.player.id === id).rank)])
    const line = pts.map(([a, b]) => `${a.toFixed(2)},${b.toFixed(2)}`).join(' ')
    const dots = pts.map(([a, b]) => `<line class="dot" x1="${a}" x2="${a}" y1="${b}" y2="${b}" vector-effect="non-scaling-stroke"/>`).join('')
    return `<g class="series${highlight === id ? ' on' : ''}" data-series="${esc(id)}" style="--c:var(--p${((seats.get(id) - 1) % 8) + 1})">
      <polyline points="${line}" vector-effect="non-scaling-stroke"/>${dots}</g>`
  }).join('')

  const xLabels = Array.from({ length: cols }, (_, i) =>
    `<span style="left:${x(i)}%" class="${i < history.length ? '' : 'future'}">R${i + 1}</span>`).join('')
  const names = last.map((r) => `
    <li><button type="button" data-series="${esc(r.player.id)}" class="${highlight === r.player.id ? 'on' : ''}" style="--c:var(--p${((r.player.seat - 1) % 8) + 1})">
      <i aria-hidden="true"></i><span class="nm">${esc(r.player.short)}</span><b>${score(r.score)}</b>
    </button></li>`).join('')

  const summary = last.map((r) => `${r.player.display}: ${history.map((h) => h.rows.find((x) => x.player.id === r.player.id).rank).join(', ')}`).join('; ')
  return `
    <div class="bump${highlight ? ' has-hl' : ''}" data-chart style="--rows:${n}">
      <div class="bump-plot">
        <svg viewBox="0 0 100 ${n * ROW}" preserveAspectRatio="none" role="img" aria-label="${esc(`Rank after each round. ${summary}`)}">
          ${grid}${series}
        </svg>
        <div class="bump-x" aria-hidden="true">${xLabels}</div>
      </div>
      <ol class="bump-names" aria-label="Current order">${names}</ol>
    </div>`
}

/** One player's rank per round as a compact line (rank 1 at the top). */
export function rankSparkline(history, id, players) {
  if (history.length < 2) return ''
  const n = players
  const x = (i) => 6 + (i / (history.length - 1)) * 88
  const y = (rank) => 4 + ((rank - 1) / Math.max(1, n - 1)) * 32
  const pts = history.map((h, i) => [x(i), y(h.rows.find((r) => r.player.id === id).rank)])
  const ranks = history.map((h) => h.rows.find((r) => r.player.id === id).rank)
  return `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="${esc(`Rank after each round: ${ranks.join(', ')}`)}">
    <line class="grid" x1="0" x2="100" y1="4" y2="4" vector-effect="non-scaling-stroke"/>
    <line class="grid" x1="0" x2="100" y1="36" y2="36" vector-effect="non-scaling-stroke"/>
    <polyline points="${pts.map(([a, b]) => `${a},${b}`).join(' ')}" vector-effect="non-scaling-stroke"/>
    ${pts.map(([a, b]) => `<line class="dot" x1="${a}" x2="${a}" y1="${b}" y2="${b}" vector-effect="non-scaling-stroke"/>`).join('')}
  </svg>`
}
