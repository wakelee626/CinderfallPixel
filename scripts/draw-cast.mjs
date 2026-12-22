// Offline indexed pixel painter. Local coordinates: across, height, forward.
// Each view gets its own depth pass, cloth occlusion and material highlights.
import { deflateSync } from "node:zlib";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const {
  abs,
  min,
  max,
  sin: S,
  cos: C,
  PI,
  sqrt,
  hypot,
  round: R,
  floor: F,
  ceil,
} = Math;
const TAU = PI * 2,
  N = 224,
  mid = 112,
  ground = 151;
const z = new Float32Array(N * N),
  shades = new Uint8Array(N * N),
  raster = new Uint8Array(N * N);
const [
  iron,
  brass,
  cloth,
  lining,
  skin,
  hair,
  leather,
  ivory,
  voids,
  magic,
  light,
  steel,
  rust,
  blood,
  jade,
] = Array.from({ length: 15 }, (_, i) => i);
let angle, sn, cs, zoom, lowX, lowY, highX, highY;
let palette;
function colors(dye, trim, face, locks, fire) {
  const base = [
    0x81828b,
    trim,
    dye,
    0x463745,
    face,
    locks,
    0x794332,
    0xd5bc95,
    0x262331,
    fire,
    0xffeacf,
    0xbcc4d0,
    0x91533c,
    0xb42723,
    0x536d56,
  ];
  palette = Buffer.alloc(768);
  palette.set([9, 6, 12], 3);
  for (let j = 0; j < 15; j++)
    for (let k = 0; k < 16; k++) {
      const a = base[j],
        r = 2 + j * 16 + k;
      const v = [
        0.055, 0.108, 0.16, 0.24, 0.32, 0.41, 0.5, 0.63, 0.77, 0.92, 1.06, 1.21,
        1.38, 1.54, 1.76, 2.13,
      ][k];
      for (let channel = 0; channel < 3; channel++) {
        const t = (a >> (16 - 8 * channel)) & 255;
        palette[3 * r + channel] = min(
          255,
          R(t * v + [6, 4, 10][channel] + max(0, k - 11) ** 2 * 4),
        );
      }
    }
}
const add = ([x, y, z], a = 0, b = 0, c = 0) => [x + a, y + b, z + c];
const mix = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
function project([x, h, d]) {
  const w = d * sn - x * cs;
  return [
    mid + zoom * (d * cs + x * sn),
    ground + zoom * (0.326 * w - 0.945 * h),
    zoom * (0.945 * w + 0.326 * h),
  ];
}
function start(dir, scale) {
  zoom = scale;
  angle = (dir * PI) / 4;
  sn = S(angle);
  cs = C(angle);
  lowX = lowY = N;
  highX = highY = 0;
  z.fill(-999);
  shades.fill(0);
}
function pixel(x, y, D, m, value) {
  const i = y * N + x;
  if (D < z[i]) return;
  z[i] = D;
  const pattern = (((x * 17 + y * 33 + x * y * 7) & 15) - 7) * 0.107;
  const k = F(value + pattern);
  shades[i] = 2 + m * 16 + max(0, min(15, k));
  lowX = min(lowX, x);
  highX = max(highX, x);
  lowY = min(lowY, y);
  highY = max(highY, y);
}
function lit(nx, ny, nz, m, v) {
  const d = -nx * 0.53 - ny * 0.74 + nz * 0.41;
  const metal = m === iron || m === brass || m === steel;
  let t = 3.3 + max(-0.3, d) * 6.5 + v;
  if (metal)
    t += max(0, 1 - abs(d - 0.72) * 6.5) * 6 + max(0, 0.34 - nz) * 9 - 1.2;
  if (m === magic || m === light) t += 4.2;
  if (nx > 0.58 && nz < 0.68) t += metal ? 4 : 2;
  return t;
}
// Tapered strokes with a rounded cross-section. Drawn into one depth buffer.
function limb(A, B, r, s, m, v = 0) {
  let [a, b, c] = project(A),
    [u, w, h] = project(B);
  r *= zoom;
  s *= zoom;
  let dx = u - a,
    dy = w - b,
    dz = h - c,
    d = dx * dx + dy * dy,
    k = max(r, s) + 0.5;
  let x0 = F(min(a, u) - k),
    x1 = ceil(max(a, u) + k),
    y0 = F(min(b, w) - k),
    y1 = ceil(max(b, w) + k);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const t =
        d < 0.001
          ? dz > 0
            ? 1
            : 0
          : max(0, min(1, ((x - a) * dx + (y - b) * dy) / d));
      let rad = max(0.59, r + (s - r) * t),
        i = x - a - dx * t,
        j = y - b - dy * t;
      const q = rad * rad - i * i - j * j;
      if (q < 0) continue;
      const root = sqrt(q);
      let nx = i / rad,
        ny = j / rad,
        nz = root / rad;
      if (t > 0 && t < 1 && d > 0) {
        const slope = dz / sqrt(d + dz * dz);
        nx -= (dx / sqrt(d)) * slope * nz;
        ny -= (dy / sqrt(d)) * slope * nz;
        nz *= sqrt(1 - slope * slope);
      }
      pixel(x, y, c + dz * t + root, m, lit(nx, ny, nz, m, v));
    }
}
const line = (A, B, r, m, v = 0) => limb(A, B, r, r, m, v);
const point = (A, r, m, v = 0) => line(A, A, r, m, v);
function chain(path, r, m, v = 0, end = r) {
  for (let j = 1; j < path.length; j++)
    limb(
      path[j - 1],
      path[j],
      r + ((end - r) * (j - 1)) / (path.length - 1),
      r + ((end - r) * j) / (path.length - 1),
      m,
      v,
    );
}
function tri(A, B, D, m, v = 0) {
  let [x, y, h] = project(A),
    [u, w, b] = project(B),
    [i, j, k] = project(D);
  let a = u - x,
    c = w - y,
    e = i - x,
    g = j - y,
    det = a * g - e * c;
  if (abs(det) < 0.01) return;
  const X = c * (k - h) - g * (b - h),
    Y = e * (b - h) - a * (k - h),
    l = Math.sign(det) / hypot(X, Y, det);
  const shade = lit(X * l, Y * l, det * l, m, v);
  const left = F(min(x, u, i)),
    right = ceil(max(x, u, i)),
    bottom = ceil(max(y, w, j));
  for (let q = F(min(y, w, j)); q <= bottom; q++)
    for (let p = left; p <= right; p++) {
      let t = ((p - x) * g - (q - y) * e) / det,
        r = (a * (q - y) - c * (p - x)) / det;
      if (t >= -0.005 && r >= -0.005 && r + t <= 1.005)
        pixel(p, q, h + (b - h) * t + (k - h) * r, m, shade);
    }
}
function panel(A, B, C, D, m, v = 0) {
  tri(A, B, C, m, v);
  tri(A, C, D, m, v);
}
function loop(at, x, y, d, m, r = 0.65, v = 1) {
  const pts = [];
  for (let j = 0; j <= 24; j++) {
    let a = (j * TAU) / 24;
    pts.push(add(at, x * C(a), y * S(a), d * S(a)));
  }
  chain(pts, r, m, v);
}
// Tailored volume, elliptical sections from [center,width,depth]. Fluting follows the local body.
function shell(sections, m, v = 0, fold = 0) {
  let last;
  for (let [o, x, d] of sections) {
    let pts = [];
    for (let j = 0; j <= 20; j++) {
      let a = (TAU * j) / 20,
        p = 1 + (j % 2 ? fold : 0);
      pts.push(add(o, x * C(a) * p, 0, d * S(a) * p));
      if (last && j) panel(last[j - 1], last[j], pts[j], pts[j - 1], m, v);
    }
    last = pts;
  }
}
function finish() {
  if (lowX < 2 || lowY < 2 || highX > N - 3 || highY > N - 3)
    throw Error("frame overrun " + [lowX, lowY, highX, highY]);
  let w = highX - lowX + 3,
    h = highY - lowY + 3,
    bytes = Buffer.alloc(w * h);
  for (let y = lowY - 1; y <= highY + 1; y++)
    for (let x = lowX - 1; x <= highX + 1; x++) {
      let i = y * N + x,
        c = shades[i];
      if (!c) {
        if (shades[i + 1] || shades[i - 1] || shades[i - N] || shades[i + N])
          c = 1;
      } else {
        const rim = max(z[i - 1], z[i + 1], z[i - N], z[i + N]) - z[i];
        if (rim > 2.8) c -= min((c - 2) % 16, rim > 6 ? 4 : 2);
      }
      bytes[(y - lowY + 1) * w + x - lowX + 1] = c;
    }
  return { w, h, bytes, dx: lowX - mid - 1, dy: lowY - ground - 1 };
}
const table = Array.from({ length: 256 }, (_, n) => {
  for (let j = 0; j < 8; j++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
  return n;
});
const num = (n) => {
  let b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
};
function chunk(tag, data) {
  let bytes = Buffer.concat([Buffer.from(tag), data]),
    crc = -1;
  for (let v of bytes) crc = table[(crc ^ v) & 255] ^ (crc >>> 8);
  return Buffer.concat([num(data.length), bytes, num(~crc)]);
}
function png(w, h, data) {
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk(
      "IHDR",
      Buffer.concat([num(w), num(h), Buffer.from([8, 3, 0, 0, 0])]),
    ),
    chunk("PLTE", palette),
    chunk("tRNS", Buffer.from([0])),
    chunk("IDAT", deflateSync(data, { level: 7 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Each costume owns its palette, build, stride, skirt, cloak and timing.
// width / stride / stoop / robe hem / cloak / torso rotation / step / release path.
const costumes = [
  [
    0x8b1422,
    0xc7954b,
    0xbd8366,
    0x392322,
    0xff7121,
    10,
    12,
    3,
    29,
    51,
    0.64,
    7,
    "edge",
  ],
  [
    0x284f39,
    0xaf7e44,
    0xd3966b,
    0x8d5227,
    0xbcdf8f,
    7.6,
    14,
    5,
    34,
    42,
    -0.68,
    4,
    "yew",
  ],
  [
    0x562f61,
    0xd39c55,
    0xb37656,
    0xaea393,
    0xff5c0c,
    8.8,
    9,
    7,
    6,
    54,
    0.34,
    2,
    "flame",
  ],
  [
    0x3c375a,
    0x9b8061,
    0xb07850,
    0x291d1c,
    0xaf90ee,
    8.3,
    16,
    12,
    33,
    26,
    0.88,
    12,
    "stab",
  ],
  [
    0xc2b79c,
    0xeeb349,
    0x79472f,
    0x2e211c,
    0xffdd98,
    11,
    10,
    2,
    22,
    53,
    0.38,
    6,
    "wall",
  ],
  [
    0x6a2427,
    0xa8733e,
    0xd78c69,
    0x9f4e2b,
    0xffc66f,
    8.3,
    12,
    4,
    30,
    33,
    -0.55,
    3,
    "bolt",
  ],
  [
    0x1e4948,
    0x9e8d65,
    0xa49981,
    0x302525,
    0x57f1e6,
    7.8,
    10,
    8,
    4,
    62,
    0.91,
    6,
    "reap",
  ],
  [
    0xa75821,
    0xb48246,
    0xab6a47,
    0x42281a,
    0xffb950,
    9.2,
    11,
    2,
    13,
    25,
    0.57,
    8,
    "palm",
  ],
  [
    0x643323,
    0xab7037,
    0x844a32,
    0x251d1b,
    0xff8726,
    11,
    11,
    6,
    19,
    0,
    0.74,
    7,
    "hew",
  ],
  [
    0x44572e,
    0xa28a53,
    0xb77855,
    0x654128,
    0x9fce56,
    8.2,
    9,
    4,
    9,
    57,
    0.39,
    3,
    "roots",
  ],
  [
    0x97241b,
    0xdfa345,
    0xaf7252,
    0x877764,
    0xff6521,
    9.4,
    9,
    3,
    4,
    55,
    0.27,
    3,
    "swing",
  ],
  [
    0x324973,
    0x95c8df,
    0xe3b395,
    0xc3bdac,
    0x4acfff,
    7.6,
    10,
    0,
    6,
    59,
    -0.32,
    2,
    "rime",
  ],
  [
    0x9a5c1c,
    0xc99748,
    0xa4684b,
    0x443024,
    0xf42624,
    9.2,
    13,
    6,
    26,
    34,
    0.97,
    9,
    "draw",
  ],
  [
    0x841229,
    0xd4a04f,
    0xd99674,
    0x58302c,
    0xff3624,
    7.7,
    8,
    1,
    3,
    59,
    -0.18,
    1,
    "relic",
  ],
  [
    0x39234d,
    0x946e68,
    0xba948a,
    0x241e24,
    0xc354ff,
    7.8,
    11,
    11,
    18,
    36,
    0.52,
    9,
    "hex",
  ],
  [
    0x6c4930,
    0xe1b461,
    0xc08a64,
    0xc0b4a1,
    0xfeda85,
    8.9,
    8,
    8,
    6,
    47,
    0.22,
    2,
    "read",
  ],
  [
    0x5d1b20,
    0xb98954,
    0x89543d,
    0x302520,
    0xff9e41,
    11.4,
    9,
    5,
    24,
    52,
    -0.63,
    6,
    "maul",
  ],
  [
    0x265249,
    0xb99a61,
    0xc98568,
    0xc8bda9,
    0x84eec6,
    7.5,
    17,
    7,
    32,
    22,
    -0.89,
    6,
    "wind",
  ],
  [
    0x921e13,
    0xe2a748,
    0xc08151,
    0x513429,
    0xff6510,
    10,
    13,
    2,
    27,
    55,
    0.76,
    8,
    "sun",
  ],
  [
    0x282439,
    0x9d937e,
    0xa3684b,
    0x28232d,
    0xb8a8eb,
    8.5,
    15,
    10,
    30,
    32,
    1.08,
    11,
    "talon",
  ],
  [
    0x234047,
    0xb89260,
    0xb47f63,
    0x26262c,
    0x29ded0,
    7.5,
    10,
    3,
    8,
    52,
    -0.7,
    5,
    "soul",
  ],
  [
    0x811627,
    0xdca650,
    0xb47f61,
    0xd2bf9e,
    0xffdf80,
    10.4,
    9,
    1,
    18,
    60,
    0.45,
    5,
    "royal",
  ],
];
// Evaluate half steps on the original rig before rasterizing each view.
export function samplePose(values, j) {
  const k = F(j);
  const a = values[k],
    b = values[k + 1] ?? 0;
  return a + (b - a) * (j - k);
}
function phase(f, i) {
  const walk = f < 8,
    j = f - 8,
    atk = j >= 0 && j < 8;
  const u = atk ? samplePose([0.17, 0.69, 1, 0.28, 0, 0, 0, 0], j) : 0;
  const p = atk ? samplePose([0, 0, 0.09, 0.78, 1, 0.83, 0.42, 0.13], j) : 0;
  const a = (f * PI) / 4 + (walk ? i * 0.251 : 0);
  return {
    walk,
    atk,
    j,
    u,
    p,
    a,
    step: walk ? S(a) : 0,
    pace: walk ? C(a) : 0,
  };
}
function tuft(A, B, r, m, v = 0) {
  limb(A, B, r, 0.34, m, v);
  let v1 = add(A, -r * 0.45, 0.2, 0.35);
  limb(v1, add(B, 0.2, 0, 0.2), r * 0.38, 0.2, m, v + 1);
}
function sparks(o, a, n = 7, fire = magic) {
  for (let k = 0; k < n; k++) {
    let H = (k * 7 + R(a * 2) + 40) % 13,
      q = k * 2.4 + a;
    tuft(
      add(o, 3 * S(q), H * 0.5, 3 * C(q)),
      add(o, 4 * S(q + 0.7), H + 4, 4 * C(q + 0.2)),
      1.5,
      fire,
    );
  }
  point(o, 2.7, light);
}
const actions = JSON.parse(fs.readFileSync("src/data/motion.json"));
function person(i, f, grips) {
  const [
    dye,
    trim,
    face,
    locks,
    fire,
    b,
    stride,
    bend,
    hem,
    cape,
    turn,
    reach,
    motion,
  ] = costumes[i];
  const { walk, atk, j, a, step, pace } = phase(f, i);
  const m = actions[i],
    u = atk ? samplePose(m.pull, j) / 100 : 0,
    p = atk ? samplePose(m.drive, j) / 100 : 0;
  const follow = atk ? samplePose([0, 0, 0, 0, 0.76, 1, 0.46, 0.06], j) : 0;
  const armor = [0, 4, 16, 18, 21].includes(i),
    robe = hem < 15,
    hood = [1, 2, 6, 13, 19].includes(i),
    bare = [7, 8, 14].includes(i);
  const broad = [4, 8, 16, 21].includes(i),
    thin = [1, 5, 9, 11, 13, 17, 20].includes(i);
  const main = armor
    ? i === 18
      ? brass
      : iron
    : bare
      ? skin
      : robe
        ? cloth
        : leather;
  const float = i === 6 || i === 11 || i === 20;
  const sway = walk ? R(2 * step) : 1.2 * S(i) * p;
  const lift = walk ? 1.9 * abs(pace) : f === 17 ? 1 : 0;
  const down = bend * 0.36 + u * m.load + p * m.dip + follow * 1.3;
  const pivot = p * (reach + m.lunge) - u * (2 + m.load * 0.45) - follow * 1.6;
  const hip = [sway, 39 + lift * 0.64 - down, pivot * 0.43];
  const twist =
    turn * (walk ? 0.34 * step : atk ? u - 0.7 * p : 0.12) +
    m.turn * (p + 0.4 * follow - u) * 0.52;
  const torso = [sway + twist * 2, 61 + lift - down, pivot + bend];
  const T = (x, y, d) =>
    add(torso, x * C(twist) - d * S(twist), y, d * C(twist) + x * S(twist));
  const H = add(torso, 0, 11, 1 + bend * 0.22);
  const P = (x, y, d) => add(H, x, y, d);
  const legs = [];
  for (let side of [-1, 1]) {
    let z =
        side *
        (step * stride +
          3 +
          p * (3 + reach * 0.35) +
          (side > 0 ? p * m.lunge + follow * 4 : 0)),
      rise = walk
        ? max(0, -side * pace) * (float ? 4 : 7)
        : side > 0
          ? u * 3
          : follow * 2;
    let ankle = [side * (5.4 + bend * 0.18 + p * 2), 4 + rise, z];
    let knee = add(
      mix(ankle, hip, 0.53),
      side * 2.3,
      down * 0.29,
      3 + rise * 0.86 + down,
    );
    let top = add(hip, side * 4, 0, 0);
    limb(top, knee, 4.5, 3.1, armor ? iron : lining);
    limb(knee, ankle, 3.25, 2.2, armor ? iron : leather);
    let toe = add(ankle, side * 1.2, -1.5, 5);
    limb(add(ankle, 0, -1, -1), toe, 2.6, 2.1, armor ? iron : leather);
    line(add(ankle, 0, -2.6, -2), add(toe, 0, -0.9, 1), 1.6, voids);
    for (let t of [0.28, 0.73])
      point(
        mix(knee, ankle, t),
        t === 0.28 ? 3.45 : 2.8,
        armor ? iron : leather,
        1,
      );
    if (armor) {
      point(add(knee, 0, 0, 1), 3.6, iron);
      line(add(knee, 0, -2, 3.3), add(ankle, 0, 1, 2.35), 0.72, steel);
      for (let q = 0; q < 3; q++)
        line(
          add(toe, -2, q * 0.5, -q * 1.7),
          add(toe, 2, q * 0.5, -q * 1.7),
          0.66,
          steel,
        );
    }
    legs.push(ankle);
  }
  const tail = walk ? 12 : 4 + 8 * p;
  // Woven mantle and separate front skirt panels.
  if (cape > 0) {
    let prev;
    for (let q = -8; q <= 8; q++) {
      const k = q / 8,
        rip = (q % 2) * 1.8,
        flow = S(a + k * 3),
        s = 1 - abs(k);
      const path = [
        T(k * b, -1, -4),
        add(hip, k * (b + 3), 6, -8 + 2 * abs(k) + rip),
        add(
          hip,
          k * (b + 6) + flow,
          (42 - cape) * 0.48 - 3,
          -9 - tail * 0.55 + 2 * rip + flow,
        ),
        T(
          k * (b + 9) + 4 * S(a + 0.4) + turn * p * 9,
          -cape + abs(k) * 5 + 2 * flow + tail * 0.43 + (q % 3) * 0.7,
          -9 - tail + flow * 3 + 2 * rip,
        ),
      ];
      if (cape < 30) {
        path[1] = T(k * b, -6, -7);
        path[2] = T(k * (b + 3), -12, -10 + rip);
      }
      if (prev) {
        for (let n = 0; n < 3; n++)
          panel(
            prev[n],
            path[n],
            path[n + 1],
            prev[n + 1],
            cloth,
            (q % 2 ? 0.2 : -1.6) - 1,
          );
        if (![14, 19, 3].includes(i)) {
          line(prev[3], path[3], 0.78, brass);
          // Follow the moving hem rather than drawing a fixed stripe across the cape.
          const edge = (p, t) => add(mix(p[3], p[2], t), 0, 0, -0.55);
          line(edge(prev, 0.2), edge(path, 0.2), 0.55, lining);
          if (q % 4 === 0) point(edge(path, 0.12), 0.91, brass, 2);
        }
      }
      if (q === -8 || q === 8) chain(path, 0.8, i === 21 ? ivory : brass);
      prev = path;
    }
  }
  // Lamellar waist, fitted cuirass and collar.
  let end = add(hip, 0, hem - 39 + lift + 2 * abs(step), 0);
  shell(
    [
      [end, b + 2 + abs(step) * 2, 7 + abs(step) * stride * 0.55],
      [hip, b * 0.9, 6.5],
      [T(0, -13, 0), b * 0.74, 5],
    ],
    armor ? lining : cloth,
    -0.6,
    0.12,
  );
  for (let side of [-1, 1]) {
    const h = add(hip, side * 1, 0, 7),
      toe = add(end, side * (b * 0.55), 0, 8 + abs(step) * stride * 0.55);
    panel(
      h,
      add(h, side * 6, 0, -2),
      add(toe, side * 3, 1, -1),
      add(toe, -side * 2, -1, 0),
      i === 8 ? leather : cloth,
    );
    line(h, add(toe, -side * 2, -1, 0), 0.64, brass);
    if (armor)
      for (let k = 0; k < 3; k++)
        limb(
          add(hip, side * 7, -k * 2.8, 0),
          add(hip, side * 9, -2 - k * 2.8, 2.5),
          2.7,
          2.1,
          iron,
          1,
        );
  }
  shell(
    [
      [hip, b * 0.8, 5],
      [T(0, -12, 0), b * 0.78, 5.5],
      [T(0, -4, 0), b, 6.4],
      [T(0, 0, 0), b, 5.1],
      [T(0, 2, 0), 4, 4],
    ],
    main,
    0,
    armor ? 0 : 0.055,
  );
  line(T(0, 0, 0), P(0, -3, 0), 3.1, skin);
  if (armor) {
    for (let q = 1; q <= 4; q++)
      for (let s of [-1, 1])
        line(
          T(0, -7 - 2.2 * q, 6.1),
          T(s * 6, -5 - 2.2 * q, 4),
          0.86,
          q === 1 ? brass : iron,
          1,
        );
    for (let s of [-1, 1])
      limb(T(s * 2, -4, 4.4), T(s * 6, -3, 3.3), 3.3, 2.45, main, 1);
    line(T(0, -1, 7), T(0, -10, 7), 0.75, brass);
  } else {
    line(T(-b * 0.65, 0, 4), T(5, -15, 5), 1.42, leather);
    for (let k = 0; k < 5; k++)
      point(T(-b * 0.6 + 2.3 * k, -2.8 * k, 6.4), 0.66, brass);
    if (i === 8)
      panel(T(-4, 1, 6), T(4, 1, 6), T(6, -20, 7), T(-6, -20, 7), leather, 1);
  }
  // Faceted enamel clasp, picked out in the class spell colour.
  if (armor || cape > 0) {
    const clasp = T(armor ? 0 : -3, -4, 7.2);
    point(clasp, 2.38, brass, 1);
    point(add(clasp, 0, 0, 1.2), 1.72, magic, 2);
    point(add(clasp, -0.55, 0.65, 2.65), 0.72, light, 3);
  }
  for (let y of [-16, -18]) loop(T(0, y, 0), b * 0.89, 0, 6.2, leather, 1);
  line(T(-2, -17, 6.7), T(2, -17, 6.7), 1.5, brass);
  point(T(-b, -18, 2), 3, leather);
  if (i === 7 || i === 14 || i === 21)
    for (let k = -6; k <= 6; k++)
      point(
        T(k, -10 + abs(k) * 1.18, 7 - abs(k) * 0.21),
        i === 7 ? 1.55 : 0.95,
        i === 7 ? leather : brass,
      );
  for (let s of [-1, 1]) {
    const A = T(s * b, 0, 0);
    point(A, broad ? 5.4 : 4, main);
    if (armor) {
      for (let q = 0; q < 3; q++) {
        let U = add(A, s * q, -q * 2, 0);
        shell(
          [
            [add(U, 0, -1, 0), 5.8 - q * 0.38, 6],
            [add(U, 0, 3, 0), 4, 4.2],
            [add(U, 0, 5, 0), 1, 1],
          ],
          main,
        );
        loop(
          add(U, 0, -1, 0),
          5.6 - q * 0.36,
          0,
          5.9,
          q === 0 ? brass : steel,
          0.78,
        );
      }
    }
    if (armor) {
      for (const d of [-1, 1]) point(add(A, s * 4, 1, d * 3.9), 0.96, brass, 2);
    }
    if ([9, 11, 19, 21].includes(i))
      for (let k = 0; k < 18; k++) {
        let U = add(A, s * ((k % 4) - 2), 2, (k % 7) - 3);
        tuft(
          U,
          add(U, s * (3 + S(k) * 3), -5 - 3 * C(k), S(k) * 3),
          1.65,
          i === 19 ? voids : i === 9 ? hair : ivory,
          k % 3,
        );
      }
  }
  // Face planes, brows, locks, coif and headgear
  const helm = [0, 16, 18].includes(i);
  limb(
    P(0, 1, 0),
    P(0, -3, 1.5),
    5.3,
    3.6,
    helm ? main : i === 6 ? ivory : skin,
  );
  if (!helm) {
    for (let d of [-1, 1]) {
      line(P(d * 0.9, 0.4, 5.1), P(d * 3.8, 0.9, 4), 0.85, hair);
      line(
        P(d * 1, -0.7, 5.15),
        P(d * 3, -0.55, 4.55),
        i === 6 ? 1.5 : 0.65,
        voids,
      );
      point(P(d * 2, -0.5, 5.35), 0.59, i === 6 ? magic : ivory);
    }
    limb(P(0, 1, 5), P(0, -2, 5.8), 0.62, 0.94, i === 6 ? voids : skin, 2);
    line(P(-1.7, -3.2, 4.8), P(1.7, -3.2, 4.8), 0.64, lining);
  }
  if (![4, 7, 8].includes(i)) {
    point(P(0, 2, -1), 5.62, helm ? main : hood ? cloth : hair);
    for (let s of [-1, 1])
      for (let k = 0; k < 5; k++) {
        let start = P(s * (3 + k * 0.5), 2, 2 - k * 1.35);
        let L = helm ? 7 : thin || i === 14 ? 16 : 11;
        tuft(
          start,
          P(s * (5 + k * 0.5), 3 - L + S(k) * 2, 2 - k * 1.65 - tail * 0.25),
          2.1,
          helm ? main : hood ? cloth : hair,
          (k % 3) - 1,
        );
      }
  }
  if (hood) {
    shell(
      [
        [P(0, -5, -2), 7, 5],
        [P(0, 3, -1), 6.9, 6.2],
        [P(0, 7, -2.6), 3, 3],
        [P(0, 8, -4), 1, 1],
      ],
      cloth,
    );
    for (let s of [-1, 1])
      chain(
        [
          P(0, 5, 4.5),
          P(s * 4, 3, 4.8),
          P(s * 5.3, -1, 3.8),
          P(s * 4.3, -6, 5),
          T(0, -2, 7),
        ],
        0.8,
        brass,
      );
  }
  if (helm) {
    shell(
      [
        [P(0, -6, 0.8), 5.1, 5.5],
        [P(0, 2, 0), 6, 6.1],
        [P(0, 5, -0.5), 4.6, 5],
        [P(0, 7, -1), 1, 1],
      ],
      main,
    );
    for (let s of [-1, 1]) {
      line(P(0, 0, 6.9), P(5 * s, 0.5, 4), 1, voids);
      line(P(0, 2, 6.7), P(5 * s, 2.3, 4), 0.76, brass);
      for (let k = 1; k < 4; k++)
        line(
          P(k * s, -2, 6.7 - 0.28 * k),
          P(k * s, -4.7, 6.4 - 0.32 * k),
          0.56,
          voids,
        );
    }
    line(P(0, 6, 1), P(0, 1.5, 6.7), 0.74, steel);
    if (!i)
      for (let k = 0; k < 7; k++)
        chain(
          [
            P(0, 6, 0),
            P(0, 12, k * 0.5),
            P(S(k), 14, -6),
            P(S(k) * 2, 9 + k * 0.42, -14),
            P(S(a) * 3, 4 + k, -19 - tail * 0.55),
          ],
          1.5,
          blood,
          (k % 4) - 1,
          0.5,
        );
    if (i === 16)
      for (let q = 0; q < 8; q++)
        tuft(
          P(5 * C((q * PI) / 4), 4, 5 * S((q * PI) / 4)),
          P(9 * C((q * PI) / 4), 10, 9 * S((q * PI) / 4)),
          1.5,
          steel,
        );
    if (i === 18)
      for (let d of [-1, 1])
        for (let k = 0; k < 5; k++)
          tuft(
            P(d * 5, k - 2, 0),
            P(d * (9 + k * 0.7), 3 + k * 2, -10 + k),
            1.45,
            brass,
            k % 2,
          );
  }
  if ([2, 4, 12, 15, 21].includes(i))
    for (let k = -4; k <= 4; k++)
      tuft(
        P(k, -2, 3.7 - abs(k) * 0.32),
        P(k * 0.67, -(i === 4 ? 8 : 14) + abs(k) * 0.86, 5),
        1.44,
        hair,
        k % 3,
      );
  if (i === 3 || i === 19) {
    limb(P(-3, -3, 4), P(3, -3, 4), 2.35, 2.3, cloth);
    for (let n = 0; n < 2; n++)
      chain(
        [
          P(-4, -4, 0),
          P(-9, -6, -7),
          P(-11, -8 + S(a) * 3, -15),
          P(-13, -10 + n * 4, -22 - tail),
        ],
        1.74,
        cloth,
        n,
        0.5,
      );
  }
  if (i === 5 || i === 12) {
    shell(
      [
        [P(0, 2, 0), 6, 6],
        [P(0, 9, -1), 5, 5],
        [P(0, 10, -1), 0.1, 0.1],
      ],
      i === 5 ? leather : cloth,
    );
    loop(P(0, 4, 0), 6, 0, 6, brass);
    for (let k = 1; k <= 5; k++) loop(P(0, 3, 0), 5 + k, 0, 5 + k, leather, 1);
    if (i === 5) {
      chain([P(-9, 3, 3), P(-7, 7, 0), P(0, 5, 8), P(8, 7, 1)], 1.5, leather);
      tuft(P(-5, 6, 0), P(-13, 13, -13), 2.2, blood);
    }
  }
  if (i === 9 || i === 20)
    for (let s of [-1, 1]) {
      chain(
        [P(s * 4, 3, 0), P(s * 10, 8, 0), P(s * 15, 12, -2), P(s * 14, 17, -5)],
        2.1,
        ivory,
        0,
        0.5,
      );
      if (i === 9)
        for (let n = 0; n < 3; n++)
          tuft(
            P(s * (6 + n * 3), 5 + n * 3, -1),
            P(s * (8 + n * 2), 11 + n * 3, 1),
            1.1,
            ivory,
          );
    }
  if (i === 10) {
    shell(
      [
        [P(0, 3, 0), 6.4, 6.4],
        [P(0, 11, 0), 7.3, 5],
        [P(0, 18, 0), 0.1, 0.1],
      ],
      cloth,
    );
    for (let d of [-1, 1])
      chain([P(0, 4, 7), P(d * 6, 7, 4), P(0, 18, 0)], 1, brass);
    point(P(0, 9, 6), 1.6, blood);
  }
  if (i === 11 || i === 21) {
    loop(P(0, 4, 0), 6, 0, 6, brass, 1.3);
    for (let k = 0; k < 10; k++) {
      let t = (k * PI) / 5;
      tuft(
        P(6 * C(t), 4, 6 * S(t)),
        P(8 * C(t), i === 11 ? 10 + 4 * C(3 * t) : 9 + 2 * C(5 * t), 8 * S(t)),
        1.65,
        i === 11 ? magic : brass,
      );
    }
  }
  if (i === 13) {
    loop(P(0, 2, -5), 12, 12, 0, brass);
    for (let k = 0; k < 14; k++)
      tuft(
        P(12 * C(k * 0.45), 2 + 12 * S(k * 0.45), -5),
        P(16 * C(k * 0.45), 2 + 16 * S(k * 0.45), -5),
        1,
        brass,
      );
  }
  if (i === 14) point(P(0, 2, 5.4), 1, magic);
  if (i === 15)
    for (let d of [-1, 1]) loop(P(d * 2.3, -1, 5.4), 2, 1.7, 0, brass, 0.49);
  if (i === 17)
    chain(
      [
        P(0, 5, -2),
        P(0, 10, -7),
        P(0, 8, -14),
        P(S(a) * 4, 2, -20),
        P(S(a + 0.8) * 6, -5, -24 - tail * 0.6),
      ],
      3.3,
      hair,
      1,
      0.6,
    );

  function arm(d, hand, offset = 0) {
    if (grips) {
      const [x, y] = project(hand);
      grips[d < 0 ? 0 : 1] = [x - mid, y - ground];
    }
    const shoulder = T(b * d, -1, 0);
    let E = add(
      mix(shoulder, hand, 0.48),
      d * (3 + u),
      -max(1, 10 - hypot(hand[1] - shoulder[1], hand[2] - shoulder[2]) * 0.38) +
        offset,
      -3,
    );
    limb(shoulder, E, 3.45, 2.53, main);
    limb(E, hand, 3.16, 1.85, armor ? iron : leather);
    for (let t of [0.18, 0.75])
      point(
        mix(E, hand, t),
        t === 0.18 ? 3.16 : 2.48,
        armor ? steel : brass,
        -1,
      );
    point(hand, 2.3, armor ? iron : skin);
    for (let k = -1; k <= 1; k++)
      point(add(hand, d, k * 0.95, 1.1), 0.87, armor ? steel : skin, 1);
  }
  const grip = (s, y, d) => add(torso, s, y, d);
  const free = grip(10, -20 + 5 * abs(step) + p * 8, 6 - step * 9 + u * 8);
  let A = grip(-9, -17 + abs(step) * 5, 8 + step * 8);
  function sword(o, theta, yaw, L, m, flame = 0, width = 2.3) {
    const h = C(theta),
      r = S(theta);
    const at = (t, k = 0) =>
      add(o, (t * h - k * r) * S(yaw), t * r + k * h, (t * h - k * r) * C(yaw));
    line(at(-6), at(3), 1.2, leather);
    point(at(-6), 1.6, brass);
    line(at(3, -5), at(3, 5), 0.95, brass);
    const root = at(4),
      tip = at(L);
    for (let d of [-1, 1]) {
      let V = at(4, d * width),
        U = at(L - 6, d * width * 0.58);
      panel(root, V, U, at(L - 6), m, d < 0 ? -1 : 2);
      tri(at(L - 6), U, tip, m, 2);
      line(V, U, 0.62, d === 1 ? ivory : m, 1);
      line(U, tip, 0.56, light);
    }
    line(root, tip, 0.68, m, 2);
    if (flame)
      for (let q = 0; q < 9; q++) {
        let o = at(7 + q * 3);
        tuft(o, add(o, 1, 3 + S(q + a) * 3, -3), 1.2, q % 2 ? magic : blood);
      }
  }
  if ([1, 5, 17].includes(i)) {
    const wind = i === 17,
      bolt = i === 5;
    const draw = u;
    let U = grip(
      5,
      atk ? -2 + (j > 3 ? -5 * p : 0) : -14,
      atk ? 10 + draw * 12 + 10 * p - follow * 4 : 10,
    );
    let V = grip(
      -4,
      atk ? -2 + draw * 5 : -12,
      (atk ? 11 : 6) - 10 * draw - p * 12 + follow * 4,
    );
    if (bolt) {
      U = grip(4, -9 + 6 * p + u * 4, 15 + 5 * u - 4 * p + follow * 3);
      V = grip(-5, -9 + 5 * p, 5);
      line(add(V, 0, 0, -6), add(U, 0, 0, 9), 2, leather);
      for (let s of [-1, 1]) {
        let tip = add(U, 14 * s, 0, -3);
        chain([add(U, 0, 0, 4), add(U, 8 * s, 0, 3), tip], 1.35, iron, 1, 0.66);
        line(tip, atk && j >= 3 ? U : V, 0.6, ivory);
      }
      line(add(V, 0, 2, 0), add(U, 0, 1, 8), 0.8, steel);
    } else {
      for (let s of [-1, 1]) {
        let tip = add(
          U,
          wind ? s * (6 + 8 * p) : s * 1.5,
          s * (wind ? 21 : 24),
          -9,
        );
        chain(
          [U, add(U, s, 9 * s, -0.8), add(U, 2 * s, 16 * s, -4), tip],
          1.48,
          leather,
          2,
          0.55,
        );
        if (wind) line(tip, add(tip, 0, s * 3, 4), 0.8, brass);
        line(tip, atk && j < 3 ? V : add(U, 0, 0, -9), 0.54, ivory);
      }
      if (atk && j < 3) {
        line(V, add(U, 0, 0, 9), 0.66, ivory);
        tuft(add(U, 0, 0, 7), add(U, 0, 0, 13), 1.32, steel);
      }
      let Q = T(4, 0, -7);
      line(T(-5, -17, -7), Q, 3, leather);
      for (let k = -2; k <= 2; k++)
        line(Q, add(Q, k * 2, 11 + k, -4), 0.72, k % 2 ? brass : ivory);
    }
    arm(-1, V);
    arm(1, U);
  } else if ([0, 3, 12, 18, 19, 21].includes(i)) {
    const dual = i === 3 || i === 19;
    const [len, tilt, cut, sweep] = {
      0: [33, 0.71, 0.11, 0.42],
      3: [15, -0.86, 0.18, 0.18],
      12: [30, -0.5, 0.31, 1.12],
      18: [36, 1.05, -0.34, -0.55],
      19: [16, -1.31, -0.13, 1.18],
      21: [37, 1.39, 0.46, 0.72],
    }[i];
    if (atk)
      A = grip(
        -8 + u * -3 + p * 6,
        -14 + u * 22 + p * (dual ? 11 : 7),
        8 - u * 8 + 12 * p,
      );
    let ang = atk
      ? tilt +
        u * (1.94 - tilt) +
        p * (cut - tilt) -
        0.4 * max(0, 1 - abs(j - 5))
      : tilt;
    let yaw = atk ? -0.3 - u * 1.5 + (j >= 4 ? p * sweep : 0.3 * p) : -0.4;
    if (atk) {
      // Blade elevation and horizontal angle at load, contact, follow-through.
      const [h0, h1, h2, t0, t1, t2] = {
        0: [1.98, 0.12, -0.48, -1.2, -0.12, 1.32],
        3: [-0.28, 0.01, -0.22, -1.65, 0, 0.65],
        12: [-1.24, 0.28, 1.31, 1.5, 0.18, -1.05],
        18: [-0.96, 0.39, 1.39, -1.45, -0.18, 0.84],
        19: [0.6, 0.05, 0.34, 1.86, 0.1, -1.62],
        21: [2.28, -0.26, -0.86, -0.42, 0, 0.14],
      }[i];
      const arc = (rest, load, contact, end) =>
        rest +
        (load - rest) * u +
        (contact - rest) * p +
        (end - contact) * follow;
      ang = arc(tilt, h0, h1, h2);
      yaw = arc(-0.4, t0, t1, t2);
      A = add(A, 7 * follow * Math.sign(t2), follow * h2 * 6, -follow * 4);
    }
    arm(-1, A);
    sword(
      A,
      ang,
      yaw,
      len,
      i === 12 ? blood : steel,
      i === 18,
      dual ? 1.4 : 2.1,
    );
    if (dual) {
      let B = grip(11 - 5 * u, -13 + p * 5 + 15 * u, 6 + follow * 16 + u * 6);
      arm(1, B);
      sword(
        B,
        0.84 - 0.94 * u + 0.5 * p,
        1.1 - 0.89 * u - follow * (i === 3 ? 1.3 : 2.1),
        14,
        steel,
        0,
        1.25,
      );
      if (i === 19)
        for (let q = 0; q < 9; q++)
          tuft(
            T(q - 4, 1, -3),
            T((q - 4) * 4, -14 - 3 * C(q), -15),
            2.6,
            voids,
          );
    } else arm(1, i === 21 || (i === 0 && atk) ? add(A, 3, -2, -3) : free);
  } else if (i === 4) {
    const B = grip(6, -12 + u * 4 + p * 8, 10 + 12 * p - 5 * u);
    arm(1, B);
    arm(-1, A);
    sword(A, 1.04 + u * 0.6 - p * 0.74, -0.33 - p * 0.6, 29, steel);
    for (let d of [-1, 1]) {
      const t = add(B, 0, 16, 5),
        k = add(B, 12 * d, 12, 2),
        m = add(B, 10 * d, -9, 2),
        v = add(B, 0, -19, 4);
      panel(t, k, m, v, steel, -1);
      chain([t, k, m, v], 1.3, brass);
    }
    loop(add(B, 0, 2, 5), 7, 7, 0, brass, 1.3);
    line(add(B, 0, -15, 6), add(B, 0, 15, 6), 1, brass);
    line(add(B, -10, 3, 6), add(B, 10, 3, 6), 1, brass);
    point(add(B, 0, 3, 6), 3.1, brass);
  } else if ([8, 16, 6, 20].includes(i)) {
    const hook = i === 6 || i === 20;
    const theta = hook
      ? 1.31 - u * 0.94 - p * 1.25 + follow * (i === 6 ? -0.84 : 0.5)
      : 1.19 + u * 1.04 - p * (i === 16 ? 1.84 : 1.28);
    const yaw = hook
      ? (i === 20 ? -1 : 1) * (-u * 1.96 + p * 0.12 + follow * 1.57)
      : -0.25 + 0.25 * p + (i === 8 ? follow * 1.4 - u : 0);
    A = grip(-6, -14 + u * 20 + 8 * p, 10 + 6 * p);
    let Q = (t) =>
      add(A, t * S(yaw) * C(theta), t * S(theta), t * C(yaw) * C(theta));
    let V = Q(hook ? 26 : 23);
    line(Q(-16), V, 1.24, leather);
    line(Q(10), V, 1, iron);
    arm(-1, A);
    arm(1, Q(-5));
    if (hook) {
      let D = i === 6 ? 1 : -1;
      chain(
        [
          add(V, -3, 1, -4),
          add(V, 4 * D, 2, 0),
          add(V, D * 10, 0, 9),
          add(V, 11 * D, -4, 16),
          add(V, 7 * D, -10, 19),
        ],
        2.7,
        steel,
        0,
        0.42,
      );
      if (i === 20) sparks(free, a, 4);
    } else {
      let Q1 = add(V, 0, 6 * C(theta), -6 * S(theta)),
        Q2 = add(V, 0, -6 * C(theta), 6 * S(theta));
      line(Q1, Q2, i === 16 ? 4.65 : 2.8, iron);
      if (i === 8) {
        let e = add(Q2, 0, 6, 4),
          r = add(Q2, 0, -8, 4);
        tri(add(V, 0, 0, -2), e, r, iron);
        line(e, r, 1, steel);
      } else {
        point(Q1, 4.8, steel);
        point(Q2, 4.8, iron);
      }
    }
  } else if ([2, 9, 11].includes(i)) {
    let h = i === 9 ? 4 : i === 11 ? 12 : 8;
    A = grip(-11, -13 + 9 * u + p * h, 7 + 8 * p);
    if (i === 9) A = add(A, 0, 10 * u - 11 * p, -4 * p);
    if (i === 11) A = add(A, 6 * u, 6 * p, 4 * p);
    let V = add(A, 1, 25 - p * (i === 2 ? 11 : 3), 4 + p * 13);
    line(add(A, -1, -36, -6), V, 1.45, i === 11 ? steel : leather);
    point(V, 3.25, brass);
    if (i === 9)
      for (let d of [-1, 1])
        chain(
          [V, add(V, d * 4, 3, -2), add(V, d * 6, 8, 1), add(V, d * 2, 11, 4)],
          1.46,
          leather,
          0,
          0.42,
        );
    if (i === 11)
      for (let k = -2; k <= 2; k++)
        tuft(V, add(V, k * 3, 12 - abs(k) * 2, k), 2.66, magic);
    if (i === 2) sparks(V, a);
    arm(-1, A);
    let B = grip(9 + 7 * u, -13 + 14 * p + 6 * u, 8 + 12 * p);
    arm(1, B);
    if (atk) sparks(B, a, 5);
  } else {
    let Q = grip(-6, -12 + 10 * u + 7 * p, 10 + 9 * p),
      B = grip(7, -11 + 7 * u + 4 * p, 10 + 6 * p);
    if (i === 13) {
      Q = add(Q, 3 * u, 10 * p, -7 * u);
      B = add(B, -3 * u, 13 * p, -7 * u);
    }
    if (i === 15) {
      Q = add(Q, -6 * p, 5 * u, 0);
      B = add(B, 7 * p, 11 * u - 4 * follow, 3 * p);
    }
    if (i === 14) Q = add(Q, -9 * u + 7 * p, 4 * follow, 5 * p);
    if (i === 7) {
      Q = grip(-5, -4 + 2 * p, 7 + 16 * p);
      B = grip(4, -9 + 3 * u, 10 + 12 * u);
      loop(Q, 3, 3, 0, brass);
    }
    if (i === 10) {
      let cen = add(
        Q,
        0,
        -16 + 11 * p,
        (walk ? 6 * step : 18 * p) - 6 * u + 10 * follow,
      );
      for (let d of [-1, 1]) line(Q, add(cen, d * 4, 0, 0), 0.63, brass);
      point(cen, 4.5, brass);
      sparks(add(cen, 0, 1, 2), a, 4);
    }
    if (i === 13) {
      let o = mix(B, Q, 0.5);
      point(o, 5, brass);
      point(add(o, 0, 0, 3), 3.8, blood);
      loop(o, 6, 8, 0, brass);
      if (atk) sparks(o, a);
    }
    if (i === 15) {
      let o = mix(B, Q, 0.5);
      for (let d of [-1, 1]) {
        let e = add(o, d * 10, 4, 0);
        panel(
          add(o, 0, -4, 3),
          add(o, 0, 5, -3),
          add(e, 0, 5, -3),
          add(e, 0, -4, 3),
          leather,
        );
        line(add(o, 0, 5, -3), add(e, 0, 5, -3), 1.23, ivory);
      }
      if (atk) sparks(add(o, 0, 4, 0), a);
    }
    if (i === 14) {
      B = grip(12 + 6 * u, -5 + 12 * u, 9 + 8 * p);
      sparks(B, a);
      point(P(0, 2, 5.4), 1.1, magic);
    }
    arm(-1, Q);
    arm(1, B);
  }
}

// Row order is shared with the gallery. Build, crouch, reach and offsets are authored per encounter.
const ash = [0x64181d, 0xc39551, 0x78614b, 0x473328, 0xff8227],
  deep = [0x392141, 0x957660, 0x675375, 0x211c26, 0xcc56fa],
  dead = [0x283c31, 0xa99050, 0xb7aa87, 0x3e3627, 0x94ffac],
  fire = [0x76200e, 0xc57a37, 0x433238, 0x181118, 0xff5111],
  frost = [0x2e4358, 0x96b7c7, 0x94a6af, 0xc9d3d7, 0x47dafa],
  shade = [0x2e2239, 0xb49467, 0x746d72, 0x342937, 0xb463fc];
const specs = [
  [ash, "elk", 13, 6, 17, 8],
  [deep, "maw", 17, 9, 11, 9],
  [dead, "bishop", 9, 3, 6, 4],
  [fire, "devil", 14, 7, 12, 11],
  [frost, "queen", 8, 1, 4, 7],
  [shade, "oracle", 9, 2, 6, 4],
  [shade, "vamp", 10, 9, 17, 7],
  [ash, "general", 12, 6, 15, 10],
  [fire, "warlock", 10, 8, 5, 7],
  [deep, "iron", 16, 10, 8, 6],
  [ash, "wolf", 12, 5, 16, 11],
  [dead, "plague", 14, 7, 19, 5],
  [ash, "banner", 12, 5, 13, 9],
  [ash, "sand", 15, 13, 8, 9],
  [deep, "claw", 14, 9, 13, 12],
  [deep, "shard", 8, 4, 5, 9],
  [deep, "matriarch", 9, 5, 17, 10],
  [deep, "lance", 13, 6, 17, 13],
  [dead, "roots", 13, 12, 9, 6],
  [dead, "banshee", 8, 9, 6, 12],
  [dead, "briar", 15, 16, 6, 8],
  [dead, "wight", 11, 7, 12, 5],
  [fire, "basalt", 15, 11, 9, 7],
  [fire, "inferno", 12, 4, 12, 8],
  [fire, "witch", 8, 4, 7, 6],
  [fire, "furnace", 14, 8, 15, 12],
  [frost, "glacier", 15, 7, 10, 8],
  [frost, "siren", 8, 5, 4, 9],
  [frost, "tusks", 17, 9, 13, 13],
  [frost, "raider", 11, 8, 15, 15],
  [ash, "butcher", 13, 13, 14, 11],
  [deep, "tower", 12, 4, 11, 7],
  [dead, "watch", 10, 5, 12, 9],
  [ash, "sun", 11, 1, 13, 9],
  [ash, "bow", 8, 7, 13, 5],
  [ash, "bat", 9, 8, 16, 12],
  [ash, "carrion", 12, 5, 13, 10],
  [ash, "hound", 11, 8, 18, 11],
  [fire, "moth", 9, 5, 12, 5],
  [dead, "serpent", 10, 4, 9, 12],
  [deep, "beetle", 11, 5, 9, 9],
  [dead, "tree", 10, 14, 8, 5],
  [fire, "imp", 9, 12, 14, 7],
  [frost, "mammoth", 16, 9, 10, 8],
  [ash, "thief", 8, 15, 15, 5],
  [fire, "golem", 13, 8, 10, 7],
  [dead, "bones", 8, 6, 13, 6],
  [ash, "husk", 12, 7, 10, 6],
  [dead, "ghost", 8, 7, 6, 7],
];
const profiles = specs.map((s) => s[0]);
function foe(i, f) {
  const [, type, b, stoop, stride, reach] = specs[i],
    is = (...args) => args.includes(type);
  const { walk, atk, j, a, step, pace } = phase(f, i + 2);
  const charge = is("elk", "general", "lance", "furnace", "tusks", "wolf");
  const channel = is(
    "queen",
    "oracle",
    "bishop",
    "warlock",
    "siren",
    "witch",
    "shard",
    "banshee",
  );
  const u = atk
    ? (charge
        ? [0.22, 0.67, 1, 0.94, 0, 0, 0, 0]
        : channel
          ? [0.18, 0.38, 0.74, 1, 0.12, 0, 0, 0]
          : [0.11, 0.48, 0.91, 1, 0.03, 0, 0, 0])[j]
    : 0;
  const p = atk
    ? (charge
        ? [0, 0, 0, 0.13, 1, 0.96, 0.73, 0.22]
        : channel
          ? [0, 0, 0, 0, 1, 0.91, 0.56, 0.12]
          : [0, 0, 0, 0.04, 1, 0.75, 0.26, 0.06])[j]
    : 0;
  const wave = S(a + i * 0.55),
    snap = atk ? [0, 0.14, 0.52, 0.9, 1, 0.66, 0.21, 0.03][j] : 0;
  const forward = p * reach - u * 3;
  function jaws(o, size, L) {
    const V = (x, h, d) => add(o, x * size, h * size, d * size);
    limb(V(0, 0, -4), V(0, 0, 3), 6 * size, 4 * size, skin);
    limb(V(0, -2, 2), V(0, -4, 8), 3 * size, 2 * size, hair);
    line(V(0, -4 - L, 1), V(0, -5 - L, 8), 1.5 * size, skin);
    for (let s of [-1, 1]) {
      line(V(s * 2, 0, 5), V(s * 5, 2, 2), size, voids);
      point(V(s * 3, 0.4, 4.6), 0.83 * size, magic);
      for (let k = 0; k < 3; k++)
        tuft(
          V(s * 2, -5, 3 + 2 * k),
          V(s * 2, -7 - L * 0.5, 3 + 2 * k),
          size * 0.93,
          ivory,
        );
    }
  }
  // Torn wing fingers articulate independently of the chest.
  function wings(O, span, lift, membrane = cloth) {
    for (let s of [-1, 1]) {
      let Q = (x, y, d) => add(O, s * x * span, y * span, d * span);
      const root = Q(6, 0, 0),
        elbow = Q(19, 7 - lift * 5, -11),
        wrist = Q(32, 20 + lift * 14, 5 + 6 * snap);
      let prev = Q(6, -9, -14);
      for (let k = 0; k < 5; k++) {
        let tip = Q(
          20 + 10 * k,
          -15 + k * 3 + lift * 22 - 8 * C(a),
          -22 + 6 * k + 6 * snap,
        );
        let fold = mix(prev, tip, 0.5);
        fold = add(fold, 0, 5, -1);
        tri(wrist, prev, fold, membrane, -1);
        tri(wrist, fold, tip, membrane, -2);
        tri(root, elbow, prev, membrane, -1);
        if (k === 0) tri(elbow, wrist, prev, membrane);
        limb(wrist, tip, 1.56, 0.43, skin, -1);
        prev = tip;
      }
      chain([root, elbow, wrist], 2.8, skin, 0, 1.41);
      tuft(wrist, Q(30, 27 + lift * 14, 7), 1.5, ivory);
    }
  }
  if (is("bat", "plague", "carrion", "moth", "vamp", "matriarch")) {
    const O = [0, 42 + 6 * wave - 13 * p, forward];
    wings(
      O,
      is("matriarch", "vamp") ? 1.25 : 1,
      walk ? S(a) : 0.77 - 1.6 * p,
      is("plague", "vamp", "bat") ? voids : cloth,
    );
    limb(add(O, 0, -9, -10), add(O, 0, 3, 7), 6, b * 0.78, hair);
    const H = add(O, 0, 4, 11);
    jaws(H, is("plague", "vamp") ? 1.35 : 1, 5 * p);
    for (let s of [-1, 1]) {
      tuft(
        add(H, s * 4, 1, 0),
        add(H, s * 7, 13, -4),
        3.6,
        is("matriarch") ? brass : hair,
      );
      chain(
        [
          O,
          add(O, s * 7, -8, -6),
          add(O, s * 9, -18, -9 + 17 * p),
          add(O, s * 7, -22, -5 + 17 * p),
        ],
        3,
        skin,
        0,
        0.62,
      );
      if (is("vamp", "matriarch"))
        for (let k = 0; k < 6; k++)
          tuft(
            add(O, 5 * s, 0, k),
            add(O, s * (9 + k), -27 + k * 2, -22 + S(k + a) * 4),
            3,
            cloth,
          );
      if (is("carrion"))
        for (let k = 0; k < 11; k++)
          tuft(
            add(O, s * (k * 4 + 6), 4 + wave * 10, 0),
            add(O, s * (k * 5 + 6), wave * 20, -29),
            3,
            lining,
          );
      if (is("moth"))
        for (let k = 0; k < 6; k++)
          point(add(O, s * (12 + k * 6), wave * 16 + k, 2), 3, magic);
    }
    if (is("carrion")) tuft(H, add(H, 0, -6, 21), 5, brass);
    if (is("plague"))
      for (let k = 0; k < 7; k++) point(add(O, 8 * S(k), 7, k), 2, jade);
    return;
  }
  if (is("maw", "claw", "beetle")) {
    const O = [0, 33 + wave * 3 + snap * 3, forward];
    for (let s of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const r = walk ? S(a + k * 1.72 + s) : p;
        let knee = add(O, s * (29 + 2 * k), 5 + 8 * r, k * 12 - 20);
        let foot = [s * (44 + k), 2 + max(0, r) * 6, k * 11 - 20 + 9 * r];
        chain([add(O, s * 9, 0, 0), knee, foot], 4, iron, 0, 0.9);
        point(knee, 4, brass);
      }
    limb(add(O, 0, 0, -17), add(O, 0, 0, 8), 17, 22, skin);
    for (let k = 0; k < 7; k++)
      for (let s of [-1, 1]) {
        let K = add(O, s * 10, 11 + S(k * 0.5) * 3, k * 5 - 21);
        limb(K, add(K, s * 11, -6, 0), 7, 3, is("maw") ? hair : iron);
        tuft(K, add(K, s * 7, 11, -6), 3, is("beetle") ? brass : skin);
      }
    if (is("maw")) {
      const V = add(O, 0, 0, 21);
      point(V, 18, voids);
      for (let k = 0; k < 28; k++) {
        let t = (k * TAU) / 28,
          r = 15 + 4 * p + S(a + k * 3);
        let P = add(V, C(t) * r, S(t) * r, 10);
        point(P, 3.5, lining);
        tuft(
          P,
          add(P, -C(t) * (8 + 3 * C(k)), -S(t) * (7 + 3 * C(k)), 5),
          2.25,
          ivory,
        );
        if (k % 3 === 0)
          chain(
            [
              P,
              add(P, 12 * C(t), 9 * S(t), 18),
              add(P, 22 * C(t), 16 * S(t) + 6 * wave, 25 + 8 * p),
            ],
            2.45,
            blood,
            0,
            0.5,
          );
      }
      point(add(V, 0, 0, 19), 5, magic);
    } else
      for (let s of [-1, 1]) {
        let V = add(O, s * (29 - 12 * p), 3 + 12 * u, 24 + 20 * p);
        chain([O, add(O, 32 * s, -6, 9), V], 5, iron, 0, 6);
        for (let d of [-1, 1])
          chain(
            [
              V,
              add(V, s * 4, d * (7 - 3 * p), 6),
              add(V, -s * 6, d * (10 - 8 * p), 17),
            ],
            5.75,
            skin,
            1,
            0.75,
          );
        point(add(O, s * 8, 7, 23), 2.2, magic);
        for (let k = 0; k < 4; k++)
          tuft(
            add(O, s * k * 4, 12, 0),
            add(O, s * (k * 7), 40 - k * 4, 3),
            5,
            k % 2 ? magic : skin,
          );
      }
    return;
  }
  if (is("serpent")) {
    let last = [0, 2, -48];
    for (let k = 0; k < 32; k++) {
      let t = k / 31,
        n = [
          18 * S(t * 11 + a) * (1 - t * 0.55),
          4 + 48 * t ** 4 - 20 * t ** 5 * p,
          72 * t - 45 + 28 * p * t * t,
        ];
      limb(last, n, 1 + 6 * t, 1.4 + 6 * t, k % 3 === 0 ? leather : jade);
      tuft(n, add(n, 0, 4 + 6 * t, -2), 1.4, ivory);
      last = n;
    }
    jaws(last, 1.4, 6 * p);
    return;
  }
  if (is("hound", "tusks", "mammoth", "wolf")) {
    const huge = is("tusks", "mammoth"),
      r = huge ? 17 : 11;
    const O = [0, 33 + abs(pace) * 3 + 5 * u - p * 5, forward];
    for (let s of [-1, 1])
      for (let d of [-1, 1]) {
        let k = walk ? S(a + (s === d ? 0 : PI) + d * 0.46) : p * d;
        let shoulder = add(O, s * r * 0.7, 0, d * 18);
        let knee = add(shoulder, 0, -14, d * 5 + k * 6);
        let foot = [
          s * r * 0.7,
          3 + max(0, k) * 6,
          d * 18 + k * stride + forward,
        ];
        limb(shoulder, knee, r * 0.55, r * 0.36, hair);
        limb(knee, foot, r * 0.36, r * 0.23, skin);
        line(foot, add(foot, 0, 0, 5), r * 0.27, hair);
      }
    limb(add(O, 0, 0, -19), add(O, 0, 0, 16), r * 0.94, r, hair);
    for (let k = 0; k < 24; k++) {
      let root = add(O, 12 * S(k), 9 + 4 * C(k), 19 - k * 0.88);
      tuft(
        root,
        add(root, S(k) * 6, -12 - 3 * S(k), -14),
        4,
        k % 3 ? hair : skin,
      );
    }
    let H = add(O, 0, 6 + 5 * wave, 26);
    jaws(H, huge ? 2.4 : 1.6, p * 6);
    for (let d of [-1, 1]) {
      tuft(add(H, d * 5, 5, -1), add(H, d * 12, 19, -8), 4, hair);
      if (huge)
        chain(
          [
            add(H, d * 9, -4, 4),
            add(H, d * 17, -13, 14),
            add(H, d * 23, -10, 25),
            add(H, d * 22, 9 + p * 12, 32),
          ],
          4.3,
          ivory,
          0,
          0.62,
        );
      if (is("wolf"))
        for (let k = 0; k < 4; k++)
          tuft(
            add(O, d * 7, 7, k * 6),
            add(O, d * 15, 21, 6 * k - 4),
            3,
            ivory,
          );
    }
    if (is("mammoth"))
      chain(
        [
          H,
          add(H, 0, -15, 13),
          add(H, 5 * wave, -30, 17),
          add(H, 12 * wave, -27, 28),
        ],
        5,
        skin,
        0,
        3,
      );
    else
      chain(
        [
          add(O, 0, 0, -18),
          add(O, 6 * step, 7, -33),
          add(O, 12 * step, -6, -48),
        ],
        4,
        hair,
        0,
        1,
      );
    return;
  }

  const caster = is(
    "bishop",
    "queen",
    "oracle",
    "warlock",
    "shard",
    "banshee",
    "witch",
    "siren",
    "ghost",
    "sun",
  );
  const titan = is("sand", "glacier", "iron", "basalt", "golem", "furnace");
  const tree = is("roots", "tree", "briar"),
    skeletal = is("bones", "general", "watch", "wight");
  const wing = is("devil", "inferno", "oracle", "banshee");
  const metal = is(
    "general",
    "iron",
    "banner",
    "lance",
    "furnace",
    "raider",
    "tower",
    "watch",
    "sun",
    "husk",
  );
  const tall = 1 + 0.08 * S(i * 5.2),
    main = tree
      ? hair
      : metal
        ? iron
        : caster
          ? cloth
          : titan
            ? skin
            : skeletal
              ? ivory
              : is("butcher")
                ? skin
                : lining;
  const dip =
    (caster ? 4 * wave : 2 * abs(pace)) +
    u * (-stoop * 0.7) +
    p * (caster ? 4 : -3);
  const hip = [3 * step, 38 + dip, forward * 0.48];
  const O = [
    4 * step + S(i) * p * 5,
    61 * tall +
      dip -
      stoop * 0.42 -
      (charge ? 9 * u + 4 * p : channel ? -6 * u : 6 * p),
    stoop + forward,
  ];
  const Q = (x, y, d) => add(O, x, y, d);
  const head = Q(0, 10, 4 + stoop * 0.35);
  if (wing)
    wings(
      Q(0, 1, -6),
      is("oracle") ? 0.85 : 1.18,
      wave * 0.58 + p * 0.6,
      lining,
    );
  if (!caster)
    for (let s of [-1, 1]) {
      let U = add(hip, s * b * 0.49, 0, 0),
        V = [
          s * (b * 0.77 + u * 3),
          3 + max(0, -s * pace) * 7,
          s * (step * stride + 4 + p * 6),
        ];
      let K = add(mix(U, V, 0.5), s * 4, -2, 8);
      const width = skeletal ? 2.55 : titan ? 6.3 : 4.4;
      limb(U, K, width * 1.2, width, main);
      limb(K, V, width, width * 0.68, metal ? iron : tree ? hair : main);
      point(K, width * 1.2, metal ? steel : main);
      limb(
        V,
        add(V, s * 0.7, -1, 7),
        width * 0.78,
        width * 0.55,
        metal ? iron : main,
      );
      if (tree)
        for (let k = 0; k < 4; k++)
          tuft(K, add(V, k * 4 - 6, -1, 8 * C(k)), 2.5, leather);
      if (metal)
        for (let n = 0; n < 3; n++)
          point(
            mix(K, V, 0.19 + n * 0.28),
            width * (1.08 - 0.06 * n),
            n === 1 ? brass : iron,
          );
    }
  if (caster || metal || is("elk", "butcher", "raider")) {
    for (let k = 0; k < 24; k++) {
      let theta = (k * PI) / 12,
        z = C(theta),
        x = S(theta);
      const hem = (caster ? 7 : metal ? 21 : 15) + 5 * C(k * 4.3) + 3 * wave;
      const cloak = (z < 0 && metal) || caster;
      let U = cloak
        ? Q(b * x, 0, b * z * 0.58)
        : add(hip, b * x * 0.7, 1, b * z * 0.52);
      let V = add(hip, (b + 1) * x, 0, b * z * 0.84);
      let L = [
        (b + 7) * x + wave * 4,
        hem,
        (b + 6) * z + min(0, z) * 12 + 4 * S(a + k * 0.19),
      ];
      let R1 = add(L, 5 * z, S(k) * 5, -5 * x);
      panel(
        U,
        add(U, 3 * z, 0, -3 * x),
        add(V, 4 * z, 0, -4 * x),
        V,
        cloth,
        (k % 3) - 1,
      );
      panel(V, add(V, 4 * z, 0, -4 * x), R1, L, cloth, (k % 3) - 1);
      if (k % 4 === 0)
        line(V, L, 0.72, is("bishop", "queen", "sun") ? brass : lining);
      if (caster && k % 3 === 0) tuft(L, add(L, 0, -4, -5), 1.7, cloth);
    }
  }
  if (!skeletal)
    shell(
      [
        [hip, b * 0.75, 6],
        [Q(0, -14, 0), b * 0.81, 7],
        [Q(0, -4, 0), b, 9],
        [Q(0, 2, 0), b * 0.94, 8],
        [Q(0, 3, 0), 4, 5],
      ],
      main,
      0,
      titan ? 0.18 : 0.04,
    );
  else {
    line(hip, head, 2.55, ivory);
    for (let n = 0; n < 7; n++)
      loop(Q(0, -n * 2.45, 0), 10 - n * 0.5, 1, 6, ivory, 1.14);
  }
  if (titan || tree)
    for (let k = 0; k < 21; k++) {
      let t = k * 2.39,
        r = (k % 4) + 3;
      const K = Q(C(t) * b * 0.83, -(k % 5) * 3, S(t) * 7);
      if (titan) {
        point(K, r, main, (k % 3) - 1);
        tuft(K, add(K, 6 * C(t), k % 2 ? 7 : -6, 7 * S(t)), 2, magic);
      } else
        chain(
          [
            K,
            add(K, 4 * C(t), -12, 3 * S(t)),
            add(hip, b * C(t), -20 - 6 * C(k), 6 * S(t)),
          ],
          3.6,
          hair,
          1,
          0.6,
        );
    }
  for (let d of [-1, 1]) {
    chain([Q(d * b, 2, -3), Q(d * (b - 5), -6, 9), Q(0, -13, 8)], 1.35, brass);
    if (metal || titan) {
      for (let q = 0; q < 3; q++)
        limb(
          Q(d * b, 1 - 3 * q, 0),
          Q(d * (b + 5), -3 - 3 * q, 1),
          6 - q,
          4,
          iron,
          1,
        );
      for (let k = 0; k < 3; k++)
        tuft(
          Q(d * (b + 2), 1, 2 - k * 2),
          Q(d * (b + 10 + k * 1.6), 9 + k * 2, -k * 3),
          2.55,
          steel,
        );
    }
    if (is("queen", "shard", "glacier", "raider", "siren", "sand"))
      for (let k = 0; k < 7; k++) {
        let U = Q(d * (b - 2 + k), -k, 0);
        tuft(
          U,
          add(U, d * (7 + k), 10 + 13 * S(i + k), -9),
          3.1,
          k % 2 ? steel : magic,
        );
      }
  }
  // Mask, muzzle and crown.
  limb(head, add(head, 0, -4, 2), 6.3, 4.5, metal ? iron : skin);
  const P = (x, h, d) => add(head, x, h, d);
  if (is("elk", "tree", "roots", "briar", "devil", "inferno")) {
    for (let s of [-1, 1]) {
      let tip = P(26 * s, 27, -11),
        knee = P(19 * s, 10, -5);
      chain(
        [P(s * 4, 1, 0), P(9 * s, 3, 0), knee, tip],
        3.8,
        tree ? leather : ivory,
        0,
        0.47,
      );
      for (let k = 0; k < (tree ? 7 : 4); k++) {
        let U = mix(P(s * 7, 3, 0), knee, k * 0.2);
        tuft(
          U,
          add(U, s * (5 + 4 * C(k)), 11 + S(k) * 6, -7),
          1.8,
          tree ? hair : ivory,
        );
        if (tree && k % 2)
          tuft(U, add(U, s * 14, -9, 1), 2, is("briar") ? blood : jade);
      }
      if (is("elk"))
        for (let k = 0; k < 8; k++)
          tuft(
            Q(s * (8 + k), 5, 2),
            Q(s * (12 + k), -10 - 6 * C(k), -5),
            3.8,
            hair,
          );
    }
    jaws(head, 1.05, p * 2);
  }
  if (is("bishop", "sun")) {
    shell(
      [
        [P(0, 3, 0), 7, 7],
        [P(0, 11, 0), 8, 6],
        [P(0, 22, 0), 0.01, 0.01],
      ],
      is("bishop") ? ivory : brass,
    );
    for (let s of [-1, 1])
      chain([P(0, 4, 7), P(s * 7, 9, 4), P(0, 22, 0)], 1.2, brass);
    loop(P(0, 3, -5), 16, 16, 0, brass, 1);
    line(P(0, 6, 7), P(0, 15, 5), 1, blood);
  }
  if (is("queen", "shard", "oracle", "iron", "wight", "raider", "general")) {
    loop(P(0, 3, 0), 7, 7 * 0, 7, brass, 1.3);
    for (let k = 0; k < 10; k++) {
      let t = (k * PI) / 5;
      tuft(
        P(6 * C(t), 3, 6 * S(t)),
        P((10 + (i % 4)) * C(t), 12 + 6 * S(3 * t + i), 10 * S(t)),
        2.1,
        caster ? magic : brass,
      );
    }
  }
  if (
    is(
      "warlock",
      "banshee",
      "witch",
      "siren",
      "ghost",
      "butcher",
      "bow",
      "thief",
    )
  ) {
    shell(
      [
        [P(0, -6, -2), 9, 6],
        [P(0, 4, -1), 7, 6],
        [P(0, 10, -5), 1, 1],
      ],
      cloth,
      -1,
    );
    for (let s of [-1, 1])
      for (let k = 0; k < 6; k++) {
        let U = P(5 * s, 2, -k * 0.6);
        tuft(
          U,
          P((7 + 3 * S(a + k)) * s, -18 + 6 * C(k), -k - 6),
          2.3,
          is("siren") ? ivory : hair,
        );
      }
  }
  if (is("banner", "lance", "husk", "watch", "tower", "furnace")) {
    point(P(0, 2, 0), 6.45, iron);
    for (let k = -2; k <= 2; k++)
      line(P(k * 1.55, -1, 6), P(k * 1.55, -6, 5.4), 0.77, steel);
    for (let k = 0; k < 6; k++)
      tuft(P(0, 6, -2), P(S(a) * 3, 14 - k, -14 - 2 * k), 2.5, cloth);
  }
  for (let d of [-1, 1]) {
    line(P(d * 0.7, 0, 6), P(d * 5, 2, 4), 1.33, voids);
    point(P(d * 2.7, 0.62, 6.9), 1, magic);
    if (skeletal)
      for (let k = 0; k < 3; k++)
        line(P(k * d, -3, 6), P(k * d, -6, 6), 0.62, ivory);
  }
  // Individual attack curves, offhand counterbalance and weapon paths.
  for (let d of [-1, 1]) {
    let v = atk ? S((j / 7) * PI * 0.98 + (i % 6) * 0.17) : 0;
    const L = Q(d * b, 0, 0);
    let X = d * (b + 6) + 3 * wave,
      Y = -20 + 4 * abs(step),
      Z = 5 - 9 * d * step;
    if (caster) {
      X = d * (b + 7 + u * 6 + p * (i % 4) * 3);
      Y = -10 + u * 19 + p * (d > 0 ? 17 : 8) + wave * 3;
      Z = 10 + 15 * p - 5 * u;
    } else if (tree) {
      X = d * (b + 11 + v * 8);
      Y = -16 + 12 * u - 5 * wave;
      Z = 8 + p * 24;
    } else if (titan) {
      X = d * (b + 5 + p * 3);
      Y = -21 + u * 28 + 10 * p;
      Z = 4 + 20 * p;
    } else if (d < 0) {
      X = -b - 4 - u * 8 + 13 * p;
      Y += 24 * u + 12 * p;
      Z += 20 * p;
    } else {
      X += u * 8;
      Z += 10 * u;
      Y += p * 7;
    }
    const A = Q(
        X + d * (channel ? 7 * p : -4 * u),
        Y + (channel ? 7 * u : charge ? -7 * u : 5 * u),
        Z + (charge ? 7 * p : 0) - 4 * u,
      ),
      E = add(mix(L, A, 0.5), d * (3 + 3 * v), -5, -6);
    const width = titan ? 6.8 : skeletal ? 2.75 : caster ? 4.7 : 4.15;
    limb(L, E, width + 1, width * 0.83, main);
    limb(E, A, width, width * 0.53, metal ? iron : main);
    if (caster) limb(E, add(A, 0, -5, -2), 3, 5.5, cloth);
    point(A, width * 0.76, metal ? iron : skin);
    for (let k = -1; k <= 1; k++)
      tuft(
        add(A, k * 1.65, 0, 0),
        add(A, k * 1.99, -5, 3),
        1.09,
        tree ? hair : ivory,
      );
    if (tree) {
      for (let q = -2; q <= 2; q++)
        chain(
          [A, add(A, q * 3, -5, 4), add(A, q * 5, -9 + u * 6, 12 + p * 7)],
          2.1,
          leather,
          1,
          0.5,
        );
    } else if (caster) {
      if (d < 0 && is("bishop", "sun", "warlock", "oracle", "witch")) {
        let tip = add(A, -2, 29, 4 + p * 6);
        line(add(A, 3, -36, -7), tip, 1.36, brass);
        loop(tip, 7, 7, 0, brass);
        line(add(tip, 0, -9, 0), add(tip, 0, 11, 0), 1, ivory);
        line(add(tip, -5, 1, 0), add(tip, 5, 1, 0), 1, ivory);
      } else {
        const V = add(A, 0, 6 + wave * 2, 5 + p * 5);
        sparks(V, a, 5);
        for (let k = 0; k < 6; k++) {
          let t = (k * PI) / 3 + a;
          point(add(V, 9 * C(t), 7 * S(t), S(t) * 4), 1, magic);
        }
      }
    } else if (
      d === 1 &&
      is("tower", "general", "watch", "husk", "lance", "raider")
    ) {
      let U = add(A, 0, 0, 6);
      for (let s of [-1, 1]) {
        let T = add(U, 0, 15, 1),
          M = add(U, s * 10, 12, -2),
          B = add(U, s * 9, -9, -2),
          L = add(U, 0, -18, 2);
        panel(T, M, B, L, iron);
        chain([T, M, B, L], 1.1, brass);
      }
      point(U, 4, brass);
    } else if (is("bow")) {
      if (d < 0)
        chain(
          [
            add(A, 0, 19, 0),
            add(A, 0, 11, 5),
            A,
            add(A, 0, -11, 5),
            add(A, 0, -19, 0),
          ],
          1.4,
          leather,
        );
    } else if (!tree && d < 0 && !is("elk", "imp", "thief", "bones")) {
      let th = 1.12 + 1.16 * u - p * (1.42 + 0.38 * C(i)),
        yaw = i * 0.67;
      let tip = add(A, 8 * C(yaw) * p, 25 * S(th), 25 * C(th));
      line(add(A, 0, -7, -6), tip, 1.4, leather);
      if (is("banner")) {
        panel(
          tip,
          add(tip, 0, -13, 0),
          add(tip, 0, -18, -23),
          add(tip, 0, 2, -19),
          blood,
        );
        line(tip, add(tip, 0, 0, -21), 1, brass);
      } else if (is("lance", "raider", "watch"))
        tuft(tip, add(tip, 0, 12 * S(th), 16 * C(th)), 3, steel);
      else if (is("devil", "inferno", "furnace", "basalt")) sparks(tip, a);
      else {
        let V = add(tip, 0, -7 * C(th), 7 * S(th)),
          B = add(tip, 0, 7 * C(th), -7 * S(th));
        line(V, B, titan ? 5.2 : 3.3, iron);
        line(V, B, 1, brass);
        if (!titan) {
          const W = add(V, 0, 6, 6),
            r = add(V, 0, -10, 4);
          tri(B, W, r, steel);
          line(W, r, 1, ivory);
        }
      }
    } else if (is("thief", "imp")) {
      tuft(A, add(A, 0, -4, 15), 2.2, steel);
      if (i === 42) point(Q(1, -4, -8), 9, leather);
    }
  }
}

const folder = "src/sprites";
fs.mkdirSync(folder, { recursive: true });
const db = JSON.parse(fs.readFileSync("src/data/balance.json", "utf8"));
const names = [
  ...db.roles.map((x) => x.id),
  ...Array.from({ length: profiles.length }, (_, i) => "foe-" + i),
];
let index = [];
function pack(id) {
  let hero = id < 22,
    i = hero ? id : id - 22,
    key = names[id];
  if (hero) colors(...costumes[i].slice(0, 5));
  else colors(...profiles[i].slice(0, 5));
  const frames = [];
  for (let dir = 0; dir < 8; dir++)
    for (let f = 0; f < (hero ? 34 : 16); f++) {
      start(dir, hero ? 1 : 1.03);
      if (hero) person(i, f < 32 ? f / 2 : f - 16);
      else foe(i, f);
      const out = finish();
      frames.push({ ...out, n: frames.length });
    }
  let x = 0,
    y = 0,
    row = 0,
    W = 1024;
  const rects = [];
  for (let q of [...frames].sort((a, b) => b.h - a.h)) {
    if (x + q.w + 2 > W) {
      x = 0;
      y += row;
      row = 0;
    }
    q.x = x + 1;
    q.y = y + 1;
    row = max(row, q.h + 2);
    x += q.w + 2;
    rects[q.n] = [q.x, q.y, q.w, q.h, q.dx, q.dy];
  }
  let H = y + row;
  let img = Buffer.alloc((W + 1) * H);
  for (let q of frames)
    for (let j = 0; j < q.h; j++)
      q.bytes.copy(img, (q.y + j) * (W + 1) + 1 + q.x, q.w * j, q.w * (j + 1));
  fs.writeFileSync(folder + "/" + key + ".png", png(W, H, img));
  return rects;
}
export function attackGrips(role, dir, frame) {
  const hands = [];
  colors(...costumes[role].slice(0, 5));
  start(dir, 1);
  person(role, 8 + frame, hands);
  return hands;
}
if (process.argv[2] === "proof") {
  let ids = process.argv.slice(3).map(Number);
  for (let id of ids) {
    const hero = id < 22,
      i = hero ? id : id - 22;
    colors(...(hero ? costumes[i] : profiles[i]).slice(0, 5));
    const scale = 1,
      w = 8 * 148,
      h = 4 * 150,
      img = Buffer.alloc((w + 1) * h);
    for (let dir = 0; dir < 8; dir++)
      for (let [k, f] of [1, 10, 12, 15].entries()) {
        start(dir, scale);
        if (hero) person(i, f < 32 ? f / 2 : f - 16);
        else foe(i, f);
        const q = finish();
        for (let j = 0; j < q.h; j++)
          q.bytes.copy(
            img,
            (k * 150 + 114 + q.dy + j) * (w + 1) + 1 + dir * 148 + 74 + q.dx,
            q.w * j,
            q.w * (j + 1),
          );
      }
    fs.writeFileSync("screenshots/proof" + id + ".png", png(w, h, img));
  }
} else if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  for (let id = 0; id < names.length; id++) index.push(pack(id));
  fs.writeFileSync(folder + "/index.json", JSON.stringify(index));
  fs.writeFileSync(
    folder + "/sheets.ts",
    names
      .map((key, i) => "import a" + i + ' from "./' + key + '.png";')
      .join("\n") +
      "\nexport default [" +
      names.map((_, i) => "a" + i).join(",") +
      "];\n",
  );
  fs.writeFileSync(folder + "/names.json", JSON.stringify(names));
  console.log(
    "Rendered",
    names.length,
    "actors,",
    index.reduce((sum, row) => sum + row.length, 0),
    "poses",
  );
}
