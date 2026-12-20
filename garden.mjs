import gifenc from 'gifenc'
import { writeFileSync } from 'node:fs'

const { GIFEncoder, quantize, applyPalette } = gifenc
const W = 560,
  H = 260,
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
function pine(x, y, h, c) {
  line(x, y, x, y - h, c)
  for (let j = 2; j < h * 0.9; j++) {
    const w = j * between(0.07, 0.22)
    for (const dir of [-1, 1]) {
      const edge = x + w * dir * between(0.6, 1.1)
      line(x, y - h + j, edge, y - h + j + w * 0.65, c)
      line(x, y - h + j + 1, edge - dir, y - h + j + w * 0.65, c)
    }
  }
}

function landscape() {
  const sky = tint(
    [0x090d30, 0x282263, 0x734798, 0xf18a9a, 0xffc28e],
    [0x328dcc, 0x68cbe1, 0xa2e8e4, 0xffe6ad, 0xffbd83],
  )
  for (let y = 0; y <= 160; y++) {
    const k = min(3, floor(y / 40))
    for (let x = 0; x < W; x++)
      dot(x, y, mix(sky[k], sky[k + 1], clamp((y - k * 40 + between(-1.6, 1.6)) / 40)))
  }
  if (!day) {
    for (let i = 0; i < 1450; i++) {
      const x = rand() * W,
        y = 126 - x * 0.26 + between(-24, 24) + between(-15, 15)
      glow(x, y, between(2, 15), pick([0xe5a3ff, 0x51bafb, 0x5638af]), 0.052)
    }
    for (let i = 0; i < 600; i++) dot(rand() * W, rand() * 112, 0xffedea, between(0.15, 0.95))
  }
  const sun = tint(0xffefd0, 0xfffada)
  glow(438, 49, 80, 0xffce8a, 0.38)
  glow(438, 49, 35, sun, 0.45)
  for (let j = -18; j <= 18; j++)
    for (let i = -18; i <= 18; i++) {
      if (i * i + j * j <= 310 && (day || (i - 7) ** 2 + (j + 6) ** 2 > 257)) dot(438 + i, 49 + j, sun)
    }
  for (let i = 0; i < 27; i++) {
    const x = between(-30, W + 30),
      y = between(52, 126),
      w = between(10, 52)
    const col = tint(mix(0x71418e, 0xffacb7, (y - 52) / 88), 0xfff4d6)
    for (let k = 0; k < 15; k++) {
      const a = between(-1, 1),
        h = (1 - abs(a)) * between(1, w * 0.32)
      oval(x + a * w, y - h * 0.55, between(3, 15), h * 0.58 + 0.5, col, 0.62)
    }
    line(x - w, y + 2, x + w * 0.4, y + 2, col, 0.65)
  }
  for (let layer = 0; layer < 4; layer++) {
    const color = tint(
      [0x75468b, 0x443782, 0x24255f, 0x111737],
      [0x86afb5, 0x568ca2, 0x266b80, 0x16465b],
    )[layer]
    let noise = 0
    for (let x = 0; x < W; x++) {
      noise = noise * 0.95 + between(-1.3, 1.3)
      const ridge = round(
        95 +
          layer * 17 +
          (15 - layer * 3) * sin(x * 0.039 + layer * 7) +
          (8 - layer) * sin(x * 0.102 + layer * 5) +
          noise -
          23 * (abs(x - mid) / mid) ** 5,
      )
      const bottom = 158 + layer
      for (let y = ridge; y <= bottom; y++)
        dot(x, y, mix(color, tint(0xca81aa, 0xffedae), clamp((y - ridge) / 55) * 0.32))
      if (layer >= 2 && rand() < 0.55) pine(x, ridge + 4, between(6, layer === 2 ? 15 : 31), color)
    }
  }
  for (let y = 162; y < H; y++) {
    const d = y - 162
    for (let x = 0; x < W; x++) {
      const sx = min(W - 1, max(0, round(x + sin(d * 4) * 4 + between(-2, 2))))
      const sy = round(159 - d * 1.6 + between(-2, 2))
      dot(x, y, mix(pixels[sy * W + sx], tint(0x373893, 0x55c4cb), 0.48))
    }
    for (let i = 0; i < 16; i++) {
      const x = rand() * W
      line(x, y, x + between(1, 18), y, tint(0xee90d3, 0xfff8b8), rand() * 0.28)
    }
  }
  for (const side of [0, 1]) {
    const X = (d) => (side ? W - 1 - d : d)
    for (let d = 0; d < 85; d++) {
      const y = 185 - (d / 85) * 14 + sin(d * 0.25)
      line(X(d), y, X(d), 176 - d * 0.09, tint(0x0d1133, 0x0d3d4c))
      if (rand() < 0.25) pine(X(d), y - 3, between(15, 100) * (1 - d / 94), tint(0x0d1133, 0x0d3d4c))
    }
  }
}

function moss(x, y, w, h, colors) {
  oval(x, y, w, h, colors[0])
  for (let i = 0; i < w * h * 0.64; i++) {
    const t = between(-1, 1),
      r = sqrt(1 - t * t),
      v = between(-1, 1)
    const c =
      colors[
        min(colors.length - 1, floor(clamp(0.47 - v * 0.44 + between(-0.28, 0.28)) * colors.length))
      ]
    oval(x + t * w, y + v * r * h, between(0.4, 2.4), between(0.4, 1.6), c)
  }
}
const grass = () =>
  tint(
    [0x0a1630, 0x0c3442, 0x10605b, 0x2d9a74, 0x9dd873],
    [0x163b42, 0x216254, 0x419459, 0x8bc34a, 0xeaf877],
  )
function foreground() {
  const dark = tint(0x080c24, 0x10333b)
  for (let x = 0; x < W; x++) {
    const y =
      219 + sin(x * 0.037) * 3 + sin(x * 0.134) * 2 - 23 * (abs(x - mid) / mid) ** 4 + between(-2, 2)
    line(x, y, x, H, dark)
  }
  for (let i = 0; i < 210; i++) {
    const x = rand() * W,
      y = between(220, 265) - 25 * (abs(x - mid) / mid) ** 4
    moss(x, y, between(4, 17), between(2, 6), grass().slice(0, y < 230 ? 4 : 3))
  }
  for (let side = 0; side < 2; side++) {
    const X = (d) => (side ? W - 1 - d : d)
    for (let i = 0; i < 50; i++) {
      const x = rand() * 110,
        y = between(212, 270)
      const h = between(6, 37) * (1 - x / 140),
        dx = between(-18, 20)
      for (let j = 0; j < h; j++) {
        const w = sin((j / h) * Math.PI) * h * 0.11
        const u = X(x + (j / h) ** 2 * dx)
        line(u - w, y - j, u + w, y - j, dark)
        dot(u + w, y - j, grass()[2])
      }
    }
    // Overhanging branches
    for (let i = 0; i < 65; i++) {
      const x = rand() * 114
      const y = 37 * (1 - x / 100) ** 3 - between(0, 20)
      oval(X(x), y, between(8, 21), between(3, 10), dark)
      if (i % 3 === 0) {
        const len = between(8, 35)
        for (let j = 0; j < len; j++) {
          const u = X(x + 2 * sin(j * 0.26))
          dot(u, y + j, dark)
          if (j % 4 === 0) oval(u + pick([-2, 2]), y + j, 1.7, 2.2, dark)
        }
      }
    }
  }
}

const radius = 108,
  shoulder = 124
function dome(front) {
  for (let y = 16; y <= 221; y++) {
    const dy = min(0, y - shoulder)
    const w = sqrt(radius ** 2 - dy * dy)
    for (let x = -floor(w); x <= floor(w); x++) {
      const d = radius - Math.hypot(x, dy)
      const shine = tint(0x9ffbff, 0xffffee)
      if (!front) {
        const c = mix(tint(0x132257, 0x86edf2), tint(0x06bcaf, 0xffeb9c), clamp(y / 200))
        dot(mid + x, y, c, 0.3 + 0.44 * clamp(d / 30))
      } else {
        const angle = Math.atan2(-dy, x)
        const bright = y < shoulder ? sin(angle * 6 + 2) : sin(0.07 * y)
        if (d < 1.6) dot(mid + x, y, shine, 0.69 + 0.26 * bright)
        else if (d < 3.6) dot(mid + x, y, 0x163754, 0.53)
        else if (d < 14) dot(mid + x, y, shine, 0.26 * (1 - d / 14))
        if (
          d > 5 &&
          d < 8 + 3 * bright &&
          ((angle > 1.91 && angle < 2.78) || (angle > 0.62 && angle < 1.22))
        )
          dot(mid + x, y, shine, 0.52)
        if (d > 12 && d < 14 && angle > 2.12 && angle < 2.5) dot(mid + x, y, shine, 0.8)
        if (d > 5 && d < 8 && ((y > 129 && y < 168 && x < 0) || (y > 145 && y < 181 && x > 0)))
          dot(mid + x, y, shine, 0.55)
      }
    }
  }
  if (front) {
    for (const [x, y] of [
      [205, 47],
      [353, 45],
      [173, 132],
      [387, 112],
      [318, 23],
    ]) {
      glow(x, y, 13, 0xc3fffb, 0.8)
      star(x, y, 5, 0xffffff)
    }
  }
}

function pedestal() {
  oval(mid, 232, 133, 19, 0x050c21, 0.68)
  const brass = [0x27182b, 0x563044, 0x995240, 0xec9752, 0xffdd85, 0xfffac3]
  for (let j = 0; j <= 20; j++) {
    const w = j < 3 ? 110 + j : j < 14 ? 109 : 114
    const base = [0, 2, 4, 3, 1, 1, 3, 1, 0, 1, 1, 1, 0, 2, 1, 3, 4, 2, 1, 0, 0][j]
    for (let x = -w; x <= w; x++) {
      const y = 212 + j + 14 * sqrt(1 - (x / w) ** 2)
      const shine = cos(x * 0.058) + sin(x * 0.104) + cos(x * 0.19)
      const k = round(max(0, min(5, base + shine * 0.62)))
      line(mid + x, y, mid + x, y + 1, brass[k])
    }
  }
  for (let x = -99; x <= 99; x += 11) {
    const y = 222 + 14 * sqrt(1 - (x / 109) ** 2)
    star(mid + x, y, x % 33 === 0 ? 2 : 1, brass[4])
  }
  oval(mid, 236, 10, 9, brass[0])
  oval(mid, 236, 9, 8, brass[4])
  oval(mid, 236, 8, 7, brass[1])
  oval(mid, 236, 6, 6, 0x0c4052)
  oval(mid, 235, 5, 4, 0x1bcfbc)
  star(mid - 1, 234, 3, 0xffffff)
  glow(mid, 235, 16, 0x47ffe3, 0.46)
}

function branch(points, width) {
  for (const layer of [0, 1, 2, 3])
    for (let i = 1; i < points.length; i++) {
      const [x, y, r] = points[i - 1],
        [X, Y, R] = points[i]
      const n = Math.ceil(Math.hypot(X - x, Y - y) * 2)
      for (let j = 0; j <= n; j++) {
        const t = j / n,
          u = x + t * (X - x),
          v = y + t * (Y - y),
          b = (r + (R - r) * t) * width
        if (layer === 0) oval(u, v, b, b, 0x261834)
        if (layer === 1 && b > 1.2) oval(u + b * 0.24, v, b * 0.68, b * 0.76, 0x653047)
        if (layer === 2 && b > 2.1) oval(u + b * 0.61, v, b * 0.22, b * 0.62, 0xca6948)
        if (layer === 3 && b > 4) dot(u - b * 0.17 + sin(v * 0.24), v, 0x9c4844)
      }
    }
}
function lantern(x, y, h) {
  line(x, y, x, y + h, 0x372035)
  y += h
  glow(x, y, 19, 0xff772c, 0.62)
  oval(x, y, 4, 5, 0x592136)
  oval(x, y, 3, 4, 0xff8024)
  oval(x, y, 2, 3, 0xffed68)
  line(x, y - 2, x, y + 2, 0xfffee1)
  line(x - 4, y - 4, x + 4, y - 4, 0x512033)
  line(x - 2, y + 5, x + 2, y + 5, 0xffad39)
  line(x, y + 6, x, y + 8, 0xf46234)
  glow(x, y, 9, 0xffb521, 0.42)
}
function tree(commits) {
  const size = 1 - Math.exp(-commits / 55)
  const trunk = 0.81 + size * 0.48
  branch(
    [
      [245, 185, 3],
      [259, 176, 9],
      [265, 163, 10],
      [263, 152, 8],
      [255, 143, 7],
      [254, 133, 6],
      [264, 123, 5],
      [282, 114, 4],
      [291, 104, 4],
      [294, 86, 3],
      [287, 77, 2],
      [276, 69, 1],
    ],
    trunk,
  )
  branch(
    [
      [292, 92, 3],
      [306, 81, 3],
      [323, 77, 1],
      [336, 68, 0.5],
    ],
    trunk,
  )
  branch(
    [
      [262, 125, 4],
      [246, 122, 3],
      [233, 115, 2],
      [226, 101, 1],
    ],
    trunk,
  )
  branch(
    [
      [247, 122, 2],
      [233, 123, 2],
      [218, 120, 1],
      [212, 110, 1],
    ],
    trunk,
  )
  branch(
    [
      [260, 128, 3],
      [267, 112, 3],
      [262, 100, 2],
      [249, 91, 1],
    ],
    trunk,
  )
  branch(
    [
      [263, 149, 5],
      [277, 142, 4],
      [295, 141, 3],
      [308, 131, 3],
      [313, 119, 2],
      [333, 112, 1],
    ],
    trunk,
  )
  branch(
    [
      [305, 133, 2],
      [321, 132, 2],
      [340, 125, 1],
      [346, 117, 0.5],
    ],
    trunk,
  )
  for (let i = 0; i < 5; i++) {
    const x = between(220, 295)
    branch(
      [
        [265, 162, 5],
        [260 + (x - 260) * 0.45, 175 + rand() * 5, 3],
        [x, between(180, 188), 1],
      ],
      trunk,
    )
  }
  lantern(228, 121, 20)
  lantern(298, 139, 17)
  lantern(337, 125, 15)
  for (const [x, y] of [
    [225, 112],
    [207, 110],
    [253, 98],
    [348, 120],
    [329, 86],
    [320, 124],
  ]) {
    for (let j = 0; j < 3; j++) {
      const len = between(7, 22)
      for (let k = 0; k < len; k++) {
        const u = x + j * 3 + sin(k * 0.54)
        dot(u, y + k, 0x6f254d)
        if (rand() < 0.74) oval(u, y + k, 1, 1, pick([0xff90b1, 0xe73977, 0xab285d]))
      }
    }
  }
  const pink = tint(
    [0x451c50, 0x821f5b, 0xc32d71, 0xf64b85, 0xff8caa, 0xffc7ce, 0xffefe0],
    [0x702d53, 0xa83459, 0xee536b, 0xff8087, 0xffaca2, 0xffd5bd, 0xfffce4],
  )
  const crowns = [
    [219, 108, 19, 10],
    [240, 102, 24, 12],
    [252, 89, 16, 11],
    [280, 82, 18, 8],
    [270, 69, 26, 12],
    [291, 57, 23, 11],
    [312, 65, 21, 10],
    [326, 79, 21, 9],
    [339, 115, 21, 11],
    [316, 116, 17, 8],
  ]
  for (const [x, y, w, h] of crowns) {
    const s = 0.81 + size * 0.39
    for (let j = 0; j < 20; j++) {
      const a = between(-1, 1)
      const u = x + w * s * a,
        v = y + h * s * (0.9 - j * 0.083 + abs(a) * 0.38) + between(-2, 2)
      moss(
        u,
        v,
        between(4, 9) * s,
        between(2, 5) * s,
        pink.slice(j < 7 ? 0 : j < 14 ? 1 : 2, j < 7 ? 4 : j < 14 ? 5 : 7),
      )
    }
  }
  // Persistent new sprays, then individual highlights as the tree matures.
  for (let i = 0; i < min(commits, 2000); i++) {
    seed = 97117 + i * 32849
    const [x, y, w, h] = pick(crowns)
    const a = between(-1, 1),
      u = x + a * w,
      v = y - h * (1 - abs(a) * 0.5)
    if (i < 65) moss(u, v, between(3, 6), between(2, 4), pink.slice(2))
    else dot(u + between(-5, 5), v + between(-5, 14), pick(pink.slice(3)))
  }
}

function island(commits) {
  glow(268, 129, 111, tint(0xff8375, 0xffe786), 0.55)
  for (let i = 0; i < 64; i++) {
    const x = between(182, 378)
    pine(x, 200, between(22, 76) * (0.5 + abs(x - mid) / 180), pick([0x164254, 0x156262, 0x147572]))
  }
  oval(mid, 209, 107, 17, 0x0b2538)
  for (let x = 179; x <= 381; x++) {
    const y = 176 + (x - mid) * 0.11 + 16 * (abs(x - mid) / 102) ** 4 + sin(x * 0.21) * 2
    line(x, y, x, 210, pick([0x17223c, 0x1a2341, 0x192138]))
  }
  for (let j = 0; j < 54; j++) {
    const x = between(190, 371),
      y = between(182, 201) + 8 * (abs(x - mid) / 100) ** 3
    oval(x, y, between(4, 12), between(5, 10), pick([0x34304b, 0x23233f, 0x423249]))
  }
  tree(commits)
  seed = 798
  for (let j = 0; j < 72; j++) {
    const x = between(188, 372)
    const y =
      184 + sin(x * 0.12) * 3 + (x - mid) * 0.09 + 10 * (abs(x - mid) / 100) ** 3 + between(-3, 4)
    moss(x, y, between(4, 12), between(3, 8), grass())
  }
  for (let i = 0; i < 46; i++) {
    const x = between(192, 370),
      y = between(194, 214)
    if (abs(x - 304) > 20) moss(x, y, between(3, 10), between(2, 5), grass())
  }
  oval(298, 213, 45, 8, 0x087788)
  oval(302, 211, 36, 6, 0x13b3bb)
  for (let i = 0; i < 55; i++) {
    const x = between(269, 328),
      y = between(208, 217)
    line(x, y, x + between(1, 8), y, pick([0x48f9dc, 0x185d84, 0x0d899e]))
  }
  for (let i = 0; i < 19; i++) {
    const x = 294 + i
    line(x, 181 + sin(i * 0.28) * 2, x - 3, 211, pick([0x117d9c, 0x2dc2c8, 0x98ffe8, 0x41eeda]))
  }
  oval(300, 211, 13, 2, 0xcaffeb)
  for (const [x, y, r] of [
    [202, 183, 6],
    [212, 185, 4],
    [250, 207, 6],
    [241, 211, 3],
    [346, 190, 7],
    [358, 192, 4],
    [326, 214, 3],
  ]) {
    oval(x, y - r * 0.6, r * 0.27, r, 0xffdd9b)
    oval(x, y - r * 1.6, r, r * 0.75, 0x8a2547)
    oval(x, y - r * 1.8, r * 0.94, r * 0.57, 0xff5348)
    dot(x + 1, y - r * 2, 0xfff3c8)
    dot(x - 2, y - r * 1.7, 0xfff3c8)
  }
}

function animate(t, blooms) {
  seed = 1207
  const p = t * tau
  for (let i = 0; i < 38; i++) {
    const x = between(42, 514),
      y = between(8, 104)
    if (abs(x - mid) > 115 && !day) {
      const k = 0.5 + 0.5 * sin(p * 2 + i)
      glow(x, y, 6, 0xb3dbff, k * 0.7)
      if (k > 0.73) star(x, y, round(k * 3), 0xfffaff)
    }
  }
  if (!day && t < 0.24) {
    const x = 166 - t * 415,
      y = 12 + t * 210
    for (let i = 0; i < 35; i++)
      dot(x + i, y - i * 0.5, 0xffefcf, (1 - i / 35) * sin((t / 0.24) * Math.PI))
  }
  for (let i = 0; i < 80; i++) {
    const x = between(66, 494),
      y = between(163, 207)
    if (abs(x - mid) > 111) line(x, y, x + between(2, 12), y, 0xffdbac, 0.37 + 0.37 * sin(p * 2 + i))
  }
  for (let i = 0; i < 24; i++) {
    const v = (t * 4 + rand()) % 1
    const x = between(294, 312) - v * 3
    line(x, 184 + v * 24, x, 187 + v * 24, 0xe9fffa, 0.8)
  }
  glow(301, 210, 29, 0x70ffed, 0.5 + 0.12 * sin(p * 2))
  for (let i = 0; i < 12; i++) {
    const a = (t + i * 0.38) % 1,
      x = between(209, 344) + sin(a * 8 + i) * 12,
      y = between(69, 105) + a * 81
    oval(x, y, 1 + sin(a * 12 + i) * 0.76, 0.8, 0xffc7cf, sin(a * 3.14))
  }
  for (let i = 0; i < 89; i++) {
    const x = rand() * W + sin(p + i) * 7,
      y = between(111, 258) + cos(p + i * 4) * 6
    const k = 0.48 + 0.48 * sin(p * 2 + i * 34)
    glow(x, y, 9, 0xffcb32, k * 0.66)
    if (k > 0.35) oval(x, y, k * 0.86, k * 0.86, 0xfffb92, k)
    if (k > 0.93) star(x, y, 2, 0xffffba)
  }
  for (let i = 0; i < min(28, blooms); i++) {
    const x = [232, 333, 278, 216, 364, 322, 250][i % 7] + floor(i / 7) * 4
    const y = [167, 180, 175, 166, 182, 193, 169][i % 7] + floor(i / 7) * 7
    line(x, y, x - 1, y + 7, 0x76ce4e)
    glow(x, y, 18, 0xffae18, 0.78 + 0.2 * sin(p * 2 + i))
    for (let j = 0; j < 5; j++)
      oval(x + 4 * sin((j * tau) / 5), y - 4 * cos((j * tau) / 5), 2.6, 2.6, 0xffdc42)
    oval(x, y, 2, 2, 0xff8632)
    star(x, y, 3, 0xffffed)
    star(x + cos(p + i) * 4, y - 8 - sin(p + i) * 3, 2, 0xffed85)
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
export function render(commits, blooms) {
  for (day of [false, true]) {
    pixels = new Uint32Array(W * H)
    seed = 35281
    landscape()
    foreground()
    dome(false)
    seed = 1624
    island(commits)
    dome(true)
    pedestal()
    const base = pixels.slice(),
      gif = GIFEncoder()
    let palette, prev
    for (let f = 0; f < 60; f++) {
      pixels.set(base)
      animate(f / 60, blooms)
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
        delay: 100,
      })
      prev = index
    }
    gif.finish()
    writeFileSync(day ? 'day.gif' : 'night.gif', gif.bytes())
  }
}
