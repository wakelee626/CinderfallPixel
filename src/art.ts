import arsenalUrl from "./assets/arsenal.png";
const arsenalSheet = new Image();
arsenalSheet.src = arsenalUrl;
import elementsUrl from "./assets/elements.png";
import frostUrl from "./assets/frost.png";
import contactUrl from "./assets/contact.png";
import signatures from "./data/weapon-fx.json";
import weaponAtlas from "./assets/weapon-fx.png";
const weaponFX = new Image();
weaponFX.dataset.weaponFx = "true";
weaponFX.src = weaponAtlas;
import actorUrls from "./sprites/sheets";
import frames from "./sprites/index.json";
import { Run } from "./game";
import { armIndex, W, P, arcs, skillIconIndex } from "./data";
import spellsURL from "./assets/spells.png";
import weaponsIconsURL from "./assets/arms.png";
import passivesIconsURL from "./assets/charms.png";
import itemsPixelURL from "./assets/spoils.png";
import worldPixelURL from "./assets/world-pixel.png";
import tilesPixelURL from "./assets/tiles-pixel.png";

const canvas = document.querySelector("canvas")!,
  g = canvas.getContext("2d")!;
let pixelX = 1,
  pixelY = 1;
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
  spells,
  weaponsIconsImg,
  passivesIconsImg,
  itemsPixelImg,
  worldPixelImg,
  tilesPixelImg,
] = [
  spellsURL,
  weaponsIconsURL,
  passivesIconsURL,
  itemsPixelURL,
  worldPixelURL,
  tilesPixelURL,
].map((url) => {
  const image = new Image();
  image.src = url;
  return image;
});

const actors = actorUrls.map((src, index) => {
  const img = new Image();
  img.dataset.actor = String(index);
  img.src = src;
  return img;
});
const impacts = new Image();
impacts.src = contactUrl;
function burst(
  row: number,
  x: number,
  y: number,
  t: number,
  size: number,
  alpha = 1,
  a = 0,
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(a);
  ctx.globalAlpha *= alpha;
  ctx.drawImage(
    impacts,
    Math.min(7, Math.max(0, floor(t * 8))) * 96,
    row * 96,
    96,
    96,
    -size / 2,
    -size / 2,
    size,
    size,
  );
  ctx.restore();
}
const skillFx = [
  3, 5, 9, 8, 4, 6, 5, 3, 8, 1, 3, 9, 7, 6, 0, 6, 5, 3, 9, 5, 4, 9, 8, 8, 8, 3,
  4, 4, 4, 4, 2, 1, 5, 7,
];
function castFx(
  row: number,
  x: number,
  y: number,
  a: number,
  wind: number,
  recovery: number,
  r: number,
) {
  const fx = skillFx[row],
    color = [
      "#ffd686",
      "#f0bb83",
      "#ff7766",
      "#ff7144",
      "#92edff",
      "#d482ff",
      "#ae9dff",
      "#ffe783",
      "#ff6430",
      "#bd9cff",
    ][fx];
  if (wind > 0) {
    const t = 1 - wind / 0.36;
    // Converging motes and a directional warning for lunges.
    for (let n = 0; n < 12; n++) {
      const theta = (n * PI) / 6 + t,
        radius = r * (1.6 - t);
      rect(
        x + cos(theta) * radius,
        y + sin(theta) * radius * 0.62 - t * 10,
        2,
        2,
        color,
      );
    }
    if ([0, 7, 16, 17, 25, 28, 30].includes(row)) {
      for (let k = 1; k < 9; k++)
        rect(x + cos(a) * k * 9, y + sin(a) * k * 9, 2 + t * 2, 2, color);
    }
    if ([2, 4, 5, 8, 15, 19, 24, 27, 33].includes(row))
      burst(
        18,
        x,
        y + r * 0.25,
        t,
        r * 2.4,
        vfxPrefs.opacity * (0.36 + t * 0.42),
      );
    glow(x, y - 10, r * 0.7, color + "55");
  } else if (recovery > 0) {
    const t = 1 - recovery / 0.36;
    if (row === 18 || row === 20) {
      burst(
        19,
        x + cos(a) * r,
        y + sin(a) * r - r * 0.4,
        t,
        r * 3,
        vfxPrefs.opacity,
      );
      return;
    }
    burst(
      fx,
      x + cos(a) * r * 0.32,
      y + sin(a) * r * 0.32 - (fx === 3 || fx === 8 ? r * 0.7 : r * 0.22),
      t,
      r * 3.2,
      vfxPrefs.opacity * (1 - 0.65 * t),
    );
  }
}
// PixelFX ice/freeze, 36 selected frames without the demo actor.
// See docs/PixelFX-LICENSE.txt. Each 176x128 cell pivots at (88,108).
const elements = new Image();
elements.src = elementsUrl;
const frostSheet = new Image();
frostSheet.src = frostUrl;

// Canvas draws loaded images directly. Eager decode() can fail under memory
// pressure even when the browser has successfully loaded a valid sprite.
function loadAsset(img: HTMLImageElement, index: number) {
  return new Promise<void>((resolve, reject) => {
    const done = () => {
      img.onload = img.onerror = null;
      if (img.naturalWidth && img.naturalHeight) resolve();
      else reject(new Error("Sprite " + index + " failed to load"));
    };
    if (img.complete) done();
    else img.onload = img.onerror = done;
  });
}

export const readyAssets = Promise.all(
  [
    impacts,
    weaponFX,
    ...actors,
    spells,
    weaponsIconsImg,
    passivesIconsImg,
    itemsPixelImg,
    worldPixelImg,
    tilesPixelImg,
    frostSheet,
    elements,
    arsenalSheet,
  ].map(loadAsset),
);

function frostFrame(frame: number, x: number, feet: number, height: number) {
  const k = height / 56;
  ctx.drawImage(
    frostSheet,
    (frame % 6) * 176,
    floor(frame / 6) * 128,
    176,
    128,
    Math.round(x - 88 * k),
    Math.round(feet - 108 * k),
    Math.round(176 * k),
    Math.round(128 * k),
  );
}

function drawFreeze(
  e: Run["en"][number],
  x: number,
  feet: number,
  scale: number,
) {
  if (e.freezeStart === undefined || e.frozen <= -0.36) return;
  const elapsed = e.age - e.freezeStart;
  // Compress both transitions on short boss freezes. Refreshes keep the shell.
  const edge = Math.min(0.19, (elapsed + e.frozen) * 0.4);
  let frame: number;
  if (e.frozen <= 0) frame = 24 + Math.min(11, floor(-e.frozen / 0.03));
  else if (elapsed < edge) frame = floor((8 * elapsed) / edge);
  else if (e.frozen < edge) frame = 20 + floor(4 * (1 - e.frozen / edge));
  else frame = 8 + (floor(elapsed * 10 + Math.abs(e.phase) * 5) % 12);

  const alpha = ctx.globalAlpha;
  ctx.globalAlpha *= vfxPrefs.opacity * (frame >= 24 ? 0.78 : 0.85);
  frostFrame(frame, x, feet + 1, Math.round(scale * 100));
  ctx.globalAlpha = alpha;
}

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
  const idx = Math.max(0, Math.min(23, slot));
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

const worldPropCache = new Map<number, string>();
export function worldPropUrl(slot: number): string {
  const idx = Math.max(0, Math.min(7, slot));
  const hit = worldPropCache.get(idx);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 72;
  c.height = 72;
  const cc = c.getContext("2d")!;
  cc.imageSmoothingEnabled = false;
  cc.drawImage(
    worldPixelImg,
    (idx % 4) * 72,
    Math.floor(idx / 4) * 72,
    72,
    72,
    0,
    0,
    72,
    72,
  );
  const url = c.toDataURL("image/png");
  worldPropCache.set(idx, url);
  return url;
}

export const vfxPrefs = {
  opacity: 1,
  dmgMode: 2 as 0 | 1 | 2, // 2: all, 1: crits/weakness only, 0: off
};
try {
  const raw = localStorage.getItem("pixelPrefs");
  if (raw) {
    const p = JSON.parse(raw);
    if ([1, 0.6, 0.3].includes(p?.opacity)) vfxPrefs.opacity = p.opacity;
    if ([0, 1, 2].includes(p?.dmgMode)) vfxPrefs.dmgMode = p.dmgMode;
  }
} catch {}

export function saveVfxPrefs() {
  try {
    localStorage.setItem("pixelPrefs", JSON.stringify(vfxPrefs));
  } catch {}
}

// 16-bit Pixel-Art Stained-Glass Gothic Hero Portrait Cards (replaces realistic AI paintings!)
function ditherBand(
  x0: number,
  y0: number,
  w: number,
  h: number,
  cA: string,
  cB: string,
  step = 1,
) {
  rect(x0, y0, w, h, cA);
  for (let py = y0; py < y0 + h; py += step) {
    for (let px = x0 + ((py / step) & 1) * step; px < x0 + w; px += step * 2) {
      rect(px, py, step, step, cB);
    }
  }
}

const portraits = new Map<number, HTMLCanvasElement>();
function face(id: number) {
  let pic = portraits.get(id);
  if (!pic) {
    const sig = signatures[id] || { color: "#d97724", light: "#ffe29a" };
    // Native 64x86 integer pixel canvas for authentic razor-sharp 16-bit pixel card
    pic = tile(64, 86, () => {
      rect(0, 0, 64, 86, "#0d0912");
      rect(2, 2, 60, 82, "#161120");
      ditherBand(4, 16, 56, 14, "#161120", "#21182d", 1);
      rect(4, 30, 56, 34, "#21182d");
      ditherBand(4, 52, 56, 14, "#21182d", "#15101b", 1);
      rect(4, 66, 56, 16, "#18131d");

      // Pixel Gothic Stained-Glass Pointed Arch in Hero's Signature Palette
      for (let row = 0; row < 48; row++) {
        const y = 10 + row;
        const half = row < 16 ? Math.min(20, 6 + Math.floor(row * 1.05)) : 20;
        rect(32 - half - 1, y, half * 2 + 2, 1, "#3b2c2a");
        rect(
          32 - half,
          y,
          half * 2,
          1,
          row % 6 === 0 ? "#130e18" : sig.color + "33",
        );
      }
      // Stained-glass rose emblem behind hero head
      for (let dy = -8; dy <= 8; dy++) {
        for (let dx = -8; dx <= 8; dx++) {
          const d2 = dx * dx + dy * dy;
          if (d2 <= 68 && d2 >= 44) rect(32 + dx, 25 + dy, 1, 1, "#47352b");
          else if (d2 < 44 && (dx === 0 || dy === 0))
            rect(32 + dx, 25 + dy, 1, 1, "#18121e");
          else if (d2 < 44)
            rect(
              32 + dx,
              25 + dy,
              1,
              1,
              (dx + dy) & 1 ? sig.color + "66" : sig.light + "44",
            );
        }
      }

      // Stepped pixel stone pedestal floor
      rect(8, 70, 48, 3, "#4e3e36");
      rect(10, 70, 44, 1, "#8c7051");
      rect(6, 73, 52, 9, "#241b22");
      for (let bx = 8; bx < 56; bx += 8) rect(bx, 74, 1, 7, "#140e14");

      // Draw native pixel hero sprite in signature 3/4 combat pose + weaponFX gleam!
      const dir = 1; // Southeast 3/4 front-facing
      const poseFrame = 22; // Signature strike frame
      const fIdx = dir * 34 + poseFrame;
      const [u, v, w, h, dx, dy] = frames[id][fIdx];
      const scale = Math.min(0.64, 52 / Math.max(1, w), 62 / Math.max(1, h));
      const sw = Math.max(1, Math.round(w * scale));
      const sh = Math.max(1, Math.round(h * scale));
      const footX = 32;
      const footY = 71;
      ctx.imageSmoothingEnabled = false;
      rect(footX - 11, footY - 1, 22, 3, "#09060d");
      ctx.drawImage(
        actors[id],
        u,
        v,
        w,
        h,
        Math.round(footX + dx * scale),
        Math.round(footY + dy * scale),
        sw,
        sh,
      );
      const fxScale = scale / 0.45;
      ctx.drawImage(
        weaponFX,
        ((id % 5) * 16 + (poseFrame - 16)) * 80,
        (floor(id / 5) * 8 + dir) * 80,
        80,
        80,
        Math.round(footX - 40 * fxScale),
        Math.round(footY - 58 * fxScale),
        Math.round(80 * fxScale),
        Math.round(80 * fxScale),
      );

      // Ornate 16-bit Pixel Frame + Corner Rivets
      rect(0, 0, 64, 1, "#5c442c");
      rect(0, 85, 64, 1, "#2a1c14");
      rect(0, 0, 1, 86, "#5c442c");
      rect(63, 0, 1, 86, "#2a1c14");
      rect(1, 1, 62, 1, "#c89b54");
      rect(1, 84, 62, 1, "#6b4d2b");
      rect(1, 1, 1, 84, "#c89b54");
      rect(62, 1, 1, 84, "#6b4d2b");
      for (const [cx, cy] of [
        [2, 2],
        [59, 2],
        [2, 81],
        [59, 81],
      ]) {
        rect(cx, cy, 3, 3, "#3b2818");
        rect(cx, cy, 2, 2, "#ffe08a");
      }
    });
    portraits.set(id, pic);
  }
  return pic;
}
const thumbCache = new Map<number, string>();
export function portraitUrl(id: number) {
  let url = thumbCache.get(id);
  if (!url) {
    url = face(id).toDataURL("image/png");
    thumbCache.set(id, url);
  }
  return url;
}
function shadow(x: number, y: number, w: number) {
  ctx.fillStyle = "#08060db0";
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.34, 0, 0, PI * 2);
  ctx.fill();
}

function drawFacingReticle(
  x: number,
  y: number,
  angle: number,
  evolved: boolean,
) {
  const rx = 15;
  const ry = 10;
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

// Keep footprints in world space so turns and stops never drag old dust.
type StepMark = { x: number; z: number; angle: number; born: number };
const steps = new WeakMap<Run, { beat: number; marks: StepMark[] }>();
const dustColors = ["#dac695", "#bea2a0", "#dcad7d", "#b19ad1", "#ccf5ff"];
function drawSteps(r: Run, x: number, y: number, moving: boolean) {
  const beat = floor((r.stride * 9) / 8 + (r.cfg.role * 0.251) / PI + 0.5);
  let track = steps.get(r);
  if (!track) {
    track = { beat, marks: [] };
    steps.set(r, track);
  }
  const s = r.map.scale * (W_PX < H_PX ? 1.16 : 1);
  const floating = [6, 11, 20].includes(r.cfg.role);
  if (beat !== track.beat) {
    track.beat = beat;
    if (moving) {
      const angle = r.facingAngle,
        side = beat % 2 ? 3 : -3;
      track.marks.push({
        x: r.x - (side * sin(angle)) / s,
        z: r.z + (side * cos(angle)) / s,
        angle,
        born: r.time,
      });
    }
  }
  const marks = track.marks;
  while (marks.length && r.time - marks[0].born >= 0.24) marks.shift();
  const alpha = ctx.globalAlpha;
  for (const m of marks) {
    const t = (r.time - m.born) / 0.24;
    const px = x + (m.x - r.x) * s,
      py = y + (m.z - r.z) * s;
    ctx.globalAlpha =
      alpha * vfxPrefs.opacity * (r.cloak ? 0.2 : 0.7) * (1 - t * t);
    const color = floating
      ? signatures[r.cfg.role].light
      : dustColors[r.cfg.map];
    for (let i = -1; i <= 1; i++) {
      const a = m.angle + i * 0.74,
        d = 1 + t * (i ? 6 : 10);
      const u = px - cos(a) * d,
        v = py - sin(a) * d - t * (floating ? 8 : 3);
      rect(u, v, t > 0.48 ? 1 : 2, 1, color);
      if (!i && t < 0.36) rect(u, v - 1, 1, 2, color);
    }
  }
  ctx.globalAlpha = alpha;
}

// Wind has already consumed one simulation tick on its first render.
// Spread poses over visible ticks, preserving the first and last key poses.
function attackPose(duration: number, remaining: number, wind: boolean) {
  const start = wind ? 1 : 0;
  const ticks = Math.ceil(duration * 60 - 1e-8) - 1 - start;
  const progress = ((duration - remaining) * 60 - start) / Math.max(1, ticks);
  return Math.round(Math.max(0, Math.min(1, progress)) * (wind ? 5 : 9));
}

function player(r: Run, x: number, y: number, moving: boolean) {
  const facing =
    r.wind > 0 ? r.primaryFacing : r.impact > 0 ? r.a : r.facingAngle;
  const frame =
    r.wind > 0
      ? 16 + attackPose(r.windDuration, r.wind, true)
      : r.impact > 0
        ? 22 + attackPose(r.impactDuration, r.impact, false)
        : moving
          ? floor(r.stride * 9) % 16
          : 32 + (floor(time * 2) % 2);
  shadow(x, y + 12, 10);
  drawSteps(r, x, y + 12, moving);
  if (r.morphActive > 0 || r.goldFinger > 0 || r.evo.size || r.unions.size)
    glow(x, y, 26, r.morphActive > 0 ? "#ff652899" : "#feca5544");
  ctx.save();

  ctx.globalAlpha =
    r.hurtFlash > 0.215 ? 1 : r.cloak ? 0.36 : r.inv > 0.55 ? 0.68 : 1;
  paintActor(
    r.cfg.role,
    facing,
    frame,
    x,
    y + 12,
    W_PX < H_PX ? 0.35 : 0.41,
    r.hurtFlash > 0.215 ? "hurt" : "",
  );
  ctx.restore();
  if (frame >= 16 && frame < 32) {
    const id = r.cfg.role,
      dir = octant(facing);
    const k = (W_PX < H_PX ? 0.35 : 0.41) / 0.45;
    ctx.save();
    ctx.globalAlpha = vfxPrefs.opacity;
    ctx.drawImage(
      weaponFX,
      ((id % 5) * 16 + frame - 16) * 80,
      (floor(id / 5) * 8 + dir) * 80,
      80,
      80,
      Math.round(x - 40 * k),
      Math.round(y + 12 - 58 * k),
      Math.round(80 * k),
      Math.round(80 * k),
    );
    ctx.restore();
  }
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
    // Seeded material variation, baked only once per biome.
    let seed = 39481 + mapIdx;
    const rand = (n: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return floor((n * seed) / 4294967296);
    };
    for (let i = 0; i < 115; i++) {
      const x = rand(384),
        y = rand(384);
      const shade =
        i % 3
          ? "#08071119"
          : ["#95853f18", "#78649019", "#66803a18", "#ca5c3012", "#8fb8c21a"][
              mapIdx
            ];
      for (let j = 0; j < 15; j++)
        rect(
          x + rand(23) - 11,
          y + rand(14) - 7,
          rand(18) + 3,
          rand(5) + 2,
          shade,
        );
    }
    if (mapIdx === 0) {
      for (let i = 0; i < 740; i++) {
        const x = rand(384),
          y = rand(384);
        rect(x - 2, y, 6, 1, "#14140c6f");
        for (let b = -1; b <= 1; b++)
          line(
            x + b,
            y - 1,
            x + b * 2 + 1,
            y - 2 - rand(4),
            rand(3) ? "#87834255" : "#b9aa5759",
          );
      }
      for (let x = 0; x < 384; x++) {
        const y = 186 + Math.round(8 * sin((2 * PI * x) / 384)) + rand(4);
        rect(x, y - 11, 1, 22 + rand(5), "#69503594");
        for (let j = 0; j < 5; j++)
          rect(
            x,
            y + rand(31) - 15,
            rand(3) + 1,
            1,
            j % 2 ? "#a68e6352" : "#24191155",
          );
      }
    } else if (mapIdx === 1) {
      for (let x = 0; x < 384; x += 16) {
        rect(x, 174, 7, 37, "#120e19");
        rect(x + 1, 175, 5, 34, "#4e3e35");
        rect(x + 1, 175, 1, 32, "#79604a");
        rect(x + 3, 180 + rand(5), 1, 17, "#211a20");
      }
      for (const y of [181, 201]) {
        rect(0, y, 384, 5, "#141220");
        rect(0, y, 384, 3, "#524e57");
        rect(0, y, 384, 1, "#908b89");
        for (let x = 3; x < 384; x += 16) rect(x, y, 2, 2, "#282635");
      }
    } else if (mapIdx === 3) {
      for (let y = 0; y < 384; y += 24) {
        for (let x = 151; x < 231; x += 40) {
          rect(x, y, 40, 24, "#120e15a8");
          rect(x + 1, y + 1, 38, 22, rand(2) ? "#54332d88" : "#61423a77");
          rect(x + 2, y + 1, 34, 1, "#a678535d");
          for (let j = 0; j < 24; j++)
            rect(x + rand(36), y + rand(22), 2, 1, "#14101656");
        }
      }
      for (const x of [147, 233]) rect(x, 0, 2, 384, "#c3844466");
    }
    for (let i = 0; i < 34; i++) {
      let x = rand(330) + 27,
        y = rand(340) + 22;
      if (
        (mapIdx === 3 && abs(x - 192) < 63) ||
        (mapIdx === 1 && abs(y - 192) < 34)
      )
        continue;
      if (mapIdx === 1 || mapIdx === 0) {
        for (let k = 0; k < 4; k++) {
          const u = x + rand(10),
            v = y + rand(5),
            h = mapIdx === 1 ? 3 + rand(7) : 1 + rand(2);
          rect(u, v, 6, 2, "#0b0c1799");
          rect(u + 1, v - h, 4, h, mapIdx ? "#493859" : "#504634");
          rect(u + 2, v - h - 1, 2, h, mapIdx ? "#73568a" : "#89734e");
          rect(u + 2, v - h - 1, 1, 2, mapIdx ? "#ae93be" : "#ab925f");
        }
        continue;
      }
      const root = mapIdx === 2,
        ice = mapIdx === 4;
      const drift = rand(9) - 4;
      const edge = root ? "#81644371" : ice ? "#d6f4ff9a" : "#f45122ac";
      for (let j = 0; j < 9; j++) {
        const u = x + drift + rand(7) - 3,
          v = y + 1 + rand(3);
        line(
          x - 1,
          y,
          u - 1,
          v,
          ice ? "#30506b48" : root ? "#120f124f" : "#18080c7d",
          ice ? 2 : 3,
        );
        line(x, y, u, v, edge);
        if (j % 3 === 1) line(x, y, x + rand(17) - 8, y - 4, edge);
        if (root) rect(x + rand(9) - 4, y, 3, 2, "#59683182");
        if (!root && rand(4) === 0)
          rect(x, y, 2, 1, ice ? "#eeeefaab" : "#ffb044bf");
        x = u;
        y = v;
      }
    }
  });
  // A second, finer pixel grid gives each material its own texture at full screen.
  const size = 384 * 3;
  const detailed = tile(size, size, () => {
    ctx.drawImage(skin, 0, 0, size, size);
    let seed = 9127 + mapIdx;
    const roll = (n: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return floor((seed * n) / 4294967296);
    };
    const highlight = [
      "#dfbd7770",
      "#cfa9eb88",
      "#acd76966",
      "#fa995e85",
      "#efffffab",
    ][mapIdx];
    const shadow = [
      "#17150cb0",
      "#090613b0",
      "#0a1410ac",
      "#221014a0",
      "#42658c66",
    ][mapIdx];
    for (let i = 0; i < 3200; i++) {
      const x = roll(size),
        y = roll(size);
      rect(x, y, 2 + roll(5), 1, shadow);
      rect(x + 1, y - 1, 1 + roll(3), 1, highlight);
    }
    for (let i = 0; i < 410; i++) {
      const x = 16 + roll(size - 32),
        y = 18 + roll(size - 36);
      const path =
        mapIdx === 0
          ? abs(y - 564 - 24 * sin((2 * PI * x) / size)) < 39
          : mapIdx === 1
            ? abs(y - 576) < 60
            : mapIdx === 3 && abs(x - 576) < 135;
      if (mapIdx === 4) {
        // Wind-carved snow and tiny ice facets.
        for (let j = 0; j < 3; j++) {
          const u = x + roll(12) - 6,
            v = y + j * 3;
          rect(u, v, 7 + roll(9), 1, "#4a709737");
          rect(u + 2, v - 1, 6, 1, highlight);
        }
        if (i % 7 === 0) {
          rect(x, y - 3, 1, 7, "#ffffffbc");
          rect(x - 2, y, 5, 1, "#ffffffbc");
        }
      } else if (!path && (mapIdx === 0 || mapIdx === 2)) {
        rect(x - 6, y, 13, 2, shadow);
        for (let k = -1; k <= 1; k++) {
          const h = 4 + roll(8),
            u = x + k * 5 + 2;
          line(x + k, y, u, y - h, shadow, 2);
          line(
            x + k,
            y - 2,
            u,
            y - h - 1,
            mapIdx === 2 ? "#678541" : "#928145",
          );
          rect(u, y - h - 2, 2, 2, highlight);
        }
        if (i % 9 === 0) {
          rect(x, y - 10, 3, 3, mapIdx === 2 ? "#a690c8" : "#e2b278");
          rect(x + 1, y - 11, 1, 2, "#ffdfaa");
        }
      } else if (!path && mapIdx === 3) {
        let u = x,
          v = y;
        for (let k = 0; k < 4; k++) {
          const a = u + roll(8) - 3,
            b = v + roll(6);
          line(u, v, a, b, shadow, 3);
          line(u + 1, v + 1, a + 1, b + 1, k === 1 ? "#ff9c4bc0" : "#bc422b9c");
          u = a;
          v = b;
        }
      } else {
        const w = 4 + roll(7);
        rect(x - 1, y + 1, w + 3, 3, shadow);
        rect(x, y - 1, w, 3, mapIdx === 1 ? "#625477" : "#856048");
        rect(x + 1, y - 2, w - 2, 1, highlight);
        if (!path && i % 4 === 0) {
          line(x, y, x - 2, y - 10, "#42355a", 4);
          line(x, y, x - 1, y - 11, "#9278ac", 2);
          rect(x - 1, y - 11, 2, 2, "#debded");
        }
      }
    }
  });
  biomeSkinsCache[mapIdx] = detailed;
  return detailed;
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

export function damageColor(value: number) {
  return value < 50 ? "#b6bac1" : value < 100 ? "#ff4141" : "#ffe134";
}
function drawDamageNumbers(
  r: Run,
  ox: number,
  oy: number,
  s: number,
  scaleSize: number,
) {
  if (vfxPrefs.dmgMode === 0) return;
  for (const n of r.numbers) {
    if (vfxPrefs.dmgMode === 1 && !n.crit && !n.weak) continue;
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
    ctx.globalAlpha = Math.min(1, (1 - prog) * 1.7);
    const col = damageColor(n.value);
    digits(
      String(n.value),
      ox + n.x * s - String(n.value).length * sz * 2,
      oy + n.z * s - (n.blade ? 28 : 12) - rise,
      col,
      sz,
    );
  }
  ctx.globalAlpha = 1;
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
    ...Object.keys(r.level).filter(
      (id) =>
        (W[id] || armIndex.has(id)) &&
        !["selector", "familiar"].includes(
          armIndex.get(id)?.spec?.archetype || "",
        ) &&
        !r.merged.has(id),
    ),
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
    const arm = armIndex.get(id);
    if (arm)
      ctx.drawImage(
        arsenalSheet,
        (arm.icon % 19) * 32,
        floor(arm.icon / 19) * 32,
        32,
        32,
        x + 1,
        y + 1,
        slotSize - 2,
        slotSize - 2,
      );
    else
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

// Map biome creatures to the corresponding foe sprite sheets.
function biomeMonsterRow(id: string): number {
  if (id === "archer") return 0;
  if (/bat|bloodwing/.test(id)) return 1;
  if (id === "vulture") return 2;
  if (id === "embermoth") return 4;
  if (/golem|troll/.test(id)) return 11;
  if (/wolf|hound|predator|rat/.test(id)) return 3;
  if (/viper|worm|burrow|serpent|lizard|salamander|strangler/.test(id))
    return 5;
  if (/crab|beetle|bug|spore/.test(id)) return 6;
  if (/treant/.test(id)) return 7;
  if (/lavaslime|flameimp/.test(id)) return 8;
  if (/mammoth/.test(id)) return 9;
  if (/archer|vulture|goblin/.test(id)) return 10;
  return -1;
}

// Atlas rows follow clockwise screen directions, east first. All draws use the feet anchor.
export function octant(angle: number) {
  return Math.round((angle * 4) / PI) & 7;
}
const stamps = new Map<number, HTMLCanvasElement>();
function paintActor(
  id: number,
  angle: number,
  f: number,
  x: number,
  y: number,
  scale: number,
  tint = "",
) {
  const frame = (id < 22 ? 34 : 16) * octant(angle) + f;
  const tone =
    tint === "hurt"
      ? 6
      : tint === "ice"
        ? 1
        : tint === "fire"
          ? 2
          : tint === "abyss"
            ? 3
            : tint === "flash"
              ? 4
              : tint === "reaper"
                ? 5
                : 0;
  // Keep the atlas at native resolution until the final device-pixel draw.
  const [u, v, w, h, dx, dy] = frames[id][frame];
  const left = Math.round((x + dx * scale) * pixelX) / pixelX,
    top = Math.round((y + dy * scale) * pixelY) / pixelY,
    width = Math.max(1, Math.round(w * scale * pixelX)) / pixelX,
    height = Math.max(1, Math.round(h * scale * pixelY)) / pixelY;
  if (!tone) {
    ctx.drawImage(actors[id], u, v, w, h, left, top, width, height);
    return;
  }
  const key = (id * 272 + frame) * 7 + tone;
  let image = stamps.get(key);
  if (!image) {
    image = tile(w, h, () => {
      ctx.drawImage(actors[id], u, v, w, h, 0, 0, w, h);
      ctx.globalCompositeOperation = "source-atop";
      rect(
        0,
        0,
        w,
        h,
        [
          "",
          "#609aca44",
          "#ed591c38",
          "#7741be40",
          "#ffffff",
          "#dc143c5c",
          "#ff0808ea",
        ][tone],
      );
    });
    if (stamps.size >= 768) stamps.delete(stamps.keys().next().value!);
    stamps.set(key, image);
  }
  ctx.drawImage(image, left, top, width, height);
}
function breakActor(
  id: number,
  facing: number,
  frame: number,
  x: number,
  y: number,
  scale: number,
  age: number,
  dense: boolean,
) {
  if (age < 0.067) {
    paintActor(id, facing, frame, x, y, scale, "flash");
    return;
  }
  const t = Math.min(1, (age - 0.067) / 0.35),
    [u, v, w, h, dx, dy] = frames[id][16 * octant(facing) + frame];
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha *= vfxPrefs.opacity * Math.min(1, (1 - t) * 2);
  const n = scale > 0.45 ? 5 : dense ? 2 : 4;
  for (let i = 0; i < n * n; i++) {
    const col = i % n,
      row = floor(i / n),
      l = floor((w * col) / n),
      top = floor((h * row) / n),
      sw = floor((w * (col + 1)) / n) - l,
      sh = floor((h * (row + 1)) / n) - top;
    const a =
      atan2(row - (n - 1) / 2, col - (n - 1) / 2) + 0.38 * sin(i * 13 + id);
    const speed = (10 + ((i * 17 + id) % 16)) * (0.8 + scale);
    const X = x + (dx + l) * scale + cos(a) * speed * t,
      Y =
        y +
        (dy + top) * scale +
        sin(a) * speed * t * 0.72 -
        23 * t +
        38 * t * t;
    const k = scale * (1 - 0.65 * t);
    ctx.drawImage(
      actors[id],
      u + l,
      v + top,
      sw,
      sh,
      Math.round(X),
      Math.round(Y),
      Math.max(1, Math.round(sw * k)),
      Math.max(1, Math.round(sh * k)),
    );
    if (i % 3 === 0 && t < 0.6)
      rect(X, Y, 1.5, 1.5, t < 0.22 ? "#fffce3" : "#d8ae70");
  }
  ctx.globalAlpha = alpha;
}
function sprayBlood(x: number, y: number, dir: number, t: number) {
  if (t < 0 || t >= 1) return;
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha *= vfxPrefs.opacity * Math.min(1, (1 - t) * 2.4);
  for (let j = 0; j < 88; j++) {
    const a = dir + (j % 3 === 0 ? j * 2.4 : sin(j * 13.1) * 1.2);
    const speed = 15 + ((j * 17) % 47);
    const d = speed * (1 - (1 - t) ** 3);
    const X = x + cos(a) * d,
      Y = y - 4 + sin(a) * d * 0.68 - (12 + (j % 25)) * t + 66 * t * t;
    const size = j % 6 === 0 ? 2.8 : j % 3 === 0 ? 1.8 : 1.1;
    const color = j % 5 === 0 ? "#8a071b" : j % 2 ? "#ff2618" : "#d60617";
    if (j % 4 === 0 && t < 0.36)
      rect(X - 3 * cos(a), Y - 2 * sin(a), size, size, "#a50915");
    rect(X, Y, size, size, color);
  }
  ctx.globalAlpha = alpha;
}
function chestBadge(x: number, y: number, tier?: string) {
  const c =
    tier === "bronze"
      ? "#ed9357"
      : tier === "gold"
        ? "#ffdd38"
        : tier === "multi"
          ? "#78ffff"
          : "#edf6ff";
  glow(x, y, 16, c + "55");
  drawItemSlot(14, x, y, 20);
  for (let j = 0; j < (tier === "multi" ? 3 : 1); j++) {
    const dx = x + (tier === "multi" ? (j - 1) * 6 : 0);
    rect(dx - 3, y - 14, 6, 6, "#211426");
    rect(dx - 2, y - 13, 4, 4, c);
    rect(dx - 1, y - 13, 2, 1, "#ffffff");
  }
}
function biomeTintMode(id: string) {
  if (/ice|frost|snow/i.test(id)) return "ice";
  if (/molten|lava|flame|ember/i.test(id)) return "fire";
  if (/abyss|shadow|void/i.test(id)) return "abyss";
  return "";
}
// scripts/build-elements.mjs anchors the projectile head at x=48 of 64.
function drawElement(
  row: number,
  x: number,
  y: number,
  angle: number,
  age: number,
  enhanced: boolean,
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  const size = enhanced ? 72 : 56;
  ctx.drawImage(
    elements,
    (floor(age * 24) % 16) * 64,
    row * 32,
    64,
    32,
    -size * 0.75,
    -size / 4,
    size,
    size / 2,
  );
  ctx.restore();
}

// Bake a single pixel texture per hazard and keep the rim at the hit radius.
const zoneTiles = new Map<string, HTMLCanvasElement>();
function zoneTile(type: string) {
  const cached = zoneTiles.get(type);
  if (cached) return cached;
  const ice = type === "ice",
    poison = type === "poison",
    allied = type === "fire";
  const [base, vein, rim] = ice
    ? ["#2672bc70", "#76dbffcd", "#ccffff"]
    : poison
      ? ["#435417a6", "#90ce32bf", "#c5ff69"]
      : allied
        ? ["#eb73032b", "#ff9f299e", "#ffd66a"]
        : ["#650c22aa", "#fc3924e3", "#ff7455"];
  const image = tile(96, 96, () => {
    for (let y = 0; y < 96; y++)
      for (let x = 0; x < 96; x++) {
        const dx = x - 47.5,
          dy = y - 47.5,
          d = Math.hypot(dx, dy);
        if (d >= 48) continue;
        const a = atan2(dy, dx);
        const mark = ice
          ? Math.abs(sin(3 * a)) * d < 1.5 ||
            (d > 23 && d < 38 && Math.abs(sin(6 * a + d * 0.16)) * d < 2)
          : poison
            ? sin(x * 0.45 + sin(y * 0.25)) + cos(y * 0.51) > 1.76
            : allied
              ? d > 39 && sin(18 * a) > 0.65
              : Math.abs(
                  sin(x * 0.23 + sin(y * 0.4)) + cos(y * 0.28 + sin(x * 0.24)),
                ) < 0.16;
        const c =
          d > 46.4
            ? allied && sin(a * 12) < 0
              ? vein
              : rim
            : mark || d > 44 + sin(6 * a + d * 0.12) * 1.6
              ? vein
              : base;
        rect(x, y, 1, 1, c);
      }
  });
  zoneTiles.set(type, image);
  return image;
}
function drawZone(
  type: string,
  x: number,
  y: number,
  radius: number,
  life: number,
) {
  const d = Math.round(radius);
  if (x + d < 0 || y + d < 0 || x - d > W_PX || y - d > H_PX) return;
  const allied = type === "fire";
  const alpha = ctx.globalAlpha;
  if (allied) ctx.globalAlpha *= vfxPrefs.opacity;
  ctx.drawImage(
    zoneTile(type),
    Math.round(x) - d,
    Math.round(y) - d,
    2 * d,
    2 * d,
  );
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      dist = d * (0.3 + ((i * 13) % 9) * 0.06);
    const t = (life * 1.4 + i * 0.37) % 1;
    const px = x + cos(a) * dist,
      py = y + sin(a) * dist - 6 * (1 - t);
    if (type === "poison") {
      if (t > 0.35) rect(px - 1, py - 1, 3, 3, "#70ab23");
      rect(px, py - 1, 1, 1, "#edff9a");
    } else if (type === "ice") {
      if (t > 0.74) {
        rect(px - 2, py, 5, 1, "#b4eaff");
        rect(px, py - 2, 1, 5, "#b4eaff");
      }
      rect(px, py, 1, 1, "#fff");
    } else {
      rect(px, py, 2, 2 + floor(t * 3), allied ? "#ffa024" : "#ff3b14");
      rect(px, py + 1, 1, 2, allied ? "#fff6af" : "#ffbe55");
    }
  }
  ctx.globalAlpha = alpha;
}

function drawSpell(
  row: number,
  x: number,
  y: number,
  angle: number,
  size: number,
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  ctx.drawImage(
    spells,
    (floor(time * 16) % 8) * 32,
    row * 32,
    32,
    32,
    -(size >> 1),
    -(size >> 1),
    size,
    size,
  );
  ctx.restore();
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

// The long edge tracks the attack axis. Mirror the hook for left-facing strikes.
function bladeTrail(
  x: number,
  y: number,
  a: number,
  range: number,
  p: number,
  fire: boolean,
  blood: boolean,
) {
  ctx.translate(Math.round(x), Math.round(y) - 3);
  ctx.rotate(a);
  if (cos(a) < 0) ctx.scale(1, -1);
  const tip = Math.round(range);
  const tail = 8 + Math.round((tip - 23) * Math.max(0, (p - 0.33) / 0.67));
  const len = tip - tail;
  ctx.translate(tail, 0);
  ctx.globalAlpha *= Math.min(1, (1 - p) * 1.6);
  const edge = fire ? "#ffde83" : blood ? "#ffb39d" : "#fffbe5";
  const body = fire ? "#ff7825ca" : blood ? "#c4454ccc" : "#e4dfcfbf";
  // Thin at the hand, broad at the point, then curl back under the strike.
  poly(
    body,
    0,
    -1,
    len * 0.38,
    -4,
    len * 0.76,
    -4,
    len - 6,
    -2,
    len,
    2,
    len - 3,
    6,
    len - 14,
    10,
    len - 6,
    5,
    len - 9,
    4,
    len * 0.7,
    1,
    len * 0.4,
    -1,
    0,
    1,
  );
  poly(
    edge,
    0,
    -1,
    len * 0.38,
    -4,
    len * 0.76,
    -4,
    len - 6,
    -2,
    len,
    2,
    len - 3,
    3,
    len - 8,
    0,
    len * 0.73,
    -3,
    len * 0.4,
    -3,
  );
  poly(edge, len, 2, len - 2, 6, len - 10, 8, len - 5, 5, len - 4, 3);
  if (p < 0.6) rect(len * 0.45, 0, len * 0.27, 1, "#fff8dc77");
}
function fieldScene(r: Run, moving: boolean) {
  const s = r.map.scale * (W_PX < H_PX ? 1.16 : 1),
    [sx, sy] = getShakeOffset(r, 12),
    x = (W_PX >> 1) + sx,
    y = (H_PX >> 1) + sy,
    ox = Math.round(x - r.x * s),
    oy = Math.round(y - r.z * s);

  r.viewX = W_PX / (2 * s);
  r.viewZ = H_PX / (2 * s);
  const skin = getBiomeSkin(r.cfg.map);
  for (let i = ((ox - 192) % 384) - 384; i < W_PX; i += 384)
    for (let j = ((oy - 192) % 384) - 384; j < H_PX; j += 384)
      ctx.drawImage(skin, i, j, 384, 384);

  if (r.cfg.inverse) {
    rect(0, 0, W_PX, H_PX, "#3a0e282e");
  }

  // Stage boundary (supports 5 distinct arena geometries!)
  if (r.mapShape !== "open") {
    const strokeCol = r.cfg.inverse ? "#d97cff" : "#f6ca74";
    const outerGlow =
      r.cfg.map === 3
        ? "#ff3b1444"
        : r.cfg.map === 1
          ? "#6b3fa044"
          : r.cfg.map === 4
            ? "#5ec8f844"
            : "#00000055";
    ctx.save();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (r.mapShape === "hallH" || r.mapShape === "hallV") {
      const rw = r.halfW * s,
        rh = r.halfH * s;
      ctx.rect(ox - rw, oy - rh, rw * 2, rh * 2);
      ctx.stroke();
      ctx.strokeStyle = outerGlow;
      ctx.lineWidth = 7;
      ctx.strokeRect(ox - rw - 4, oy - rh - 4, rw * 2 + 8, rh * 2 + 8);
    } else if (r.mapShape === "oval") {
      ctx.ellipse(ox, oy, r.halfW * s, r.halfH * s, 0, 0, 2 * PI);
      ctx.stroke();
    } else if (r.mapShape === "octagon") {
      const R = r.radius * s,
        C = R * 0.42;
      ctx.moveTo(ox - C, oy - R);
      ctx.lineTo(ox + C, oy - R);
      ctx.lineTo(ox + R, oy - C);
      ctx.lineTo(ox + R, oy + C);
      ctx.lineTo(ox + C, oy + R);
      ctx.lineTo(ox - C, oy + R);
      ctx.lineTo(ox - R, oy + C);
      ctx.lineTo(ox - R, oy - C);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.arc(ox, oy, r.radius * s, 0, 2 * PI);
      ctx.stroke();
    }
    ctx.rect(-2, -2, W_PX + 4, H_PX + 4);
    ctx.fillStyle = "#07060dd9";
    ctx.fill("evenodd");
    ctx.restore();
  }

  // Tactical Gothic Pillars / Biome Obstacles
  const pillarGlows = [
    "#f5b04144",
    "#a855f755",
    "#4ade8044",
    "#ff572266",
    "#38bdf855",
  ];
  for (const [px, pz] of r.pillars) {
    const sxP = Math.round(ox + px * s),
      syP = Math.round(oy + pz * s);
    if (sxP < -32 || syP < -32 || sxP > W_PX + 32 || syP > H_PX + 32) continue;
    shadow(sxP, syP + 10, 14);
    glow(sxP, syP - 2, 20, pillarGlows[r.cfg.map] || "#f5b04144");
    const m = r.cfg.map;
    const u = sxP,
      v = syP;
    if (m === 1 || m === 4) {
      const shades =
        m === 1
          ? ["#281837", "#523665", "#9467ae", "#e0b8f0"]
          : ["#162835", "#365676", "#79a9bd", "#e5f8fa"];
      for (const [dx, dy, h] of [
        [-7, 3, 18],
        [6, 4, 22],
        [0, 7, 33],
      ]) {
        const x = u + dx,
          y = v + dy;
        for (let j = 0; j < h; j++) {
          const w = Math.min(5, 1 + floor((h - j) * 0.32)),
            a = x + Math.round(((dx * j) / h) * 0.6);
          rect(a - w - 1, y - j, w * 2 + 2, 1, "#0b0b13");
          rect(a - w, y - j, w * 2, 1, shades[0]);
          rect(a - w, y - j, w, 1, shades[1]);
          rect(a - w, y - j, 2, 1, shades[2]);
          if (j > h * 0.78) rect(a - w, y - j, w, 1, shades[3]);
        }
      }
    } else if (m === 2) {
      for (const k of [-1, 1]) {
        line(u, v, u + k * 12, v + 7, "#100e12", 3);
        line(u, v - 9, u + k * 10, v - 17, "#130f12", 4);
        line(u + k * 10, v - 17, u + k * 13, v - 25, "#2e231c", 2);
      }
      for (let j = 0; j < 29; j++) {
        const w = 3 + floor(6 * Math.exp(-j * 0.15)),
          x = u - w + Math.round(2 * sin(j * 0.28));
        rect(x - 1, v + 5 - j, w * 2 + 3, 1, "#110f10");
        rect(x, v + 5 - j, w, 1, "#513b2b");
        rect(x + 1, v + 5 - j, 2, 1, j % 6 ? "#806447" : "#526038");
      }
    } else {
      drawWorldProp(5, u, v + 3, Math.round(s * 2.2));
      if (m === 3) drawWorldProp(0, u, v - 8, 22);
      else {
        rect(u - 4, v - 21, 8, 23, "#181819");
        rect(u - 3, v - 20, 5, 20, "#706454");
        rect(u - 3, v - 20, 1, 19, "#ab936c");
        rect(u - 8, v - 15, 16, 4, "#242020");
        rect(u - 7, v - 15, 14, 2, "#a9956e");
      }
    }
  }

  // Fixed Stage Ground Passives & Yellow Sign Relics
  for (const si of r.stageItems) {
    if (si.taken) continue;
    const isYellow = [
      "silverRing",
      "goldRing",
      "metaglioL",
      "metaglioR",
    ].includes(si.id);
    drawOffscreenPointer(
      r.x,
      r.z,
      si.x,
      si.z,
      s,
      isYellow ? "#ffe066" : "#5cf29c",
    );
    const sxP = Math.round(ox + si.x * s);
    const syP = Math.round(oy + si.z * s);
    if (sxP < -28 || syP < -28 || sxP > W_PX + 28 || syP > H_PX + 28) continue;
    const bob = Math.round(sin(time * 3.2 + si.x) * 2.5);
    glow(sxP, syP, 20, isYellow ? "#ffe06655" : "#4ce89055");
    drawWorldProp(5, sxP, syP + 4, 24);
    drawSkillAtlasIcon(
      ctx,
      skillIconIndex(si.id),
      sxP - 9,
      syP - 11 + bob,
      18,
      18,
    );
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

  if (r.shieldReady) {
    drawZone("ice", x, y, 1.15 * s, 1);
    for (let i = 0; i < r.shieldCharges; i++)
      rect(x - 2 * r.shieldCharges + 4 * i, y - 19, 3, 3, "#91f4ff");
  }
  for (const p of r.arsenalCombat.pets) {
    if (p.down > 0) continue;
    const fx = Math.round(ox + p.x * s),
      fy = Math.round(oy + p.z * s) - 5 + Math.round(2 * Math.sin(r.time * 6)),
      color = p.inv > 0.52 ? "#ffffff" : p.info.color;
    rect(fx - 8, fy + 8, 16, 2, "#121326");
    rect(fx - 8, fy + 8, (16 * p.hp) / p.maxHp, 2, "#5ce8a3");
    glow(fx, fy, 14, color + "77");
    const shape = [
      "0246642",
      "1246643",
      "2166642",
      "5046645",
      "0136631",
      "1366631",
      "6026626",
      "0126630",
      "6426646",
      "0036630",
    ][Number(p.info.id.slice(4))];
    for (let j = 0; j < 7; j++) {
      const h = Number(shape[j]);
      if (!h) continue;
      const x = fx - 7 + j * 2,
        y = fy + 5 - h * 2;
      rect(x - 1, y - 1, 4, 2 * h + 2, "#24172d");
      rect(x, y, 2, h * 2, color);
      rect(x, y, 2, 2, "#fffacd");
    }
    rect(fx - 3, fy - 2, 2, 3, "#261735");
    rect(fx + 2, fy - 2, 2, 3, "#261735");
  }
  for (const q of r.arsenalCombat.fields) {
    const arm = armIndex.get(q.id)!;
    const px = Math.round(ox + q.x * s),
      py = Math.round(oy + q.z * s);
    if (q.kind === "scuffle") {
      for (let j = 0; j < 14; j++) {
        const a = j * 2.4 + r.time * 7,
          rad = q.r * s * (0.4 + 0.45 * Math.sin(j * 45 + r.time * 5));
        const x = px + rad * Math.cos(a),
          y = py + rad * Math.sin(a);
        rect(x - 4, y - 3, 9, 7, j % 3 ? "#d9c8baae" : "#fff4cfcc");
        rect(x + 1, y - 5, 4, 3, "#fff4cf");
      }
      continue;
    }
    if (q.kind === "cat") {
      const c = q.frozen && q.frozen > 0 ? "#81dbff" : "#443252",
        dir = Math.cos(q.a) > 0 ? 1 : -1;
      rect(px - 6, py - 3, 12, 7, c);
      rect(px + dir * 5 - 4, py - 6, 8, 7, c);
      for (const i of [-1, 1]) {
        rect(px + dir * 5 + i * 3 - 1, py - 8, 2, 3, c);
        rect(
          px + i * 4,
          py + 3,
          2,
          2 + Number(Math.sin(r.time * 16) * i > 0),
          c,
        );
      }
      rect(px + dir * 6 - 1, py - 4, 3, 2, "#ffe866");
      rect(px - dir * 7 - 1, py - 6, 2, 6, c);
      continue;
    }
    if (["orbit", "pet"].includes(arm.spec!.archetype) || q.kind === "saw") {
      glow(px, py, 11, "#ffc25c66");
      ctx.drawImage(
        arsenalSheet,
        (arm.icon % 19) * 32,
        floor(arm.icon / 19) * 32,
        32,
        32,
        px - 8,
        py - 8,
        16,
        16,
      );
    } else
      drawZone(
        [
          "ice",
          "mirage",
          "water",
          "bubbles",
          "moon",
          "heal",
          "follow",
        ].includes(q.kind)
          ? "ice"
          : "fire",
        px,
        py,
        r.arsenalCombat.radius(q) * s,
        q.life,
      );
  }
  // Hazard / fire / ice zones
  for (const q of r.zones)
    drawZone(q.type, ox + q.x * s, oy + q.z * s, q.r * s, q.life);

  // Guarded chests
  for (const c of r.chests) {
    const dx = Math.round(ox + c.x * s),
      dy = Math.round(oy + c.z * s);
    chestBadge(dx, dy, c.tier);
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
  for (let i = 0; i < r.en.length + r.fragments.length; i++) {
    const death = i >= r.en.length ? r.fragments[i - r.en.length] : undefined,
      e = death ? death.mob : r.en[i];
    if (!death && e.hp <= 0) continue;
    const X = Math.round(ox + e.x * s),
      Y = Math.round(oy + e.z * s);
    if (!death && e.hidden > 0) continue;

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
    if (e.vulnEnd > 0) rect(X - 4, Y - 14, 8, 2, "#b56aff");

    const major = e.kind === 3,
      elite = e.kind === 4;
    const group = biomeMonsterRow(e.tag === "goblin" ? "goblin" : e.id);
    const row =
      e.tag === "boss"
        ? r.cfg.map
        : e.tag === "reaper"
          ? 30
          : e.tag === "mini"
            ? 6 + e.skill
            : e.tag === "arcanaBoss"
              ? 5
              : e.tag === "named"
                ? 10 + e.skill
                : e.tag === "guard"
                  ? 31
                  : e.tag === "coffinGuard"
                    ? 32
                    : e.tag === "sentinel"
                      ? 33
                      : elite
                        ? 30
                        : group >= 0
                          ? 34 + group
                          : e.kind === 5
                            ? 48
                            : e.kind === 2
                              ? 47
                              : 46;
    const isSpecial = e.skill >= 0;
    const preparing = isSpecial && e.cast >= 0 && e.cast < 0.36;
    const close = !isSpecial && Math.hypot(e.x - r.x, e.z - r.z) < e.r + 1;
    const face = atan2(r.z - e.z, r.x - e.x);
    const facing =
      e.dash > 0
        ? atan2(e.dz, e.dx)
        : e.recovery > 0
          ? e.releaseAngle
          : preparing || close
            ? face
            : (e.heading ?? face);
    const poseAge = e.frozen > 0 ? (e.freezeStart ?? e.age) : e.age;
    const frame = preparing
      ? 8 + Math.min(3, floor((0.36 - e.cast) / 0.09))
      : e.recovery > 0
        ? 12 + Math.min(3, floor((0.36 - e.recovery) / 0.09))
        : e.dash > 0
          ? 12
          : close
            ? 8 + (floor(poseAge * 12) % 8)
            : floor(poseAge * (e.kind === 1 ? 13 : 8) + e.phase) % 8;
    const scale = e.rank
      ? e.kind === 2
        ? 0.58
        : 0.5
      : e.tag === "reaper"
        ? 0.86
        : major
          ? 0.66
          : elite
            ? 0.46
            : group === 1 || group === 2 || group === 4
              ? 0.24
              : group === 9
                ? 0.43
                : group === 3 || group === 5
                  ? 0.35
                  : e.kind === 2
                    ? 0.38
                    : 0.32;
    const base = major ? 24 : elite ? 16 : group === 1 ? 9 : 12;
    if (death) {
      breakActor(
        row + 22,
        facing,
        frame,
        X,
        Y + base,
        scale,
        r.time - death.at,
        r.fragments.length > 24,
      );
      continue;
    }
    if (e.tag === "reaper") glow(X, Y + 4, 30, "#dc143c66");
    const actorTint =
      e.hit > 0.022
        ? "flash"
        : e.tag === "reaper"
          ? "reaper"
          : major || elite
            ? ""
            : biomeTintMode(e.id);
    if ((major || elite) && row < 34) {
      if (preparing || e.recovery > 0)
        castFx(
          row,
          X,
          Y,
          facing,
          preparing ? e.cast : 0,
          e.recovery,
          major ? 31 : 20,
        );
      else if (close && frame >= 11 && frame < 15)
        burst(
          skillFx[row],
          X + cos(face) * 14,
          Y + sin(face) * 14,
          (frame - 11) / 4,
          28,
          0.7 * vfxPrefs.opacity,
        );
    }
    const recoil = e.hit > 0 ? (major ? 1 : 3) * sin((e.hit / 0.09) * PI) : 0;
    if (actorTint === "flash" && r.en.length < 250 && vfxPrefs.opacity > 0.3)
      glow(X, Y, base * 1.3, "#dcffff77");
    paintActor(
      row + 22,
      facing,
      frame,
      X - cos(face) * recoil,
      Y + base - sin(face) * recoil,
      scale,
      e.frozen > 0 && actorTint !== "flash" ? "ice" : actorTint,
    );
    if (e.burn > 0) {
      const h = Math.round(scale * 66),
        alpha = ctx.globalAlpha;
      ctx.globalAlpha *= vfxPrefs.opacity * Math.min(1, e.burn * 5);
      ctx.drawImage(
        elements,
        (floor((e.age + Math.abs(e.phase)) * 19) % 16) * 64,
        96,
        64,
        32,
        X - h,
        Y + base - h,
        2 * h,
        h,
      );
      ctx.globalAlpha = alpha;
    }
    drawFreeze(e, X, Y + base, scale);
    const labelY = Y - (e.kind === 3 ? 60 : 42);
    if (
      e.tag === "named" ||
      e.kind === 3 ||
      e.tag === "guard" ||
      e.tag === "sentinel" ||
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
      ctx.fillText(tag, X + 1, labelY + 1);
      ctx.fillStyle =
        e.tag === "reaper"
          ? "#ff4d6d"
          : e.tag === "arcanaBoss"
            ? "#dfb2ff"
            : "#ffd67c";
      ctx.fillText(tag, X, labelY);
    }
    if (e.hit > 0) {
      const k = Math.round((0.09 - e.hit) * 65),
        c = e.frozen > 0 ? "#aeffff" : "#fff5d5";
      for (const d of [-1, 1]) {
        line(X + d * (k + 1), Y - k, X + d * (k + 4), Y - k - 3, c);
        rect(X + d * (k + 2), Y + k, 2, 1, c);
      }
      if (k < 3) rect(X - 1, Y - 3, 3, 6, "#ffffff");
    }
    if (e.tag === "sentinel") {
      line(X - 8, labelY - 13, X, labelY - 16, "#ffe788");
      line(X, labelY - 16, X + 8, labelY - 13, "#ffe788");
      rect(X - 1, labelY - 18, 3, 5, "#fffbcd");
    }
    if (e.tag === "gold" || e.tag === "goblin")
      digits("0", X - 3, Y - 20, "#ffe467", 2);
    if (e.mods.includes("护盾") && e.shield <= 0) {
      ctx.beginPath();
      ctx.arc(X, Y, 14, 0, 2 * PI);
      ctx.strokeStyle = "#8eceff";
      ctx.stroke();
    }
  }

  // Drops using unified 16-bit pixel spoils.png!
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
    else if (d.n === -4) {
      if (r.tuna.completed.length) {
        glow(dx, dy, 19, "#49eaffaa");
        for (let j = 0; j < 8; j++) {
          const a = r.time * 4 + j * 0.785;
          rect(dx + 11 * Math.cos(a), dy + 11 * Math.sin(a), 2, 2, "#83faff");
        }
      }
      drawItemSlot(6, dx, dy, 16);
    } else if (d.n === -5) drawItemSlot(7, dx, dy, 16);
    else if (d.n === -6) drawItemSlot(8, dx, dy, 16);
    else if (d.n === -7) drawItemSlot(9, dx, dy, 16);
    else if (d.n === -9) drawItemSlot(10, dx, dy, 16);
    else if (d.n === -10) {
      glow(dx, dy, 14, "#fff2aa66");
      drawItemSlot(11, dx, dy, 16);
    } else if (d.n === -11) {
      chestBadge(dx, dy, d.tier);
    } else if (d.n === -16) {
      glow(dx, dy, 17, "#ffdd6688");
      drawSkillAtlasIcon(ctx, d.item, dx - 10, dy - 10, 20, 20);
    } else if (d.n === -12) {
      glow(dx, dy, 20, "#b864ff88");
      drawItemSlot(15, dx, dy, 20);
    } else if (d.n === -13) drawItemSlot(12, dx, dy, 16);
    else if (d.n === -14) drawItemSlot(13, dx, dy, 16);
    else if (d.n === -15) {
      glow(dx, dy, 16, "#ffe45e88");
      drawWorldProp(7, dx, dy, 18);
    } else {
      drawItemSlot(16 + d.item, dx, dy, 18);
    }
  }

  // Orbit weapons (Scythes, Gold Tomes, Samsara)
  ctx.save();
  ctx.globalAlpha = vfxPrefs.opacity;
  for (const o of r.orbs) {
    const X = ox + o.x * s,
      Y = oy + o.z * s;
    if (o.kind === "goldTome") {
      glow(X, Y, 10, "#ffe47a55");
      drawSkillAtlasIcon(ctx, 12, X - 7, Y - 7, 14, 14);
    } else {
      drawSpell(o.kind === "unionSamsara" ? 7 : 6, X, Y, time * 3, 18);
    }
  }
  ctx.restore();
  // Random and locked shots do not follow a manual reticle.
  if (r.horizontal(r.activeMain) || r.chiliTimer > 0)
    drawFacingReticle(
      x,
      y + 9,
      r.chiliTimer > 0
        ? r.facingAngle
        : r.wind <= 0 && r.impact > 0
          ? r.a
          : r.primaryFacing,
      r.evo.size > 0 || r.unions.size > 0,
    );

  player(r, x, y, moving);
  // Player foot HP bar
  rect(x - 14, y + 15, 28, 4, "#0a0908");
  rect(
    x - 13,
    y + 16,
    Math.ceil((26 * Math.max(0, r.hp)) / r.max),
    2,
    r.morphActive > 0
      ? "#ff8833"
      : r.goldFinger > 0 || r.fever > 0
        ? "#ffd94a"
        : "#da2222",
  );

  const flash = r.arsenalCombat.glimmer;
  if (flash && flash.until > r.time) {
    const yy = y - 32 - Math.floor((1 + r.time - flash.until) * 6);
    if (r.time >= flash.release && r.time < flash.release + 0.15) {
      const t = (r.time - flash.release) / 0.15;
      for (let j = 0; j < 8; j++)
        rect(
          x + cos((j * PI) / 4) * (8 + 20 * t),
          y + sin((j * PI) / 4) * (8 + 20 * t),
          2,
          2,
          "#ffde66",
        );
    }
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "bold 11px sans-serif";
    ctx.fillStyle = "#251629";
    ctx.fillText(flash.name, x + 1, yy + 1);
    ctx.fillStyle = "#ffec8a";
    ctx.fillText(flash.name, x, yy);
    if (flash.first && r.time < flash.release + 0.12) {
      glow(x, yy - 19, 13, "#ffe65b99");
      rect(x - 4, yy - 23, 8, 7, "#ffdf55");
      rect(x - 2, yy - 16, 4, 3, "#fff2bc");
      rect(x - 2, yy - 22, 2, 3, "#fff");
    }
    ctx.restore();
  }
  const signature = signatures[r.cfg.role],
    main = r.activeMain;
  // Projectiles (enemy bullets always render at 100% visibility!)
  for (const b of r.ammo) {
    if (b.delay && b.delay > 0) continue;
    const X = ox + b.x * s,
      Y = oy + b.z * s;

    if (X < -20 || Y < -20 || X > W_PX + 20 || Y > H_PX + 20) continue;
    const enhanced = r.evo.has(b.id) || r.unions.has(b.id);
    ctx.globalAlpha = b.bad ? 1 : vfxPrefs.opacity;
    if (
      !b.bad &&
      (b.id === "fireball" || b.id === "frostStaff" || b.id === "unionEquinox")
    ) {
      const row = b.id === "fireball" ? 0 : b.id === "frostStaff" ? 1 : 2;
      drawElement(row, X, Y, b.a, Math.max(0, b.total - b.life), enhanced);
      continue;
    }
    const row = b.bad
      ? 8
      : b.id === "axe"
        ? 3
        : enhanced || b.id === "spear"
          ? 1
          : 0;
    const arm = armIndex.get(b.form ?? b.id);
    if (arm) {
      const idx = arm.icon;
      ctx.save();
      ctx.translate(Math.round(X), Math.round(Y));
      ctx.rotate(
        b.a +
          PI / 4 +
          (["spin", "upward", "axe"].includes(arm.spec?.trait || "")
            ? r.time * 13
            : 0),
      );
      if (b.size) ctx.scale(b.size, b.size);
      ctx.drawImage(
        arsenalSheet,
        (idx % 19) * 32,
        floor(idx / 19) * 32,
        32,
        32,
        -8,
        -8,
        16,
        16,
      );
      ctx.restore();
      continue;
    }
    if (!b.bad && b.id === main) {
      const size = Math.min(15, (b.total - b.life) * 22 * r.projSpeedMult * s);
      const dx = cos(b.a),
        dy = sin(b.a);
      line(X - dx * size, Y - dy * size, X, Y, signature.color + "ba", 2);
      line(X - dx * size * 0.56, Y - dy * size * 0.56, X, Y, signature.light);
    }
    drawSpell(row, X, Y, row === 3 ? 0 : b.a, b.bad ? 15 : enhanced ? 22 : 18);
  }
  ctx.globalAlpha = 1;

  if (r.bloodSpray) {
    const q = r.bloodSpray;
    sprayBlood(ox + q.x * s, oy + q.z * s, q.dir, (r.time - q.at) / 0.45);
  }
  // Visual effects (hardware-accelerated crescent paths — >95% faster under 760-mob load!)
  for (const f of r.fx) {
    const X = ox + f.x * s,
      Y = oy + f.z * s,
      p = 1 - f.life / 0.25;
    if (X < -160 || Y < -160 || X > W_PX + 160 || Y > H_PX + 160) continue;
    ctx.save();
    ctx.globalAlpha = vfxPrefs.opacity * Math.min(1, 2 - p * 1.85);
    // Release geometry comes directly from the same world-space test used for damage.
    if (f.primary && f.span > 0 && p < 0.56) {
      ctx.save();
      ctx.globalAlpha *= 0.55 * (1 - p / 0.56);
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.arc(X, Y, f.r * s, f.a - f.span, f.a + f.span);
      ctx.closePath();
      ctx.fillStyle = signature.color + "38";
      ctx.fill();
      ctx.setLineDash([2, 5]);
      ctx.strokeStyle = signature.light;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    if (f.type === "orbitPulse") {
      ctx.globalAlpha *= Math.max(0, 1 - p * 1.7);
      ctx.strokeStyle = signature.light;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(X, Y, f.r * s, 0, 2 * PI);
      ctx.stroke();
      burst(
        r.cfg.role === 15 ? 7 : r.cfg.role === 20 ? 4 : 9,
        X,
        Y,
        p,
        2 * f.r * s,
        0.65,
      );
    } else if (f.type === "swordTrail" || f.type === "bloodTrail") {
      const blood = f.type === "bloodTrail";
      bladeTrail(
        X,
        Y,
        f.a,
        f.r * s,
        p,
        r.evo.has(blood ? "bloodBlade" : "sword") ||
          (!!f.primary && r.cfg.role === 18),
        blood,
      );
    } else if (f.type === "bladeHit") {
      burst(10, X, Y, p, f.r === 2 ? 62 : 42, 0.88);
      const d = Math.round((1 - p) * (f.r === 2 ? 10 : 7));
      ctx.globalAlpha *= Math.max(0, 1 - p * 1.6);
      rect(X - 1, Y - d, 2, d * 2, "#feffff");
      rect(X - d, Y - 1, d * 2, 2, "#e1ffff");
      for (const sign of [-1, 1])
        line(
          X + sign * 2,
          Y - 2,
          X + sign * (5 + 7 * p),
          Y - 6 - 5 * p,
          "#bcfcff",
        );
    } else if (f.type === "contact") {
      if (f.primary && p < 0.45) glow(X, Y, 10, signature.color + "99");
      burst(f.r, X, Y, p, f.r === 2 ? 48 : 32, 0.85, f.r < 3 ? f.a : 0);
    } else if (f.type === "starfall") {
      const k = f.a,
        rad = f.r * s;
      const color = ["#82dcff", "#ff8226", "#acefff", "#fff6ac"][k];
      const lean = k % 2 === 0 ? -1 : 1;
      const tail = (1 - p) * rad * 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(X + lean * tail * 0.42, Y - tail);
      ctx.lineTo(X, Y);
      ctx.globalAlpha *= 0.55 * (1 - p);
      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = "#fffbed";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = vfxPrefs.opacity * 0.86;
      burst(
        [20, 8, 16, 7][k],
        X,
        Y - rad * 0.16,
        p,
        rad * 1.55,
        1,
        p * PI * 0.4,
      );
    } else if (f.type === "bolt") {
      burst(11, X, Y - 32, p, 88);
      burst(20, X, Y, p, 38, 0.84);
    } else if (f.type === "block") {
      burst(21, X, Y, p, 44, 1, f.a);
    } else if (f.type === "curseMark") {
      burst(9, X, Y - 5, p, 44);
    } else if (f.type === "iceFall" || f.type === "fireFall") {
      const radius = f.r * s;
      if (f.type === "iceFall") burst(16, X, Y - radius * 0.3, p, radius * 2.2);
      else burst(17, X, Y - radius * 1.14, p, radius * 2.8);
    } else if (f.type === "slam") {
      burst(3, X, Y - f.r * s * 0.48, p, f.r * s * 2.3);
    } else if (f.type === "frost") {
      const radius = f.r * s;
      frostFrame(24 + Math.min(11, floor(p * 12)), X, Y + radius * 0.4, radius);
    } else if (
      ["thorns", "holyWave", "healWave", "fireWave", "soulWave"].includes(
        f.type,
      )
    ) {
      const radius = f.r * s;
      const row =
        f.type === "thorns"
          ? 13
          : f.type === "holyWave"
            ? 7
            : f.type === "healWave"
              ? 14
              : f.type === "fireWave"
                ? 8
                : 15;
      const color =
        row === 13
          ? "#b2c778"
          : row === 14
            ? "#a1ffa5"
            : row === 8
              ? "#ff6429"
              : row === 15
                ? "#d491ff"
                : "#ffe291";
      // Project the ground element around the caster without covering the whole disk.
      if (row === 13 || row === 15) {
        for (let i = 0; i < 6; i++) {
          const a = f.a + (i * PI) / 3;
          burst(
            row,
            X + cos(a) * radius * 0.68,
            Y + sin(a) * radius * 0.68 - radius * 0.1,
            p,
            radius * 0.86,
            0.85,
            a + PI / 2,
          );
        }
      } else
        burst(
          row,
          X,
          Y - (row === 7 ? 0 : radius * 0.33),
          p,
          2.25 * radius,
          row === 7 ? 0.48 : 0.85,
        );
      ctx.globalAlpha *= 0.75 * (1 - p);
      ctx.strokeStyle = f.primary ? signature.light : color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(X, Y, radius, 0, 2 * PI);
      ctx.stroke();
    } else if (f.type === "corridor") {
      const rad = f.r * s * (0.35 + 0.65 * p);
      ctx.beginPath();
      ctx.arc(X, Y, rad, 0, 2 * PI);
      ctx.strokeStyle = "#63f5ff";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(X, Y, rad * 0.78, 0, 2 * PI);
      ctx.strokeStyle = "#ffe066";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (f.type === "shroud") {
      const rad = f.r * s * (0.4 + 0.6 * p);
      ctx.beginPath();
      ctx.arc(X, Y, rad, 0, 2 * PI);
      ctx.fillStyle = "#dc143c38";
      ctx.fill();
      ctx.strokeStyle = "#ff4d6d";
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else if (f.type === "slash" || f.type === "evoSlash") {
      const isEvo =
        f.type === "evoSlash" ||
        ((r.evo.has("sword") || r.unions.has("unionForge")) && f.span > 1);
      ctx.translate(X, Y);
      ctx.rotate(f.a);
      const reach = f.r * s;
      const sweepEnd =
        f.primary || isEvo
          ? f.span
          : -f.span + Math.min(1, p * 3.6 + 0.25) * (2 * f.span);
      const innerR = Math.max(4, reach - (isEvo ? 12 : f.span < 0.7 ? 4 : 7));
      ctx.beginPath();
      ctx.arc(0, 0, reach, -f.span, sweepEnd);
      ctx.arc(0, 0, innerR, sweepEnd, -f.span, true);
      ctx.closePath();
      ctx.fillStyle = isEvo ? "#ff6b35aa" : "#f4fcf199";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, reach, -f.span, sweepEnd);
      ctx.strokeStyle = isEvo ? "#ffe875" : "#ffffff";
      ctx.lineWidth = isEvo ? 3.5 : 2.5;
      ctx.stroke();
    } else {
      const isEvoRing = r.evo.has("aura") || r.unions.has("unionCrown");
      ctx.beginPath();
      ctx.arc(X, Y, f.r * s * (0.5 + 0.5 * p), 0, 2 * PI);
      ctx.strokeStyle = isEvoRing ? "#ff6b2b" : "#ffc45f";
      ctx.lineWidth = isEvoRing ? 3.5 : 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Subtle biome ambient particles (embers / spores / wisps / sparks / snowflakes)
  const ambColors = [
    "#ff9f4366",
    "#c084fc66",
    "#86efac55",
    "#ff572288",
    "#e0f2fe88",
  ];
  const ambCol = ambColors[r.cfg.map] || "#ff9f4366";
  const snow = r.cfg.map === 4;
  for (let i = 0; i < 20; i++) {
    const px =
      (((i * 97 + floor(time * (snow ? 22 : 9)) * (snow ? 1 : -1) - ox * 0.3) %
        W_PX) +
        W_PX) %
      W_PX;
    const py =
      (((i * 61 +
        floor(time * (snow ? 28 : -14) * (1 + (i % 3) * 0.3)) -
        oy * 0.3) %
        H_PX) +
        H_PX) %
      H_PX;
    rect(px, py, snow ? 2 : 1, snow ? 2 : 1, ambCol);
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
  const narrow = W_PX < 560;
  if (narrow) rect(0, 15, W_PX, 41, "#08080b94");
  const timeStr =
    String(Math.floor(time / 60)).padStart(2, "0") +
    ":" +
    String(floor(time % 60)).padStart(2, "0");
  const tSize = 3;
  const tWidth = timeStr.length * 4 * tSize;
  const timerX = Math.round((W_PX - tWidth) * 0.5);
  const timerY = narrow ? 27 : 21;
  digits(timeStr, timerX, timerY, "#fffdeb", tSize);

  const slotSize = narrow ? 16 : 19;
  drawVsSlotBar(r, 4, narrow ? 18 : 19, slotSize);

  if (r.combo >= 12) {
    digits(`x${r.combo}`, 6, H_PX - 22, "#ffe95c", 2);
  }
}

// Pure 16-Bit Dark Gothic Pixel Art Start Screen Diorama (zero smooth gradients, zero realistic paintings!)
function pixelDisc(cx: number, cy: number, r: number, col: string) {
  const ix = Math.round(cx),
    iy = Math.round(cy),
    ir = Math.round(r);
  for (let dy = -ir; dy <= ir; dy++) {
    const span = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    if (span >= 0) rect(ix - span, iy + dy, span * 2 + 1, 1, col);
  }
}

function pixelRing(
  cx: number,
  cy: number,
  rIn: number,
  rOut: number,
  col: string,
  dither = false,
) {
  const ix = Math.round(cx),
    iy = Math.round(cy),
    ir = Math.ceil(rOut);
  for (let dy = -ir; dy <= ir; dy++) {
    for (let dx = -ir; dx <= ir; dx++) {
      if (dither && (dx + dy) & 1) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rIn * rIn && d2 <= rOut * rOut)
        rect(ix + dx, iy + dy, 1, 1, col);
    }
  }
}

const bossSilCache = new Map<number, HTMLCanvasElement>();

function lobbyScene(t: number, role: number, mapIdx: number) {
  ctx.imageSmoothingEnabled = false;
  const narrow = W_PX < H_PX;
  const sig = signatures[role] || { color: "#d97724", light: "#ffe29a" };

  // 1. Biome-themed 16-bit stepped + Bayer-dithered pixel night sky
  const skyPalettes = [
    ["#09070f", "#120d1c", "#1d1429", "#2a1929", "#3b1d26"], // 0 暮色荒原: Twilight crimson-indigo
    ["#07060d", "#0e0b1a", "#17122b", "#231a3d", "#2f224f"], // 1 深渊矿坑: Subterranean violet cavern
    ["#060b0c", "#0c1518", "#122124", "#1a2f30", "#223b38"], // 2 亡者之森: Haunted emerald mist
    ["#0d0607", "#1a0b0c", "#2b1110", "#421813", "#5c2216"], // 3 熔火王座: Smoldering volcanic ash
    ["#070b14", "#0e1626", "#16243b", "#213654", "#2e4b6e"], // 4 凛冬冰原: Frozen arctic night
  ];
  const sky = skyPalettes[mapIdx] || skyPalettes[0];
  const horizonY = narrow ? Math.round(H_PX * 0.28) : Math.round(H_PX * 0.72);
  const bandH = Math.max(10, Math.ceil(horizonY / 5));
  for (let b = 0; b < 5; b++) {
    const y0 = b * bandH;
    rect(0, y0, W_PX, bandH + 2, sky[b]);
    if (b > 0) ditherBand(0, y0 - 3, W_PX, 6, sky[b - 1], sky[b], 2);
  }
  rect(0, horizonY, W_PX, H_PX - horizonY, "#0b0810");

  // Focal stage anchor (right side on desktop so menu on left has crisp readability; top-center on mobile)
  const stageX = narrow ? Math.round(W_PX * 0.5) : Math.round(W_PX * 0.74);
  const stageY = horizonY + (narrow ? 14 : 22);

  // 2. Twinkling pixel stars / cavern glints / aurora
  for (let i = 0; i < 34; i++) {
    const sx = (i * 73 + 19) % W_PX;
    const sy = (i * 41 + 11) % Math.max(24, horizonY - 18);
    const blink = (floor(t * 2.4 + i) + i) % 5 === 0;
    const col =
      mapIdx === 3
        ? "#ff7833"
        : mapIdx === 1
          ? "#b983ff"
          : mapIdx === 2
            ? "#80ed99"
            : "#fff3cc";
    rect(sx, sy, 1, 1, blink ? "#ffffff" : col + "99");
    if (blink && i % 3 === 0) {
      rect(sx - 1, sy, 3, 1, col);
      rect(sx, sy - 1, 1, 3, col);
    }
  }

  // 3. Biome Celestial Focal Piece (Pixel Blood Moon / Crystal Stalactites / Aurora / Volcano)
  const moonX = narrow ? stageX + 62 : stageX + 56;
  const moonY = narrow ? 28 : 46;
  if (mapIdx === 1) {
    for (let k = 0; k < W_PX; k += 14) {
      const sh = 10 + ((k * 17) % 24);
      poly("#140f24", k, 0, k + 14, 0, k + 7, sh);
      if (k % 28 === 0) {
        rect(k + 6, sh - 5, 2, 6, "#9d4edd");
        rect(k + 7, sh - 4, 1, 4, "#e0aaff");
      }
    }
  } else if (mapIdx === 4) {
    for (let x = 0; x < W_PX; x += 2) {
      const ay =
        22 +
        Math.round(sin(x * 0.045 + t * 0.9) * 7 + cos(x * 0.02 - t * 0.6) * 4);
      rect(x, ay, 2, 7, "#2ec4b644");
      rect(x, ay + 2, 2, 3, "#72efdd66");
    }
    pixelRing(moonX, moonY, 17, 23, "#caf0f833", true);
    pixelDisc(moonX, moonY, 16, "#e0fbfc");
    pixelDisc(moonX - 4, moonY - 3, 4, "#98c1d9");
  } else {
    const mOuter =
      mapIdx === 3 ? "#ff4d1a44" : mapIdx === 2 ? "#7bf1a833" : "#ff8c4238";
    const mMain =
      mapIdx === 3 ? "#ff7b39" : mapIdx === 2 ? "#d8f3dc" : "#ffd68a";
    const mShade =
      mapIdx === 3 ? "#c93b1b" : mapIdx === 2 ? "#95d5b2" : "#e09f52";
    pixelRing(moonX, moonY, 20, 29, mOuter, true);
    pixelDisc(moonX, moonY, 19, mMain);
    pixelDisc(moonX + 5, moonY + 3, 5, mShade);
    pixelDisc(moonX - 6, moonY - 4, 3, mShade);
    pixelDisc(moonX - 2, moonY + 8, 2, mShade);
  }

  // Drifting pixel cloud / ash bands
  for (let c = 0; c < 4; c++) {
    const cx =
      ((((c * 137 + floor(t * (5 + c * 1.5))) % (W_PX + 80)) + W_PX + 80) %
        (W_PX + 80)) -
      40;
    const cy = 26 + c * 16;
    ditherBand(cx, cy, 46 + c * 10, 4, "#0d091488", "#1b142666", 1);
  }

  // Distant Pixel Castle Spires / Mountain Silhouette Ridge along horizon
  for (let rx = 0; rx < W_PX; rx += 16) {
    const tower = (rx / 16) % 5 === 2;
    const h = tower ? 34 + ((rx * 7) % 18) : 12 + ((rx * 13) % 14);
    rect(rx, horizonY - h, 16, h, "#110c18");
    if (tower) {
      poly(
        "#110c18",
        rx - 2,
        horizonY - h,
        rx + 18,
        horizonY - h,
        rx + 8,
        horizonY - h - 14,
      );
      rect(
        rx + 7,
        horizonY - h + 8,
        2,
        4,
        mapIdx === 4 ? "#72efdd" : "#ffb703",
      );
    }
  }

  // Animated 16-bit Pixel Bats flying across the night sky (real bat actor 57!)
  for (let b = 0; b < 3; b++) {
    const bx =
      W_PX -
      ((((floor(t * 24) + b * 110) % (W_PX + 60)) + W_PX + 60) % (W_PX + 60)) +
      20;
    const by = 24 + b * 19 + Math.round(sin(t * 4 + b * 2) * 5);
    const bf = (floor(t * 12) + b * 3) % 8;
    const [bu, bv, bw, bh, bdx, bdy] = frames[57][4 * 16 + bf];
    const bs = 0.22;
    ctx.drawImage(
      actors[57],
      bu,
      bv,
      bw,
      bh,
      Math.round(bx + bdx * bs),
      Math.round(by + bdy * bs),
      Math.max(1, Math.round(bw * bs)),
      Math.max(1, Math.round(bh * bs)),
    );
  }

  // 4. Biome Pixel Ground Terrace (tiled directly from 16-bit tilesPixelImg!)
  const skin = getBiomeSkin(mapIdx);
  for (let gx = 0; gx < W_PX; gx += 384) {
    for (let gy = horizonY; gy < H_PX; gy += 384) {
      ctx.drawImage(skin, gx, gy, 384, 384);
    }
  }
  // Crenellated Gothic Stone Balustrade along horizon
  rect(0, horizonY - 4, W_PX, 6, "#2c2229");
  rect(0, horizonY - 4, W_PX, 1, "#6e5641");
  rect(0, horizonY + 2, W_PX, 2, "#0d0912");
  for (let mx = 4; mx < W_PX; mx += 18) {
    rect(mx, horizonY - 9, 10, 5, "#3b2e35");
    rect(mx, horizonY - 9, 10, 1, "#82664c");
    rect(mx + 9, horizonY - 8, 1, 4, "#1a131a");
  }
  // Dithered pixel shade under menu area so UI frame pops cleanly
  if (narrow) {
    ditherBand(0, stageY + 12, W_PX, 16, "#09070d33", "#09070ddd", 2);
    rect(0, stageY + 28, W_PX, H_PX - stageY - 28, "#09070df2");
  } else {
    ditherBand(
      0,
      horizonY + 4,
      Math.round(W_PX * 0.5),
      H_PX - horizonY,
      "#09070ddd",
      "#09070d99",
      2,
    );
  }

  // 5. Grand 16-Bit Pixel Gothic Cathedral Archway & Stained-Glass Crest behind Hero
  const archTop = stageY - (narrow ? 112 : 122);
  const archW = 46;
  for (let py = archTop + 26; py < stageY - 6; py++) {
    rect(stageX - archW, py, 11, 1, "#2c222b");
    rect(stageX + archW - 11, py, 11, 1, "#2c222b");
    rect(stageX - archW, py, 2, 1, "#6b5442");
    rect(stageX + archW - 2, py, 2, 1, "#161018");
    if (py % 8 === 0) {
      rect(stageX - archW, py, 11, 1, "#171118");
      rect(stageX + archW - 11, py, 11, 1, "#171118");
    }
  }
  for (let r = 0; r < 34; r++) {
    const span = Math.min(archW, 12 + Math.floor(r * 1.1));
    const y = archTop + r;
    rect(stageX - span, y, span * 2, 1, "#3a2c33");
    if (r > 3) rect(stageX - span + 5, y, (span - 5) * 2, 1, "#15101e");
  }
  rect(
    stageX - archW + 11,
    archTop + 28,
    (archW - 11) * 2,
    stageY - 6 - (archTop + 28),
    "#130e1c",
  );
  for (let gy = archTop + 32; gy < stageY - 10; gy += 10) {
    rect(stageX - archW + 12, gy, (archW - 12) * 2, 1, "#241b2c");
  }
  rect(stageX, archTop + 14, 1, stageY - 20 - archTop, "#241b2c");
  const roseY = archTop + 44;
  pixelRing(stageX, roseY, 13, 16, "#4d3a2e");
  pixelDisc(stageX, roseY, 12, sig.color + "44");
  pixelRing(stageX, roseY, 5, 8, sig.light + "66", true);
  rect(stageX - 12, roseY, 25, 1, "#2a1f2d");
  rect(stageX, roseY - 12, 1, 25, "#2a1f2d");

  // Cached Lurking Map Boss Pixel Silhouette behind the right pillar
  const bossIdx = mapIdx % 5;
  const bossAnimF = floor(t * 4) % 8;
  const bossActorId = 22 + bossIdx;
  const [bu, bv, bw, bh, bdx, bdy] = frames[bossActorId][4 * 16 + bossAnimF];
  const bScale = 0.48;
  const silKey = (bossIdx << 4) + bossAnimF;
  let bossSil = bossSilCache.get(silKey);
  if (!bossSil) {
    bossSil = tile(
      Math.max(1, Math.round(bw * bScale)),
      Math.max(1, Math.round(bh * bScale)),
      () => {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          actors[bossActorId],
          bu,
          bv,
          bw,
          bh,
          0,
          0,
          ctx.canvas.width,
          ctx.canvas.height,
        );
        ctx.globalCompositeOperation = "source-atop";
        rect(0, 0, ctx.canvas.width, ctx.canvas.height, "#171122e6");
      },
    );
    bossSilCache.set(silKey, bossSil);
  }
  const bx = stageX + (narrow ? 68 : 74);
  const by = stageY - 10;
  ctx.drawImage(
    bossSil,
    Math.round(bx + bdx * bScale),
    Math.round(by + bdy * bScale),
  );
  rect(bx - 6, by - 36, 2, 1, "#ff3b30");
  rect(bx - 2, by - 36, 2, 1, "#ff3b30");

  // 6. Stepped Pixel Runic Altar Pedestal & Flanking Flickering Braziers
  rect(stageX - 54, stageY - 4, 108, 12, "#261d24");
  rect(stageX - 54, stageY - 4, 108, 2, "#5e493a");
  rect(stageX - 42, stageY - 9, 84, 7, "#33272e");
  rect(stageX - 42, stageY - 9, 84, 2, "#8c6d4e");
  const pulse = floor(t * 3) % 2 === 0;
  rect(stageX - 24, stageY - 7, 48, 2, pulse ? sig.light : sig.color);
  rect(stageX - 16, stageY - 5, 32, 1, sig.color);

  const brazierFrame = floor(t * 6) % 2;
  for (const side of [-1, 1]) {
    const px = stageX + side * 48;
    const py = stageY - 12;
    pixelRing(px, py - 6, 8, 15, "#ff882228", true);
    pixelDisc(px, py - 6, 7, "#ffaa3328");
    drawWorldProp(brazierFrame, px, py, 24);
  }
  drawItemSlot(14, stageX - 66, stageY - 2, 20);

  // 7. 1:1 Native Crisp Pixel Hero Showcase + Periodic Signature WeaponFX Combo!
  const cycle = t % 3.5;
  const heroDir = narrow ? 1 : 3;
  const heroFrame =
    cycle < 2.35
      ? 32 + (floor(t * 2.5) % 2)
      : 16 + Math.min(15, floor(((cycle - 2.35) / 1.15) * 16));
  const [hu, hv, hw, hh, hdx, hdy] = frames[role][heroDir * 34 + heroFrame];
  const heroY = stageY - 8;
  rect(stageX - 16, heroY - 2, 32, 4, "#09060d");
  rect(stageX - 12, heroY - 3, 24, 6, "#09060d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    actors[role],
    hu,
    hv,
    hw,
    hh,
    Math.round(stageX + hdx),
    Math.round(heroY + hdy),
    hw,
    hh,
  );
  if (heroFrame >= 16 && heroFrame < 32) {
    const fxScale = 1 / 0.45;
    ctx.drawImage(
      weaponFX,
      ((role % 5) * 16 + (heroFrame - 16)) * 80,
      (floor(role / 5) * 8 + heroDir) * 80,
      80,
      80,
      Math.round(stageX - 40 * fxScale),
      Math.round(heroY - 58 * fxScale),
      Math.round(80 * fxScale),
      Math.round(80 * fxScale),
    );
  }

  // 8. Rising 1px / 2px Pixel Ash Embers (or Tundra Snowflakes)
  const snow = mapIdx === 4;
  for (let i = 0; i < 36; i++) {
    const ex =
      (((i * 67 + floor(t * (snow ? 14 : 6)) * (i % 2 ? 1 : -1)) % W_PX) +
        W_PX) %
      W_PX;
    const ey = snow
      ? (i * 37 + floor(t * (16 + (i % 5) * 3))) % H_PX
      : H_PX - 1 - ((i * 37 + floor(t * (10 + (i % 5) * 3))) % H_PX);
    const sz = i % 5 === 0 ? 2 : 1;
    rect(
      ex,
      ey,
      sz,
      sz,
      snow
        ? i % 2
          ? "#e0fbfc"
          : "#98c1d9"
        : i % 3 === 0
          ? "#ffe169"
          : "#ff6b2b",
    );
  }
}

export function render(
  t: number,
  r: Run | null,
  role: number,
  moving: boolean,
  mapIdx = 0,
) {
  time = t;
  if (!innerWidth || !innerHeight) return;
  const ratio = innerWidth / innerHeight;
  const h = Math.round(
      r
        ? Math.max(478, 426 / ratio)
        : ratio < 1
          ? Math.round(256 / ratio)
          : 276,
    ),
    w = Math.round(h * ratio);
  // Preserve the logical viewport and combat distances even when changing displays.
  const density = Math.min(
    window.devicePixelRatio || 1,
    Math.sqrt(8294400 / Math.max(1, innerWidth * innerHeight)),
    8192 / Math.max(1, innerWidth, innerHeight),
  );
  const bw = Math.max(1, Math.round(innerWidth * density)),
    bh = Math.max(1, Math.round(innerHeight * density));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  W_PX = w;
  H_PX = h;
  pixelX = bw / w;
  pixelY = bh / h;
  ctx.setTransform(pixelX, 0, 0, pixelY, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (r) {
    fieldScene(r, moving);
    return;
  }
  lobbyScene(t, role, mapIdx);
}
