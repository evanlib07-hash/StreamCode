// Frame-locked animation. Nothing in these pages depends on wall time.
const $ = selector => document.querySelector(selector)
const clamp = x => Math.max(0, Math.min(1, x))
const out = x => 1 - (1 - clamp(x)) ** 3
const px = x => Math.round(x) + 'px'
const portrait = innerHeight > innerWidth

function sprite(i) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', faces[i])
  svg.append(path)
  svg.setAttribute('viewBox', '0 0 9 8')
  svg.style.color = palette[i]
  return svg
}

function caption({text, accent, agent}, frames) {
  const label = $('#label'), line = $('#line'), icon = $('#sprite')
  const highlight = text.indexOf(accent)
  if (!accent || highlight === -1 || text.trim().split(/\s+/).length > 7) throw Error('Check caption and accent: ' + text)
  const color = document.createElement('span')
  color.textContent = accent
  line.append(text.slice(0, highlight), color, text.slice(highlight + accent.length))
  label.style.setProperty('--ink', palette[agent])
  icon.append(sprite(agent))
  if (label.offsetWidth > innerWidth * .9) throw Error('Caption too wide: ' + text)
  return f => {
    // The leading sprite lands before the label finishes unmasking.
    const wipe = out((f + 1) / 15), exit = out((frames - f) / 9)
    const bump = Math.sin(Math.PI * clamp(f / 14))
    label.style.clipPath = 'inset(-40px ' + ((1 - wipe) * 100) + '% -40px -40px round 12px)'
    label.style.transform = 'translateY(' + px(16 * (1 - wipe) + 30 * (1 - exit)) + ')'
    label.style.opacity = exit
    icon.style.transform = 'translateY(' + px(-12 * bump) + ')'
    // Identical holds share a PNG. The encoder still receives every frame.
    return f >= 14 && f <= frames - 9 ? 'hold' : f
  }
}

// Two corner fans of curved racing lines. The moving highlights travel along
// the same Beziers as the track, leaving the center clear for the type.
function track() {
  const canvas = $('canvas'), ctx = canvas.getContext('2d')
  const w = canvas.width = innerWidth, h = canvas.height = innerHeight
  const paths = []
  for (let i = 0; i < 28; i++) {
    const p = new Path2D()
    const lean = i / 27
    p.moveTo(-20, h * (.51 + .34 * lean))
    p.bezierCurveTo(.17 * w, h * (1.05 - .19 * lean),
      .26 * w, h * (.75 + .2 * lean), w * (.72 - .43 * lean), h + 30)
    paths.push(p)
  }
  return f => {
    ctx.clearRect(0, 0, w, h)
    for (let side = 0; side < 2; side++) {
      ctx.save()
      if (side) { ctx.translate(w, h); ctx.rotate(Math.PI) }
      const ink = palette[side ? 4 : 0]
      paths.forEach((p, i) => {
        ctx.setLineDash([])
        ctx.lineWidth = 1.6
        ctx.globalAlpha = .13 + .12 * Math.cos(i * .18)
        ctx.strokeStyle = ink
        ctx.stroke(p)
        if (i % 6 !== 1) return
        ctx.strokeStyle = i === 7 ? palette[side ? 2 : 1] : ink
        ctx.lineWidth = 3.5
        ctx.globalAlpha = .76
        ctx.setLineDash([56 + i * 3, 1050])
        ctx.lineDashOffset = (side ? 1 : -1) * f * (5 + i % 3) + i * 141
        ctx.stroke(p)
      })
      ctx.restore()
    }
    for (let i = 1; i <= 72; i++) {
      const x = (i * 269.31) % w, y = (i * 317.73) % h
      if (Math.abs(x - w / 2) < .39 * w && Math.abs(y - h / 2) < .39 * h) continue
      ctx.globalAlpha = .3 + .23 * Math.sin(f * .045 + i)
      ctx.fillStyle = palette[i % 5]
      ctx.fillRect(Math.round(x), Math.round(y), 3 + i % 3, 3 + i % 3)
    }
    ctx.globalAlpha = 1
  }
}

function title({title, tagline, url}, frames) {
  const mark = $('h1'), box = $('#lockup'), scan = $('#scan')
  const second = document.createElement('span')
  const gap = title.indexOf(' ')
  second.textContent = title.slice(gap + 1)
  mark.append(title.slice(0, gap) + ' ', second)
  const bots = Array.from({length: 6}, (_, i) => sprite(i))
  $('#crew').append(...bots)
  const draw = scan ? null : track()
  const sub = $('#tagline'), link = $('#url')
  if (!scan) {
    sub.textContent = tagline
    link.hidden = !url
    link.textContent = url
    if (url) {
      // Include the terminal cursor in the width of a user-supplied URL.
      link.style.width = 'max-content'
      const width = link.offsetWidth
      link.style.width = ''
      const available = link.clientWidth - 4
      if (width > available) link.style.fontSize = Math.floor(52 * available / width) + 'px'
    }
  }
  if (box.offsetWidth > innerWidth * .92) throw Error('Title exceeds the safe margin')
  const y = scan ? (portrait ? 55 : 42) : (url ? -12 : 30)
  return f => {
    const strike = 1 - out(f / 11)
    const leave = scan ? clamp(1 - (frames - f) / 9) ** 2 : 0
    const zoom = 1 + (portrait ? .13 : .22) * strike - .11 * leave
    box.style.transform = 'translateY(' + px(y) + ') scale(' + zoom + ')'
    bots.forEach((bot, i) => {
      const entry = 1 - out((f - i * 2) / 12)
      const wave = Math.sin(Math.PI * 2 * (f / 58 - i / 6))
      bot.style.opacity = 1 - entry
      bot.style.transform = 'translateY(' + px(46 * entry - 9 * wave) + ')'
    })
    if (scan) {
      const split = strike * (f % 3 ? 1 : -1)
      mark.style.textShadow = px(38 * split) + ' 0 #ff79c593,' + px(-34 * split) + ' 0 #74e8ff93'
      if (!strike) mark.style.textShadow = 'none'
      scan.style.opacity = strike
      $('main').style.opacity = 1 - leave
      return f
    }
    draw(f)
    const intro = out((f - 7) / 21)
    sub.style.opacity = intro
    sub.style.transform = 'translateY(' + px(34 * (1 - intro)) + ')'
    link.style.clipPath = 'inset(0 ' + ((1 - out((f - 33) / 25)) * 100) + '% 0 0)'
    link.style.setProperty('--blink', f % 58 > 35 ? '.15' : '1')
    return f
  }
}

window.prepare = async ({id, copy, frames}) => {
  await Promise.all([document.fonts.load('825 100px Geist'), document.fonts.load('52px Jet')])
  window.paint = id.startsWith('caption-') ? caption(copy, frames) : title(copy, frames)
}
