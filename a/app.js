import { icon as I } from './icons.mjs'
const $ = (s, p = document) => p.querySelector(s),
  all = (s, p = document) => [...p.querySelectorAll(s)],
  act = (n) => all('[data-act="' + n + '"]')
const storage = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem('orbit:' + k)) ?? d
    } catch {
      return d
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('orbit:' + k, JSON.stringify(v))
    } catch {}
  },
}
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const motion = matchMedia('(prefers-reduced-motion: reduce)'),
  low =
    navigator.connection?.saveData ||
    navigator.deviceMemory <= 2 ||
    navigator.hardwareConcurrency <= 2
const reduced = () => motion.matches || low || storage.get('pause', false)
const body = document.body,
  player = $('#sound'),
  mini = $('#mini'),
  listen = $('#listen'),
  viewer = $('#viewer'),
  search = $('#search')
let toastTimer,
  saveTimer,
  loadPromise,
  lib,
  page = 0,
  favorites = false,
  searchSeq = 0,
  path = location.pathname,
  visit = 0,
  rendered = true
function toast(s) {
  const t = $('#notice')
  t.textContent = s
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (t.textContent = ''), 2600)
}
function moving() {
  body.classList.toggle(
    'still',
    document.hidden || reduced() || scrollY > innerHeight,
  )
  const b = $('.motion')
  if (!b) return
  b.hidden = motion.matches || !!low
  b.innerHTML = I(reduced() ? 'play' : 'pause')
  b.setAttribute(
    'aria-label',
    reduced() ? 'Включить движение' : 'Приостановить движение',
  )
}
// The audio output clock drives the full cut. No timer advances a spoken cue.
const opening = (() => {
  const root = document.documentElement
  const clamp = (x) => Math.max(0, Math.min(1, x))
  const ease = (a, b, t) => {
    const x = clamp((t - a) / (b - a))
    return x * x * (3 - 2 * x)
  }
  const lock =
    '.skip,header,main > :not(.hero),footer,.hero .actions,.hero .scroll,.hero .motion,#mini'
  let run, context, decoded, tail
  const active = () => !!root.dataset.opening
  const rest = () => {
    if (!run && !tail && context?.state === 'running')
      context.suspend().catch(() => {})
  }
  const setLock = (enabled) => all(lock).forEach((n) => (n.inert = enabled))
  function halt(r, fade) {
    if (!r?.source) return
    const t = context.currentTime,
      gain = r.gain.gain
    gain.cancelScheduledValues(t)
    gain.setValueAtTime(gain.value, t)
    if (fade && context.state === 'running') {
      gain.linearRampToValueAtTime(0, t + 0.13)
      r.source.stop(t + 0.14)
      tail = r
    } else {
      gain.value = 0
      r.source.stop()
      if (tail === r) tail = null
    }
  }
  function end(fade = true, focus = true) {
    if (!active() && !run) return
    const r = run
    run = null
    if (r) {
      clearTimeout(r.guard)
      clearTimeout(r.slow)
      cancelAnimationFrame(r.frame)
      r.cancel.abort()
      r.resize?.disconnect()
      halt(r, fade)
      for (const n of r.parts || []) n.removeAttribute('style')
      r.spark?.replaceChildren()
      r.rim?.replaceChildren()
    }
    delete root.dataset.opening
    root.classList.remove('simple-cut', 'pre-roll', 'waiting-for-sound')
    rest()
    setLock(false)
    if (focus && $('.hero')) $('main').focus({ preventScroll: true })
    moving()
  }
  function fail(r) {
    if (run !== r) return
    end(false)
    toast('Приветствие недоступно. Его можно повторить в проигрывателе.')
  }
  function init() {
    window.orbitMounted = true
    if (root.dataset.opening !== 'choice') return
    if (!$('.hero') || location.hash || scrollY || storage.get('welcome', null))
      return end(false, false)
    setLock(true)
    for (const img of all('.hero img')) {
      const fallback = () => {
        if (active() && !img.naturalWidth) end(false)
      }
      if (img.complete) fallback()
      else img.addEventListener('error', fallback, { once: true })
    }
  }
  // Match the exact crop and the curvature of the two supplied Earth panoramas.
  function frameSky(r) {
    const small = matchMedia('(max-width:680px)').matches,
      wide = matchMedia('(min-aspect-ratio:19/10)').matches
    const w = small ? 710 : 1672,
      h = small ? 940 : 941
    const parent = r.sky.parentElement,
      W = parent.clientWidth,
      H = parent.clientHeight
    const scale = Math.max(W / w, H / h),
      x = (W - w * scale) * (small ? 0.52 : 0.5),
      y = (H - h * scale) * (small ? 0.56 : wide ? 0.55 : 0.57)
    Object.assign(r.sky.style, {
      width: w * scale + 'px',
      height: h * scale + 'px',
      left: x + 'px',
      top: y + 'px',
    })
    const path = small ? 'M0 558 Q355 544 710 586' : 'M0 618 Q836 492 1672 620'
    const strokes = [
      [92, 0.025],
      [56, 0.045],
      [34, 0.08],
      [20, 0.1],
      [12, 0.2],
      [7, 0.34],
      [3.6, 0.72],
      [1.55, 1],
    ]
    r.rim.innerHTML =
      '<svg viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" fill="none" aria-hidden="true">' +
      strokes
        .map(
          ([size, opacity], i) =>
            '<path d="' +
            path +
            '" stroke="' +
            (i === 7 ? '#d7faff' : i === 6 ? '#5ecfff' : '#136dff') +
            '" stroke-opacity="' +
            opacity +
            '" stroke-width="' +
            size +
            '"/>',
        )
        .join('') +
      '</svg>'
    const u = Math.min(small ? 0.8 : 0.837, clamp((W * 0.89 - x) / (w * scale)))
    r.sun.style.left = u * 100 + '%'
    r.sun.style.top =
      ((small ? 558 - 28 * u + 56 * u * u : 618 - 252 * u + 254 * u * u) / h) *
        100 +
      '%'
  }
  function scene(r) {
    const hero = $('.hero')
    const get = (s) => $(s, hero)
    hero.style.removeProperty('--px')
    hero.style.removeProperty('--py')
    Object.assign(r, {
      move: get('.hero-content'),
      sky: get('.sky-fx'),
      veil: get('.veil'),
      rim: get('.rim'),
      sun: get('.sunrise'),
      space: get('.space'),
      spark: get('.sparks'),
      logo: get('.type'),
      glint: get('.shine i'),
      ai: get('.aura'),
      orbit: get('.orbit'),
      slogan: get('p'),
      header: $('header'),
      buttons: get('.actions'),
      scroll: get('.scroll'),
      skip: get('.intro-skip'),
    })
    r.parts = Object.values(r).filter((x) => x instanceof HTMLElement)
    if (!r.simple && r.sound)
      for (const [x, y] of [
        [11, 18],
        [24, 10],
        [82, 9],
        [64, 14],
        [14, 42],
        [95, 43],
        [85, 36],
        [37, 52],
        [69, 48],
        [8, 55],
      ]) {
        const star = document.createElement('i')
        Object.assign(star.style, {
          left: x + '%',
          top: y + '%',
          animationDelay: -(x % 7) + '.2s',
        })
        r.spark.append(star)
      }
    frameSky(r)
    r.resize = new ResizeObserver(() => {
      if (run === r) frameSky(r)
    })
    r.resize.observe(r.sky.parentElement)
    r.skip.focus({ preventScroll: true, focusVisible: false })
    if (!r.sound) draw(r, 0)
  }
  function draw(r, t) {
    const short = !r.sound
    const e = (a, b) => ease(a, b, t)
    const dim = r.simple
    if (short) {
      const mix = e(0, 1.44)
      r.veil.style.opacity = 0
      r.rim.style.opacity = 0
      r.space.style.opacity = 0.78 + 0.22 * mix
      r.orbit.style.opacity = 1
      r.logo.style.opacity = 1
      r.slogan.style.opacity = 1
      r.buttons.style.opacity = e(0.24, 1.4)
      r.header.style.opacity = e(0.38, 1.5)
      r.scroll.style.opacity = e(0.73, 1.5)
      r.skip.style.opacity = 1 - e(1.25, 1.49)
      if (!dim) {
        r.move.style.transform =
          'translateY(calc(-50% + ' +
          (1 - mix) * (innerWidth <= 680 ? 1.4 : 1.3) +
          'svh))'
        r.glint.style.opacity = 0.46
        r.glint.style.transform = 'translateX(' + (-85 + 170 * mix) + '%)'
        r.buttons.style.transform = 'translateY(' + (1 - mix) * 5 + 'px)'
      }
      return
    }
    // First syllables: 0.71, 1.90, 3.70, 7.07 and 10.02 s.
    const stars = e(0, 1.12)
    const horizon = e(0.69, 1.97)
    const earth = e(3.57, 6.14)
    const mark = e(1.86, 3.54)
    const text = e(7.05, 9.78)
    const nav = e(10.02, 12.18)
    const pulse = e(5.68, 6.86) * (1 - e(6.86, 9.64))
    const glow = e(2.56, 3.48) * (1 - e(3.48, 5.86))
    r.space.style.opacity = stars
    r.veil.style.opacity = 1 - earth
    r.rim.style.opacity = horizon * (1 - earth) * 0.91 + pulse * 0.54
    r.logo.style.opacity = mark
    r.orbit.style.opacity = e(3.72, 6.05)
    r.slogan.style.opacity = text
    r.header.style.opacity = nav
    r.buttons.style.opacity = nav
    r.scroll.style.opacity = nav
    r.skip.style.setProperty('--progress', clamp(t / r.duration))
    r.skip.style.opacity = 1 - e(11.9, 12.28)
    if (!dim) {
      // Return the camera and every layer to the exact resting transform.
      const k = e(0, 6.94) * (1 - e(6.94, 12.28))
      r.space.style.transform = 'scale(' + (1 + 0.021 * k) + ')'
      r.sun.style.opacity = pulse
      r.spark.style.opacity = stars * (1 - nav)
      r.spark.style.transform =
        'translate3d(' + 8 * k + 'px,' + -4 * k + 'px,0)'
      r.ai.style.opacity = glow
      r.logo.style.setProperty('--glow', glow)
      r.glint.style.opacity = 0.78
      r.glint.style.transform =
        'translateX(' + (-85 + 170 * e(2.08, 4.14)) + '%)'
      r.slogan.style.transform = 'translateY(' + (1 - text) * 7 + 'px)'
      r.buttons.style.transform = 'translateY(' + (1 - nav) * 6 + 'px)'
    }
  }
  function tickFrame(r) {
    if (run !== r) return
    let time = (performance.now() - r.epoch) / 1000
    if (r.sound) {
      // Device output can lag the renderer by a buffer (notably on Bluetooth).
      const ts = context.getOutputTimestamp?.()
      const out =
        ts?.performanceTime > 0 &&
        Math.abs(context.currentTime - ts.contextTime) < 0.5
          ? ts.contextTime +
            Math.max(0, performance.now() - ts.performanceTime) / 1000
          : context.currentTime - (context.outputLatency || 0)
      time = Math.max(r.last || 0, Math.min(context.currentTime, out) - r.start)
      r.last = time
    }
    if (time >= r.duration) {
      end(false)
      return
    }
    draw(r, time)
    r.frame = requestAnimationFrame(() => tickFrame(r))
  }
  async function audioBuffer(r) {
    // Called in the trusted click, before a route change or any network wait.
    if (!context || context.state === 'closed')
      context = new AudioContext({
        latencyHint: 'interactive',
        sampleRate: 48000,
      })
    const resumed = context.resume()
    const bytes =
      decoded ||
      fetch('/a/welcome.wav', { signal: r.cancel.signal })
        .then((response) => {
          if (!response.ok) throw Error('welcome')
          return response.arrayBuffer()
        })
        .then((data) => context.decodeAudioData(data))
    const [, buffer] = await Promise.all([resumed, bytes])
    if (buffer.duration < 12 || buffer.duration > 13) throw Error('duration')
    decoded = buffer
    return buffer
  }
  async function start(action) {
    const replay = action === 'replay',
      sound = action !== 'enter-muted'
    if (run) return
    if (!replay) storage.set('welcome', sound ? 'sound' : 'muted')
    player.pause()
    if (tail) halt(tail, false)
    dismiss()
    const route =
      path !== '/' || location.hash ? go(new URL('/', location.href)) : null
    const r = { sound, simple: !!reduced(), cancel: new AbortController() }
    run = r
    if (!route) scrollTo(0, 0)
    if (!sound && (r.simple || all('.hero img').some((img) => !img.complete))) {
      end(false)
      return
    }
    r.guard = setTimeout(
      () => (sound ? fail(r) : end(false)),
      sound ? 9500 : 1900,
    )
    try {
      const data = sound ? audioBuffer(r) : null
      if (!route) curtain(r)
      const [buffer] = await Promise.all([data, route])
      if (run !== r) return
      if (route) curtain(r)
      const imgs = all('.hero img')
      if (imgs.length !== 2) throw Error('scene')
      await Promise.all([...imgs.map((img) => img.decode()), r.ready])
      if (run !== r) return
      clearTimeout(r.guard)
      if (!sound && r.simple) {
        end(false)
        return
      }
      clearTimeout(r.slow)
      root.classList.remove('pre-roll', 'waiting-for-sound')
      r.epoch = performance.now()
      r.duration = sound ? buffer.duration : 1.52
      if (sound) {
        if (context.state !== 'running') throw Error('suspended')
        r.source = context.createBufferSource()
        r.source.buffer = buffer
        r.gain = context.createGain()
        r.source.connect(r.gain).connect(context.destination)
        r.source.onended = () => {
          r.source.disconnect()
          r.gain.disconnect()
          if (tail === r) tail = null
          rest()
        }
        r.start = context.currentTime + 0.035
        // The last word tails off at 11.86. Preserve the existing musical decay.
        r.gain.gain.setValueAtTime(1, r.start + 11.91)
        r.gain.gain.linearRampToValueAtTime(0, r.start + buffer.duration)
        r.source.start(r.start)
      }
      r.guard = setTimeout(() => fail(r), (r.duration + 2) * 1000)
      tickFrame(r)
    } catch {
      fail(r)
    }
  }
  function curtain(r) {
    setLock(true)
    root.classList.toggle('simple-cut', r.simple)
    root.classList.toggle('pre-roll', r.sound && !r.simple)
    root.dataset.opening = 'playing'
    if (r.sound)
      r.slow = setTimeout(() => {
        if (run === r) root.classList.add('waiting-for-sound')
      }, 900)
    scene(r)
    r.ready =
      r.sound && !r.simple
        ? new Promise((resolve) => setTimeout(resolve, 285))
        : null
  }
  motion.addEventListener('change', () => {
    if (run && motion.matches) end()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active()) {
      e.preventDefault()
      if (!run) storage.set('welcome', 'muted')
      end()
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && run) end(false, false)
  })
  addEventListener('pagehide', () => {
    if (run) end(false, false)
  })
  player.addEventListener('play', () => {
    if (tail) halt(tail, false)
    if (run) end(false)
  })
  return {
    init,
    start,
    finish: () => end(),
    leave: () => end(false, false),
    get active() {
      return active()
    },
  }
})()

function saved() {
  return storage.get('saved', [])
}
function favorite(id) {
  return saved().includes(id)
}
function setHeart() {
  let r = $('#reader')
  if (!r) return
  const b = act('favorite')[0],
    on = favorite(r.dataset.id)
  b.setAttribute('aria-pressed', String(on))
  b.setAttribute('aria-label', on ? 'Удалить из избранного' : 'В избранное')
}
function position() {
  const r = $('#reader')
  if (!r || !$('.copy') || !rendered || document.querySelector('dialog[open]'))
    return
  const cp = $('.copy').getBoundingClientRect(),
    ratio = cp.bottom < 0 ? 0 : (innerHeight * 0.28 - cp.top) / cp.height
  storage.set('read:' + r.dataset.id, Math.max(0, Math.min(ratio, 1)))
}
function restore() {
  const r = $('#reader')
  if (!r) return
  setHeart()
  r.style.setProperty(
    '--fs',
    storage.get('size', innerWidth < 681 ? 19 : 22) + 'px',
  )
  const ratio = storage.get('read:' + r.dataset.id, 0)
  if (ratio > 0 && $('.copy') && !location.hash)
    requestAnimationFrame(() => {
      if (!r.isConnected) return
      const cp = $('.copy').getBoundingClientRect()
      scrollBy(0, cp.top + ratio * cp.height - innerHeight * 0.28)
    })
}
function bar() {
  body.classList.toggle('scrolled', scrollY > 22)
  body.classList.toggle(
    'still',
    document.hidden || reduced() || scrollY > innerHeight,
  )
}
addEventListener(
  'scroll',
  () => {
    bar()
    clearTimeout(saveTimer)
    saveTimer = setTimeout(position, 220)
  },
  { passive: true },
)
addEventListener('pagehide', position)
document.addEventListener('visibilitychange', moving)
motion.addEventListener('change', () => {
  moving()
})
document.addEventListener(
  'pointermove',
  (e) => {
    if (
      e.pointerType !== 'mouse' ||
      opening.active ||
      !$('.hero') ||
      body.classList.contains('still')
    )
      return
    const hero = $('.hero')
    hero.style.setProperty('--px', (e.clientX / innerWidth - 0.5) * 16 + 'px')
    hero.style.setProperty('--py', (e.clientY / innerHeight - 0.5) * -8 + 'px')
  },
  { passive: true },
)
function open(d) {
  if (!d.open) d.showModal()
}
function dismiss() {
  all('dialog[open]').forEach((x) => x.close())
}
all('dialog').forEach((d) =>
  d.addEventListener('click', (e) => {
    if (e.target === d) {
      const b = d.getBoundingClientRect()
      if (
        e.clientX < b.left ||
        e.clientX > b.right ||
        e.clientY < b.top ||
        e.clientY > b.bottom
      )
        d.close()
    }
  }),
)
let videoTimer, listenTimer
function resetTimers() {
  clearTimeout(videoTimer)
  clearInterval(listenTimer)
}
viewer.addEventListener('close', () => {
  resetTimers()
  $('.stage').replaceChildren()
})
addEventListener('message', (e) => {
  const frame = $('iframe', viewer)
  if (
    e.origin !== 'https://www.youtube-nocookie.com' ||
    !frame ||
    frame.contentWindow !== e.source
  )
    return
  let message
  try {
    message = JSON.parse(e.data)
  } catch {
    return
  }
  if (
    message.event === 'onReady' ||
    message.event === 'initialDelivery' ||
    message.info?.playerState === 1
  ) {
    resetTimers()
    $('.hint', viewer).textContent = ''
  }
  if (message.event === 'onError') {
    resetTimers()
    $('.hint', viewer).textContent =
      'Встроенный плеер недоступен. Фильм можно открыть на YouTube.'
  }
})
function video() {
  player.pause()
  $('h2', viewer).textContent = 'Стрелки'
  $('.stage').innerHTML =
    '<iframe title="Стрелки — короткометражный фильм" src="https://www.youtube-nocookie.com/embed/xCOujp1VEuQ?autoplay=1&amp;playsinline=1&amp;enablejsapi=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>'
  $('.caption').innerHTML =
    '<span class="hint" role="status"></span><a class="textlink" href="https://youtu.be/xCOujp1VEuQ" target="_blank" rel="noopener">Смотреть на YouTube</a>'
  open(viewer)
  listenTimer = setInterval(() => {
    const frame = $('iframe', viewer)
    frame?.contentWindow.postMessage(
      JSON.stringify({ event: 'listening', id: 1 }),
      'https://www.youtube-nocookie.com',
    )
  }, 650)
  videoTimer = setTimeout(() => {
    clearInterval(listenTimer)
    const hint = $('.hint', viewer)
    if (hint)
      hint.textContent = 'Если фильм не запустился, откройте его на YouTube.'
  }, 9500)
}
function showImage(b) {
  const f = b.closest('figure')
  $('h2', viewer).textContent = $('h2', f).textContent
  const im = new Image()
  im.src = b.dataset.src
  im.alt = $('img', b).alt
  $('.stage').replaceChildren(im)
  $('.caption').textContent = $('p', f).textContent + ' · ИИ-иллюстрация'
  open(viewer)
}
const norm = (s) =>
  s
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ')
    .trim()
async function loadIndex() {
  if (lib) return lib
  loadPromise ??= fetch('/a/index.json?titles=2')
    .then((r) => r.json())
    .then((data) => {
      for (const r of [...data.entries, ...data.sections]) {
        r.title = norm([r.name,r.previous,r.original].join(' '))
        r.search = norm(r.text)
      }
      lib = data
      return lib
    })
    .catch((e) => {
      loadPromise = null
      throw e
    })
  return loadPromise
}
function uniqueWorks(rows){
 const seen=new Set()
 return rows.filter(r=>{
  const id=r.group||r.id||r.url
  if(seen.has(id))return false
  seen.add(id)
  return true
 })
}
function match(r, q) {
  return !q || r.title.includes(q) || r.search.includes(q)
}
function result(r) {
  return (
    '<a class="entry" href="' +
    r.url +
    '"><b>' +
    esc(r.name) +
    '</b>' +
    (favorite(r.id) ? I('heart') : '') +
    '<span>' +
    esc(r.genre) +
    (r.date
      ? ' · ' + r.date.split('-').reverse().join('.') + ' · ' + r.source
      : '') +
    '</span></a>'
  )
}
async function find() {
  const id = ++searchSeq,
    q = norm($('input', search).value)
  try {
    await loadIndex()
  } catch {
    $('.found', search).textContent =
      'Не удалось загрузить каталог. Повторите поиск.'
    return
  }
  if (searchSeq !== id) return
  const list = q
    ? uniqueWorks([...lib.sections, ...lib.entries]
        .filter((r) => match(r, q))
        .sort(
          (a, b) => Number(b.title.includes(q)) - Number(a.title.includes(q)),
        )
    ) : lib.sections
  $('.found', search).textContent = q
    ? list.length
      ? 'Найдено — ' + list.length
      : 'Ничего не найдено. Попробуйте другую фразу.'
    : 'Разделы и произведения'
  $('.results').innerHTML = list.map(result).join('')
  $('.results').scrollTop = 0
}
$('input', search).addEventListener('input', find)
function filters() {
  return Object.fromEntries(
    ['q', 'kind', 'genre', 'order', 'year']
      .map((n) => [n, $('#' + n).value])
      .concat([
        ['favorites', favorites],
        ['page', page],
      ]),
  )
}
function library(reset = true) {
  if (!$('#library') || !lib) return
  if (reset) page = 0
  const { q, kind, genre, year } = filters(),
    term = norm(q),
    savedSet = new Set(saved())
  const kinds=new Map(lib.entries.map(r=>[r.id,r.kind]))
  const category=r=>kinds.get(r.group)||r.kind
  const rows = uniqueWorks(lib.entries
    .filter(
      (r) =>
        match(r, term) &&
        (!kind || category(r) === kind) &&
        (!genre || r.genre === genre) &&
        (!year || r.date.startsWith(year)) &&
        (!favorites || savedSet.has(r.id)),
    )
    ).reverse()
  if ($('#order').value) rows.reverse()
  act('favorites')[0].setAttribute('aria-pressed',String(favorites))
  $('.sub .found').textContent='Произведений — '+rows.length+' из '+uniqueWorks(lib.entries).length
  const list=$('#library')
  list.items??=new Map(all('.folio',list).map(x=>[x.dataset.id,x]))
  list.shelves??=all('.shelf',list)
  list.replaceChildren()
  let number=0
  for(const shelf of list.shelves){
    const matches=rows.filter(r=>(category(r)==='Монологи')===(shelf.id==='monologues'))
    if(!matches.length)continue
    const heading=shelf.querySelector('h2')
    heading.querySelector('span').textContent=matches.length
    list.append(shelf)
    shelf.replaceChildren(heading,...matches.map(r=>{
    const i=number++
    const node=list.items.get(r.group||r.id).cloneNode(true)
    node.dataset.id=r.id
    node.href=r.url
    node.querySelector('b').textContent=r.name
    node.querySelector('em').textContent=r.text.trim().split('\n')[0].slice(0,170)||r.source
    const dt=node.querySelector('time')
    dt.dateTime=r.date
    dt.textContent=r.date.split('-').reverse().join('.')
    node.querySelector('small').textContent=String(i+1).padStart(3,'0')
    return node
  }))
  }
  if(!rows.length)list.textContent=favorites?'В избранном нет совпадений':'Нет совпадений'
  history.replaceState({ ...history.state, filter: filters() }, '')
}
async function initLibrary() {
  const el = $('#library')
  if (!el) return
  try {
    await loadIndex()
  } catch {
    $('.sub .found').textContent =
      'Поиск временно недоступен. Все публикации приведены ниже.'
    return
  }
  if (!el.isConnected) return
  const state = history.state?.filter || {}
  page = state.page || 0
  favorites = state.favorites || false
  for (let n of ['q', 'genre', 'kind', 'order', 'year']) {
    $('#' + n).value = state[n] || ''
    $('#' + n).addEventListener('input', () => library())
  }
  library(false)
  const offset=history.state?.offset
  if(offset!=null)requestAnimationFrame(()=>{if(el.isConnected)scrollTo(0,offset)})
}
function switcher(b, name, sel) {
  const i = +b.dataset.idx
  act(name).forEach((el, j) => el.setAttribute('aria-pressed', String(i === j)))
  all(sel).forEach((el, j) => (el.hidden = i !== j))
}
function mode(enable) {
  body.classList.toggle('reading', enable)
  const b = act('fullscreen')[0]
  if (!b) return
  b.setAttribute('aria-pressed', String(enable))
  b.setAttribute(
    'aria-label',
    enable ? 'Выйти из режима чтения' : 'Режим чтения',
  )
  if (enable) body.requestFullscreen?.().catch(() => {})
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
}
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && body.classList.contains('reading'))
    mode(false)
})
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Escape' &&
    !$('dialog[open]') &&
    body.classList.contains('reading')
  )
    mode(false)
})
function mount() {
  all('nav a').forEach((a) => {
    if (a.pathname === '/' ? path === '/' : path.startsWith(a.pathname))
      a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  const ids=history.state?.trail?.ids
  const current=lib?.entries.find(x=>x.id===$('#reader')?.dataset.id)
  const n=current?ids?.findIndex(id=>lib.entries.find(x=>x.id===id)?.group===current.group):-1
  if(n>=0&&lib){
    const nav=$('.turns')
    nav.replaceChildren()
    for(const step of [-1,1]){
      const r=lib.entries.find(x=>x.id===ids[n+step])
      if(!r)continue
      const a=document.createElement('a'),strong=document.createElement('strong')
      strong.textContent=r.name
      a.href=r.url
      a.className=step<0?'before':'after'
      a.append(step<0?'← Предыдущее':'Следующее →',document.createElement('br'),strong)
      nav.append(a)
    }
  }
  moving()
  bar()
  restore()
  initLibrary()
  sync()
  if ($('.cards') && act('left')[0]) {
    const rail = $('.cards'),
      arrows = () => {
        act('left')[0].disabled = rail.scrollLeft < 2
        act('right')[0].disabled =
          rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 3
      }
    rail.onscroll = arrows
    requestAnimationFrame(() => {
      if (rail.isConnected) arrows()
    })
    new ResizeObserver(() => {
      if (rail.isConnected) arrows()
    }).observe(rail)
  }
}
function hashScroll(url, instant) {
  const id = url.hash.slice(1)
  if (url.pathname === '/' && id === 'music') {
    go(new URL('/music/', location.href), true)
    return
  }
  const el = document.getElementById(id)
  if (el && url.hash === '#main') el.focus({ preventScroll: true })
  if (el)
    el.scrollIntoView({ behavior: instant || reduced() ? 'instant' : 'smooth' })
  else scrollTo(0, 0)
}
history.scrollRestoration = 'manual'
async function go(url, replace = false, back = false) {
  const n = ++visit
  dismiss()
  opening.leave()
  clearTimeout(saveTimer)
  position()
  if (body.classList.contains('reading')) mode(false)
  if (!back) history.replaceState({ ...history.state, offset: scrollY }, '')
  const trail=back?history.state?.trail:$('#library')&&lib?{offset:scrollY,filter:filters(),ids:all('.folio').map(x=>x.dataset.id)}:history.state?.trail
  const prior = path,
    change = url.pathname !== prior
  try {
    if (change) {
      const res = await fetch(url.pathname)
      if (!res.ok) throw Error()
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html')
      if (n !== visit) return
      if (!$('main', doc)) throw Error()
      rendered = false
      $('main').replaceWith($('main', doc))
      document.title = doc.title
      for (const s of [
        'link[rel=canonical]',
        'meta[name=description]',
        'script[type="application/ld+json"]',
        ...all('meta[property]').map(
          (m) => 'meta[property="' + m.getAttribute('property') + '"]',
        ),
      ])
        $(s).replaceWith($(s, doc))
      body.classList.toggle('front', url.pathname === '/')
      body.classList.toggle('inner', url.pathname !== '/')
      path = url.pathname
    }
    if (!back)
      history[replace ? 'replaceState' : 'pushState'](
        change ? (trail&&url.pathname.startsWith('/literature/')?(url.pathname==='/literature/'?{offset:trail.offset,filter:trail.filter}:{trail}):{}) : { filter: history.state?.filter },
        '',
        url,
      )
    if (change) {
      scrollTo(0, 0)
      $('main').focus({ preventScroll: true })
      mount()
      rendered = true
    }
    if (back && history.state?.offset != null) {
      let y = history.state.offset
      requestAnimationFrame(() => scrollTo(0, y))
    } else if (url.hash || !change) hashScroll(url, change)
  } catch {
    location.assign(url.href)
  }
}
addEventListener('popstate', () => go(new URL(location.href), false, true))
const fmt = (s) =>
  Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
let tracks = [],
  order = [],
  index = 0,
  loaded = -1
const loadTracks = () =>
  fetch('/a/tracks.json')
    .then((r) => r.json())
    .then((d) => {
      tracks = d
      order = tracks.map((_, i) => i)
      sync()
    })
let audioReady = $('.hero') ? null : loadTracks().catch(() => null)
player.volume = 0.8
function wave() {
  const canvas = $('#waveform canvas')
  if (!listen.open || !tracks.length) return
  const values = tracks[index].wave,
    w = (canvas.width = canvas.clientWidth * 2),
    h = (canvas.height = canvas.clientHeight * 2),
    c = canvas.getContext('2d')
  for (let j = 0; j < values.length; j++) {
    let v = Math.max(4, (values[j] * h) / 100)
    c.fillStyle =
      j / values.length <
      player.currentTime / (player.duration || tracks[index].seconds)
        ? '#71d8ff'
        : '#637eab'
    c.fillRect(
      (j * w) / values.length,
      (h - v) / 2,
      Math.max(1, w / values.length - 2),
      v,
    )
  }
}
function tick() {
  if (!tracks.length) return
  let sec = pendingSeek?.time ?? player.currentTime,
    dur = player.duration || tracks[index].seconds
  $('#seek').max = dur
  $('#seek').value = sec
  $('#seek').setAttribute('aria-valuetext', fmt(sec) + ' из ' + fmt(dur))
  $('.times output').textContent = fmt(sec)
  $('.times span').textContent = fmt(Math.round(dur))
  $('#mini span').textContent = fmt(sec)
  wave()
}
function sync() {
  if (!tracks.length) return
  const tr = tracks[index]
  $('.trackname').textContent = tr.name
  $('.trackname').href = '/music/' + tr.id + '/'
  $('.minititle').textContent = tr.name
  $('#tracktype').textContent = tr.label
  $('.performer').textContent = 'Слова — Виктор Шипулин'
  const words = $('#words-player')
  if (words.dataset.track !== tr.id) {
    words.textContent = tr.lyrics
    words.dataset.track = tr.id
    if (!words.hidden) listen.scrollTop = 0
  }
  $('.now .art').className = 'art color' + index
  $('.now .art').innerHTML = I('wave')
  for (const b of act('toggle')) {
    b.innerHTML = I(player.paused ? 'play' : 'pause')
    b.setAttribute('aria-label', player.paused ? 'Воспроизвести' : 'Пауза')
  }
  act('track').forEach((b) => {
    let on = +b.dataset.idx === index && !player.paused
    b.querySelector('svg:last-of-type')?.replaceWith(
      new DOMParser().parseFromString(I(on ? 'pause' : 'play'), 'text/html')
        .body.firstElementChild,
    )
    if (!b.classList.contains('art'))
      b.lastChild.textContent = on ? 'Пауза' : 'Слушать'
    b.setAttribute(
      'aria-label',
      (on ? 'Пауза · ' : 'Слушать · ') + tracks[+b.dataset.idx].name,
    )
  })
  $('#queue').innerHTML = order
    .map(
      (i) =>
        '<div class="qrow ' +
        (index === i ? 'active' : '') +
        '"><button data-act="select" data-idx="' +
        i +
        '">' +
        esc(tracks[i].name) +
        '</button><span>' +
        fmt(tracks[i].seconds) +
        '</span></div>',
    )
    .join('')
  act('repeat')[0].setAttribute('aria-pressed', String(player.loop))
  tick()
}
// Some CDNs serve the full MP3 even when the browser requests a byte range.
// Keep streaming on the normal path. Only materialize a Blob on non-seekable input.
let localTrack = null,
  pendingSeek = null
function cancelSeek() {
  pendingSeek?.controller.abort()
  pendingSeek = null
}
function releaseTrack() {
  cancelSeek()
  if (localTrack) URL.revokeObjectURL(localTrack)
  localTrack = null
}
async function seekTrack(time) {
  if (pendingSeek) {
    pendingSeek.time = time
    return
  }
  if (
    localTrack ||
    (player.seekable.length &&
      player.seekable.end(player.seekable.length - 1) >= time)
  ) {
    player.currentTime = time
    tick()
    return
  }
  const task = { time, controller: new AbortController() }
  pendingSeek = task
  $('#seek').setAttribute('aria-busy', 'true')
  try {
    const response = await fetch(tracks[index].src, {
      signal: task.controller.signal,
      cache: 'no-store',
    })
    if (!response.ok) throw Error()
    const blob = await response.blob()
    if (pendingSeek !== task) return
    const resume = !player.paused && !opening.active
    localTrack = URL.createObjectURL(blob)
    player.src = localTrack
    player.load()
    player.currentTime = task.time
    if (resume)
      player.play().catch((e) => {
        if (e.name !== 'AbortError') sync()
      })
  } catch (e) {
    if (e.name !== 'AbortError')
      toast('Не удалось перемотать запись. Попробуйте ещё раз.')
  } finally {
    if (pendingSeek === task) pendingSeek = null
    if (!pendingSeek) $('#seek').removeAttribute('aria-busy')
    tick()
  }
}
function prepare(i) {
  if (loaded === i) return
  releaseTrack()
  index = i
  loaded = i
  $('.err').textContent = ''
  player.src = tracks[i].src
  sync()
}
function problem() {
  const tr = tracks[index]
  if (!tr) return
  $('.err').innerHTML =
    'Не удалось загрузить аудио. <a class="textlink" href="/music/' +
    tr.id +
    '/">Открыть страницу записи</a>'
  mini.hidden = true
  open(listen)
  loaded = -1
}
function play(i) {
  opening.leave()
  prepare(i)
  mini.hidden = false
  player.play().catch((e) => {
    if (e.name !== 'AbortError') problem()
  })
}
function turn(dir) {
  play(order[(order.indexOf(index) + order.length + dir) % order.length])
}
player.onplay = player.onpause = sync
player.ontimeupdate = player.onloadedmetadata = tick
player.onended = () => {
  if (order.indexOf(index) === order.length - 1) {
    sync()
    return
  }
  turn(1)
}
$('#seek').oninput = (e) => {
  let time = Number(e.target.value)
  prepare(index)
  seekTrack(time)
}
$('#volume').oninput = (e) => (player.volume = Number(e.target.value))
addEventListener('resize', wave)
document.addEventListener('click', async (e) => {
  const a = e.target.closest('a')
  if (
    a &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey &&
    !e.altKey &&
    a.origin === location.origin &&
    !a.target
  ) {
    e.preventDefault()
    go(new URL(a.href))
    return
  }
  const b = e.target.closest('[data-act]')
  if (!b) return
  if(['shareurl','copyurl'].includes(b.dataset.act)){
    const status=$('.sharing span'),url=location.origin+location.pathname
    const copy=async()=>{
      try{await navigator.clipboard.writeText(url); status.textContent='Ссылка скопирована'}
      catch{const input=document.createElement('input');input.readOnly=true; input.value=url;status.replaceChildren(input);input.select()}
    }
    if(b.dataset.act==='shareurl'&&navigator.share)navigator.share({title:document.title,url}).catch(e=>{if(e.name!=='AbortError')copy()})
    else if(b.dataset.act==='shareurl'){
      const mail=document.createElement('a')
      mail.href='mailto:?subject='+encodeURIComponent(document.title)+'&body='+encodeURIComponent(url)
      mail.textContent='Отправить по почте ↗'
      status.replaceChildren(mail)
    }else copy()
    return
  }
  const action = b.dataset.act,
    i = +b.dataset.idx
  if (
    [
      'audio',
      'track',
      'add',
      'select',
      'toggle',
      'next',
      'prev',
      'repeat',
      'queue',
      'stop',
    ].includes(action)
  ) {
    if (!tracks.length) await (audioReady ??= loadTracks().catch(() => null))
    if (!tracks.length)
      try {
        await loadTracks()
      } catch {
        toast('Не удалось загрузить каталог записей.')
        return
      }
  }
  switch (action) {
    case 'lyrics': {
      const words = document.getElementById(b.getAttribute('aria-controls'))
      words.hidden = !words.hidden
      b.setAttribute('aria-expanded', String(!words.hidden))
      if (!words.hidden) {
        const container = b.closest('dialog')
        if (
          b.getBoundingClientRect().bottom + 140 >
          (container?.getBoundingClientRect().bottom || innerHeight - 80)
        )
          b.scrollIntoView({
            block: 'start',
            behavior: reduced() ? 'instant' : 'smooth',
          })
      }
      break
    }
    case 'enter-sound':
    case 'enter-muted':
    case 'replay':
      opening.start(action)
      break
    case 'skip':
      opening.finish()
      break
    case 'motion':
      storage.set('pause', !reduced())
      moving()
      break
    case 'menu':
      open($('#menu'))
      break
    case 'search':
      open(search)
      $('input', search).focus()
      find()
      break
    case 'close':
      b.closest('dialog').close()
      break
    case 'watch':
      video()
      break
    case 'image':
      showImage(b)
      break
    case 'world':
      switcher(b, 'world', '.pane')
      break
    case 'year':
      switcher(b, 'year', '.milestone')
      break
    case 'left':
    case 'right':
      $('.cards').scrollBy({
        left:
          (action === 'left' ? -1 : 1) *
          ($('.card').offsetWidth +
            parseFloat(getComputedStyle($('.cards')).columnGap)),
        behavior: reduced() ? 'instant' : 'smooth',
      })
      break
    case 'favorites':
      favorites = !favorites
      library()
      break
    case 'clear':
      all('.filters input,.filters select').forEach((x) => (x.value = ''))
      favorites = false
      library()
      break
    case 'older':
    case 'newer':
      page += action === 'older' ? -1 : 1
      library(false)
      $('.filters').scrollIntoView()
      break
    case 'favorite': {
      const k = $('#reader').dataset.id,
        a = saved(),
        on = favorite(k)
      storage.set('saved', on ? a.filter((x) => x !== k) : [...a, k])
      setHeart()
      toast(on ? 'Удалено из избранного' : 'Добавлено в избранное')
      break
    }
    case 'plus':
    case 'minus': {
      const size = Math.min(
        36,
        Math.max(
          16,
          parseFloat(getComputedStyle($('.copy')).fontSize) +
            (action === 'plus' ? 2 : -2),
        ),
      )
      storage.set('size', size)
      $('#reader').style.setProperty('--fs', size + 'px')
      break
    }
    case 'fullscreen':
      mode(!body.classList.contains('reading'))
      break
    case 'audio':
      open(listen)
      sync()
      break
    case 'add':
      order = order.filter((x) => x !== i).concat(i)
      sync()
      toast('Запись перемещена в конец очереди')
      break
    case 'select':
    case 'track':
      if (index === i && !player.paused) player.pause()
      else play(i)
      if (action === 'select')
        $('[data-act=select][data-idx="' + i + '"]')?.focus()
      break
    case 'toggle':
      if (player.paused) play(index)
      else player.pause()
      break
    case 'prev':
    case 'next':
      turn(action === 'next' ? 1 : -1)
      break
    case 'repeat':
      player.loop = !player.loop
      sync()
      break
    case 'queue':
      $('#queue').hidden = !$('#queue').hidden
      b.setAttribute('aria-expanded', String(!$('#queue').hidden))
      break
    case 'stop':
      cancelSeek()
      player.pause()
      player.currentTime = 0
      mini.hidden = true
      break
  }
})
mount()
opening.init()
if (location.hash === '#music' && path === '/')
  go(new URL('/music/', location.href), true)
