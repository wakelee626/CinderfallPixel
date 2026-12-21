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
  gear,
  arcs,
  ach,
  skillName,
  skillIconIndex,
  P,
  W,
  U,
  readSave,
  persist,
  powerupPrice,
  buy,
  refundPowerups,
  toggleSeal,
} from "./data";
import {
  render,
  readyAssets,
  skillIconUrl,
  itemIconUrl,
  getChestImageUrl,
} from "./art";

const el = (id: string) => document.getElementById(id)!;

let save = readSave(),
  role = 0,
  map = 0,
  arc = -1,
  diff = 0,
  limitBreak = true,
  inverse = false,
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
  sound = true;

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
    const o = ac.createOscillator(),
      v = ac.createGain(),
      t = ac.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(
      Math.max(40, freq * endScale),
      t + dur,
    );
    v.gain.setValueAtTime(gainPeak, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(v).connect(ac.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {}
}

function sfxAttack(isRanger: boolean, isCrit: boolean) {
  if (isCrit) {
    tone(isRanger ? 780 : 520, 0.08, "square", 0.032, 1.35);
    return;
  }
  tone(isRanger ? 360 : 175, 0.09, "triangle", 0.04, 0.35);
}

function sfxPickup() {
  const now = performance.now();
  pickupCombo = now - lastPickupAt < 380 ? Math.min(10, pickupCombo + 1) : 0;
  lastPickupAt = now;
  const base = 520 * Math.pow(1.06, pickupCombo);
  tone(base, 0.06, "sine", 0.028, 1.18);
}

function sfxChord(
  notes: number[],
  dur = 0.22,
  type: OscillatorType = "triangle",
) {
  notes.forEach((n, idx) => tone(n, dur, type, 0.036, 0.92, idx * 0.065));
}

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
  for (let i = 0; i < max; i++)
    out += `<i class="${i < cur ? "on" : ""}"></i>`;
  return out + "</span>";
}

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
  const hpTotal =
    h.hp + (save.bought[0] || 0) * 10 + (save.legacy[0] || 0) * 15;
  const arcLabel =
    arc >= 0 && arcs[arc] ? `${arcs[arc][0]} · ${arcs[arc][1]}` : "未选奥术";

  panel.innerHTML = `<section class="lobby">
    <div class="top-meta">
      <span class="badge-ver">◆ CINDERFALL · V2.0 像素重制版</span>
      <span class="wallet-pill">🪙 ${save.coins} 金 · 🏆 ${save.wins.length}/5 征服 · ⚔ ${unlockedHeroCount}/${roles.length} 职业</span>
    </div>
    <h1>烬夜<span>地牢</span></h1>
    <div class="pair">
      ${button("heroes", `${iconImg(startWIco, "btn-ico")} <span>${h.name}</span> <em class="caret">⌄</em>`, false, "pick-pill")}
      ${button("maps", `<span>🗺 ${m.name}</span> <em class="caret">⌄</em>`, false, "pick-pill")}
    </div>
    <div class="hero-brief">
      <div class="brief-row">
        <div class="brief-skill">${iconImg(startWIco, "brief-ico")}<div><b>${startWName}</b><small>${startWDef ? `进化 → ${startWDef.evolveInto}` : "隐藏全随机武器"}</small></div></div>
        <div class="brief-skill">${iconImg(startPIco, "brief-ico")}<div><b>${startPName}</b><small>起始被动</small></div></div>
      </div>
      <p class="brief-trait">✦ 专属特性：${h.passive}</p>
      <div class="stat-chips">
        <span>❤ 生命 ${hpTotal}</span>
        <span>⚡ 移速 ${h.speed}</span>
        <span>☠ 最佳击杀 ${save.best[map]}</span>
        <span>🔮 ${arcLabel}</span>
      </div>
    </div>
    <div class="actions">
      ${button("start", "开始生存　➤", false, "primary")}
      ${button(
        "setup",
        (arc >= 0 && arcs[arc] ? `奥术 ${arcs[arc][0]}` : "出征设置") +
          (inverse ? " · 逆转" : "") +
          (limitBreak ? " · 突破" : "") +
          (diff ? " · 难度+" : "") +
          (salt ? " · 固定盐" : ""),
      )}
    </div>
    <div class="actions sub-nav">
      ${button("shop", `强化商店 · ${save.coins} 金`)}
      ${button("book", "进化与合成图鉴")}
      ${button("ach", "远征成就")}
    </div>
    <footer>${
      !storageOK
        ? "存档写入失败，当前进度仅在此页面保留。"
        : "WASD / 方向键 / 触屏拖动控制移动与朝向 · 面向即攻击（无自动转向） · 宝箱进化超武与合成"
    }</footer>
  </section>`;

  bind("start", start);
  bind("heroes", () => list("role"));
  bind("maps", () => list("map"));
  bind("shop", shop);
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
              `<div class="slot-head">${iconImg(ico, "slot-ico")}<div><b>${h.name}</b><small>${wName} · ${pName}</small></div></div>` +
                `<p>${h.passive}<br>${
                  ok
                    ? `生命 ${h.hp} · 移速 ${h.speed}`
                    : `🔒 ${db.unlocks[i] || "达成成就解锁"}`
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
                `<p>半径 ${m.mapRadius} · 上限 ${m.entityCap} · 奥术波 5:00/10:00<br>${
                  ok
                    ? `${save.wins.includes(i) ? "🏆 已征服" : "✦ 已开放"} · 最佳 ${Math.floor(save.times[i])} 秒`
                    : `🔒 ${m.unlock} 或商店提前解锁`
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
      else map = i;
      home();
    }),
  );
}

function shop() {
  const top = panel.querySelector("section")?.scrollTop || 0;
  const totalRanks = save.bought.reduce((a, b) => a + b, 0);
  page(
    `强化商店 · 🪙 ${save.coins} 金`,
    `<div class="shop-bar">
      <span>永久强化（维基递进定价，已购 ${totalRanks} 级）</span>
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
      `</div><h3>地图提前解锁</h3><div class="catalog">` +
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
      "</div><p>征服前一张地图也可免费开放下一张地图。强化随时可全额退款重配。</p>",
  );
  panel.querySelector("section")!.scrollTop = top;
  for (let i = 0; i < POWERUP_COUNT + maps.length - 1; i++)
    bind("buy" + i, () => {
      if (buy(save, i)) {
        storageOK = persist(save);
        tone(540);
        shop();
      }
    });
  bind("refund", () => {
    const refunded = refundPowerups(save);
    if (refunded > 0) {
      storageOK = persist(save);
      sfxChord([420, 560]);
      shop();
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

function book() {
  const top = panel.querySelector("section")?.scrollTop || 0;
  const dropLegend = [
    [itemIconUrl(0), "蓝魂晶石", "基础经验宝石"],
    [itemIconUrl(1), "金魂晶石", "高额经验宝石"],
    [itemIconUrl(2), "猩红巨晶", "满 400 颗自动聚合，零损失爆发升级"],
    [itemIconUrl(3), "猩红血石", "恢复 25 生命"],
    [itemIconUrl(5), "金币袋", "+25 金币（吃贪婪加成）"],
    [itemIconUrl(6), "贪婪之戒", "吸附全图经验与金币"],
    [itemIconUrl(7), "时滞之钟", "冻结全场敌人 3.5 秒"],
    [itemIconUrl(10), "灰烬鸡腿", "恢复 40 生命 + 1s 无敌"],
    [itemIconUrl(11), "净化圣物", "圣光清屏常规敌人"],
    [itemIconUrl(12), "幸运四叶草", "本局幸运 +10%"],
    [itemIconUrl(13), "烈焰魔椒", "4 秒面朝喷火狂潮"],
    [itemIconUrl(14), "秘宝宝箱", "进化超武 / 二阶合成 / 奇迹赠礼"],
    [itemIconUrl(15), "奥术宝箱", "选择灰烬奥术（每局 3–4 张）"],
  ];
  page(
    `进化图鉴与封印（已封印 ${save.sealed.length}/${MAX_SEALS}）`,
    `<p class="codex-note"><b>Vampire Survivors 全量规则：</b>武器 <b>Lv.8 + 持有对应被动 + 秘宝宝箱</b> → 超武进化并重置冷却；对应超武 → <b>二阶合成（Union）</b>释放武器槽；<b>5 连奇迹宝箱</b>可额外获赠无视槽位上限的<b>赠礼武器</b>；拥有任意二阶合成 + 灰烬魔盒 Lv.9（或全境之王 Lv.25）自动触发<b>灰烬神化变身（Morph）</b>！点击下方条目可永久<b>封印（Seal）</b>不希望出现在升级池的武器/被动。</p>
    <h3>✦ 二阶合成 · Union（4 组）</h3>
    <div class="recipe-grid">` +
      unions
        .map((u) => {
          const wa = W[u.a],
            wb = W[u.b];
          return `<div class="recipe-card union-card">
            <div class="eq-row">
              ${iconImg(wa.evoIcon, "eq-ico")}<b>+</b>${iconImg(wb.evoIcon, "eq-ico")}<b>=</b>${iconImg(u.icon, "eq-ico evo-ring")}
            </div>
            <div class="eq-names">${wa.evolveInto} + ${wb.evolveInto} → <strong>${u.name}</strong></div>
            <p>${u.effect}</p>
          </div>`;
        })
        .join("") +
      `</div><h3>⚔ 基础武器超武进化（16 组 · 点击可封印）</h3><div class="recipe-grid">` +
      weapons
        .map((w) => {
          const pas = P[w.evolveWith];
          const sealed = save.sealed.includes(w.id);
          return `<div class="recipe-card ${sealed ? "sealed-card" : ""}">
            <div class="eq-row">
              ${iconImg(w.icon, "eq-ico")}<b>+</b>${iconImg(pas.icon, "eq-ico")}<b>=</b>${iconImg(w.evoIcon, "eq-ico evo-ring")}
              <span class="elem-pill">${ELEM_LABEL[w.element] || w.element}</span>
              ${button("seal_" + w.id, sealed ? "已封印" : "封印", !sealed && save.sealed.length >= MAX_SEALS, "seal-btn" + (sealed ? " selected" : ""))}
            </div>
            <div class="eq-names">${w.name} + ${pas.name} → <strong>${w.evolveInto}</strong></div>
            <p>${w.evolveEffect}</p>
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
      `</div><h3>💎 战场与光源掉落物图鉴（13 种）</h3><div class="drop-grid">` +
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
        .map(([n, d]) => `<div class="entry"><span>${n}</span>　${d}</div>`)
        .join(""),
  );
  panel.querySelector("section")!.scrollTop = top;
  for (const id of [...weapons.map((w) => w.id), ...passives.map((p) => p.id)]) {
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
    <h3>遗物模式开关（Vampire Survivors）</h3>
    <div class="catalog" style="margin-bottom:8px">
      ${button(
        "modeLB",
        `<b>✦ 超武突破 · Limit Break</b><p>全部槽位满级后，超武与二阶合成武器继续吃经验无限成长（伤害/范围/冷却/弹道）</p>`,
        false,
        limitBreak ? "selected" : "",
      )}
      ${button(
        "modeInv",
        `<b>☾ 镜像逆转 · Inverse</b><p>敌血 ×2 且逐分钟强化，但金币 +200%、幸运 +10%、额外 12:00 奥术守卫</p>`,
        false,
        inverse ? "selected" : "",
      )}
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
      button("arc-1", "不携带奥术<p>仅靠局内 5:00 / 10:00 奥术宝箱获取</p>", false, arc < 0 ? "selected" : "") +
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
    el("modeInv").classList.toggle("selected", inverse);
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

function start() {
  r = new Run(
    {
      role,
      map,
      arc,
      diff,
      limitBreak,
      inverse,
      salt: salt || String(Date.now()),
    },
    save,
  );
  hud.hidden = false;
  document.body.classList.add("field");
  el("boss").hidden = true;
  el("boss").firstChild!.textContent = maps[map].boss;
  sfxChord([245, 330, 440]);
  resume();
}

function resume() {
  reset();
  paused = false;
  banishMode = false;
  panel.className = "hidden";
  panel.innerHTML = "";
  banner.hidden = true;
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
    title = banishMode
      ? `等级 ${g.lv} · 点击一项永久放逐`
      : `等级 ${g.lv} · 选择一项强化`;
    txt =
      '<div class="vs-choices">' +
      g.choices
        .map((id, j) => {
          const isLB = id.startsWith("lb:");
          const baseId = isLB ? id.slice(3) : id;
          const w = W[baseId],
            u = U[baseId],
            p = P[baseId],
            n = g.n(baseId);
          const lbLv = g.lbBonus[baseId]?.lv || 0;
          const nextLbEff =
            ["弹道 +1", "伤害 +15%", "范围 +10%", "冷却 −6%"][(lbLv + 1) % 4];
          const name = isLB
            ? `${u ? u.name : w?.evolveInto || skillName(baseId)} · 极限突破`
            : id === "heal"
              ? "圣泉回血 +60"
              : id === "gold"
                ? "金币袋 +25"
                : skillName(id);
          const tag = isLB
            ? `✦ LIMIT BREAK +${lbLv + 1}`
            : w
              ? n
                ? `武器 Lv.${n} → Lv.${n + 1}`
                : "NEW! 武器"
              : p
                ? n
                  ? `被动 Lv.${n} → Lv.${n + 1}`
                  : "NEW! 被动"
                : "补给";
          const elem =
            w || u
              ? `<span class="elem-pill">${ELEM_LABEL[(u || w).element] || ""}</span>`
              : "";
          const recipe =
            !isLB && w
              ? `<div class="evo-hint">进化配对：${skillName(w.evolveWith)} ${g.n(w.evolveWith) > 0 ? "✓ 已持有" : "○ 未持有"} → ${w.evolveInto}</div>`
              : "";
          const desc = isLB
            ? `突破武器等级上限：本次获得【${nextLbEff}】并立即重置冷却！`
            : w
              ? w.formula
              : p
                ? p.perLevel
                : "即时恢复生命或获取金币。";
          return button(
            "pick" + j,
            `<div class="vs-card-inner">
              ${iconImg(skillIconIndex(baseId, isLB || g.evo.has(baseId) || g.unions.has(baseId)), "up-ico")}
              <div class="vs-card-body">
                <div class="vs-card-top">
                  <span class="up-tag ${isLB || (n === 0 && (w || p)) ? "new-tag" : ""}">[${j + 1}] ${tag}</span>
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
      <div class="upgrade-tools">
        ${button("reroll", `🎲 重随 (${g.rerolls})`, g.rerolls <= 0, "mini-btn")}
        ${button("skip", `⏭ 跳过 (${g.skips})`, g.skips <= 0, "mini-btn")}
        ${button("banishMode", banishMode ? "取消放逐" : `🚫 放逐 (${g.banishes})`, !banishMode && g.banishes <= 0, banishMode ? "mini-btn selected" : "mini-btn")}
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
      "<p>" +
      gear[g.pending][1] +
      "</p><div class='catalog'>" +
      g.items.map((k, i) => button("swap" + i, `替换 ${gear[k][0]}<p>${gear[k][1]}</p>`)).join("") +
      "</div>" +
      button("skipGear", "放弃新装备", false, "mini-btn");
  } else if (g.state === "chest") {
    const hasMajor = g.chestRewards.some(
      (x) => x.kind === "union" || x.kind === "evo",
    );
    title =
      g.chestRewards.length >= 5
        ? "✦ 秘宝五连爆 · 奇迹宝箱 ✦"
        : hasMajor
          ? "✦ 超武觉醒 · 秘宝宝箱 ✦"
          : `秘宝宝箱（${g.chestRewards.length} 项战利品）`;
    txt = `<div class="chest-stage">
        <img class="chest-art" src="${getChestImageUrl()}" alt="宝箱" />
        <div class="chest-list">
          ${g.chestRewards
            .map(
              (item) => `<div class="chest-item ${item.kind}">
              ${iconImg(item.icon, "up-ico")}
              <div><b>${item.name}</b><p>${item.desc}</p></div>
            </div>`,
            )
            .join("")}
        </div>
      </div>` + button("accept", "全部收下", false, "primary");
    sfxChord(hasMajor ? [392, 523, 659, 784] : [440, 554, 659]);
  } else if (g.state === "conquered" || paused) {
    const st = g.getStats();
    title = g.state === "conquered" ? "🏆 已征服 · " + g.map.name : "战斗暂停";
    const activeW = [
      ...Object.keys(g.level).filter((k) => W[k] && !g.merged.has(k)),
      ...Array.from(g.unions),
    ];
    const activeP = Object.keys(g.level).filter((k) => !!P[k]);

    // Milky Way Mini-Map (SVG radar showing stage passives, chests, relics, red gems & bosses)
    const mapPt = (px: number, pz: number) => ({
      mx: (70 + (px / g.radius) * 58).toFixed(1),
      my: (70 + (pz / g.radius) * 58).toFixed(1),
    });
    const pDot = mapPt(g.x, g.z);
    const svgMarkers = [
      ...g.stageItems
        .filter((si) => !si.taken)
        .map((si) => {
          const pt = mapPt(si.x, si.z);
          const isYellow = ["silverRing", "goldRing", "metaglioL", "metaglioR"].includes(si.id);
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
        .filter((e) => e.tag === "relic" || e.kind === 3 || e.tag === "arcanaBoss")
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
        <span>LV ${g.lv}</span>
        <span>☠ ${g.score}</span>
        <span>🪙 ${Math.floor(g.coins)}</span>
        <span>❤ ${Math.ceil(g.hp)}/${Math.ceil(g.max)}</span>
        ${g.cfg.inverse ? '<span class="inv-badge">☾ 逆转</span>' : ""}
        ${g.cfg.limitBreak ? '<span class="lb-badge">✦ 突破</span>' : ""}
      </div>
      <div class="pause-layout">
        <div class="vs-stats-grid">
          <div>伤害 <b>${st.might}%</b></div>
          <div>范围 <b>${st.area}%</b></div>
          <div>弹速 <b>${st.projSpeed}%</b></div>
          <div>弹道 <b>+${st.amount}</b></div>
          <div>持续 <b>${st.duration}%</b></div>
          <div>冷却 <b>-${st.cooldown}%</b></div>
          <div>拾取 <b>${st.magnet}</b></div>
          <div>幸运 <b>+${st.luck}%</b></div>
          <div>护甲 <b>${st.armor}</b></div>
          <div>回血 <b>${st.recovery}/s</b></div>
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
            <circle cx="70" cy="70" r="62" fill="#110e17" stroke="${g.cfg.inverse ? "#b96aff" : "#a8804c"}" stroke-width="1.5"/>
            <line x1="70" y1="8" x2="70" y2="132" stroke="#ffffff14" stroke-width="1"/>
            <line x1="8" y1="70" x2="132" y2="70" stroke="#ffffff14" stroke-width="1"/>
            ${svgMarkers}
            <circle cx="${pDot.mx}" cy="${pDot.my}" r="4" fill="#ffffff" stroke="#ff9c3b" stroke-width="1.5"/>
          </svg>
          <div class="minimap-legend">
            <span><i style="background:#5cf29c"></i>地面被动：${untakenPassives || "已全部拾取"}</span>
            <span><i style="background:#63f5ff"></i>古棺 <i style="background:#ffd95e"></i>宝箱 <i style="background:#c87dff"></i>奥术 <i style="background:#ff4066"></i>红晶</span>
          </div>
        </div>
      </div>
      <div class="build-row">
        ${activeW
          .map(
            (k) =>
              `<span class="build-pill ${g.unions.has(k) ? "union-p" : g.evo.has(k) ? "evo-p" : ""}">${iconImg(skillIconIndex(k, g.evo.has(k) || g.unions.has(k)), "tiny-ico")} ${
                g.unions.has(k)
                  ? U[k].name
                  : g.evo.has(k)
                    ? W[k].evolveInto
                    : `${skillName(k)} ${g.n(k)}`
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
      <p class="pause-meta">奥术：${
        g.arcanas.length
          ? g.arcanas.map((i) => `${arcs[i][0]}·${arcs[i][1]}`).join(" / ")
          : "暂无"
      }　|　装备：${
        g.items.map((i) => gear[i][0]).join(" · ") || "暂无"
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
      g.state === "lost" ? "英雄陨落" : g.conquered ? "🏆 征服胜利" : "安全撤离";
    txt = `<div class="pause-summary">
        <span>⏱ ${timer()}</span>
        <span>☠ 击杀 ${g.score}</span>
        <span>⚡ 最高连击 ${g.maxCombo}</span>
        <span>LV ${g.lv}</span>
      </div>
      <p>本局金币 <b>+${g.stats.gold}</b> · 金币钱包 <b>${save.coins}</b> · 超武进化 <b>${g.evo.size}</b> · 二阶合成 <b>${g.unions.size}</b></p>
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
    acc += dt * (r.diff & 2 ? 1.2 : 1);
    let frameHurt = false,
      frameAtk = false,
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

    if (frameHurt) tone(110, 0.22, "sawtooth", 0.055, 0.5);
    else if (frameBoss) sfxChord([140, 175, 210], 0.35, "sawtooth");
    else if (frameBolt) tone(840, 0.12, "sawtooth", 0.028, 0.22);
    else if (frameAtk) sfxAttack(r.role === 1, frameCrit);
    if (framePickup > 0) sfxPickup();

    el("status").textContent =
      "T" +
      r.T +
      "  LV " +
      r.lv +
      "  ☠ " +
      r.score +
      "  ♦ " +
      Math.floor(r.coins);
    el("hp").style.width = (100 * Math.max(0, r.hp)) / r.max + "%";
    el("xp").style.width = 100 * Math.min(1, r.xp / r.need) + "%";
    el("time").textContent = timer();
    el("boss").hidden = !r.boss || r.conquered;
    if (r.boss)
      el("bossHP").style.width =
        (100 * Math.max(0, r.boss.hp)) / r.boss.maxHp + "%";
    el("help").hidden = true;

    if (r.state !== "play") banner.hidden = true;
    else if (r.notice > 0 && r.title) {
      banner.hidden = false;
      banner.textContent = r.title;
    } else {
      banner.hidden = true;
    }
  }

  render(r ? r.time : t / 1000, r, role, !!(x || z));
  requestAnimationFrame(frame);
}

panel.className = "modal";
panel.textContent = "正在载入烬夜地牢…";
readyAssets
  .then(() => {
    home();
    requestAnimationFrame(frame);
  })
  .catch(() => {
    panel.textContent = "素材读取失败，请重新打开完整离线包。";
  });
