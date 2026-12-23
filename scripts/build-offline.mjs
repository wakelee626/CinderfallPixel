import { build } from "esbuild";
import fs from "node:fs";
import zlib from "node:zlib";

// Losslessly re-pack PNG IDAT with zlib level 9 in memory (never mutates src/sprites/*.png on disk!)
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function makeChunk(type, data) {
  const out = Buffer.allocUnsafe(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
export function optimizePngBuffer(buf) {
  if (buf.length < 33 || buf.readUInt32BE(0) !== 0x89504e47) return buf;
  const chunks = [];
  const idatParts = [];
  let pos = 8;
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    const rawChunk = buf.subarray(pos, pos + 12 + len);
    pos += 12 + len;
    if (type === "IDAT") idatParts.push(data);
    else if (type === "IEND") {
      try {
        const raw = zlib.inflateSync(Buffer.concat(idatParts));
        const best = zlib.deflateSync(raw, { level: 9 });
        const rle = zlib.deflateSync(raw, {
          level: 9,
          strategy: zlib.constants.Z_RLE,
        });
        const chosen = rle.length < best.length ? rle : best;
        chunks.push(makeChunk("IDAT", chosen));
      } catch {
        return buf;
      }
      chunks.push(rawChunk);
      break;
    } else {
      chunks.push(rawChunk);
    }
  }
  const out = Buffer.concat([buf.subarray(0, 8), ...chunks]);
  return out.length < buf.length ? out : buf;
}

// Optional headless Chrome WebP compression for the two 3.2MB painted portrait sheets (saves ~8MB per HTML!)
export async function compressPortraitSheets() {
  const map = {};
  try {
    const { chromium } = await import("playwright-core");
    const browser = await chromium.launch({ channel: "chrome", headless: true });
    try {
      const page = await browser.newPage();
      for (const name of ["court-0", "court-1"]) {
        const b64 = fs
          .readFileSync(`src/assets/${name}.png`)
          .toString("base64");
        const webpUrl = await page.evaluate(async (src) => {
          const img = new Image();
          img.src = "data:image/png;base64," + src;
          await img.decode();
          // Scale to 1080x1080 (4x3 grid -> 270x360 per cell, exceeding 240x320 runtime face target!)
          const scale = Math.min(1, 1080 / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          const g = c.getContext("2d");
          g.drawImage(img, 0, 0, c.width, c.height);
          return c.toDataURL("image/webp", 0.86);
        }, b64);
        if (webpUrl.startsWith("data:image/webp")) map[name] = webpUrl;
      }
    } finally {
      await browser.close();
    }
  } catch {}
  return map;
}

const portraitOverrides = await compressPortraitSheets();

const inlineOptimizedAssets = {
  name: "inline-optimized-assets",
  setup(b) {
    b.onLoad({ filter: /\.png$/ }, (args) => {
      const base = args.path.replace(/\\/g, "/");
      if (base.endsWith("/court-0.png") && portraitOverrides["court-0"]) {
        return { contents: portraitOverrides["court-0"], loader: "text" };
      }
      if (base.endsWith("/court-1.png") && portraitOverrides["court-1"]) {
        return { contents: portraitOverrides["court-1"], loader: "text" };
      }
      const raw = fs.readFileSync(args.path);
      const opt = optimizePngBuffer(raw);
      return {
        contents: "data:image/png;base64," + opt.toString("base64"),
        loader: "text",
      };
    });
  },
};

globalThis.__portraitOverrides = portraitOverrides;
globalThis.__optimizePngBuffer = optimizePngBuffer;
await import("./artbook.mjs");

const js = (
  await build({
    entryPoints: ["src/main.ts"],
    bundle: true,
    plugins: [inlineOptimizedAssets],
    minify: true,
    write: false,
  })
).outputFiles[0].text;

const html = fs.readFileSync("index.html", "utf8");
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync(
  "dist/Cinderfall.html",
  html.replace(
    /<script type="module"[^>]*><\/script>/,
    () => "<script>" + js + "</script>",
  ),
);

fs.writeFileSync(
  "dist/Cinderfall-Test.html",
  fs.readFileSync("dist/Cinderfall.html", "utf8")
    .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-testing>')
    .replace("<title>", "<title>全解锁测试 · "),
);
