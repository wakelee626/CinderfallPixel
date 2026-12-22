// Offline PixelFX painting in weapon coordinates. Feet at (40,58), 0.45 px per rig unit.
import fs from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { attackGrips, samplePose } from "./draw-cast.mjs";
const root = process.argv[2] || "D:/project/pixelfx";
const fromRoot = (path) => import(pathToFileURL(resolve(root, path)));
const { createFrame, painterFor, composite, hex } =
  await fromRoot("src/core/index.js");
const { encodePNG } = await fromRoot("tools/lib/png.mjs");
const specs = [
  ["knight", "银钢刃脊", "a9d7ed", "fff4d5", 0],
  ["ranger", "羽弦破风", "97b780", "fff6c7", 1],
  ["mage", "螺旋焰核", "eb5223", "ffde81", 1],
  ["assassin", "双牙交刺", "9683bf", "e9dffc", 0],
  ["paladin", "盾徽辉光", "d3a448", "fff1b0", 1],
  ["crossbow", "弩机迸火", "cf7441", "ffe1a2", 1],
  ["summoner", "幽镰残月", "479986", "adffe4", 0],
  ["monk", "掌风震波", "e09951", "ffe8ac", 0],
  ["smith", "锻斧飞屑", "c85b2c", "ffcf78", 0],
  ["druid", "棘蔓分枝", "769c48", "c6eb8f", 1],
  ["ashPriest", "香炉焰链", "df622b", "ffba54", 0],
  ["frostMage", "六棱冰晶", "65badd", "e6ffff", 1],
  ["goldHunter", "赤金反刃", "ae2531", "ffd275", 0],
  ["martyr", "圣心脉动", "c52d42", "ffe0b8", 1],
  ["cursedChild", "裂瞳咒印", "a663cb", "ffcff7", 1],
  ["sage", "金页敕令", "cca341", "fff0a7", 0],
  ["ironGuard", "裂地锤砧", "889cb5", "ffcc88", 0],
  ["windWalker", "回旋风羽", "75c4bc", "d6ffed", 1],
  ["flameKnight", "焰舌上挑", "ef5312", "ffe486", 0],
  ["nightWalker", "鸦翎错刃", "766bb8", "cdc0ff", 0],
  ["soulCaller", "双螺引魂", "3abac1", "b2ffff", 0],
  ["allKing", "王冠星芒", "daa349", "fff5cc", 0],
];
const roles = JSON.parse(fs.readFileSync("src/data/balance.json")).roles;
assert.deepEqual(
  specs.map((s) => s[0]),
  roles.map((r) => r.id),
);
const N = 80,
  W = N * 80,
  H = N * 40,
  atlas = Buffer.alloc(W * H * 4);
const { cos, sin, PI } = Math,
  TAU = PI * 2;
function draw(i, d, f) {
  const frame = createFrame(N, N),
    P = painterFor(frame);
  const [, , base, hi, side] = specs[i],
    c = hex(base),
    h = hex(hi);
  const grips = attackGrips(i, d, f);
  const pos = grips[side];
  const a = (d * PI) / 4,
    alpha = samplePose([0.35, 0.65, 0.9, 1, 0.88, 0.68, 0.46, 0.22], f);
  const q = samplePose([0.2, 0.42, 0.67, 1, 0.92, 0.75, 0.56, 0.34], f),
    L = 13 * q;
  function at(point) {
    P.place(40 + point[0] * 0.45, 58 + point[1] * 0.45, false, a);
  }
  at(pos);
  const line = (x, y, X, Y, col = c, k = 1) =>
    P.line(x, y, X, Y, col, k * alpha);
  function arc(x, y, r, lo, hi, col = c, sy = 1) {
    for (let n = 0; n < 24; n++) {
      const b = lo + ((hi - lo) * n) / 24,
        e = b + (hi - lo) / 24;
      line(
        x + r * cos(b),
        y + r * sin(b) * sy,
        x + r * cos(e),
        y + r * sin(e) * sy,
        col,
      );
    }
  }
  function ray(x, y, b, r, col = c) {
    line(x, y, x + cos(b) * r, y + sin(b) * r, col);
  }
  function shard(x, y, b, r) {
    ray(x, y, b, r, h);
    line(
      x + cos(b) * r,
      y + sin(b) * r,
      x + cos(b + 0.38) * r * 0.45,
      y + sin(b + 0.38) * r * 0.45,
      c,
    );
  }
  function wave(dx, dy, r, phase, col) {
    for (let k = 0; k < r; k++)
      line(
        dx + k,
        dy + sin(k * 0.52 + phase) * 2,
        dx + k + 1,
        dy + sin((k + 1) * 0.52 + phase) * 2,
        col,
      );
  }
  P.glow(0, 0, 4 + q * 4, c, 0.42 * alpha);
  switch (i) {
    case 0:
      line(0, 0, L + 3, 0, h);
      line(2, 1, L, 2);
      ray(L, 0, -1.1, 4 * q, h);
      break;
    case 1:
      line(0, 0, L, 0, h);
      for (const s of [-1, 1]) line(L, 0, L - 5, s * 2);
      line(0, 0, -5 * q, -2);
      break;
    case 2:
      for (let j = 0; j < 3; j++) {
        const b = (j * TAU) / 3 + f;
        arc(2, 0, L * 0.47, b, b + 1.5, j ? h : c);
        ray(2 + L * 0.47 * cos(b), L * 0.47 * sin(b), b - 1.2, 4 * q);
      }
      break;
    case 3:
      for (const s of [-1, 1]) {
        at(grips[(1 + s) / 2]);
        line(0, -s * 4, L, s * 3, h);
        line(1, -s * 2, L * 0.7, s * 3);
      }
      break;
    case 4:
      arc(0, 0, L * 0.69, -PI, PI);
      line(-5 * q, 0, 6 * q, 0, h);
      line(0, -7 * q, 0, 7 * q, h);
      arc(0, 0, L * 0.87, -1, 1);
      break;
    case 5:
      for (let j = -2; j <= 2; j++)
        ray(3, 0, j * 0.32, L * (j ? 0.6 : 1), j ? c : h);
      line(-4, -3, 0, 0);
      line(-4, 3, 0, 0);
      break;
    case 6:
      arc(0, -2, L, -1.7, 1.05, h);
      arc(2, -1, L * 0.75, -1.9, 0.48);
      break;
    case 7:
      for (let j = 0; j < 3; j++)
        arc(3 * j, 0, L * (0.8 - j * 0.14), -1, 1, j === 1 ? h : c);
      break;
    case 8:
      for (let j = 0; j < 7; j++)
        shard(0, 0, j * 0.47 - 1.6, L * (0.5 + 0.4 * cos(j * 4 + f)));
      arc(0, 0, L * 0.75, -0.9, 0.65);
      break;
    case 9:
      for (const s of [-1, 1]) {
        line(0, 0, L, s * 5);
        for (let n = 1; n < 4; n++)
          shard((L * n) / 4, s * n, s * n * 0.68, L * 0.32);
      }
      break;
    case 10:
      for (let n = 0; n < 5; n++)
        arc(n * L * 0.23, sin(f + n), 1 + n * 0.34, 0, TAU, n % 2 ? c : h);
      break;
    case 11:
      for (let n = 0; n < 6; n++) {
        let b = (n * PI) / 3 + f * 0.1;
        shard(0, 0, b, L * 0.76);
        ray(cos(b) * L * 0.46, sin(b) * L * 0.46, b - 0.75, L * 0.27);
      }
      break;
    case 12:
      arc(1, 0, L, -1, 0.76, h);
      for (let j = 0; j < 3; j++) line(L - 2, j - 2, j * 2 - 2, j * 3 + 2);
      break;
    case 13:
      arc(0, 0, L * 0.68, 0, TAU);
      line(-7, 0, -2, 0, h);
      line(-2, 0, 0, -L * 0.55, h);
      line(0, -L * 0.55, 2, 4, h);
      line(2, 4, 4, 0, h);
      line(4, 0, 8, 0, h);
      break;
    case 14:
      for (let s of [-1, 1])
        arc(0, s * 4, L * 0.8, s > 0 ? -2.68 : 0.46, s > 0 ? -0.46 : 2.68);
      line(0, -L * 0.35, 0, L * 0.35, h);
      break;
    case 15:
      for (let s of [-1, 1]) {
        line(0, 0, L, s * 7, h);
        line(L, s * 7, 0, s * 7);
        for (let j = 0; j < 3; j++) line(1 + j * 2, s * 4, 2 + j * 2, s * 6, h);
      }
      break;
    case 16:
      for (let s of [-1, 1]) {
        line(1, 0, L * 0.6, s * 4, h);
        line(L * 0.6, s * 4, L * 0.52, s * 6);
        line(L * 0.52, s * 6, L, s * 8, h);
      }
      line(0, 0, L, 0);
      break;
    case 17:
      for (let s of [-1, 1]) {
        arc(0, s * 6, L * 0.62, s > 0 ? -2.2 : 0.15, s > 0 ? -0.15 : 2.2, h);
        ray(0, s * 4, -s * 0.32, L);
      }
      break;
    case 18:
      for (let j = -2; j <= 2; j++)
        wave(0, j, L * (1 - Math.abs(j) * 0.2), f + j, j ? c : h);
      break;
    case 19:
      for (let j = -1; j <= 1; j++) {
        at(grips[j === 1 ? 1 : 0]);
        shard(0, j * 3, j * 0.27, L + 2);
        line(2, j * 3, -6, j * 6);
      }
      break;
    case 20:
      wave(-3, 0, L + 3, f, c);
      wave(-3, 0, L + 3, f + PI, h);
      arc(L, 0, 2, 0, TAU, h);
      break;
    case 21:
      for (let j = 0; j < 8; j++)
        shard(0, 0, (j * PI) / 4, L * (j % 2 ? 0.42 : 0.9));
      arc(0, 0, L * 0.55, 0, TAU);
      break;
  }
  at(pos);
  for (let j = 0; j < 6; j++) {
    const b = i * 2.3 + j * 2.4 + f * 0.14,
      r = 3 + ((j * 7 + f * 2) % 12) * q;
    P.dot(r * cos(b), r * sin(b), j % 2 ? c : h, alpha);
  }
  return composite(frame, new Uint8ClampedArray(N * N * 4), null, 0.85);
}
const seen = new Set();
for (let i = 0; i < 22; i++)
  for (let d = 0; d < 8; d++)
    for (let f = 0; f < 16; f++) {
      const data = Buffer.from(draw(i, d, f / 2));
      assert(data.some((v) => v));
      const x = ((i % 5) * 16 + f) * N,
        y = (Math.floor(i / 5) * 8 + d) * N;
      for (let j = 0; j < N; j++)
        data.copy(atlas, ((y + j) * W + x) * 4, j * N * 4, (j + 1) * N * 4);
      seen.add(data.toString("base64"));
    }
assert.equal(seen.size, 2816);
fs.writeFileSync("src/assets/weapon-fx.png", encodePNG(W, H, atlas));
fs.writeFileSync(
  "src/data/weapon-fx.json",
  JSON.stringify(
    specs.map(([id, name, base, hi]) => ({
      id,
      name,
      color: "#" + base,
      light: "#" + hi,
    })),
    null,
    2,
  ),
);
console.log(seen.size, "distinct PixelFX poses");
