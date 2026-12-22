import { chromium } from "playwright-core";
import { build } from "esbuild";
import assert from "node:assert/strict";
const js = (
  await build({
    stdin: {
      contents: `
import {Run} from './src/game'
import {render,readyAssets,octant} from './src/art'
import coords from './src/sprites/index.json'
window.test=async()=>{
 await readyAssets
 const frames=new Set(),result=[],fx=new Set();let sample=null
 const draw=CanvasRenderingContext2D.prototype.drawImage
 CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
  if(img.dataset?.weaponFx&&sample){
 window.fxSheet=img; const [x,y]=args
 const {role,d,r}=sample
 const j=x/80-role%5*16; sample.poses.add(j)
 if(y/80!==Math.floor(role/5)*8+d||j<0||j>15)throw Error('FX direction '+[role,d,x,y])
 if(r.events.fire&&j!==6)throw Error('FX release '+[role,d,j])
 if(r.wind>0&&j>5)throw Error('FX during windup')
 fx.add(role*128+d*16+j)
 sample.drawn=true
 }
 if(+img.dataset?.actor===observed)seen.add(coords[observed].findIndex(([x,y])=>x===args[0]&&y===args[1]))
 if(+img.dataset?.actor<22){
   if(+img.dataset.actor!==role)throw Error('wrong actor')
   frames.add(coords[role].findIndex(([x,y])=>x===args[0]&&y===args[1]))
  }
  return draw.call(this,img,...args)
 }
 let role=0
 let observed
 const seen=new Set()
 for(let row=0;row<34;row++){
 const q=new Run({role,map:row<5?row:0,arc:-1,diff:0,salt:'19'})
 q.en=[]
 const tag=row<5?'boss':row===5?'arcanaBoss':row<10?'mini':row<30?'named':['elite','guard','coffinGuard','sentinel'][row-30]
 const skill=row<5?row:row===5?0:row<10?row-6:row<30?row-10:-1
 const e=q.spawn('armor',0,0,tag,skill,{x:0,z:0})
 observed=row+22;seen.clear()
 for(let d=0;d<8;d++)for(let f=0;f<16;f++){
 const a=d*Math.PI/4, dist=f<8?5:1
 e.x=q.x-dist*Math.cos(a);e.z=q.z-dist*Math.sin(a)
 e.heading=e.releaseAngle=a
 e.age=f<8?(f+.5)/8:(f-8+.5)/12
 e.cast=f<8?2:f<12?(11.5-f)*.09:0.8
 e.recovery=f>=12?(15.5-f)*.09:0
 render(1,q,role,false)
 }
 if(seen.size!==128)throw Error(tag+' '+row+' '+seen.size+' '+[...seen].slice(0,20))
 }
 observed=-1

 for(const hz of [60,120])for(role=0;role<22;role++){
 const r=new Run({role,map:0,arc:-1,salt:'19',diff:0})
 frames.clear()
 for(let d=0;d<8;d++){
 const poses=new Set(); r.en=[]; r.wind=r.impact=r.cd[r.mainWeapon]=0
 for(let j=0;j<64*hz/60;j++){
 if(j>=15*hz/60 && !r.wind) r.cd[r.mainWeapon]=10
 if(r.state==='upgrade')r.choose(r.choices[0])
 r.step(1/hz,Math.cos(d*Math.PI/4),Math.sin(d*Math.PI/4))
 sample={r,role,d:octant(r.wind>0?r.primaryFacing:r.a),poses};render(r.time,r,role,true);if(sample.drawn!==true&&(r.wind>0||r.impact>0)) throw Error("missing FX");sample=null
 }
 const n=[...frames].filter(f=>Math.floor(f/34)===d)
 const hits=[...poses]
 if(![0,5,6,15].every(f=>poses.has(f)))throw Error('missing key pose '+[hz,role,d,hits])
 const expected=hz===120?16:Math.min(6,Math.ceil(r.windDuration*hz-1e-8)-1)+Math.min(10,Math.ceil(r.impactDuration*hz-1e-8))
 result.push([role,n.filter(f=>f%34<16).length,hits.length,d,hz,expected])
 }
 }
 // Validate every atlas cell independently of which directions a weapon permits.
 for(role=0;role<22;role++){
 for(let d=0;d<8;d++)for(let j=0;j<16;j++){
 const id=role*128+d*16+j
 if(fx.has(id))continue
 const img=document.createElement("canvas"); img.width=80;img.height=80
 const sheet=window.fxSheet
 img.getContext("2d").drawImage(sheet,(role%5*16+j)*80,(Math.floor(role/5)*8+d)*80,80,80,0,0,80,80)
 if(!img.getContext("2d").getImageData(0,0,80,80).data.some(v=>v))throw Error("blank FX "+id)
 fx.add(id)
 }
 }
 if(fx.size!==2816)throw Error("missing poses "+fx.size)
 role=0
 const q=new Run({role,map:0,arc:-1,diff:0,salt:'19'})
 q.en=[]
 for(const [i,tag] of ['boss','named','mini','arcanaBoss','sentinel'].entries()){
  const e=q.spawn('armor',0,0,tag,[0,4,0,1,-1][i],{x:(i-2)*7,z:i%2?5:-4})
  e.cast=.19
 }
 render(1,q,role,false)
 return result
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
  const rows = await p.evaluate(() => window.test());
  console.log(
    rows.length,
    rows
      .filter(([, w, a, , , expected]) => w < 16 || a !== expected)
      .slice(0, 18),
  );
  await p.screenshot({ path: "screenshots/encounters.png" });
  assert(
    rows.every(
      ([, walk, attack, , , expected]) => walk === 16 && attack === expected,
    ),
  );
} finally {
  await b.close();
}
