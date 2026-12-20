import gifenc from 'gifenc'
import { writeFileSync } from 'node:fs'

const { GIFEncoder, quantize, applyPalette } = gifenc
const W = 560,
  H = 248,
  mid = W / 2,
  tau = Math.PI * 2
const { sin, cos, floor, round, sqrt, abs, min, max } = Math
const clamp = (x) => max(0, min(1, x))
let seed, pixels, day
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const between = (lo, hi) => lo + (hi - lo) * rand()
const pick = (arr) => arr[floor(rand() * arr.length)]
const tint = (night, light) => (day ? light : night)

function mix(a, b, t) {
  const u = 1 - t
  return (
    (round((a >> 16) * u + (b >> 16) * t) << 16) |
    (round(((a >> 8) & 255) * u + ((b >> 8) & 255) * t) << 8) |
    round((a & 255) * u + (b & 255) * t)
  )
}
function dot(x, y, c, alpha = 1) {
  x = round(x)
  y = round(y)
  if (x < 0 || y < 0 || x >= W || y >= H) return
  const i = y * W + x
  pixels[i] = alpha >= 1 ? c : mix(pixels[i], c, clamp(alpha))
}
function oval(x, y, w, h, c, a = 1) {
  for (let j = Math.ceil(y - h); j <= y + h; j++) {
    const d = w * sqrt(max(0, 1 - ((j - y) / h) ** 2))
    for (let i = round(x - d); i <= round(x + d); i++) dot(i, j, c, a)
  }
}
function line(x, y, X, Y, c, a = 1) {
  const n = max(1, Math.ceil(max(abs(x - X), abs(y - Y))))
  for (let i = 0; i <= n; i++) dot(x + ((X - x) * i) / n, y + ((Y - y) * i) / n, c, a)
}
function glow(x, y, r, c, a = 1, ratio = 1) {
  for (let j = max(0, floor(y - r * ratio)); j <= min(H - 1, y + r * ratio); j++)
    for (let i = max(0, floor(x - r)); i <= min(W - 1, x + r); i++) {
      const t = 1 - Math.hypot(i - x, (j - y) / ratio) / r
      if (t > 0) dot(i, j, c, a * t * t)
    }
}
function star(x, y, size, c) {
  for (let i = 1; i <= size; i++) {
    const a = 1 - i / (size + 1)
    dot(x, y - i, c, a)
    dot(x, y + i, c, a)
    dot(x + i * 0.75, y, c, a)
    dot(x - i * 0.75, y, c, a)
  }
  dot(x, y, c)
}

// Sunlight refracted by a rippling surface, seen entirely from below.
function water() {
  const depths = tint(
    [0x227fd4, 0x0d489d, 0x092461, 0x080f34, 0x060925],
    [0x24d4f4, 0x098fe1, 0x0852a8, 0x092969, 0x060e3e],
  )
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = clamp((y + between(-1, 1)) / H) * 4
      const base = mix(depths[floor(t)], depths[floor(t) + 1], t % 1)
      dot(x, y, mix(base, 0x050c35, 0.77 * (abs(x - mid) / mid) ** 2.4))
    }
  glow(308, -10, 268, 0x17edff, tint(0.6, 0.9), 0.91)
  glow(309, -6, 148, 0xc0ffff, tint(0.45, 0.84), 0.59)
  // Refracted shafts widen and soften at depth.
  for (let i = 0; i < 32; i++) {
    const start = between(90, 494),
      slope = (start - 410) * 0.0027,
      w = between(2, 31),
      a = between(0.03, 0.17)
    for (let y = 0; y < 216; y++) {
      const l = start + y * slope,
        r = w + y * 0.044
      for (let x = floor(l); x < l + r; x++)
        dot(x, y, 0x9dffff, a * (1 - y / 216) ** 1.55 * clamp(min(x - l, l + r - x) / (2 + y / 11)))
    }
  }
  for (let i = 0; i < 740; i++) {
    const x = rand() * W,
      y = rand() ** 2 * 24
    const width = between(1, 28) * (1 - y / 36)
    const col = pick([0x63eaff, 0xcaffff, 0xa2faff, 0x073882])
    const a = between(0.15, 0.83) * (1 - y / 28)
    for (let j = 0; j < width; j++) dot(x + j, y + sin(j * 0.26 + i) * 1.1, col, a)
  }
  for (let i = 0; i < 530; i++) {
    const x = rand() * W,
      y = rand() * H
    dot(x, y, 0x9cfff9, between(0.11, 0.56))
    if (i % 6 === 0) glow(x, y, between(2, 6), 0x51ecff, 0.29)
  }
}

const flora = [
  [0x060e32, 0x122860, 0x104f8e, 0x1e90bb, 0x45d9e3],
  [0x070b28, 0x082847, 0x045c71, 0x069f9f, 0x46ffe0],
  [0x080c2b, 0x211448, 0x483287, 0x9752ce, 0xff94ee],
  [0x050c2c, 0x062245, 0x044564, 0x0a778b, 0x1bbda7],
]
function blade(x, y, dx, dy, w, colors, bend, light) {
  const n = Math.ceil(Math.hypot(dx, dy) * 1.6)
  const angle = Math.atan2(dy, dx)
  for (let i = 0; i < n; i++) {
    const t = i / n,
      r = sin(Math.PI * t) ** 0.65 * w * (1 - 0.46 * t)
    const cx = x + dx * t + sin(t * 5) * bend,
      cy = y + dy * t
    for (let j = -r; j <= r; j++) {
      const l = t * 0.55 + 0.21 + 0.12 * sin(t * 8) + (0.12 * j) / r
      const color = colors[min(4, max(0, floor((l || 0) * light * 4)))]
      dot(cx - j * sin(angle), cy + j * cos(angle), color)
    }
    if (t > 0.18) dot(cx, cy, colors[3], 0.53 * light)
    if (t > 0.52) dot(cx + r * sin(angle), cy - r * cos(angle), colors[4], light * 0.7)
  }
}
function fern(x, y, h, dx, colors) {
  const bend = between(-6, 6)
  for (let i = 0; i < h; i++) {
    const cx = x + (dx * i) / h + sin(i * 0.1) * bend
    dot(cx, y - i, colors[2])
    if (i % 4 === 0) {
      const size = between(7, 15) * (1 - (0.7 * i) / h)
      const dir = i % 8 ? 1 : -1
      blade(cx, y - i, dir * size, -size * between(0.4, 1.3), size * 0.33, colors, 1, 0.92)
    }
  }
}
function rock(x, y, w, h) {
  const colors = tint(
    [0x050825, 0x0a1039, 0x142053, 0x223972, 0x2479a1],
    [0x060d2a, 0x0e1e4a, 0x193774, 0x22619b, 0x5baac3],
  )
  const tilt = between(-0.27, 0.27)
  for (let i = -w; i <= w; i++) {
    const d = i / w,
      top = h * (1 - abs(d) ** 2.7) ** 0.52 + sin(i * 0.41) * 0.8 - i * tilt
    for (let j = -top; j <= h * 0.48; j++) {
      const k = (-j / top + sin((i + j * 0.65) * 0.3) * 0.06 + between(-0.08, 0.08)) * 0.82 + 0.07
      dot(x + i, y + j, colors[round(clamp(k) * 4)])
    }
  }
  for (let i = 0; i < w * 1.6; i++) {
    const u = between(-w * 0.86, w * 0.86),
      v = y - h * (1 - abs(u / w) ** 2.7) ** 0.52 + u * tilt
    oval(x + u, v + between(-1, 2), between(1, 3), between(0.5, 2), pick(flora[1].slice(0, 4)))
  }
}
function bed() {
  for (let j = 0; j < 2; j++) {
    const c = tint([0x0b225a, 0x0a1641], [0x0e4990, 0x0b306b])[j]
    for (let i = 0; i < 170; i++) {
      const x = rand() * W,
        y = 240,
        h = between(18, 70) + 122 * (abs(x - mid) / mid) ** 3
      blade(x, y, between(-30, 30), -h, between(4, 17), [c, c, c, c, c], between(-9, 9), 1)
    }
  }
  for (let x = 0; x < W; x++) {
    const y = 221 + sin(x * 0.05) * 5 - 30 * (abs(x - mid) / mid) ** 2
    for (let j = y; j < H; j++) dot(x, j, pick([0x0b2353, 0x092056, 0x12447c, 0x123069]))
  }
  for (let i = 0; i < 870; i++) {
    const x = rand() * W,
      y = between(225, 252)
    oval(x, y, between(0.5, 3), 1, pick([0x0c1944, 0x174c82, 0x0d2461, 0x2d7e9f]))
  }
  for (const s of [-1, 1]) {
    const edge = s < 0 ? W : 0
    for (let i = 0; i < 45; i++) {
      const d = rand() * 108
      blade(
        edge + s * d,
        218,
        between(-25, 25),
        -between(46, 189) * (1 - d / 147),
        between(4, 14),
        pick([flora[0], flora[3], flora[1]]),
        between(-12, 12),
        between(0.58, 0.93),
      )
    }
    for (let i = 0; i < 15; i++) {
      const d = rand() * 122
      fern(edge + s * d, 213, between(45, 133) * (1 - d / 159), between(-22, 22), pick(flora))
    }
    for (let i = 0; i < 17; i++) {
      const d = rand() * 184
      rock(edge + s * d, 219 + d * 0.13, round(between(13, 40)), between(8, 42) * (1 - d / 230) + 4)
    }
    for (let i = 0; i < 48; i++) {
      const d = rand() * 188
      blade(
        edge + s * d,
        254,
        between(-35, 35),
        -between(30, 99) * (1 - d / 218),
        between(3, 14),
        pick(flora),
        between(-6, 6),
        between(0.8, 1.19),
      )
    }
    for (let i = 0; i < 13; i++) {
      const d = between(0, 225)
      rock(edge + s * d, 251, round(between(8, 28)), between(6, 23))
    }
    // Clusters of luminous freshwater blossoms
    for (let j = 0; j < 5; j++) {
      const x = edge + s * between(26, 155),
        y = between(183, 225)
      const c = pick([0x43fff4, 0xff79de, 0x9683ff])
      for (let i = 0; i < 5; i++) {
        const u = x + between(-11, 11),
          v = y + between(-7, 10)
        line(u, v, x, 245, 0x14847e, 0.76)
        glow(u, v, 11, c, 0.7)
        for (let k = -1; k <= 1; k++) line(u, v, u + 2 * k, v - 3 + abs(k), c)
        dot(u, v - 1, 0xfffffb)
      }
    }
  }
}

// Koi coordinates run from the nose (0) to the tail joint (100).
// Each colour variety has its own markings, fins and rim lighting.
const ivory = [0x7476be, 0xb7cbea, 0xffeee2, 0xfffffb, 0xfffee6]
const red = [0x8c1748, 0xc41536, 0xfb2721, 0xff5023, 0xffb85a]
const ink = [0x131734, 0x151b40, 0x242958, 0x4e5491, 0x82a8cd]
const gold = [0xbd5122, 0xff8a15, 0xffbd19, 0xffeb59, 0xfffdac]
const pearl = [0x6061a8, 0x8dbbfa, 0xbff5ff, 0xeaffff, 0xffffff]
const koi = [
  {
    x: 192,
    y: 91,
    scale: 1.13,
    dir: 1,
    tilt: -0.14,
    halo: 0xff6935,
    skin: ivory,
    fin: ivory,
    spots: [
      [16, -7, 11, 11, red],
      [37, -11, 11, 13, red],
      [47, -6, 9, 13, red],
      [70, -3, 10, 9, red],
      [88, 0, 4, 5, red],
    ],
  },
  { x: 384, y: 143, scale: 0.98, dir: -1, tilt: 0.16, halo: 0xffab0a, skin: gold, fin: gold, spots: [] },
  {
    x: 373,
    y: 55,
    scale: 0.63,
    dir: -1,
    tilt: -0.16,
    halo: 0x50eaff,
    skin: pearl,
    fin: pearl,
    spots: [[14, -8, 8, 7, red]],
  },
  {
    x: 167,
    y: 168,
    scale: 0.64,
    dir: 1,
    tilt: 0.12,
    halo: 0xff7466,
    skin: ivory,
    fin: ivory,
    spots: [
      [13, -9, 10, 11, red],
      [32, -4, 9, 12, ink],
      [45, -8, 10, 13, red],
      [54, -3, 7, 6, ink],
      [70, -4, 8, 12, red],
      [87, 0, 7, 4, ink],
    ],
  },
]
function shade(colors, l) {
  const v = clamp(l) * 3.999
  return mix(colors[floor(v)], colors[floor(v) + 1], v % 1)
}
function radius(x) {
  if (x < 0 || x > 101) return 0
  return (
    (3 + 16 * sin(Math.PI * (x / 101) ** 0.73) ** 0.88 * (1 - (0.18 * x) / 100)) * (x > 88 ? 0.95 : 1)
  )
}
function fish(f, p, id) {
  const { scale: s, dir: d, skin, fin, spots } = f
  const phase = p * 3 + id * 2,
    drift = p + id * 2.7
  const cx = round(f.x + d * 18 * sin(drift)),
    cy = round(f.y + 7 * cos(drift + 1))
  const slope = f.tilt + 0.08 * sin(drift)
  const bend = (x) =>
    (x - 53) * slope + (0.6 + 10 * (max(0, x - 30) / 123) ** 2) * sin(phase - x * 0.064)
  glow(cx + d * 11 * s, cy, 65 * s, f.halo, 0.47, 0.69)
  // Rasterize each section of the spine so turns never leave gaps.
  for (let u = floor(-7 * s); u <= 155 * s; u++) {
    const x = u / s,
      X = cx + d * (round(55 * s) - u)
    const shift = bend(x)
    const height = radius(x)
    const center = cy + shift * s
    for (let Y = round(center - 44 * s); Y <= center + 44 * s; Y++) {
      const y = (Y - center) / s
      // Forked veil tail
      if (x >= 95) {
        const t = (x - 95) / 55,
          a = abs(y)
        const outer = 4 + 21 * sin(t * 2.15) ** 1.65 + sin(t * 6 + phase) * t * 3
        const inner = max(0, (t - 0.44) * 32 + 1.4 * sin(phase + t * 8))
        if (a < outer && a >= inner && t < 1 && t < 1.01 - 0.17 * (1 - a / outer)) {
          const ray = sin(((a + 2) / (outer + 2)) * 31 + t * 3)
          const light = a > outer - 1.6 || a < inner + 1.4 || t > 0.94
          dot(
            X,
            Y,
            light ? fin[4] : shade(fin, 0.47 + ray * 0.19 + t * 0.21),
            light ? 0.99 : 0.8 + 0.14 * ray,
          )
        }
      }
      // Dorsal and pelvic fins
      if (x > 26 && x < 87 && y < 0) {
        const t = (x - 26) / 61,
          h = height + sin(t * 3.14) ** 0.64 * (12 - 7 * t + 2 * sin(phase + t * 5))
        if (-y < h)
          dot(X, Y, -y > h - 1.6 ? fin[4] : shade(fin, 0.38 + 0.15 * cos(x * 1.4 + y * 0.86)), 0.82)
      }
      if (x > 51 && x < 84 && y > 0) {
        const t = (x - 51) / 33,
          h = height + sin(Math.PI * t) * 10
        if (y < h) dot(X, Y, y > h - 1 ? fin[3] : shade(fin, 0.4 + 0.14 * sin(x + y)), 0.86)
      }
      if (height && abs(y) <= height) {
        const v = y / height
        let color = skin
        for (const [a, b, w, h, c] of spots) {
          if (
            ((x - a) / w) ** 2 + ((y - b) / h) ** 2 <
            1 + 0.17 * sin(x * 0.85 + y * 0.4) + 0.09 * sin(y * 1.35)
          )
            color = c
        }
        let light = 0.54 - 0.36 * v + 0.06 * sin(4 * v)
        if (x > 25 && x < 90 && abs(v) < 0.88) {
          const row = floor((y + 20) / 4)
          const tile = (x + (row % 2) * 2.5) % 5
          const arc = (((y + 20) % 4) - 2) ** 2 * 0.38 + tile
          if (arc > 4.65) light -= skin === gold ? 0.24 : 0.12
          if (arc < 1.45 || (tile > 2.3 && tile < 3.6 && (y + 20) % 4 < 1)) light += 0.14
        }
        if (y < -height + 1.55) light = 1
        if (y > height - 1.25) light = 0.11
        if (x < 26 && abs(x - 23 + (y - 1) ** 2 * 0.031) < 0.9 && y > -6 && y < 12) light -= 0.19
        dot(X, Y, shade(color, light))
      }
      // Translucent fan-shaped pectoral fin with a travelling ripple.
      if (x > 24 && x < 62 && y > 3) {
        const t = (x - 24) / 38,
          h = sin(Math.PI * t) ** 0.68
        const a = 6 + t * (24 + 5 * sin(phase - 0.9)) - h * 9,
          b = a + h * 15
        if (y > a && y < b)
          dot(
            X,
            Y,
            y < a + 1.6 || y > b - 1.4
              ? fin[4]
              : shade(fin, 0.58 + 0.23 * sin((21 * (y - a)) / (b - a) + 3 * t)),
            0.87,
          )
      }
    }
  }
  const pos = (x, y) => [cx + d * (round(55 * s) - x * s), cy + (bend(x) + y) * s]
  const [ex, ey] = pos(11, -1.7)
  oval(ex, ey, s * 3.85, s * 3.85, 0xfec846)
  oval(ex, ey, s * 2.9, s * 3, 0x1c122a)
  oval(ex + d * s, ey - s, 0.85 * s, 0.85 * s, 0xffffff)
  line(...pos(0.2, 1.5), ...pos(5, 2.4), 0x973b40)
  line(...pos(3, 3), ...pos(-1, 7), fin[3])
  line(...pos(-1, 7), ...pos(3, 9), fin[3], 0.65)
  const [ax, ay] = pos(38, -15)
  glow(ax, ay, 17 * s, 0xfff6b2, 0.47)
  if (sin(phase) > 0.25) star(ax, ay, 3 * s, 0xffffff)
}

function shoal(t, commits) {
  seed = 7801
  const n = schoolSize(commits)
  for (let i = 0; i < n; i++) {
    const d = i % 2 === 0 ? 1 : -1
    const phase = t * tau + i * 0.12
    const x = 88 + ((floor(i / 2) * 149 + 83 + (d === 1 ? 65 : 0)) % 373) + d * 26 * sin(phase)
    const y = (d === 1 ? 202 : 36) + between(-12, 10) + 4 * sin(phase * 2 + i)
    const w = between(3, 5)
    const color = i % 3 ? 0x5efaff : 0xffdb70
    glow(x, y, 14, color, 0.47, 0.68)
    oval(x, y, w, w * 0.44, 0x238cc3)
    line(x - w * d, y, x + w * d, y - 0.5, color)
    line(x - w * d, y, x - w * 1.6 * d, y - 2, color)
    line(x - w * d, y, x - w * 1.6 * d, y + 1, color)
    dot(x + d * w * 0.6, y - 1, 0xffffff)
    dot(x + d * w * 0.69, y, 0x101947)
  }
}
function animate(t, commits) {
  const p = t * tau
  shoal(t, commits)
  seed = 2251
  for (let i = 0; i < 75; i++) {
    const x = between(12, W - 12) + 5 * sin(p + i),
      y = between(11, 224) + 5 * sin(p * 2 + i)
    const k = 0.48 + 0.48 * sin(p * 2 + i * 34)
    glow(x, y, 8, 0x26ffff, k * 0.69)
    if (k > 0.3) dot(x, y, 0xe0ffff, k)
    if (k > 0.93) star(x, y, 2, 0xffffff)
  }
  for (const [i, f] of koi.entries()) fish(f, p, i)
  for (let i = 0; i < 47; i++) {
    const y = ((rand() + 1 - t) % 1) * 231
    const x = pick([47, 96, 274, 469, 515]) + between(-13, 13) + 3 * cos(p * 3 + i)
    const r = between(0.7, 3.3)
    const a = clamp(min(231 - y, y) / 16)
    glow(x, y, 3 * r, 0x5cffff, a * 0.37)
    for (let j = 0; j < 20; j++) dot(x + cos(j * 0.314) * r, y + sin(j * 0.314) * r, 0x99faff, 0.4 * a)
    dot(x - r * 0.55, y - r * 0.62, 0xffffff, a)
  }
}
function rgba() {
  const out = new Uint8Array(W * H * 4)
  for (let i = 0; i < pixels.length; i++) {
    out[i * 4] = pixels[i] >> 16
    out[i * 4 + 1] = pixels[i] >> 8
    out[i * 4 + 2] = pixels[i]
    out[i * 4 + 3] = 255
  }
  return out
}
export const schoolSize = (commits) => min(34, 5 + floor(Math.sqrt(commits) * 0.72))
export function render(commits) {
  for (day of [false, true]) {
    pixels = new Uint32Array(W * H)
    seed = 35281
    water()
    bed()
    for (const f of koi) glow(f.x, f.y, 109 * f.scale, f.halo, tint(0.35, 0.25), 0.56)
    const base = pixels.slice(),
      gif = GIFEncoder()
    let palette, prev
    for (let f = 0; f < 72; f++) {
      pixels.set(base)
      animate(f / 72, commits)
      const frame = rgba()
      palette ??= quantize(frame, 255)
      const index = applyPalette(frame, palette)
      // Double each pixel and store only changes after the first frame.
      const out = new Uint8Array(W * H * 4)
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const src = j * W + i,
            dest = j * 4 * W + 2 * i
          const c = prev && index[src] === prev[src] ? 255 : index[src]
          out[dest] = out[dest + 1] = out[dest + 2 * W] = out[dest + 2 * W + 1] = c
        }
      gif.writeFrame(out, W * 2, H * 2, {
        palette: f ? undefined : [...palette, [0, 0, 0]],
        transparent: f > 0,
        transparentIndex: 255,
        dispose: 1,
        delay: 90,
      })
      prev = index
    }
    gif.finish()
    writeFileSync(day ? 'koi-day.gif' : 'koi-night.gif', gif.bytes())
  }
}
