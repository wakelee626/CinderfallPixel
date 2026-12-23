import { build } from "esbuild";
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
// Bundle a test-only accessor alongside the real UI. Only grant levels and drops.
const source = readFileSync("src/main.ts", "utf8");
const html = readFileSync("index.html", "utf8").replace(
  '<script type="module" src="/src/main.ts"></script>',
  "",
);
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd() + "/src",
    loader: "ts",
    contents:
      source +
      `
window.grantChest=()=>{
 const w=r.tuna.current;
 while(r.n(w.id)<6){const old=r.n(w.id);r.raise(w.id);if(old===r.n(w.id))throw Error("upgrade failed")}
 r.drop(r,-11,0,"silver");
};
window.chain=()=>({final:r.tuna.final,forms:r.tuna.forms.length,state:r.state,count:r.activeArms.length});
`,
  },
  bundle: true,
  write: false,
  loader: { ".png": "dataurl" },
});
const data = await build({
  entryPoints: ["src/data/index.ts"],
  bundle: true,
  write: false,
  format: "esm",
});
const { fresh } = await import(
  "data:text/javascript;base64," +
    Buffer.from(data.outputFiles[0].contents).toString("base64")
);
const s = fresh();
s.stats.time = 100000;
s.times.fill(2000);
s.sidearm = "archive-penshin-fatcha";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(5500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("http://fixture.local/**", (route) =>
    route.fulfill({ contentType: "text/html", body: html }),
  );
  await p.goto("http://fixture.local/");
  await p.evaluate((s) => {
    localStorage.pixelSave = JSON.stringify(s);
    localStorage.pixelAudio = '{"bgmOn":false}';
  }, s);
  await p.addScriptTag({ content: outputFiles[0].text });
  await p.click("#start");
  const pick = async (i) => {
    await p.waitForSelector("#pick" + i);
    await p.waitForTimeout(300);
    await p.click("#pick" + i);
    await p.waitForSelector("#pick0", { state: "detached" });
  };
  await pick(0);
  for (let j = 1; j <= 6; j++) {
    await p.evaluate(() => window.grantChest());
    await p.waitForSelector("#accept");
    await p.waitForTimeout(320);
    assert.match(await p.innerText("#citem0"), new RegExp("第" + j + "次"));
    await p.click("#accept");
    await p.waitForSelector("#pick" + j);
    const name = await p.innerText("#pick" + j);
    assert(!name.includes("等级 7"));
    console.log(j, name.split("\n")[1]);
    if (j === 6) {
      assert(name.includes("增殖奇迹"));
      await p.locator("#pick6").scrollIntoViewIfNeeded();
      await p.waitForTimeout(350);
      await p.screenshot({ path: "screenshots/miracle-choice.png" });
    }
    await pick(j);
  }
  assert.deepEqual(await p.evaluate(() => window.chain()), {
    final: true,
    forms: 6,
    state: "play",
    count: 1,
  });
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
