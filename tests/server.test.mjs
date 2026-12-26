import {before, after, test} from 'node:test'
import assert from 'node:assert/strict'
import {server} from '../backend/server.mjs'

let base
before(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  base = 'http://127.0.0.1:' + server.address().port
})
after(() => server.close())

test('serves the dashboard and browser modules without exposing server files', async () => {
  for (const path of ['/', '/app.mjs', '/style.css', '/shared/usage.mjs']) {
    const response = await fetch(base + path)
    assert.equal(response.status, 200, path)
    assert.ok((await response.text()).length)
  }
  assert.equal((await fetch(base + '/backend/server.mjs')).status, 404)
})

test('filters usage by service and inclusive date range', async () => {
  const response = await fetch(base + '/api/usage?service=search&from=2026-10-24&to=2026-10-30')
  const {rows} = await response.json()
  assert.equal(rows.length, 7)
  assert.ok(rows.every(row => row.service === 'search'))
  assert.equal(rows[0].date, '2026-10-24')
  assert.equal(rows.at(-1).date, '2026-10-30')
  assert.equal(rows.reduce((sum, row) => sum + row.errors, 0), 42156)
})
