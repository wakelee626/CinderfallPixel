import { chromium } from "playwright-core";
import { build } from "esbuild";
import assert from "node:assert/strict";

const js = (
  await build({
    stdin: {
      contents: `
import {Run} from './src/game'
import {render,readyAssets,damageColor} from './src/art'
window.sample=async (map)=>{
 await readyAssets;
 const colors=[0,49,50,99,100,101].map(damageColor);
 if(colors.join()!=="#b6bac1,#b6bac1,#ff4141,#ff4141,#ffe134,#ffe134")throw Error("Damage colour thresholds");
 const role=[0,4,2,16,1][map];
 const r=new Run({role,map,arc:-1,diff:0,salt:'17'});
 r.en=[];
 const c=document.querySelector("canvas");
 const boss=r.spawn("armor",0,0,"boss",map,{x:5,z:2});
 const elite=r.spawn("armor",0,0,"elite",-1,{x:-5,z:-2});
 render(1,r,role,false);
 const context=c.getContext('2d');
 context.clearRect(0,0,c.width,c.height);render(1,r,role,false);
 const before=c.toDataURL();
 boss.hp=elite.hp=1;context.clearRect(0,0,c.width,c.height);
 render(1,r,role,false);
 if(c.toDataURL()!==before)throw Error("Monster health changed rendered pixels");
 r.en=[];
 render(1,r,role,false);
 return [c.width,c.height];
}`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    loader: { ".png": "dataurl" },
  })
).outputFiles[0].text;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 2,
  });
  await p.setContent(
    "<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>",
  );
  await p.addScriptTag({ content: js });
  const previews = [];
  for (let i = 0; i < 5; i++) {
    assert.deepEqual(
      await p.evaluate((i) => window.sample(i), i),
      [3840, 2160],
    );
    previews.push(
      await p.screenshot({ clip: { x: 806, y: 444, width: 308, height: 192 } }),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  assert.deepEqual(await p.evaluate(() => window.sample(0)), [780, 1688]);
  if (process.argv[2]) {
    const q = await browser.newPage({
      viewport: { width: 1232, height: 1152 },
    });
    await q.setContent(
      "<style>body{margin:0;background:#15121b;display:flex;flex-wrap:wrap;justify-content:center}</style>" +
        previews
          .map(
            (buf) =>
              '<img src="data:image/png;base64,' +
              buf.toString("base64") +
              '">',
          )
          .join(""),
    );
    await q.screenshot({ path: process.argv[2] });
  }
  console.log("Five 4K biomes, hidden monster HP and portrait resize passed");
} finally {
  await browser.close();
}
