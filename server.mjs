import {server} from './backend/server.mjs'

const port = Number(process.env.PORT || 3187)
server.listen(port, '127.0.0.1', () => {
  console.log('Open http://127.0.0.1:' + server.address().port)
})
