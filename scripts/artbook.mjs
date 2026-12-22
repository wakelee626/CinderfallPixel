import fs from "node:fs";
const db = JSON.parse(fs.readFileSync("src/data/balance.json", "utf8"));
const optPng = globalThis.__optimizePngBuffer || ((b) => b);
const pOverrides = globalThis.__portraitOverrides || {};
const images = Object.fromEntries(
  [
    "court-0",
    "court-1",
    "spells",
    "arms",
    "charms",
    "spoils",
    "contact",
    "weapon-fx",
  ].map((n) => [
    n,
    pOverrides[n] ||
      "data:image/png;base64," +
        optPng(fs.readFileSync("src/assets/" + n + ".png")).toString("base64"),
  ]),
);
const sheets = JSON.parse(fs.readFileSync("src/sprites/names.json", "utf8"));
const coords = JSON.parse(fs.readFileSync("src/sprites/index.json", "utf8"));
sheets.forEach((key, i) => {
  images["sprite" + i] =
    "data:image/png;base64," +
    optPng(fs.readFileSync("src/sprites/" + key + ".png")).toString("base64");
});
db.signatures = JSON.parse(fs.readFileSync("src/data/weapon-fx.json", "utf8"));
db.motions = JSON.parse(fs.readFileSync("src/data/motion.json", "utf8"));
async function book(db, urls, coords) {
  let dir = 1;
  const bounds = coords.map((rows) => {
    const left = Math.min(...rows.map((r) => r[4])),
      right = Math.max(...rows.map((r) => r[4] + r[2])),
      top = Math.min(...rows.map((r) => r[5])),
      bottom = Math.max(...rows.map((r) => r[5] + r[3]));
    return {
      span: Math.max(-left * 2, right * 2, bottom - top) + 6,
      cy: (top + bottom) / 2,
    };
  });

  const $ = (id) => document.getElementById(id),
    assets = {};
  await Promise.all(
    Object.entries(urls).map(async ([n, url]) => {
      const img = new Image();
      await new Promise((resolve,reject)=>{
        img.onload=resolve;
        img.onerror=()=>reject(new Error("Missing art: "+n));
        img.src=url;
      });
      assets[n] = img;
    }),
  );
  const labels = (x) => x.map((i) => i.name);
  const groups = [
    ["职业", labels(db.roles), "sprite", 160, 34],
    [
      "首领与怪物",
      [
        ...db.maps.map((m) => m.boss),
        "奥术守卫",
        ...labels(db.mini),
        ...labels(db.names),
        "处刑者",
        "宝箱守卫",
        "古棺守卫",
        "黄印守望者",
        "射手",
        "血翼蝠",
        "腐食秃鹫",
        "猎狼",
        "烬蛾",
        "荆棘蛇",
        "甲虫",
        "树灵",
        "火魔",
        "猛犸",
        "宝藏哥布林",
        "魔像",
        "灰骨侍从",
        "重甲",
        "幽灵",
      ],
      "sprite",
      192,
      16,
    ],
    [
      "武器与技能",
      [
        ...labels(db.weapons),
        ...db.weapons.map((w) => w.evolveInto),
        ...labels(db.unions),
        "圣泉",
        "金币袋",
        "秘宝",
        "奥术",
        "极限突破",
        "逆转",
        "古棺",
        "封印",
        "魅铃",
        "鸡腿",
        "净化",
        "点金",
      ],
      "arms",
      64,
      8,
    ],
    ["被动", [...labels(db.passives), "重随"], "charms", 64, 6],
    [
      "物品与圣物",
      [
        "蓝晶",
        "金晶",
        "猩红巨晶",
        "血石",
        "金币",
        "钱袋",
        "磁铁",
        "时滞之钟",
        "圣水",
        "复活十字",
        "鸡腿",
        "净化圣物",
        "幸运草",
        "烈焰魔椒",
        "秘宝宝箱",
        "奥术宝箱",
        ...db.gear.map((g) => g[0]),
      ],
      "spoils",
      64,
      8,
    ],
    [
      "弹道",
      [
        "羽箭",
        "圣枪",
        "火球",
        "飞斧",
        "冰晶",
        "极昼黄昏",
        "灵魂镰刀",
        "轮回",
        "敌方弹丸",
      ],
      "spells",
      32,
      8,
    ],
    [
      "战斗特效",
      [
        "金属火星",
        "钝击烟尘",
        "暴击星芒",
        "重锤震地",
        "碎冰",
        "暗影爆裂",
        "奥术涌流",
        "日轮",
        "焰环",
        "诅咒印记",
        "剑锋碰撞",
        "天罚落雷",
        "霜冻新星",
        "荆棘破土",
        "治愈圣歌",
        "摄魂",
        "冰刺",
        "熔火天降",
        "奥术阵",
        "根须缠绕",
        "雷电余弧",
        "盾牌格挡",
      ],
      "contact",
      96,
      8,
    ],
  ];
  let g = 0,
    index = 0,
    frame = 0,
    motion = 1,
    play = true;
  function paint(canvas, i, f = 0, head = false) {
    const [, , key, size, cols] = groups[g],
      c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.imageSmoothingEnabled = false;
    if (head) {
      const img = assets[i < 12 ? "court-0" : "court-1"],
        w = img.width / 4,
        h = img.height / 3;
      c.drawImage(
        img,
        (i % 4) * w + 3,
        Math.floor((i % 12) / 4) * h + 4,
        w - 6,
        h - 8,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    } else if (g < 2) {
      const id = g ? 22 + i : i,
        n = g ? 16 : 34,
        frame = dir * n + f;
      const [u, v, w, h, dx, dy] = coords[id][frame],
        { cy, span } = bounds[id];
      const k = canvas.width / span;
      canvas.dataset.view = String(dir);
      canvas.dataset.frame = String(f);
      c.drawImage(
        assets["sprite" + id],
        u,
        v,
        w,
        h,
        Math.round(canvas.width / 2 + dx * k),
        Math.round(canvas.height / 2 + (dy - cy) * k),
        Math.round(w * k),
        Math.round(h * k),
      );
      if (!g && f >= 16 && f < 32) {
        const scale = k / 0.45;
        c.drawImage(
          assets["weapon-fx"],
          ((id % 5) * 16 + f - 16) * 80,
          (Math.floor(id / 5) * 8 + dir) * 80,
          80,
          80,
          Math.round(canvas.width / 2 - 40 * scale),
          Math.round(canvas.height / 2 - cy * k - 58 * scale),
          Math.round(80 * scale),
          Math.round(80 * scale),
        );
      }
    } else {
      const still = g > 1 && g < 5;
      c.drawImage(
        assets[key],
        (still ? i % cols : f) * size,
        (still ? Math.floor(i / cols) : i) * size,
        size,
        size,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    }
  }
  function button(text, click) {
    const b = document.createElement("button");
    b.textContent = text;
    b.onclick = click;
    return b;
  }
  function choose(i) {
    index = i;
    frame = 0;
    $("title").textContent = groups[g][1][i];
    $("info").textContent =
      g === 0
        ? (db.weapons.find((w) => w.id === db.roles[i].startWeapon)?.name ||
            "随机武器") +
          " · " +
          db.motions[i].name +
          " · " +
          db.signatures[i].name +
          " · 前摇 " +
          db.motions[i].wind +
          " ms · 出手及收招 " +
          db.motions[i].recover +
          " ms"
        : g === 1
          ? i < 5
            ? db.maps[i].name
            : i < 10
              ? "特殊遭遇"
              : i < 30
                ? "命名精英"
                : i < 34
                  ? "精英守卫"
                  : "荒野生物"
          : g === 2
            ? i < 16
              ? db.weapons[i].formula
              : i < 32
                ? db.weapons[i - 16].evoEffect
                : i < 36
                  ? db.unions[i - 32].effect
                  : "功能图标"
            : g === 3
              ? db.passives[i]?.perLevel || "重新抽取候选"
              : g === 4 && i >= 16
                ? db.gear[i - 16][1]
                : groups[g][0];
    $("portrait").hidden = g !== 0;
    if (!g) paint($("portrait"), i, 0, true);
    $("choices")
      .querySelectorAll("button")
      .forEach((b, k) => b.classList.toggle("on", k === index));
    $("directions").hidden = g >= 2;
    $("directions").replaceChildren();
    if (g < 2)
      for (const k of [4, 5, 6, 7, 0, 1, 2, 3]) {
        const b = button(
          [
            "→ 东",
            "↘ 东南",
            "↓ 南",
            "↙ 西南",
            "← 西",
            "↖ 西北",
            "↑ 北",
            "↗ 东北",
          ][k],
          () => {
            let old = frame;
            dir = k;
            choose(index);
            frame = old;
            draw();
          },
        );
        b.classList.toggle("on", k === dir);
        b.dataset.dir = String(k);
        $("directions").append(b);
      }
    $("mode").replaceChildren();
    if (g < 2)
      for (const [k, label] of (g
        ? ["移动", "攻击"]
        : ["移动", "攻击", "待机"]
      ).entries()) {
        const b = button(label, () => {
          motion = k;
          choose(i);
        });
        b.classList.toggle("on", k === motion);
        $("mode").append(b);
      }
    const still = g > 1 && g < 5;
    $("controls").hidden = still;
    $("strip").hidden = still;
    $("strip").replaceChildren();
    if (!still)
      for (let j = 0; j < (motion === 2 ? 2 : g === 0 ? 16 : 8); j++) {
        const b = button("", () => {
          play = false;
          frame = j;
          draw();
        });
        b.title = "第 " + (j + 1) + " 帧";
        const c = document.createElement("canvas");
        c.width = c.height = groups[g][3];
        paint(c, i, motion * (g === 0 ? 16 : 8) + j);
        b.append(c);
        $("strip").append(b);
      }
    draw();
  }
  function draw() {
    const n = motion === 2 ? 2 : g === 0 ? 16 : 8;
    frame = (frame + n) % n;
    paint($("pose"), index, motion * (g === 0 ? 16 : 8) + frame);
    $("play").textContent = play ? "暂停" : "播放";
    Array.from($("strip").children).forEach((b, i) =>
      b.classList.toggle("on", i === frame),
    );
  }
  function tab(k) {
    g = k;
    motion = g < 2 ? 1 : 0;
    Array.from($("tabs").children).forEach((b, i) =>
      b.classList.toggle("on", i === g),
    );
    $("choices").replaceChildren();
    $("choices").scrollTop = 0;
    groups[g][1].forEach((name, i) => {
      const b = button(name, () => choose(i)),
        v = document.createElement("canvas");
      v.width = g ? groups[g][3] : 42;
      v.height = g ? v.width : 56;
      paint(v, i, g === 6 ? 2 : 0, !g);
      b.prepend(v);
      $("choices").append(b);
    });
    choose(0);
  }
  groups.forEach(([name], k) => $("tabs").append(button(name, () => tab(k))));
  $("prev").onclick = () => {
    play = false;
    frame--;
    draw();
  };
  $("next").onclick = () => {
    play = false;
    frame++;
    draw();
  };
  $("play").onclick = () => {
    play = !play;
    draw();
  };
  tab(0);
  function tick() {
    if (play && !$("controls").hidden) {
      frame++;
      draw();
    }
    const m = db.motions[index];
    setTimeout(
      tick,
      g === 0 && motion === 1
        ? (frame < 6 ? m.wind / 6 : m.recover / 10) * 3
        : g === 0 && motion === 0 ? 68 : 135,
    );
  }
  setTimeout(tick, 135);
}
fs.writeFileSync(
  "dist/Artbook.html",
  `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>烬夜地牢 · 群像录</title><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
*{box-sizing:border-box}body{margin:0 auto;max-width:1180px;padding:3vh 3vw;background:radial-gradient(ellipse at 35% 10%,#2b2023,#0c0b10 68%);color:#ead8b7;font-family:system-ui}header,nav,#controls,#mode,#strip,#scene{display:flex;align-items:center;justify-content:center;gap:6px}[hidden]{display:none!important}header{justify-content:space-between;border-bottom:1px solid #785834}h1,h2{font-family:SimSun,serif;letter-spacing:.1em;margin:.52em 0}a{color:#e9ba73;text-decoration:none}button{cursor:pointer;background:#19161c;color:#cdbda6;padding:9px 13px;border:1px solid #52423b;font-size:14px}button:hover,.on{background:#432921;border-color:#dda952;color:#ffe7ad}nav{margin:16px auto;flex-wrap:wrap}main{display:grid;grid-template-columns:246px 1fr;gap:22px}#choices{overflow:auto;height:min(74vh,740px);scrollbar-color:#7b5539 #140f14}#choices button{display:flex;align-items:center;gap:12px;width:100%;padding:4px 10px;text-align:left;margin-bottom:4px}#choices canvas{width:39px;height:auto}section{text-align:center;min-width:0}#scene{height:clamp(245px,43vh,420px);border:1px solid #795933;background:radial-gradient(ellipse at 64% 58%,#43383a,#100e15 68%);overflow:hidden}canvas{image-rendering:pixelated}#pose{width:min(52%,40vh);aspect-ratio:1}#portrait{height:100%;max-width:46%;object-fit:contain}#info{margin:0 0 12px;color:#c3a688;font-size:14px}#strip{margin-top:12px;flex-wrap:wrap}#strip button{width:11%;padding:0}#strip canvas{width:100%}#controls{flex-wrap:wrap}
@media(max-width:750px){main{display:flex;flex-direction:column-reverse;gap:14px}h1{font-size:21px}#choices{display:grid;grid-template-columns:1fr 1fr;max-height:40vh;gap:4px}button{font-size:12px;padding:7px}#choices button{padding:4px;gap:5px}#scene{height:235px}#strip{gap:2px}}
#directions{display:flex;justify-content:center;gap:4px;flex-wrap:wrap;margin-bottom:12px}
 #directions button{padding:7px 9px;font-size:13px}
 #scene{background:radial-gradient(ellipse at 70% 45%,#544944 0%,#2a2428 40%,#100d13 92%)}
 @media(max-width:750px){#directions button{width:23%;padding:6px 1px}#scene{height:202px}#title{margin:8px 0}}
 </style><header><h1>烬夜地牢 · 群像录</h1><a href="Cinderfall.html">进入游戏 ↗</a></header><nav id=tabs></nav>
<main><aside id=choices></aside><section><div id=scene><canvas width=300 height=400 id=portrait></canvas><canvas width=480 height=480 id=pose></canvas></div><h2 id=title></h2><p id=info></p><div id=directions></div><div id=controls><div id=mode></div><button id=prev>上一帧</button><button id=play>暂停</button><button id=next>下一帧</button></div><div id=strip></div></section></main>
<script>(${book.toString()})(${JSON.stringify(db)},${JSON.stringify(images)},${JSON.stringify(coords)})</script></html>`,
);
