// Player: headline numbers, rank progression, every round, head-to-head and engine accuracy.

import { esc, score, resultLabel, plural, percent } from '../format.js'
import { playerAccuracy } from '../stats.js'
import { TIEBREAKS, standingsHistory } from '../standings.js'
import { displayedTiebreaks } from '../export.js'
import { rankSparkline } from '../charts.js'
import { avatar, icon, statusPill, boardThumb, gameDate } from '../ui.js'

export function renderPlayer(ctx, id) {
  const { model, rows } = ctx
  const row = rows.find((r) => r.player.id === id)
  if (!row) return `<section class="view"><a class="back" href="#/standings">${icon.chevronLeft}Standings</a><div class="card empty">Player not found.</div></section>`
  const p = row.player
  const tbs = displayedTiebreaks(model).filter((m) => m !== 'LOT')
  const history = standingsHistory(model)

  const mine = model.pairings.filter((x) => x.white?.id === id || x.black?.id === id).sort((a, b) => a.round - b.round)
  const colour = { w: { g: 0, pts: 0 }, b: { g: 0, pts: 0 } }
  for (const c of row.cards) if (c.category === 'played') { colour[c.color].g++; colour[c.color].pts += c.points }
  const leader = row.rank === 1 && row.score > 0

  return `
  <section class="view player-view" aria-labelledby="player-title">
    <a class="back" href="#/standings">${icon.chevronLeft}Standings</a>

    <div class="card player-hero${leader ? ' leader' : ''}">
      <div class="ph-top">
        <span class="avatar lg${leader ? ' gold' : ''}" aria-hidden="true">${esc(p.initials)}</span>
        <div class="ph-name">
          <h1 id="player-title">${esc(p.display)}</h1>
          <p class="sub">${leader ? `<span class="lead-tag">${icon.trophy}Leader</span>` : `Rank ${row.rank} of ${rows.length}`} · Seat ${p.seat}${p.rating ? ` · ${p.rating}` : ''}</p>
        </div>
        <div class="ph-score"><strong>${score(row.score)}</strong><span>/ ${row.finished}</span></div>
      </div>
      <div class="ph-stats">
        ${stat('Record', `${row.wins}<small>W</small> ${row.draws}<small>D</small> ${row.losses}<small>L</small>`)}
        ${stat('Score', row.finished ? percent(row.score / (row.finished * model.meta.scoring.win)) : '–')}
        ${stat('White', colour.w.g ? `${score(colour.w.pts)}<small>/${colour.w.g}</small>` : '–')}
        ${stat('Black', colour.b.g ? `${score(colour.b.pts)}<small>/${colour.b.g}</small>` : '–')}
      </div>
      <div class="ph-foot">
        ${tbs.map((m) => `<span><abbr title="${esc(TIEBREAKS[m].name)}">${esc(m)}</abbr> <b>${score(row.tiebreaks[m] ?? 0)}</b></span>`).join('')}
        ${history.length > 1 ? `<span class="ph-spark" title="Rank by round">${rankSparkline(history, id, rows.length)}<em>Rank ${history.map((h) => h.rows.find((r) => r.player.id === id).rank).join(' → ')}</em></span>` : ''}
      </div>
    </div>

    ${accuracyKpis(row)}

    <div class="section">
      <div class="section-head"><h2>Games</h2><span class="hint">${plural(mine.length, 'round')}</span></div>
      <div class="card list">
        ${mine.length ? mine.map((x) => roundLine(model, x, id)).join('') : '<div class="card empty">No games yet.</div>'}
      </div>
    </div>

    <div class="section">
      <div class="section-head"><h2>Head-to-head</h2><span class="hint">Every opponent</span></div>
      <div class="h2h">${headToHead(model, rows, id)}</div>
    </div>
  </section>`
}

function stat(label, value) {
  return `<div class="ph-stat"><span class="label">${esc(label)}</span><span class="value">${value}</span></div>`
}

function accuracyKpis(row) {
  const a = playerAccuracy(row.cards.filter((c) => c.category === 'played'))
  if (!a) return ''
  const best = a.best.pairing
  const opp = best.white.id === row.player.id ? best.black : best.white
  return `
    <div class="section">
      <div class="section-head"><h2>Engine accuracy</h2><span class="hint">${plural(a.games, 'reviewed game')}</span></div>
      <div class="stat-tiles four">
        <div class="stat-tile"><span class="label">Average</span><span class="value">${Math.round(a.avg)}<small>%</small></span><span class="note">Lichess formula</span></div>
        <a class="stat-tile" href="#/game/${best.id}"><span class="label">Best game</span><span class="value">${Math.round(a.best.accuracy)}<small>%</small></span><span class="note">vs ${esc(opp.short)} · R${best.round}</span></a>
        <div class="stat-tile"><span class="label">Blunders / game</span><span class="value">${(a.blunders / a.games).toFixed(1)}</span><span class="note">${plural(a.mistakes, 'mistake')} · ${plural(a.inaccuracies, 'inaccuracy', 'inaccuracies')}</span></div>
        <div class="stat-tile"><span class="label">Avg centipawn loss</span><span class="value">${Math.round(a.acpl)}</span><span class="note">lower is better</span></div>
      </div>
    </div>`
}

function outcomeClass(model, pts) {
  return pts >= model.meta.scoring.win ? 'win' : pts === model.meta.scoring.draw ? 'draw' : 'loss'
}

function roundLine(model, pairing, id) {
  if (!pairing.black) {
    return `<div class="pr-row"><span class="pr-round">R${pairing.round}</span><span class="pr-thumb empty" aria-hidden="true"></span><span class="pr-opp muted">Bye</span><span class="pr-acc"></span><span class="pr-res">${score(pairing.points.white ?? 0)}</span></div>`
  }
  const isWhite = pairing.white.id === id
  const opp = isWhite ? pairing.black : pairing.white
  const pts = pairing.points[isWhite ? 'white' : 'black']
  const acc = pairing.review?.[isWhite ? 'w' : 'b']?.accuracy ?? null
  const res = pairing.finished
    ? `<span class="out ${outcomeClass(model, pts)}" title="${esc(resultLabel(pairing.result))}">${score(pts)}</span>`
    : statusPill(pairing)
  const tag = pairing.game ? 'a' : 'div'
  const href = pairing.game ? ` href="#/game/${pairing.id}"` : ''
  const d = gameDate(pairing)
  const thumb = pairing.game?.moves.length ? `<span class="pr-thumb">${boardThumb(pairing.game.finalFen, { flipped: !isWhite, lastMove: pairing.game.moves.at(-1), label: 'Final position' })}</span>` : '<span class="pr-thumb empty" aria-hidden="true"></span>'
  return `<${tag} class="pr-row"${href}>
    <span class="pr-round">R${pairing.round}</span>
    ${thumb}
    <span class="pr-opp">
      <span class="pr-name"><span class="piece-dot ${isWhite ? 'w' : 'b'}" role="img" aria-label="${isWhite ? 'White' : 'Black'}"></span><span class="nm">${esc(opp.display)}</span></span>
      <span class="pr-sub">${[pairing.category === 'forfeit' ? 'Forfeit' : '', pairing.opening?.name ?? '', d].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</span>
    </span>
    <span class="pr-acc"${acc == null ? '' : ' title="Accuracy"'}>${acc == null ? '' : `${Math.round(acc)}%`}</span>
    <span class="pr-res">${res}</span>
  </${tag}>`
}

function headToHead(model, rows, id) {
  return rows.filter((r) => r.player.id !== id).map((r) => {
    const o = r.player
    const pairing = model.pairings.find((x) => x.black && ((x.white.id === id && x.black.id === o.id) || (x.black.id === id && x.white.id === o.id)))
    let cls = 'none'
    let text = 'Not paired yet'
    if (pairing?.finished) {
      const pts = pairing.points[pairing.white.id === id ? 'white' : 'black']
      cls = outcomeClass(model, pts)
      text = `${cls === 'win' ? 'Won' : cls === 'draw' ? 'Drew' : 'Lost'} · R${pairing.round}${pairing.category === 'forfeit' ? ' (forfeit)' : ''}`
    } else if (pairing) {
      cls = 'pending'
      text = `Round ${pairing.round}`
    }
    const href = pairing?.game ? `#/game/${pairing.id}` : `#/player/${esc(o.id)}`
    return `<a class="h2h-item ${cls}" href="${href}">
      ${avatar(o)}
      <span class="h2h-text"><span class="h2h-name">${esc(o.short)}</span><span class="h2h-res">${esc(text)}</span></span>
      <span class="h2h-mark" aria-hidden="true">${pairing?.finished ? score(pairing.points[pairing.white.id === id ? 'white' : 'black']) : ''}</span>
    </a>`
  }).join('')
}
