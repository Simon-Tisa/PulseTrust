const video = document.querySelector('video')
const play = document.querySelector('#play')
const chapters = Array.from(document.querySelectorAll('.jump'))
function run(start) {
  if (Number.isFinite(start)) video.currentTime = start
  play.hidden = true
  video.controls = true
  video.play().catch(() => { video.controls = true })
}
function highlight() {
  const current = chapters.filter(b => +b.dataset.start <= video.currentTime + .02).pop()
  chapters.forEach(b => {
    if (b === current) b.setAttribute('aria-current', 'true')
    else b.removeAttribute('aria-current')
  })
}
if (!video.error && video.canPlayType('video/mp4')) {
  play.hidden = false
  video.controls = false
  chapters.forEach(b => b.addEventListener('click', () => {
    run(+b.dataset.start)
    const screen = video.getBoundingClientRect()
    if (screen.top < 0 || screen.bottom > window.innerHeight) video.scrollIntoView({block: 'center'})
  }))
  video.addEventListener('timeupdate', highlight)
  video.addEventListener('play', () => { play.hidden = true })
  video.addEventListener('ended', () => { play.hidden = false })
  video.addEventListener('error', () => { play.hidden = true; video.controls = true })
  play.addEventListener('click', () => run(0))
}
