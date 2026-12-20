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
    scale: 1.13,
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
  { scale: 0.98, halo: 0xffab0a, skin: gold, fin: gold, spots: [] },
  {
    scale: 0.63,
    halo: 0x50eaff,
    skin: pearl,
    fin: pearl,
    spots: [[14, -8, 8, 7, red]],
  },
  {
    scale: 0.64,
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

const zbuf = new Float32Array(W * H)
const pi = Math.PI,
  limit = (v, a, b) => min(b, max(a, v)),
  lerp = (a, b, t) => a + (b - a) * t
const ease = (a, b, x) => {
  const u = clamp((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}
let clock
function vertex(x, y, z) {
  return { x, y, z }
}
// Orthographic projection with a depth test. Fin rays share edges with the body.
function tri(a, b, c, col, alpha) {
  const u = b.x - a.x,
    v = b.y - a.y,
    m = c.x - a.x,
    n = c.y - a.y
  const det = u * n - v * m
  if (abs(det) < 0.00001) return
  const x0 = max(0, Math.ceil(min(a.x, b.x, c.x))),
    x1 = min(W - 1, floor(max(a.x, b.x, c.x)))
  const y0 = max(0, Math.ceil(min(a.y, b.y, c.y))),
    y1 = min(H - 1, floor(max(a.y, b.y, c.y)))
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const s = ((x - a.x) * n - (y - a.y) * m) / det,
        t = (u * (y - a.y) - v * (x - a.x)) / det
      if (s < -0.00001 || t < -0.00001 || s + t > 1.00001) continue
      const z = a.z + s * (b.z - a.z) + t * (c.z - a.z),
        idx = y * W + x
      if (z <= zbuf[idx]) continue
      zbuf[idx] = z
      pixels[idx] = alpha < 1 ? mix(pixels[idx], col, alpha) : col
    }
}
function quad(a, b, c, d, col, alpha = 1) {
  tri(a, b, c, col, alpha)
  tri(a, c, d, col, alpha)
}
function widthAt(l) {
  if (l > 100) return 3.6
  return 2.4 + 16.9 * sin(pi * (l / 100) ** 0.69) ** 0.81 * (1 - l * 0.002)
}
function drawKoi(f) {
  const { x, y, z, phase, scale, skin, fin, spots, pitch, yaw } = f
  const s = scale * (0.95 + 0.13 * z),
    beat = f.beat
  const X = [x],
    Y = [y],
    Z = [0],
    headings = []
  const shine = 0.5 + 0.5 * sin(x * 0.049 + y * 0.037 + clock * 3)
  const haze = clamp(0.65 - z) * 0.16
  const at = (l, h = 0, w = 0) => {
    l = round(l)
    const a = headings[l]
    return vertex(X[l] - w * sin(a) * s, Y[l] + h * s, Z[l] + w * cos(a) * s)
  }
  let angle = yaw
  for (let i = 0; i < 159; i++) {
    const u = i / 100
    const amp = (0.04 + 0.48 * u * u) * beat
    angle = heading(f.theta + (0.43 - u) * f.lag) + amp * sin(phase - i * 0.055)
    const tilt = pitch * (1 - 0.4 * u) + (0.02 + 0.14 * u * u) * sin(phase - i * 0.051 + 0.8)
    headings[i] = angle
    X.push(X[i] - cos(angle) * s * cos(tilt))
    Y.push(Y[i] - s * sin(tilt))
    Z.push(Z[i] - sin(angle) * s * cos(tilt))
  }
  // Center the projected body on its route while the nose leads each turn.
  const dx = x - X[43],
    dy = y - Y[43]
  for (let i = 0; i < X.length; i++) {
    X[i] += dx
    Y[i] += dy
  }
  glow(X[41], Y[41], 67 * s, f.halo, 0.43, 0.68)
  glow(X[10], Y[10], 45 * s, f.halo, 0.22, 0.85)
  glow(X[100], Y[100], 46 * s, f.halo, 0.22, 0.8)
  zbuf.fill(-1e4)
  // Two flowing lobes, with a notched trailing edge and fine rays.
  for (const sign of [-1, 1]) {
    let prev
    for (let i = 0; i <= 26; i++) {
      const t = i / 26,
        row = []
      for (let j = 0; j <= 16; j++) {
        const a = j / 16
        const l = 96 + 54 * t
        const outer = 4 + 22 * sin(t * 2.12) ** 1.68 + 3 * t * sin(phase - 5 - t * 3)
        const inner = outer * ease(0.24, 1, t ** 1.52)
        const h = sign * lerp(inner, outer, a) + t * t * (5 * sin(phase - 6 - t * 2))
        row.push(at(l, h, sign * 2 * sin(phase + t * 4) * t))
        if (j && i) {
          const edge = i === 26 || j === 16 || j === 1
          quad(
            prev[j - 1],
            prev[j],
            row[j],
            row[j - 1],
            edge ? fin[4] : shade(fin, 0.43 + 0.19 * t + 0.16 * cos(j * 2.7 + t)),
            edge ? 0.98 : 0.78,
          )
        }
      }
      prev = row
    }
  }
  for (const sign of [-1, 1]) {
    let prev
    for (let i = 0; i <= 30; i++) {
      const t = i / 30,
        l = (sign < 0 ? 27 : 54) + t * (sign < 0 ? 55 : 29)
      const h = widthAt(l),
        w = sin(pi * t) ** 0.68 * (sign < 0 ? 12 : 9) * (1 - 0.4 * t + 0.13 * sin(phase + t * 4))
      const a = at(l, sign * h * 0.66),
        b = at(l + 6 * sin(pi * t), sign * (h + w), w * 0.18 * sin(phase - l * 0.05))
      if (i) quad(prev[0], prev[1], b, a, shade(fin, 0.44 + 0.15 * sin(i * 2.7)), 0.86)
      if (i) line(prev[1].x, prev[1].y, b.x, b.y, fin[4], 0.7)
      prev = [a, b]
    }
  }
  // Body cross sections follow a travelling muscular wave. The flank wraps
  // around the spine during a turn, exposing the opposite cheek.
  let previous
  const sections = 40
  for (let l = 0; l <= 100; l++) {
    const r = widthAt(l),
      row = []
    for (let j = 0; j <= sections; j++) {
      const a = (j * tau) / sections
      row.push(at(l, r * sin(a), r * 0.78 * cos(a)))
      if (!l || !j) continue
      const v = sin(a - pi / sections),
        h = v * r,
        side = cos(a - pi / sections)
      let paint = skin
      for (const [b, c, w, k, d] of spots) {
        if (
          ((l - b) / w) ** 2 + ((h - c) / k) ** 2 <
          1 + 0.14 * sin(l * 0.86 + h * 0.4) + 0.09 * sin(h * 1.34)
        )
          paint = d
      }
      let light = 0.5 - 0.38 * v + 0.075 * abs(side) + 0.055 * shine
      if (l > 24 && l < 92 && abs(v) < 0.93) {
        const band = floor((h + 24) / 4),
          u = (l + (band % 2) * 2.5) % 5
        const arc = (((h + 24) % 4) - 2) ** 2 * 0.38 + u
        if (arc > 4.6) light -= skin === gold ? 0.22 : 0.104
        if (arc < 1.38) light += 0.115
        light += 0.1 * max(0, sin(0.22 * l + clock * 7 + 0.12 * h)) ** 10
      }
      if (l < 25 && abs(l - 23 + (h - 1) ** 2 * 0.032) < 1 && h > -6 && h < 12) light -= 0.22
      if (v < -0.96) light = 1
      if (v > 0.95) light = 0.17
      const col = shade(paint, light)
      quad(previous[j - 1], previous[j], row[j], row[j - 1], haze ? mix(col, 0x166ab5, haze) : col)
    }
    previous = row
  }
  for (const side of [-1, 1]) {
    // Pectoral fins spread to brake, folding in during a burst.
    let prev
    for (let j = 0; j <= 15; j++) {
      const a = j / 15,
        row = []
      for (let i = 0; i <= 12; i++) {
        const t = i / 12,
          spread = 1.17 - 0.3 * beat + 0.15 * sin(phase + side)
        const l = 23 + t * (29 + 9 * a + 5 * sin(pi * a))
        const h = 4 + t * (8 + 19 * a) * spread + sin(t * pi) * 3
        const w = side * (11 + t * (13 + 5 * sin(pi * a)) * spread)
        row.push(at(l, h, w))
        if (i && j)
          quad(
            prev[i - 1],
            prev[i],
            row[i],
            row[i - 1],
            j === 15 || i === 12 || j === 1 ? fin[4] : shade(fin, 0.54 + 0.15 * cos(j * 2.5 + t)),
            0.86,
          )
      }
      prev = row
    }
    const e = at(11, -1.7, side * widthAt(11) * 0.77)
    const facing = side * cos(headings[11])
    if (
      facing > -0.1 &&
      e.x > 0 &&
      e.x < W - 1 &&
      e.y > 0 &&
      e.y < H - 1 &&
      e.z >= zbuf[round(e.y) * W + round(e.x)] - 2.6
    ) {
      const w = s * (0.55 + 0.45 * max(0, facing))
      oval(e.x, e.y, w * 3.9, s * 3.9, 0xffc749)
      oval(e.x, e.y, w * 3.15, s * 3.12, 0x120e2c)
      oval(e.x + 0.87 * w, e.y - 1.13 * s, max(0.6, s), max(0.6, s), 0xffffff)
    }
    if (facing > -0.18) {
      const a = at(2, 2, side * 3),
        b = at(1, 7, side * 6),
        c = at(6, 9, side * 8)
      line(a.x, a.y, b.x, b.y, fin[3], 0.93)
      line(b.x, b.y, c.x, c.y, fin[3], 0.83)
    }
  }
  if (sin(yaw) > -0.27) {
    const a = at(1, 1, -3),
      b = at(1, 1, 3)
    line(a.x, a.y, b.x, b.y, 0xae4c42)
  }
  if (shine > 0.55) {
    const glint = at(36, -16)
    glow(glint.x, glint.y, 15 * s, 0xffffbd, 0.5 * shine)
    if (shine > 0.96) star(glint.x, glint.y, 3 * s, 0xffffee)
  }
}

// One full turn of the clock is one GIF loop. Slow near the ends of the
// tank and let the tail follow the turn a little later than the head.
const heading = (a) => Math.atan2(0.34 * sin(a), cos(a))
const routes = [
  { offset: -0.58, span: 166, level: 97, rise: 19, pace: 0.17, beats: 13 },
  { offset: 2.52, span: 151, level: 143, rise: 22, pace: 0.22, beats: 11 },
  { offset: 2.93, span: 196, level: 57, rise: 19, pace: 0.27, beats: 16 },
  { offset: -1.22, span: 179, level: 180, rise: 18, pace: 0.31, beats: 15 },
]
function path(i, t) {
  const r = routes[i]
  const theta = t + r.offset + r.pace * sin(2 * t + i * 2.4) + 0.065 * sin(t * 4 + i)
  const x = mid + r.span * sin(theta)
  const y = r.level + r.rise * sin(2 * t + i * 1.7 - 0.23) + 7 * cos(3 * t + i * 0.72)
  return { x, y, theta }
}
function swim(t) {
  const group = koi.map((body, i) => ({ ...body, ...path(i, t) }))
  // Deflect neighbouring paths vertically when fish pass one another.
  for (let pass = 0; pass < 4; pass++)
    for (let i = 0; i < group.length; i++)
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i],
          b = group[j],
          dir = Math.sign(routes[j].level - routes[i].level)
        const gap = 29 * (a.scale + b.scale) * (1 - ease(35, 145, abs(a.x - b.x)))
        if (gap === 0) continue
        const push = max(0, gap - (b.y - a.y) * dir) * 0.5
        a.y = limit(a.y - push * dir, 37, 202)
        b.y = limit(b.y + push * dir, 37, 202)
      }
  return group
}
function pose(t) {
  const ahead = swim(t + 0.045),
    back = swim(t - 0.045)
  return swim(t).map((f, i) => {
    const a = f.theta,
      yaw = heading(a)
    const vy = ahead[i].y - back[i].y,
      vx = ahead[i].x - back[i].x
    const pitch = limit(Math.atan2(vy, Math.hypot(vx, 6)), -0.34, 0.34)
    const phase = t * routes[i].beats + i * 1.86 + 0.68 * sin(t * 4 + i)
    const z = 0.52 - 0.32 * cos(a) + 0.11 * sin(t * 2 + i)
    const beat = 0.58 + 0.23 * sin(4 * t + i) + 0.29 * abs(sin(yaw))
    return { ...f, yaw, pitch, phase, z, beat, lag: 0.48 * f.scale }
  })
}

// Tiny jewel fish. The flash on the flank, the dark outline around the
// eye and the fork in the tail remain legible at the profile's small size.
const shoalColors = [
  [0x102451, 0x195795, 0x078cca, 0x14e3e3, 0xafffff, 0xff4843, 0xffae6c],
  [0x382050, 0x962d54, 0xf56b27, 0xffb423, 0xfff1a3, 0xff653b, 0xffd571],
  [0x201e61, 0x4c429e, 0x7867eb, 0xb58dff, 0xfbe9ff, 0x26cafa, 0x9ffffe],
]
function minnow(m) {
  const { x, y, phase, dir, tilt, colors: c } = m
  const spread = 0.46 + 0.54 * abs(dir)
  const d = dir >= 0 ? 1 : -1
  const flick = sin(phase)
  const tip = 6 * spread + 4.5 + 1.65 * cos(phase)
  const point = (u, v) => [round(x + d * u), round(y + v + tilt * u)]
  const stroke = (u, v, U, V, col) => line(...point(u, v), ...point(U, V), col)
  glow(x, y, 16, c[3], 0.38, 0.67)
  const root = -5 * spread
  // Separate fin lobes with a bright trailing edge.
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 4; i++)
      stroke(root, 0, -tip + 1.6 * sin(i * 0.77), s * i + flick, i === 4 ? c[6] : c[5])
    stroke(root, 0, -tip + 2, s * 2 + flick, c[3])
  }
  for (let j = -3; j <= 1; j++) {
    stroke(j * spread, -2, (j - 1) * spread, j < 0 ? -5 : -4, j === -3 ? c[4] : c[2])
  }
  // Taper the body into the tail and round the forehead.
  const length = round(8 * spread)
  for (let i = -length; i <= length; i++) {
    const u = i / length
    const h = round(1 + 2.85 * sqrt(max(0, 1 - u * u)) * (0.91 + 0.28 * u))
    stroke(i, -h, i, h, c[0])
    stroke(i, -h + 1, i, h - 1, c[2])
    if (h > 1) {
      stroke(i, 0, i, h - 1, u < 0.12 ? c[5] : c[3])
      dot(...point(i, -1), c[3])
      dot(...point(i, h - 1), u < 0 ? c[6] : c[4])
      if (u < 0.55) dot(...point(i, -h + 1), c[4])
    }
  }
  stroke(1, 1, -1, 3 + flick, c[6])
  dot(...point(-2, 0), c[4])
  const [ex, ey] = point(length - 2, -0.55)
  oval(ex, ey, 1.65, 1.6, c[4])
  oval(ex, ey, 1.1, 1.2, 0x070e30)
  dot(ex + d, ey - 1, 0xffffff)
}
export const schoolSize = (commits) => min(34, 5 + floor(Math.sqrt(commits) * 0.72))
function school(t, count, group) {
  const fish = []
  for (let i = 0; i < count; i++) {
    const g = i % 3,
      rank = floor(i / 3)
    const a = t * (g === 1 ? 2 : 1) + [-1.11, 3.3, 3.04][g] + 0.15 * sin(3 * t + g) + 0.023 * rank
    const phase = (19 + (i % 5)) * t + i * 3.1
    const dir = cos(a)
    const x = mid + [197, 162, 183][g] * sin(a) + ((rank % 4) - 1.5) * 27 + 7 * sin(t * 4 + i)
    const y =
      [72, 192, 48][g] +
      [34, 12, 23][g] * sin(2 * a + g) +
      (((rank * 2) % 5) - 2) * 9 +
      4 * sin(5 * t + i)
    fish.push({
      x,
      y,
      phase,
      dir,
      tilt: 0.16 * cos(2 * a + g) + 0.07 * sin(5 * t + i),
      colors: shoalColors[[0, 1, 0, 2, 0][(rank + g) % 5]],
    })
  }
  // Give the school room to split around a passing koi.
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < count; i++) {
      const f = fish[i]
      for (const big of group) {
        const dx = abs(f.x - big.x + cos(big.yaw) * 12)
        const dy = f.y - big.y
        const space = (big.scale * 32 + 7) * (1 - ease(24, 103 * big.scale, dx))
        f.y += Math.sign(dy) * max(0, space - abs(dy)) * 0.55
      }
      for (let j = 0; j < i; j++) {
        const b = fish[j],
          dx = f.x - b.x,
          dy = f.y - b.y
        if (abs(dx) > 28 || abs(dy) > 15) continue
        const p = (1 - abs(dx) / 28) * (1 - abs(dy) / 15)
        const sx = (dx < 0 ? -1 : 1) * p * 5,
          sy = (dy < 0 ? -1 : 1) * p * 4
        f.x += sx
        b.x -= sx
        f.y += sy
        b.y -= sy
      }
      f.x = limit(f.x, 17, W - 17)
      f.y = limit(f.y, 18, 215)
    }
  return fish
}

// Smooth the avoidance impulses across the loop boundary as well. A fast
// turn by a large fish shouldn't make a startled minnow teleport.
function schoolTracks(count) {
  const tracks = Array.from({ length: frames }, (_, i) => {
    const t = (tau * i) / frames
    return school(t, count, pose(t))
  })
  return tracks.map((frame, i) =>
    frame.map((f, j) => {
      let x = 0,
        y = 0,
        weight = 0
      for (let k = -6; k <= 6; k++) {
        const sample = tracks[(i + k + frames) % frames][j]
        const w = 7 - abs(k)
        x += w * sample.x
        y += w * sample.y
        weight += w
      }
      return { ...f, x: x / weight, y: y / weight }
    }),
  )
}

function sunbeams() {
  for (let i = 0; i < 9; i++) {
    const x = 114 + i * 41 + sin(i) * 15
    for (let y = 0; y < 164; y++) {
      const left = x + (x - 398) * y * 0.0025
      const w = 10 + 6 * cos(i) + y * 0.072
      const a = 0.132 * (1 - y / 164) ** 2
      for (let j = 0; j < w; j++) dot(left + j, y, 0x9fffff, a * sin((pi * j) / w))
    }
  }
}
function waterLight(t) {
  for (let i = 0; i < 74; i++) {
    const x = (i * 231.62 + 7 * sin(t * 2 + i) + W) % W,
      y = (i * 27.37 + H + 9 * cos(t * 2 + i * 3)) % H
    const k = 0.48 + 0.48 * sin(t * 5 + i * 34)
    glow(x, y, 5, 0x26ffff, k * 0.69)
    if (k > 0.3) dot(x, y, 0xe0ffff, k)
    if (k > 0.93) star(x, y, 2, 0xffffff)
    if (i < 65) line(x, 7 + sin(i) * 6, x + 9 + 7 * cos(t * 3 + i), 7 + sin(i) * 6, 0xc3ffff, k * 0.65)
  }
}
function bubbles(t) {
  for (let i = 0; i < 48; i++) {
    const y = 232 - ((i * 137.9 + (t / tau) * (1 + (i % 2)) * 232) % 232)
    const x = [47, 96, 272, 469, 515][i % 5] + sin(i * 62) * 11 + 3 * cos(t * 6 + i)
    const r = 1 + (i % 7) * 0.4,
      a = clamp(min(232 - y, y) / 16)
    glow(x, y, 3 * r, 0x5cffff, a * 0.37)
    for (let j = 0; j < 20; j++) dot(x + cos(j * 0.314) * r, y + sin(j * 0.314) * r, 0x99faff, 0.4 * a)
    dot(x - r * 0.55, y - r * 0.62, 0xffffff, a)
  }
}
export function scene(commits, light) {
  day = light
  const buffer = new Uint32Array(W * H)
  pixels = buffer
  seed = 35281
  water()
  bed()
  sunbeams()
  const base = pixels.slice(),
    tracks = schoolTracks(schoolSize(commits))
  return (fraction) => {
    day = light
    pixels = buffer
    pixels.set(base)
    clock = tau * (fraction % 1)
    waterLight(clock)
    const group = pose(clock)
    for (const f of tracks[round(fraction * frames) % frames]) minnow(f)
    for (const f of group.sort((a, b) => a.z - b.z)) drawKoi(f)
    bubbles(clock)
    const out = new Uint8Array(W * H * 4)
    for (let i = 0; i < pixels.length; i++) {
      const c = pixels[i]
      out[4 * i] = c >> 16
      out[4 * i + 1] = c >> 8
      out[4 * i + 2] = c
      out[4 * i + 3] = 255
    }
    return { rgba: out, base }
  }
}

// Reuse a single colour lookup table so the stationary plants don't shimmer
// as different fish pass in front of them. Reserve 255 for transparent deltas.
function colorIndex(palette) {
  const rgb = new Uint8Array(65536 * 4)
  for (let i = 0; i < 65536; i++) {
    rgb[4 * i] = (i >> 11) * 8 + 4
    rgb[4 * i + 1] = ((i >> 5) & 63) * 4 + 2
    rgb[4 * i + 2] = (i & 31) * 8 + 4
    rgb[4 * i + 3] = 255
  }
  return applyPalette(rgb, palette)
}
const frames = 210
export function render(commits) {
  for (const light of [false, true]) {
    const draw = scene(commits, light),
      gif = GIFEncoder()
    const { rgba: first, base } = draw(0)
    const palette = quantize(first, 255),
      lookup = colorIndex(palette)
    const prev = new Uint8Array(W * H),
      out = new Uint8Array(W * H * 4),
      history = new Uint8Array(first.length)
    for (let f = 0; f < frames; f++) {
      const rgba = f ? draw(f / frames).rgba : first
      for (let i = 0; i < W * H; i++) {
        const k = i * 4
        const key = ((rgba[k] & 248) << 8) | ((rgba[k + 1] & 252) << 3) | (rgba[k + 2] >> 3)
        const next = lookup[key]
        const diff =
          abs(rgba[k] - history[k]) +
          abs(rgba[k + 1] - history[k + 1]) +
          abs(rgba[k + 2] - history[k + 2])
        // Always restore the original backdrop after a fish or its glow passes.
        const resting = base[i] === ((rgba[k] << 16) | (rgba[k + 1] << 8) | rgba[k + 2])
        const c = f && (next === prev[i] || (!resting && diff < 24)) ? 255 : next
        if (c !== 255) {
          history[k] = rgba[k]
          history[k + 1] = rgba[k + 1]
          history[k + 2] = rgba[k + 2]
          prev[i] = next
        }
        const dst = 2 * i + floor(i / W) * 2 * W
        out[dst] = out[dst + 1] = out[dst + 2 * W] = out[dst + 2 * W + 1] = c
      }
      gif.writeFrame(out, W * 2, H * 2, {
        palette: f ? undefined : [...palette, [0, 0, 0]],
        transparent: f > 0,
        transparentIndex: 255,
        dispose: 1,
        delay: 80,
      })
    }
    gif.finish()
    writeFileSync(light ? 'aquarium/day.gif' : 'aquarium/night.gif', gif.bytes())
  }
}
