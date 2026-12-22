import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const db = JSON.parse(fs.readFileSync("src/data/balance.json", "utf8"));
import { inflateSync } from "node:zlib";
const ids = JSON.parse(fs.readFileSync("src/sprites/names.json")),
  coords = JSON.parse(fs.readFileSync("src/sprites/index.json"));
assert.equal(new Set(ids).size, 71);
assert.deepEqual(
  ids.slice(0, 22),
  db.roles.map((r) => r.id),
);
const duplicates = [];
for (const [i, id] of ids.entries()) {
  const file = fs.readFileSync("src/sprites/" + id + ".png"),
    stride = file.readUInt32BE(16) + 1,
    H = file.readUInt32BE(20),
    p = file.indexOf("IDAT") + 4;
  const data = inflateSync(file.subarray(p, p + file.readUInt32BE(p - 8)));
  assert.equal(data.length, stride * H);
  const n = i < 22 ? 34 : 16;
  assert.equal(coords[i].length, 8 * n);
  const views = new Set();
  for (let d = 0; d < 8; d++) {
    const frames = coords[i]
      .slice(n * d, n * (d + 1))
      .map(([x, y, w, h, dx, dy]) => {
        assert(x >= 0 && x + w < stride && y >= 0 && y + h <= H);
        const bytes = Buffer.concat(
          Array.from({ length: h }, (_, j) =>
            data.subarray(
              (y + j) * stride + x + 1,
              (y + j) * stride + x + 1 + w,
            ),
          ),
        );
        assert(bytes.some((v) => v));
        return [w, h, dx, dy, bytes.toString("base64")].join(",");
      });
    views.add(frames.join("|"));
    for (const f of (i < 22 ? [0, 16, 32] : [0, 8])) {
      const part = frames.slice(f, f + (i < 22 ? 16 : 8));
      if (new Set(part).size !== part.length)
        duplicates.push([id, d, f, new Set(part).size]);
    }
  }
  assert.equal(views.size, 8, id);
}
console.log(
  "Frames",
  coords.flat().length,
  "repeated poses",
  duplicates.length,
  duplicates.slice(0, 8),
);
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 780 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(pathToFileURL("dist/Cinderfall.html").href);
  await p.click("#heroes");
  await p.screenshot({ path: "screenshots/selection.png" });
  const urls = await p
    .locator(".role-face")
    .evaluateAll((list) => list.map((i) => i.src));
  assert.equal(new Set(urls).size, 22);
  assert.deepEqual(errors, []);
  await p.goto("about:blank");

  assert.equal(duplicates.length, 0);
  await p.goto(pathToFileURL("dist/Artbook.html").href);
  await p.waitForSelector("#choices button");
  const labels = await p.evaluate(() => {
    const names = () =>
      Array.from(
        document.querySelectorAll("#choices button"),
        (b) => b.textContent,
      );
    const result = names();
    document.querySelectorAll("#tabs button")[1].click();
    return result.concat(names());
  });
  for (const [file, start, n, cols] of [
    ["directions", 0, 5, 1],
    ["vigil", 0, 22, 3],
    ["tyrants", 22, 34, 4],
    ["creatures", 56, 15, 3],
  ]) {
    const data = await p.evaluate(
      async ({ file, start, n, cols, urls, labels, ids, coords }) => {
        const dir = file === "directions",
          hero = file === "vigil";
        const cv = document.createElement("canvas"),
          c = cv.getContext("2d"),
          W = dir ? 1344 : hero ? 456 : 365,
          H = dir ? 148 : 150,
          top = dir ? 90 : 0;
        cv.width = W * cols;
        cv.height = top + Math.ceil(n / cols) * H;
        c.imageSmoothingEnabled = false;
        c.fillStyle = "#0e0e13";
        c.fillRect(0, 0, cv.width, cv.height);
        function label(str, x, y, size = 16, color = "#dcc59a") {
          c.font = "bold " + size + "px Microsoft YaHei, sans-serif";
          c.fillStyle = color;
          c.fillText(str, x, y);
        }
        if (dir) {
          label("烬夜地牢    /    八方夜行", 25, 39, 24);
          label("战斗精灵      ·      方向与动作对照", 1015, 38, 16, "#aca39a");
          ["东", "东南", "南", "西南", "西", "西北", "北", "东北"].forEach(
            (s, i) => label(s, 225 + 148 * i - s.length * 8, 76),
          );
        }
        for (let j = 0; j < n; j++) {
          const id = dir ? [0, 1, 11, 22, 25][j] : start + j,
            x = (j % cols) * W,
            y = top + Math.floor(j / cols) * H;
          const img = new Image();
          img.src = ids[id];
          await img.decode();
          c.fillStyle = j % 2 ? "#27252b" : "#201f26";
          c.fillRect(x + 1, y + 1, W - 2, H - 2);
          if (hero) {
            let im = new Image();
            im.src = urls[id];
            await im.decode();
            c.drawImage(im, x + 6, y + 6, 100, 136);
          }
          label(
            labels[id],
            x + (hero ? 116 : 16),
            y + (dir ? 65 : 24),
            dir ? 17 : 15,
          );
          if (dir)
            label(
              ["突刺", "开弓", "行进", "攻击", "行进"][j],
              x + 16,
              y + 92,
              14,
              "#a79da0",
            );
          const frames = dir
            ? Array.from({ length: 8 }, (_, d) => [d, [12, 10, 1, 12, 2][j]])
            : [
                [1, 1],
                [5, 3],
                [0, 11],
              ];
          const scale = Math.min(
            dir ? 1.36 : 1.12,
            ...frames.map(([d, f]) => {
              const [, , w, h, dx, dy] =
                coords[id][d * (id < 22 ? 34 : 16) + (id < 22 ? f * 2 : f)];
              return Math.min(
                (dir ? 72 : 57) / Math.max(-dx, w + dx),
                (dir ? 110 : 94) / -dy,
                21 / Math.max(1, dy + h),
              );
            }),
          );
          frames.forEach(([d, f], idx) => {
            const [u, v, w, h, dx, dy] =
              coords[id][d * (id < 22 ? 34 : 16) + (id < 22 ? f * 2 : f)];

            const X =
                x + (dir ? 225 + 148 * idx : (hero ? 164 : 58) + 115 * idx),
              Y = y + 122;
            c.fillStyle = "#121116";
            c.beginPath();
            c.ellipse(X, Y, 30, 5, 0, 0, 7);
            c.fill();
            c.drawImage(
              img,
              u,
              v,
              w,
              h,
              Math.round(X + dx * scale),
              Math.round(Y + dy * scale),
              Math.round(w * scale),
              Math.round(h * scale),
            );
          });
        }
        return cv.toDataURL().split(",")[1];
      },
      {
        file,
        start,
        n,
        cols,
        urls,
        labels,
        coords,
        ids: ids.map(
          (id) =>
            "data:image/png;base64," +
            fs.readFileSync("src/sprites/" + id + ".png").toString("base64"),
        ),
      },
    );
    fs.writeFileSync(
      "screenshots/" + file + ".png",
      Buffer.from(data, "base64"),
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
