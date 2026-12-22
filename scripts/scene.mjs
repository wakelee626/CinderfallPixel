import { chromium } from "playwright-core";
import { build } from "esbuild";
import assert from "node:assert/strict";
const js = (
  await build({
    stdin: {
      contents: `
import {Run} from './src/game'
import {render,readyAssets} from './src/art'

window.scene=async(mode)=>{
await readyAssets
const r=new Run({role:0,map:0,arc:-1,salt:'19',diff:0})
r.time=136;r.lv=4;r.xp=r.need*.22;r.en=[];r.drops=[]
for(let i=0;i<85;i++){
 const a=i*2.4,d=4+(i*17%29)*.45
 const e=r.spawn(i%8?'wastelandbat':'servant',0,0,'',-1,{x:r.x+d*Math.cos(a),z:r.z+1.55*d*Math.sin(a)})
 e.phase=i
}
for(let i=0;i<27;i++)r.drop({x:r.x+9*Math.sin(i*5),z:r.z+14*Math.cos(i*3)},1)
r.facingAngle=0
if(mode===1){r.hurtFlash=.28;r.effect(r,'wound',1);r.impact=r.impactDuration=.22;r.a=0;r.effect(r,'swordTrail',5,0,1);for(let i=0;i<4;i++)r.effect({x:r.x+2+i*.8,z:r.z+i%2*2},'kill',1);for(const f of r.fx)f.life=.17}
if(mode===2){r.en=[];for(let i=0;i<5;i++){const e=r.spawn('armor',0,0,i===0?'boss':'named',[0,4,13,17,8][i],{x:r.x+(i-2)*7,z:r.z+(i%2?6:-5)});e.cast=i%2?.6:.06;e.recovery=i%2?.28:0}}
if(mode===3||mode===4){
 r.time=9;r.lv=1;r.en=[];r.drops=[];r.facingAngle=mode===3?Math.PI:0
 for(const [x,z] of [[-5,0],[-7,-1],[-3,-5],[3,0],[7,8],[-6,12],[2,14],[-8,-12],[7,-15],[9,-4]]){
 r.spawn("servant",0,0,"",-1,{x:r.x+(mode===3?x:-x),z:r.z+z})
 }
 r.index()
 for(let i=0;i<11;i++)r.weapons(1/60)
 const cut=r.fx.find(f=>f.type==="swordTrail")
 if(!cut||Math.abs(cut.r-5.44)>.001)throw Error("sword range")
 for(const f of r.fx)f.life=.18
 for(const n of r.numbers)n.life=.39
 r.impact-=.07
}
if(mode===5){
 r.en=[];r.drops=[]
 const samples=["bolt","iceFall","fireFall","curseMark","block","slam","fireWave","frost","thorns","holyWave","soulWave","healWave"]
 samples.forEach((type,i)=>{
 const x=r.x+((i%4)-1.5)*11,z=r.z+(Math.floor(i/4)-1)*10
 r.effect({x,z},type,i<6?2.35:4,0)
 r.fx.at(-1).life=.25*(1-[.2,.4,.32,.62,.32,.22,.23,.32,.45,.2,.4,.3][i])
 })
}
render(r.time,r,0,false)
return [document.querySelector('canvas').width,document.querySelector('canvas').height]
}
`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    loader: { ".png": "dataurl" },
  })
).outputFiles[0].text;
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1152, height: 720 } });
  await p.setContent(
    "<style>body{margin:0}canvas{width:100vw;height:100vh;image-rendering:pixelated}</style><canvas></canvas>",
  );
  await p.addScriptTag({ content: js });

  for (const [mode, width, height] of [
    [0, 390, 844],
    [1, 390, 844],
    [2, 1152, 720],
    [3, 390, 844],
    [4, 390, 844],[5,1152,720],
  ]) {
    await p.setViewportSize({ width, height });
    console.log(await p.evaluate((n) => window.scene(n), mode));
    await p.screenshot({
      path: "screenshots/" + (process.argv[2] || "scene") + mode + ".png",
    });
  }
} finally {
  await b.close();
}
