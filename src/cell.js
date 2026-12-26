// Procedural microscope plate. Each mark is a little type sample.
// The reserve changes the envelope, organelle count and motion of the cell.
const { sin, cos, PI, sqrt, atan2, abs, min, max, floor } = Math,
  T = PI * 2
const pigments = [
  '#fff9e5',
  '#f9ecc5',
  '#f8dc99',
  '#f5ce6f',
  '#eeb438',
  '#d59819',
  '#bf8112',
  '#986211',
  '#694413',
  '#543417',
  '#3e2a15',
  '#291e10',
  '#1c170e',
]
const glyphs = '·.:+*xo%#@✳'
let atlas
function ink() {
  if (atlas) return atlas
  atlas = document.createElement('canvas')
  atlas.width = 240
  atlas.height = 336
  const pen = atlas.getContext('2d')
  pen.font = 'bold 15px monospace'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pigments.forEach((col, y) => {
    pen.fillStyle = col
    ;[...glyphs].forEach((g, x) => pen.fillText(g, x * 20 + 10, y * 24 + 13))
  })
  return atlas
}
function random(i) {
  let x = sin(i * 328.23 + 5.2) * 45091
  return x - floor(x)
}
function ring(a, t) {
  return (
    1 +
    0.083 * sin(3 * a + 1.6 + 0.48 * sin(t)) +
    0.067 * sin(5 * a + 1.4 + t * 0.53) +
    0.045 * cos(7 * a - 1.9 - t * 0.66) +
    0.027 * sin(11 * a - 1 + t * 0.79) +
    0.019 * cos(14 * a + 0.6 * sin(t))
  )
}
const clouds = [
  [0, 0, 1],
  [102, -26, 0.39],
  [-90, -53, 0.33],
  [-60, 94, 0.49],
  [54, 105, 0.26],
  [55, -98, 0.18],
  [-150, 5, 0.18],
  [146, 21, 0.15],
  [96, 59, 0.21],
  [-10, -101, 0.23],
  [-78, 30, 0.17],
  [32, -66, 0.15],
]
const field = []
for (let y = -214; y < 215; y += 5)
  for (let x = -259; x <= 259; x += 4) {
    const a = atan2(y / 160, x / 202),
      d = sqrt((x * x) / (202 * 202) + (y * y) / (160 * 160)),
      id = field.length + 2
    const n = random(id),
      m = random(-id),
      q = random(id + 40000)
    let b = 0,
      g = 0
    for (let j = 0; j < clouds.length; j++) {
      let [cx, cy, z] = clouds[j],
        u = x - cx,
        v = y - cy
      const r = Math.hypot(u + 0.12 * v, v) / z
      if (r < 56) {
        b = j + 1
        g = r
        break
      }
    }
    const w = sin(x / 16 + 3 * cos(y / 25)) + sin(y / 9 + 1.8 * cos(x / 15)) + sin((x + y) / 23)
    field.push([x, y, a, d, n, m, q, b, g, w])
  }
export function cell(canvas, health = 1, phase = 0) {
  const c = canvas.getContext('2d'),
    sprite = ink()
  let time = phase,
    paused = matchMedia('(prefers-reduced-motion: reduce)').matches,
    frame = 0,
    visible = true,
    zoom = 1,
    prev = 0,
    px = 0,
    py = 0,
    tx = 0,
    ty = 0,
    feed = -10,
    tm = 0
  const marks = canvas.parentElement.querySelector('.labels')
  const line = marks.querySelector('path'),
    targets = marks.querySelectorAll('circle')
  const obs = new IntersectionObserver((e) => (visible = e[0].isIntersecting))
  obs.observe(canvas)
  const resize = () => {
    const dpr = min(3, Math.max(2, devicePixelRatio || 1))
    canvas.width = Math.round(canvas.clientWidth * dpr)
    canvas.height = Math.round(canvas.clientHeight * dpr)
    canvas.parentElement.style.setProperty(
      '--scale',
      Math.min(canvas.clientWidth / 650, canvas.clientHeight / 480) * 100 + 'px',
    )
    draw()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  function move(e) {
    const box = canvas.getBoundingClientRect()
    tx = (2 * (e.clientX - box.left)) / box.width - 1
    ty = (2 * (e.clientY - box.top)) / box.height - 1
    if (paused) draw()
  }
  canvas.addEventListener('pointermove', move)
  canvas.onpointerleave = () => {
    tx = ty = 0
  }
  function draw() {
    const t = time * 0.55,
      sz = min(canvas.width / 650, canvas.height / 480),
      pulse = max(0, 1 - (tm - feed) / 1.55)
    const scale = (0.76 + 0.24 * health + 0.014 * sin(t * 3) + pulse * 0.046) * zoom
    function dot(x, y, i, k, z = 1) {
      c.drawImage(
        sprite,
        min(10, max(0, floor(k))) * 20,
        min(12, max(0, floor(i))) * 24,
        20,
        24,
        x - 5 * z,
        y - 6 * z,
        10 * z,
        12 * z,
      )
    }
    c.setTransform(sz, 0, 0, sz, canvas.width / 2, canvas.height / 2)
    c.clearRect(-canvas.width / sz, -canvas.height / sz, (canvas.width * 2) / sz, (canvas.height * 2) / sz)
    // Drifting material outside the membrane
    for (let j = 0; j < 184; j++) {
      let x = random(j + 81) * 690 - 345 + 8 * sin(t + j),
        y = random(j + 44) * 480 - 240 + 6 * cos(j + t * 0.7)
      if (Math.hypot(x, y * 1.2) < 205) continue
      dot(x, y, 2 + random(j * 4) * 5 + sin(t + j), j % 13 ? j % 4 : 10, j % 13 ? 1 : 1.38)
    }
    for (const [x, y, f] of [
      [-234, -132, 0.91],
      [228, 121, 0.82],
      [-208, 150, 0.48],
      [161, -171, 0.47],
      [273, -64, 0.25],
      [-276, 25, 0.26],
    ]) {
      c.save()
      c.translate(x + cos(t + x) * 9, y + 5 * sin(t + y))
      c.rotate(t / 4 + x)
      for (let j = 0; j < 112 * f; j++) {
        let a = j * 2.4,
          d = (j % 3 ? 1 : random(j)) * (21 + 3 * sin(5 * a + t)) * f
        dot(cos(a) * d, sin(a) * d * 0.84, 2 + random(j + 56) * 7, j % 7, 1)
      }
      c.restore()
    }
    c.save()
    c.translate(px * 14 + sin(t) * 4, py * 11 + cos(t * 1.2) * 4)
    c.scale(scale, scale)
    // Match each callout to a point in specimen coordinates.
    if (zoom === 1) {
      let a = -0.86,
        r = ring(a, t)
      const points = [
        [202 * cos(a) * r, 160 * sin(a) * r],
        [0, 0],
        [-60, 94],
      ].map(([x, y]) => [
        Math.round(325 + x * scale + px * 14 + sin(t) * 4),
        Math.round(240 + y * scale + py * 11 + cos(t * 1.2) * 4),
      ])
      points.forEach(([x, y], i) => {
        targets[i].setAttribute('cx', x)
        targets[i].setAttribute('cy', y)
      })
      line.setAttribute(
        'd',
        'M' + points[0] + 'L510 78H618M' + points[1] + 'L451 336H597M' + points[2] + 'L146 355H10',
      )
    }
    // Closed contours use exactly the same membrane as the particle field.
    for (const f of [1.011, 0.988, 0.93, 0.906]) {
      c.beginPath()
      for (let j = 0; j <= 380; j++) {
        const a = (T * j) / 380,
          r = ring(a, t) * f
        c.lineTo(202 * cos(a) * r, 160 * sin(a) * r)
      }
      if (f === 1.011) {
        c.fillStyle = '#fff1bf'
        c.fill()
      }
      if (f === 0.93) {
        c.fillStyle = '#fffaec'
        c.fill()
      }
      c.lineWidth = f === 1.011 ? 1.6 : 0.9
      c.strokeStyle = f > 1 ? '#37290f' : '#c39122'
      c.stroke()
    }
    for (const [j, [x, y, z]] of clouds.entries()) {
      if (j >= 4 + health * 8) break
      c.beginPath()
      c.arc(x, y, 44 * z, 0, T)
      c.fillStyle = j === 0 ? '#ecb339' : '#f7da8d'
      c.fill()
      c.strokeStyle = '#6a4a18'
      c.lineWidth = 1.7
      c.stroke()
    }
    // Cilia anchored on the same moving edge as the cytoplasm
    for (let j = 0; j < 190; j++) {
      let a = (T * j) / 190 + 0.015 * sin(j * 612),
        d = ring(a, t)
      let n = j % 19 === 0 ? 15 : 3 + floor(random(j + 5) * 6)
      for (let k = 0; k < n; k++) {
        const h = d + 0.016 * k,
          b = a + k * 0.006 * sin(j * 0.27 + t * 2 + k * 0.35) + k * k * 0.00024
        if (random(j + k * 99) > 0.12)
          dot(202 * cos(b) * h, 160 * sin(b) * h, 8 - (5 * k) / n + 2 * sin(j), k === n - 1 ? 3 : 1, 0.86)
      }
    }
    const flow = sin(t * 1.1),
      drift = cos(t * 1.3)
    for (let j = 0; j < field.length; j++) {
      const [x, y, a, d, n, m, q, b, g, w] = field[j],
        r = ring(a, t),
        l = d / r
      if (l > 1.035) continue
      let X = x + 2.9 * sin(0.026 * y + t * 2 + q * 0.45) + sin(t + q * 16),
        Y = y + 2 * cos(0.022 * x + t * 1.6) + sin(t + 0.3 * x + n)
      const streak = sin(24 * l + 4 * cos(a * 3 + t) + w + t * 1.2)
      let light = 2.5 + n * 3 + w * 0.9 + 1.35 * streak + sin(13 * a + 4 * l - t) * 1.2
      if (l > 0.94) light = 8.4 + n * 4 - 3 * sin(l * 115 + 1)
      else if (l > 0.91) light = 1 + m * 4
      else if (l > 0.82) light += 1.9 + sin(l * 123 + a * 4)
      else if (l > 0.72) light += sin(l * 82 + a * 13 - t)
      if (b && l < 0.91 && b < 5 + health * 8) {
        const v = g + 3 * sin(a * 4 + t) + sin(y * 0.09 + t) * 2
        if (v < 51) light = 1 + 2 * n
        if (v < 45) light = 9 + 3 * n
        if (v < 37) light = 1 + n * 2
        if (v < 30) light = 5 + 4 * n + 2 * sin(v * 0.41 + 2 * t) + w
        if (v < 23) light = 10 + 2 * q
        if (v < 10) light = 2 + 5 * m
        if (b === 1) {
          X += px * 7 + 5 * flow
          Y += py * 5 + 3 * drift
          light += 1.6
        }
      }
      if (m < 0.15 && l < 0.91 && !b) continue
      light += 0.8 * sin(t * 3 + q * 32) + pulse * 3
      if (l < 0.91 && q > 0.971) light += 5
      if (l > 1.01) light -= 6
      if (light < 1.9 || l > 1.02 + n * 0.016) continue
      const k = n < 0.1 ? 1 : q * 3 + light * 0.52 + m * 1.6 - 1
      dot(X, Y, light, k, 0.83 + 0.26 * n)
    }
    c.restore()
    if (pulse > 0)
      for (let n = 0; n < 88; n++) {
        const a = n * 2.4,
          h = (pulse * 0.9 + random(n) * 0.35) * 290
        dot(h * cos(a), h * sin(a) * 0.8, 9 + (n % 4), n % 6, 1.5)
      }
  }
  function animate(now) {
    if (visible && !document.hidden && now - prev >= 45 && (!paused || tm - feed < 1.65)) {
      let delta = min(0.1, (now - prev) / 1000)
      prev = now
      tm += delta
      if (!paused) time += delta * (0.13 + 0.99 * health)
      px += (tx - px) * 0.17
      py += (ty - py) * 0.17
      draw()
    }
    frame = requestAnimationFrame(animate)
  }
  resize()
  frame = requestAnimationFrame(animate)
  return {
    stop() {
      cancelAnimationFrame(frame)
      ro.disconnect()
      obs.disconnect()
    },
    get paused() {
      return paused
    },
    pause() {
      paused = !paused
      return paused
    },
    magnify(z) {
      zoom = z
      draw()
    },
    feed() {
      feed = tm
    },
    setHealth(h) {
      health = h
      draw()
    },
  }
}
