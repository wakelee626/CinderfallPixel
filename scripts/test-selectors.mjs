import { chromium } from "playwright-core";
import { build } from "esbuild";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const { outputFiles } = await build({
  entryPoints: ["src/data/index.ts"],
  bundle: true,
  write: false,
  format: "esm",
});
const { fresh } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].text).toString("base64")
);
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height, id] of [
    [390, 844, "candybox"],
    [1280, 800, "morning-star"],
    [390, 844, "familiar-forge"],
    [960, 600, "gatti-amari"],
    [960, 600, "king-bible"],
    [960, 600, "santa-water"],
    [390, 844, "arma-dio"],
    [960, 600, "coat-of-arms"],
    [960, 600, "spectral-sword"],
    [960, 600, "ebony-diabologue"],
    [960, 600, "belnades-spellbook"],
    [390, 844, "penshin-fatcha"],
    [960, 600, "intuition"],
  ]) {
    const p = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const save = fresh();
    for (const k in save.stats) save.stats[k] = 999999;
    save.bestLevel = 999;
    save.best.fill(99999);
    save.times.fill(2000);
    save.wins = [0, 1, 2, 3, 4];
    save.sidearm = "archive-" + id;
    await p.addInitScript((s) => {
      localStorage.pixelSave = JSON.stringify(s);
      localStorage.pixelAudio = '{"bgmOn":false}';
    }, save);
    await p.goto(pathToFileURL("dist/Cinderfall.html").href);
    if (id === "candybox") {
      await p.click("#book", { timeout: 6000 });
      await p.click("#arsenal", { timeout: 6000 });
      await p.fill("#arm-query", "折返");
      assert.equal(await p.locator(".arm-row").count(), 1);
      await p.screenshot({ path: "screenshots/arsenal-query.png" });
      await p.reload();
    }
    await p.click("#start", { timeout: 8000 });
    if (!["king-bible", "santa-water", "gatti-amari"].includes(id)) {
      await p.waitForSelector("#pick0", { timeout: 4500 });
      await p.waitForTimeout(350);
      assert.equal(await p.locator("#reroll").isVisible(), false);
      const buttons = p.locator("[id^=pick].vs-card");
      console.log(id, await buttons.count());
      if (id === "penshin-fatcha") assert.equal(await buttons.count(), 1);
      else if (id === "familiar-forge") assert.equal(await buttons.count(), 10);
      else assert((await buttons.count()) > 3);
      assert(
        await buttons.evaluateAll((bs) =>
          bs.every(
            (b) =>
              b.getBoundingClientRect().right <= innerWidth + 1 &&
              b.scrollWidth <= b.clientWidth + 1,
          ),
        ),
      );
      await p.screenshot({ path: "screenshots/" + id + ".png" });
      await buttons.last().click({ timeout: 4000 });
      await p.waitForTimeout(250);
      assert.equal(await p.locator("#pick0").isVisible(), false);
      if (id === "familiar-forge") {
        await p.waitForTimeout(1400);
        await p.screenshot({ path: "screenshots/pet-play.png" });
      }
    } else {
      await p.waitForTimeout(2200);
      await p.screenshot({ path: "screenshots/" + id + ".png" });
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
