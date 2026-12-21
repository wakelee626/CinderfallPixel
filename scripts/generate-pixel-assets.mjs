// 16-Bit Castlevania / Vampire Survivors Inspired Pixel-Art Asset Foundry
// Generates ALL refactored original pixel-art atlases for CinderfallPixel under src/assets/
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
          if (!buf.has(nk) && x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h)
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

  // Draw gothic pixel border on an icon cell (16x16 native)
  function drawIconFrame(ctx, ox, oy, scale, tier = "base") {
    const g = makeGrid(16, 16);
    const bg =
      tier === "union"
        ? "#2a0e14"
        : tier === "evo"
          ? "#24180f"
          : tier === "passive"
            ? "#121521"
            : "#15111b";
    const outer =
      tier === "union"
        ? "#ff6e3a"
        : tier === "evo"
          ? "#ffd95e"
          : tier === "passive"
            ? "#6e88b5"
            : "#8f6e47";
    const hi =
      tier === "union"
        ? "#ffe680"
        : tier === "evo"
          ? "#fff6b8"
          : tier === "passive"
            ? "#b2c9ee"
            : "#d6b076";
    g.rect(0, 0, 16, 16, INK);
    g.rect(1, 1, 14, 14, bg);
    // Corner brackets & frame
    for (let i = 1; i <= 14; i++) {
      g.px(i, 0, outer);
      g.px(i, 15, outer);
      g.px(0, i, outer);
      g.px(15, i, outer);
    }
    for (const [cx, cy] of [
      [0, 0],
      [15, 0],
      [0, 15],
      [15, 15],
    ])
      g.px(cx, cy, hi);
    if (tier === "evo" || tier === "union") {
      for (const [cx, cy] of [
        [1, 1],
        [14, 1],
        [1, 14],
        [14, 14],
      ])
        g.px(cx, cy, outer);
    }
    g.stamp(ctx, ox, oy, scale);
  }

  // =========================================================================
  // 1. WEAPONS + EVOLUTIONS + UNIONS + SPECIALS (8x6 = 48 icons, 64x64 each)
  // =========================================================================
  function drawWeaponMotif(idx, evolved) {
    const g = makeGrid(16, 16);
    const gold = evolved ? "#ffe46b" : "#d9a24c";
    const fire = evolved ? "#ff5226" : "#e8642c";
    const hi = "#fff8dc";
    const steel = evolved ? "#fff2c2" : "#cbd2de";
    const steelD = evolved ? "#c78634" : "#6c768a";

    switch (idx) {
      case 0: // 裂焰重剑 / 裂焰圣剑
        g.line(4, 11, 12, 3, steel, 2);
        g.line(5, 10, 12, 3, hi, 1);
        g.line(6, 11, 12, 5, steelD, 1);
        g.line(3, 9, 7, 13, gold, 1);
        g.line(2, 13, 4, 11, "#7c3f23", 1);
        if (evolved) {
          g.px(9, 2, fire); g.px(13, 6, fire); g.px(11, 2, hi); g.px(13, 4, fire);
        } else {
          g.px(10, 4, fire); g.px(11, 3, "#ff9933");
        }
        break;
      case 1: // 逐影长弓 / 逐影神弓
        g.line(5, 3, 10, 4, gold, 1);
        g.line(10, 4, 12, 8, gold, 1);
        g.line(12, 8, 10, 12, gold, 1);
        g.line(10, 12, 5, 13, gold, 1);
        g.line(5, 3, 5, 13, "#9ba4b5", 1);
        g.line(3, 8, 13, 8, steel, 1);
        g.px(13, 8, evolved ? "#ffe45e" : hi);
        g.px(12, 7, evolved ? "#ff6b35" : steel);
        g.px(12, 9, evolved ? "#ff6b35" : steel);
        if (evolved) {
          g.line(4, 5, 12, 6, "#88ecff", 1);
          g.line(4, 11, 12, 10, "#88ecff", 1);
        }
        break;
      case 2: // 火球术 / 陨星火雨
        g.disc(8, 8, evolved ? 5 : 4, fire);
        g.disc(8, 8, evolved ? 3 : 2.5, "#ffae34");
        g.disc(7, 7, 1.5, hi);
        g.px(4, 4, "#ff5522"); g.px(12, 4, "#ff8822"); g.px(11, 12, "#ff4411");
        if (evolved) {
          g.ring(8, 8, 5, 5.6, "#ffe46b");
        }
        break;
      case 3: // 影刃 / 暗影瞬杀
        g.line(4, 11, 12, 4, "#9d7ee6", 2);
        g.line(5, 10, 12, 3, "#e4d8ff", 1);
        g.line(3, 10, 6, 13, "#493769", 1);
        g.px(3, 12, "#2c2140");
        if (evolved) {
          g.line(3, 6, 9, 2, "#ff5c93", 1);
          g.line(7, 13, 13, 8, "#ff5c93", 1);
        }
        break;
      case 4: // 圣环 / 圣光审判
        g.ring(8, 8, 3.6, 5.2, evolved ? "#ff7733" : "#f5be4f");
        g.ring(8, 8, 4.1, 4.6, hi);
        g.px(8, 2, hi); g.px(8, 13, hi); g.px(2, 8, hi); g.px(13, 8, hi);
        if (evolved) {
          g.line(8, 4, 8, 12, "#fff5b8", 1);
          g.line(4, 8, 12, 8, "#fff5b8", 1);
        }
        break;
      case 5: // 天罚 / 神雷天罚
        g.line(9, 2, 5, 8, "#7ad8ff", 2);
        g.line(5, 8, 10, 8, "#ffffff", 1);
        g.line(9, 8, 6, 13, "#7ad8ff", 2);
        g.line(9, 2, 6, 7, "#ffffff", 1);
        if (evolved) {
          g.ring(8, 8, 5, 5.6, "#b88cff");
          g.px(3, 4, "#fff27a"); g.px(12, 11, "#fff27a");
        }
        break;
      case 6: // 灵魂镰刀 / 收割之镰
        g.line(5, 13, 10, 4, "#8a5a3a", 1);
        g.line(10, 4, 4, 3, evolved ? "#ff7242" : "#78e6d0", 2);
        g.line(9, 4, 3, 5, hi, 1);
        if (evolved) {
          g.line(11, 13, 6, 4, "#8a5a3a", 1);
          g.line(6, 4, 12, 3, "#ffe066", 1);
        }
        break;
      case 7: // 圣枪 / 圣枪贯穿
        g.line(3, 13, 11, 5, gold, 1);
        g.line(9, 5, 13, 2, steel, 2);
        g.line(10, 4, 13, 2, hi, 1);
        g.px(9, 4, "#ffe26b"); g.px(11, 6, "#ffe26b");
        if (evolved) {
          g.line(2, 9, 8, 3, "#7ceeff", 1);
          g.line(6, 13, 12, 7, "#7ceeff", 1);
        }
        break;
      case 8: // 飞斧 / 烈焰回旋
        g.line(4, 13, 10, 5, "#874e2b", 1);
        g.rect(7, 3, 5, 5, steel);
        g.rect(10, 3, 2, 5, hi);
        g.rect(6, 4, 2, 3, steelD);
        if (evolved) {
          g.line(11, 2, 13, 7, fire, 1);
          g.px(12, 4, "#ffe46b");
        }
        break;
      case 9: // 荆棘环 / 荆棘地狱
        g.ring(8, 8, 3.6, 5.1, evolved ? "#b8324a" : "#3f944f");
        for (const [tx, ty] of [
          [8, 2], [13, 5], [13, 11], [8, 13], [3, 11], [3, 5],
        ])
          g.px(tx, ty, evolved ? "#ff7847" : "#a8f082");
        if (evolved) g.disc(8, 8, 2, "#ff4d2e");
        break;
      case 10: // 灰烬战锤 / 熔核重锤
        g.line(4, 12, 9, 7, "#754022", 2);
        g.rect(6, 3, 7, 5, "#594a52");
        g.rect(7, 4, 5, 3, fire);
        g.px(9, 5, "#ffe869"); g.px(11, 4, "#ffe869");
        if (evolved) {
          g.px(5, 2, "#ff7733"); g.px(13, 3, "#ffe46b"); g.px(12, 8, fire);
        }
        break;
      case 11: // 霜华法杖 / 凛冬之息
        g.line(4, 13, 10, 6, "#5a7496", 1);
        g.disc(11, 4, 2.6, "#4ecbff");
        g.px(11, 4, "#ffffff"); g.px(11, 1, "#b8f4ff"); g.px(14, 4, "#b8f4ff");
        if (evolved) {
          g.ring(10, 5, 3.2, 4.0, "#a8f0ff");
          g.px(6, 3, "#ffffff"); g.px(13, 8, "#78e0ff");
        }
        break;
      case 12: // 金律圣典 / 贤者宝典
        g.rect(4, 3, 8, 10, evolved ? "#d48f26" : "#8c4a1d");
        g.rect(5, 4, 6, 8, evolved ? "#ffe47a" : "#e3ba64");
        g.line(8, 5, 8, 10, "#9e2525", 1);
        g.line(6, 7, 10, 7, "#9e2525", 1);
        g.rect(4, 3, 2, 10, "#5c2b12");
        if (evolved) g.px(8, 2, "#ffffff");
        break;
      case 13: // 血咒之刃 / 血金收割
        g.line(4, 12, 12, 3, "#b81d2d", 2);
        g.line(5, 11, 12, 3, "#ff6b78", 1);
        g.px(10, 7, "#e6192e"); g.px(10, 9, "#e6192e");
        g.line(3, 10, 6, 13, gold, 1);
        if (evolved) {
          g.px(11, 10, "#ffe45e"); g.px(9, 11, "#ffe45e");
        }
        break;
      case 14: // 咒厄烙印 / 厄运缠身
        g.ring(8, 8, 3.8, 4.8, "#a855f7");
        g.line(8, 3, 4, 11, "#e0b3ff", 1);
        g.line(8, 3, 12, 11, "#e0b3ff", 1);
        g.line(4, 11, 12, 11, "#e0b3ff", 1);
        g.px(8, 8, evolved ? "#ff4d88" : "#ffffff");
        if (evolved) g.ring(8, 8, 5.2, 5.8, "#ff4d88");
        break;
      case 15: // 殉道之心 / 不朽之焰
        g.disc(6, 6, 2.3, "#d92136");
        g.disc(10, 6, 2.3, "#d92136");
        g.line(4, 7, 8, 12, "#d92136", 2);
        g.line(12, 7, 8, 12, "#d92136", 2);
        g.px(6, 5, "#ff99a8");
        g.px(8, 3, "#ff8822"); g.px(7, 2, "#ffe066"); g.px(9, 2, "#ff5522");
        if (evolved) {
          g.ring(8, 8, 5.0, 5.8, "#ff9933");
        }
        break;
    }
    g.outline(INK);
    return g;
  }

  function drawUnionOrSpecial(cell) {
    const g = makeGrid(16, 16);
    switch (cell) {
      case 32: // 灭世熔炉 (Sword + Hammer)
        g.line(3, 12, 12, 3, "#fff0c2", 2);
        g.line(12, 12, 4, 4, "#8a4822", 2);
        g.rect(3, 2, 5, 4, "#ff5522");
        g.px(5, 4, "#ffe869");
        break;
      case 33: // 极昼黄昏 (Solar Arrow + Frost Shard)
        g.line(3, 12, 12, 3, "#ffe46b", 2);
        g.line(3, 3, 12, 12, "#6ceeff", 2);
        g.disc(8, 8, 2, "#ffffff");
        break;
      case 34: // 圣荆棘冠 (Crown of Thorns)
        g.ring(8, 8, 3.6, 5.2, "#ffd95e");
        g.ring(8, 8, 4.1, 4.6, "#fff8cc");
        for (const [tx, ty] of [[8, 2], [13, 5], [13, 11], [8, 13], [3, 11], [3, 5]])
          g.px(tx, ty, "#ff5533");
        break;
      case 35: // 轮回 (Twin Scythes + Phoenix)
        g.line(4, 13, 10, 4, "#d4985a", 1);
        g.line(12, 13, 6, 4, "#d4985a", 1);
        g.line(3, 4, 13, 4, "#ff6b35", 2);
        g.px(8, 2, "#ffe869"); g.px(8, 6, "#ffe869");
        break;
      case 36: // 圣泉回血 (Crimson Healing Chalice)
        g.rect(4, 3, 8, 5, "#d9a24c");
        g.rect(5, 4, 6, 3, "#e62e44");
        g.rect(6, 8, 4, 3, "#b57c2c");
        g.rect(4, 11, 8, 2, "#ffe46b");
        g.px(7, 5, "#ff99a8");
        break;
      case 37: // 金币袋
        g.rect(5, 3, 6, 3, "#c47d2a");
        g.disc(8, 10, 4, "#b86b24");
        g.disc(8, 9, 2, "#ffe26a");
        break;
      case 38: // 秘宝宝箱
        g.rect(3, 5, 10, 7, "#9e4918");
        g.rect(3, 5, 10, 2, "#f4c356");
        g.rect(7, 7, 2, 3, "#ffe787");
        break;
      case 39: // 奥术卡背
        g.rect(4, 2, 8, 12, "#4a247a");
        g.rect(5, 3, 6, 10, "#7c42c4");
        g.px(8, 7, "#ffe47a"); g.px(8, 6, "#fff"); g.px(8, 8, "#fff");
        break;
      case 40: // 极限突破
        g.line(8, 2, 8, 13, "#ff7733", 2);
        g.line(2, 8, 13, 8, "#ff7733", 2);
        g.disc(8, 8, 2.5, "#ffe869");
        break;
      case 41: // 镜像逆转
        g.disc(8, 8, 4.5, "#c078ff");
        g.disc(10, 7, 3.5, "#15111b");
        break;
      case 42: // 关卡棺材
        g.rect(5, 2, 6, 12, "#6e4228");
        g.rect(6, 3, 4, 10, "#965e38");
        g.line(8, 4, 8, 10, "#f2c66d", 1);
        g.line(6, 6, 10, 6, "#f2c66d", 1);
        break;
      case 43: // 封印锁链
        g.ring(8, 6, 2, 3, "#9aa4b8");
        g.rect(4, 7, 8, 6, "#b83b48");
        g.px(8, 10, "#ffe066");
        break;
      case 44: // 魅影魔铃 (Charm)
        g.disc(8, 7, 3.5, "#f0b948");
        g.rect(4, 9, 8, 2, "#ffe47a");
        g.px(8, 12, "#c27824");
        break;
      case 45: // 灰烬鸡腿
        g.disc(6, 9, 3, "#c85e2a");
        g.line(8, 7, 12, 4, "#f2eadc", 2);
        break;
      case 46: // 净化十字
        g.rect(7, 2, 2, 12, "#ffe46b");
        g.rect(4, 5, 8, 2, "#ffe46b");
        g.px(8, 6, "#ffffff");
        break;
      default: // 黄金狂热手指
        g.rect(5, 4, 6, 8, "#ffd94a");
        g.rect(7, 2, 2, 4, "#fff6b0");
        break;
    }
    g.outline(INK);
    return g;
  }

  const [wc, wctx] = makeCanvas(512, 384);
  for (let i = 0; i < 48; i++) {
    const col = i % 8,
      row = Math.floor(i / 8);
    const ox = col * 64,
      oy = row * 64;
    const tier = i >= 32 && i <= 35 ? "union" : i >= 16 && i <= 31 ? "evo" : "base";
    drawIconFrame(wctx, ox, oy, 4, tier);
    const g =
      i < 16
        ? drawWeaponMotif(i, false)
        : i < 32
          ? drawWeaponMotif(i - 16, true)
          : drawUnionOrSpecial(i);
    g.stamp(wctx, ox, oy, 4);
  }

  // =========================================================================
  // 2. PASSIVES ICONS (6x4 = 24 icons, 64x64 each)
  // =========================================================================
  function drawPassiveMotif(idx) {
    const g = makeGrid(16, 16);
    switch (idx) {
      case 0: // 武器精通 (Spinach/Ember Leaf)
        g.disc(8, 7, 3.8, "#3aa84b");
        g.disc(7, 6, 2.2, "#7ae06c");
        g.line(8, 10, 8, 13, "#276e34", 1);
        g.px(10, 5, "#ff7733");
        break;
      case 1: // 猎魂 (Attractorb Blue Orb)
        g.disc(8, 8, 4.2, "#2a7bf6");
        g.disc(7, 7, 2.4, "#7ce6ff");
        g.px(6, 6, "#ffffff");
        break;
      case 2: // 铸甲 (Hollow Heart)
        g.disc(6, 6, 2.4, "#d92b4b");
        g.disc(10, 6, 2.4, "#d92b4b");
        g.line(4, 7, 8, 12, "#d92b4b", 2);
        g.line(12, 7, 8, 12, "#d92b4b", 2);
        g.disc(8, 8, 1.3, "#121521");
        break;
      case 3: // 锋芒 (Keen Blade Edge)
        g.line(4, 12, 12, 4, "#e8edf5", 2);
        g.px(12, 3, "#ffe46b"); g.px(10, 3, "#ffffff"); g.px(13, 5, "#ffe46b");
        break;
      case 4: // 迅捷 (Bracer Gauntlet)
        g.rect(4, 4, 8, 8, "#7b869e");
        g.rect(5, 5, 6, 2, "#dce6f5");
        g.rect(5, 9, 6, 2, "#d9a24c");
        break;
      case 5: // 冷却 (Empty Tome)
        g.rect(4, 3, 8, 10, "#2d5eb8");
        g.rect(5, 4, 6, 8, "#6cb4ff");
        g.rect(4, 3, 2, 10, "#1d3870");
        g.px(8, 7, "#ffffff");
        break;
      case 6: // 持续 (Spellbinder Hourglass)
        g.rect(4, 3, 8, 2, "#d9a24c");
        g.rect(4, 11, 8, 2, "#d9a24c");
        g.line(5, 5, 10, 10, "#a8e6ff", 1);
        g.line(10, 5, 5, 10, "#a8e6ff", 1);
        g.px(8, 9, "#ffe46b"); g.px(8, 10, "#ffe46b");
        break;
      case 7: // 范围 (Candelabrador)
        g.line(8, 4, 8, 13, "#e6b042", 2);
        g.line(4, 7, 12, 7, "#e6b042", 1);
        g.line(4, 5, 4, 7, "#e6b042", 1);
        g.line(12, 5, 12, 7, "#e6b042", 1);
        g.px(4, 3, "#ff7733"); g.px(8, 2, "#ffe869"); g.px(12, 3, "#ff7733");
        break;
      case 8: // 射速 (Duplicator Ring)
        g.ring(8, 8, 3.2, 4.8, "#dce6f5");
        g.disc(8, 4, 1.8, "#ff6835");
        g.px(8, 4, "#ffe869");
        break;
      case 9: // 回复 (Pummarola Ruby)
        g.disc(8, 8, 4.2, "#c92038");
        g.disc(7, 7, 2.2, "#ff6b80");
        g.px(8, 3, "#49b85c"); g.px(7, 3, "#7ae06c");
        break;
      case 10: // 幸运 (Clover)
        g.disc(6, 6, 2, "#3cc45a");
        g.disc(10, 6, 2, "#3cc45a");
        g.disc(6, 10, 2, "#2ea34a");
        g.disc(10, 10, 2, "#2ea34a");
        g.line(8, 10, 8, 13, "#1f7836", 1);
        break;
      case 11: // 反伤 (Spiked Gothic Mirror Shield)
        g.rect(4, 3, 8, 7, "#828da3");
        g.rect(5, 4, 6, 5, "#d8e4f5");
        g.rect(5, 10, 6, 2, "#626d82");
        g.rect(6, 12, 4, 1, "#626d82");
        g.px(8, 6, "#ff4838"); g.px(8, 2, "#ffe46b"); g.px(3, 6, "#ffe46b"); g.px(12, 6, "#ffe46b");
        break;
      case 12: // 壁垒 (Plate Armor)
        g.rect(4, 4, 8, 8, "#6f7b91");
        g.rect(5, 5, 6, 3, "#c4d0e6");
        g.line(8, 5, 8, 11, "#d9a24c", 1);
        break;
      case 13: // 疾行 (Winged Boots)
        g.rect(4, 7, 5, 6, "#8c5430");
        g.rect(4, 11, 8, 2, "#59341d");
        g.line(9, 7, 13, 3, "#eef6ff", 2);
        break;
      case 14: // 成长 (Golden Crown)
        g.rect(3, 9, 10, 3, "#f0b942");
        g.line(3, 9, 4, 5, "#ffe46b", 1);
        g.line(8, 9, 8, 4, "#ffe46b", 2);
        g.line(12, 9, 11, 5, "#ffe46b", 1);
        g.px(8, 10, "#e62e44");
        break;
      case 15: // 贪婪 (Gold Chalice)
        g.rect(4, 4, 8, 5, "#e6b03c");
        g.rect(6, 9, 4, 3, "#c28624");
        g.rect(4, 12, 8, 1, "#ffe46b");
        g.px(6, 4, "#fff6b0"); g.px(9, 4, "#fff6b0");
        break;
      case 16: // 诅咒 (Horned Skull)
        g.disc(8, 8, 3.6, "#9e8bb5");
        g.px(6, 8, "#c84bff"); g.px(10, 8, "#c84bff");
        g.line(4, 6, 2, 3, "#5a4670", 1);
        g.line(12, 6, 14, 3, "#5a4670", 1);
        break;
      case 17: // 复活 (Winged Ankh)
        g.ring(8, 5, 1.5, 2.5, "#ffe46b");
        g.rect(7, 7, 2, 6, "#ffe46b");
        g.rect(5, 8, 6, 2, "#ffe46b");
        g.line(3, 6, 5, 8, "#ffffff", 1);
        g.line(13, 6, 11, 8, "#ffffff", 1);
        break;
      case 18: // 灰烬魔盒 (Torrona's Box)
        g.rect(4, 4, 8, 8, "#521a2a");
        g.rect(5, 5, 6, 6, "#b8324a");
        g.line(4, 8, 11, 8, "#ffe066", 1);
        g.line(8, 4, 8, 11, "#ffe066", 1);
        break;
      case 19: // 银环
        g.ring(8, 8, 3.5, 5, "#d8e4f5");
        g.px(8, 3, "#7ceeff");
        break;
      case 20: // 金环
        g.ring(8, 8, 3.5, 5, "#ffd447");
        g.px(8, 3, "#ff5533");
        break;
      case 21: // 左圣徽 (Metaglio Left — Crescent Ice Sigil)
        g.disc(8, 8, 4.5, "#3b9de0");
        g.disc(10, 8, 3.2, "#121521");
        g.px(6, 6, "#c4f5ff"); g.px(5, 8, "#ffffff"); g.px(6, 10, "#c4f5ff");
        break;
      case 22: // 右圣徽 (Metaglio Right — Crescent Crimson Sigil)
        g.disc(8, 8, 4.5, "#e03b54");
        g.disc(6, 8, 3.2, "#121521");
        g.px(10, 6, "#ffc4cc"); g.px(11, 8, "#ffffff"); g.px(10, 10, "#ffc4cc");
        break;
      default: // 重塑骰子
        g.rect(4, 4, 8, 8, "#f0e8d8");
        g.px(6, 6, INK); g.px(10, 6, INK); g.px(8, 8, "#d92b4b"); g.px(6, 10, INK); g.px(10, 10, INK);
        break;
    }
    g.outline(INK);
    return g;
  }

  const [pc, pctx] = makeCanvas(384, 256);
  for (let i = 0; i < 24; i++) {
    const col = i % 6,
      row = Math.floor(i / 6);
    const ox = col * 64,
      oy = row * 64;
    drawIconFrame(pctx, ox, oy, 4, i >= 18 && i <= 22 ? "evo" : "passive");
    drawPassiveMotif(i).stamp(pctx, ox, oy, 4);
  }

  // =========================================================================
  // 3. HEROES PIXEL SHEET (6 Archetypes x 4 Frames, 24x24 -> 72x72)
  // Facing RIGHT natively (flip horizontally in art.ts when facingLeft=true)
  // =========================================================================
  const [hc, hctx] = makeCanvas(288, 432);
  const heroDefs = [
    { cloak: "#a8242c", armor: "#9aa5b8", hi: "#e6edf7", trim: "#eab64f", skin: "#f0c49b", weapon: "sword", head: "helm" },
    { cloak: "#2d6b47", armor: "#5e4634", hi: "#8c694a", trim: "#d4a44a", skin: "#f0c49b", weapon: "bow", head: "hood" },
    { cloak: "#3b2c59", armor: "#251f33", hi: "#68558c", trim: "#c94b6d", skin: "#e8be9c", weapon: "dagger", head: "cowl" },
    { cloak: "#5c227a", armor: "#2b1d40", hi: "#9f66d6", trim: "#ffd45c", skin: "#f0c49b", weapon: "staff", head: "hat" },
    { cloak: "#c79a44", armor: "#e0d4b8", hi: "#fff6e0", trim: "#b83232", skin: "#f0c49b", weapon: "tome", head: "hood" },
    { cloak: "#2b1929", armor: "#4d4354", hi: "#a699b0", trim: "#ff7733", skin: "#e6c2a0", weapon: "scythe", head: "crown" },
  ];
  for (let arch = 0; arch < 6; arch++) {
    const d = heroDefs[arch];
    for (let f = 0; f < 4; f++) {
      const g = makeGrid(24, 24);
      const bob = f === 1 ? -1 : f === 2 ? 0 : 0;
      const legL = f === 1 ? -2 : f === 2 ? 2 : 0;
      const legR = -legL;
      const atk = f === 3;

      // Flowing cloak behind
      g.rect(6, 9 + bob, 6, 9, d.cloak);
      g.rect(5, 13 + bob, 4, 6, d.cloak);
      // Legs & boots
      g.rect(9 + Math.min(0, legL), 18, 3, 4, "#2c242b");
      g.rect(12 + Math.max(0, legR), 18, 3, 4, "#3d333b");
      // Torso armor
      g.rect(9, 10 + bob, 6, 8, d.armor);
      g.rect(10, 11 + bob, 4, 4, d.hi);
      g.rect(9, 16 + bob, 6, 2, d.trim);
      // Head
      g.rect(9, 4 + bob, 6, 6, d.skin);
      g.px(13, 6 + bob, INK); // eye
      if (d.head === "helm") {
        g.rect(8, 3 + bob, 8, 5, d.armor);
        g.rect(9, 4 + bob, 6, 2, d.hi);
        g.rect(11, 6 + bob, 4, 1, INK);
        g.rect(7, 2 + bob, 4, 2, d.cloak); // plume
      } else if (d.head === "hood" || d.head === "cowl") {
        g.rect(8, 3 + bob, 8, 4, d.cloak);
        g.rect(8, 4 + bob, 3, 5, d.cloak);
        if (d.head === "cowl") g.rect(11, 8 + bob, 4, 2, d.trim);
      } else if (d.head === "hat") {
        g.rect(7, 4 + bob, 10, 2, d.cloak);
        g.rect(9, 1 + bob, 5, 3, d.cloak);
        g.px(11, 4 + bob, d.trim);
      } else {
        g.rect(9, 2 + bob, 6, 2, d.trim);
        g.px(9, 1 + bob, "#fff"); g.px(12, 1 + bob, "#fff"); g.px(14, 1 + bob, "#fff");
      }

      // Weapon
      if (d.weapon === "sword") {
        if (atk) {
          g.line(15, 11, 22, 9, "#e8edf5", 2);
          g.px(21, 9, "#ffe46b");
        } else {
          g.line(15, 13, 20, 6, "#e8edf5", 2);
          g.px(15, 13, d.trim);
        }
      } else if (d.weapon === "bow") {
        g.line(16, 6 + bob, 18, 12 + bob, d.trim, 1);
        g.line(18, 12 + bob, 16, 17 + bob, d.trim, 1);
        g.line(16, 6 + bob, 16, 17 + bob, "#dce6f5", 1);
        if (atk) g.line(15, 11 + bob, 22, 11 + bob, "#ffe869", 1);
      } else if (d.weapon === "dagger") {
        g.line(15, 12 + bob, atk ? 22 : 19, 10 + bob, "#c8a8ff", 1);
        g.line(14, 14 + bob, atk ? 21 : 18, 14 + bob, "#ff6b98", 1);
      } else if (d.weapon === "staff") {
        g.line(16, 5 + bob, 16, 19 + bob, "#7a4c2a", 1);
        g.disc(16, 4 + bob, 2, atk ? "#ffe869" : "#7ceeff");
      } else if (d.weapon === "tome") {
        g.rect(16, 9 + bob + (atk ? -2 : 0), 5, 6, d.trim);
        g.rect(17, 10 + bob + (atk ? -2 : 0), 3, 4, "#fff6d6");
      } else {
        g.line(15, 4 + bob, 16, 19 + bob, "#7a4c2a", 1);
        g.line(16, 4 + bob, 22, atk ? 10 : 6, "#ff8844", 2);
      }
      g.outline(INK);
      g.stamp(hctx, f * 72, arch * 72, 3);
    }
  }

  // =========================================================================
  // 4. PORTRAITS PIXEL SHEET (6 Archetypes, 48x64 -> 192x256 each)
  // =========================================================================
  const [ptc, ptctx] = makeCanvas(1152, 256);
  for (let arch = 0; arch < 6; arch++) {
    const d = heroDefs[arch];
    const g = makeGrid(48, 64);
    // Atmospheric gothic cathedral backdrop
    g.rect(0, 0, 48, 64, "#100c14");
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 48; x++) {
        const distC = Math.hypot(x - 24, y - 28);
        if (distC < 22 && (x + y) % 2 === 0) g.px(x, y, "#24141d");
        if (distC < 14) g.px(x, y, "#3d1c22");
      }
    }
    // Archway pillars
    g.rect(2, 0, 5, 64, "#1a1420");
    g.rect(41, 0, 5, 64, "#1a1420");
    // Torch glow on left
    g.disc(9, 26, 4, "#ff7722");
    g.disc(9, 25, 2, "#ffe47a");
    // Hero bust silhouette
    g.rect(12, 30, 24, 34, d.cloak);
    g.rect(15, 32, 18, 28, d.armor);
    g.rect(18, 34, 12, 14, d.hi);
    g.rect(16, 46, 16, 4, d.trim);
    // Shoulders
    g.disc(14, 34, 5, d.armor);
    g.disc(34, 34, 5, d.armor);
    g.disc(14, 33, 3, d.hi);
    g.disc(34, 33, 3, d.hi);
    // Head
    g.rect(18, 14, 12, 14, d.skin);
    g.rect(20, 20, 2, 2, INK);
    g.rect(26, 20, 2, 2, INK);
    if (d.head === "helm") {
      g.rect(16, 11, 16, 14, d.armor);
      g.rect(18, 13, 12, 5, d.hi);
      g.rect(18, 19, 12, 2, INK);
      g.rect(22, 6, 5, 5, d.cloak);
    } else if (d.head === "hood" || d.head === "cowl") {
      g.rect(15, 10, 18, 8, d.cloak);
      g.rect(15, 14, 4, 14, d.cloak);
      g.rect(29, 14, 4, 14, d.cloak);
      if (d.head === "cowl") g.rect(18, 23, 12, 5, d.trim);
    } else if (d.head === "hat") {
      g.rect(11, 14, 26, 3, d.cloak);
      g.rect(18, 5, 12, 9, d.cloak);
      g.rect(17, 13, 14, 2, d.trim);
    } else {
      g.rect(17, 10, 14, 4, d.trim);
      g.rect(18, 7, 2, 3, "#fff0a8");
      g.rect(23, 6, 2, 4, "#fff0a8");
      g.rect(28, 7, 2, 3, "#fff0a8");
    }
    // Foreground emblem weapon
    g.line(37, 12, 37, 60, d.trim, 2);
    g.disc(37, 12, 3, d.hi);
    g.stamp(ptctx, arch * 192, 0, 4);
  }

  // =========================================================================
  // 5. MONSTERS PIXEL SHEET (12 Families x 2 Frames, 24x24 -> 72x72)
  // Facing LEFT natively
  // =========================================================================
  const [mc, mctx] = makeCanvas(144, 864);
  for (let row = 0; row < 12; row++) {
    for (let f = 0; f < 2; f++) {
      const g = makeGrid(24, 24);
      const step = f ? 1 : -1;
      switch (row) {
        case 0: // 灰骨侍从 (Skeleton)
          g.disc(11, 6, 3.2, "#e8e0cf");
          g.px(9, 6, INK); g.px(12, 6, INK);
          g.rect(10, 10, 4, 6, "#c9bfa8");
          g.line(8, 12, 14, 12, "#8f8570", 1);
          g.line(10, 16, 9 + step, 21, "#e8e0cf", 1);
          g.line(13, 16, 14 - step, 21, "#e8e0cf", 1);
          g.line(8, 12, 4, 9 + f, "#b5c0d4", 1);
          break;
        case 1: // 血翼魔蝠 (Vampire Bat)
          g.disc(12, 12, 3, "#4d1d2b");
          g.px(10, 11, "#ff3b28"); g.px(13, 11, "#ff3b28");
          g.line(9, 11, 2, f ? 6 : 16, "#b82936", 3);
          g.line(15, 11, 21, f ? 6 : 16, "#b82936", 3);
          g.line(9, 10, 3, f ? 5 : 15, "#ff5c47", 1);
          g.line(15, 10, 20, f ? 5 : 15, "#ff5c47", 1);
          break;
        case 2: // 狱甲卫士 (Heavy Armor Knight)
          g.rect(7, 4, 10, 6, "#5d677a");
          g.line(6, 4, 4, 1, "#d9a24c", 1);
          g.line(17, 4, 19, 1, "#d9a24c", 1);
          g.rect(9, 7, 5, 1, "#ff4828");
          g.rect(6, 10, 12, 8, "#475061");
          g.rect(8, 11, 8, 4, "#8b98b0");
          g.rect(7 + step, 18, 4, 4, "#323845");
          g.rect(13 - step, 18, 4, 4, "#323845");
          g.line(5, 12, 2, 7 + f, "#dce6f5", 2);
          break;
        case 3: // 荒原野狼 / 猎犬 (Dire Wolf)
          g.rect(6, 9, 12, 6, "#785a4c");
          g.rect(8, 10, 9, 3, "#a8826e");
          g.rect(3, 7, 5, 5, "#6b4f42");
          g.px(4, 9, "#ffaa33");
          g.line(18, 10, 22, 8 + f, "#594036", 2);
          g.line(7, 15, 5 + step * 2, 21, "#594036", 2);
          g.line(15, 15, 17 - step * 2, 21, "#594036", 2);
          break;
        case 4: // 幽冥怨灵 (Spectral Wraith)
          g.disc(12, 7 + f, 4, "#31465c");
          g.rect(8, 9 + f, 8, 9, "#253447");
          g.rect(9, 6 + f, 5, 3, "#0d0912");
          g.px(10, 7 + f, "#63f5ff"); g.px(13, 7 + f, "#63f5ff");
          g.line(7, 18 + f, 16, 18 + f, "#4ecbff", 2);
          g.disc(5, 12 + f, 2, "#ffe46b");
          break;
        case 5: // 毒蛇 / 沙虫 (Serpent)
          for (let i = 0; i < 12; i++) {
            const sx = 5 + i;
            const sy = 13 + Math.round(Math.sin(i * 0.6 + f * 2) * 3);
            g.disc(sx, sy, 2, i % 2 ? "#4a8c3f" : "#78c958");
          }
          g.disc(5, 11, 3, "#366b2f");
          g.px(4, 10, "#ff4838");
          g.line(2, 12, 0, 12 + f, "#ff3355", 1);
          break;
        case 6: // 深渊晶蟹 / 甲虫 (Crystal Crab)
          g.disc(12, 13, 5.5, "#3d2e5c");
          g.disc(12, 11, 3.8, "#7e57c2");
          g.line(12, 5, 10, 10, "#c87dff", 2);
          g.line(14, 6, 13, 10, "#e8b3ff", 1);
          g.px(9, 14, "#ff5533"); g.px(14, 14, "#ff5533");
          g.line(6, 14, 2, 11 + f * 2, "#b584ff", 2);
          g.line(18, 14, 21, 17 - f, "#6e4e9e", 2);
          break;
        case 7: // 亡者树精 (Treant)
          g.rect(8, 6, 8, 13, "#543a28");
          g.rect(9, 7, 6, 11, "#78533a");
          g.disc(12, 5, 5, "#2b5932");
          g.disc(10, 4, 3, "#448c46");
          g.px(10, 10, "#99ff44"); g.px(14, 10, "#99ff44");
          g.line(7, 11, 3, 13 + f * 2, "#543a28", 2);
          g.line(16, 11, 20, 13 - f * 2, "#543a28", 2);
          break;
        case 8: // 熔岩史莱姆 (Lava Slime)
          g.disc(12, 15 + f, 6, "#b82818");
          g.disc(12, 14 + f, 4, "#ff6b26");
          g.disc(11, 13 + f, 2, "#ffe45e");
          g.px(9, 14 + f, INK); g.px(14, 14 + f, INK);
          break;
        case 9: // 冻土猛犸 (Frost Mammoth)
          g.disc(13, 11, 6.5, "#6b88a8");
          g.disc(12, 10, 4.5, "#a6c6e6");
          g.rect(5, 9, 5, 6, "#88a8c9");
          g.px(6, 10, "#5ef2ff");
          g.line(5, 13, 1, 16 + f, "#f5f0dc", 2); // tusk
          g.rect(8 + step, 17, 3, 4, "#4b627a");
          g.rect(14 - step, 17, 3, 4, "#4b627a");
          break;
        case 10: // 灰烬射手 / 哥布林
          g.disc(11, 7, 3.2, "#4a8244");
          g.px(9, 7, "#ffe44d"); g.px(12, 7, "#ffe44d");
          g.rect(9, 10, 6, 7, "#8c5428");
          g.disc(16, 11, 3.2, "#e8b638"); // gold sack
          g.line(10, 17, 9 + step, 21, "#3b6936", 2);
          g.line(13, 17, 14 - step, 21, "#3b6936", 2);
          break;
        default: // 精英烬炎处刑骑士 (Elite Executioner Knight)
          g.rect(7, 3, 10, 6, "#2c1d24");
          g.line(6, 3, 3, 0, "#ffd45c", 2);
          g.line(17, 3, 20, 0, "#ffd45c", 2);
          g.rect(9, 6, 5, 1, "#ff8822");
          g.rect(5, 9, 14, 9, "#3d262c");
          g.rect(7, 10, 10, 5, "#d97832");
          g.rect(7 + step, 18, 4, 4, "#24161a");
          g.rect(13 - step, 18, 4, 4, "#24161a");
          g.line(4, 2, 4, 20, "#a87038", 1);
          g.rect(1, 3 + f, 5, 6, "#ff5522");
          break;
      }
      g.outline(INK);
      g.stamp(mctx, f * 72, row * 72, 3);
    }
  }

  // =========================================================================
  // 6. BOSSES PIXEL SHEET (6 Colossal Bosses x 2 Frames, 40x40 -> 120x120)
  // =========================================================================
  const [bc, bctx] = makeCanvas(240, 720);
  const bossThemes = [
    { body: "#7a1c22", hi: "#d9462f", accent: "#ffd45c", eye: "#fff078", wings: "#4a1018" }, // 0 荒原之王
    { body: "#351e59", hi: "#824bc9", accent: "#d89eff", eye: "#63f5ff", wings: "#201138" }, // 1 深渊吞噬者
    { body: "#243b30", hi: "#4e8a62", accent: "#a8ff9e", eye: "#d8ff78", wings: "#16241e" }, // 2 亡者祭司
    { body: "#451914", hi: "#ff551a", accent: "#ffe45e", eye: "#ffffff", wings: "#9e2414" }, // 3 熔火之主
    { body: "#264d73", hi: "#6ec8f5", accent: "#dff8ff", eye: "#ffffff", wings: "#3a78b0" }, // 4 凛冬女皇
    { body: "#3c1c5e", hi: "#b864ff", accent: "#ffe47a", eye: "#7ceeff", wings: "#6e2ea8" }, // 5 奥术守卫
  ];
  for (let row = 0; row < 6; row++) {
    const th = bossThemes[row];
    for (let f = 0; f < 2; f++) {
      const g = makeGrid(40, 40);
      const bob = f ? -1 : 1;
      // Colossal wings / aura mantle
      g.line(12, 16 + bob, 2, 7 - bob * 2, th.wings, 5);
      g.line(28, 16 + bob, 37, 7 - bob * 2, th.wings, 5);
      g.line(11, 15 + bob, 3, 8 - bob * 2, th.hi, 2);
      g.line(29, 15 + bob, 36, 8 - bob * 2, th.hi, 2);
      // Heavy torso
      g.rect(12, 14 + bob, 16, 16, th.body);
      g.rect(14, 16 + bob, 12, 8, th.hi);
      g.rect(13, 25 + bob, 14, 3, th.accent);
      // Head + Crown/Horns
      g.disc(20, 10 + bob, 5.5, th.body);
      g.disc(20, 9 + bob, 3.8, th.hi);
      g.line(14, 8 + bob, 9, 2 + bob, th.accent, 2);
      g.line(26, 8 + bob, 31, 2 + bob, th.accent, 2);
      g.rect(17, 10 + bob, 2, 2, th.eye);
      g.rect(22, 10 + bob, 2, 2, th.eye);
      // Legs / hovering tail
      g.rect(13, 30, 5, 7, th.body);
      g.rect(22, 30, 5, 7, th.body);
      // Floating boss sigil orb
      g.disc(6, 24 - bob, 3, th.accent);
      g.disc(34, 24 + bob, 3, th.accent);
      g.outline(INK);
      g.stamp(bctx, f * 120, row * 120, 3);
    }
  }

  // =========================================================================
  // 7. ITEMS PIXEL SHEET (8x2 = 16 pickups, 16x16 -> 64x64)
  // =========================================================================
  const [ic, ictx] = makeCanvas(512, 128);
  function drawItem(idx) {
    const g = makeGrid(16, 16);
    switch (idx) {
      case 0: // Blue XP Gem
        g.line(8, 2, 4, 7, "#1e88e5", 2); g.line(8, 2, 11, 7, "#1565c0", 2);
        g.line(4, 8, 8, 13, "#1e88e5", 2); g.line(11, 8, 8, 13, "#0d47a1", 2);
        g.rect(6, 5, 4, 6, "#29b6f6"); g.px(7, 5, "#ffffff"); g.px(6, 6, "#b3e5fc");
        break;
      case 1: // Gold XP Gem
        g.line(8, 2, 4, 7, "#ffb300", 2); g.line(8, 2, 11, 7, "#e68900", 2);
        g.line(4, 8, 8, 13, "#ffb300", 2); g.line(11, 8, 8, 13, "#c66900", 2);
        g.rect(6, 5, 4, 6, "#ffd54f"); g.px(7, 5, "#ffffff");
        break;
      case 2: // Red Mega XP Gem
        g.disc(8, 8, 5, "#d81b43");
        g.disc(7, 7, 3, "#ff5277");
        g.px(6, 5, "#ffffff"); g.px(7, 6, "#ffcdd6");
        break;
      case 3: // Bloodstone
        g.disc(8, 9, 4, "#b81428");
        g.line(8, 3, 5, 8, "#d92136", 2); g.line(8, 3, 10, 8, "#8c0e1e", 2);
        g.px(6, 8, "#ff99a8");
        break;
      case 4: // Gold Coin
        g.disc(8, 8, 4.2, "#f0b429");
        g.disc(8, 8, 2.8, "#ffe46b");
        g.rect(7, 6, 2, 4, "#c47d1a");
        break;
      case 5: // Rich Coin Bag
        g.rect(5, 3, 6, 3, "#c47d2a");
        g.disc(8, 10, 4.5, "#8c4a18");
        g.disc(8, 9, 3, "#b86b24");
        g.disc(8, 9, 1.5, "#ffe46b");
        break;
      case 6: // Vacuum Magnet
        g.rect(3, 3, 3, 8, "#2979ff");
        g.rect(10, 3, 3, 8, "#f44336");
        g.rect(3, 9, 10, 4, "#607d8b");
        g.rect(6, 9, 4, 2, INK);
        g.rect(3, 3, 3, 2, "#e3f2fd");
        g.rect(10, 3, 3, 2, "#ffebee");
        break;
      case 7: // Orologion Freeze Clock
        g.disc(8, 8, 4.8, "#5cd6ff");
        g.disc(8, 8, 3.2, "#e0f7ff");
        g.line(8, 8, 8, 5, "#1565c0", 1);
        g.line(8, 8, 10, 8, "#1565c0", 1);
        break;
      case 8: // Holy Water Vial
        g.rect(6, 2, 4, 3, "#d9a24c");
        g.disc(8, 9, 4.2, "#9c6eff");
        g.disc(7, 8, 2, "#e0ccff");
        break;
      case 9: // Revive Cross
        g.rect(6, 2, 4, 12, "#fff8e0");
        g.rect(3, 5, 10, 4, "#fff8e0");
        g.rect(7, 3, 2, 10, "#ffd45c");
        g.rect(4, 6, 8, 2, "#ffd45c");
        break;
      case 10: // Ash Drumstick
        g.disc(6, 9, 3.5, "#b84e22");
        g.disc(5, 8, 1.8, "#f09254");
        g.line(9, 7, 13, 3, "#f2eadc", 2);
        g.px(13, 2, "#ffffff"); g.px(14, 4, "#ffffff");
        break;
      case 11: // Purifying Rosary
        g.ring(8, 7, 3, 4, "#e8f0ff");
        g.rect(7, 9, 2, 5, "#ffe46b");
        g.rect(5, 11, 6, 2, "#ffe46b");
        break;
      case 12: // Little Clover
        g.disc(6, 6, 2, "#43d666"); g.disc(10, 6, 2, "#43d666");
        g.disc(6, 10, 2, "#2ea34a"); g.disc(10, 10, 2, "#2ea34a");
        g.line(8, 10, 8, 14, "#1e7a34", 1);
        break;
      case 13: // Nduja Chili Flame
        g.line(4, 11, 11, 5, "#ff3b1f", 3);
        g.px(12, 3, "#43c452"); g.px(6, 9, "#ffe066");
        break;
      case 14: // Gold Treasure Chest
        g.rect(2, 4, 12, 9, "#8c4218");
        g.rect(2, 4, 12, 3, "#c46824");
        g.rect(2, 4, 12, 2, "#f4c356");
        g.rect(2, 11, 12, 2, "#d89738");
        g.rect(6, 7, 4, 4, "#ffe787");
        break;
      default: // Violet Arcana Chest
        g.rect(2, 4, 12, 9, "#4a1f78");
        g.rect(2, 4, 12, 3, "#7a38bf");
        g.rect(2, 4, 12, 2, "#d99eff");
        g.rect(2, 11, 12, 2, "#a864e8");
        g.rect(6, 7, 4, 4, "#ffe47a");
        break;
    }
    g.outline(INK);
    return g;
  }
  for (let i = 0; i < 16; i++) {
    drawItem(i).stamp(ictx, (i % 8) * 64, Math.floor(i / 8) * 64, 4);
  }

  // =========================================================================
  // 8. WORLD PROPS PIXEL SHEET (4x2 = 8 props, 24x24 -> 72x72)
  // =========================================================================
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
    "weapons-icons.png": wc.toDataURL("image/png"),
    "passives-icons.png": pc.toDataURL("image/png"),
    "monsters-pixel.png": mc.toDataURL("image/png"),
    "items-pixel.png": ic.toDataURL("image/png"),
    "world-pixel.png": wpc.toDataURL("image/png"),
    "tiles-pixel.png": tc.toDataURL("image/png"),
  };
}

const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await b.newPage();
  const dataUrls = await page.evaluate(buildAtlasDataUrls);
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
