import './style.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import * as THREE from 'three'

gsap.registerPlugin(ScrollTrigger)

/* ═══════════════════════════════════════════
   FRAME SEQUENCE CONFIG
═══════════════════════════════════════════ */
const HERO_FRAMES = 150
const S1_FRAMES   = 150

function framePath(folder: string, i: number): string {
  const n = String(i).padStart(3, '0')
  return `/${folder}/ezgif-frame-${n}.jpg`
}

/* ═══════════════════════════════════════════
   IMAGE PRELOADER
═══════════════════════════════════════════ */
async function loadFrames(folder: string, count: number, onProgress?: (p: number) => void): Promise<HTMLImageElement[]> {
  const imgs: HTMLImageElement[] = new Array(count)
  let loaded = 0
  const promises = Array.from({ length: count }, (_, i) => {
    return new Promise<void>((resolve) => {
      const img = new Image()
      img.onload = img.onerror = () => {
        imgs[i] = img
        loaded++
        onProgress?.(loaded / count)
        resolve()
      }
      img.src = framePath(folder, i + 1)
    })
  })
  await Promise.all(promises)
  return imgs
}

/* ═══════════════════════════════════════════
   WEBGL INTERACTIVE LINE CANVAS
═══════════════════════════════════════════ */
function initWebGLBackground() {
  const canvas = document.getElementById('webgl-bg') as HTMLCanvasElement
  const ctx = canvas.getContext('2d')!
  if (!ctx) return

  let W = window.innerWidth
  let H = window.innerHeight
  canvas.width  = W
  canvas.height = H

  const mouse = { x: W / 2, y: H / 2, vx: 0, vy: 0, px: W / 2, py: H / 2 }

  // Generate grid lines
  const COLS = 18
  const ROWS = 14
  const pts: { ox: number; oy: number; x: number; y: number }[] = []
  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      pts.push({ ox: (c / COLS) * W, oy: (r / ROWS) * H, x: (c / COLS) * W, y: (r / ROWS) * H })
    }
  }

  window.addEventListener('mousemove', (e) => {
    mouse.vx = e.clientX - mouse.px
    mouse.vy = e.clientY - mouse.py
    mouse.px = mouse.x
    mouse.py = mouse.y
    mouse.x = e.clientX
    mouse.y = e.clientY
  })

  window.addEventListener('resize', () => {
    W = window.innerWidth; H = window.innerHeight
    canvas.width = W; canvas.height = H
    pts.forEach((p, i) => {
      const c = i % (COLS + 1), r = Math.floor(i / (COLS + 1))
      p.ox = (c / COLS) * W; p.oy = (r / ROWS) * H
      p.x = p.ox; p.y = p.oy
    })
  })

  const speed = 0.06
  const INFLUENCE = 180
  const STRENGTH = 40

  function tick() {
    ctx.clearRect(0, 0, W, H)

    // Update points toward mouse influence
    pts.forEach(p => {
      const dx = mouse.x - p.ox
      const dy = mouse.y - p.oy
      const dist = Math.sqrt(dx * dx + dy * dy)
      const factor = Math.max(0, (INFLUENCE - dist) / INFLUENCE)
      const vel = Math.sqrt(mouse.vx * mouse.vx + mouse.vy * mouse.vy)
      const push = factor * STRENGTH * (1 + vel * 0.02)
      const tx = p.ox + (mouse.vx * 0.3 + dx / dist * 0 || 0) * push * 0.15
              - (dx / (dist + 1)) * push * 0.3
      const ty = p.oy - (dy / (dist + 1)) * push * 0.3
      p.x += (tx - p.x) * speed
      p.y += (ty - p.y) * speed
      // Return to origin
      p.x += (p.ox - p.x) * 0.04
      p.y += (p.oy - p.y) * 0.04
    })

    // Draw horizontal lines
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath()
      for (let c = 0; c <= COLS; c++) {
        const p = pts[r * (COLS + 1) + c]
        c === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.04)'
      ctx.lineWidth = 1
      ctx.stroke()
    }

    // Draw vertical lines
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath()
      for (let r = 0; r <= ROWS; r++) {
        const p = pts[r * (COLS + 1) + c]
        r === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.04)'
      ctx.lineWidth = 1
      ctx.stroke()
    }

    // Neon glow near cursor
    const grad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 200)
    grad.addColorStop(0, 'rgba(123,47,255,0.12)')
    grad.addColorStop(0.5, 'rgba(212,255,0,0.04)')
    grad.addColorStop(1, 'transparent')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)

    requestAnimationFrame(tick)
  }
  tick()
  setTimeout(() => canvas.classList.add('visible'), 2000)
}

/* ═══════════════════════════════════════════
   CANVAS FRAME PLAYER
═══════════════════════════════════════════ */
function createFramePlayer(canvasId: string, frames: HTMLImageElement[]) {
  const canvas = document.getElementById(canvasId) as HTMLCanvasElement
  const ctx = canvas.getContext('2d')!
  let currentFrame = 0
  let animFrame: number

  function resize() {
    canvas.width  = canvas.offsetWidth
    canvas.height = canvas.offsetHeight
    draw(currentFrame)
  }

  function draw(index: number) {
    const img = frames[Math.max(0, Math.min(index, frames.length - 1))]
    if (!img?.complete) return
    const { width: cw, height: ch } = canvas
    const { naturalWidth: iw, naturalHeight: ih } = img

    const scale = Math.max(cw / iw, ch / ih)
    const dw = iw * scale, dh = ih * scale
    const dx = (cw - dw) / 2, dy = (ch - dh) / 2

    ctx.clearRect(0, 0, cw, ch)
    ctx.drawImage(img, dx, dy, dw, dh)
  }

  function setFrame(index: number) {
    const idx = Math.round(index)
    if (idx === currentFrame) return
    currentFrame = idx
    cancelAnimationFrame(animFrame)
    animFrame = requestAnimationFrame(() => draw(idx))
  }

  new ResizeObserver(resize).observe(canvas)
  resize()

  return { setFrame, draw: (i: number) => draw(i) }
}

/* ═══════════════════════════════════════════
   TOUCH DETECTION
═══════════════════════════════════════════ */
const IS_TOUCH = window.matchMedia('(hover: none), (pointer: coarse)').matches

/* ═══════════════════════════════════════════
   CUSTOM CURSOR
═══════════════════════════════════════════ */
function initCursor() {
  // Touch devices use the native cursor — skip the custom one + magnetics
  if (IS_TOUCH) return

  const dot  = document.getElementById('cursor-dot')!
  const ring = document.getElementById('cursor-ring')!

  let mx = -200, my = -200
  let rx = -200, ry = -200

  window.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY })

  // Dot follows instantly, ring lerps
  function loop() {
    rx += (mx - rx) * 0.12
    ry += (my - ry) * 0.12

    dot.style.left  = mx + 'px'
    dot.style.top   = my + 'px'
    ring.style.left = rx + 'px'
    ring.style.top  = ry + 'px'

    requestAnimationFrame(loop)
  }
  loop()

  // Hover states
  document.querySelectorAll('.mag-btn, a, button').forEach(el => {
    el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'))
    el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'))
  })

  // Magnetic effect
  document.querySelectorAll('.mag-btn').forEach(el => {
    const htmlEl = el as HTMLElement
    el.addEventListener('mousemove', (e) => {
      const ev = e as MouseEvent
      const rect = htmlEl.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top  + rect.height / 2
      const dx = (ev.clientX - cx) * 0.35
      const dy = (ev.clientY - cy) * 0.35
      gsap.to(htmlEl, { x: dx, y: dy, duration: 0.3, ease: 'power2.out' })
    })
    el.addEventListener('mouseleave', () => {
      gsap.to(htmlEl, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.4)' })
    })
  })
}

/* ═══════════════════════════════════════════
   NAV SCROLL STATE
═══════════════════════════════════════════ */
function initNav() {
  const nav = document.getElementById('main-nav')!
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 60)
  }, { passive: true })

  // Mobile hamburger menu
  const toggle = document.getElementById('nav-toggle')
  const closeMenu = () => {
    document.body.classList.remove('menu-open')
    toggle?.setAttribute('aria-expanded', 'false')
  }
  toggle?.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open')
    toggle.setAttribute('aria-expanded', String(open))
  })
  document.querySelectorAll('.mm-link, .mm-cta').forEach(el =>
    el.addEventListener('click', closeMenu)
  )
}

/* ═══════════════════════════════════════════
   PRELOADER
═══════════════════════════════════════════ */
function runPreloader(onComplete: () => void) {
  const tl = gsap.timeline()
  const numEl = document.getElementById('pre-num')!
  const barEl = document.getElementById('pre-bar')!

  // Animate grid lines in
  tl.to('.pre-gline', {
    scaleY: 1,
    duration: 0.8,
    stagger: 0.08,
    ease: 'power2.out',
  })
  .to('.pre-logo', {
    opacity: 1,
    clipPath: 'inset(0 0% 0 0)',
    duration: 0.6,
    ease: 'power3.out',
  }, '-=0.3')
  .to('.pre-word', {
    clipPath: 'inset(0 0% 0 0)',
    duration: 0.5,
    stagger: 0.1,
    ease: 'power3.out',
  }, '-=0.2')

  // Counter animation synced to frame loading (driven externally)
  let counterObj = { val: 0 }
  tl.to(counterObj, {
    val: 100,
    duration: 1.6,
    ease: 'power1.inOut',
    onUpdate() {
      const v = Math.round(counterObj.val)
      numEl.textContent = String(v)
      barEl.style.width = v + '%'
    },
  }, '-=0.2')

  // Exit animation
  tl.to('#preloader', {
    clipPath: 'inset(0 0 100% 0)',
    duration: 0.8,
    ease: 'power4.inOut',
    onComplete,
  }, '+=0.2')
  .set('#preloader', { display: 'none' })

  return tl
}

/* ═══════════════════════════════════════════
   HERO ENTRANCE (after preloader)
═══════════════════════════════════════════ */
function heroEntrance() {
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })

  tl.to('#main-nav', { opacity: 1, y: 0, duration: 0.6 })
    .to('.hb-eyebrow', { opacity: 1, duration: 0.5 }, '-=0.3')
    .to('.hb-line > span', { yPercent: 0, duration: 0.95, stagger: 0.12 }, '-=0.3')
    .to('.hb-tagline', { opacity: 1, y: 0, duration: 0.6 }, '-=0.4')
    .to('.hero-scroll-hint', { opacity: 1, duration: 0.5 }, '-=0.3')

  return tl
}

/* ═══════════════════════════════════════════
   SCROLL SEQUENCE — PIN + FRAME SCRUB
═══════════════════════════════════════════ */
function initHeroScrollSequence(player: ReturnType<typeof createFramePlayer>) {
  const obj = { frame: 0 }

  const black = document.getElementById('hero-black')!

  ScrollTrigger.create({
    trigger: '#hero-section',
    start: 'top top',
    end: '+=300%',
    pin: true,
    scrub: 1,
    onUpdate(self) {
      const frameIdx = Math.round(self.progress * (HERO_FRAMES - 1))
      player.setFrame(frameIdx)
      obj.frame = frameIdx
      // Black screen fades away over the first portion of the scroll,
      // revealing the image sequence underneath.
      const reveal = Math.min(1, self.progress / 0.12)
      black.style.opacity = String(1 - reveal)
    },
  })
}

function initSection1ScrollSequence(player: ReturnType<typeof createFramePlayer>) {
  const section = document.getElementById('section-one')!

  // 1) FLUID CREEP — section-one rises up over the pinned hero with an
  //    arched, water-like top edge that flattens as it locks into place.
  gsap.set(section, {
    borderTopLeftRadius: '100% 90px',
    borderTopRightRadius: '100% 90px',
    scale: 0.94,
    yPercent: 6,
  })

  gsap.timeline({
    scrollTrigger: {
      trigger: '#section-one',
      start: 'top bottom',   // begins as it enters from below
      end: 'top top',        // settles right where it pins
      scrub: 1.2,
    },
  }).to(section, {
    borderTopLeftRadius: '0% 0px',
    borderTopRightRadius: '0% 0px',
    scale: 1,
    yPercent: 0,
    ease: 'power2.out',
  })

  // 2) PIN + FRAME SCRUB — once locked, scroll drives the reveal sequence.
  ScrollTrigger.create({
    trigger: '#section-one',
    start: 'top top',
    end: '+=300%',
    pin: true,
    scrub: 1,
    onUpdate(self) {
      player.setFrame(Math.round(self.progress * (S1_FRAMES - 1)))
    },
  })
}

/* ═══════════════════════════════════════════
   GAMES SECTION — WEBGL DISTORTION CARDS
═══════════════════════════════════════════ */
const CARD_VERT = `
  varying vec2 vUv;
  uniform float uHover;
  uniform float uTime;
  uniform vec2  uMouse;
  void main() {
    vUv = uv;
    vec3 pos = position;
    float d = distance(uv, uMouse);
    // Subtle water-like bulge that ripples out from the cursor on hover
    pos.z += sin(d * 9.0 - uTime * 3.0) * 0.10 * uHover;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`

const CARD_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTexture;
  uniform float uHover;
  uniform float uTime;
  uniform vec2  uMouse;
  uniform vec2  uCover;
  uniform vec3  uAccent;
  void main() {
    // "cover" fit
    vec2 uv = (vUv - 0.5) / uCover + 0.5;

    // Ripple/wave distortion radiating from the cursor
    float dist = distance(vUv, uMouse);
    float wave = sin(dist * 16.0 - uTime * 4.0) * 0.018 * uHover;
    vec2 duv = uv + wave;

    // RGB shift — chromatic aberration that grows with hover
    float shift = (0.010 + dist * 0.012) * uHover;
    float r = texture2D(uTexture, duv + vec2(shift, 0.0)).r;
    float g = texture2D(uTexture, duv).g;
    float b = texture2D(uTexture, duv - vec2(shift, 0.0)).b;
    vec3 col = vec3(r, g, b);

    // Idle state is slightly dimmed + desaturated; hover brings it to life
    float gray = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 idle = mix(vec3(gray), col, 0.55) * 0.78;
    col = mix(idle, col, uHover);

    // Faint accent glow tint near the cursor on hover
    col += uAccent * (1.0 - smoothstep(0.0, 0.45, dist)) * 0.12 * uHover;

    gl_FragColor = vec4(col, 1.0);
  }
`

function initGameCards() {
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.game-card'))
  type CardCtx = { update: (t: number) => void }
  const ctxs: CardCtx[] = []

  cards.forEach(card => {
    const canvas = card.querySelector<HTMLCanvasElement>('.card-canvas')!
    const video  = card.querySelector<HTMLVideoElement>('.card-video')!
    const src    = card.dataset.video!
    const accent = card.dataset.accent || '#d4ff00'

    video.src = src
    video.play().catch(() => {})

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2)
    camera.position.z = 1

    const texture = new THREE.VideoTexture(video)
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter

    const ac = new THREE.Color(accent)
    const uniforms = {
      uTexture: { value: texture },
      uHover:   { value: 0 },
      uTime:    { value: 0 },
      uMouse:   { value: new THREE.Vector2(0.5, 0.5) },
      uCover:   { value: new THREE.Vector2(1, 1) },
      uAccent:  { value: new THREE.Vector3(ac.r, ac.g, ac.b) },
    }

    const geo = new THREE.PlaneGeometry(2, 2, 48, 48)
    const mat = new THREE.ShaderMaterial({
      uniforms, vertexShader: CARD_VERT, fragmentShader: CARD_FRAG,
    })
    scene.add(new THREE.Mesh(geo, mat))

    function resize() {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      const vidAspect = (video.videoWidth || 16) / (video.videoHeight || 9)
      const boxAspect = w / h
      if (boxAspect > vidAspect) uniforms.uCover.value.set(1, vidAspect / boxAspect)
      else                       uniforms.uCover.value.set(boxAspect / vidAspect, 1)
    }
    new ResizeObserver(resize).observe(canvas)
    video.addEventListener('loadedmetadata', resize)
    resize()

    // Hover interaction → animate distortion uniform
    const media = card.querySelector<HTMLElement>('.card-media')!
    media.addEventListener('mouseenter', () => {
      gsap.to(uniforms.uHover, { value: 1, duration: 0.6, ease: 'power2.out' })
    })
    media.addEventListener('mouseleave', () => {
      gsap.to(uniforms.uHover, { value: 0, duration: 0.7, ease: 'power2.out' })
    })
    media.addEventListener('mousemove', (e) => {
      const r = media.getBoundingClientRect()
      gsap.to(uniforms.uMouse.value, {
        x: (e.clientX - r.left) / r.width,
        y: 1 - (e.clientY - r.top) / r.height,
        duration: 0.4, ease: 'power2.out',
      })
    })

    ctxs.push({
      update(t: number) {
        uniforms.uTime.value = t
        renderer.render(scene, camera)
      },
    })
  })

  // Single shared render loop for all cards
  function loop(time: number) {
    const t = time * 0.001
    for (const c of ctxs) c.update(t)
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}

/* ═══════════════════════════════════════════
   GAMES SECTION — APPLE-STYLE REVEAL
═══════════════════════════════════════════ */
function initGamesReveal() {
  // Header reveal
  gsap.set('.games-eyebrow', { opacity: 0, y: 20 })
  gsap.set('.gt-line > span', { yPercent: 110 })
  gsap.set('.games-sub', { opacity: 0, y: 20 })

  gsap.timeline({
    scrollTrigger: { trigger: '.games-head', start: 'top 78%' },
    defaults: { ease: 'power3.out' },
  })
    .to('.games-eyebrow', { opacity: 1, y: 0, duration: 0.6 })
    .to('.gt-line > span', { yPercent: 0, duration: 0.9, stagger: 0.12 }, '-=0.3')
    .to('.games-sub', { opacity: 1, y: 0, duration: 0.6 }, '-=0.5')

  // Cards — Apple product-reveal: scale up from below with a clip wipe
  gsap.utils.toArray<HTMLElement>('.game-card').forEach((card, i) => {
    gsap.set(card, {
      opacity: 0,
      y: 90,
      scale: 0.9,
      clipPath: 'inset(8% 8% 8% 8% round 4px)',
    })
    gsap.to(card, {
      opacity: 1,
      y: 0,
      scale: 1,
      clipPath: 'inset(0% 0% 0% 0% round 4px)',
      duration: 1.1,
      ease: 'power3.out',
      delay: (i % 2) * 0.12,
      scrollTrigger: { trigger: card, start: 'top 88%' },
    })
  })
}

/* ═══════════════════════════════════════════
   FINAL CTA SECTION
═══════════════════════════════════════════ */
function initCtaSection() {
  const video = document.getElementById('cta-video') as HTMLVideoElement | null
  if (video) {
    video.src = '/videos/background.mp4'
    // Play only while in view to save resources
    ScrollTrigger.create({
      trigger: '#cta-section',
      start: 'top bottom',
      end: 'bottom top',
      onToggle(self) {
        if (self.isActive) video.play().catch(() => {})
        else video.pause()
      },
    })
  }

  // Title + content reveal
  gsap.set('.cta-eyebrow', { opacity: 0, y: 20 })
  gsap.set('.ct-line > span', { yPercent: 110 })
  gsap.set('.cta-sub', { opacity: 0, y: 20 })
  gsap.set('.cta-actions', { opacity: 0, y: 20 })

  gsap.timeline({
    scrollTrigger: { trigger: '#cta-section', start: 'top 65%' },
    defaults: { ease: 'power3.out' },
  })
    .to('.cta-eyebrow', { opacity: 1, y: 0, duration: 0.6 })
    .to('.ct-line > span', { yPercent: 0, duration: 0.95, stagger: 0.12 }, '-=0.3')
    .to('.cta-sub', { opacity: 1, y: 0, duration: 0.6 }, '-=0.4')
    .to('.cta-actions', { opacity: 1, y: 0, duration: 0.6 }, '-=0.4')
}

/* ═══════════════════════════════════════════
   MAIN BOOT
═══════════════════════════════════════════ */
async function main() {
  // Set initial CSS state for preloader
  gsap.set('.pre-gline', { scaleY: 0 })
  gsap.set('.pre-logo', { opacity: 0, clipPath: 'inset(0 100% 0 0)' })
  gsap.set('.pre-word', { clipPath: 'inset(0 100% 0 0)' })
  gsap.set('#preloader', { clipPath: 'inset(0 0 0% 0)' })
  gsap.set('#main-nav', { opacity: 0, y: -20 })
  gsap.set('.hero-scroll-hint', { opacity: 0 })
  gsap.set('#hero-black', { opacity: 1 })
  gsap.set('.hb-eyebrow', { opacity: 0 })
  gsap.set('.hb-line > span', { yPercent: 110 })
  gsap.set('.hb-tagline', { opacity: 0, y: 20 })

  // Start loading frames in parallel with preloader
  let heroFrames: HTMLImageElement[] = []
  let s1Frames: HTMLImageElement[] = []

  const loadPromise = Promise.all([
    loadFrames('hero-frames', HERO_FRAMES),
    loadFrames('section1-frames', S1_FRAMES),
  ]).then(([h, s]) => { heroFrames = h; s1Frames = s })

  // Init cursor & nav early
  initCursor()
  initNav()

  // Run preloader — waits for both counter animation AND frame loading
  await new Promise<void>(resolve => {
    let preloaderDone = false
    let framesDone = false

    const tryComplete = () => {
      if (preloaderDone && framesDone) resolve()
    }

    runPreloader(() => { preloaderDone = true; tryComplete() })
    loadPromise.then(() => { framesDone = true; tryComplete() })
  })

  // Init Lenis smooth scroll
  const lenis = new Lenis({ lerp: 0.08, smoothWheel: true })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((time) => lenis.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)

  // Init WebGL background
  initWebGLBackground()

  // Create frame players
  const heroPlayer = createFramePlayer('hero-canvas', heroFrames)
  const s1Player   = createFramePlayer('s1-canvas', s1Frames)

  // Draw first frames immediately
  heroPlayer.draw(0)
  s1Player.draw(0)

  // Hero entrance animation
  heroEntrance()

  // Setup scroll sequences
  initHeroScrollSequence(heroPlayer)
  initSection1ScrollSequence(s1Player)

  // Games section
  initGameCards()
  initGamesReveal()

  // Final CTA + footer
  initCtaSection()

  // Smooth "back to top"
  document.querySelector('.footer-back')?.addEventListener('click', (e) => {
    e.preventDefault()
    lenis.scrollTo(0, { duration: 1.6 })
  })
}

main()
