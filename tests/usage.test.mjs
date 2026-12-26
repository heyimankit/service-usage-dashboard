import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {clean, summarize, trend} from '../shared/usage.mjs'
const source = JSON.parse(readFileSync(new URL('../data/service-usage.json',import.meta.url)))
const {rows, notes} = clean(source)
const dates = [...new Set(rows.map(r=>r.date))]

test('keeps one record per service, region and day and flags the ambiguous payment',()=>{
  assert.equal(rows.length,239)
  assert.equal(notes.length,5)
  assert.equal(new Set(rows.map(r=>r.service)).size,8)
  assert.equal(rows.find(r=>r.service==='payments-api' && r.date==='2026-10-19').requests,95398)
  assert.equal(rows.filter(r=>r.service==='web-gateway').length,29)
})
test('missing measurements do not erase valid traffic or become zero cost',()=>{
  assert.equal(rows.filter(r=>r.p95_ms===null).length,2)
  const missing = rows.filter(r=>r.cost_usd===null)
  assert.equal(summarize(missing).cost,null)
  assert.equal(summarize(missing).requests,273809)
})
test('weights rates by traffic and avoids division by zero',()=>{
  assert.equal(summarize([{requests:10,errors:1},{requests:90,errors:1}]).rate,2)
  assert.equal(summarize([]).rate,null)
})
test('flags search and skips incomplete comparisons',()=>{
  const search = rows.filter(r=>r.service==='search')
  assert.equal(trend(search,dates).alert,true)
  assert.equal(trend(search.slice(0,-1),dates),null)
  assert.equal(trend(search,dates.slice(-1)),null)
})
