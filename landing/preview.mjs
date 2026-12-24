import {createReadStream} from 'node:fs'
import {stat} from 'node:fs/promises'
import {createServer} from 'node:http'
import {extname} from 'node:path'

// Serve only the files referenced by the landing page and its playable demo.
const root = new URL('../', import.meta.url)
const files = new Set([
  '/landing/live.html',
  '/landing/live.css',
  '/landing/live.js',
  '/landing/releases.json',
  '/landing/star-run.html',
  '/landing/star-run.js',
  '/landing/star-run-preview.mp4',
  '/landing/star-run-poster.jpg',
  '/public/studio/stream-code.svg',
  '/public/studio/geist.woff2',
  '/public/studio/presence.css',
  '/public/stream/fonts/jetbrains-mono-400.woff2',
  '/tests/fixtures/preview-video/orbit/scene.css',
  '/tests/fixtures/preview-video/orbit/main.js',
  '/landing/six-agents-demo.mp4',
  '/landing/six-agents-demo.jpg',
  '/docs/sidecar.png',
  '/docs/stack.png',
  '/install/Stream Code Setup.exe',
  '/install/Stream Code for macOS.dmg',
  '/SETUP.md',
  '/Stream Code Replay.html',
])
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.md': 'text/plain; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}

const server = createServer(async (req, res) => {
  const authority = '127.0.0.1:' + server.address().port
  if (req.headers.host !== authority || !['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(403).end()
    return
  }

  try {
    let path = decodeURIComponent(req.url.split('?')[0])
    if (path === '/' || ['/landing', '/landing/', '/landing/index.html'].includes(path)) {
      res.writeHead(302, {Location: '/landing/live.html'}).end()
      return
    }
    if (path === '/install/Stream Code for macOS.dmg') {
      res.writeHead(302, {Location: '/landing/live.html#downloads'}).end()
      return
    }
    if (!files.has(path)) {
      res.writeHead(404).end('Page not found')
      return
    }

    const file = new URL('.' + path, root)
    const {size} = await stat(file)
    const type = types[extname(path)] ?? 'application/octet-stream'
    let start = 0
    let end = size - 1
    const headers = {
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }
    let status = 200
    if (type === 'video/mp4') {
      headers['Accept-Ranges'] = 'bytes'
      const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
      if (range && (range[1] || range[2])) {
        start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
        if (range[1] && range[2]) end = Math.min(end, Number(range[2]))
        if (start > end) {
          res.writeHead(416, {'Content-Range': 'bytes */' + size}).end()
          return
        }
        status = 206
        headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
      }
    }
    headers['Content-Length'] = end - start + 1
    res.writeHead(status, headers)
    if (req.method === 'HEAD') res.end()
    else {
      const stream = createReadStream(file, {start, end})
      res.once('close', () => stream.destroy())
      stream.once('error', () => res.destroy()).pipe(res)
    }
  } catch {
    res.writeHead(404).end('File not found')
  }
})

server.listen(Number(process.argv[2] ?? 0), '127.0.0.1', () => {
  console.log('Stream Code preview: http://127.0.0.1:' + server.address().port + '/landing/live.html')
})
