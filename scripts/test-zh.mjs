import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import fs from "node:fs";

const db = JSON.parse(fs.readFileSync("src/data/balance.json"));
const arms = JSON.parse(fs.readFileSync("src/data/arsenal.json"));
const zh = JSON.parse(fs.readFileSync("src/data/arsenal.zh.json"));
assert.equal(Object.keys(zh).length, 190);
for (const a of arms) {
  assert(zh[a.id]?.name && zh[a.id].description, a.id);
  assert.doesNotMatch(Object.values(zh[a.id]).join(""), /[a-z]/i);
}
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const testing of [true, false]) {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript((test) => {
      localStorage.clear();
      if (test) localStorage.pixelSave = "sentinel";
      localStorage.pixelAudio = '{"bgmOn":false}';
    }, testing);
    await p.goto(
      pathToFileURL(
        testing ? "dist/Cinderfall-Test.html" : "dist/Cinderfall.html",
      ).href,
    );
    const click = (id) => p.click("#" + id);
    const count = async (selector, n) =>
      assert.equal(await p.locator(selector).count(), n, selector);
    const check = async (name) => {
      const t = await p.textContent("#panel");
      const words = [...new Set(t.match(/.{0,5}[a-z]+.{0,5}/gi))];

      if (words.length) errors.push([name, words.slice(0, 15)]);
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    };
    await p.waitForSelector("#start");
    await check("home");
    if (testing) await p.screenshot({ path: "screenshots/zh-home.png" });
    for (const id of ["heroes", "maps", "setup", "ach", "permanent", "book"]) {
      await click(id);
      await check(id);
      if (id === "heroes") await count(".hero-slot:enabled", testing ? 22 : 2);
      if (id === "maps") await count('[id^="slot"]:enabled', testing ? 5 : 1);
      if (id === "setup") await count(".arc-card:enabled", testing ? 22 : 1);
      if (id === "book") {
        await click("arsenal");
        await check("arsenal");
        await count("[data-arm]:enabled", testing ? 190 : 7);
        await p.fill("#arm-query", "Whip");
        await count('[data-arm="0"]', 1);
        await click("back");
      }
      await click("back");
    }
    if (testing) {
      await click("heroes");
      await click("slot20");
      await click("shop");
      await check("kit");
      await count('button[id^="kit-"]:enabled', 47);
      for (const id of [
        "gear2",
        "gear0",
        "gear1",
        "gear3",
        "fireball",
        "might",
      ])
        await click("kit-" + id);
      await count('[id^="kit-gear"]:disabled', 4);
      await click("maxKit");
      await click("armKit");
      await p.click('[data-arm="0"]');
      await click("back");
      await p.screenshot({ path: "screenshots/zh-kit.png" });
      await click("launchKit");
      await p.locator("#status").filter({ hasText: "分钟" }).waitFor();
      assert.doesNotMatch(await p.innerText("#status"), /[a-z]/i);
      await click("pause");
      await check("pause");
      const t = await p.textContent("#panel");
      for (const key of [db.gear[2][0], db.weapons[2].name + " 8", "长鞭 8"])
        assert(t.includes(key), key);
      assert.equal(await p.evaluate(() => localStorage.pixelSave), "sentinel");
      await p.reload();
      await click("shop");
      await count('[id^="kit-"].selected', 0);
    }
    console.log({ testing, errors: JSON.stringify(errors) });
    assert.deepEqual(errors, []);
    await p.close();
  }
  const book = await browser.newPage();
  await book.goto(pathToFileURL("dist/Artbook.html").href);
  const remaining = await book.evaluate(() => {
    const left = new Set();
    for (const tab of document.querySelectorAll("#tabs button")) {
      tab.click();
      for (const entry of document.querySelectorAll("#choices button")) {
        entry.click();
        for (const el of [tab, entry, document.querySelector("#info")])
          if (/[a-z]/i.test(el.textContent)) left.add(el.textContent);
      }
    }
    return [...left];
  });
  assert.deepEqual(remaining, []);
  console.log("群像录逐项检查通过");
} finally {
  await browser.close();
}
