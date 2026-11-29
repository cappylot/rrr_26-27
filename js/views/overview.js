// Home: where the tournament stands right now — progress, the current round as a multiboard,
// a compact table, the latest results and a few headline numbers.

import { esc, score, plural, date, percent } from '../format.js'
import { avatar, formGuide, boardTile, resultChip, sideClass, icon, gameDate } from '../ui.js'
import { currentRound } from '../tournament.js'

export function renderOverview(ctx) {
  const { model, rows, stats } = ctx
  const { meta } = model
  const round = currentRound(model)
  const totalGames = (model.players.length * (model.players.length - 1)) / 2

  return `
  <section class="view overview" aria-labelledby="overview-title">
    ${hero(model, rows, round, stats, totalGames)}

    ${round ? `
    <div class="section">
      <div class="section-head">
        <h2>Round ${round.number}${roundStatus(round)}</h2>
        <a class="link-more" href="#/pairings/${round.number}">All rounds${icon.chevronRight}</a>
      </div>
      <div class="mb-grid scroll">
        ${round.pairings.map((p) => boardTile(p)).join('')}
      </div>
    </div>` : ''}

    <div class="ov-cols">
      <div class="section">
        <div class="section-head">
          <h2>Standings</h2>
          <a class="link-more" href="#/standings">Full table${icon.chevronRight}</a>
        </div>
        <div class="card">
          <table class="mini-standings">
            <caption class="visually-hidden">Standings${round ? ` after round ${round.number}` : ''}</caption>
            <thead><tr><th class="t-center" scope="col">#</th><th class="t-left" scope="col">Player</th><th scope="col">Pts</th></tr></thead>
            <tbody>
              ${rows.map((r) => `
                <tr data-href="#/player/${esc(r.player.id)}" class="${r.rank === 1 && r.score > 0 ? 'leader' : ''}">
                  <td class="rank t-center">${r.rank}</td>
                  <td class="t-left"><a class="who" href="#/player/${esc(r.player.id)}">${avatar(r.player)}<span class="who-text"><span class="who-name">${esc(r.player.display)}</span>${formGuide(model, r.player, r.cards)}</span></a></td>
                  <td class="pts">${score(r.score)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="section">
        <div class="section-head">
          <h2>Latest results</h2>
          <a class="link-more" href="#/games">All games${icon.chevronRight}</a>
        </div>
        ${latest(model)}
        ${tiles(stats, totalGames)}
      </div>
    </div>
  </section>`
}

function hero(model, rows, round, stats, totalGames) {
  const { meta } = model
  const leader = rows[0] && rows[0].score > 0 ? rows[0] : null
  const coLeaders = leader ? rows.filter((r) => r.score === leader.score).length : 0
  const segs = Array.from({ length: meta.totalRounds }, (_, i) => {
    const r = model.rounds.find((x) => x.number === i + 1)
    const games = r ? r.pairings.filter((p) => p.black) : []
    const done = games.filter((p) => p.finished).length
    const share = games.length ? done / games.length : 0
    const cls = !r ? 'future' : share === 1 ? 'done' : 'current'
    return `<span class="seg ${cls}" style="--fill:${Math.round(share * 100)}%" title="Round ${i + 1}${r ? `: ${done}/${games.length} finished` : ''}"></span>`
  }).join('')
  const facts = [meta.section, meta.format, meta.timeControl].filter(Boolean).join(' · ')
  return `
    <div class="hero card">
      <div class="hero-main">
        <p class="eyebrow">${esc(facts)}</p>
        <h1 id="overview-title">${esc(meta.name)}</h1>
        <p class="sub">${plural(model.players.length, 'player')} · ${plural(meta.totalRounds, 'round')}${meta.updated ? ` · Updated ${esc(date(meta.updated))}` : ''}</p>
        <div class="round-progress" role="img" aria-label="${round ? `Round ${round.number} of ${meta.totalRounds}` : 'Not started'}; ${stats.finished} of ${totalGames} games finished">${segs}</div>
        <div class="round-progress-meta"><span><b>${round ? `Round ${round.number}` : 'Starting soon'}</b> of ${meta.totalRounds}</span><span>${stats.finished} / ${totalGames} games</span></div>
      </div>
      ${leader ? `
      <a class="hero-leader" href="#/player/${esc(leader.player.id)}">
        <span class="avatar lg gold" aria-hidden="true">${esc(leader.player.initials)}</span>
        <span class="hl-text">
          <span class="hl-label">${icon.trophy}${coLeaders > 1 ? 'Leader on tiebreak' : 'Leader'}</span>
          <strong>${esc(leader.player.display)}</strong>
          <span class="hl-meta">${score(leader.score)} / ${leader.finished} · ${leader.wins}W ${leader.draws}D ${leader.losses}L</span>
        </span>
      </a>` : ''}
    </div>`
}

function roundStatus(round) {
  const games = round.pairings.filter((p) => p.black)
  const done = games.filter((p) => p.finished).length
  return done === games.length
    ? ' <span class="head-note">Complete</span>'
    : ` <span class="head-note">${done} of ${games.length} finished</span>`
}

function latest(model) {
  const finished = model.pairings
    .filter((p) => p.finished && p.black)
    .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')) || b.round - a.round || a.board - b.board)
    .slice(0, 5)
  if (!finished.length) return '<div class="card empty">No results yet.</div>'
  return `<div class="card list">
    ${finished.map((p) => {
      const tag = p.game ? 'a' : 'div'
      const href = p.game ? ` href="#/game/${p.id}"` : ''
      const d = gameDate(p)
      return `<${tag} class="result-row"${href}>
        <span class="rr-meta">R${p.round}${d ? `<small>${esc(d)}</small>` : ''}</span>
        <span class="rr-name w ${sideClass(p, 'white')}"><span class="piece-dot w" aria-hidden="true"></span><span class="nm">${esc(p.white.short)}</span></span>
        ${resultChip(p)}
        <span class="rr-name b ${sideClass(p, 'black')}"><span class="nm">${esc(p.black.short)}</span><span class="piece-dot b" aria-hidden="true"></span></span>
      </${tag}>`
    }).join('')}
  </div>`
}

function tiles(s, totalGames) {
  if (!s.finished) return ''
  const t = (label, value, note) => `<div class="stat-tile"><span class="label">${esc(label)}</span><span class="value">${value}</span>${note ? `<span class="note">${esc(note)}</span>` : ''}</div>`
  return `<div class="stat-tiles">
    ${t('Decisive', percent(s.decisiveShare), `${s.results.white + s.results.black} of ${s.finished} games`)}
    ${t('White score', percent(s.whiteScore), `${s.results.white}W · ${s.results.draw}D · ${s.results.black}L`)}
    ${t('Avg length', s.avgMoves == null ? '–' : `${Math.round(s.avgMoves)}<small> moves</small>`, '')}
    ${t('Accuracy', s.avgAccuracy == null ? '–' : `${Math.round(s.avgAccuracy)}<small>%</small>`, s.reviewed ? `${plural(s.reviewed, 'reviewed game')}` : '')}
  </div>`
}
