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

const r=new Run({role:0,map:mode,arc:-1,salt:"19",diff:0})
r.en=[];r.drops=[]
const [x,z]=[[9,7],[20,4],[12,10],[5,18],[17,12]][mode]
r.x=x;r.z=z
for(let j=0;j<16;j++){
 const a=j*2.4,d=5+j%5*2
 const pos={x:x+d*Math.cos(a),z:z+d*Math.sin(a)}
 r.bound(pos)
 r.spawn(r.map.enemies[j%4],a,0,"",-1,pos)
}
for(let i=0;i<6;i++)r.drop({x:x+5*Math.sin(i*5),z:z+6*Math.cos(i*3)},1)
render(20,r,0,false)
const c=document.querySelector("canvas")
return c.toDataURL()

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

  const data = [];
  for (let i = 0; i < 5; i++)
    data.push(await p.evaluate((i) => window.scene(i), i));
  await p.setViewportSize({ width: 1100, height: 700 });
  await p.setContent(
    "<style>body{margin:0;background:#0e0e11;color:#d4ba87;font:18px Microsoft YaHei;display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:10px}section{position:relative}img{width:100%;height:220px;object-fit:cover;image-rendering:pixelated}b{position:absolute;left:0;top:0;background:#08080adf;padding:5px 12px}article{padding:26px;line-height:1.9}small{color:#b3aaa0}</style>" +
      data
        .map(
          (d, i) =>
            '<section><img src="' +
            d +
            '"><b>' +
            ["暮色荒原", "深渊矿坑", "亡者之森", "熔火王座", "凛冬冰原"][i] +
            "</b></section>",
        )
        .join("") +
      "<article>烬夜地牢　/　地图试览<br><small>荒原自由探索，矿坑横向折返，森林绕行。<br>熔桥沿纵轴突围，冰湖沿弧线转向。<br>场景取自游戏渲染器，角色与敌群为定点摆放。</small></article>",
  );
  await p.screenshot({ path: "screenshots/maps.png" });
} finally {
  await b.close();
}
