import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { build } from "esbuild";
import assert from "node:assert/strict";
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {Run} from './src/game';
import {render,readyAssets} from './src/art';
import {fresh} from './src/data';window.recordImpact=async()=>{
 await readyAssets;
 const g=new Run({role:0,map:0,arc:-1,diff:0,salt:"preview"},fresh());
 g.en=[];g.drops=[];g.time=2;g.inv=0;g.cd.sword=99;g.step(1/60,-1,0);
 const mob=g.spawn("bloodwing",0,0,"",-1,{x:-3,z:0});mob.speed=0;mob.hp=mob.maxHp=180;
 const source=document.querySelector("canvas"),out=document.createElement("canvas"),ctx=out.getContext("2d");
 out.width=380;out.height=232;ctx.imageSmoothingEnabled=false;
 const frames=[];
 for(let j=0;j<144;j++){
 if(j===1||j===37){g.cd.sword=0;if(j===37){const other=g.spawn("bloodwing",0,0,"",-1,{x:3,z:0});other.speed=0;other.hp=1}}
 if(j===12&&!(mob.hit>0))throw Error("Missing first impact "+JSON.stringify([g.a,g.wind,g.time,g.state,mob.hp]));if(j===48&&!g.fragments.length)throw Error("Missing shatter "+JSON.stringify([g.a,g.wind,g.time,g.state,g.en.map(e=>e.hp)]));
 if(j===96)g.hurt(15,{...mob,x:-1,z:.25});
 render(g.time,g,0,false);
 ctx.drawImage(source,source.width/2-190,source.height/2-116,380,232,0,0,380,232);
 frames.push(out.toDataURL());g.step(1/60,0,0)
 }
 return frames;
};

window.scene=async kind=>{
 await readyAssets;
 const g=new Run({role:0,map:0,arc:-1,diff:0,salt:"impact"},fresh());
 g.en=[];g.drops=[];g.time=2;g.inv=0;
 const e=g.spawn("bloodwing",0,0,"",-1,{x:-3.5,z:0});
 e.hp=e.maxHp=1000;g.index();
 if(kind==="hurt")g.hurt(14,e);
 else if(kind!=="idle")g.hit(e,kind==="hit"?4:4000,"sword");
 g.en=g.en.filter(q=>q.hp>0);
 const elapsed=kind==="break"?.22:kind==="hurt"?.135:kind==="fade"?.5:.016;
 if(kind==="fade"){for(let j=0;j<30;j++)g.step(1/60,0,0);g.en=[]}else g.time+=elapsed;
 g.shake=0;g.fx=[];g.numbers=[];
 const proto=CanvasRenderingContext2D.prototype,raw=proto.drawImage;
 let parts=0;
 proto.drawImage=function(image,...args){if(Number(image.dataset?.actor)>=22&&this.canvas===document.querySelector("canvas"))parts++;return raw.call(this,image,...args)};
 render(g.time,g,0,false);proto.drawImage=raw;
 const canvas=document.querySelector("canvas"),{width:w,height:h}=canvas;
 const px=canvas.getContext("2d").getImageData(Math.floor(w*.25),Math.floor(h*.35),Math.floor(w*.5),Math.floor(h*.3)).data;
 let white=0,red=0;
 for(let j=0;j<px.length;j+=4){if(Math.min(px[j],px[j+1],px[j+2])>245)white++;if(px[j]>160&&px[j+1]<55&&px[j+2]<55)red++}
 return {white,red,parts}
};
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

  const samples = {};
  for (const kind of ["idle", "hit", "kill", "break", "fade", "hurt"]) {
    samples[kind] = await p.evaluate((key) => window.scene(key), kind);
    await p.screenshot({
      path: "screenshots/impact-" + kind + ".png",
      clip: { x: 300, y: 195, width: 360, height: 230 },
    });
  }
  console.log(samples);
  assert(samples.hit.white > samples.idle.white + 25);
  assert(samples.kill.white > samples.idle.white + 25);
  assert(samples.break.parts >= 16 && samples.fade.parts === 0);
  assert(samples.hurt.red > samples.idle.red + 40);
  const replay = await p.evaluate(() => window.recordImpact());
  assert.equal(replay.length, 144);
  writeFileSync(
    "screenshots/impact-preview.html",
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>烬夜地牢 · 打击反馈</title><style>body{background:#110f17;color:#fff1d6;font:16px system-ui;margin:5vh auto;max-width:850px;padding:16px}h1{font-size:24px}img{image-rendering:pixelated;width:100%;outline:1px solid #836642}button{background:#2b2132;color:inherit;border:1px solid #836642;padding:9px 14px;border-radius:4px;cursor:pointer}button:hover{background:#553745}input{width:100%;accent-color:#ffc472;margin:20px 0}output{display:block;color:#ffd580;margin:14px 0}footer{font-size:13px;color:#bda99e}</style><h1>烬夜地牢 · 打击反馈</h1><img id="view" alt="战斗演示"><input id="pos" type="range" min="0" max="143" value="0" aria-label="选择帧"><button id="play">暂停</button> <button id="speed">切换到原速</button> <button id="prev">上一帧</button> <button id="next">下一帧</button><output id="info"></output><footer>60 Hz 游戏模拟 · 受击、致命一击、角色扣血由测试脚本触发</footer><script>const frames=FRAMES;let i=0,slow=true,running=true,last=performance.now(),frac=0;function draw(){view.src=frames[i];pos.value=i;info.value=(i<12?"准备":i<48?"怪物受击":i<53?"致命白闪":i<96?"碎裂与消散":"人物受伤")+" · "+(i+1)+" / 144 帧 · "+(slow?"0.25×":"1×")}function pause(v){running=!v;play.textContent=v?"播放":"暂停"}play.onclick=()=>pause(running);speed.onclick=()=>{slow=!slow;speed.textContent=slow?"切换到原速":"切换到慢放";draw()};pos.oninput=()=>{pause(true);i=+pos.value;draw()};prev.onclick=()=>{pause(true);i=(i+143)%144;draw()};next.onclick=()=>{pause(true);i=(i+1)%144;draw()};function loop(t){if(running){frac+=(t-last)*(slow?.015:.06);if(frac>=1){i=(i+Math.floor(frac))%144;frac%=1;draw()}}last=t;requestAnimationFrame(loop)}draw();requestAnimationFrame(loop)</script></html>'.replace(
      "FRAMES",
      JSON.stringify(replay),
    ),
  );
  const preview = await b.newPage();
  await preview.goto(
    new URL("../screenshots/impact-preview.html", import.meta.url).href,
  );
  await preview.click("#play");
  await preview.click("#next");
  assert((await preview.innerText("#info")).includes("144"));
  await preview.click("#speed");
  assert((await preview.innerText("#info")).includes("1×"));
} finally {
  await b.close();
}
