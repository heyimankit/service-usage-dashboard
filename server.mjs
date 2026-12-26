import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {clean} from './usage.mjs'

const read = file => readFileSync(new URL(file, import.meta.url))
const data = clean(JSON.parse(read('service-usage.json')))
const files = new Map([
  ['/', ['index.html','text/html']],
  ['/index.html', ['index.html','text/html']],
  ['/app.mjs', ['app.mjs','text/javascript']],
  ['/usage.mjs', ['usage.mjs','text/javascript']],
  ['/style.css', ['style.css','text/css']]
])

const port = Number(process.env.PORT || 3187)
createServer((req,res) => {
  const {pathname, searchParams} = new URL(req.url, 'http://localhost')
  if (pathname === '/api/usage') {
    const service = searchParams.get('service')?.toLowerCase()
    const rows = data.rows.filter(r => (!service || r.service === service)
      && r.date >= (searchParams.get('from') || '')
      && r.date <= (searchParams.get('to') || '9999-12-31'))
    res.writeHead(200, {'Content-Type':'application/json'})
    return res.end(JSON.stringify({rows, notes:data.notes}))
  }
  if (!files.has(pathname)) return res.writeHead(404).end()
  const [file,type] = files.get(pathname)
  res.writeHead(200, {'Content-Type': type + '; charset=utf-8'})
  res.end(read(file))
}).listen(port, '127.0.0.1', () => console.log('Open http://localhost:' + port))

