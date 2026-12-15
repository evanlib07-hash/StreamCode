const root = document.documentElement
const work = document.querySelector('#game-work')
const label = work.querySelector('b')
const steps = ['Relay · Starfield', 'Nova · Flight', 'Atlas · Moons', 'Scout · Scoring']

function showBuild(phase, showBoxes) {
  root.style.setProperty('--build', Math.min(phase, steps.length - 1))
  root.dataset.phase = phase
  work.hidden = !showBoxes || phase === steps.length
  if (!work.hidden) label.textContent = steps[phase]
}

if (window.parent === window) showBuild(steps.length, false)
else showBuild(0, true)

window.addEventListener('message', event => {
  if (event.source !== window.parent || event.data?.type !== 'stream-code-star-run') return
  const {phase, showBoxes} = event.data
  if (!Number.isInteger(phase) || phase < 0 || phase > steps.length) return
  showBuild(phase, showBoxes === true)
})
