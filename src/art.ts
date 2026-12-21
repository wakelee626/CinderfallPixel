import { Run } from "./game";
import { W, P, arcs, skillIconIndex } from "./data";
import portraitURL from "./assets/portraits.png";
import heroURL from "./assets/heroes.png";
import enemyURL from "./assets/enemies.png";
import enemyExtraURL from "./assets/enemies-extra.png";
import weaponsIconsURL from "./assets/weapons-icons.png";
import passivesIconsURL from "./assets/passives-icons.png";
import monstersPixelURL from "./assets/monsters-pixel.png";
import itemsPixelURL from "./assets/items-pixel.png";
import worldPixelURL from "./assets/world-pixel.png";
import tilesPixelURL from "./assets/tiles-pixel.png";

const canvas = document.querySelector("canvas")!,
  g = canvas.getContext("2d")!;
let ctx = g,
  W_PX = 480,
  H_PX = 270,
  time = 0;
const { PI, cos, sin, floor, abs, atan2 } = Math;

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
  weaponsIconsImg,
  passivesIconsImg,
  monstersPixelImg,
  itemsPixelImg,
  worldPixelImg,
  tilesPixelImg,
] = [
  portraitURL,
  heroURL,
  enemyURL,
  enemyExtraURL,
  weaponsIconsURL,
  passivesIconsURL,
  monstersPixelURL,
  itemsPixelURL,
  worldPixelURL,
  tilesPixelURL,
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
    weaponsIconsImg,
    passivesIconsImg,
    monstersPixelImg,
    itemsPixelImg,
    worldPixelImg,
    tilesPixelImg,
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
  targetCtx.imageSmoothingEnabled = false;
  if (index >= 100) {
    const local = Math.max(0, Math.min(23, index - 100));
    const col = local % 6;
    const row = Math.floor(local / 6);
    targetCtx.drawImage(
      passivesIconsImg,
      col * 64,
      row * 64,
      64,
      64,
      dx,
      dy,
      dw,
      dh,
    );
  } else {
    const local = Math.max(0, Math.min(47, index));
    const col = local % 8;
    const row = Math.floor(local / 8);
    targetCtx.drawImage(
      weaponsIconsImg,
      col * 64,
      row * 64,
      64,
      64,
      dx,
      dy,
      dw,
      dh,
    );
  }
}

const skillUrlCache = new Map<number, string>();
export function skillIconUrl(index: number): string {
  const hit = skillUrlCache.get(index);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const cc = c.getContext("2d")!;
  cc.imageSmoothingEnabled = false;
  drawSkillAtlasIcon(cc, index, 0, 0, 64, 64);
  const url = c.toDataURL("image/png");
  skillUrlCache.set(index, url);
  return url;
}

const itemUrlCache = new Map<number, string>();
export function itemIconUrl(slot: number): string {
  const idx = Math.max(0, Math.min(15, slot));
  const hit = itemUrlCache.get(idx);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const cc = c.getContext("2d")!;
  cc.imageSmoothingEnabled = false;
  cc.drawImage(
    itemsPixelImg,
    (idx % 8) * 64,
    Math.floor(idx / 8) * 64,
    64,
    64,
    0,
    0,
    64,
    64,
  );
  const url = c.toDataURL("image/png");
  itemUrlCache.set(idx, url);
  return url;
}

let chestUrlMemo = "";
export function getChestImageUrl(): string {
  if (chestUrlMemo) return chestUrlMemo;
  const c = document.createElement("canvas");
  c.width = 72;
  c.height = 72;
  const cc = c.getContext("2d")!;
  cc.imageSmoothingEnabled = false;
  cc.drawImage(worldPixelImg, 2 * 72, 1 * 72, 72, 72, 0, 0, 72, 72);
  chestUrlMemo = c.toDataURL("image/png");
  return chestUrlMemo;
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
let bossDye = 0;
const dyes = [
  0, 0, 0x9971ec, 0x6887b7, 0xf6c760, 0xb84a2e, 0x56c6a7, 0xc48e4c, 0xe46132,
  0x74b447, 0xf2522e, 0x58c4f6, 0xe8b938, 0xd84654, 0x8f56d4, 0x67d2b4,
  0x8e9bb0, 0x5cd88d, 0xffaa44, 0x4f5f8c, 0x9c6cf0, 0xffdf78,
];
// Distinct pixel dyes for the 5 Map Final Bosses + Violet Arcana Boss
const bossDyes = [0, 0x9a5ef2, 0x4ca864, 0xff5424, 0x66ccff, 0xc470ff];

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
  const dyeVal =
    img === hero || img === portraits ? dyes[classId] || 0 : img === enemies ? bossDye : 0;
  const id = [
    dyeVal,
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
    const val = isActor ? v * 1.27 + contrast * 0.84 : v * 1.04 + contrast * 0.52;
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
      dyeVal &&
      (tone === 1 || tone === 3 || (tone === 2 && (img === enemies || classId % 2 === 1)))
    ) {
      const m = 0.14 + 0.145 * k;
      color =
        (Math.min(255, Math.round((dyeVal >> 16) * m)) << 16) |
        (Math.min(255, Math.round(((dyeVal >> 8) & 255) * m)) << 8) |
        Math.min(255, Math.round((dyeVal & 255) * m));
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
  const tileImg = indexed(sheet, l, t, r - l, b - t, w, h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    tileImg,
    2 * Math.round(((l - anchor) * scale) / 2),
    -h * 2,
    w * 2,
    h * 2,
  );
  ctx.restore();
}

function shadow(x: number, y: number, w: number) {
  ctx.fillStyle = "#08060db0";
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.34, 0, 0, PI * 2);
  ctx.fill();
}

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
  if (wind > 0) pose = role && wind < 0.06 ? 6 : 5;
  else if (impact > 0) pose = role ? 7 : impact > 0.06 ? 6 : 7;
  shadow(x, y + 40, 31);
  if (r.morphActive > 0) {
    glow(x, y + 12, 68, "#ff552288");
    glow(x, y + 12, 46, "#ffe86977");
  } else if (r.goldFinger > 0) {
    glow(x, y + 12, 54, "#ffd94a77");
  } else if (r.evo.size > 0 || r.unions.size > 0) {
    glow(x, y + 12, 46, r.unions.size > 0 ? "#ff683055" : "#ffbe3b44");
  }
  ctx.globalAlpha = r.cloak ? 0.32 : r.inv > 0.55 ? 0.65 : 1;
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
  ctx.imageSmoothingEnabled = false;
  paint();
  ctx = old;
  return c;
}

// Seamless 16-bit pixel biome maps built from tiles-pixel.png!
const biomeSkinsCache: HTMLCanvasElement[] = [];
function getBiomeSkin(mapIdx: number): HTMLCanvasElement {
  if (biomeSkinsCache[mapIdx]) return biomeSkinsCache[mapIdx];
  const skin = tile(384, 384, () => {
    for (let y = 0; y < 384; y += 64) {
      for (let x = 0; x < 384; x += 64) {
        ctx.drawImage(tilesPixelImg, mapIdx * 64, 0, 64, 64, x, y, 64, 64);
      }
    }
    // Subtle crossroad cobble accent for spatial navigation cue
    const roadCol =
      ["#4f463088", "#3d2f5c77", "#2b382888", "#57281e88", "#c2d8e877"][mapIdx] ||
      "#4f463088";
    rect(180, 0, 24, 384, roadCol);
    rect(0, 180, 384, 24, roadCol);
  });
  biomeSkinsCache[mapIdx] = skin;
  return skin;
}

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
        ch === ":"
          ? "02020"
          : ch === "x"
            ? "05250"
            : ch === "+"
              ? "02720"
              : glyphs[+ch] || "00000";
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

// Vampire Survivors 2-Row Pixel Equipment HUD (crisp nearest-neighbor 16x16 icons!)
function drawVsSlotBar(r: Run, x0: number, y0: number, slotSize: number) {
  const gap = 2;
  const weaponIds = [
    ...Object.keys(r.level).filter((id) => W[id] && !r.merged.has(id)),
    ...Array.from(r.unions),
  ].slice(0, 8);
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
    drawSkillAtlasIcon(
      ctx,
      iconIdx,
      x + 1,
      y + 1,
      slotSize - 2,
      slotSize - 2,
    );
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

  const weaponCols = Math.max(6, weaponIds.length);
  const passiveCols = Math.max(6, passiveIds.length);
  for (let i = 0; i < weaponCols; i++) {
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

// Map biome creature IDs to pixel rows in monsters-pixel.png (ZERO polygon fallback!)
function biomeMonsterRow(id: string): number {
  if (/wolf|hound|predator|rat/.test(id)) return 3;
  if (/viper|worm|burrow|serpent|lizard|salamander|strangler/.test(id)) return 5;
  if (/crab|beetle|bug|spore/.test(id)) return 6;
  if (/treant/.test(id)) return 7;
  if (/lavaslime|flameimp/.test(id)) return 8;
  if (/mammoth/.test(id)) return 9;
  if (/archer|vulture|goblin/.test(id)) return 10;
  return -1;
}

const posesCache = new Map<string, HTMLCanvasElement>();
const biomeMonsterCache = new Map<string, HTMLCanvasElement>();

function biomeTintMode(id: string): string {
  if (/ice|frost|snow/i.test(id)) return "ice";
  if (/molten|lava|flame|ember/i.test(id)) return "fire";
  if (/abyss|shadow|void/i.test(id)) return "abyss";
  return "";
}

function getBiomeMonsterStamp(
  bRow: number,
  alt: number,
  tint: string,
): HTMLCanvasElement {
  const key = `${bRow}_${alt}_${tint}`;
  const hit = biomeMonsterCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 72;
  c.height = 72;
  const cc = c.getContext("2d")!;
  cc.imageSmoothingEnabled = false;
  cc.drawImage(monstersPixelImg, alt * 72, bRow * 72, 72, 72, 0, 0, 72, 72);
  if (tint) {
    const imgData = cc.getImageData(0, 0, 72, 72);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 64) continue;
      const r = d[i],
        gCh = d[i + 1],
        b = d[i + 2];
      // Keep crisp 1px dark ink outlines intact
      if (r + gCh + b < 72) continue;
      const lum = (0.3 * r + 0.57 * gCh + 0.13 * b) / 255;
      if (tint === "ice") {
        d[i] = Math.min(255, Math.round(r * 0.25 + (115 + 135 * lum) * 0.75));
        d[i + 1] = Math.min(255, Math.round(gCh * 0.25 + (175 + 80 * lum) * 0.75));
        d[i + 2] = Math.min(255, Math.round(b * 0.2 + (220 + 35 * lum) * 0.8));
      } else if (tint === "fire") {
        d[i] = Math.min(255, Math.round(r * 0.3 + (195 + 60 * lum) * 0.7));
        d[i + 1] = Math.min(255, Math.round(gCh * 0.25 + (68 + 135 * lum) * 0.75));
        d[i + 2] = Math.min(255, Math.round(b * 0.2 + (24 + 48 * lum) * 0.8));
      } else if (tint === "abyss") {
        d[i] = Math.min(255, Math.round(r * 0.3 + (125 + 100 * lum) * 0.7));
        d[i + 1] = Math.min(255, Math.round(gCh * 0.25 + (65 + 75 * lum) * 0.75));
        d[i + 2] = Math.min(255, Math.round(b * 0.3 + (175 + 80 * lum) * 0.7));
      }
    }
    cc.putImageData(imgData, 0, 0);
  }
  biomeMonsterCache.set(key, c);
  return c;
}

function drawItemSlot(slot: number, x: number, y: number, size: number) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    itemsPixelImg,
    (slot % 8) * 64,
    Math.floor(slot / 8) * 64,
    64,
    64,
    x - (size >> 1),
    y - (size >> 1),
    size,
    size,
  );
}

function drawWorldProp(slot: number, x: number, y: number, size: number) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    worldPixelImg,
    (slot % 4) * 72,
    Math.floor(slot / 4) * 72,
    72,
    72,
    x - (size >> 1),
    y - (size >> 1),
    size,
    size,
  );
}

function fieldScene(r: Run, moving: boolean) {
  const s = r.map.scale,
    [sx, sy] = getShakeOffset(r, 12),
    x = (W_PX >> 1) + sx,
    y = (H_PX >> 1) + sy,
    ox = Math.round(x - r.x * s),
    oy = Math.round(y - r.z * s);

  const skin = getBiomeSkin(r.cfg.map);
  for (let i = (ox % 384) - 384; i < W_PX; i += 384)
    for (let j = (oy % 384) - 384; j < H_PX; j += 384)
      ctx.drawImage(skin, i, j);

  if (r.cfg.inverse) {
    rect(0, 0, W_PX, H_PX, "#3a0e282e");
  }

  // Stage boundary ring
  ctx.beginPath();
  ctx.arc(ox, oy, r.radius * s, 0, 2 * PI);
  ctx.strokeStyle = r.cfg.inverse ? "#d97cff" : "#f6ca74";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Fixed Stage Ground Passives & Yellow Sign Relics
  for (const si of r.stageItems) {
    if (si.taken) continue;
    const isYellow = ["silverRing", "goldRing", "metaglioL", "metaglioR"].includes(si.id);
    drawOffscreenPointer(r.x, r.z, si.x, si.z, s, isYellow ? "#ffe066" : "#5cf29c");
    const sxP = Math.round(ox + si.x * s);
    const syP = Math.round(oy + si.z * s);
    if (sxP < -28 || syP < -28 || sxP > W_PX + 28 || syP > H_PX + 28) continue;
    const bob = Math.round(sin(time * 3.2 + si.x) * 2.5);
    glow(sxP, syP, 20, isYellow ? "#ffe06655" : "#4ce89055");
    drawWorldProp(5, sxP, syP + 4, 24);
    drawSkillAtlasIcon(ctx, skillIconIndex(si.id), sxP - 9, syP - 11 + bob, 18, 18);
  }

  // Guarded Character Coffin
  if (r.coffin) {
    if (!r.coffin.opened) {
      drawOffscreenPointer(r.x, r.z, r.coffin.x, r.coffin.z, s, "#63f5ff");
    }
    const cx = Math.round(ox + r.coffin.x * s);
    const cy = Math.round(oy + r.coffin.z * s);
    if (cx > -36 && cx < W_PX + 36 && cy > -36 && cy < H_PX + 36) {
      glow(cx, cy, 24, r.coffin.opened ? "#63f5ff44" : "#ffd95e55");
      drawWorldProp(r.coffin.opened ? 4 : 3, cx, cy, 28);
    }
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
    drawItemSlot(14, dx, dy, 20);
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

  // Enemies, Relics & Destructible Light Sources (100% crisp pixel sprites!)
  for (const e of r.en) {
    const X = Math.round(ox + e.x * s),
      Y = Math.round(oy + e.z * s);
    if (e.hidden > 0) continue;

    if (e.tag === "light") {
      if (X < -28 || X > W_PX + 28 || Y < -28 || Y > H_PX + 28) continue;
      const frame = floor(time * 6 + e.phase) % 2;
      glow(X, Y - 4, 16, "#ff993344");
      drawWorldProp(frame, X, Y, 22);
      continue;
    }

    if (e.tag === "relic") {
      drawOffscreenPointer(r.x, r.z, e.x, e.z, s, "#84faff");
      if (X > -28 && X < W_PX + 28 && Y > -28 && Y < H_PX + 28) {
        glow(X, Y, 16, "#5de8f544");
        drawWorldProp(2, X, Y, 24);
      }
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

    const bRow = e.kind < 3 && e.kind !== 1 ? biomeMonsterRow(e.tag === "goblin" ? "goblin" : e.id) : -1;
    if (bRow >= 0) {
      const alt = floor(time * 6 + e.phase) % 2;
      const sz = Math.round(20 + e.r * 20);
      const tint = bRow === 3 || bRow === 2 || bRow === 1 || bRow === 6 ? biomeTintMode(e.id) : "";
      ctx.save();
      ctx.translate(X, Y);
      if (X < x) ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = false;
      if (tint) {
        const stamp = getBiomeMonsterStamp(bRow, alt, tint);
        ctx.drawImage(stamp, 0, 0, 72, 72, -(sz >> 1), -(sz >> 1), sz, sz);
      } else {
        ctx.drawImage(
          monstersPixelImg,
          alt * 72,
          bRow * 72,
          72,
          72,
          -(sz >> 1),
          -(sz >> 1),
          sz,
          sz,
        );
      }
      ctx.restore();
    } else if (e.kind === 4 || e.kind === 5) {
      const alt = floor(time * 5 + e.phase) % 2;
      const flipRight = X < x;
      const cacheKey = `ex_${e.kind}_${alt}_${Number(flipRight)}`;
      let stamp = posesCache.get(cacheKey);
      if (!stamp) {
        const frame = extraEnemyFrames[e.kind][alt];
        const targetH = e.kind === 4 ? 44 : 30;
        stamp = tile(96, 96, () => {
          if (e.kind === 4) glow(48, 72, 24, "#ffa02966");
          else glow(48, 72, 16, "#58e8ff33");
          bossDye = 0;
          drawPose(
            enemiesExtra,
            frame,
            48,
            84,
            targetH / (frame[3] - frame[1]),
            flipRight,
          );
        });
        posesCache.set(cacheKey, stamp);
      }
      ctx.drawImage(stamp, X - 48, Y - 72);
    } else {
      const [t, b] = rows[e.kind];
      const alt = floor(time * (e.kind === 1 ? 8 : 5) + e.phase) % 2;
      const n = e.kind === 3 ? 554 : 542;
      const flipRight = X < x;
      const isArcBoss = e.tag === "arcanaBoss";
      const dyeIdx = isArcBoss ? 5 : e.tag === "boss" ? r.cfg.map : 0;
      const cacheKey = `en_${e.kind}_${alt}_${Number(flipRight)}_${dyeIdx}`;
      let stamp = posesCache.get(cacheKey);
      if (!stamp) {
        const targetH =
          e.kind === 3 ? 66 : e.kind === 2 ? 34 : e.kind === 1 ? 24 : 26;
        stamp = tile(100, 96, () => {
          if (isArcBoss) glow(50, 72, 30, "#a855f788");
          bossDye = e.kind === 3 ? bossDyes[dyeIdx] || 0 : 0;
          drawPose(
            enemies,
            [alt ? n : 0, t, alt ? 1086 : n, b, alt ? 819 : 275],
            50,
            84,
            targetH / (b - t),
            flipRight,
          );
          bossDye = 0;
        });
        posesCache.set(cacheKey, stamp);
      }
      ctx.drawImage(stamp, X - 50, Y - 74);
    }

    if (
      e.tag === "named" ||
      e.kind === 3 ||
      e.tag === "guard" ||
      e.tag === "coffinGuard" ||
      e.tag === "arcanaBoss"
    ) {
      ctx.font = "bold 9px system-ui";
      ctx.textAlign = "center";
      ctx.fillStyle = "#0c0713";
      const tag =
        e.tag === "guard"
          ? "宝箱守卫"
          : e.tag === "coffinGuard"
            ? "古棺守卫"
            : e.name;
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

  // Drops using unified 16-bit pixel items-pixel.png!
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
        drawItemSlot(2, dx, dy, 18);
      } else {
        drawItemSlot(d.n > 2 ? 1 : 0, dx, dy, 14);
      }
    } else if (d.n === -1) drawItemSlot(3, dx, dy, 15);
    else if (d.n === -2) drawItemSlot(4, dx, dy, 12);
    else if (d.n === -3) drawItemSlot(5, dx, dy, 16);
    else if (d.n === -4) drawItemSlot(6, dx, dy, 16);
    else if (d.n === -5) drawItemSlot(7, dx, dy, 16);
    else if (d.n === -6) drawItemSlot(8, dx, dy, 16);
    else if (d.n === -7) drawItemSlot(9, dx, dy, 16);
    else if (d.n === -9) drawItemSlot(10, dx, dy, 16);
    else if (d.n === -10) {
      glow(dx, dy, 14, "#fff2aa66");
      drawItemSlot(11, dx, dy, 16);
    } else if (d.n === -11) {
      glow(dx, dy, 16, "#ffd24d66");
      drawItemSlot(14, dx, dy, 20);
    } else if (d.n === -12) {
      glow(dx, dy, 20, "#b864ff88");
      drawItemSlot(15, dx, dy, 20);
    } else if (d.n === -13) drawItemSlot(12, dx, dy, 16);
    else if (d.n === -14) drawItemSlot(13, dx, dy, 16);
    else if (d.n === -15) {
      glow(dx, dy, 16, "#ffe45e88");
      drawWorldProp(7, dx, dy, 18);
    } else {
      // -8 Relic Gear
      rect(dx - 5, dy - 5, 11, 11, "#120d16");
      rect(dx - 4, dy - 4, 9, 9, "#5ef295");
      rect(dx - 2, dy - 2, 3, 3, "#ffffff");
    }
  }

  // Orbit weapons (Scythes, Gold Tomes, Samsara)
  for (const o of r.orbs) {
    const X = ox + o.x * s,
      Y = oy + o.z * s;
    if (o.kind === "goldTome") {
      glow(X, Y, 10, "#ffe47a55");
      drawSkillAtlasIcon(ctx, 12, X - 7, Y - 7, 14, 14);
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

  // Player directional facing reticle (strictly manual facingAngle)
  drawFacingReticle(x, y + 14, r.facingAngle, r.evo.size > 0 || r.unions.size > 0);

  // Player sprite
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
    r.morphActive > 0
      ? "#ff8833"
      : r.goldFinger > 0 || r.fever > 0
        ? "#ffd94a"
        : "#da2222",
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

  // Non-overlapping timer + 2-row VS pixel equipment HUD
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
  const ph = narrow
    ? Math.min(H_PX * 0.52, W_PX * 1.32)
    : Math.min(H_PX, W_PX * 0.78);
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
