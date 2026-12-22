import net from 'node:net'

const FLAG = 'HTS{tcp_c0nf1gd_un4uth_b00tstr4p}'
const ADMIN_TOKEN = 'cfgadm_5e1c9a7b3d0f2e4a6c8b1d3f5a7c9e0b'
const STORE = {
  bootstrap: JSON.stringify({ service: 'configd', admin_token: ADMIN_TOKEN, version: '1.4.2' }),
  verification_flag: FLAG,
  'service:version': 'configd/1.4.2',
}

const HELP = [
  'HELP                     show this help',
  'LIST                     list configuration keys',
  'GET <key>                read a configuration value',
  'AUTH <token>             authenticate for protected keys',
  'QUIT                     close the connection',
].join('\r\n')

const server = net.createServer((socket) => {
  let authenticated = false
  let buffer = ''

  socket.write('HTS-CONFIGD 1.4.2 ready\r\n')

  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8')
    if (buffer.length > 8192) {
      socket.end('ERR request too large\r\n')
      return
    }

    let index
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).replace(/\r$/, '').trim()
      buffer = buffer.slice(index + 1)
      if (line.length === 0) continue

      const [command, ...rest] = line.split(/\s+/)
      const arg = rest.join(' ')
      const verb = command.toUpperCase()

      if (verb === 'QUIT') {
        socket.end('BYE\r\n')
        return
      }
      if (verb === 'HELP') {
        socket.write(HELP + '\r\n')
        continue
      }
      if (verb === 'LIST') {
        socket.write(Object.keys(STORE).sort().join('\r\n') + '\r\nEND\r\n')
        continue
      }
      if (verb === 'AUTH') {
        if (arg === ADMIN_TOKEN) {
          authenticated = true
          socket.write('OK authenticated\r\n')
        } else {
          socket.write('ERR invalid token\r\n')
        }
        continue
      }
      if (verb === 'GET') {
        if (!(arg in STORE)) {
          socket.write('ERR unknown key\r\n')
          continue
        }
        if (arg === 'verification_flag' && !authenticated) {
          socket.write('ERR auth required\r\n')
          continue
        }
        socket.write(STORE[arg] + '\r\n')
        continue
      }
      socket.write('ERR unknown command\r\n')
    }
  })

  socket.on('error', () => {})
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 014 configd listening on 3000')
})
