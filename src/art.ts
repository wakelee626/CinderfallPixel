import { Run } from "./game";
import { W, U, P, arcs, skillIconIndex } from "./data";
import portraitURL from "./assets/portraits.png";
import heroURL from "./assets/heroes.png";
import enemyURL from "./assets/enemies.png";
import enemyExtraURL from "./assets/enemies-extra.png";
import groundURL from "./assets/stone.png";
import skillIconsURL from "./assets/skill-icons.png";
import skillIconsExtURL from "./assets/skill-icons-ext.png";
import itemsURL from "./assets/items.png";
import chestURL from "./assets/chest.png";

const canvas = document.querySelector("canvas")!,
  g = canvas.getContext("2d")!;
let ctx = g,
  W_PX = 480,
  H_PX = 270,
  time = 0;
const { PI, cos, sin, floor, abs, atan2 } = Math;

export const chestImageUrl = chestURL;

function rect(x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function line(x: number, y: number, X: number, Y: number, c: string, w = 1) {
  const n = Math.ceil(Math.max(abs(X - x), abs(Y - y))) || 1;
  for (let i = 0; i <= n; i++)
    rect(x + ((X - x) * i) / n, y + ((Y - y) * i) / n, w, w, c);
}

function poly(c: string, ...a: number[]) {
  const ys = a.filter((_, i) => i % 2);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
    const xs: number[] = [];
    for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
      const b = a[i + 1],
        d = a[j + 1];
      if ((b <= y && y < d) || (d <= y && y < b))
        xs.push(a[i] + ((y - b) * (a[j] - a[i])) / (d - b));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length; i += 2)
      rect(xs[i], y, Math.round(xs[i + 1]) - Math.round(xs[i]), 1, c);
  }
}

function glow(x: number, y: number, r: number, c: string) {
  const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, c);
  gr.addColorStop(1, "transparent");
  ctx.fillStyle = gr;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

const light = "#ffe3a0",
  ink = "#100c0f";

const [
  portraits,
  hero,
  enemies,
  enemiesExtra,
  ground,
  skillIconsImg,
  skillIconsExtImg,
  itemsImg,
  chestImg,
] = [
  portraitURL,
  heroURL,
  enemyURL,
  enemyExtraURL,
  groundURL,
  skillIconsURL,
  skillIconsExtURL,
  itemsURL,
  chestURL,
].map((url) => {
  const image = new Image();
  image.src = url;
  return image;
});

export const readyAssets = Promise.all(
  [
    portraits,
    hero,
    enemies,
    enemiesExtra,
    ground,
    skillIconsImg,
    skillIconsExtImg,
    itemsImg,
    chestImg,
  ].map((i) => i.decode()),
);

function drawSkillAtlasIcon(
  targetCtx: CanvasRenderingContext2D,
  index: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  const idx = Math.max(0, Math.min(27, index));
  const useExt = idx >= 12;
  const local = useExt ? idx - 12 : idx;
  const col = local % 4;
  const row = Math.floor(local / 4);
  targetCtx.drawImage(
    useExt ? skillIconsExtImg : skillIconsImg,
    col * 128,
    row * 128,
    128,
    128,
    dx,
    dy,
    dw,
    dh,
  );
}

const skillUrlCache = new Map<number, string>();
export function skillIconUrl(index: number): string {
  const idx = Math.max(0, Math.min(27, index));
  const hit = skillUrlCache.get(idx);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const cc = c.getContext("2d")!;
  cc.imageSmoothingEnabled = true;
  cc.imageSmoothingQuality = "high";
  drawSkillAtlasIcon(cc, idx, 0, 0, 96, 96);
  const url = c.toDataURL("image/png");
  skillUrlCache.set(idx, url);
  return url;
}

const itemUrlCache = new Map<number, string>();
export function itemIconUrl(slot: number): string {
  const idx = Math.max(0, Math.min(5, slot));
  const hit = itemUrlCache.get(idx);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const cc = c.getContext("2d")!;
  cc.drawImage(itemsImg, idx * 64, 0, 64, 64, 0, 0, 64, 64);
  const url = c.toDataURL("image/png");
  itemUrlCache.set(idx, url);
  return url;
}

type Frame = [number, number, number, number, number];
const poses: Frame[][] = [
  [
    [18, 10, 292, 300, 178],
    [330, 10, 601, 300, 488],
    [633, 10, 922, 300, 795],
    [959, 10, 1230, 300, 1101],
    [26, 316, 263, 622, 166],
    [311, 302, 582, 620, 470],
    [615, 334, 1003, 618, 769],
    [970, 340, 1238, 619, 1096],
  ],
  [
    [20, 640, 295, 929, 165],
    [325, 640, 591, 929, 483],
    [640, 640, 927, 929, 790],
    [964, 641, 1220, 929, 1090],
    [30, 942, 274, 1250, 155],
    [333, 938, 592, 1250, 449],
    [632, 930, 924, 1250, 754],
    [942, 931, 1228, 1250, 1064],
  ],
];

const rows = [
  [0, 334],
  [336, 631],
  [631, 1001],
  [1001, 1448],
];

// Newly generated enemies-extra.png (1024x1024): Row 0 = Elite Knight, Row 1 = Wraith Revenant
const extraEnemyFrames: Record<number, [Frame, Frame]> = {
  4: [
    [41, 85, 437, 465, 239],
    [538, 110, 987, 463, 762],
  ],
  5: [
    [77, 609, 420, 958, 248],
    [611, 532, 941, 957, 776],
  ],
};

const ramps = [
  "100f19 1c1a26 302e3b 494955 737684 9b9da1 c4c3b5 f3edcb",
  "160f17 291820 44222a 6b2828 9e3826 cc5330 f68a45 ffd798",
  "150f16 251923 3e292a 5b3a30 84503a af7450 e1a365 ffe2a2",
  "10161c 192023 293436 3e514c 617063 889179 bbb993 f2dca7",
  "12121a 211c24 382f31 564643 776357 9a856e c5ac88 f9dea7",
].map((s) => s.split(" ").map((hex) => parseInt(hex, 16)));

let classId = 0;
// 22 distinct dye palettes for all 22 characters!
const dyes = [
  0, 0, 0x9971ec, 0x6887b7, 0xf6c760, 0xb84a2e, 0x56c6a7, 0xc48e4c, 0xe46132,
  0x74b447, 0xf2522e, 0x58c4f6, 0xe8b938, 0xd84654, 0x8f56d4, 0x67d2b4,
  0x8e9bb0, 0x5cd88d, 0xffaa44, 0x4f5f8c, 0x9c6cf0, 0xffdf78,
];

const cache = new Map<string, HTMLCanvasElement>();

function indexed(
  img: HTMLImageElement,
  l: number,
  t: number,
  width: number,
  height: number,
  w: number,
  h: number,
) {
  const id = [
    img === hero || img === portraits ? classId : 0,
    img.naturalWidth,
    img.naturalHeight,
    l,
    t,
    w,
    h,
  ].join("/");
  const cached = cache.get(id);
  if (cached) return cached;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const c = out.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.drawImage(img, l, t, width, height, 0, 0, w, h);
  const pixels = c.getImageData(0, 0, w, h),
    data = pixels.data;
  const Y = new Float32Array(w * h),
    isActor = img === hero || img === enemies || img === enemiesExtra;
  for (let i = 0; i < Y.length; i++)
    Y[i] = 0.3 * data[4 * i] + 0.57 * data[4 * i + 1] + 0.13 * data[4 * i + 2];
  for (let i = 0; i < Y.length; i++) {
    const j = 4 * i,
      r = data[j],
      gCh = data[j + 1],
      b = data[j + 2],
      v = Y[i];
    if (data[j + 3] < 92) {
      data[j + 3] = 0;
      continue;
    }
    const contrast =
      v -
      ((Y[i - 1] ?? v) + (Y[i + 1] ?? v) + (Y[i - w] ?? v) + (Y[i + w] ?? v)) *
        0.25;
    let tone =
      r > gCh * 1.6 && r > 40
        ? 1
        : r > b * 1.48 && r > gCh * 1.12
          ? 2
          : gCh > b * 1.12 && r < gCh * 1.12
            ? 3
            : r > b * 1.16
              ? 4
              : 0;
    if (img === hero && t >= 640 && gCh > b * 1.16 && r < gCh * 1.21) tone = 3;
    if (isActor && v > 68 && r - b < 30) tone = 0;
    const val =
      img === ground
        ? v * 0.91 + contrast * 0.32
        : isActor
          ? v * 1.27 + contrast * 0.84
          : v * 1.04 + contrast * 0.52;
    const k =
      val < 20
        ? 0
        : val < 34
          ? 1
          : val < 51
            ? 2
            : val < 73
              ? 3
              : val < 99
                ? 4
                : val < 132
                  ? 5
                  : val < 176
                    ? 6
                    : 7;
    let color = ramps[tone][k];
    if (
      dyes[classId] &&
      (img === hero || img === portraits) &&
      (tone === 1 || tone === 3 || (tone === 2 && classId % 2 === 1))
    ) {
      const dye = dyes[classId],
        m = 0.14 + 0.145 * k;
      color =
        (Math.min(255, Math.round((dye >> 16) * m)) << 16) |
        (Math.min(255, Math.round(((dye >> 8) & 255) * m)) << 8) |
        Math.min(255, Math.round((dye & 255) * m));
    }
    data[j] = color >> 16;
    data[j + 1] = (color >> 8) & 255;
    data[j + 2] = color & 255;
    data[j + 3] = 255;
  }
  c.putImageData(pixels, 0, 0);
  cache.set(id, out);
  return out;
}

function drawPose(
  sheet: HTMLImageElement,
  f: Frame,
  x: number,
  y: number,
  scale: number,
  left: boolean,
  mask = 0,
  preserveColor = false,
) {
  const [l, t, r, b, anchor] = f;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (left) ctx.scale(-1, 1);
  if (mask) {
    ctx.beginPath();
    const edge =
      mask === 1
        ? [
            [615, 334],
            [1003, 334],
            [1003, 455],
            [940, 455],
            [940, 618],
            [615, 618],
          ]
        : [
            [970, 340],
            [1238, 340],
            [1238, 619],
            [970, 619],
            [970, 452],
            [1020, 452],
            [1020, 340],
          ];
    for (const [px, py] of edge)
      ctx.lineTo((px - anchor) * scale, (py - b) * scale);
    ctx.clip();
  }
  const w = Math.max(1, Math.round(((r - l) * scale) / 2)),
    h = Math.max(1, Math.round(((b - t) * scale) / 2));
  if (preserveColor) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      sheet,
      l,
      t,
      r - l,
      b - t,
      2 * Math.round(((l - anchor) * scale) / 2),
      -h * 2,
      w * 2,
      h * 2,
    );
  } else {
    const tile = indexed(sheet, l, t, r - l, b - t, w, h);
    ctx.drawImage(
      tile,
      2 * Math.round(((l - anchor) * scale) / 2),
      -h * 2,
      w * 2,
      h * 2,
    );
  }
  ctx.restore();
}

function shadow(x: number, y: number, w: number) {
  ctx.fillStyle = "#08060db0";
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.34, 0, 0, PI * 2);
  ctx.fill();
}

// Clear directional indicator showing exact manual facing angle (no auto-aim)
function drawFacingReticle(x: number, y: number, angle: number, evolved: boolean) {
  const rx = 20;
  const ry = 13;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  ctx.strokeStyle = evolved ? "#ffe27a88" : "#f4c87866";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, angle - 0.58, angle + 0.58);
  ctx.stroke();

  const tipX = cos(angle) * (rx + 7);
  const tipY = sin(angle) * (ry + 6);
  const baseL_X = cos(angle - 0.28) * (rx + 1);
  const baseL_Y = sin(angle - 0.28) * (ry + 1);
  const baseR_X = cos(angle + 0.28) * (rx + 1);
  const baseR_Y = sin(angle + 0.28) * (ry + 1);

  ctx.fillStyle = "#120c10cc";
  ctx.beginPath();
  ctx.moveTo(tipX + cos(angle) * 2, tipY + sin(angle) * 2);
  ctx.lineTo(baseL_X - cos(angle), baseL_Y - sin(angle));
  ctx.lineTo(baseR_X - cos(angle), baseR_Y - sin(angle));
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = evolved ? "#ffe875" : "#ffd278";
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(baseL_X, baseL_Y);
  ctx.lineTo(baseR_X, baseR_Y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function player(r: Run, x: number, y: number, moving: boolean) {
  const { role, wind, impact } = r;
  let pose = moving ? floor(r.stride * 2.25) % 4 : 4;
  if (wind > 0)
    pose = role && wind < 0.06 ? 6 : 5;
  else if (impact > 0) pose = role ? 7 : impact > 0.06 ? 6 : 7;
  shadow(x, y + 40, 31);
  if (r.evo.size > 0 || r.unions.size > 0) {
    glow(x, y + 12, 46, r.unions.size > 0 ? "#ff683055" : "#ffbe3b44");
  }
  ctx.globalAlpha = r.cloak ? 0.32 : r.inv > 0.55 ? 0.65 : 1;
  // Strictly follow manual player facingLeft — NEVER auto-turn toward monsters!
  drawPose(
    hero,
    poses[role][pose],
    x,
    y + 43 + (pose === 4 ? Math.round(sin(time * 3)) : 0),
    0.327,
    r.facingLeft,
    role === 0 && pose >= 6 ? pose - 5 : 0,
  );
  ctx.globalAlpha = 1;
}

function tile(w: number, h: number, paint: () => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const old = ctx;
  ctx = c.getContext("2d")!;
  paint();
  ctx = old;
  return c;
}

const lawn = tile(560, 400, () => {
  let seed = 3814;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  rect(0, 0, 560, 400, "#233922");
  for (let i = 0; i < 48000; i++) {
    const x = floor(rand() * 560),
      y = floor(rand() * 400),
      h = floor(1 + rand() * 4);
    const road =
      Math.abs(x - 69) < 12 + rand() * 5 || Math.abs(y - 311) < 12 + rand() * 5;
    if (road) {
      rect(x, y, 3, 2, ["#514a32", "#4b452e", "#383c24", "#57523b"][i % 4]);
      continue;
    }
    const col = [
      "#304926",
      "#1b2e1b",
      "#2e4726",
      "#374f2c",
      "#3f572e",
      "#274124",
    ][i % 6];
    line(x, y, x + ((i % 3) - 1), y - h, col);
  }
  for (let i = 0; i < 360; i++) {
    const x = rand() * 560,
      y = rand() * 400;
    line(x, y, x - 2, y - 3, "#4e6035");
    line(x, y, x + 1, y - 4, "#405e30");
  }
});

// Crisp pixel sprites for special VS pickups not in items.png
const drumstickSprite = tile(14, 14, () => {
  rect(2, 5, 7, 6, "#8c3b19");
  rect(3, 4, 5, 6, "#c85e2a");
  rect(4, 5, 2, 2, "#f6a968");
  rect(8, 3, 4, 3, "#efe6d4");
  rect(11, 2, 2, 2, "#ffffff");
  rect(11, 5, 2, 2, "#ffffff");
});

const rosarySprite = tile(14, 14, () => {
  rect(5, 1, 4, 12, "#fff5c8");
  rect(2, 4, 10, 4, "#fff5c8");
  rect(6, 2, 2, 10, "#ffd45c");
  rect(3, 5, 8, 2, "#ffd45c");
});

const coinBagSprite = tile(14, 14, () => {
  rect(4, 2, 6, 3, "#c47d2a");
  rect(2, 5, 10, 8, "#8c4a18");
  rect(3, 6, 8, 6, "#b86b24");
  rect(5, 7, 4, 4, "#ffe26a");
  rect(6, 8, 2, 2, "#fff7c8");
});

const glyphs = [
  "75557",
  "26227",
  "71747",
  "71717",
  "55711",
  "74717",
  "74757",
  "71111",
  "75757",
  "75717",
];

const numCache = new Map<string, HTMLCanvasElement>();
function digits(s: string, x: number, y: number, color: string, size = 1) {
  const key = s + ":" + color + ":" + size;
  let stamp = numCache.get(key);
  if (!stamp) {
    if (numCache.size >= 512) numCache.clear();
    stamp = tile(s.length * 4 * size + 2, 5 * size + 2, () =>
      paintDigits(s, 1, 1, color, size),
    );
    numCache.set(key, stamp);
  }
  ctx.drawImage(stamp, Math.round(x) - 1, Math.round(y) - 1);
}

function paintDigits(s: string, x: number, y: number, color: string, size = 1) {
  for (const pass of [0, 1])
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      const digit =
        ch === ":" ? "02020" : ch === "x" ? "05250" : glyphs[+ch] || "00000";
      for (let j = 0; j < 5; j++)
        for (let k = 0; k < 3; k++)
          if (+digit[j] & (4 >> k)) {
            const pad = pass ? 0 : 1;
            rect(
              x + (i * 4 + k) * size - pad,
              y + j * size - pad,
              size + pad * 2,
              size + pad * 2,
              pass ? color : "#110d12",
            );
          }
    }
}

function drawOffscreenPointer(
  px: number,
  pz: number,
  tx: number,
  tz: number,
  scale: number,
  color: string,
) {
  const sx = W_PX * 0.5 + (tx - px) * scale;
  const sy = H_PX * 0.5 + (tz - pz) * scale;
  if (sx > 18 && sx < W_PX - 18 && sy > 28 && sy < H_PX - 18) return;
  const ang = atan2(sy - H_PX * 0.5, sx - W_PX * 0.5);
  const padX = W_PX * 0.5 - 16;
  const padY = H_PX * 0.5 - 24;
  const t = Math.min(
    Math.abs(padX / (cos(ang) || 0.0001)),
    Math.abs(padY / (sin(ang) || 0.0001)),
  );
  const ix = W_PX * 0.5 + cos(ang) * t;
  const iy = H_PX * 0.5 + sin(ang) * t;
  ctx.save();
  ctx.translate(Math.round(ix), Math.round(iy));
  ctx.rotate(ang);
  poly("#120d10", 8, 0, -6, -6, -6, 6);
  poly(color, 6, 0, -4, -4, -4, 4);
  ctx.restore();
}

function drawDamageNumbers(
  r: Run,
  ox: number,
  oy: number,
  s: number,
  scaleSize: number,
) {
  for (const n of r.numbers) {
    if (
      ox + n.x * s < -50 ||
      oy + n.z * s < -30 ||
      ox + n.x * s > W_PX + 50 ||
      oy + n.z * s > H_PX + 70
    )
      continue;
    const prog = 1 - n.life / 0.46;
    const rise = prog * (n.crit ? 26 : 18) + (n.crit ? sin(prog * PI) * 8 : 0);
    const sz = n.crit ? scaleSize + 1 : scaleSize;
    const col = n.crit ? "#ffe95c" : n.weak ? "#8cf4ff" : "#ef9067";
    digits(
      String(n.value),
      ox + n.x * s - String(n.value).length * sz * 2,
      oy + n.z * s - 12 - rise,
      col,
      sz,
    );
  }
}

function drawHurtVignette(r: Run) {
  if (r.hurtFlash <= 0) return;
  const alpha = Math.min(0.42, (r.hurtFlash / 0.28) * 0.42);
  const gr = ctx.createRadialGradient(
    W_PX * 0.5,
    H_PX * 0.5,
    Math.min(W_PX, H_PX) * 0.25,
    W_PX * 0.5,
    H_PX * 0.5,
    Math.hypot(W_PX, H_PX) * 0.54,
  );
  gr.addColorStop(0, "transparent");
  gr.addColorStop(1, `rgba(195, 20, 28, ${alpha.toFixed(2)})`);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W_PX, H_PX);
}

function getShakeOffset(r: Run, intensity: number): [number, number] {
  if (r.shake <= 0) return [0, 0];
  const amp = r.shake * intensity;
  return [Math.round(sin(time * 95) * amp), Math.round(cos(time * 113) * amp)];
}

// Vampire Survivors 2-Row Equipment HUD (Row 1: 6 Weapons / Unions, Row 2: 6 Passives)
function drawVsSlotBar(r: Run, x0: number, y0: number, slotSize: number) {
  const gap = 2;
  const weaponIds = [
    ...Object.keys(r.level).filter((id) => W[id] && !r.merged.has(id)),
    ...Array.from(r.unions),
  ].slice(0, 6);
  const passiveIds = Object.keys(r.level)
    .filter((id) => !!P[id])
    .slice(0, 10);

  const drawSlot = (
    x: number,
    y: number,
    id: string | undefined,
    isWeapon: boolean,
  ) => {
    const isUnion = !!id && r.unions.has(id);
    const isEvo = !!id && r.evo.has(id);
    const border = isUnion
      ? "#ff7744"
      : isEvo
        ? "#ffe275"
        : id
          ? isWeapon
            ? "#b99258"
            : "#6d88b0"
          : "#3b3230";
    rect(x, y, slotSize, slotSize, border);
    rect(
      x + 1,
      y + 1,
      slotSize - 2,
      slotSize - 2,
      isUnion ? "#381414" : isEvo ? "#2d1d12" : "#121017",
    );
    if (!id) return;
    const iconIdx = skillIconIndex(id, isEvo || isUnion);
    ctx.imageSmoothingEnabled = true;
    drawSkillAtlasIcon(
      ctx,
      iconIdx,
      x + 1,
      y + 1,
      slotSize - 2,
      slotSize - 2,
    );
    ctx.imageSmoothingEnabled = false;
    const lbLv = r.lbBonus[id]?.lv || 0;
    const badge = isUnion ? "U" : isEvo ? "★" : String(r.n(id));
    if (lbLv > 0) {
      digits("+" + lbLv, x + 2, y + slotSize - 6, "#ff9e5c", 1);
    } else if (isUnion || isEvo) {
      rect(x + slotSize - 7, y + slotSize - 7, 6, 6, "#100c0fdd");
      rect(
        x + slotSize - 6,
        y + slotSize - 6,
        4,
        4,
        isUnion ? "#ff6835" : "#ffe56b",
      );
    } else {
      digits(badge, x + slotSize - 5, y + slotSize - 6, light, 1);
    }
  };

  const passiveCols = Math.max(6, passiveIds.length);
  for (let i = 0; i < 6; i++) {
    drawSlot(x0 + i * (slotSize + gap), y0, weaponIds[i], true);
  }
  for (let i = 0; i < passiveCols; i++) {
    drawSlot(
      x0 + i * (slotSize + gap),
      y0 + slotSize + gap,
      passiveIds[i],
      false,
    );
  }

  // Compact Arcana badges (up to 3) to the right or below
  if (r.arcanas.length > 0) {
    const ay = y0 + (slotSize + gap) * 2 + 2;
    r.arcanas.forEach((arcIdx, idx) => {
      const ax = x0 + idx * 24;
      rect(ax, ay, 22, 11, "#9d74e8");
      rect(ax + 1, ay + 1, 20, 9, "#1c122a");
      ctx.font = "bold 8px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#e8d6ff";
      ctx.fillText(arcs[arcIdx]?.[0] || String(arcIdx), ax + 11, ay + 8);
    });
  }
}

const skins = [
  lawn,
  ...["#271d39", "#0c391f", "#652016", "#bed9ea"].map((color, i) =>
    tile(560, 400, () => {
      ctx.drawImage(lawn, 0, 0);
      ctx.globalCompositeOperation = "color";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 560, 400);
      ctx.globalCompositeOperation = "source-over";
      rect(0, 0, 560, 400, color + (i === 3 ? "99" : "60"));
      for (let j = 0; j < 80; j++) {
        const x = (j * 179) % 560,
          y = (j * j * 53) % 400;
        if (i === 1) {
          rect(x, y, 3, 11, "#2e211e");
          poly("#0e241a", x - 7, y + 3, x + 1, y - 16, x + 10, y + 3);
        } else if (i === 2) {
          line(x, y, x + 7, y - 4, "#d55a28");
          line(x + 7, y - 4, x + 6, y - 8, "#e3782c");
        } else
          poly(
            i ? "#dbeefb" : "#735e9c",
            x,
            y,
            x + 2,
            y - 9,
            x + 5,
            y - 6,
            x + 4,
            y + 2,
          );
      }
    }),
  ),
];

const creatureCache = new Map<string, HTMLCanvasElement>();
function creature(id: string, pose: number) {
  const key = id + pose;
  if (creatureCache.has(key)) return creatureCache.get(key)!;
  const result = tile(36, 32, () => {
    const fur = /ice|frost|snow|blizzard|mammoth/.test(id)
      ? "#a0bcd5"
      : /lava|flame|molten|ember/.test(id)
        ? "#b24224"
        : /thorn|rot|strang|abyss/.test(id)
          ? "#607846"
          : "#83594a";
    const sh = "#181621",
      rim = "#e2b778",
      eye = "#ff6b39";
    if (/wolf|hound|predator|rat|mammoth/.test(id)) {
      poly(
        sh,
        1, 14, 6, 10, 7, 5, 12, 10, 23, 11, 29, 9, 35, 7, 30, 15, 25, 18, 27, 25,
        24, 25, 20, 19, 13, 19, 10, 25, 7, 24, 9, 17, 2, 17,
      );
      poly(fur, 3, 14, 8, 9, 14, 11, 25, 12, 31, 10, 25, 15, 11, 15, 9, 13);
      line(12, 17, pose ? 7 : 16, 24, fur, 2);
      line(22, 17, pose ? 26 : 18, 23, fur, 2);
      rect(6, 12, 2, 1, eye);
      line(10, 10, 15, 11, rim);
      if (id === "mammoth") {
        rect(8, 5, 20, 11, fur);
        line(5, 16, 1, 22, light, 2);
        line(11, 9, 17, 14, sh, 3);
      }
    } else if (
      /viper|worm|burrow|serpent|lizard|salamander|strangler/.test(id)
    ) {
      for (let j = 0; j < 20; j++) {
        const u = 15 + Math.round(sin(j * 0.43 + pose) * 5);
        rect(u, 23 - j, 6, 6, sh);
        rect(u + 1, 23 - j, 3, 3, fur);
      }
      const u = 15 + Math.round(sin(19 * 0.43 + pose) * 5);
      rect(u - 4, 4, 9, 6, fur);
      rect(u - 3, 5, 2, 2, eye);
    } else {
      for (const side of [-1, 1])
        for (let j = 0; j < 3; j++) {
          line(17, 15 + j * 2, 17 + side * 12, 9 + j * 6 + pose * 2, sh, 2);
          line(
            17 + side * 12,
            9 + j * 6 + pose * 2,
            17 + side * 14,
            14 + j * 6,
            fur,
          );
        }
      poly(sh, 7, 16, 12, 8, 22, 7, 28, 15, 25, 24, 10, 24);
      poly(fur, 9, 16, 14, 9, 21, 8, 26, 15, 22, 19, 12, 19);
      line(13, 11, 19, 9, rim);
      rect(13, 20, 2, 1, eye);
      rect(20, 20, 2, 1, eye);
    }
  });
  creatureCache.set(key, result);
  return result;
}

// Note: spirits (ghost/wraith/mistspirit/blizzardwraith/frostsprite) now use the brand-new Wraith Revenant sprite sheet!
const variants = new Set(
  "wastelandwolf hound moltenhound icewolf mammoth rat abysspredator thornviper burrower veinworm abysslizard salamander iceserpent strangler crystalcrab sandbeetle rotbeetle blastbug spore lavaslime treant".split(
    " ",
  ),
);

const posesCache = new Map<string, HTMLCanvasElement>();

function fieldScene(r: Run, moving: boolean) {
  const s = r.map.scale,
    [sx, sy] = getShakeOffset(r, 12),
    x = (W_PX >> 1) + sx,
    y = (H_PX >> 1) + sy,
    ox = Math.round(x - r.x * s),
    oy = Math.round(y - r.z * s);

  for (let i = (ox % 560) - 560; i < W_PX; i += 560)
    for (let j = (oy % 400) - 400; j < H_PX; j += 400)
      ctx.drawImage(skins[r.cfg.map], i, j);

  // Inverse Mode dramatic twilight atmospheric tint
  if (r.cfg.inverse) {
    rect(0, 0, W_PX, H_PX, "#3a0e282e");
  }

  // Stage boundary ring
  ctx.beginPath();
  ctx.arc(ox, oy, r.radius * s, 0, 2 * PI);
  ctx.strokeStyle = r.cfg.inverse ? "#d97cff" : "#f6ca74";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Fixed Stage Ground Passives (Milky Way green pointers + floating runic pedestal!)
  for (const si of r.stageItems) {
    if (si.taken) continue;
    drawOffscreenPointer(r.x, r.z, si.x, si.z, s, "#5cf29c");
    const sxP = Math.round(ox + si.x * s);
    const syP = Math.round(oy + si.z * s);
    if (sxP < -28 || syP < -28 || sxP > W_PX + 28 || syP > H_PX + 28) continue;
    const bob = Math.round(sin(time * 3.2 + si.x) * 2.5);
    glow(sxP, syP, 20, "#4ce89055");
    rect(sxP - 9, syP + 7, 18, 4, "#2b3830");
    rect(sxP - 10, syP - 10 + bob, 20, 20, "#68f0a4");
    rect(sxP - 9, syP - 9 + bob, 18, 18, "#121017");
    ctx.imageSmoothingEnabled = true;
    drawSkillAtlasIcon(
      ctx,
      skillIconIndex(si.id),
      sxP - 9,
      syP - 9 + bob,
      18,
      18,
    );
    ctx.imageSmoothingEnabled = false;
  }

  // Hazard / fire / ice zones
  for (const q of r.zones) {
    ctx.beginPath();
    ctx.arc(ox + q.x * s, oy + q.z * s, q.r * s, 0, 2 * PI);
    ctx.fillStyle =
      q.type === "ice"
        ? "#8ddfff88"
        : q.type === "poison"
          ? "#87bf3a87"
          : "#ff522577";
    ctx.fill();
  }

  // Guarded chests
  for (const c of r.chests) {
    const dx = Math.round(ox + c.x * s),
      dy = Math.round(oy + c.z * s);
    glow(dx, dy, 18, "#ffcf4a55");
    ctx.drawImage(itemsImg, 4 * 64, 0, 64, 64, dx - 11, dy - 11, 22, 22);
    drawOffscreenPointer(r.x, r.z, c.x, c.z, s, "#ffdb77");
    if (r.en.some((q) => q.guard === c.id))
      rect(dx - 5, dy - 14, 10, 3, "#e93930");
  }

  // Boss warning circles
  for (const m of r.marks) {
    const mx = ox + m.x * s,
      my = oy + m.z * s,
      mr = m.r * s;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, PI * 2);
    ctx.fillStyle = m.ice ? "#33aaff4a" : "#ff33154a";
    ctx.fill();
    ctx.strokeStyle = m.ice ? "#7be3ff" : "#ff5c33";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(2, (1 - m.life) * mr), 0, PI * 2);
    ctx.strokeStyle = "#fff0a8";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Enemies (all bats use real sprites, elites use new Executioner Knight, spirits use new Wraith Revenant!)
  for (const e of r.en) {
    const X = Math.round(ox + e.x * s),
      Y = Math.round(oy + e.z * s);
    if (e.hidden > 0) continue;
    if (e.tag === "relic") {
      drawOffscreenPointer(r.x, r.z, e.x, e.z, s, "#84faff");
      rect(X - 7, Y + 6, 15, 4, "#795c45");
      poly("#5ddadb", X, Y - 14, X + 6, Y - 3, X, Y + 6, X - 6, Y - 3);
      line(X, Y - 12, X - 3, Y - 4, "white");
      continue;
    }
    if (
      e.kind === 3 ||
      e.tag === "named" ||
      e.tag === "goblin" ||
      e.tag === "arcanaBoss"
    ) {
      drawOffscreenPointer(
        r.x,
        r.z,
        e.x,
        e.z,
        s,
        e.tag === "arcanaBoss"
          ? "#c882ff"
          : e.kind === 3
            ? "#ff3828"
            : "#ffb840",
      );
    }
    if (X < -48 || X > W_PX + 48 || Y < -48 || Y > H_PX + 48) continue;

    rect(X - 8, Y + 10, 16, 2, "#0d140ec8");
    if (e.burn > 0) rect(X - 4, Y + 5, 8, 2, "#ff6932");
    if (e.vulnEnd > 0) rect(X - 4, Y - 14, 8, 2, "#b56aff");

    if (e.kind < 3 && e.kind !== 1 && variants.has(e.id)) {
      const v = creature(e.id, floor(time * 6 + e.phase) % 2);
      const h = Math.round(18 + e.r * 17);
      ctx.save();
      ctx.translate(X, Y);
      if (X < x) ctx.scale(-1, 1);
      ctx.drawImage(v, -(h >> 1), -(h >> 1), h, h);
      ctx.restore();
    } else if (e.kind === 4 || e.kind === 5) {
      const alt = floor(time * 5 + e.phase) % 2;
      const flipRight = X < x;
      const cacheKey = `ex_${e.kind}_${alt}_${Number(flipRight)}`;
      let stamp = posesCache.get(cacheKey);
      if (!stamp) {
        const frame = extraEnemyFrames[e.kind][alt];
        const targetH = e.kind === 4 ? 46 : 30;
        stamp = tile(96, 96, () => {
          if (e.kind === 4) glow(48, 72, 24, "#ffa02966");
          else glow(48, 72, 16, "#58e8ff33");
          drawPose(
            enemiesExtra,
            frame,
            48,
            84,
            targetH / (frame[3] - frame[1]),
            flipRight,
            0,
            true,
          );
        });
        posesCache.set(cacheKey, stamp);
      }
      ctx.drawImage(stamp, X - 48, Y - 72);
    } else {
      // kind 0 (skeleton), kind 1 (real blood-wing bat!), kind 2 (heavy armor), kind 3 (boss/mini/arcanaBoss)
      const [t, b] = rows[e.kind];
      const alt = floor(time * (e.kind === 1 ? 8 : 5) + e.phase) % 2;
      const n = e.kind === 3 ? 554 : 542;
      const flipRight = X < x;
      const isArcBoss = e.tag === "arcanaBoss";
      const cacheKey = `en_${e.kind}_${alt}_${Number(flipRight)}_${Number(isArcBoss)}`;
      let stamp = posesCache.get(cacheKey);
      if (!stamp) {
        const targetH =
          e.kind === 3 ? 66 : e.kind === 2 ? 34 : e.kind === 1 ? 24 : 26;
        stamp = tile(100, 96, () => {
          ctx.imageSmoothingEnabled = false;
          if (isArcBoss) glow(50, 72, 30, "#a855f788");
          drawPose(
            enemies,
            [alt ? n : 0, t, alt ? 1086 : n, b, alt ? 819 : 275],
            50,
            84,
            targetH / (b - t),
            flipRight,
          );
        });
        posesCache.set(cacheKey, stamp);
      }
      ctx.drawImage(stamp, X - 50, Y - 74);
    }

    if (
      e.tag === "named" ||
      e.kind === 3 ||
      e.tag === "guard" ||
      e.tag === "arcanaBoss"
    ) {
      ctx.font = "bold 9px system-ui";
      ctx.textAlign = "center";
      ctx.fillStyle = "#0c0713";
      const tag = e.tag === "guard" ? "守卫" : e.name;
      ctx.fillText(tag, X + 1, Y - 30);
      ctx.fillStyle = e.tag === "arcanaBoss" ? "#dfb2ff" : "#ffd67c";
      ctx.fillText(tag, X, Y - 31);
    }
    if (e.frozen > 0) rect(X - 5, Y - 6, 10, 10, "#63e9ff66");
    if (e.hit > 0) rect(X - 4, Y - 5, 8, 8, "#fffada");
    if (e.tag === "gold" || e.tag === "goblin")
      digits("0", X - 3, Y - 20, "#ffe467", 2);
    if (e.mods.includes("护盾") && e.shield <= 0) {
      ctx.beginPath();
      ctx.arc(X, Y, 14, 0, 2 * PI);
      ctx.strokeStyle = "#8eceff";
      ctx.stroke();
    }
    if (e.kind === 4 || e.tag === "arcanaBoss") {
      rect(X - 14, Y - 24, 28, 4, "#0a0908");
      rect(
        X - 13,
        Y - 23,
        Math.ceil((26 * Math.max(0, e.hp)) / e.maxHp),
        2,
        e.tag === "arcanaBoss" ? "#c084fc" : "#ffb336",
      );
    }
  }

  // Drops using crisp items.png + Red Mega Experience Gem + special VS pickups!
  for (const d of r.drops) {
    const dx = Math.round(ox + d.x * s),
      dy = Math.round(oy + d.z * s);
    if (d.red) drawOffscreenPointer(r.x, r.z, d.x, d.z, s, "#ff4868");
    if (d.n === -11) drawOffscreenPointer(r.x, r.z, d.x, d.z, s, "#ffd95e");
    if (d.n === -12) drawOffscreenPointer(r.x, r.z, d.x, d.z, s, "#c87dff");
    if (dx < -24 || dy < -24 || dx > W_PX + 24 || dy > H_PX + 24) continue;

    if (d.n > 0) {
      if (d.red) {
        glow(dx, dy, 16, "#ff2a5077");
        ctx.drawImage(itemsImg, 5 * 64, 0, 64, 64, dx - 9, dy - 9, 18, 18);
      } else {
        const slot = d.n > 2 ? 1 : 0;
        ctx.drawImage(itemsImg, slot * 64, 0, 64, 64, dx - 7, dy - 7, 14, 14);
      }
    } else if (d.n === -1) {
      ctx.drawImage(itemsImg, 2 * 64, 0, 64, 64, dx - 8, dy - 8, 16, 16);
    } else if (d.n === -4) {
      ctx.drawImage(itemsImg, 3 * 64, 0, 64, 64, dx - 8, dy - 8, 16, 16);
    } else if (d.n === -11) {
      glow(dx, dy, 16, "#ffd24d66");
      ctx.drawImage(itemsImg, 4 * 64, 0, 64, 64, dx - 11, dy - 11, 22, 22);
    } else if (d.n === -12) {
      glow(dx, dy, 20, "#b864ff88");
      ctx.drawImage(itemsImg, 4 * 64, 0, 64, 64, dx - 11, dy - 11, 22, 22);
      rect(dx - 3, dy - 3, 6, 6, "#e0b3ff");
    } else if (d.n === -3) {
      ctx.drawImage(coinBagSprite, dx - 7, dy - 7);
    } else if (d.n === -9) {
      ctx.drawImage(drumstickSprite, dx - 7, dy - 7);
    } else if (d.n === -10) {
      glow(dx, dy, 14, "#fff2aa66");
      ctx.drawImage(rosarySprite, dx - 7, dy - 7);
    } else {
      const col =
        d.n === -2
          ? "#ffce39"
          : d.n === -5
            ? "#97f6ff"
            : d.n === -6
              ? "#b0a3ff"
              : d.n === -7
                ? "#faf5d2"
                : "#6df491";
      rect(dx - 4, dy - 4, 9, 9, "#171224");
      rect(dx - 3, dy - 3, 7, 7, col);
      if (d.n === -7) {
        rect(dx - 2, dy - 1, 5, 1, ink);
        rect(dx, dy - 2, 1, 5, ink);
      } else rect(dx - 2, dy - 2, 2, 2, "white");
    }
  }

  // Orbit weapons (Scythes, Gold Tomes, Samsara)
  for (const o of r.orbs) {
    const X = ox + o.x * s,
      Y = oy + o.z * s;
    if (o.kind === "goldTome") {
      glow(X, Y, 10, "#ffe47a55");
      rect(X - 5, Y - 6, 10, 12, "#8f4a19");
      rect(X - 4, Y - 5, 8, 10, "#f5d78c");
      rect(X - 1, Y - 5, 2, 10, "#9c2a2a");
    } else {
      line(X - 5, Y + 4, X + 4, Y - 5, "#efdbbf", 2);
      line(
        X,
        Y - 5,
        X + 7,
        Y - 5,
        o.kind === "unionSamsara" ? "#ff9854" : "#bcf4ff",
        3,
      );
    }
  }

  // Player directional facing reticle (at feet)
  drawFacingReticle(x, y + 14, r.facingAngle, r.evo.size > 0 || r.unions.size > 0);

  // Player sprite (strictly follows r.facingLeft)
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.41, 0.41);
  if (r.cloak) ctx.globalAlpha = 0.5;
  player(r, 0, 0, moving);
  ctx.restore();

  // Player foot HP bar
  rect(x - 16, y + 21, 32, 5, "#0a0908");
  rect(
    x - 15,
    y + 22,
    Math.ceil((30 * Math.max(0, r.hp)) / r.max),
    3,
    r.fever > 0 ? "#ffd94a" : "#da2222",
  );

  // Projectiles
  for (const b of r.ammo) {
    const X = ox + b.x * s,
      Y = oy + b.z * s;
    if (b.id === "fireball" || b.id === "axe") {
      rect(X - 3, Y - 3, 7, 7, b.id === "axe" ? "#d5c8ba" : "#ff6929");
      rect(X - 1, Y - 1, 3, 3, light);
    } else if (b.id === "frostStaff" || b.id === "unionEquinox") {
      line(
        X,
        Y,
        X - cos(b.a) * 15,
        Y - sin(b.a) * 15,
        b.id === "unionEquinox" ? "#ffba5a" : "#80ecff",
        3,
      );
      rect(X - 2, Y - 2, 4, 4, "#ffffff");
    } else if (b.bad) {
      rect(X - 4, Y - 4, 8, 8, "#be1f18");
      rect(X - 2, Y - 2, 4, 4, light);
    } else {
      const evo = r.evo.has(b.id) || r.unions.has(b.id);
      line(
        X,
        Y,
        X - cos(b.a) * (evo ? 17 : 13),
        Y - sin(b.a) * (evo ? 17 : 13),
        evo ? "#ffe869" : "#fffdd1",
        evo ? 3 : 2,
      );
    }
  }

  // Visual effects
  for (const f of r.fx) {
    const X = ox + f.x * s,
      Y = oy + f.z * s,
      p = 1 - f.life / 0.25;
    if (f.type === "kill") {
      if (p < 0.52)
        for (let j = -2; j <= 2; j++)
          line(X, Y, X + j * 4, Y - 6 + abs(j) * 4, "#f3ffff", 3);
      else
        for (let j = 0; j < 9; j++)
          rect(
            X + cos(j * 4) * p * 13,
            Y + sin(j * 4) * p * 13,
            2,
            2,
            "#80e5fd",
          );
    } else if (f.type === "bolt") {
      line(X, Y, X + 6, Y - 22, "#b3f4ff", 2);
      line(X + 6, Y - 22, X - 3, Y - 55, "#ffffff", 2);
    } else if (f.type === "frost") {
      ctx.beginPath();
      ctx.arc(X, Y, f.r * s * (0.4 + 0.6 * p), 0, 2 * PI);
      ctx.strokeStyle = "#6ceeff";
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (f.type === "slash" || f.type === "evoSlash") {
      const isEvo =
        f.type === "evoSlash" ||
        ((r.evo.has("sword") || r.unions.has("unionForge")) && f.span > 1);
      ctx.save();
      ctx.translate(X, Y);
      ctx.rotate(f.a);
      const reach = f.r * s * (0.9 + 0.12 * p);
      ctx.globalAlpha = Math.min(1, 2 - p * 2);
      const steps = isEvo ? 88 : 68;
      for (let j = 0; j < steps; j++) {
        const q = j / steps,
          a = (q - 0.5) * 2 * f.span;
        if (!isEvo && q > p * 4 + 0.15) break;
        const thick = isEvo ? 12 + sin(q * PI) * 16 : 1 + sin(q * PI) * q * 24;
        line(
          cos(a) * reach,
          sin(a) * reach,
          cos(a) * (reach - thick),
          sin(a) * (reach - thick),
          isEvo ? (j % 2 ? "#ffe875" : "#ff6b35") : "#f4fcf1",
          4,
        );
      }
      ctx.restore();
    } else {
      const isEvoRing = r.evo.has("aura") || r.unions.has("unionCrown");
      ctx.beginPath();
      ctx.arc(X, Y, f.r * s * (0.5 + 0.5 * p), 0, 2 * PI);
      ctx.strokeStyle = isEvoRing ? "#ff6b2b" : "#ffc45f";
      ctx.lineWidth = isEvoRing ? 4 : 2;
      ctx.stroke();
    }
  }

  drawDamageNumbers(r, ox, oy, s, 2);
  drawHurtVignette(r);

  // Top full-width Vampire Survivors XP bar
  rect(0, 0, W_PX, 15, "#070909");
  rect(1, 1, W_PX - 2, 13, "#b49a54");
  rect(2, 2, W_PX - 4, 11, "#11101a");
  rect(
    3,
    3,
    Math.floor((W_PX - 6) * Math.min(1, r.xp / r.need)),
    9,
    r.hasArc(0) ? "#c84630" : "#2d68e0",
  );

  // Non-overlapping timer + 2-row VS equipment HUD
  const narrow = W_PX < 410;
  const timeStr =
    Math.floor(time / 60) + ":" + String(floor(time % 60)).padStart(2, "0");
  const tSize = narrow ? 2 : 3;
  const tWidth = timeStr.length * 4 * tSize;
  const timerX = narrow ? 6 : Math.round((W_PX - tWidth) * 0.5);
  const timerY = narrow ? 19 : 21;
  digits(timeStr, timerX, timerY, "#fffdeb", tSize);

  const slotSize = narrow ? 16 : 19;
  drawVsSlotBar(r, 4, narrow ? 35 : 19, slotSize);

  if (r.combo >= 12) {
    digits(`x${r.combo}`, 6, H_PX - 22, "#ffe95c", 2);
  }
}

export function render(
  t: number,
  r: Run | null,
  role: number,
  moving: boolean,
) {
  classId = r ? r.cfg.role : role;
  const spriteRow = r
    ? r.role
    : [1, 2, 5, 6, 9, 10, 11, 15, 17, 20].includes(classId)
      ? 1
      : 0;
  time = t;
  const ratio = innerWidth / innerHeight;
  const h = Math.round(
      r ? Math.max(400, 248 / ratio) : Math.max(720, 512 / ratio),
    ),
    w = Math.round(h * ratio);
  if (W_PX !== w || H_PX !== h || canvas.width !== w) {
    canvas.width = W_PX = w;
    canvas.height = H_PX = h;
    ctx.imageSmoothingEnabled = false;
  }
  if (r) {
    fieldScene(r, moving);
    return;
  }

  // Home lobby backdrop with pixel hero portrait & rising ash embers
  rect(0, 0, W_PX, H_PX, ink);
  const narrow = innerWidth < 700 && innerHeight > 540;
  const ph = narrow ? Math.min(H_PX * 0.52, W_PX * 1.32) : Math.min(H_PX, W_PX * 0.78);
  const pw = ph * 0.75,
    px = (narrow ? 0.5 : 0.73) * W_PX - pw / 2,
    py = narrow ? 0 : (H_PX - ph) / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    indexed(portraits, spriteRow * 768, 0, 768, 1024, 168, 224),
    px,
    py,
    pw,
    ph,
  );
  const shade = ctx.createLinearGradient(px, py, px + pw, py);
  shade.addColorStop(0, ink);
  shade.addColorStop(0.18, "transparent");
  shade.addColorStop(0.84, "transparent");
  shade.addColorStop(1, ink);
  ctx.fillStyle = shade;
  ctx.fillRect(px - 1, py, pw + 2, ph);
  if (narrow) {
    const fade = ctx.createLinearGradient(0, ph * 0.72, 0, ph);
    fade.addColorStop(0, "transparent");
    fade.addColorStop(1, ink);
    ctx.fillStyle = fade;
    ctx.fillRect(0, ph * 0.72, W_PX, ph * 0.28 + 1);
  }
  for (let i = 0; i < 55; i++)
    rect(
      (i * 139 + sin(t + i) * 8 + 10) % W_PX,
      H_PX - ((i * 47 + t * (4 + (i % 6))) % H_PX),
      1,
      1,
      i % 2 ? "#ff6f27" : "#ffca7c8a",
    );
  const v = ctx.createRadialGradient(
    W_PX / 2,
    H_PX / 2,
    0,
    W_PX / 2,
    H_PX / 2,
    Math.hypot(W_PX, H_PX) / 2,
  );
  v.addColorStop(0.46, "transparent");
  v.addColorStop(1, "#07050ada");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W_PX, H_PX);
}
