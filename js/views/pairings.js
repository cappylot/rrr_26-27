// Rounds: one round at a time as a multiboard (a small board per pairing), with a round switcher.

import { esc, date } from '../format.js'
import { boardTile } from '../ui.js'

export function renderPairings(ctx, roundNumber) {
  const { model } = ctx
  const round = model.rounds.find((r) => r.number === roundNumber) ?? model.rounds.at(-1)
  if (!round) return `<section class="view"><div class="page-head"><div><h1>Rounds</h1></div></div><div class="card empty">No rounds have been published yet.</div></section>`

  const games = round.pairings.filter((p) => p.black)
  const done = games.filter((p) => p.finished).length
  const chips = Array.from({ length: model.meta.totalRounds }, (_, i) => {
    const r = model.rounds.find((x) => x.number === i + 1)
    if (!r) return `<span class="chip future" aria-disabled="true" title="Not paired yet">R${i + 1}</span>`
    const live = r.pairings.some((p) => p.black && p.status === 'ongoing')
    return `<a class="chip" href="#/pairings/${r.number}" ${r.number === round.number ? 'aria-current="true"' : ''} aria-label="Round ${r.number}${live ? ', games in progress' : ''}">R${r.number}${live ? '<span class="dot" aria-hidden="true"></span>' : ''}</a>`
  }).join('')
  const dates = games.map((p) => p.date).filter(Boolean).sort()
  const span = round.date ? date(round.date) : dates.length ? (dates[0] === dates.at(-1) ? date(dates[0]) : `${date(dates[0])} – ${date(dates.at(-1))}`) : ''

  return `
  <section class="view" aria-labelledby="pairings-title">
    <div class="page-head">
      <div>
        <p class="eyebrow">Round ${round.number} of ${model.meta.totalRounds}${span ? ` · ${esc(span)}` : ''}</p>
        <h1 id="pairings-title">Rounds</h1>
        <p class="sub">${done === games.length ? 'All games finished' : `${done} of ${games.length} games finished`}</p>
      </div>
    </div>
    <nav class="chips" aria-label="Rounds">${chips}</nav>
    <div class="mb-grid rounds-grid">
      ${round.pairings.map((p) => boardTile(p)).join('')}
    </div>
  </section>`
}
