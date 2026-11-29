import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeStandings, crossTable, standingsHistory } from '../js/standings.js'
import { loadRound1, loadAfterRound, loadReal, fixture } from './helpers.js'

const order = (rows) => rows.map((r) => r.player.id)

test('round 1 standings match the ChessManager tiebreak order', async () => {
  const model = await loadRound1()
  assert.deepEqual(model.problems, [])
  const rows = computeStandings(model)
  assert.deepEqual(order(rows), ['j-peukert', 'kaplow', 'tomaszewski', 'h-peukert', 'johnen', 'guo', 'grozea', 'friedrich'])
  assert.deepEqual(rows.map((r) => r.rank), [1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(rows.map((r) => r.score), [1, 1, 1, 0.5, 0.5, 0, 0, 0])
  // Jonathan, Orfeo and Vincent: SB 0, no mutual games, one win each → Jonathan's win with Black decides.
  assert.equal(rows[0].tiebreaks.BWG, 1)
  assert.equal(rows[1].tiebreaks.BWG, 0)
  // Hauke and Paul drew each other: SB ¼ each, DE equal, so it comes down to pairing number.
  assert.equal(rows[3].tiebreaks.SB, 0.25)
  assert.equal(rows[4].tiebreaks.SB, 0.25)
  // Orfeo beat Florian in round 1.
  assert.equal(rows.find((r) => r.player.id === 'kaplow').played, 1)
})

// Two players on 2½ with equal SB, WIN and BWG; e beat b, so direct encounter puts e first.
const deRounds = [
  [['a', 'f', '1/2-1/2'], ['b', 'e', '0-1'], ['c', 'd', '1/2-1/2']],
  [['f', 'd', '1-0'], ['e', 'c', '0-1'], ['a', 'b', '0-1']],
  [['b', 'f', '0-1'], ['c', 'a', '0-1'], ['d', 'e', '0-1']],
  [['f', 'e', '1/2-1/2'], ['a', 'd', '1-0'], ['b', 'c', '1/2-1/2']],
  [['c', 'f', '0-1'], ['d', 'b', '0-1'], ['e', 'a', '0-1']],
]

test('direct encounter separates players tied on points and SB', () => {
  const rows = computeStandings(fixture(['a', 'b', 'c', 'd', 'e', 'f'], deRounds))
  assert.deepEqual(order(rows), ['f', 'a', 'e', 'b', 'c', 'd'])
  const [e, b] = [rows[2], rows[3]]
  assert.equal(e.score, 2.5); assert.equal(b.score, 2.5)
  assert.equal(e.tiebreaks.SB, 5); assert.equal(b.tiebreaks.SB, 5)
  assert.equal(e.tiebreaks.WIN, b.tiebreaks.WIN)
  assert.equal(e.tiebreaks.BWG, b.tiebreaks.BWG)
})

test('without direct encounter the same tie falls through to pairing number', () => {
  const rows = computeStandings(fixture(['a', 'b', 'c', 'd', 'e', 'f'], deRounds, { tiebreaks: ['SB', 'WIN', 'BWG', 'LOT'] }))
  assert.deepEqual(order(rows).slice(2, 4), ['b', 'e'])
})

test('Sonneborn-Berger ranks a player with better wins first', () => {
  const rounds = [
    [['a', 'd', '1-0'], ['b', 'c', '0-1']],
    [['d', 'c', '1-0'], ['a', 'b', '1-0']],
    [['b', 'd', '1-0'], ['c', 'a', '1-0']],
  ]
  const rows = computeStandings(fixture(['a', 'b', 'c', 'd'], rounds))
  assert.deepEqual(order(rows), ['c', 'a', 'd', 'b'])
  assert.deepEqual(rows.map((r) => r.tiebreaks.SB), [3, 2, 2, 1])
})

test('direct encounter is ignored when the tied players have not all met', () => {
  // After one round a and c both have 1 point but haven't played each other.
  const rows = computeStandings(fixture(['a', 'b', 'c', 'd'], [[['a', 'd', '1-0'], ['c', 'b', '1-0']]]))
  assert.deepEqual(order(rows).slice(0, 2), ['a', 'c'])
})

test('forfeits score but do not count as games played', () => {
  const rows = computeStandings(fixture(['a', 'b', 'c', 'd'], [[['a', 'd', '+-'], ['b', 'c', '1/2-1/2']]]))
  const a = rows.find((r) => r.player.id === 'a')
  assert.equal(a.score, 1)
  assert.equal(a.played, 0)
  assert.equal(a.tiebreaks.WIN, 1)
})

test('forfeit wins count toward SB with the absent opponent\'s score, capped at the winner\'s', () => {
  const rows = computeStandings(fixture(['a', 'b', 'c', 'd'], [
    [['a', 'd', '+-'], ['b', 'c', '1-0']],
    [['d', 'c', '1-0'], ['a', 'b', '1/2-1/2']],
  ]))
  const a = rows.find((r) => r.player.id === 'a')
  assert.equal(a.score, 1.5)
  assert.equal(a.tiebreaks.SB, 1 * 1 + 0.5 * 1.5) // d has 1, under a's 1½; plus the draw with b (1½)
  const capped = computeStandings(fixture(['a', 'b', 'c', 'd'], [
    [['a', 'd', '+-'], ['b', 'c', '1-0']],
    [['d', 'b', '1-0'], ['c', 'a', '1-0']],
    [['d', 'c', '1-0'], ['a', 'b', '0-1']],
  ])).find((r) => r.player.id === 'a')
  assert.equal(capped.tiebreaks.SB, 1) // d has 2 but a only 1, so the forfeit is worth 1
})

test('round 3 standings match the ChessManager sheet, including the forfeit in SB', async () => {
  const model = await loadAfterRound(3)
  assert.deepEqual(model.problems, [])
  const rows = computeStandings(model)
  assert.deepEqual(order(rows), ['tomaszewski', 'kaplow', 'j-peukert', 'guo', 'friedrich', 'johnen', 'h-peukert', 'grozea'])
  assert.deepEqual(rows.map((r) => r.score), [3, 3, 2, 1, 1, 1, 0.5, 0.5])
  assert.deepEqual(rows.map((r) => r.tiebreaks.SB), [3.5, 2.5, 1.5, 1, 0.5, 0.5, 0.5, 0.5])
  assert.deepEqual(rows.map((r) => r.tiebreaks.WIN), [3, 3, 2, 1, 1, 0, 0, 0])
  assert.deepEqual(rows.map((r) => r.tiebreaks.BWG), [1, 1, 1, 0, 0, 0, 0, 0])
  assert.equal(rows[4].decidedBy, 'WIN') // Friedrich's forfeit win puts him above Johnen
})

test('cross-table is rank-ordered with results mirrored and live games marked', async () => {
  const model = await loadRound1()
  const { rows, cells } = crossTable(model)
  const idx = (id) => rows.findIndex((r) => r.player.id === id)
  assert.equal(cells[idx('j-peukert')][idx('guo')].points, 1)
  assert.equal(cells[idx('guo')][idx('j-peukert')].points, 0)
  assert.equal(cells[idx('kaplow')][idx('friedrich')].points, 1)
  assert.equal(cells[0][0].kind, 'self')
  assert.equal(cells[idx('kaplow')][idx('guo')].kind, 'live')
  assert.equal(cells[idx('kaplow')][idx('grozea')], null)
})

test('standings record which tiebreak separated tied neighbours', async () => {
  const rows = computeStandings(await loadRound1())
  assert.equal(rows[0].decidedBy, 'BWG')   // Jonathan over Orfeo and Vincent
  assert.equal(rows[1].decidedBy, 'LOT')   // Orfeo over Vincent
  assert.equal(rows[2].decidedBy, null)    // next player has fewer points
  assert.equal(rows[3].decidedBy, 'LOT')   // Hauke over Paul
})

test('standings history replays the table round by round', async () => {
  const model = await loadReal()
  const history = standingsHistory(model)
  assert.ok(history.length >= 1)
  assert.deepEqual(history.map((h) => h.round), history.map((_, i) => i + 1))
  // After round 1 the table matches the frozen round-1 snapshot.
  assert.deepEqual(order(history[0].rows), ['j-peukert', 'kaplow', 'tomaszewski', 'h-peukert', 'johnen', 'guo', 'grozea', 'friedrich'])
  // The last entry is the current table.
  assert.deepEqual(order(history.at(-1).rows), order(computeStandings(model)))
})

test('standings history stops at the last round with a finished game', () => {
  const rounds = [
    [['a', 'd', '1-0'], ['b', 'c', '1/2-1/2']],
    [['d', 'c', '*'], ['a', 'b', '*']],
  ]
  const history = standingsHistory(fixture(['a', 'b', 'c', 'd'], rounds))
  assert.deepEqual(history.map((h) => h.round), [1])
  assert.deepEqual(history[0].rows.map((r) => r.score), [1, 0.5, 0.5, 0])
})
