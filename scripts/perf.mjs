import { build } from "esbuild";
import { chromium } from "playwright-core";
const script = (
  await build({
    stdin: {
      contents: `
import {Run} from './src/game'
import {render,readyAssets} from './src/art'
window.go=async()=>{
 await readyAssets
 let r=new Run({map:4,role:0,diff:5,arc:1,salt:'frame'})
 r.time=451;r.nextWave=450;r.nextNamed=450;r.timeline()
 while(r.en.length<760)r.spawn(r.en.length%3?'bloodwing':'servant',r.rng()*6.28,4+r.rng()*19)
 r.level={sword:5,bolt:5,bow:5,magnet:2,armor:3}
 let durations=[],elapsed=[],last=0,peak=r.en.length
 for(let i=0;i<200;i++){
 let now=await new Promise(requestAnimationFrame)
 if(i>20)elapsed.push(now-last)
 last=now
 let start=performance.now()
 if(r.state==='upgrade')r.choose(r.choices[0])
 if(r.state==='gear')r.equip(-1)
 if(r.state==='chest')r.state='play'
 r.step(1/60,1,0);render(r.time,r,r.role,true)
 if(i>20)durations.push(performance.now()-start)
 }
 const p95=a=>a.sort((a,b)=>a-b)[Math.floor(a.length*.95)]
 return {peak,end:r.en.length,state:r.state,cpuP95:p95(durations),frameP95:p95(elapsed),fps:elapsed.length*1000/elapsed.reduce((a,b)=>a+b)}
}`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    loader: { ".png": "dataurl" },
  })
).outputFiles[0].text;
const b = await chromium.launch({ channel: "chrome" });
try {
  for (let [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    let p = await b.newPage({ viewport: { width, height } });
    await p.setContent(
      "<style>body{margin:0}canvas{width:100vw;height:100vh;image-rendering:pixelated}</style><canvas></canvas>",
    );
    await p.addScriptTag({ content: script });
    console.log(width, await p.evaluate(() => window.go()));
    if(width===1280)await p.screenshot({path:"screenshots/stress.png"});
    await p.close();
  }
} finally {
  await b.close();
}
