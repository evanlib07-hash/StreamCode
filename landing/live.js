const crew = [
  {name: 'Relay', color: '#ffc779', face: '100000001 010000010 111111111 101111101 101111101 111000111 011111110 010000010', jobs: [
    {start: 0, end: 0.8, target: 'hero', task: 'Set the page grid', diff: '+ display: grid'},
    {start: 0.8, end: 1.55, target: 'site-brand', task: 'Add the Stream Code logo', diff: '+ Stream Code · Home'},
    {start: 1.55, end: 2.5, target: 'studio-header', task: 'Add workspace controls', diff: '+ Main · Preview'},
    {start: 2.5, end: 3.65, target: 'build-chat', task: 'Add the chat panel', diff: '+ Prompt · Codex response'},
    {start: 3.65, end: 4.65, target: 'workspace-navigation', task: 'Link the workspace section', diff: '+ Workspace navigation'},
    {start: 5.4, end: 6.95, target: 'feature-agent-activity', task: 'Add the agent activity card', diff: '+ Six-agent demo video'},
    {start: 8.0, end: 9.75, target: 'feature-stack', task: 'Add the Stack card', diff: '+ Agent tasks and code changes'},
  ]},
  {name: 'Nova', color: '#c8fa75', face: '010000010 001111100 011111110 110010011 110010011 111111111 010101010 100000001', jobs: [
    {start: 0.04, end: 2.55, target: 'intro', task: 'Write the headline', diff: '+ Stream your vibecode'},
    {start: 2.55, end: 3.65, target: 'hero-description', task: 'Explain Stream Code', diff: '+ Build games with coding agents'},
  ]},
  {name: 'Atlas', color: '#75cfff', face: '001000100 011101110 111111111 100111001 100111001 111111111 011000110 010000010', jobs: [
    {start: 0.35, end: 1.65, target: 'game-preview', task: 'Mount the game preview', diff: '+ Star Run canvas'},
    {start: 1.65, end: 2.6, target: 'setup-navigation', task: 'Add the download navigation', diff: '+ Get Stream Code'},
    {start: 5.55, end: 6.8, target: 'studio-footer', task: 'Add demo playback controls', diff: '+ Watch recording'},
    {start: 6.95, end: 8.4, target: 'feature-playtest', task: 'Add the playtest card', diff: '+ Playable previews and build history'},
  ]},
  {name: 'Scout', color: '#dfb4ff', face: '000010000 001111100 011111110 110111011 111010111 111111111 001111100 001000100', jobs: [
    {start: 0, end: 0.8, target: 'skip-build-control', task: 'Style the skip button', diff: '+ Skip build'},
    {start: 0.8, end: 1.6, target: 'install-mac', task: 'Add Mac setup options', diff: '+ Set up for MacBook'},
    {start: 1.6, end: 2.45, target: 'install-windows', task: 'Add the Windows download', diff: '+ Download for Windows'},
    {start: 6.8, end: 7.8, target: 'install-heading', task: 'Open the setup section', diff: '+ Setup'},
    {start: 10.3, end: 12.1, target: 'source-setup', task: 'Add the Mac setup guide', diff: '+ Mac setup options'},
  ]},
]

const duration = 13
const scrollFinishSeconds = 0.35
const gameReadyAt = 6.8
const layers = ['Starfield', 'Flight', 'Moons', 'Scoring']
const sceneStarts = [1.65, 2.9, 4.4, 5.55]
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
const game = document.querySelector('iframe.game-render')
const recording = document.querySelector('video.game-render')
const gameToggle = document.querySelector('.game-toggle')
const phoneLayout = matchMedia('(max-width: 820px)')
const agentsDemo = document.querySelector('#agents-demo')
// Play the clip while it is on screen, unless the visitor paused it or prefers less motion.
if (!reducedMotion) {
  let pausedOffscreen = true
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && pausedOffscreen) {
      pausedOffscreen = false
      agentsDemo.play().catch(() => {})
    } else if (!entry.isIntersecting && !agentsDemo.paused) {
      pausedOffscreen = true
      agentsDemo.pause()
    }
  }, {threshold: 0.35}).observe(agentsDemo)
}
let autoReplay = !reducedMotion && !location.hash && window.scrollY === 0
let replaySpeed = 1

let time = autoReplay ? 0 : duration
let playing = false
let previousTick
let frame
let selected = null
let activeLayer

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
  {agent, at: sceneStarts[index], doneAt: sceneStarts[index + 1] ?? gameReadyAt, change: layers[index]},
  ...agent.jobs.map(job => ({agent, at: job.start, doneAt: job.end, change: job.task, job})),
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
    selected = version.job ?? null
    seek(version.at)
    version.job?.element.scrollIntoView({block: 'nearest', behavior: reducedMotion ? 'instant' : 'smooth'})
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
    job.typesText = job.element.classList.contains('build-component')
    job.belowHero = Boolean(job.element.closest('#workspace, #setup'))
    job.phoneEssential = Boolean(job.element.closest('.masthead, .hero-copy, #game-preview, #studio-header, #studio-footer'))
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

function prepareTyping(element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const runs = []
  let length = 0
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (!node.data.trim() || node.parentElement.closest('.work-overlay, [data-replay-status]')) continue
    const remainder = document.createElement('span')
    remainder.className = 'untyped-text'
    runs.push({node, text: node.data, remainder, start: length, visible: -1})
    length += node.data.length
  }
  for (const {node, remainder} of runs) node.after(remainder)
  return {runs, length, visible: -1}
}

function typeComponent(job) {
  const typing = job.typing ??= prepareTyping(job.element)
  const progress = (time - job.start) / (job.end - job.start)
  const visible = Math.floor(typing.length * progress)
  if (typing.visible === visible) return
  typing.visible = visible

  for (const run of typing.runs) {
    const count = Math.max(0, Math.min(run.text.length, visible - run.start))
    if (run.visible !== count) {
      run.visible = count
      run.node.data = run.text.slice(0, count)
      run.remainder.textContent = run.text.slice(count)
    }
    run.remainder.classList.toggle('typing-caret', visible >= run.start && count < run.text.length)
  }
}

function restoreComponentText(job) {
  for (const {node, text, remainder} of job.typing.runs) {
    node.data = text
    remainder.remove()
  }
  job.typing = null
}

function render() {
  const stamp = '00:' + String(Math.floor(time)).padStart(2, '0')
  const readout = stamp + ' / ' + endStamp
  if (clock.textContent !== readout) {
    clock.textContent = readout
    slider.setAttribute('aria-valuetext', stamp + ' of ' + endStamp)
  }

  slider.value = time
  slider.style.setProperty('--progress', time / duration * 100 + '%')
  let status = 'Page build replay · Paused'
  if (time === duration) status = 'Page build replay · Complete'
  else if (playing) status = 'Page build replay · Assembling'
  if (buildStatus.textContent !== status) buildStatus.textContent = status
  const previewLabel = game.hidden ? 'recorded demo' : time >= gameReadyAt ? 'Your turn · playable' : 'build in progress'
  if (previewStatus.textContent !== previewLabel) previewStatus.textContent = previewLabel
  skip.hidden = time === duration

  const layerIndex = time >= gameReadyAt ? layers.length : Math.max(0, sceneStarts.findLastIndex(start => start <= time))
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
  versions.forEach(({entry, doneAt}, index) => {
    const queued = index > versionIndex
    if (entry.hidden !== queued) entry.hidden = queued
    const current = index === versionIndex
    if (entry.hasAttribute('aria-current') !== current) {
      if (current) entry.setAttribute('aria-current', 'step')
      else entry.removeAttribute('aria-current')
    }
    const state = time >= doneAt ? 'shipped ✓' : 'building'
    if (entry.lastElementChild.textContent !== state) entry.lastElementChild.textContent = state
  })

  const revealPage = autoReplay && replaySpeed > 1
  for (const agent of crew) {
    let activeJob
    for (const job of agent.jobs) {
      const state = time < job.start ? 'queued' : time < job.end ? 'working' : 'done'
      if (state === 'working') activeJob = job
      if (job.state !== state) {
        job.state = state
        job.overlay.hidden = state !== 'working'
      }
      const keepVisible = autoReplay && (revealPage || job.belowHero || (phoneLayout.matches && job.phoneEssential))
      const buildState = keepVisible ? 'done' : state
      if (job.element.dataset.build !== buildState) {
        job.element.dataset.build = buildState
        if (job.typesText) job.element.inert = buildState !== 'done'
      }
      if (job.typesText && buildState === 'working' && !reducedMotion) typeComponent(job)
      else if (job.typing) restoreComponentText(job)
      job.overlay.classList.toggle('selected-overlay', job === selected)
    }

    const state = activeJob ? 'Working'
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
  if (previousTick !== undefined) time = Math.min(time + replaySpeed * (timestamp - previousTick) / 1000, duration)
  previousTick = timestamp
  if (time >= duration) {
    setPlaying(false)
    return
  }
  render()
  frame = requestAnimationFrame(tick)
}

function accelerateIntro() {
  if (!autoReplay || !playing || window.scrollY <= 0 || replaySpeed > 1) return
  const remaining = duration - time
  if (remaining <= scrollFinishSeconds) return
  replaySpeed = remaining / scrollFinishSeconds
  setPlaying(true)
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
  autoReplay = false
  replaySpeed = 1
  time = value
  slider.value = value
  setPlaying(false)
}

play.addEventListener('click', () => {
  autoReplay = false
  replaySpeed = 1
  selected = null
  if (time === duration) {
    time = 0
    showGame(true)
  }
  slider.value = time
  setPlaying(!playing)
})

function showGame(show) {
  game.hidden = !show
  recording.hidden = show
  gameToggle.textContent = show ? 'Watch recording' : 'Play Star Run'
  if (show) recording.pause()
  else recording.play().catch(() => {})
  render()
}

gameToggle.hidden = false
gameToggle.addEventListener('click', () => showGame(game.hidden))
slider.addEventListener('input', () => {
  selected = null
  seek(Number(slider.value))
})

skip.addEventListener('click', () => {
  seek(duration)
  document.querySelector('.nav-replay').focus({preventScroll: true})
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
window.addEventListener('scroll', accelerateIntro, {passive: true})
for (const link of document.querySelectorAll('a[href="#workspace"], a[href="#downloads"], a[href="#setup"]')) {
  link.addEventListener('click', () => seek(duration))
}
function syncSetup() {
  const isOpen = ['#mac-setup', '#windows-setup'].includes(location.hash)
  document.body.classList.toggle('platform-setup-open', isOpen)
  if (!isOpen) return
  if (!game.hidden) showGame(false)
  recording.pause()
}
window.addEventListener('hashchange', syncSetup)
syncSetup()

for (const platform of ['mac', 'windows']) {
  const hash = `#${platform}-setup`
  const setup = document.querySelector(hash)
  const copy = setup.querySelector(`#copy-${platform}-setup`)
  const prompt = setup.querySelector(`#${platform}-setup-prompt`)
  const status = setup.querySelector(`#copy-${platform}-status`)
  const details = setup.querySelector(`#${platform}-prompt-details`)
  const toggle = setup.querySelector(`#${platform}-preview-toggle`)

  document.querySelector(`a[href="${hash}"]`).addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    seek(duration)
    if (location.hash !== hash) history.pushState(null, '', hash)
    syncSetup()
    setup.querySelector('h3').focus({preventScroll: true})
    setup.scrollIntoView({behavior: reducedMotion ? 'instant' : 'smooth'})
  })

  function showPrompt(open) {
    details.hidden = !open
    details.open = open
    toggle.setAttribute('aria-expanded', String(open))
    toggle.textContent = open ? 'Hide prompt' : 'Preview prompt'
  }

  showPrompt(false)
  copy.hidden = false
  toggle.hidden = false
  toggle.addEventListener('click', () => showPrompt(details.hidden))
  details.addEventListener('toggle', () => {
    if (!details.open && !details.hidden) showPrompt(false)
  })
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(prompt.textContent)
      status.textContent = 'Copied'
    } catch {
      showPrompt(true)
      prompt.focus()
      const range = new Range()
      range.selectNodeContents(prompt)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
    }
  })
}
for (const platform of ['mac', 'windows']) {
  const waitlist = document.querySelector(`#${platform}-waitlist`)
  const waitlistStatus = document.querySelector(`#${platform}-waitlist-status`)
  waitlist.addEventListener('submit', async event => {
    event.preventDefault()
    const button = waitlist.querySelector('button')
    button.disabled = true
    waitlistStatus.textContent = 'Joining…'
    try {
      const response = await fetch(waitlist.action, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: new FormData(waitlist).get('email'), platform}),
      })
      const result = await response.json()
      if (!response.ok || result.ok !== true) throw new Error(result.error)
      waitlist.reset()
      waitlistStatus.textContent = 'You’re on the waitlist.'
    } catch {
      waitlistStatus.textContent = 'Couldn’t join the waitlist. Please try again.'
    } finally {
      button.disabled = false
    }
  })
}

if (autoReplay || location.hash === '#studio') showGame(true)
setPlaying(autoReplay)
