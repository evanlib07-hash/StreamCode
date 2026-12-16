const crew = [
  {name: 'Relay', color: '#ffc779', face: '100000001 010000010 111111111 101111101 101111101 111000111 011111110 010000010', jobs: [
    {start: 0, end: 1.6, target: 'hero', task: 'Setting the layout grid', diff: '+ display: grid'},
    {start: 0, end: 0.32, target: 'layout', task: 'Building the header', diff: '+ StreamCode · Workspace · Get Stream Code'},
    {start: 9.1, end: 12.9, target: 'layout', task: 'Tuning the header divider', diff: '+ border-color: #3a433a', polish: true},
  ]},
  {name: 'Nova', color: '#c8fa75', face: '010000010 001111100 011111110 110010011 110010011 111111111 010101010 100000001', jobs: [
    {start: 0.04, end: 3.2, target: 'intro', task: 'Typing the headline', diff: '+ Stream your vibecode'},
    {start: 3.2, end: 3.6, target: 'actions', task: 'Wiring up the calls to action', diff: '+ Get Stream Code'},
    {start: 8.2, end: 11, target: 'actions', task: 'Giving the buttons some room', diff: '+ gap: 12px', polish: true},
    {start: 14, end: 17.4, target: 'intro', task: 'Tuning the headline spacing', diff: '+ letter-spacing: -.06em', polish: true},
  ]},
  {name: 'Atlas', color: '#75cfff', face: '001000100 011101110 111111111 100111001 100111001 111111111 011000110 010000010', jobs: [
    {start: 3.6, end: 5.1, target: 'studio', task: 'Rendering the Star Run game', diff: '+ Live orbital scene'},
    {start: 5.1, end: 5.6, target: 'studio-footer', task: 'Linking the offline replay', diff: '+ Open offline replay'},
    {start: 10.3, end: 13.6, target: 'studio-footer', task: 'Brightening the replay link', diff: '+ color: #c4cebd', polish: true},
    {start: 14.3, end: 18.2, target: 'studio', task: 'Sharpening the workspace border', diff: '+ border-color: #3c473e', polish: true},
  ]},
  {name: 'Scout', color: '#dfb4ff', face: '000010000 001111100 011111110 110111011 111010111 111111111 001111100 001000100', jobs: [
    {start: 5.6, end: 7.1, target: 'features', task: 'Adding product screenshots', diff: '+ Main · Preview · Stack'},
    {start: 7.1, end: 7.6, target: 'install-options', task: 'Adding setup commands', diff: '+ sh setup.sh'},
    {start: 7.6, end: 9.05, target: 'hero', task: 'Checking the mobile layout', diff: '✓ Mobile layout checked', polish: true},
    {start: 11.8, end: 18.3, target: 'features', task: 'Aligning the feature panels', diff: '+ padding-inline: 22px', polish: true},
  ]},
]

const duration = 20
const readyAt = 7.6
const openingEnds = 0.48
const readyProgress = 0.72
const replaySpeed = 0.85
const layers = ['Starfield', 'Flight', 'Moons', 'Scoring']
const sceneStarts = [0, 0.27, 3.6, 5.6]
const dock = document.querySelector('.dock')
const tableBody = document.querySelector('.crew tbody')
const agentStrip = document.querySelector('.agent-strip')
const layerList = document.querySelector('.layers')
const slider = document.querySelector('#build-time')
const clock = document.querySelector('#clock')
const endStamp = '00:' + duration
slider.max = duration
const play = document.querySelector('.play')
const skip = document.querySelector('.finish')
const boxes = document.querySelector('.boxes-toggle')
const buildStatus = document.querySelector('#build-status')
const previewStatus = document.querySelector('#preview-status')
const previewBuild = document.querySelector('.preview-build')
const logRows = document.querySelectorAll('#studio-log li')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const runway = document.querySelector('.build-runway')
const hero = document.querySelector('#hero')
const scrollCue = document.querySelector('.scroll-cue')
const followScroll = document.querySelector('.follow-scroll')
const headline = document.querySelector('#headline')
const typingLine = headline.querySelector('.headline-typing')
const typingWords = typingLine.querySelectorAll('span')
const headlineWords = Array.from(headline.querySelectorAll('.headline-full > span'), word => word.textContent)
const headlineJob = crew[1].jobs[0]
const game = document.querySelector('iframe.game-render')
const recording = document.querySelector('video.game-render')
const gameToggle = document.querySelector('.game-toggle')
const openingElements = Array.from(document.querySelectorAll('[data-appear]'), element => ({
  element,
  start: Number(element.dataset.appear),
  containsReplayControls: element.hasAttribute('data-replay-controls'),
}))
let typed = -1

let time = reducedMotion ? duration : 0
let playing = !reducedMotion
let driver = reducedMotion ? 'manual' : 'opening'
let scrollFrame
let previousTick
let frame
let selected = null
let activeLayer
let activeVersion

function syncGame() {
  if (activeLayer === undefined) return
  game.contentWindow?.postMessage({
    type: 'stream-code-star-run',
    phase: activeLayer,
    showBoxes: boxes.getAttribute('aria-pressed') === 'true',
  }, '*')
}

game.addEventListener('load', syncGame)

function sprite(agent) {
  const canvas = document.createElement('canvas')
  canvas.className = 'agent-sprite'
  canvas.width = 9
  canvas.height = 8
  canvas.setAttribute('aria-hidden', 'true')
  const context = canvas.getContext('2d')
  context.fillStyle = agent.color
  agent.face.split(' ').forEach((row, y) => {
    Array.from(row).forEach((pixel, x) => {
      if (pixel === '1') context.fillRect(x, y, 1, 1)
    })
  })
  return canvas
}

const versions = crew.flatMap((agent, index) => [
  {agent, at: sceneStarts[index], doneAt: sceneStarts[index + 1] ?? readyAt, change: layers[index]},
  ...agent.jobs.filter(job => job.polish).map(job => ({agent, at: job.end, doneAt: job.end, change: job.task})),
]).sort((a, b) => a.at - b.at)

versions.forEach((version, index) => {
  const entry = document.createElement('button')
  entry.type = 'button'
  entry.className = 'build-version'
  entry.style.setProperty('--sc-ink', version.agent.color)
  entry.innerHTML = '<span></span><span></span><span></span><span></span>'
  entry.children[0].textContent = 'v' + (index + 1)
  entry.children[1].textContent = version.agent.name
  entry.children[2].textContent = version.change
  entry.title = version.change
  entry.addEventListener('click', () => {
    selected = null
    seek(version.at)
  })
  version.entry = entry
  layerList.prepend(entry)
})

for (const agent of crew) {
  const row = document.createElement('tr')
  row.style.setProperty('--sc-ink', agent.color)
  row.innerHTML = '<th scope="row"><button type="button"></button></th><td class="agent-task"></td><td class="agent-state"></td><td>0</td>'
  const agentButton = row.querySelector('button')
  agentButton.textContent = agent.name
  tableBody.append(row)
  agent.row = row

  const indicator = document.createElement('span')
  indicator.style.setProperty('--sc-ink', agent.color)
  indicator.innerHTML = '<b></b> <small></small>'
  indicator.querySelector('b').textContent = agent.name
  agentStrip.append(indicator)
  agent.indicator = indicator.querySelector('small')

  agent.jobs.forEach(job => {
    job.element = document.getElementById(job.target)
    const layer = document.createElement('div')
    layer.className = 'sc-presence work-overlay'
    layer.setAttribute('aria-hidden', 'true')
    layer.style.setProperty('--sc-ink', agent.color)
    layer.innerHTML = '<div class="sc-focus" data-agent data-style="box"><span></span></div><div class="sc-avatar"><div class="sc-cursor"><b></b></div><div class="sc-bubble"><code class="sc-add"></code></div></div>'
    layer.querySelector('.sc-focus span').textContent = agent.name.toLowerCase() + ': #' + job.target
    layer.querySelector('.sc-cursor b').textContent = job.task
    layer.querySelector('.sc-avatar').append(sprite(agent))
    layer.querySelector('code').textContent = job.diff
    job.overlay = layer
    job.element.append(layer)
  })

  agentButton.addEventListener('click', () => {
    const job = agent.activeJob
      ?? agent.jobs.find(candidate => candidate.start > time)
      ?? agent.jobs.at(-1)
    selected = job
    document.body.classList.remove('hide-boxes')
    boxes.setAttribute('aria-pressed', 'true')
    boxes.textContent = 'overlay shown'
    seek(job.state === 'working' ? time : job.start + 0.1)
    syncGame()
    job.element.scrollIntoView({block: 'center', behavior: reducedMotion ? 'instant' : 'smooth'})
  })
}

function render() {
  document.body.toggleAttribute('data-replay-blank', playing && time < 0.03)
  for (const {element, start, containsReplayControls} of openingElements) {
    element.toggleAttribute('data-unbuilt', time < start && (playing || !containsReplayControls))
  }

  const typing = !reducedMotion && time >= headlineJob.start && time < headlineJob.end
  headline.classList.toggle('is-typing', typing)
  if (typing) {
    const length = headlineWords[0].length + headlineWords[1].length
    const elapsed = time - headlineJob.start
    const openingDuration = 0.35
    const openingCharacters = 6
    const opening = Math.min(1, elapsed / openingDuration)
    const remaining = Math.max(0, elapsed - openingDuration) / (headlineJob.end - headlineJob.start - openingDuration)
    const count = Math.floor(openingCharacters * opening + (length - openingCharacters) * remaining)
    if (count !== typed) {
      typed = count
      typingWords[0].textContent = headlineWords[0].slice(0, count)
      typingWords[1].textContent = headlineWords[1].slice(0, Math.max(0, count - headlineWords[0].length))
      typingLine.dataset.line = count < headlineWords[0].length ? 'first' : 'second'
    }
  }

  const stamp = '00:' + String(Math.floor(time)).padStart(2, '0')
  const readout = stamp + ' / ' + endStamp
  if (clock.textContent !== readout) {
    clock.textContent = readout
    slider.setAttribute('aria-valuetext', stamp + ' of ' + endStamp)
  }

  slider.value = time
  slider.style.setProperty('--progress', time / duration * 100 + '%')
  let status = '· Paused'
  if (time === duration) status = '· Complete'
  else if (driver === 'scroll') status = time >= readyAt ? '· Scroll for polish' : '· Scroll to build'
  else if (time >= readyAt) status = playing ? '· Ready, polishing' : '· Ready, paused'
  else if (playing) status = '· Replaying'
  if (buildStatus.textContent !== status) buildStatus.textContent = status
  const previewLabel = game.hidden ? 'recorded demo' : time >= readyAt ? 'Your turn · playable' : 'building'
  if (previewStatus.textContent !== previewLabel) previewStatus.textContent = previewLabel
  skip.hidden = time === duration
  scrollCue.toggleAttribute('data-concealed', time < openingEnds || time >= readyAt || driver === 'manual')
  followScroll.hidden = reducedMotion || driver !== 'manual'

  const layerIndex = time >= readyAt ? layers.length : sceneStarts.findLastIndex(start => start <= time)
  if (layerIndex !== activeLayer) {
    activeLayer = layerIndex
    syncGame()
    previewBuild.textContent = 'Build 0' + Math.min(activeLayer + 1, layers.length)
    for (const [index, row] of logRows.entries()) {
      row.style.setProperty('--sc-ink', crew[index].color)
      row.hidden = index > activeLayer
      if (index === activeLayer) row.setAttribute('aria-current', 'step')
      else row.removeAttribute('aria-current')
    }
  }

  const versionIndex = versions.findLastIndex(version => version.at <= time)
  const completed = time >= readyAt
  if (versionIndex !== activeVersion || layerList.dataset.complete !== String(completed)) {
    activeVersion = versionIndex
    layerList.dataset.complete = String(completed)
    versions.forEach(({entry, doneAt}, index) => {
      entry.hidden = index > versionIndex
      if (index === versionIndex) entry.setAttribute('aria-current', 'step')
      else entry.removeAttribute('aria-current')
      entry.lastElementChild.textContent = time >= doneAt ? 'shipped ✓' : 'building'
    })
  }

  for (const agent of crew) {
    let activeJob
    for (const job of agent.jobs) {
      const state = time < job.start ? 'queued' : time < job.end ? 'working' : 'done'
      if (state === 'working') activeJob = job
      if (job.state !== state) {
        job.state = state
        if (job.polish) job.element.classList.toggle('polished', state === 'done')
        else job.element.dataset.build = state
        job.overlay.hidden = state !== 'working'
      }
      job.overlay.classList.toggle('selected-overlay', job === selected)
    }

    const state = activeJob ? (activeJob.polish ? 'Polishing' : 'Working')
      : time >= agent.jobs.at(-1).end ? 'Done'
      : time < agent.jobs[0].start ? 'Queued' : 'Standby'
    if (agent.row.dataset.state !== state || agent.activeJob !== activeJob) {
      agent.row.dataset.state = state
      agent.activeJob = activeJob
      agent.row.querySelector('.agent-state').textContent = state
      agent.indicator.textContent = state
      const task = activeJob?.task ?? (state === 'Done' ? 'Complete' : 'Waiting')
      agent.row.querySelector('.agent-task').textContent = task
      agent.row.querySelector('.agent-task').title = task
    }
  }
}

function tick(timestamp) {
  const speed = driver === 'opening' ? 1 : replaySpeed
  if (previousTick !== undefined) time = Math.min(time + speed * (timestamp - previousTick) / 1000, duration)
  previousTick = timestamp
  if (driver === 'opening' && time >= openingEnds) {
    driver = 'scroll'
    time = timeAtScroll()
    setPlaying(false)
    return
  }
  if (time >= duration) {
    setPlaying(false)
    return
  }
  render()
  frame = requestAnimationFrame(tick)
}

function timeAtScroll() {
  const runwayDistance = runway.offsetHeight - hero.offsetHeight
  const distance = runwayDistance || window.innerHeight * 0.65
  const progress = Math.min(1, Math.max(0, -runway.getBoundingClientRect().top / distance))
  if (progress <= readyProgress) return openingEnds + (readyAt - openingEnds) * progress / readyProgress
  return readyAt + (duration - readyAt) * (progress - readyProgress) / (1 - readyProgress)
}

function updateFromScroll() {
  scrollFrame = undefined
  if (driver !== 'scroll') return
  time = Math.min(duration, timeAtScroll())
  setPlaying(false)
}

function scheduleScrollUpdate() {
  if (driver === 'scroll' && scrollFrame === undefined) scrollFrame = requestAnimationFrame(updateFromScroll)
}

function setPlaying(value) {
  cancelAnimationFrame(frame)
  playing = value
  previousTick = undefined
  play.dataset.playing = String(playing)
  play.textContent = playing ? 'Ⅱ pause' : '▶ play build'
  play.setAttribute('aria-label', playing ? 'Pause replay' : time === duration ? 'Replay from start' : 'Play replay')
  render()
  if (playing) frame = requestAnimationFrame(tick)
}

function seek(value) {
  driver = 'manual'
  time = value
  slider.value = value
  setPlaying(false)
}

play.addEventListener('click', () => {
  selected = null
  driver = 'manual'
  if (time === duration) time = 0
  slider.value = time
  setPlaying(!playing)
})

followScroll.addEventListener('click', () => {
  selected = null
  driver = 'scroll'
  updateFromScroll()
})

function showGame(show) {
  game.hidden = !show
  recording.hidden = show
  gameToggle.textContent = show ? 'Watch recording' : 'Live build'
  if (show) recording.pause()
  else if (!reducedMotion) recording.play().catch(() => {})
  render()
}

gameToggle.hidden = false
gameToggle.addEventListener('click', () => showGame(game.hidden))
document.querySelector('a[href="#studio"]').addEventListener('click', () => {
  if (time < readyAt) seek(duration)
  showGame(true)
})
if (!reducedMotion) recording.play().catch(() => {})

slider.addEventListener('input', () => {
  selected = null
  seek(Number(slider.value))
})

skip.addEventListener('click', () => {
  seek(duration)
  play.focus({preventScroll: true})
})

boxes.addEventListener('click', () => {
  const hidden = document.body.classList.toggle('hide-boxes')
  boxes.setAttribute('aria-pressed', String(!hidden))
  boxes.textContent = hidden ? 'overlay hidden' : 'overlay shown'
  syncGame()
})

const modes = document.querySelector('.studio-modes')
const studioWindow = document.querySelector('.studio-window')
const chat = document.querySelector('#build-chat')
modes.hidden = false
for (const button of modes.querySelectorAll('button')) {
  button.addEventListener('click', () => {
    studioWindow.dataset.layout = button.dataset.mode
    chat.hidden = button.dataset.mode === 'preview'
    for (const option of modes.querySelectorAll('button')) {
      option.setAttribute('aria-pressed', String(option === button))
    }
  })
}

dock.hidden = false
if (!reducedMotion) {
  runway.classList.add('scroll-build')
  scrollCue.hidden = false
  window.addEventListener('scroll', scheduleScrollUpdate, {passive: true})
  window.addEventListener('resize', scheduleScrollUpdate)
}
for (const link of document.querySelectorAll('a[href="#workspace"], a[href="#setup"]')) {
  link.addEventListener('click', () => seek(duration))
}
setPlaying(playing)
