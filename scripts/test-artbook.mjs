import fs from "node:fs";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 870 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(pathToFileURL("dist/Artbook.html").href);
  await p.waitForSelector("#choices button", { timeout: 4500 });
  await p.click("#play");
  await p.click("#next");
  for (let dir = 0; dir < 8; dir++) {
    await p.click('[data-dir="' + dir + '"]');
    assert.equal(
      await p.locator("#pose").getAttribute("data-view"),
      String(dir),
    );
  }
  await p.click('[data-dir="1"]');
  await p.locator("#strip button").nth(6).click();
  await p.screenshot({ path: "screenshots/artbook.png" });
  const preview = await p.evaluate(() => {
    const sheet = document.createElement("canvas");
    sheet.width = 1200;
    sheet.height = 1212;
    const c = sheet.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.fillStyle = "#100f15";
    c.fillRect(0, 0, 1200, 1212);
    function label(str, x, y, n, color) {
      c.fillStyle = color;
      c.font = "bold " + n + "px Microsoft YaHei";
      c.fillText(str, x, y);
    }
    label("烬夜地牢    /    武器特效", 20, 38, 24, "#ead0a0");
    label("蓄力    ·    出手    ·    收招", 965, 38, 17, "#b6a48a");
    const buttons = document.querySelectorAll("#choices button");
    buttons.forEach((btn, i) => {
      const x = (i % 3) * 400,
        y = 60 + Math.floor(i / 3) * 144;
      c.fillStyle = i % 2 ? "#26242b" : "#201e25";
      c.fillRect(x + 1, y + 1, 398, 142);
      btn.click();
      label(btn.textContent, x + 12, y + 24, 15, "#ebcf9b");
      label(
        document.getElementById("info").textContent.split(" · ").at(-3) || "",
        x + 222,
        y + 24,
        13,
        "#ab9c91",
      );
      for (const [j, f] of [4, 6, 10].entries()) {
        document.querySelector('[data-dir="' + [1, 0, 7][j] + '"]').click();
        document.querySelectorAll("#strip button")[f].click();
        c.drawImage(
          document.getElementById("pose"),
          x + 2 + 131 * j,
          y + 18,
          128,
          128,
        );
      }
    });
    return sheet.toDataURL().split(",")[1];
  });
  fs.writeFileSync("screenshots/weapon-fx.png", Buffer.from(preview, "base64"));
  await p.click('[data-dir="1"]');

  for (const [idx, count] of [22, 49, 48, 24, 24, 9, 22].entries()) {
    await p.locator("#tabs button").nth(idx).click();
    assert.equal(await p.locator("#choices button").count(), count);
    const checked = await p.evaluate(() => {
      const set = new Set();
      for (const btn of document.querySelectorAll("#choices button")) {
        btn.click();
        const c = document.querySelector("#pose");
        const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        if (!d.some((n, j) => j % 4 === 3 && n > 0))
          throw Error(btn.textContent);
        set.add(c.toDataURL());
      }
      return set.size;
    });
    console.log(idx, checked);
    assert.equal(checked, count);
  }
  await p.locator("#choices button").nth(11).click();
  await p.locator("#strip button").nth(2).click();
  await p.screenshot({ path: "screenshots/pixelfx.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator("#tabs button").first().click();
  await p.locator("#choices button").nth(11).click();
  await p.locator("#mode button").last().click();
  assert.equal(await p.locator("#strip button").count(), 2);
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await p.screenshot({ path: "screenshots/artbook-mobile.png" });
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
