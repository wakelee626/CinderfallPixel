import { build } from "esbuild";
import assert from "node:assert/strict";
import fs from "node:fs";
const bundle = await build({
  stdin: {
    contents: "export * from './src/data';export * from './src/game'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: "esm",
});
const { Run, fresh, arsenal } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
const save = fresh();
save.wins = [0, 1, 2, 3, 4];
save.times.fill(3600);
save.best.fill(1e6);
save.bestLevel = 999;
for (const k of Object.keys(save.stats)) save.stats[k] = 1e6;
function sample(w, lv, bonus = false) {
  const r = new Run(
    { role: 0, map: 0, diff: 0, arc: -1, salt: "arm-audit" },
    { ...save, sidearm: w.id },
  );
  assert.equal(r.sidearm, w);
  if (["selector", "familiar"].includes(w.spec.archetype)) {
    r.step(1 / 60, 0, 0);
    assert.equal(r.selector, w);
    const n = r.choices.length;
    r.choose(r.choices[n - 1]);
    assert.equal(r.state, "play");
    return { choices: n };
  }
  for (let i = 1; i < lv; i++) r.raise(w.id);
  if (bonus)
    Object.assign(r.level, {
      amount: 2,
      area: 3,
      duration: 3,
      haste: 3,
      luck: 3,
    });
  r.en = [];
  r.time = 20;
  r.hp -= 25;
  r.moving = true;
  r.hurtFlash = 0.25;
  const spawn = (x, z) => {
    const e = r.spawn("armor", 0, 0, "", -1, { x, z });
    e.hp = 1e7;
    return e;
  };
  for (let j = 0; j < 24; j++) {
    const d = 1.6 + 2.5 * Math.floor(j / 8);
    spawn(d * Math.cos((j * Math.PI) / 4), d * Math.sin((j * Math.PI) / 4));
  }
  r.index();
  r.drop(r, 3);
  r.stats.gold = 100;
  const before = r.hp;
  let hits = 0;
  const hit = r.hit.bind(r);
  r.hit = (e, d, id) => {
    if (id === w.id) hits++;
    return hit(e, d, id);
  };
  r.useArm(w);
  const b = r.ammo[0],
    q = r.arsenalCombat.fields;
  const result = {
    cd: +(r.armReady[w.id] - r.time).toFixed(3),
    shots: r.ammo.length,
    fields: q.length,
    pierce: b?.left,
    life: b?.life,
    healing: r.hp - before,
    shield: Number(r.shieldReady),
    removed: r.en.filter((e) => !e.hp).length,
  };
  for (let i = 0; i < 120; i++) {
    r.time += 1 / 60;
    if (i === 24) r.moving = false;
    r.arsenalCombat.update(1 / 60);
    r.bullets(1 / 60);
    assert(
      r.ammo.every((p) => Number.isFinite(p.x + p.z + p.damage + p.life)) &&
        r.en.every((e) => Number.isFinite(e.hp + e.x + e.z)),
      w.id,
    );
  }
  assert.equal(r.facingAngle, 0);
  assert(!r.facingLeft);
  assert(result.cd > 0);
  return { ...result, hits, frozen: r.stats.freeze };
}
const records = arsenal.map((w) => ({
  id: w.id,
  lv1: sample(w, 1),
  max: sample(w, w.maxLevel),
  boost: sample(w, w.maxLevel, true),
}));
if (process.argv[2] === "--json") console.log(JSON.stringify(records));
else {
  const ref = JSON.parse(fs.readFileSync("scripts/arm-review.json", "utf8"));
  const summary = (p) =>
    p.choices
      ? "候选 " + p.choices
      : [p.shots, p.fields, p.hits, p.cd].join("/");
  assert.equal(records.length, 190);
  const values = (p) =>
    [
      p.choices,
      p.shots,
      p.fields,
      p.hits,
      p.cd,
      p.pierce,
      p.life,
      p.healing,
      p.shield,
      p.removed,
      p.frozen,
    ].map((n) => n ?? null);
  const changed = (index) =>
    records.filter(({ id, lv1, max, boost }) =>
      [lv1, max, boost].some((p, j) =>
        values(p).some(
          (n, k) =>
            (index === undefined || index === k) &&
            n !== ref[id].baseline[j][k],
        ),
      ),
    ).length;
  const rows = records.map(({ id, lv1, max, boost }, i) => {
    const w = arsenal[i],
      e = ref[id];
    assert(e?.gap, id);
    const source = e.alternate
      ? "[资料](https://runandretry.com/vampire-survivors/weapons/" +
        e.slug +
        "/)"
      : "[资料](https://justgameguides.com/game/vampire-survivors/weapons/" +
        e.slug +
        ")";
    const changes =
      [
        w.spec.recast && "冷却",
        ...Object.entries({
          amount: "数量",
          pierce: "穿透",
          area: "范围",
          speed: "速度",
          duration: "持续",
        })
          .filter(([k]) => w.spec.growth?.[k])
          .map(([, v]) => v),
        w.spec.addAmount && "数量加成",
        w.spec.noDuration && "忽略持续",
        w.spec.noSpeed && "忽略弹速",
      ]
        .filter(Boolean)
        .join("、") || "机制复核";
    return (
      "| " +
      [
        i + 1,
        w.name,
        w.spec.text,
        changes,
        summary(e.before),
        summary(lv1),
        summary(max),
        summary(boost),
        e.gap,
        source,
      ].join(" | ") +
      " |"
    );
  });
  fs.writeFileSync(
    "docs/ARM-AUDIT.md",
    [
      "# 图鉴武器逐件实测",
      "",
      "本轮 190 件共 570 组，10 个选择器重复验证打开与领取。" +
        changed() +
        " 件至少一档的观测值变化。" +
        changed(4) +
        " 件的间隔、" +
        changed(1) +
        " 件的弹体数、" +
        changed(5) +
        " 件的首发穿透数和 " +
        changed(2) +
        " 件的区域或随从数有变化，分类有重叠。固定阵列无法覆盖贴边水雷，单元测试另验证边缘命中与中央目标未受伤。",
      "",
      "仍需区分的规则包括本作任务保护、专属池可临时试用未解锁成员、特殊宝箱来源、使魔复归和闪悟时序的本作适配，以及毒伤复用灼烧。翡翠迁跃依需求始终不掉经验，公开资料描述为概率保留经验。",
      "",
      "运行 `node scripts/audit-arms.mjs` 重建此表。每次只释放一件图鉴武器，固定种子，24 个高血量静止目标分布在三圈。观察 120 个 60 Hz 模拟步，开始移动，0.4 秒后停下。最后一档在满级基础上增加数量、范围、持续、速度与幸运。选择器以测试存档打开列表并领取末项。",
      "",
      "数字依次是释放瞬间的弹体数 / 区域及随从数 / 两秒内本武器调用命中的次数 / 下次尝试间隔（秒）。修正前一列取自本次修改前的一级实测。零命中可能来自方向、延迟、功能型效果或目标分布。计数不等同于伤害、独立目标数或原版实机测量。",
      "",
      "复核项列出配置中有记录的属性，部分招式仍有单独的换算或覆盖规则。外部资料用于核对可见数值、等级节点或机制说明，部分页面仅能取得搜索摘要。剩余差异列含尚未核实的细节。所有条目沿用本作战场、伤害系统与资源，未进行原版客户端逐帧比对。",
      "",
      "|序号|武器|本作规则|复核项|修正前一级|一级|满级|满级加成|剩余差异或待核项目|依据|",
      "|---:|---|---|---|---|---|---|---|---|---|",
      ...rows,
      "",
    ].join("\n"),
  );
  console.log("Compared", rows.length, "weapons");
}
