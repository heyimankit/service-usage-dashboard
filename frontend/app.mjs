import {clean, summarize, trend} from '../shared/usage.mjs'

const $ = selector => document.querySelector(selector)
const number = n => n.toLocaleString('en-US')
const pct = n => n.toFixed(2) + '%'
const usd = n => n.toLocaleString('en-US', {style:'currency', currency:'USD'})
const metrics = {
  requests: ['Requests', number, '#4959eb'],
  rate: ['Error rate', pct, '#e05446'],
  cost: ['Spend', usd, '#008a79']
}
const format = (key,n) => n == null ? '—' : metrics[key][1](n)
const day = date => 'Oct ' + Number(date.slice(-2))
const unique = list => [...new Set(list)]
let metric = 'rate'
let rows, dates, daily, services

async function start() {
  const hosted = location.hostname.endsWith('.github.io')
  const response = await fetch(hosted ? new URL('../data/service-usage.json', import.meta.url) : '/api/usage')
  if (!response.ok) throw new Error('Usage unavailable')
  const result = await response.json()
  const data = hosted ? clean(result) : result
  rows = data.rows
  for (const note of data.notes) {
    const item = document.createElement('li')
    item.textContent = note
    $('ul').append(item)
  }
  for (const name of unique(rows.map(r=>r.service)).sort()) {
    $('#service').add(new Option(name,name))
  }
  for (const input of [$('#from'),$('#to')]) {
    input.min = rows[0].date
    input.max = rows.at(-1).date
    input.value = input.id === 'from' ? input.min : input.max
    input.onchange = render
  }
  $('#notes').onclick = () => $('dialog').showModal()
  $('#range').onchange = render
  $('#service').onchange = () => select($('#service').value)
  $('#search').oninput = table
  render()
}

function select(name) {
  $('#service').value = name
  $('#search').value = ''
  render()
  window.scrollTo(0,0)
}

function render() {
  const range = $('#range').value
  const custom = range === 'custom'
  $('#custom').hidden = !custom
  const all = unique(rows.map(r=>r.date))
  dates = custom ? all.filter(d=>d >= $('#from').value && d <= $('#to').value) : all.slice(-Number(range))
  const service = $('#service').value
  const sample = rows.filter(r=>dates.includes(r.date) && (!service || service===r.service))
  $('#content').hidden = !sample.length
  $('#message').hidden = !!sample.length
  $('#message').textContent = dates.length ? 'No confirmed records for this selection.' : 'Choose a valid date range in October 1–30.'
  if (!sample.length) return

  daily = dates.map(date=>summarize(sample.filter(r=>r.date===date)))
  services = unique(sample.map(r=>r.service)).map(name=>{
    const group = sample.filter(r=>r.service===name)
    return {name, ...summarize(group), change:trend(group, dates),
      latency:group.find(r=>r.date===dates.at(-1))?.p95_ms}
  }).sort((a,b)=>Number(!!b.change?.alert)-Number(!!a.change?.alert) || b.rate-a.rate)

  const totals = summarize(sample)
  const details = {
    requests: number(Math.round(totals.requests/daily.filter(d=>d.requests).length)) + ' per active day',
    rate: number(totals.errors) + ' errors',
    cost: sample.some(r=>r.cost_usd==null) ? 'Excludes 1 unverified cost' : 'USD · selected period'
  }
  $('#cards').innerHTML = Object.entries(metrics).map(([key,[title,,color]])=>
    `<article style="--color:${color}"><h3><i></i>Total ${title.toLowerCase()}</h3>
    <strong>${format(key, totals[key])}</strong><div>${details[key]}</div>
    <div class="spark">${graph(key,true)}</div></article>`.replace('Total error rate','Error rate')).join('')
  chart()
  insight()
  table()
}

function insight() {
  const top = services.filter(s=>s.change).sort((a,b)=>b.change.delta-a.change.delta)[0]
  const panel = $('#insight')
  const t = top?.change
  panel.innerHTML = '<h3>Morning check</h3>'
  if (!t) {
    panel.innerHTML += '<h2>Insufficient history</h2><p>Choose a longer range with complete daily records to compare error rates.</p>'
    return
  }
  const period = t.size === 1 ? 'day' : t.size + ' days'
  panel.innerHTML += `<h2>${t.alert ? top.name + ' needs attention' : 'No sharp increase'}</h2>
    <p>${t.alert ? 'Error rate rose' : 'Largest change for ' + top.name} over the last ${period} compared with the previous ${period}.</p>
    <div class="compare">${pct(t.before)} <span>→</span> <b style="color:${t.alert?'#c33925':'inherit'}">${pct(t.after)}</b></div>
    <p>Latest p95 · ${top.latency == null ? 'Unavailable' : number(top.latency)+' ms'}</p>
    <button>${$('#service').value ? 'All services' : 'View '+top.name} &nbsp; →</button>`
  panel.querySelector('button').onclick = ()=>select($('#service').value ? '' : top.name)
}

function table() {
  const query = $('#search').value.toLowerCase().trim()
  const matches = services.filter(s=>s.name.includes(query))
  $('#count').textContent = matches.length
  $('tbody').innerHTML = matches.map(s=>{
    const status = !s.change ? 'Incomplete' : s.change.alert ? 'Rising' : s.change.delta <= -0.5 ? 'Falling' : 'Stable'
    return `<tr><td><button>${s.name}</button></td><td>${number(s.requests)}</td><td>${number(s.errors)}</td>
      <td>${pct(s.rate)}</td><td>${s.latency == null ? '—' : number(s.latency)+' ms'}</td>
      <td>${format('cost',s.cost)}</td><td><span class="${status}">${status}</span></td></tr>`
  }).join('') || '<tr><td colspan="7">No matching services</td></tr>'
  document.querySelectorAll('tbody button').forEach(b=>b.onclick=()=>select(b.textContent))
}

function graph(key, mini=false) {
  const values = daily.map(d => d.requests ? d[key] : null)
  const color = metrics[key][2]
  const max = Math.max(...values) || 1
  const floor = mini ? Math.min(...values.filter(v=>v!=null)) * .95 : 0
  const height = mini ? 42 : 170
  const width = mini ? 100 : 700
  const x = i => values.length===1 ? width/2 : i*width/(values.length-1)
  const y = v => height - (height-4)*(v-floor)/(max-floor)
  const id = (mini?'mini':'main')+key
  let svg = `<svg aria-hidden="true" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
    <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>`
  for (let i=0;i<values.length;i++) {
    if (values[i]==null) continue
    const start = i
    while(values[i+1]!=null) i++
    const line = values.slice(start,i+1).map((v,j)=>x(start+j)+','+y(v)).join(' ')
    svg += `<polygon points="${x(start)},${height} ${line} ${x(i)},${height}" fill="url(#${id})"/>
      <polyline points="${line}" fill="none" stroke="${color}" stroke-linejoin="round" stroke-width="${mini?1.8:2.6}" vector-effect="non-scaling-stroke"/>
      <circle cx="${x(i)}" cy="${y(values[i])}" r="${mini?1.8:4}" fill="${color}"/>`
  }
  svg += '</svg>'
  if (mini) return svg
  const ticks = [1,.75,.5,.25,0].map(f=>{
    const value = max*f
    const label = key==='rate' ? pct(value) : (key==='cost'?'$':'')+value.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:1})
    return `<div class="grid" style="top:${y(value)}px"><span>${label}</span></div>`
  }).join('')
  const step = Math.ceil((dates.length-1)/5) || 1
  const labels = dates.map((date,i)=>i===dates.length-1 || (i%step===0 && dates.length-1-i>=step*.65)
    ? `<small style="left:${x(i)/width*100}%">${day(date)}</small>` : '').join('')
  return ticks+svg+labels+'<output hidden></output>'
}

function chart() {
  $('#tabs').innerHTML = Object.entries(metrics).map(([key,[title]])=>
    `<button data-key="${key}" aria-pressed="${key===metric}">${title}</button>`).join('')
  $('#tabs').onclick = e=>{
    if (!e.target.dataset.key) return
    metric = e.target.dataset.key
    chart()
  }
  const plot = $('#plot')
  plot.innerHTML = graph(metric)
  const tip = $('output')
  plot.onpointermove = e=>{
    const fraction = Math.max(0,Math.min(1,(e.clientX-plot.getBoundingClientRect().left)/plot.clientWidth))
    const i = Math.round(fraction*(dates.length-1))
    tip.hidden = false
    tip.style.left = Math.min(75,Math.max(25,fraction*100))+'%'
    tip.textContent = day(dates[i])+' · '+format(metric,daily[i].requests ? daily[i][metric] : null)
  }
  plot.onpointerleave = ()=>tip.hidden=true
}

start().catch(error=>{
  console.error(error)
  $('#message').hidden=false
  $('#message').textContent='Could not load usage. Refresh to retry.'
})
