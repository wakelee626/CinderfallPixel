import { chromium } from "playwright-core";
import { build } from "esbuild";
import assert from "node:assert/strict";
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {Run} from './src/game';
import {render,readyAssets} from './src/art';
import {arsenal,fresh} from './src/data';
import {rod,fish,miracle} from './src/tuna';
window.scene=async key=>{
 await readyAssets;
 const s=fresh();s.wins=[0,1,2,3,4];s.times.fill(3600);s.best.fill(1e6);s.bestLevel=999;
 for(const k in s.stats)s.stats[k]=1e6;
 s.sidearm=key;
 const g=new Run({role:0,map:0,arc:-1,diff:0,salt:"visual"},s),c=g.arsenalCombat;
 g.en=[];g.time=2;g.hp=1;g.facingAngle=0;g.aimRoll=()=>0;
 for(let j=0;j<10;j++)g.spawn("armor",0,0,"",-1,{x:5*Math.cos(j*.628),z:5*Math.sin(j*.628)}).hp=1e6;
 g.index();
 if(key===rod){
 g.step(1/60,0,0);
 for(const w of fish){
 g.choose(w.id);for(let j=1;j<6;j++)g.raise(w.id);
 g.openChest("silver");g.state="play";g.step(1/60,0,0);
 }
 g.choose(miracle);g.useArm(g.tuna.current);
 }else{
 if(key==="archive-gatti-amari")for(let j=0;j<7;j++)g.raise(key);
 g.useArm(g.sidearm)
 }
 for(let i=0;i<16;i++){g.time+=1/60;c.update(1/60);g.bullets(1/60)}
 render(g.time,g,0,false);
 return c.glimmer?.name||(g.tuna.final?"final":c.fields.find(q=>q.kind==="scuffle")?.kind)
}
window.keys=[...arsenal.filter(w=>w.spec.tech).map(w=>w.id),rod,"archive-gatti-amari"];
`,
  },
  bundle: true,
  write: false,
  loader: { ".png": "dataurl" },
});
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 960, height: 600 } });
  await p.setContent(
    "<style>body{margin:0}canvas{width:100vw;height:100vh;image-rendering:pixelated}</style><canvas></canvas>",
  );
  await p.addScriptTag({ content: outputFiles[0].text });
  const names = [];
  for (const id of await p.evaluate(() => window.keys)) {
    names.push(await p.evaluate((key) => window.scene(key), id));
    await p.screenshot({
      path: "screenshots/special-" + id.slice(8) + ".png",
      clip: { x: 280, y: 150, width: 400, height: 300 },
    });
  }
  assert(names.every(Boolean));
  assert.equal(new Set(names).size, 16);
  console.log(names);
} finally {
  await b.close();
}
