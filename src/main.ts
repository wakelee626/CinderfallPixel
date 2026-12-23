import { familiars } from "./arsenalCombat";
import { miracle, rod } from "./tuna";
import {
  armModes as modes,
  armPeriod,
  arsenal,
  armIndex,
  progress,
  equipped,
  type Arm,
} from "./data";
import arsenalUrl from "./assets/arsenal.png";
import { stages } from "./stages";
import { Run } from "./game";
import db, {
  maps,
  roles,
  weapons,
  unions,
  passives,
  powerups,
  POWERUP_COUNT,
  MAX_SEALS,
  EGG_PRICE,
  gear,
  arcs,
  ach,
  skillName,
  skillIconIndex,
  P,
  W,
  U,
  readSave,
  testSave,
  persist,
  powerupPrice,
  buy,
  buyEgg,
  eggBonus,
  getCollectionProgress,
  refundPowerups,
  toggleSeal,
} from "./data";
import {
  render,
  readyAssets,
  skillIconUrl,
  portraitUrl,
  itemIconUrl,
  getChestImageUrl,
  worldPropUrl,
  vfxPrefs,
  saveVfxPrefs,
} from "./art";

const el = (id: string) => document.getElementById(id)!;

const testing = document.documentElement.hasAttribute("data-testing") || new URLSearchParams(location.search).get("test") === "1";
let save = testing ? testSave() : readSave(),
  role = 0,
  map = 0,
  arc = -1,
  diff = 0,
  limitBreak = true,
  inverse = false,
  siege = false,
  salt = new URLSearchParams(location.search).get("seed") || "",
  r: Run | null = null,
  paused = false,
  banishMode = false,
  last = 0,
  acc = 0,
  keys = new Set<string>(),
  joy: number[] | null = null,
  ready = 0,
  pickupCombo = 0,
  lastPickupAt = 0,
  storageOK = true;

const panel = el("panel"),
  hud = el("hud"),
  banner = el("banner"),
  c = el("field");

const ELEM_LABEL: Record<string, string> = {
  fire: "🔥 烈焰",
  ice: "❄️ 寒冰",
  holy: "✦ 神圣",
  dark: "☾ 暗影",
  phys: "⚔ 物理",
};

let ac: AudioContext | undefined,
  sound = true,
  bgmOn = true,
  bgmStep = 0,
  chestTimers: number[] = [];

try {
  const rawAudio = localStorage.getItem("pixelAudio");
  if (rawAudio) {
    const parsed = JSON.parse(rawAudio);
    if (typeof parsed?.bgmOn === "boolean") bgmOn = parsed.bgmOn;
  }
} catch {}

function saveAudioPrefs() {
  if (testing) return;
  try {
    localStorage.setItem("pixelAudio", JSON.stringify({ bgmOn }));
  } catch {}
}

function clearChestTimers() {
  while (chestTimers.length) clearTimeout(chestTimers.pop()!);
}

function tone(
  freq: number,
  dur = 0.1,
  type: OscillatorType = "triangle",
  gainPeak = 0.045,
  endScale = 0.35,
  delay = 0,
) {
  if (!sound) return;
  try {
    ac ??= new AudioContext();
    if (ac.state === "suspended") ac.resume();
    const o = ac.createOscillator(),
      v = ac.createGain(),
      t = ac.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(
      Math.max(36, freq * endScale),
      t + dur,
    );
    v.gain.setValueAtTime(gainPeak, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(v).connect(ac.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {}
}

// Weapon-family distinct combat SFX
function sfxWeapon(wid: string, isRanger: boolean, isCrit: boolean) {
  if (isCrit) {
    tone(isRanger ? 820 : 560, 0.075, "square", 0.032, 1.38);
  }
  switch (wid) {
    case "hammer":
      tone(130, 0.13, "triangle", 0.05, 0.36);
      break;
    case "sword":
    case "bloodBlade":
    case "unionForge":
      tone(235, 0.095, "sawtooth", 0.034, 0.38);
      break;
    case "dagger":
      tone(660, 0.045, "square", 0.022, 1.25);
      tone(840, 0.045, "square", 0.018, 1.15, 0.035);
      break;
    case "fireball":
      tone(295, 0.12, "sawtooth", 0.032, 0.42);
      break;
    case "frostStaff":
    case "unionEquinox":
      tone(880, 0.08, "sine", 0.028, 1.28);
      break;
    case "bolt":
    case "curseBrand":
      tone(920, 0.1, "sawtooth", 0.026, 0.24);
      break;
    case "aura":
    case "thornRing":
    case "martyrHeart":
    case "unionCrown":
      tone(310, 0.11, "sine", 0.026, 1.22);
      break;
    default:
      tone(isRanger ? 420 : 195, 0.08, "triangle", 0.036, 0.42);
  }
}

function sfxPickup() {
  const now = performance.now();
  pickupCombo = now - lastPickupAt < 380 ? Math.min(12, pickupCombo + 1) : 0;
  lastPickupAt = now;
  const base = 520 * Math.pow(1.058, pickupCombo);
  tone(base, 0.058, "sine", 0.028, 1.18);
}

function sfxChord(
  notes: number[],
  dur = 0.22,
  type: OscillatorType = "triangle",
) {
  notes.forEach((n, idx) => tone(n, dur, type, 0.036, 0.92, idx * 0.065));
}

// Procedural 16-bit Dark Gothic Chiptune BGM Sequencer (5 Biomes + Boss Variant, 0 external files!)
const BIOME_SCALES = [
  [146.8, 164.8, 174.6, 220.0, 233.1, 277.2, 293.7, 349.2], // Wasteland: D harmonic minor
  [130.8, 138.6, 164.8, 196.0, 207.7, 246.9, 261.6, 311.1], // Abyss: C Phrygian dominant
  [164.8, 185.0, 196.0, 246.9, 261.6, 311.1, 329.6, 392.0], // Deadwood: E gothic minor
  [110.0, 123.5, 130.8, 164.8, 174.6, 207.7, 220.0, 261.6], // Molten: A driving dark minor
  [185.0, 207.7, 220.0, 277.2, 293.7, 329.6, 370.0, 440.0], // Tundra: F# Dorian crystalline
];
const MELODY_PAT = [0, 3, 2, 4, 5, 4, 3, 1, 0, 2, 4, 7, 6, 5, 3, 2];
const BOSS_PAT = [0, 4, 6, 7, 5, 6, 4, 3, 0, 5, 6, 7, 4, 6, 3, 1];

setInterval(() => {
  if (!sound || !bgmOn || !r || paused || r.state !== "play") return;
  const hasThreat =
    (r.boss && r.boss.hp > 0) ||
    r.en.some((e) => e.tag === "reaper" && e.hp > 0);
  const scale = BIOME_SCALES[r.cfg.map] || BIOME_SCALES[0];
  const step = bgmStep++ % 16;
  const deg = (hasThreat ? BOSS_PAT : MELODY_PAT)[step];
  const leadFreq = scale[deg] * (hasThreat ? 1.5 : 1);
  // Subtle gothic organ / chip arpeggio lead
  if (step % 2 === 0 || hasThreat) {
    tone(
      leadFreq,
      hasThreat ? 0.13 : 0.17,
      r.cfg.map === 4 ? "sine" : "triangle",
      hasThreat ? 0.017 : 0.013,
      0.98,
    );
  }
  // Steady dark bass pulse on quarter beats
  if (step % 4 === 0) {
    const bassDeg = step === 8 ? 3 : step === 12 ? 4 : 0;
    tone(scale[bassDeg] * 0.5, 0.24, "triangle", 0.018, 0.94);
  }
}, 185);

el("sound").onclick = () => {
  sound = !sound;
  el("sound").textContent = sound ? "音效 开" : "音效 关";
  tone(560, 0.09);
};

function reset() {
  keys.clear();
  joy = null;
  el("stick").hidden = true;
  el("knob").style.transform = "none";
  acc = 0;
}

const known = (k: string) => save.done.includes(k);

function button(id: string, label: string, disabled = false, cl = "") {
  return (
    '<button id="' +
    id +
    '" class="' +
    cl +
    '" ' +
    (disabled ? "disabled" : "") +
    ">" +
    label +
    "</button>"
  );
}

function bind(id: string, fn: () => void) {
  const e = document.getElementById(id);
  if (e) e.onclick = fn;
}

function iconImg(idx: number, cls = "sk-ico", alt = "") {
  return `<img class="${cls}" src="${skillIconUrl(idx)}" alt="${alt}" />`;
}

function pips(cur: number, max: number) {
  let out = '<span class="pips">';
  for (let i = 0; i < max; i++) out += `<i class="${i < cur ? "on" : ""}"></i>`;
  return out + "</span>";
}

const pxItem = (slot: number) =>
  `<img class="px-ico" src="${itemIconUrl(slot)}" alt="" />`;
const pxSkill = (idx: number) =>
  `<img class="px-ico" src="${skillIconUrl(idx)}" alt="" />`;
const pxProp = (slot: number) =>
  `<img class="px-ico" src="${worldPropUrl(slot)}" alt="" />`;

function home() {
  reset();
  paused = false;
  banishMode = false;
  r = null;
  hud.hidden = true;
  banner.hidden = true;
  document.body.classList.remove("field");
  panel.className = "home";

  const h = roles[role],
    m = maps[map];
  const unlockedHeroCount = roles.filter((x) => known(x.unlock)).length;
  const startWName =
    h.startWeapon === "random" ? "随机武器" : skillName(h.startWeapon);
  const startPName =
    h.startPassive === "random" ? "随机被动" : skillName(h.startPassive);
  const startWIco =
    h.startWeapon === "random" ? 32 : skillIconIndex(h.startWeapon);
  const startPIco =
    h.startPassive === "random" ? 110 : skillIconIndex(h.startPassive);
  const startWDef = W[h.startWeapon];
  const eb = eggBonus(save, role);
  const heroEggs = save.eggs?.[role] || 0;
  const colProg = getCollectionProgress(save);
  const hpTotal =
    h.hp + eb.hp + (save.bought[0] || 0) * 10 + (save.legacy[0] || 0) * 15;
  const speedTotal = Number((h.speed + eb.speed).toFixed(1));
  const arcLabel =
    arc >= 0 && arcs[arc] ? `${arcs[arc][0]} · ${arcs[arc][1]}` : "未选奥术";

  panel.innerHTML = `<section class="lobby">
    <div class="top-meta">
      <span class="badge-ver">◆ ${testing ? "全解锁测试版" : "像素版 · 2.7"}</span>
      <span class="wallet-pill">${pxItem(4)} ${save.coins} 金 · ${pxItem(14)} ${save.wins.length}/5 征服 · ${pxSkill(12)} ${colProg.pct}% 图鉴</span>
    </div>
    <div class="px-sub">暗黑像素 · 随机地牢生存</div>
    <h1>烬夜<span>地牢</span></h1>
    <div class="pair">
      ${button("heroes", `${iconImg(startWIco, "btn-ico")} <span>${h.name}</span> <em class="caret">▼</em>`, false, "pick-pill")}
      ${button("maps", `${pxProp(2)} <span>${m.name}</span> <em class="caret">▼</em>`, false, "pick-pill")}
    </div>
    <div class="hero-brief">
      <div class="brief-top">
        <img class="home-face" src="${portraitUrl(role)}" alt="${h.name}" />
        <div class="brief-row">
          <div class="brief-skill">${iconImg(startWIco, "brief-ico")}<div><b>${startWName}</b><small>${startWDef ? `进化 → ${startWDef.evolveInto}` : "隐藏全随机武器"}</small></div></div>
          <div class="brief-skill">${iconImg(startPIco, "brief-ico")}<div><b>${startPName}</b><small>起始被动</small></div></div>
        </div>
      </div>
      <p class="brief-trait">◆ 专属特性：${h.passive}</p>
      <div class="stat-chips">
        <span>${pxItem(3)} 生命 ${hpTotal}</span>
        <span>${pxSkill(113)} 移速 ${speedTotal}</span>
        <span>${pxSkill(116)} 最佳 ${save.best[map]}</span>
        <span>${pxItem(15)} ${arcLabel}</span>
        ${heroEggs > 0 ? `<span>${pxItem(1)} 金蛋 ×${heroEggs}${save.eggsOff ? " (停用)" : ""}</span>` : ""}
      </div>
    </div>
    <div class="actions">
      ${button("start", "▶ 生存挑战 · 30 分钟", false, "primary")}
      ${button(
        "setup",
        (arc >= 0 && arcs[arc] ? `奥术 ${arcs[arc][0]}` : "出征设置") +
          (inverse ? " · 逆转" : siege ? " · 围城" : "") +
          (limitBreak ? " · 突破" : "") +
          (diff ? " · 难度+" : "") +
          (salt ? " · 固定盐" : ""),
      )}
    </div>
    <div class="actions sub-nav">
      ${button("permanent", `${pxItem(4)} 永久强化 · ${save.coins} 金`)}
      ${button("shop", testing ? "测试配装" : "地图商店")}
      ${button("book", `${pxSkill(12)} 图鉴与武器库`)}
      ${button("ach", `${pxItem(14)} 远征成就`)}
    </div>
    <footer>${
      testing ? "全解锁测试 · 刷新重置，不写入正式存档" : !storageOK
        ? "存档写入失败，当前进度仅在此页面保留。"
        : "键盘方向键或摇杆移动 · 近战左右交替，覆盖斜侧 · 3/5/8 级提速 · 远程按武器瞄准"
    }</footer>
  </section>`;

  bind("start", start);
  bind("heroes", () => list("role"));
  bind("maps", () => list("map"));
  bind("permanent", permanent);
  bind("shop", testing ? () => lab() : shop);
  bind("ach", achievements);
  bind("book", book);
  bind("setup", setup);
}

function page(title: string, body: string, action = "") {
  panel.className = "modal sheet";
  panel.innerHTML =
    "<section><header><h2>" +
    title +
    "</h2>" +
    button("back", "返回") +
    "</header>" +
    body +
    action +
    "</section>";
  bind("back", home);
}

function list(mode: string) {
  const isHero = mode === "role";
  page(
    isHero
      ? `选择职业（${roles.filter((x) => known(x.unlock)).length}/${roles.length}）`
      : `选择地图（${save.opened.length}/${maps.length}）`,
    '<div class="catalog">' +
      (isHero ? roles : maps)
        .map((_, i) => {
          if (isHero) {
            const h = roles[i];
            const ok = known(h.unlock);
            const ico =
              h.startWeapon === "random" ? 32 : skillIconIndex(h.startWeapon);
            const wName =
              h.startWeapon === "random" ? "随机" : skillName(h.startWeapon);
            const pName =
              h.startPassive === "random" ? "随机" : skillName(h.startPassive);
            return button(
              "slot" + i,
              `<div class="slot-head"><img class="role-face" alt="${h.name}" src="${portraitUrl(i)}"><div><b>${h.name}</b><small>${iconImg(ico, "tiny-ico")} ${wName} · ${pName}</small></div></div>` +
                `<p>${h.passive}<br>${
                  ok
                    ? `生命 ${h.hp} · 移速 ${h.speed}`
                    : `◆ 未解锁：${db.unlocks[i] || "达成成就解锁"}`
                }</p>`,
              !ok,
              i === role ? "selected hero-slot" : "hero-slot",
            );
          } else {
            const m = maps[i];
            const ok = save.opened.includes(i);
            return button(
              "slot" + i,
              `<div class="slot-head"><div class="map-badge">${i + 1}</div><div><b>${m.name}</b><small>首领 · ${m.boss}</small></div></div>` +
                `<p>${stages[i].label} ${i ? m.halfW * 2 + " × " + m.halfH * 2 : "· 无边界"} · 移速 ${Math.round(stages[i].pace * 100)}%<br>${stages[i].attacks.join(" / ")} · 石棺藏有${roles[m.coffin[0]].name}<br>${
                  ok
                    ? `${save.wins.includes(i) ? `${pxItem(14)} 已征服` : "◆ 已开放"} · 最佳 ${Math.floor(save.times[i])} 秒`
                    : `◆ 未开放：${m.unlock} 或商店提前解锁`
                }</p>`,
              !ok,
              i === map ? "selected" : "",
            );
          }
        })
        .join("") +
      "</div>",
  );
  (isHero ? roles : maps).forEach((_, i) =>
    bind("slot" + i, () => {
      if (isHero) role = i;
      else if (map !== i) {
        map = i;
        inverse = siege = false;
      }
      home();
    }),
  );
}

function permanent() {
  if (r) return;
  const top = panel.querySelector("section")?.scrollTop || 0;
  const totalRanks = save.bought.reduce((a, b) => a + b, 0);
  const curHero = roles[role];
  const heroEggs = save.eggs?.[role] || 0;
  const eb = eggBonus(save, role);
  page(
    `永久强化 · ${pxItem(4)} ${save.coins} 金`,
    `<div class="shop-bar">
      <span>全职业共用 · 已强化 ${totalRanks} 级 · 下次出征生效</span>
      ${button("refund", "全额重置强化", totalRanks === 0, "mini-btn")}
    </div>
    <div class="catalog">` +
      powerups
        .map((pw, i) => {
          const n = save.bought[i] || 0;
          const cost = powerupPrice(save, i);
          return button(
            "buy" + i,
            `<div class="slot-head">${iconImg(pw.icon, "slot-ico")}<div><b>${pw.name}</b><small>${pw.perLevel}</small></div></div>` +
              `<div class="shop-foot">${pips(n, pw.max)}<span class="price-tag">${n >= pw.max ? "已满级" : `${cost} 金`}</span></div>`,
            n >= pw.max || cost > save.coins,
            n >= pw.max ? "maxed" : "",
          );
        })
        .join("") +
      `</div>
      <div class="egg-box">
        <div class="shop-bar" style="margin-bottom:6px">
          <b>${pxItem(1)} 余烬金蛋 · 终局角色突破（当前注入：${curHero.name} ×${heroEggs} 枚）</b>
          ${button("toggleEggs", save.eggsOff ? "已停用金蛋 · 点击启用" : "金蛋生效中 · 点击停用", false, "mini-btn" + (save.eggsOff ? "" : " selected"))}
        </div>
        <p style="margin:4px 0 8px;font-size:12px">消耗溢出金币永久强化当前选定职业（无尽 33:00 击败烬夜死神亦可免费掉落）。${
          heroEggs > 0
            ? `当前增益：生命 +${eb.hp} · 伤害 +${Math.round(eb.might * 100)}% · 移速 +${eb.speed.toFixed(2)} · 护甲 +${eb.armor} · 幸运 +${Math.round(eb.luck * 100)}% · 贪婪 +${Math.round(eb.greed * 100)}%`
            : "尚未为该职业注入金蛋。"
        }</p>
        <div class="actions">
          ${button("buyEgg1", `注入 1 枚金蛋 · ${EGG_PRICE} 金`, save.coins < EGG_PRICE, "mini-btn")}
          ${button("buyEgg5", `注入 5 枚金蛋 · ${EGG_PRICE * 5} 金`, save.coins < EGG_PRICE, "mini-btn")}
        </div>
      </div>
      `,
  );
  panel.querySelector("section")!.scrollTop = top;
  for (let i = 0; i < POWERUP_COUNT; i++) bindPurchase(i, permanent);
  bindEggsAndRefund();
}

function shop() {
  if (r) return;
  page(
    `地图商店 · ${pxItem(4)} ${save.coins} 金`,
    `<div class="catalog">` +
      maps
        .slice(1)
        .map((m, j) =>
          button(
            "buy" + (POWERUP_COUNT + j),
            `<div class="slot-head"><div class="map-badge">${j + 2}</div><div><b>${m.name}</b><small>首领 · ${m.boss}</small></div></div>` +
              `<p>${save.opened.includes(j + 1) ? "✓ 已开放" : "提前解锁 · 2000 金"}</p>`,
            save.opened.includes(j + 1) || save.coins < 2000,
          ),
        )
        .join("") +
      "</div><p>征服前一张地图也可免费开放下一张地图。</p>",
  );
  for (let j = 0; j < maps.length - 1; j++)
    bindPurchase(POWERUP_COUNT + j, shop);
}

function bindPurchase(i: number, refresh: () => void) {
  bind("buy" + i, () => {
    if (r || !buy(save, i)) return;
    storageOK = persist(save);
    tone(540);
    refresh();
  });
}

function bindEggsAndRefund() {
  bind("buyEgg1", () => {
    if (!r && buyEgg(save, role, 1) > 0) {
      storageOK = persist(save);
      sfxChord([523, 659, 784]);
      permanent();
    }
  });
  bind("buyEgg5", () => {
    if (!r && buyEgg(save, role, 5) > 0) {
      storageOK = persist(save);
      sfxChord([523, 659, 784, 1046]);
      permanent();
    }
  });
  bind("toggleEggs", () => {
    if (r) return;
    save.eggsOff = !save.eggsOff;
    storageOK = persist(save);
    tone(480);
    permanent();
  });
  bind("refund", () => {
    if (r) return;
    const refunded = refundPowerups(save);
    if (refunded > 0) {
      storageOK = persist(save);
      sfxChord([420, 560]);
      permanent();
    }
  });
}

function achievements() {
  const s = save.stats;
  const row = (id: string, name: string, rule: string, prize: string) =>
    `<div class="entry ${known(id) ? "done-row" : ""}"><span>${known(id) ? "✓ " : "◇ "}${name}</span>　${rule} · <em>${prize}</em></div>`;
  page(
    "远征成就与解锁",
    `<div class="stat-chips">
      <span>☠ 击杀 ${s.kill}</span>
      <span>👣 移动 ${Math.floor(s.move)}</span>
      <span>🩸 血石 ${s.blood}</span>
      <span>💎 宝石 ${s.gems}</span>
      <span>❄️ 冻结 ${s.freeze}</span>
      <span>🪙 累计金币 ${s.gold}</span>
    </div>
    <h3>里程碑勋章</h3>` +
      db.medals.map(([n, c, p], i) => row("medal" + i, n, c, p)).join("") +
      "<h3>武器与被动解锁</h3>" +
      ach
        .map((a) =>
          row(
            a.id,
            a.name,
            a.condition,
            skillName(a.unlocks.weapon || a.unlocks.passive || ""),
          ),
        )
        .join("") +
      "<h3>职业解锁（22 位）</h3>" +
      roles
        .slice(2)
        .map((q, i) => row(q.unlock, q.name, db.unlocks[i + 2] || "", "职业"))
        .join(""),
  );
}

document.documentElement.style.setProperty(
  "--arsenal",
  'url("' + arsenalUrl + '")',
);
function armIcon(w: Arm, locked = false) {
  return `<i class="arm-icon ${locked ? "arm-locked" : ""}" style="background-position:${((w.icon % 19) * 100) / 18}% ${(Math.floor(w.icon / 19) * 100) / 9}%"></i>`;
}
function armCount() {
  return arsenal.filter((w) => progress(save, w).open).length;
}
function openArsenal() {
  page(
    `武器库 · ${armCount()} / ${arsenal.length}`,
    `<div class="arm-tools"><input id="arm-query" placeholder="搜索中英文名称、效果或进化" aria-label="搜索武器"><select id="arm-filter" aria-label="筛选武器"><option value="all">全部武器</option><option value="open">已解锁</option><option value="locked">未解锁</option></select></div>
<div id="arm-info"></div><div id="arm-list"></div>`,
  );
  bind("back", book);
  const query = el("arm-query") as HTMLInputElement,
    filter = el("arm-filter") as HTMLSelectElement,
    list = el("arm-list");
  const esc = (v: string) =>
    v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  function render() {
    el("arm-info").textContent =
      "出战副武器 · " +
      (equipped(save)?.name ?? "未携带") +
      (equipped(save)?.spec ? " · " + equipped(save)!.spec!.text : "") +
      "　额外携带 1 件，已解锁武器可在升级时抽取" +
      (storageOK ? "" : " · 存档失败");
    list.innerHTML =
      arsenal
        .map((w) => {
          const p = progress(save, w),
            active = save.sidearm === w.id;
          if (
            (filter.value === "open" && !p.open) ||
            (filter.value === "locked" && p.open) ||
            ![
              w.name,
              w.searchAlias, w.notes, w.unlock, w.group, w.family,
              w.evolution,
              w.description,
              w.spec?.text ?? modes[w.mode],
              p.label,
            ]
              .join(" ")
              .toLowerCase()
              .includes(query.value.trim().toLowerCase())
          )
            return "";
          return `<article class="arm-row ${active ? "carried" : ""}">
<details><summary>${armIcon(w, !p.open)}<span><b>${esc(w.name)}</b> <small>第 ${w.icon + 1} 号 · ${esc(w.group)}</small><br>${w.spec?.text ?? modes[w.mode]}${["selector", "familiar"].includes(w.spec?.archetype || "") ? "" : " · " + armPeriod(w, 1) + " 秒"}
<span class="arm-goal">${testing ? "测试已开放" : p.label} ${!testing && p.target ? Math.min(p.value, p.target) + " / " + p.target : ""} ▸ 原表详情</span></span></summary>
<div class="arm-ref">原表 · ${esc(w.group)}　基础伤害 ${w.baseDamage ?? "—"}　最高等级 ${w.maxLevel}　稀有度 ${w.rarity ?? "—"}<br>
${esc(w.description)}<br>${esc(w.notes).replaceAll("*", " · ")}<br>
原作解锁条件　${esc(w.unlock) || "—"}<br>进化　${esc(w.evolution) || "—"}　所属　${esc(w.family ?? "") || "—"}<br>
商人　${esc(w.soldBy) || "—"}　冒险解锁费用　${w.cost ?? "—"}</div></details>
<button data-arm="${w.icon}" ${p.open ? "" : "disabled"}>${active ? "卸下" : p.open ? "携带" : "未解锁"}</button></article>`;
        })
        .join("") || "没有符合条件的武器";
  }
  list.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-arm]",
    );
    if (!b) return;
    const w = arsenal[Number(b.dataset.arm)];
    if (!w || !progress(save, w).open) return;
    save.sidearm = save.sidearm === w.id ? "" : w.id;
    storageOK = persist(save);
    const expanded = [...list.querySelectorAll("details")].map((d) => d.open);
    render();
    list.querySelectorAll("details").forEach((d, i) => (d.open = expanded[i]));
  };
  query.oninput = filter.onchange = render;
  render();
}
function book() {
  const top = panel.querySelector("section")?.scrollTop || 0;
  const prog = getCollectionProgress(save);
  const dropLegend = [
    [itemIconUrl(0), "蓝魂晶石", "基础经验宝石"],
    [itemIconUrl(1), "金魂晶石", "高额经验宝石"],
    [itemIconUrl(2), "猩红巨晶", "满 400 颗自动聚合，零损失爆发升级"],
    [itemIconUrl(3), "猩红血石", "恢复 25 生命"],
    [itemIconUrl(4), "余烬金币", "+1 基础金币（吃贪婪与幸运加成）"],
    [itemIconUrl(5), "金币袋", "+25 金币（吃贪婪加成）"],
    [itemIconUrl(6), "聚魂磁铁", "吸附全图经验晶石与金币"],
    [itemIconUrl(7), "时滞之钟", "冻结全场敌人 3.5 秒"],
    [itemIconUrl(8), "庇护圣水", "生命立即回满并获得 3 秒无敌"],
    [itemIconUrl(9), "复活十字", "本局复活次数 +1"],
    [itemIconUrl(10), "灰烬鸡腿", "恢复 40 生命 + 1 秒无敌"],
    [itemIconUrl(11), "净化圣物", "圣光清屏常规敌人并对首领重创"],
    [itemIconUrl(12), "幸运四叶草", "光源掉落 · 本局幸运 +10%"],
    [itemIconUrl(13), "烈焰魔椒", "光源掉落 · 4 秒面朝定向喷火狂潮"],
    [worldPropUrl(7), "黄金魔指", "光源掉落 · 8 秒无敌 + 移速/伤害/贪婪狂热"],
    [
      itemIconUrl(14),
      "秘宝宝箱",
      "铜色升级，银色进化，三点银箱可多重进化，金色掉落赠礼",
    ],
    [itemIconUrl(15), "奥术宝箱", "选择灰烬奥术（每局 3–4 张）"],
  ];
  page(
    `进化图鉴与封印（已封印 ${save.sealed.length}/${MAX_SEALS}）`,
    `${button("arsenal", `武器库 · ${armCount()}/${arsenal.length}　副武器 · ${equipped(save)?.name ?? "未携带"}`)}<div class="col-prog">
      <div class="col-prog-top">
        <span>📚 烬夜全图鉴收集度：${prog.unlocked} / ${prog.total}</span>
        <span>${prog.pct}%</span>
      </div>
      <div class="col-bar"><b style="width:${prog.pct}%"></b></div>
      <div class="stat-chips" style="margin:0">
        <span>⚔ 武器 ${prog.unlockedWeapons}/16</span>
        <span>★ 超武 ${prog.discoveredEvos}/16</span>
        <span>✦ 合成 ${prog.discoveredUnions}/4</span>
        <span>✨ 被动 ${prog.unlockedPassives}/23</span>
        <span>🔮 奥术 ${prog.unlockedArcs}/22</span>
        <span>🛡 圣物 ${prog.discoveredGear}/8</span>
      </div>
    </div>
    <p class="codex-note"><b>烬夜地牢 · 锻造与共鸣规则</b>基础武器 <b>8 级 + 持有对应被动 + 银箱</b> → 超武进化并重置冷却；对应超武 → <b>二阶合成</b>释放武器槽；普通掉箱敌人在 10:00 前生成掉铜箱，之后掉银箱。铜箱只升级，普通银箱最多进化一件。<b>金箱</b>掉落不占常规槽的赠礼武器；双环或双圣徽合计达 12 级（满级 9+9 完全体）自动觉醒<b>【时空裂隙】</b>与<b>【猩红圣幕】</b>对抗 33:00 烬夜死神！点击条目可<b>封印</b>升级池候选。</p>
    <h3>✦ 二阶合成（4 组）与黄印终局共鸣（2 组）</h3>
    <div class="recipe-grid">` +
      unions
        .map((u) => {
          const wa = W[u.a],
            wb = W[u.b];
          const seen = known("union:" + u.id);
          return `<div class="recipe-card union-card">
            <div class="eq-row">
              ${iconImg(wa.evoIcon, known("evo:" + wa.id) ? "eq-ico" : "eq-ico arm-locked")}<b>+</b>${iconImg(wb.evoIcon, known("evo:" + wb.id) ? "eq-ico" : "eq-ico arm-locked")}<b>=</b>${iconImg(u.icon, seen ? "eq-ico evo-ring" : "eq-ico arm-locked")}
              ${seen ? '<span class="elem-pill">✓ 已达成</span>' : ""}
            </div>
            <div class="eq-names">${wa.evolveInto} + ${wb.evolveInto} → <strong>${u.name}</strong></div>
            <p>${u.effect}</p>
          </div>`;
        })
        .join("") +
      `<div class="recipe-card union-card">
        <div class="eq-row">
          ${iconImg(119, "eq-ico")}<b>+</b>${iconImg(120, "eq-ico")}
          <span class="elem-pill">👑 黄印共鸣</span>
        </div>
        <div class="eq-names">银环 + 金环（合计 ≥12 级） → <strong>时空裂隙</strong></div>
        <p>周期释放双环时空冻结波，冻结全场敌人并直接斩削高比例当前生命（克制烬夜死神）。</p>
      </div>
      <div class="recipe-card union-card">
        <div class="eq-row">
          ${iconImg(121, "eq-ico")}<b>+</b>${iconImg(122, "eq-ico")}
          <span class="elem-pill">👑 黄印共鸣</span>
        </div>
        <div class="eq-names">左圣徽 + 右圣徽（合计 ≥12 级） → <strong>猩红圣幕</strong></div>
        <p>将单次承伤硬性封顶为 10 点，受击时向四周爆发护甲与生命加成的神圣复仇冲击。</p>
      </div>` +
      `</div><h3>⚔ 基础武器超武进化（16 组 · 点击可封印）</h3><div class="recipe-grid">` +
      weapons
        .map((w) => {
          const pas = P[w.evolveWith];
          const sealed = save.sealed.includes(w.id);
          const locked = ach.some(
            (a) => a.unlocks.weapon === w.id && !known(a.id),
          );
          return `<div class="recipe-card ${sealed ? "sealed-card" : ""}">
            <div class="eq-row">
              ${iconImg(w.icon, locked ? "eq-ico arm-locked" : "eq-ico")}<b>+</b>${iconImg(pas.icon, "eq-ico")}<b>=</b>${iconImg(w.evoIcon, known("evo:" + w.id) ? "eq-ico evo-ring" : "eq-ico arm-locked")}
              <span class="elem-pill">${ELEM_LABEL[w.element] || w.element}</span>
              ${button("seal_" + w.id, sealed ? "已封印" : "封印", !sealed && save.sealed.length >= MAX_SEALS, "seal-btn" + (sealed ? " selected" : ""))}
            </div>
            <div class="eq-names">${w.name} + ${pas.name} → <strong>${w.evolveInto}</strong></div>
            <p>${w.formula}</p><p>${w.evolveEffect}</p>
          </div>`;
        })
        .join("") +
      `</div><h3>✨ 被动道具图鉴（23 项 · 含 5 终局黄印/魔盒）</h3><div class="drop-grid">` +
      passives
        .map((p) => {
          const sealed = save.sealed.includes(p.id);
          return `<div class="drop-chip ${sealed ? "sealed-card" : ""}">
            ${iconImg(p.icon, "eq-ico")}
            <div style="flex:1"><b>${p.name}</b><small>${p.perLevel}</small></div>
            ${p.rarity > 0 ? button("seal_" + p.id, sealed ? "解封" : "封印", !sealed && save.sealed.length >= MAX_SEALS, "seal-btn" + (sealed ? " selected" : "")) : ""}
          </div>`;
        })
        .join("") +
      `</div><h3>💎 战场与光源掉落物图鉴（17 项全收录）</h3><div class="drop-grid">` +
      dropLegend
        .map(
          ([src, n, d]) =>
            `<div class="drop-chip"><img src="${src}" alt="${n}" /><div><b>${n}</b><small>${d}</small></div></div>`,
        )
        .join("") +
      `</div><h3>🗺 关卡固定地面被动与隐藏古棺</h3><div class="recipe-grid">` +
      maps
        .map((m) => {
          const items = m.stageItems || [];
          const cofRole = m.coffin ? roles[m.coffin[0]] : null;
          return `<div class="recipe-card">
            <div class="eq-names"><strong>${m.name}</strong>（首领：${m.boss}${cofRole ? ` · 古棺：${cofRole.name}` : ""}）</div>
            <div class="eq-row" style="margin-top:6px;flex-wrap:wrap">
              ${items
                .map((entry) => {
                  const pid = String(entry[0]);
                  return `<span class="build-pill pas-p">${iconImg(skillIconIndex(pid), "tiny-ico")} ${skillName(pid)}</span>`;
                })
                .join("")}
            </div>
          </div>`;
        })
        .join("") +
      `</div><h3>🛡 圣物装备 · 本局限定（8 件）</h3>` +
      gear
        .map(
          ([n, d], i) =>
            `<div class="entry"><img class="tiny-ico" src="${itemIconUrl(16 + i)}"> <span>${n}</span>　${d}</div>`,
        )
        .join(""),
  );
  if (el("arsenal")) bind("arsenal", openArsenal);
  panel.querySelector("section")!.scrollTop = top;
  for (const id of [
    ...weapons.map((w) => w.id),
    ...passives.map((p) => p.id),
  ]) {
    bind("seal_" + id, () => {
      if (toggleSeal(save, id)) {
        storageOK = persist(save);
        tone(420);
        book();
      }
    });
  }
}

function setup() {
  page(
    "出征设置 · 奥术与难度",
    `<label class="salt-row">种子盐　<input id="salt" maxlength="48" placeholder="留空自动生成随机序列"></label>
    <p>同角色、地图、难度、幸运和盐生成同一随机序列。每局可在开局、5:00、10:00 各获 1 张奥术（最多 3 张）。</p>
    <h3>遗物与挑战 · ${save.wins.includes(map) ? "围城和逆转任选其一" : "征服本图后解锁围城和逆转"}</h3>
    <div class="catalog" style="margin-bottom:8px">
      ${button(
        "modeLB",
        `<b>✦ 超武突破</b><p>全部槽位满级后，超武与二阶合成武器继续吃经验无限成长（伤害/范围/冷却/弹道）</p>`,
        false,
        limitBreak ? "selected" : "",
      )}
      ${button(
        "modeInv",
        `<b>☾ 镜像逆转</b><p>敌血 ×2 且逐分钟强化，但金币 +200%、幸运 +10%、额外 12:00 奥术守卫</p>`,
        !save.wins.includes(map),
        inverse ? "selected" : "",
      )}
    ${button("modeSiege", "<b>围城</b><p>前两分钟刷怪密度翻倍，敌军与敌弹减速 20%，金币减半。</p>", !save.wins.includes(map), siege ? "selected" : "")}
    </div>
    <h3>画面与音律偏好</h3>
    <div class="actions" style="margin-bottom:8px">
      ${button("prefBgm", `🎵 哥特配乐：${bgmOn ? "开启" : "关闭"}`, false, bgmOn ? "mini-btn selected" : "mini-btn")}
      ${button("prefVfx", `✨ 武器特效：${Math.round(vfxPrefs.opacity * 100)}%`, false, "mini-btn")}
      ${button("prefDmg", `🔢 伤害飘字：${["关闭", "仅暴击/克制", "全部"][vfxPrefs.dmgMode]}`, false, "mini-btn")}
      ${button("prefEgg", `🥚 金蛋加成：${save.eggsOff ? "已停用" : "启用"}`, false, !save.eggsOff ? "mini-btn selected" : "mini-btn")}
    </div>
    <h3>难度修饰 · 可叠加</h3>
    <div class="diff-list">` +
      [
        "诅咒 · 敌群 +20% · 接触伤害 +10% · 金币 +30%",
        "加速 · 节奏 ×1.2 · 经验 +20%",
        "狂暴 · 敌人生命 ×1.35 · 敌群 +30% · 金币 +50% · 经验 +30%",
      ]
        .map((s, i) =>
          button(
            "d" + i,
            s + (i === 2 && !save.wins.length ? " · 首次征服后开放" : ""),
            i === 2 && !save.wins.length,
            diff & (1 << i) ? "selected" : "",
          ),
        )
        .join("") +
      `</div><h3>🔮 灰烬奥术 · 开局携带（22 张）</h3><div class="catalog">` +
      button(
        "arc-1",
        "不携带奥术<p>仅靠局内 5:00 / 10:00 奥术宝箱获取</p>",
        false,
        arc < 0 ? "selected" : "",
      ) +
      arcs
        .map(([roman, name, eff, cond], i) => {
          const ok = i === 6 || known("arc" + i);
          return button(
            "arc" + i,
            `<div class="arc-head"><span class="roman">${roman}</span><b>${name}</b></div><p>${eff}<br><small>${ok ? "✓ 已解锁" : "🔒 " + cond}</small></p>`,
            !ok,
            arc === i ? "selected arc-card" : "arc-card",
          );
        })
        .join("") +
      "</div>",
  );

  const input = el("salt") as HTMLInputElement;
  input.value = salt;
  input.oninput = () => (salt = input.value.trim());
  bind("modeLB", () => {
    limitBreak = !limitBreak;
    el("modeLB").classList.toggle("selected", limitBreak);
  });
  bind("modeInv", () => {
    inverse = !inverse;
    siege = false;
    setup();
  });
  bind("modeSiege", () => {
    siege = !siege;
    inverse = false;
    setup();
  });
  bind("prefBgm", () => {
    bgmOn = !bgmOn;
    saveAudioPrefs();
    setup();
  });
  bind("prefVfx", () => {
    vfxPrefs.opacity =
      vfxPrefs.opacity === 1 ? 0.6 : vfxPrefs.opacity === 0.6 ? 0.3 : 1;
    if (!testing) saveVfxPrefs();
    setup();
  });
  bind("prefDmg", () => {
    vfxPrefs.dmgMode = ((vfxPrefs.dmgMode + 2) % 3) as 0 | 1 | 2;
    if (!testing) saveVfxPrefs();
    setup();
  });
  bind("prefEgg", () => {
    save.eggsOff = !save.eggsOff;
    storageOK = persist(save);
    setup();
  });
  for (let i = 0; i < 3; i++)
    bind("d" + i, () => {
      diff ^= 1 << i;
      el("d" + i).classList.toggle("selected");
    });
  for (let i = -1; i < arcs.length; i++)
    bind("arc" + i, () => {
      document.getElementById("arc" + arc)?.classList.remove("selected");
      arc = i;
      document.getElementById("arc" + i)?.classList.add("selected");
    });
}

const kit = new Set<string>();
let maxKit = false;

function lab(keepScroll = false) {
  const top = keepScroll ? panel.querySelector("section")?.scrollTop : 0;
  const groups = [
    {
      title: "圣物装备",
      limit: 4,
      entries: gear.map(([name, desc], i) => ({
        id: "gear" + i,
        label:
          '<span><img class="tiny-ico" src="' +
          itemIconUrl(16 + i) +
          '"> ' +
          name +
          "</span><p>" +
          desc +
          "</p>",
      })),
    },
    ...[weapons, passives].map((items, i) => ({
      title: i ? "额外被动" : "额外武器",
      limit: 5,
      entries: items.map(({ id, name }) => ({
        id,
        label:
          "<span>" +
          iconImg(skillIconIndex(id), "tiny-ico") +
          " " +
          name +
          "</span>",
      })),
    })),
  ];
  page(
    "测试配装",
    "<p>保留职业初始武器与被动，重复选择只计一份。配置仅本页有效，刷新重置。满级仅作用于可升级的武器和被动，进化仍需满足条件。</p>" +
      '<div class="catalog kit-grid">' +
      button("armKit", "副武器 · " + (equipped(save)?.name ?? "选择武器")) +
      button(
        "maxKit",
        maxKit ? "初始等级 · 满级" : "初始等级 · 一级",
        false,
        maxKit ? "selected" : "",
      ) +
      button("clearKit", "清空配置") +
      button("launchKit", "开始测试") +
      "</div>" +
      groups
        .map(({ title, limit, entries }) => {
          const count = entries.filter((e) => kit.has(e.id)).length;
          return (
            "<h3>" +
            title +
            " · " +
            count +
            "/" +
            limit +
            '</h3><div class="catalog kit-grid">' +
            entries
              .map(({ id, label }) =>
                button(
                  "kit-" + id,
                  kit.has(id) ? label.replace("<span>", "<span>✓ ") : label,
                  !kit.has(id) && count >= limit,
                  kit.has(id) ? "selected" : "",
                ),
              )
              .join("") +
            "</div>"
          );
        })
        .join(""),
  );
  panel.querySelector("section")!.scrollTop = top ?? 0;
  bind("armKit", () => {
    openArsenal();
    bind("back", () => lab());
  });
  bind("launchKit", start);
  bind("clearKit", () => {
    kit.clear();
    maxKit = false;
    save.sidearm = "";
    lab();
  });
  bind("maxKit", () => {
    maxKit = !maxKit;
    lab(true);
  });
  for (const group of groups)
    for (const { id } of group.entries) {
      bind("kit-" + id, () => {
        if (kit.has(id)) kit.delete(id);
        else kit.add(id);
        lab(true);
      });
    }
}

function applyKit(g: Run) {
  for (const id of kit) {
    if (id.startsWith("gear")) g.items.push(Number(id.slice(4)));
    else if (!g.n(id)) g.raise(id, true);
  }
  if (!maxKit) return;
  for (const id of Object.keys(g.level)) {
    const arm = armIndex.get(id);
    if (["selector", "familiar"].includes(arm?.spec?.archetype ?? "")) continue;
    const max = arm?.maxLevel ?? P[id]?.maxLevel ?? 8;
    for (let i = g.n(id); i < max; i++) g.raise(id);
  }
}

function start() {
  r = new Run(
    {
      role,
      map,
      arc,
      diff,
      limitBreak,
      inverse,
      siege,
      salt: salt || String(Date.now()),
    },
    save,
  );
  if (testing) applyKit(r);
  hud.hidden = false;
  document.body.classList.add("field");
  el("boss").hidden = true;
  el("boss").firstChild!.textContent = maps[map].boss;
  sfxChord([245, 330, 440]);
  resume();
}

function resume() {
  clearChestTimers();
  reset();
  paused = false;
  banishMode = false;
  panel.className = "hidden";
  panel.innerHTML = "";
  banner.hidden = true;
}

function fmtDmg(n: number): string {
  return n >= 100000000
    ? (n / 100000000).toFixed(2) + "亿"
    : n >= 10000
      ? (n / 10000).toFixed(1) + "万"
      : String(n);
}

function renderWeaponReport(g: Run): string {
  const rep = g.getWeaponReport();
  if (!rep.length) return "";
  return (
    `<div class="dps-board">` +
    rep
      .slice(0, 8)
      .map(
        (item) => `<div class="dps-row">
        ${armIndex.has(item.id) ? armIcon(armIndex.get(item.id)!) : iconImg(item.icon, "tiny-ico", item.name)}
        <b>${item.name}</b>
        <span class="dps-nums">总伤 ${fmtDmg(item.dmg)} · ${fmtDmg(item.dps)}/秒 · ☠${item.kills} (${item.share}%)</span>
        <div class="dps-bar-bg"><div class="dps-bar-fill" style="width:${Math.max(3, item.share)}%"></div></div>
      </div>`,
      )
      .join("") +
    `</div>`
  );
}

function pick(j: number) {
  if (!r || performance.now() < ready || !r.choices[j]) return;
  const id = r.choices[j];
  if (banishMode) {
    if (r.banishChoice(id)) {
      tone(280, 0.14, "sawtooth");
      resume();
    }
    return;
  }
  r.choose(id);
  tone(640);
  resume();
}

function dismissChest() {
  if (r?.state === "chest" && performance.now() >= ready) {
    clearChestTimers();
    r.state = "play";
    resume();
  }
}

function modal() {
  if (!r) return;
  const g = r;
  reset();
  banner.hidden = true;
  ready = performance.now() + 180;
  panel.className = "modal sheet";
  let txt = "",
    title = "";

  if (g.state === "upgrade") {
    if (g.selector) banishMode = false;
    title = g.selector
      ? g.selector.name + " · " + g.selector.spec!.text
      : banishMode
        ? `等级 ${g.lv} · 点击一项永久放逐`
        : `等级 ${g.lv} · 选择本局强化`;
    txt =
      '<div class="vs-choices">' +
      g.choices
        .map((id, j) => {
          const isLB = id.startsWith("lb:");
          const baseId = isLB ? id.slice(3) : id;
          const pet = familiars.find((f) => f.id === id),
            final = id === miracle,
            fish = g.selector?.id === rod;
          const arm = armIndex.get(baseId),
            w = W[baseId],
            u = U[baseId],
            p = P[baseId],
            n = g.n(baseId);
          const lbLv = g.lbBonus[baseId]?.lv || 0;
          const nextLbEff = isLB ? g.nextBreak(baseId) : "";
          const name = pet
            ? pet.name
            : final
              ? "增殖奇迹"
              : isLB
                ? `${u ? u.name : g.evo.has(baseId) ? w.evolveInto : skillName(baseId)} · 极限突破`
                : id === "heal"
                  ? "圣泉回血 +60"
                  : id === "gold"
                    ? "金币袋 +25"
                    : (g.arsenalCombat.evolved.get(id) ?? skillName(id));
          const tag = pet
            ? "使魔 · " + pet.icon.name
            : final
              ? "终阶 · 停止进化"
              : fish
                ? "选型 1 级 · 已进化 " + g.tuna.completed.length + " 次"
                : isLB
                  ? `✦ 极限突破 +${lbLv + 1}`
                  : w || arm
                    ? n
                      ? `武器 ${n} 级 → ${n + 1} 级`
                      : "新武器"
                    : p
                      ? n
                        ? `被动 ${n} 级 → ${n + 1} 级`
                        : "新被动"
                      : "补给";
          const elem =
            w || u
              ? `<span class="elem-pill">${ELEM_LABEL[(u || w).element] || ""}</span>`
              : "";
          let recipe =
            arm && g.arsenalCombat.evolutionHint(arm)
              ? '<div class="evo-hint">' +
                g.arsenalCombat.evolutionHint(arm) +
                "</div>"
              : "";
          if (!isLB && w) {
            const hasPas = g.n(w.evolveWith) > 0;
            recipe = `<div class="evo-hint ${hasPas ? "ready-evo" : ""}">进化配对：${skillName(w.evolveWith)} ${hasPas ? "✓ 已持有" : "○ 未持有"} → ${w.evolveInto}</div>`;
          } else if (!isLB && p) {
            const paired = weapons.filter((xw) => xw.evolveWith === baseId);
            const heldPaired = paired.filter(
              (xw) =>
                g.n(xw.id) > 0 && !g.evo.has(xw.id) && !g.merged.has(xw.id),
            );
            if (heldPaired.length > 0) {
              recipe = `<div class="evo-hint ready-evo">✦ 可进化已持有：${heldPaired.map((xw) => `${xw.name} (等级 ${g.n(xw.id)}/8) → ${xw.evolveInto}`).join(" / ")}</div>`;
            } else if (paired.length > 0) {
              recipe = `<div class="evo-hint">进化联动：${paired.map((xw) => `${xw.name} → ${xw.evolveInto}`).join(" / ")}</div>`;
            } else if (baseId === "silverRing" || baseId === "goldRing") {
              const sum = g.n("silverRing") + g.n("goldRing") + 1;
              recipe = `<div class="evo-hint ${sum >= 12 ? "ready-evo" : ""}">👑 双环共鸣进度：${sum}/12 → 【时空裂隙】</div>`;
            } else if (baseId === "metaglioL" || baseId === "metaglioR") {
              const sum = g.n("metaglioL") + g.n("metaglioR") + 1;
              recipe = `<div class="evo-hint ${sum >= 12 ? "ready-evo" : ""}">👑 双圣徽共鸣进度：${sum}/12 → 【猩红圣幕】</div>`;
            }
          }
          const desc = pet
            ? pet.text
            : final
              ? "同时释放本局用过的 " +
                g.tuna.forms.length +
                " 种金枪鱼，均分累计加成"
              : fish
                ? arm!.spec!.text + " · 满级开箱可再次选择"
                : isLB
                  ? `突破武器等级上限：本次获得【${nextLbEff}】并立即重置冷却！`
                  : w || p || arm
                    ? g.describeUpgrade(baseId)
                    : "即时恢复生命或获取金币。";
          return button(
            "pick" + j,
            `<div class="vs-card-inner">
              ${pet ? armIcon(pet.icon) : final ? armIcon(g.selector!) : arm ? armIcon(arm) : iconImg(skillIconIndex(baseId, g.evo.has(baseId) || g.unions.has(baseId)), "up-ico")}
              <div class="vs-card-body">
                <div class="vs-card-top">
                  <span class="up-tag ${isLB || (n === 0 && (w || p || arm)) ? "new-tag" : ""}">[${j + 1}] ${tag}</span>
                  ${elem}
                </div>
                <h3>${name}</h3>
                <p>${desc}</p>
                ${recipe}
              </div>
            </div>`,
            false,
            banishMode
              ? "vs-card banish-target"
              : isLB
                ? "vs-card lb-card"
                : "vs-card",
          );
        })
        .join("") +
      `</div>
      <div class="upgrade-tools" ${g.selector ? 'style="display:none"' : ""}>
        ${button("reroll", `🎲 重随 (${g.rerolls})`, g.rerolls <= 0, "mini-btn")}
        ${button("skip", `⏭ 跳过 (${g.skips})`, g.skips <= 0, "mini-btn")}
        ${g.choices[0]?.startsWith("lb:") ? button("lbOnce", "随机一次", false, "mini-btn") + button("lbAuto", "连续随机突破", false, "mini-btn") : button("banishMode", banishMode ? "取消放逐" : `🚫 放逐 (${g.banishes})`, !banishMode && g.banishes <= 0, banishMode ? "mini-btn selected" : "mini-btn")}
      </div>
      <p class="hint-line">武器槽 ${g.owned(false, true)}/6 · 被动槽 ${g.owned(true)}/6 · 金币 ${Math.floor(g.coins)} · 按 1–3 或点选</p>`;
    sfxChord([440, 660]);
  } else if (g.state === "arcana") {
    title = `🔮 奥术宝箱 · 选择第 ${g.arcanas.length + 1} 张奥术`;
    txt =
      '<div class="catalog">' +
      g.arcanaChoices
        .map((arcIdx, j) => {
          const [roman, name, eff] = arcs[arcIdx];
          return button(
            "arcPick" + j,
            `<div class="arc-head"><span class="roman">${roman}</span><b>${name}</b></div><p>${eff}</p>`,
            false,
            "arc-card",
          );
        })
        .join("") +
      `</div><div class="upgrade-tools">
        ${button("arcReroll", `🎲 重随奥术 (${g.rerolls})`, g.rerolls <= 0, "mini-btn")}
      </div>`;
    sfxChord([330, 495, 660]);
  } else if (g.state === "gear") {
    title = "装备槽已满 · " + gear[g.pending][0];
    txt =
      `<p><img class="slot-ico" src="${itemIconUrl(16 + g.pending)}"> ` +
      gear[g.pending][1] +
      "</p><div class='catalog'>" +
      g.items
        .map((k, i) =>
          button(
            "swap" + i,
            `<img class="tiny-ico" src="${itemIconUrl(16 + k)}"> 替换 ${gear[k][0]}<p>${gear[k][1]}</p>`,
          ),
        )
        .join("") +
      "</div>" +
      button("skipGear", "放弃新装备", false, "mini-btn");
  } else if (g.state === "chest") {
    clearChestTimers();
    const count = g.chestRewards.length;
    const tierClass = count >= 5 ? "tier-5" : count >= 3 ? "tier-3" : "tier-1";
    const hasMajor = g.chestRewards.some(
      (x) => x.kind === "union" || x.kind === "evo" || x.kind === "gift",
    );
    title =
      {
        bronze: "铜箱 · 仅升级",
        silver: "银箱 · 可进化",
        multi: "首领银箱 · 多重进化",
        gold: "金箱 · 地面赠礼",
      }[g.chestTier] +
      " · " +
      count +
      " 项奖励";
    const tierBadge =
      count >= 5
        ? "★ 五连奇迹大奖 ★"
        : count >= 3
          ? "✦ 幸运三连秘宝 ✦"
          : hasMajor
            ? "✦ 锻造觉醒 ✦"
            : "◆ 战场秘宝 ◆";
    txt =
      `<div class="chest-stage ${tierClass}" id="chestStage" title="点击可立即展开全部战利品">
        <div class="chest-hero-wrap">
          <div class="chest-beams"></div>
          <img class="chest-art" src="${getChestImageUrl()}" alt="宝箱" />
        </div>
        <span class="chest-tier-badge">${tierBadge}</span>
        <div class="chest-list">
          ${g.chestRewards
            .map(
              (
                item,
                idx,
              ) => `<div class="chest-item ${item.kind}" id="citem${idx}">
              ${armIndex.has(item.id) ? armIcon(armIndex.get(item.id)!) : iconImg(item.icon, "up-ico")}
              <div><b>${item.name}</b><p>${item.desc}</p></div>
            </div>`,
            )
            .join("")}
        </div>
      </div>` + button("accept", "全部收下", false, "primary");

    // Ascending multi-tier VS chest fanfare + staggered card reveal!
    const fanfareNotes = [330, 392, 494, 587, 784];
    g.chestRewards.forEach((item, idx) => {
      const delay = count === 1 ? 60 : 120 + idx * 280;
      const tid = window.setTimeout(() => {
        const card = document.getElementById("citem" + idx);
        if (card && !card.classList.contains("revealed")) {
          card.classList.add("revealed");
          if (
            item.kind === "union" ||
            item.kind === "evo" ||
            item.kind === "gift"
          ) {
            sfxChord([523.3, 659.3, 784.0, 1046.5], 0.28, "triangle");
          } else {
            tone(fanfareNotes[idx] || 659, 0.16, "triangle", 0.04, 1.12);
          }
        }
      }, delay);
      chestTimers.push(tid);
    });
  } else if (g.state === "conquered" || paused) {
    const st = g.getStats();
    title =
      g.state === "conquered" ? "🏆 生存 30:00 · " + g.map.name : "战斗暂停";
    const activeW = [
      ...Object.keys(g.level).filter(
        (k) =>
          (W[k] || armIndex.has(k)) &&
          !["selector", "familiar"].includes(
            armIndex.get(k)?.spec?.archetype || "",
          ) &&
          !g.merged.has(k),
      ),
      ...Array.from(g.unions),
    ];
    const activeP = Object.keys(g.level).filter((k) => !!P[k]);

    // Milky Way Mini-Map (SVG radar matching all 5 arena geometries + pillars + reaper!)
    const open = g.mapShape === "open";
    const maxSpan = Math.max(
      g.halfW,
      g.halfH,
      g.radius,
      open ? Math.hypot(g.x, g.z) + 4 : 0,
    );
    const mapPt = (px: number, pz: number) => ({
      mx: (70 + (px / maxSpan) * 58).toFixed(1),
      my: (70 + (pz / maxSpan) * 58).toFixed(1),
    });
    const rwSvg = ((g.halfW / maxSpan) * 58).toFixed(1);
    const rhSvg = ((g.halfH / maxSpan) * 58).toFixed(1);
    const mapStroke = g.cfg.inverse ? "#b96aff" : "#a8804c";
    const arenaSvg = open
      ? '<path d="M12 70H128M70 12V128" stroke="#8e7957" stroke-dasharray="3 5"/>'
      : g.mapShape === "octagon"
        ? '<polygon points="46,12 94,12 128,46 128,94 94,128 46,128 12,94 12,46" stroke="#a8804c" fill="#110e17"/>'
        : g.mapShape === "hallH" || g.mapShape === "hallV"
          ? `<rect x="${(70 - Number(rwSvg)).toFixed(1)}" y="${(70 - Number(rhSvg)).toFixed(1)}" width="${(Number(rwSvg) * 2).toFixed(1)}" height="${(Number(rhSvg) * 2).toFixed(1)}" rx="4" fill="#110e17" stroke="${mapStroke}" stroke-width="1.5"/>`
          : g.mapShape === "oval"
            ? `<ellipse cx="70" cy="70" rx="${rwSvg}" ry="${rhSvg}" fill="#110e17" stroke="${mapStroke}" stroke-width="1.5"/>`
            : `<circle cx="70" cy="70" r="60" fill="#110e17" stroke="${mapStroke}" stroke-width="1.5"/>`;
    const pDot = mapPt(g.x, g.z);
    const svgMarkers = [
      ...g.pillars.map(([px, pz]) => {
        const pt = mapPt(px, pz);
        return `<rect x="${(Number(pt.mx) - 2).toFixed(1)}" y="${(Number(pt.my) - 2).toFixed(1)}" width="4" height="4" fill="#7d6b5d" opacity="0.8"/>`;
      }),
      ...g.stageItems
        .filter((si) => !si.taken)
        .map((si) => {
          const pt = mapPt(si.x, si.z);
          const isYellow = [
            "silverRing",
            "goldRing",
            "metaglioL",
            "metaglioR",
          ].includes(si.id);
          return `<circle cx="${pt.mx}" cy="${pt.my}" r="4" fill="${isYellow ? "#ffe066" : "#5cf29c"}" stroke="#0c0910" stroke-width="1"><title>${skillName(si.id)}</title></circle>`;
        }),
      ...(g.coffin && !g.coffin.opened
        ? (() => {
            const pt = mapPt(g.coffin.x, g.coffin.z);
            return [
              `<rect x="${Number(pt.mx) - 4}" y="${Number(pt.my) - 4}" width="8" height="8" fill="#63f5ff" stroke="#0c0910" stroke-width="1"><title>隐藏古棺</title></rect>`,
            ];
          })()
        : []),
      ...g.chests.map((c) => {
        const pt = mapPt(c.x, c.z);
        return `<rect x="${Number(pt.mx) - 3.5}" y="${Number(pt.my) - 3.5}" width="7" height="7" fill="#ffd95e" stroke="#0c0910" stroke-width="1"/>`;
      }),
      ...g.drops
        .filter((d) => d.n === -11 || d.n === -12 || d.red)
        .map((d) => {
          const pt = mapPt(d.x, d.z);
          const col = d.n === -12 ? "#c87dff" : d.red ? "#ff4066" : "#ffd95e";
          return `<circle cx="${pt.mx}" cy="${pt.my}" r="3.5" fill="${col}" stroke="#0c0910" stroke-width="1"/>`;
        }),
      ...g.en
        .filter(
          (e) => e.tag === "relic" || e.kind === 3 || e.tag === "arcanaBoss",
        )
        .map((e) => {
          const pt = mapPt(e.x, e.z);
          const col =
            e.tag === "relic"
              ? "#5de8f5"
              : e.tag === "arcanaBoss"
                ? "#d68cff"
                : "#ff3c30";
          return `<circle cx="${pt.mx}" cy="${pt.my}" r="${e.tag === "relic" ? 3 : 4.5}" fill="${col}" stroke="#0c0910" stroke-width="1"/>`;
        }),
    ].join("");

    const untakenPassives = g.stageItems
      .filter((si) => !si.taken)
      .map((si) => skillName(si.id))
      .join("、");

    txt = `<div class="pause-summary">
        <span>⏱ ${timer()}</span>
        <span>等级 ${g.lv}</span>
        <span>☠ ${g.score}</span>
        <span>🪙 ${Math.floor(g.coins)}</span>
        <span>❤ ${Math.ceil(g.hp)}/${Math.ceil(g.max)}</span>
        ${g.cfg.inverse ? '<span class="inv-badge">☾ 逆转</span>' : g.cfg.siege ? "围城" : ""}
        ${g.cfg.limitBreak ? '<span class="lb-badge">✦ 突破</span>' : ""}
        <span class="q-toggles">
          ${button("qBgm", `🎵${bgmOn ? "开" : "关"}`, false, "q-btn")}
          ${button("qVfx", `✨${Math.round(vfxPrefs.opacity * 100)}%`, false, "q-btn")}
          ${button("qDmg", `🔢${["关", "暴", "全"][vfxPrefs.dmgMode]}`, false, "q-btn")}
        </span>
      </div>
      <div class="pause-layout">
        <div class="vs-stats-grid">
          <div>伤害 <b>${st.might}%</b></div>
          <div>范围 <b>${st.area}%</b></div>
          <div>弹速 <b>${st.projSpeed}%</b></div>
          <div>弹道 <b>+${st.amount}</b></div>
          <div>持续 <b>${st.duration}%</b></div>
          <div>主武器攻速 <b>${(1 / g.attackPeriod(g.activeMain)).toFixed(2)} 次/秒</b></div><div>攻速加成 <b>+${Math.round((g.attackSpeed - 1) * 100)}%</b></div><div>冷却 <b>${-st.cooldown}%</b></div>
          <div>拾取 <b>${st.magnet}</b></div>
          <div>幸运 <b>+${st.luck}%</b></div>
          <div>护甲 <b>${st.armor}</b></div>
          <div>回血 <b>${st.recovery}/秒</b></div>
          <div>移速 <b>${st.moveSpeed}</b></div>
          <div>成长 <b>${st.growth}%</b></div>
          <div>贪婪 <b>${st.greed}%</b></div>
          <div>诅咒 <b>${st.curse}%</b></div>
          <div>反伤 <b>${st.retaliatory}%</b></div>
          <div>复活 <b>${st.revival}</b></div>
        </div>
        <div class="minimap-box">
          <div class="minimap-title">🗺 银河小地图</div>
          <svg viewBox="0 0 140 140" class="minimap-svg">
            ${arenaSvg}
            <line x1="70" y1="12" x2="70" y2="128" stroke="#ffffff14" stroke-width="1"/>
            <line x1="12" y1="70" x2="128" y2="70" stroke="#ffffff14" stroke-width="1"/>
            ${svgMarkers}
            <circle cx="${pDot.mx}" cy="${pDot.my}" r="4" fill="#ffffff" stroke="#ff9c3b" stroke-width="1.5"/>
          </svg>
          <div class="minimap-legend">
            <span><i style="background:#5cf29c"></i>地面被动：${untakenPassives || "已全部拾取"}</span>
            ${g.stageItems.some((i) => i.sentinel && !i.taken) ? "<span>金色圆点 · 靠近遗物会惊醒守望者</span>" : ""}<span><i style="background:#63f5ff"></i>古棺 <i style="background:#ffd95e"></i>宝箱 <i style="background:#c87dff"></i>奥术 <i style="background:#ff4066"></i>红晶</span>
          </div>
        </div>
      </div>
      <div class="build-row">
        ${g.arsenalCombat.pets.map((p) => '<span class="build-pill">' + armIcon(p.info.icon) + p.info.name + " 等级 " + p.level + " · " + (p.down > 0 ? Math.ceil(p.down) + "秒复归" : Math.ceil(p.hp) + "/" + p.maxHp) + "</span>").join("")}${activeW
          .map(
            (k) =>
              `<span class="build-pill ${g.unions.has(k) ? "union-p" : g.evo.has(k) ? "evo-p" : ""}">${armIndex.has(k) ? armIcon(armIndex.get(k)!) : iconImg(skillIconIndex(k, g.evo.has(k) || g.unions.has(k)), "tiny-ico")} ${
                g.unions.has(k)
                  ? U[k].name
                  : g.evo.has(k)
                    ? W[k].evolveInto
                    : g.tuna.current?.id === k
                      ? g.tuna.final
                        ? "增殖奇迹"
                        : skillName(k) +
                          " " +
                          g.n(k) +
                          " · 进化 " +
                          g.tuna.completed.length +
                          " 次"
                      : `${g.arsenalCombat.evolved.get(k) ?? skillName(k)} ${g.n(k)} ${armIndex.has(k) ? g.arsenalCombat.evolutionHint(armIndex.get(k)!) : ""}`
              }</span>`,
          )
          .join("")}
        ${activeP
          .map(
            (k) =>
              `<span class="build-pill pas-p">${iconImg(skillIconIndex(k), "tiny-ico")} ${skillName(k)} ${g.n(k)}</span>`,
          )
          .join("")}
      </div>
      <details class="pause-meta"><summary>当前进化配方、黄印共鸣与伤害统计</summary>
        ${activeW
          .filter((k) => W[k] && !g.evo.has(k))
          .map(
            (k) =>
              `<div>${skillName(k)} ${g.n(k)}/8 + ${skillName(W[k].evolveWith)} ${g.n(W[k].evolveWith) ? "✓" : "缺少"} → ${W[k].evolveInto} ${g.can(k) ? "· 可开箱" : ""}</div>`,
          )
          .join("")}
        ${Object.values(U)
          .filter(
            (u) =>
              !g.unions.has(u.id) &&
              (activeW.includes(u.a) || activeW.includes(u.b)),
          )
          .map(
            (u) =>
              `<div>${W[u.a].evolveInto}${g.evo.has(u.a) ? "✓" : ""} + ${W[u.b].evolveInto}${g.evo.has(u.b) ? "✓" : ""} → ${u.name}</div>`,
          )
          .join("")}
        ${g.n("silverRing") || g.n("goldRing") ? `<div>双环共鸣：${g.n("silverRing") + g.n("goldRing")}/12 → 时空裂隙 ${g.hasCorridor ? "✓ 已觉醒" : ""}</div>` : ""}
        ${g.n("metaglioL") || g.n("metaglioR") ? `<div>双圣徽共鸣：${g.n("metaglioL") + g.n("metaglioR")}/12 → 猩红圣幕 ${g.hasShroud ? "✓ 已觉醒" : ""}</div>` : ""}
        ${renderWeaponReport(g)}
      </details>
      ${g.autoBreak ? button("stopLB", "关闭连续随机突破", false, "mini-btn") : ""}
      <p class="pause-meta">奥术：${
        g.arcanas.length
          ? g.arcanas.map((i) => `${arcs[i][0]}·${arcs[i][1]}`).join(" / ")
          : "暂无"
      }　|　装备：${
        g.items
          .map(
            (i) =>
              `<img class="tiny-ico" src="${itemIconUrl(16 + i)}"> ${gear[i][0]}`,
          )
          .join(" · ") || "暂无"
      }<br>种子 ${g.seed}　盐 <b id="saltVal"></b></p>
      <div class="actions">
        ${button("go", paused ? "继续战斗" : "继续无尽", false, "primary")}
        ${button("exit", "撤离结算")}
      </div>`;
  } else {
    if (!g.settled) {
      g.settle();
      storageOK = persist(save);
    }
    title =
      g.state === "lost"
        ? "英雄陨落"
        : g.conquered
          ? "🏆 征服胜利"
          : "安全撤离";
    txt = `<div class="pause-summary">
        <span>⏱ ${timer()}</span>
        <span>☠ 击杀 ${g.score}</span>
        <span>⚡ 最高连击 ${g.maxCombo}</span>
        <span>等级 ${g.lv}</span>
      </div>
      <p>本局金币 <b>+${g.stats.gold + g.unlockGold}</b>（含远征 ${g.expeditionGold}、解锁 ${g.unlockGold}） · 金币钱包 <b>${save.coins}</b> · 超武进化 <b>${g.evo.size}</b> · 二阶合成 <b>${g.unions.size}</b>${g.reaperKills > 0 ? ` · 🥚 弑神金蛋 <b>+${g.reaperKills}</b>` : ""}</p>
      ${renderWeaponReport(g)}
      ${g.rewards.length ? `<p class="unlock-banner">🎉 新解锁：${g.rewards.join(" · ")}</p>` : ""}
      ${!storageOK ? "<p>存档失败，请保持页面开启。</p>" : ""}
      <div class="actions">
        ${button("again", "再次出征", false, "primary")}
        ${button("hall", "返回大厅")}
      </div>`;
  }

  panel.innerHTML =
    "<section><small>" +
    g.hero.name +
    "　/　" +
    g.map.name +
    "</small><h2>" +
    title +
    "</h2>" +
    txt +
    "</section>";

  if (document.getElementById("saltVal"))
    el("saltVal").textContent = g.cfg.salt;

  g.choices.forEach((_, j) => bind("pick" + j, () => pick(j)));
  bind("stopLB", () => {
    g.autoBreak = false;
    modal();
  });
  for (const always of [false, true])
    bind(always ? "lbAuto" : "lbOnce", () => {
      if (performance.now() >= ready && g.randomBreak(always)) {
        tone(640);
        resume();
      }
    });
  bind("reroll", () => {
    if (g.rerollChoices()) {
      tone(520);
      banishMode = false;
      modal();
    }
  });
  bind("skip", () => {
    if (g.skipChoices()) {
      tone(380);
      resume();
    }
  });
  bind("banishMode", () => {
    banishMode = !banishMode;
    modal();
  });

  g.arcanaChoices.forEach((arcIdx, j) =>
    bind("arcPick" + j, () => {
      g.chooseArcana(arcIdx);
      tone(660);
      resume();
    }),
  );
  bind("arcReroll", () => {
    if (g.rerollArcanas()) {
      tone(520);
      modal();
    }
  });

  g.items.forEach((_, i) =>
    bind("swap" + i, () => {
      g.equip(i);
      resume();
    }),
  );
  bind("skipGear", () => {
    g.equip(-1);
    resume();
  });
  bind("chestStage", () => {
    clearChestTimers();
    panel
      .querySelectorAll(".chest-item")
      .forEach((el) => el.classList.add("revealed"));
    sfxChord([523.3, 659.3, 784.0], 0.2);
  });
  bind("qBgm", () => {
    bgmOn = !bgmOn;
    saveAudioPrefs();
    modal();
  });
  bind("qVfx", () => {
    vfxPrefs.opacity =
      vfxPrefs.opacity === 1 ? 0.6 : vfxPrefs.opacity === 0.6 ? 0.3 : 1;
    if (!testing) saveVfxPrefs();
    modal();
  });
  bind("qDmg", () => {
    vfxPrefs.dmgMode = ((vfxPrefs.dmgMode + 2) % 3) as 0 | 1 | 2;
    if (!testing) saveVfxPrefs();
    modal();
  });
  bind("accept", dismissChest);
  bind("go", () => {
    g.state = "play";
    resume();
  });
  bind("exit", () => {
    paused = false;
    g.evacuate();
    storageOK = persist(save);
    modal();
  });
  bind("again", start);
  bind("hall", home);
}

function pause() {
  if (r?.state === "play") {
    if (paused) resume();
    else {
      paused = true;
      modal();
    }
  }
}

el("pause").onclick = pause;
onblur = () => {
  if (!paused && r?.state === "play") pause();
};

onkeydown = (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (!r) return;
  if (r.state === "chest") {
    if (k === " " || k === "enter" || k === "escape") {
      e.preventDefault();
      dismissChest();
    }
    return;
  }
  if (k === " " || k === "escape") {
    e.preventDefault();
    pause();
  } else if (r.state === "upgrade") {
    if (k === "r") {
      if (r.rerollChoices()) {
        banishMode = false;
        modal();
      }
    } else pick(+k - 1);
  } else if (r.state === "arcana") {
    const idx = +k - 1;
    if (idx >= 0 && r.arcanaChoices[idx] !== undefined) {
      r.chooseArcana(r.arcanaChoices[idx]);
      resume();
    }
  } else {
    keys.add(k);
  }
};
onkeyup = (e) => keys.delete(e.key.toLowerCase());

c.onpointerdown = (e) => {
  if (!r || paused || r.state !== "play") return;
  c.setPointerCapture(e.pointerId);
  joy = [e.clientX, e.clientY, 0, 0, e.pointerId];
  const s = el("stick");
  s.hidden = false;
  s.style.left = e.clientX + "px";
  s.style.top = e.clientY + "px";
};

c.onpointermove = (e) => {
  if (!joy || joy[4] !== e.pointerId) return;
  joy[2] = (e.clientX - joy[0]) / 34;
  joy[3] = (e.clientY - joy[1]) / 34;
  const d = Math.max(1, Math.hypot(joy[2], joy[3]));
  el("knob").style.transform =
    "translate(" + (joy[2] * 30) / d + "px," + (joy[3] * 30) / d + "px)";
};

c.onlostpointercapture = c.onpointerup = () => {
  joy = null;
  el("stick").hidden = true;
  el("knob").style.transform = "none";
};

function timer() {
  const t = Math.floor(r?.time || 0);
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}

function frame(t: number) {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const x = joy ? joy[2] : key("d", "arrowright") - key("a", "arrowleft"),
    z = joy ? joy[3] : key("s", "arrowdown") - key("w", "arrowup");

  if (r && !paused && r.state === "play") {
    // Hit-pause scales the fixed-step accumulator so the whole simulation briefly
    // slows on impactful hits, then recovers in real time (see Run.hitStop).
    acc += dt * (r.diff & 2 ? 1.2 : 1) * (r.hitStop > 0 ? 0.12 : 1);
    let frameHurt = false,
      frameAtk = false,
      frameWeapon = "",
      frameCrit = false,
      framePickup = 0,
      frameBolt = false,
      frameBoss = false;

    while (acc >= 1 / 60) {
      const lastEffect = r.fx.at(-1);
      r.step(1 / 60, x, z);
      acc -= 1 / 60;
      if (r.events.hit) frameHurt = true;
      if (r.events.fire) frameAtk = true;
      if (r.events.weapon) frameWeapon = r.events.weapon;
      if (r.numbers.at(-1)?.crit) frameCrit = true;
      framePickup += r.events.pickup;
      if (lastEffect !== r.fx.at(-1) && r.fx.at(-1)?.type === "bolt")
        frameBolt = true;
      if (r.notice === 2.8) frameBoss = true;
      if (r.state !== "play") {
        modal();
        break;
      }
    }

    if (r.hitStop > 0) r.hitStop = Math.max(0, r.hitStop - dt);

    if (frameHurt) tone(110, 0.22, "sawtooth", 0.055, 0.5);
    else if (frameBoss) sfxChord([140, 175, 210], 0.35, "sawtooth");
    else if (frameBolt) tone(840, 0.12, "sawtooth", 0.028, 0.22);
    else if (frameAtk)
      sfxWeapon(frameWeapon || r.main, r.role === 1, frameCrit);
    if (framePickup > 0) sfxPickup();

    el("status").textContent =
      r.T +
      " 分钟  等级 " +
      r.lv +
      (innerWidth < innerHeight ? "\n☠ " : "  ☠ ") +
      r.score +
      "  ♦ " +
      Math.floor(r.coins);
    el("hp").style.width = (100 * Math.max(0, r.hp)) / r.max + "%";
    el("xp").style.width = 100 * Math.min(1, r.xp / r.need) + "%";
    el("time").textContent = timer();
    el("boss").hidden = !r.boss || r.boss.hp <= 0;
    el("help").hidden = true;

    if (r.state !== "play") banner.hidden = true;
    else if (r.notice > 0 && r.title) {
      banner.hidden = false;
      banner.textContent = r.title;
    } else {
      banner.hidden = true;
    }
  }

  render(r ? r.time : t / 1000, r, role, !!(x || z), map);
  requestAnimationFrame(frame);
}

panel.className = "modal";
panel.textContent = "正在载入烬夜地牢…";
readyAssets
  .then(() => {
    home();
    requestAnimationFrame(frame);
  })
  .catch((error) => {
    console.error("Game startup failed", error);
    panel.textContent = "启动失败，请刷新或重新打开游戏。";
  });
