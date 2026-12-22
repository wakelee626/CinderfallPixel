import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";

fs.mkdirSync("screenshots", { recursive: true });

const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const [width, height, role] of [
    [1024, 640, 0],
    [390, 844, 1],
  ]) {
    const page = await b.newPage({
        viewport: { width, height },
        hasTouch: true,
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(pathToFileURL("dist/Cinderfall.html").href);
    page.setDefaultTimeout(5000);
    await page.click("#heroes");
    await page.click("#slot" + role);
    await page.click("#setup");
    await page.fill("#salt", "17");
    await page.click("#back");
    await page.screenshot({ path: "screenshots/home" + role + ".png" });

    if (role === 0) {
      await page.locator("#permanent").click();
      await page
        .locator(".catalog")
        .first()
        .waitFor({ state: "visible", timeout: 2000 });
      await page.screenshot({ path: "screenshots/shop.png" });
      await page.locator("#back").click();

      await page.locator("#book").click();
      await page
        .locator(".recipe-grid")
        .first()
        .waitFor({ state: "visible", timeout: 2000 });
      await page.screenshot({ path: "screenshots/codex.png" });
      await page.locator("#back").click();
    }

    await page.locator("#start").click();
    const permanentControls = page.locator("#permanent, #buy0, #buyEgg1, #refund");
    assert.equal(await permanentControls.count(), 0);
    await page.waitForTimeout(450);
    await page.locator("#pause").click();
    assert.equal(await permanentControls.count(), 0);
    if (role === 0) {
      await page.screenshot({ path: "screenshots/pause.png" });
      assert(
        await page
          .locator("#go")
          .evaluate(
            (el) =>
              el.getBoundingClientRect().bottom <=
              el.closest("section").getBoundingClientRect().bottom,
          ),
      );
      await page.locator("details.pause-meta summary").click();
      assert(
        (await page.locator("details.pause-meta").innerText()).includes("/8"),
      );
    }
    await page.click("#go");

    if (role) {
      const touch = await page.context().newCDPSession(page);
      for (const [type, touchPoints] of [
        ["touchStart", [{ x: 90, y: 600 }]],
        ["touchMove", [{ x: 140, y: 600 }]],
      ])
        await touch.send("Input.dispatchTouchEvent", { type, touchPoints });
      await page.locator("#stick").waitFor({ state: "visible", timeout: 1500 });
      await page.waitForTimeout(500);
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await page.locator("#stick").waitFor({ state: "hidden", timeout: 1500 });
    }

    await page.keyboard.down("d");
    await page.waitForTimeout(1400);
    await page.keyboard.up("d");
    await page.screenshot({ path: "screenshots/play" + role + ".png" });
    console.log(width, await page.locator("#status").textContent(), errors);
    assert.deepEqual(errors, []);
    if (await page.locator("#pick0").count()) {
      await page.waitForTimeout(250);
      await page.click("#pick0");
    }
    await page.click("#pause");
    await page.click("#exit");
    assert(
      await page.evaluate(
        () => JSON.parse(localStorage.pixelSave).times[0] > 0 &&
          JSON.parse(localStorage.pixelSave).coins > 0,
      ),
    );
    assert.equal(await permanentControls.count(), 0);
    assert.equal(await page.locator("#upgradeShop").count(), 0);
    await page.screenshot({ path: "screenshots/result" + role + ".png" });
    await page.click("#hall");
    if (role === 1) {
      await page.click("#permanent");
      await page.screenshot({ path: "screenshots/permanent-mobile.png" });
      await page.locator("#buy0").waitFor({ state: "visible" });
      await page.click("#back");
      await page.click("#start");
      await page.locator("#pause").waitFor({ state: "visible" });
      assert.deepEqual(errors, []);
    }
    await page.close();
  }

  // Test PowerUp purchase, map unlock, 22-hero / 22-arcana setup, and Tundra run
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(6000);
  const bugs = [];
  p.on("pageerror", (e) => bugs.push(e.message));
  await p.goto(pathToFileURL("dist/Cinderfall.html").href);
  await p.waitForSelector("#start");
  await p.evaluate(() => {
    localStorage.pixelSave = JSON.stringify({
      version: 6,
      coins: 3500,
      shards: 0,
      stones: 3,
      bought: [0, 0, 0, 0, 0, 0, 0, 0],
      legacy: [0, 0, 0, 0],
      best: [0, 0, 0, 0, 0],
      times: [0, 0, 0, 0, 0],
      opened: [0, 1],
      wins: [0],
      done: ["initial", "kill500", "arc6", "arc1"],
      stats: {
        kill: 1000,
        burn: 0,
        move: 0,
        heal: 0,
        blood: 0,
        gems: 0,
        gold: 3500,
        picked: 0,
        freeze: 0,
        deaths: 0,
        crit: 0,
        orbitKill: 0,
      },
    });
  });
  await p.reload();
  await p.click("#setup");
  await p.click("#modeSiege");
  assert(await p.locator("#modeSiege.selected").count());
  await p.click("#modeInv");
  assert(await p.locator("#modeInv.selected").count());
  assert.equal(await p.locator("#modeSiege.selected").count(), 0);
  await p.click("#back");
  // Buy PowerUp 0 (200g) + Early Unlock Tundra (buy21 = 2000g, since 18 PowerUps are 0..17) -> 1300g left; uncleared stage is locked
  for (const id of [
    "permanent",
    "buy0",
    "back",
    "shop",
    "buy21",
    "back",
    "heroes",
    "slot2",
    "maps",
    "slot4",
    "setup",

    "arc1",
    "d2",
    "back",
    "ach",
    "back",
    "book",
    "back",
    "start",
  ]) {
    if (id === "arc1") assert(await p.locator("#modeInv").isDisabled());
    await p.click("#" + id);
  }
  assert.equal(
    await p.evaluate(() => JSON.parse(localStorage.pixelSave).coins),
    1300,
  );
  await p.waitForTimeout(900);
  await p.screenshot({ path: "screenshots/tundra.png" });
  await p.click("#pause");
  assert((await p.locator("#panel").innerText()).includes("凛冬冰原"));
  assert.deepEqual(bugs, []);
  await p.close();
} finally {
  await b.close();
}
