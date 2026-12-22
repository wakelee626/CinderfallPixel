import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const root = resolve(process.argv[2] || "D:/project/pixelfx");
const lib = (name) =>
  import(pathToFileURL(resolve(root, "tools/lib/" + name + ".mjs")));
const { renderFrames, loadEffect } = await lib("fxlib"),
  { encodePNG } = await lib("png");
const { composite } = await import(
  pathToFileURL(resolve(root, "src/core/index.js"))
);
const ids = [
  "impacts/hit-spark",
  "impacts/blunt-hit",
  "impacts/crit-hit",
  "impacts/ground-slam",
  "ice/ice-shatter",
  "shadow/dark-explosion",
  "arcane/mana-burst",
  "holy/sunburst",
  "fire/fire-ring",
  "shadow/hex-sigil",
  "impacts/parry",
  "lightning/lightning-strike",
  "ice/frost-nova",
  "nature/thorns",
  "holy/heal-aoe",
  "shadow/soul-drain",
  "ice/ice-spikes",
  "fire/flame-pillar",
  "arcane/rune-circle",
  "nature/root-snare",
  "lightning/zap-hit",
  "impacts/shield-block",
];
const N = 96,
  W = N * 8,
  H = N * ids.length,
  atlas = Buffer.alloc(W * H * 4);
for (const [row, id] of ids.entries()) {
  const fx = await loadEffect(id);
  const { frames, w, h } = renderFrames(fx, {
    actor: false,
    bg: "none",
    fps: 24,
    seed: 972,
  });
  // Keep the sparks and silhouettes readable over grass, even on bright maps.
  for (const frame of frames)
    composite(
      { w, h, color: frame.raw, light: frame.light },
      frame.clear,
      null,
      0.38,
    );
  const energy = frames.map(({ clear: a }) => {
    let n = 0;
    for (let i = 3; i < a.length; i += 4) n += a[i];
    return n;
  });
  const peak = Math.max(...energy),
    first = row === 11 ? 18 : energy.findIndex((v) => v > peak * 0.16),
    last = row === 11 ? 37 : energy.findLastIndex((v) => v > peak * 0.1);
  if (!peak) throw Error(id);
  const k = N / Math.max(w, h);
  console.log(row, id, first, last, energy.indexOf(peak), fx.meta.origin, w, h);
  const seen = new Set();
  for (let f = 0; f < 8; f++) {
    const src = frames[Math.round(first + ((last - first) * f) / 7)].clear;
    const cell = Buffer.alloc(N * N * 4);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const u = Math.floor((x + 0.5 - N / 2) / k + w / 2),
          v = Math.floor((y + 0.5 - N / 2) / k + h / 2);
        if (u < 0 || v < 0 || u >= w || v >= h) continue;
        const ix = (v * w + u) * 4;
        if (src[ix + 3] < 14) continue;
        cell.set(src.subarray(ix, ix + 4), (y * N + x) * 4);
        atlas.set(
          src.subarray(ix, ix + 4),
          ((row * N + y) * W + f * N + x) * 4,
        );
      }
    if (!cell.some((v) => v)) throw Error(id + " empty frame " + f);
    seen.add(cell.toString("base64"));
  }
  if (seen.size < 8) throw Error(id + " duplicate frames");
}
fs.writeFileSync("src/assets/contact.png", encodePNG(W, H, atlas));
for (const name of ["LICENSE", "NOTICE.md"])
  fs.copyFileSync(resolve(root, name), "docs/PIXELFX-" + name);
