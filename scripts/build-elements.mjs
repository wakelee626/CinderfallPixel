// node scripts/build-elements.mjs [path to PixelFX checkout]
// Uses PixelFX under MIT (docs/PixelFX-LICENSE.txt). No runtime dependency.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { writeFileSync } from "node:fs";
const tools = pathToFileURL(
  resolve(process.argv[2] || "../pixelfx", "tools/lib") + "/",
);
const { loadEffect, renderFrames } = await import(new URL("fxlib.mjs", tools));
const { encodePNG } = await import(new URL("png.mjs", tools));
async function source(id, options) {
  const fx = await loadEffect(id);
  return {
    ...renderFrames(fx, { options, actor: false }),
    pivot: fx.meta.origin,
  };
}
const hot = [
  "#47112b",
  "#91152b",
  "#d62818",
  "#ff4814",
  "#ff7920",
  "#ffb637",
  "#ffe471",
  "#fff4bb",
  "#ffffff",
];
const fire = await source("fire/fireball", { palette: hot, radius: 7 });
const ice = await source("ice/ice-lance", {
  length: 38,
  palette: [
    "#10184b",
    "#15389f",
    "#2361ed",
    "#228aff",
    "#36d5ff",
    "#82faff",
    "#d9ffff",
    "#ffffff",
  ],
});
const flame = await source("fire/spirit-flame", { palette: hot });
const width = 64 * 16,
  height = 32 * 4;
const pixels = new Uint8ClampedArray(width * height * 4);
// Sample on the game's pixel grid and composite with straight alpha.
function stamp(src, i, row, px, py, sx, sy, offset = 0, wave = 0) {
  const rgba = src.frames[Math.floor((((i + offset) % 16) * src.n) / 16)].clear;
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 64; x++) {
      const u = Math.floor(src.pivot[0] + (x - px) / sx);
      const bend = wave * Math.sin((i * Math.PI) / 4 + (px - x) * 0.19);
      const v = Math.floor(src.pivot[1] + (y - py - bend) / sy);
      if (u < 0 || v < 0 || u >= src.w || v >= src.h) continue;
      const a = (v * src.w + u) * 4,
        b = ((row * 32 + y) * width + i * 64 + x) * 4;
      const top = rgba[a + 3] / 255,
        back = ((1 - top) * pixels[b + 3]) / 255;
      if (top === 0) continue;
      for (let k = 0; k < 3; k++)
        pixels[b + k] =
          (rgba[a + k] * top + pixels[b + k] * back) / (top + back);
      pixels[b + 3] = 255 * (top + back);
    }
}
for (let i = 0; i < 16; i++) {
  stamp(fire, i, 0, 48, 16, 0.47, 0.74);
  stamp(ice, i, 1, 55, 16, 0.4, 0.84);
  const flare = () => stamp(fire, i, 2, 47, 16, 0.43, 0.56, 0, 3.6);
  const shard = () => stamp(ice, i, 2, 55, 16, 0.39, 0.68, 0, -3.6);
  if (i % 8 < 4) {
    flare();
    shard();
  } else {
    shard();
    flare();
  }
  stamp(flame, i, 3, 24, 29, 0.34, 0.32, 4);
  stamp(flame, i, 3, 39, 29, 0.35, 0.38, 9);
  stamp(flame, i, 3, 31, 30, 0.48, 0.52);
}
writeFileSync("src/assets/elements.png", encodePNG(width, height, pixels));
