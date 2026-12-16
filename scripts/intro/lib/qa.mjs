import { statSync } from 'node:fs'
import { ffmpeg } from './common.mjs'

export async function extras(dir) {
  const name = `${dir}/out/larp-code-intro`
  await ffmpeg(['-ss', '1.5', '-i', `${name}.mp4`, '-frames:v', 1, `${dir}/out/poster.png`])
  const gif = `${name}.gif`
  // Reuse the complete URL-free eight-bar edit. Ordered dithering keeps the
  // palette stable across static UI elements without making the GIF too large.
  for (const width of [640, 576, 512, 448]) {
    const graph = `fps=12,scale=${width}:-2:flags=lanczos,split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`
    await ffmpeg(['-i', `${name}-15s.mp4`, '-filter_complex', graph, '-an', '-loop', 0, gif])
    const bytes = statSync(gif).size
    if (bytes < 8e6) {
      console.log(`${gif}   ${width}px, ${bytes} bytes`)
      return
    }
  }
  throw new Error('GIF is over budget')
}

export async function sheets(dir) {
  const stem = 'larp-code-intro'
  for (const suffix of ['', '-nourl', '-vertical', '-vertical-nourl', '-15s', '-gif']) {
    const vertical = suffix.includes('vertical')
    const gif = suffix === '-gif'
    const short = gif || suffix === '-15s'
    const file = gif ? `${stem}.gif` : `${stem}${suffix}.mp4`
    const dest = `${dir}/qa/${stem}${suffix}.jpg`
    // Sample frame 0, then every 0.5s. In the last cell of a short cut,
    // include its final frame to see how it ends or loops.
    const interval = gif ? 6 : 30
    const tail = short ? `+eq(n,${gif ? 185 : 928})` : ''
    const grid = short ? '4x8' : vertical ? '10x12' : '6x20'
    const filters = [
      'blackdetect=d=0.01:pix_th=0.01:pic_th=0.995',
      `select='not(mod(n,${interval}))${tail}'`,
      `scale=${vertical ? '216:384' : '384:216'}:flags=lanczos`,
      `tile=${grid}:padding=3:margin=3:color=0x30343d`
    ]
    const log = await ffmpeg(['-i', `${dir}/out/${file}`, '-vf', filters.join(','), '-frames:v', 1, '-q:v', 2, dest])
    for (const line of log.split('\n')) if (line.includes('black_start:')) console.warn(file, line)
    console.log(dest)
  }
}
