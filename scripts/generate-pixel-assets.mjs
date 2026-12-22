import { forge } from "./forge.mjs";
// 16-Bit Castlevania / Vampire Survivors Inspired Pixel-Art Asset Foundry
// Generates terrain, props and inventory atlases for CinderfallPixel under src/assets/
// Uses Playwright Chromium headless Canvas 2D with strict integer pixel grids + 1px dark ink outlines.

import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve("src/assets");
fs.mkdirSync(OUT_DIR, { recursive: true });

// Complete browser-side pixel art drawing engine
function buildAtlasDataUrls() {
  const INK = "#0d0912";

  // Helper: create native integer pixel grid, paint, optional 1px dark outline, upscale nearest-neighbor
  function makeGrid(w, h) {
    const buf = new Map();
    const key = (x, y) => `${x},${y}`;
    const px = (x, y, c) => {
      const ix = Math.round(x),
        iy = Math.round(y);
      if (ix >= 0 && ix < w && iy >= 0 && iy < h) buf.set(key(ix, iy), c);
    };
    const rect = (x, y, rw, rh, c) => {
      for (let dy = 0; dy < rh; dy++)
        for (let dx = 0; dx < rw; dx++) px(x + dx, y + dy, c);
    };
    const line = (x0, y0, x1, y1, c, thick = 1) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) {
        const x = Math.round(x0 + ((x1 - x0) * i) / n);
        const y = Math.round(y0 + ((y1 - y0) * i) / n);
        rect(x, y, thick, thick, c);
      }
    };
    const disc = (cx, cy, r, c) => {
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
          if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.25) px(x, y, c);
    };
    const ring = (cx, cy, r1, r2, c) => {
      for (let y = Math.floor(cy - r2); y <= Math.ceil(cy + r2); y++)
        for (let x = Math.floor(cx - r2); x <= Math.ceil(cx + r2); x++) {
          const d2 = (x - cx) ** 2 + (y - cy) ** 2;
          if (d2 >= r1 * r1 && d2 <= r2 * r2 + 0.35) px(x, y, c);
        }
    };
    const outline = (col = INK) => {
      const add = [];
      for (const k of buf.keys()) {
        const [x, y] = k.split(",").map(Number);
        for (const [dx, dy] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const nk = key(x + dx, y + dy);
          if (
            !buf.has(nk) &&
            x + dx >= 0 &&
            x + dx < w &&
            y + dy >= 0 &&
            y + dy < h
          )
            add.push(nk);
        }
      }
      for (const nk of add) buf.set(nk, col);
    };
    const mirrorX = () => {
      const entries = Array.from(buf.entries());
      for (const [k, c] of entries) {
        const [x, y] = k.split(",").map(Number);
        buf.set(key(w - 1 - x, y), c);
      }
    };
    const stamp = (ctx, ox, oy, scale) => {
      for (const [k, c] of buf.entries()) {
        const [x, y] = k.split(",").map(Number);
        ctx.fillStyle = c;
        ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
      }
    };
    return { px, rect, line, disc, ring, outline, mirrorX, stamp, buf };
  }

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return [c, ctx];
  }
  const [wpc, wpctx] = makeCanvas(288, 144);
  for (let i = 0; i < 8; i++) {
    const g = makeGrid(24, 24);
    if (i === 0 || i === 1) {
      // Gothic Candelabra / Brazier Light Source
      g.rect(8, 18, 8, 3, "#6b5442");
      g.rect(10, 11, 4, 7, "#8c6e4e");
      g.rect(6, 9, 12, 3, "#d9a24c");
      g.disc(12, 6 + (i ? -1 : 0), 3.2, "#ff6822");
      g.disc(12, 6 + (i ? -1 : 0), 1.6, "#ffe869");
    } else if (i === 2) {
      // Relic Cyan Obelisk
      g.rect(6, 18, 12, 3, "#6e5543");
      g.line(12, 3, 7, 17, "#3ec8d9", 3);
      g.line(12, 3, 15, 17, "#24899e", 3);
      g.line(12, 5, 10, 14, "#c8ffff", 1);
    } else if (i === 3 || i === 4) {
      // Character Coffin (Closed / Opened)
      g.rect(7, 3, 10, 18, "#5e331e");
      g.rect(8, 4, 8, 16, i === 3 ? "#8c4d2c" : "#1c1218");
      g.rect(7, 3, 10, 2, "#eab64f");
      g.rect(7, 19, 10, 2, "#eab64f");
      if (i === 3) {
        g.line(12, 6, 12, 16, "#ffe47a", 2);
        g.line(9, 9, 15, 9, "#ffe47a", 2);
      } else {
        g.disc(12, 11, 3, "#63f5ff");
      }
    } else if (i === 5) {
      // Stage Passive Pedestal
      g.rect(5, 15, 14, 5, "#4c5c52");
      g.rect(6, 14, 12, 2, "#78f0a8");
    } else if (i === 6) {
      // Large Showcase Chest
      g.rect(3, 6, 18, 13, "#7a3614");
      g.rect(4, 7, 16, 5, "#b85c22");
      g.rect(3, 6, 18, 3, "#f4c356");
      g.rect(3, 17, 18, 2, "#d89738");
      g.rect(9, 10, 6, 5, "#ffe787");
      g.rect(11, 12, 2, 2, "#5c2010");
    } else {
      // Gold Finger Shrine
      g.rect(7, 16, 10, 5, "#b87a24");
      g.rect(9, 6, 6, 10, "#ffe46b");
      g.px(12, 4, "#ffffff");
    }
    g.outline(INK);
    g.stamp(wpctx, (i % 4) * 72, Math.floor(i / 4) * 72, 3);
  }

  // =========================================================================
  // 9. BIOME TILES PIXEL SHEET (5 Seamless 32x32 -> 64x64 tiles)
  // =========================================================================
  const [tc, tctx] = makeCanvas(320, 64);
  const tilePalettes = [
    ["#1e331e", "#263f24", "#2f4d28", "#3d5e31", "#4d4530"], // 0 暮色荒原
    ["#191426", "#231c36", "#2d2445", "#4a3870", "#7358a8"], // 1 深渊矿坑
    ["#12241a", "#193022", "#22402c", "#2d5238", "#3b2c24"], // 2 亡者之森
    ["#241212", "#331917", "#45211c", "#66281c", "#d94e1f"], // 3 熔火王座
    ["#7f9ab0", "#8fa9bf", "#9fb8cc", "#b6cde0", "#dff2ff"], // 4 凛冬冰原
  ];
  for (let m = 0; m < 5; m++) {
    const pal = tilePalettes[m];
    const g = makeGrid(32, 32);
    let seed = 911 + m * 777;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.rect(0, 0, 32, 32, pal[1]);
    for (let i = 0; i < 160; i++) {
      const x = Math.floor(rnd() * 32);
      const y = Math.floor(rnd() * 32);
      const col = pal[Math.floor(rnd() * 4)];
      g.px(x, y, col);
      if (m === 0 || m === 2) g.px(x, (y + 31) % 32, pal[2]); // grass blades
    }
    // Signature detail accents
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rnd() * 28) + 2;
      const y = Math.floor(rnd() * 28) + 2;
      if (m === 3) {
        g.line(x, y, x + 3, y + 1, pal[4], 1); // magma crack
      } else if (m === 1) {
        g.rect(x, y, 2, 2, pal[4]); // crystal glint
      } else if (m === 4) {
        g.rect(x, y, 2, 1, pal[4]); // snow sparkle
      } else {
        g.px(x, y, pal[4]);
      }
    }
    g.stamp(tctx, m * 64, 0, 2);
  }

  return {
    "world-pixel.png": wpc.toDataURL("image/png"),
    "tiles-pixel.png": tc.toDataURL("image/png"),
  };
}

const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await b.newPage();
  const dataUrls = {
    ...(await page.evaluate(buildAtlasDataUrls)),
    ...(await page.evaluate(forge)),
  };
  for (const [name, url] of Object.entries(dataUrls)) {
    const base64 = url.replace(/^data:image\/png;base64,/, "");
    const outPath = path.join(OUT_DIR, name);
    fs.writeFileSync(outPath, Buffer.from(base64, "base64"));
    const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(`Generated ${name} (${kb} KB)`);
  }
} finally {
  await b.close();
}
