import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import fs from "node:fs";

fs.mkdirSync("screenshots", { recursive: true });

const b = await chromium.launch({ channel: "chrome" });
try {
  for (const i of [0, 1]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    await p.addInitScript(() => {
      let t = 0;
      window.requestAnimationFrame = (cb) => {
        window.tick = () => cb((t += 1000 / 60));
        return 1;
      };
    });
    await p.addInitScript(() => {
      let seed = 17;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    });
    await p.goto(pathToFileURL("dist/Cinderfall.html").href);
    await p.waitForSelector("#start", { state: "attached" });
    await p.evaluate((i) => {
      document.querySelector("#heroes").click();
      document.querySelector("#slot" + i).click();
      document.querySelector("#setup").click();
      document.querySelector("#salt").value = "17";
      document.querySelector("#salt").dispatchEvent(new Event("input"));
      document.querySelector("#back").click();
      document.querySelector("#start").click();
      for (let j = 0; j < (i ? 220 : 210); j++) {
        if (j === 20)
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "d" }));
        if (j === 115)
          window.dispatchEvent(new KeyboardEvent("keyup", { key: "d" }));
        if (j === 120)
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
        if (j === 165)
          window.dispatchEvent(new KeyboardEvent("keyup", { key: "a" }));
        if (j === 170)
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "d" }));
        window.tick();
      }
    }, i);
    await p.screenshot({ path: "screenshots/strike" + i + ".png" });
    await p.close();
  }
} finally {
  await b.close();
}
