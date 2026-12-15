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
  '/landing/star-run.html',
  '/landing/star-run.js',
  '/public/studio/larp.svg',
  '/public/studio/geist.woff2',
  '/public/studio/presence.css',
  '/public/stream/fonts/jetbrains-mono-400.woff2',
  '/tests/fixtures/preview-video/orbit/scene.css',
  '/tests/fixtures/preview-video/orbit/main.js',
  '/docs/refinement/video-preview/placing.png',
  '/docs/sidecar.png',
  '/docs/stack.png',
  '/install/Stream Code for macOS.dmg',
  '/install/Larp Code Setup.exe',
  '/SETUP.md',
  '/Sidecar.html',
])
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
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
    if (!files.has(path)) {
      res.writeHead(404).end('Page not found')
      return
    }

    const file = new URL('.' + path, root)
    const {size} = await stat(file)
    res.writeHead(200, {
      'Content-Type': types[extname(path)] ?? 'application/octet-stream',
      'Content-Length': size,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    if (req.method === 'HEAD') res.end()
    else {
      const stream = createReadStream(file)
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
