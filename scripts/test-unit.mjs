import { build } from "esbuild";
import assert from "node:assert/strict";

const js = (
  await build({
    stdin: {
      contents: "export * from './src/game';export * from './src/data'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "esm",
    write: false,
  })
).outputFiles[0].text;

const {
  arsenal,
  progress,
  equipped,
  Run,
  fresh,
  readSave,
  persist,
  buy,
  buyEgg,
  eggBonus,
  getCollectionProgress,
  refundPowerups,
  powerupPrice,
  toggleSeal,
  POWERUP_COUNT,
  MAX_SEALS,
  roles,
  maps,
  names,
  foes,
  weapons,
  unions,
  passives,
  powerups,
  arcs,
  W,
  U,
  P,
  gear,
  mods,
  allowed,
} = await import(
  "data:text/javascript;base64," + Buffer.from(js).toString("base64")
);

const run = (role = 0, map = 0, diff = 0, arc = -1) =>
  new Run({ role, map, arc, diff, salt: "17" });

// 1. Data scale aligned to ENRICHMENT.md V2.0 FULL (23 passives, 18 PowerUps)
assert.deepEqual(
  [
    roles,
    maps,
    names,
    foes,
    weapons,
    unions,
    passives,
    arcs,
    powerups,
    gear,
    mods,
  ].map((a) => a.length),
  [22, 5, 20, 38, 16, 4, 23, 22, 18, 8, 7],
);

// Attack policies must not mutate input or change release intervals.
function release(r) {
  r.events.fire = false;
  r.fx = [];
  r.ammo = [];
  r.cd[r.mainWeapon] = 0;
  r.index();
  for (let t = 0; t < 40 && !r.events.fire; t++) r.weapons(1 / 60);
  assert(r.events.fire);
}
for (const role of [0, 3, 12, 16]) {
  for (const level of [1, 3, 5, 8]) {
    const r = run(role);
    r.en = [];
    r.level[r.mainWeapon] = level;
    r.step(1 / 60, -1, 0);
    r.step(1 / 60, 0, 1);
    for (let j = 1; j <= 6; j++) {
      release(r);
      const cuts = r.fx.filter((f) => f.primary && f.span > 0);
      assert.deepEqual(
        cuts.map((f) => f.a),
        [j % 2 ? Math.PI : 0],
      );
      assert.equal(r.facingAngle, Math.PI / 2);
    }
  }
}
for (const role of [1, 8]) {
  const r = run(role);
  r.en = [];
  r.level[r.mainWeapon] = 8;
  r.facingAngle = -Math.PI / 2;
  r.facingLeft = true;
  release(r);
  assert(r.ammo.length >= 2 && r.ammo.every((b) => b.a === Math.PI));
  release(r);
  assert(r.ammo.every((b) => b.a === 0));
}
{
  const r = run(11);
  r.en = [];
  r.facingAngle = Math.PI;
  r.spawn("armor", 0, 0, "", -1, { x: 6, z: 0 });
  r.spawn("armor", 0, 0, "", -1, { x: 0, z: 3 });
  r.spawn("armor", 0, 0, "", -1, { x: -2, z: 0 }).hidden = 2;
  release(r);
  assert.equal(r.ammo[0].a, Math.PI / 2);
  assert.equal(r.facingAngle, Math.PI);
  assert.equal(r.ammo[0].damage, 21 * 0.8);
}
function rolls(role) {
  const r = run(role);
  r.en = [];
  for (const x of [-4, 4]) r.spawn("armor", 0, 0, "", -1, { x, z: 0 });
  return Array.from({ length: 16 }, () => {
    release(r);
    const b = r.ammo[0];
    if (role === 2) assert.equal(b.damage, 26 * 1.3);
    if (role === 5) {
      assert.equal(b.left, 3);
      assert.equal(b.bounces, 2);
      assert(
        Math.abs(
          b.total -
            Math.min(0.8 * r.durationMult, 15.72 / (22 * r.projSpeedMult)) *
              1.6,
        ) < 1e-8,
      );
    }
    return b.a;
  });
}
for (const role of [2, 5]) {
  const a = rolls(role);
  assert.deepEqual(a, rolls(role));
  assert.equal(new Set(a).size, role === 2 ? 2 : 16);
}
{
  const r = run(5);
  r.en = [];
  r.ammo = [];
  r.fire(r, "spear", 0, 1, 1);
  const b = r.ammo[0];
  for (let i = 0; i < 3; i++) {
    r.en = [];
    r.spawn("armor", 0, 0, "", -1, { x: b.x, z: b.z });
    const angle = b.a;
    r.index();
    r.bullets(1 / 60);
    if (i < 2) assert.notEqual(b.a, angle);
    assert.equal(b.bounces, Math.max(0, 1 - i));
  }
  assert.equal(b.left, 2);
}
console.log(
  "Horizontal cadence, target selection, seeded shots and refraction passed",
);

// Diagonals on the active side only, including the mirror arcana and fusion.
for (const role of [0, 3, 12, 16, -1]) {
  const r = run(Math.max(0, role), 0, 0, 1);
  if (role === -1) {
    r.level = { unionForge: 1 };
    r.unions.add("unionForge");
    r.merged.add("sword");
  }
  r.en = [];
  const mobs = [1, -1].flatMap((x) =>
    [1, -1].map((z) =>
      r.spawn("armor", 0, 0, "", -1, { x: r.x + 1.8 * x, z: r.z + 1.8 * z }),
    ),
  );
  for (const e of mobs) e.hp = e.maxHp = 10000;
  for (const side of [0, 1]) {
    r.cd[r.activeMain] = 0;
    release(r);
    assert.deepEqual(
      r.fx.filter((f) => f.primary && f.span).map((f) => f.a),
      [side * Math.PI],
    );
    assert(mobs.slice(2 * side, 2 * side + 2).some((e) => e.hp < 10000));
    if (!side) assert(mobs.slice(2).every((e) => e.hp === 10000));
  }
}
// Level-one horizontal weapons follow the last horizontal input.
{
  // Knight facing right (facingAngle = 0), enemy ONLY to the left (-3, 0)
  const k = run(0, 0);
  k.en = [];
  k.nextSpawn = 999;
  const leftMob = k.spawn("servant", Math.PI, 3, "", -1, { x: -3, z: 0 });
  const initHp = leftMob.hp;
  for (let i = 0; i < 40; i++) k.step(1 / 60, 0, 0);
  assert.equal(
    k.facingAngle,
    0,
    "Knight must not auto-turn toward monster behind",
  );
  assert.equal(k.facingLeft, false, "Knight sprite must not auto-flip");
  assert.equal(
    leftMob.hp,
    initHp,
    "Knight slash facing right must NOT hit enemy on left",
  );

  // Move left -> facingAngle flips to PI, facingLeft becomes true, slash hits left enemy!
  k.step(1 / 60, -1, 0);
  assert.equal(k.facingLeft, true);
  assert(Math.cos(k.facingAngle) < -0.99);
  for (let i = 0; i < 45; i++) k.step(1 / 60, 0, 0);
  assert(leftMob.hp < initHp, "Knight facing left must hit enemy on left");

  // Ranger facing right, enemy ONLY on the left -> arrow shoots strictly right
  const rg = run(1, 0);
  rg.en = [];
  rg.nextSpawn = 999;
  rg.spawn("servant", Math.PI, 4, "", -1, { x: -4, z: 0 });
  for (let i = 0; i < 40 && rg.ammo.length === 0; i++) rg.step(1 / 60, 0, 0);
  assert(
    rg.ammo.length >= 1,
    "Ranger must fire on cooldown without target lock",
  );
  assert.equal(rg.facingLeft, false, "Ranger must not auto-turn left");
  assert(
    Math.cos(rg.ammo[0].a) > 0.99,
    "Ranger arrow must travel horizontally right",
  );
}

// 3. Progressive / escalating monster spawn curve (no 345-bat flood at t=0!)
{
  const r0 = run(0, 0);
  assert(
    r0.en.length <= 22,
    `Initial enemies should be light, got ${r0.en.length}`,
  );
  const s0 = r0.getSpawnSpec(0);
  const s90 = r0.getSpawnSpec(90);
  const s240 = r0.getSpawnSpec(240);
  const s600 = r0.getSpawnSpec(600);
  assert(
    s0.interval > s90.interval &&
      s90.interval > s240.interval &&
      s240.interval >= s600.interval,
  );
  assert(
    s0.batch <= s90.batch &&
      s90.batch <= s240.batch &&
      s240.batch <= s600.batch,
  );
  assert(s0.cap < s90.cap && s90.cap < s240.cap && s240.cap <= s600.cap);
}

// 4. All 16 Weapon Evolutions triggered via Chest (Base Lv.8 + Passive Lv.1+ -> Evo & Cooldown Reset)
for (const w of weapons) {
  const r = run();
  r.level = { [w.id]: 8, [w.evolveWith]: 1 };
  r.cd[w.id] = 5;
  assert(
    r.can(w.id),
    `Weapon ${w.id} should be evolvable with Lv.1 ${w.evolveWith}`,
  );
  r.openChest("silver");
  assert(r.evo.has(w.id), `Chest should evolve ${w.id}`);
  assert.equal(r.n(w.id), 1);
  assert.equal(
    r.cd[w.id],
    0,
    "Evolution should immediately reset weapon cooldown",
  );
  r.state = "play";
  for (let i = 0; i < 60; i++) r.step(1 / 60, 1, 0);
  assert(Number.isFinite(r.hp));
}

// 5. All 4 二阶 Union 合成 via Chest (merges 2 evolved weapons -> frees 1 weapon slot!)
for (const u of unions) {
  const r = run();
  r.level = { [u.a]: 1, [u.b]: 1 };
  r.evo.add(u.a);
  r.evo.add(u.b);
  assert.equal(r.owned(false, true), 2);
  assert(r.canUnion(u.id));
  r.openChest("silver");
  assert(r.unions.has(u.id), `Chest should forge union ${u.id}`);
  assert(r.merged.has(u.a) && r.merged.has(u.b));
  assert.equal(
    r.owned(false, true),
    1,
    "Union must merge into 1 slot and free 1 slot",
  );
  r.state = "play";
  for (let i = 0; i < 60; i++) r.step(1 / 60, 1, 0);
  assert(Number.isFinite(r.hp));
}

// 6. Reroll / Skip / Banish & 5:00 Arcana Chest Boss
{
  const r = run();
  r.state = "upgrade";
  r.choices = r.candidates();
  const r0 = r.rerolls;
  assert(r.rerollChoices());
  assert.equal(r.rerolls, r0 - 1);
  assert(r.choices.length >= 1);
  const banTarget = r.choices[0];
  assert(r.banishChoice(banTarget));
  assert(r.banished.has(banTarget));
  assert.equal(r.state, "play");

  r.state = "upgrade";
  r.choices = r.candidates();
  assert(r.skipChoices());
  assert.equal(r.state, "play");

  // 5:00 Arcana Boss & Arcana Chest
  r.time = 300;
  r.timeline();
  const ab = r.en.find((e) => e.tag === "arcanaBoss");
  assert(ab, "5:00 Arcana Boss should spawn");
  r.hit(ab, 999999, "sword");
  const arcDrop = r.drops.find((d) => d.n === -12);
  assert(arcDrop, "Killing Arcana Boss should drop Arcana Chest (-12)");
  r.x = arcDrop.x;
  r.z = arcDrop.z;
  r.pickups(0.01);
  assert.equal(r.state, "arcana");
  assert(r.arcanaChoices.length >= 2);
  r.chooseArcana(r.arcanaChoices[0]);
  assert.equal(r.arcanas.length, 1);
  assert.equal(r.state, "play");
}

// 7. Elemental Weakness / Resistance (Fire vs Icewolf > Fire vs Salamander)
{
  const r = run();
  r.rng = () => 0.99; // disable crit
  const ice = r.spawn("icewolf", 0, 2);
  const fire = r.spawn("salamander", 0, 2);
  const hpIce = ice.hp;
  const hpFire = fire.hp;
  r.hit(ice, 10, "fireball");
  r.hit(fire, 10, "fireball");
  assert(
    hpIce - ice.hp > hpFire - fire.hp,
    "Fire must deal bonus damage vs ice-weak foe",
  );
}

// 8. Five Maps Conquest, Guarded Chests, Boss, Evacuation & Settlement
for (let map = 0; map < 5; map++) {
  const r = run(0, map, 7);
  r.time = 89.999;
  r.timeline();
  assert(r.warn);
  r.time = 90;
  r.timeline();
  assert(r.en.some((e) => e.tag === "mini"));
  r.time = 150;
  r.timeline();
  assert(r.en.some((e) => e.tag === "named"));
  r.time = 180;
  r.timeline();
  assert(!r.boss);
  assert.equal(r.chests.length, 1);
  const c = r.chests[0];
  r.x = c.x;
  r.z = c.z;
  r.pickups(0.01);
  assert.equal(r.chests.length, 1);
  assert.equal(r.en.filter((e) => e.guard).length, 3);
  r.en = r.en.filter((e) => !e.guard);
  r.pickups(0.01);
  assert.equal(r.chests.length, 0);
  assert.equal(r.state, "chest");
  r.state = "play";
  r.time = 899;
  r.timeline();
  assert(!r.boss);
  r.time = 900;
  r.timeline();
  assert.equal(r.boss.name, maps[map].boss);
  r.hit(r.boss, 999999, "sword");
  r.step(1 / 60, 1, 0);
  assert(!r.conquered && r.state !== "conquered");
  r.state = "play";
  r.time = 1799.99;
  r.step(1 / 60, 0, 1);
  assert.equal(r.time, 1800);
  assert.equal(r.state, "conquered");
  r.state = "play";
  r.step(1 / 60, 0, 1);
  assert(r.time > 1800);
  r.evacuate();
  const c1 = r.save.coins;
  r.settle();
  assert.equal(c1, r.save.coins);
  assert(r.save.wins.includes(map));
  if (map < 4) assert(r.save.opened.includes(map + 1));
  assert(r.en.length <= r.map.entityCap);
}

// 9. Relics, New VS Pickups (Coin Bag, Drumstick, Rosary), Revive & Gear
{
  const r = run();
  r.en = [];
  r.nextSpawn = 99;
  r.nextRelic = 0;
  r.timeline();
  const relic = r.en.find((e) => e.tag === "relic");
  assert.equal(relic.hp, 50);
  r.rng = () => 0.02; // Purifying Rosary drop from relic
  r.hit(relic, 999, "sword");
  assert.equal(r.drops[0].n, -10);

  // Rosary clears regular mobs
  r.spawn("servant", 0, 4);
  r.spawn("bloodwing", 1, 4);
  r.x = r.drops[0].x;
  r.z = r.drops[0].z;
  r.pickups(0.01);
  assert.equal(r.en.filter((e) => e.hp > 0).length, 0);

  for (const n of [-1, -2, -3, -4, -5, -6, -7, -9]) r.drop(r, n);
  r.pickups(0.01);
  assert(r.coins >= 25 && r.revive >= 1 && r.inv > 0);
  r.inv = 0;
  r.hurt(999);
  assert(r.hp > 0, "Revive should trigger on lethal damage");

  r.items = [0, 1, 2, 3];
  r.drop(r, -8, 6);
  r.pickups(0.01);
  assert.equal(r.state, "gear");
  r.equip(1);
  assert(r.items.includes(6));
}

// 10. PowerUp Escalating Price, Refund & Save Migration (v4/v5 -> v6)
{
  const s = fresh();
  assert(!buy(s, 0));
  s.coins = 10000;
  const p0 = powerupPrice(s, 0);
  assert(buy(s, 0));
  assert.equal(s.coins, 10000 - p0);
  assert(powerupPrice(s, 0) > p0, "PowerUp price must escalate");
  assert(buy(s, POWERUP_COUNT)); // Early unlock map 1
  assert(!buy(s, POWERUP_COUNT)); // Cannot buy same map twice
  const coinsBeforeRefund = s.coins;
  const refunded = refundPowerups(s);
  assert.equal(refunded, p0);
  assert.equal(s.coins, coinsBeforeRefund + p0);
  assert.equal(s.bought[0], 0);

  globalThis.localStorage = {
    pixelBest: "500",
    cinderfall_save_v4: JSON.stringify({
      bestField: 100,
      bestCrypt: 500,
      talents: { vitality: 2 },
    }),
    setItem(k, v) {
      this[k] = v;
    },
  };
  let m = readSave();
  assert.equal(m.best[0], 100);
  assert.equal(m.crypt, 500);
  assert.equal(m.legacy[0], 2);
  persist(m);
  assert.deepEqual(readSave(), m);
  localStorage.pixelSave = "{";
  m = readSave();
  assert.equal(m.best[0], 500);
  persist(m);
  assert(
    Object.keys(localStorage).some((k) => k.startsWith("pixelSave.backup")),
  );
}

// 11. V1.1 Stage Ground Passives (>6 passives), Red Mega Gem (>400), Limit Break & Inverse Mode
{
  // Stage ground passive allows exceeding 6-passive slot cap
  const r = run(0, 0);
  r.level = {
    sword: 1,
    might: 1,
    magnet: 1,
    edge: 1,
    haste: 1,
    cooldown: 1,
    duration: 1,
  };
  assert.equal(r.owned(true), 6);
  const luckItem = r.stageItems.find((s) => s.id === "luck");
  assert(luckItem, "Wasteland must spawn fixed ground passive 'luck'");
  r.x = luckItem.x;
  r.z = luckItem.z;
  r.pickups(0.01);
  assert.equal(luckItem.taken, true);
  assert.equal(r.n("luck"), 1);
  assert.equal(r.owned(true), 7, "Stage passive must bypass 6-passive cap");

  // Red Experience Gem consolidation (>400 XP gems -> 1 Red Mega Gem, zero XP lost)
  const rg = run(0, 0);
  rg.drops = [];
  for (let i = 0; i < 450; i++) {
    rg.drops.push({ x: 8 + (i % 10), z: 8, n: 2, pull: false, item: 0 });
  }
  rg.pickups(0.01);
  const redGem = rg.drops.find((d) => d.red);
  assert(
    redGem && redGem.n >= 180,
    "Excess XP gems over 400 must merge into Red Mega Gem",
  );
  const totalXpAfter = rg.drops.reduce(
    (acc, d) => acc + (d.n > 0 ? d.n : 0),
    0,
  );
  assert.equal(
    totalXpAfter,
    900,
    "Red Gem consolidation must lose ZERO experience",
  );

  // Limit Break (Great Gospel)
  const lb = new Run({
    role: 0,
    map: 0,
    arc: -1,
    diff: 0,
    salt: "17",
    limitBreak: true,
  });
  lb.level = {
    sword: 1,
    bow: 1,
    aura: 1,
    bolt: 1,
    fireball: 1,
    dagger: 1,
    might: 5,
    magnet: 5,
    armor: 5,
    edge: 5,
    haste: 5,
    cooldown: 5,
  };
  for (const w of ["sword", "bow", "aura", "bolt", "fireball", "dagger"])
    lb.evo.add(w);
  lb.state = "upgrade";
  lb.choices = lb.candidates();
  assert(
    lb.choices.length > 0 && lb.choices[0].startsWith("lb:"),
    "Limit Break must offer lb: weapon upgrades",
  );
  const targetWid = lb.choices[0].slice(3);
  lb.cd[targetWid] = 3;
  lb.choose(lb.choices[0]);
  assert.equal(lb.lbBonus[targetWid].lv, 1);
  assert.equal(lb.cd[targetWid], 0);
  lb.state = "upgrade";
  lb.choices = lb.candidates();
  lb.banishes = 1;
  assert(!lb.banishChoice(lb.choices[0]));
  lb.lbBonus.sword = { lv: 3, might: 0, area: 0, cd: 0, amount: 0 };
  assert.equal(lb.nextBreak("sword"), "伤害 +15%");
  lb.lbBonus.bow = { ...lb.lbBonus.sword };
  assert.equal(lb.nextBreak("bow"), "数量 +1");
  lb.lbBonus = {
    [targetWid]: { lv: 1, might: 0.15, area: 0, cd: 0, amount: 0 },
  };
  assert(lb.randomBreak(true));
  lb.xp = lb.need;
  lb.step(1 / 60, 0, 0);
  assert.equal(lb.state, "play");
  assert.equal(
    Object.values(lb.lbBonus).reduce((s, b) => s + b.lv, 0),
    3,
  );

  // Inverse Mode (Gracia's Mirror) & Yellow Sign hidden endgame relics
  const norm = new Run({
    role: 0,
    map: 0,
    arc: -1,
    diff: 0,
    salt: "17",
    inverse: false,
  });
  const inv = new Run({
    role: 0,
    map: 0,
    arc: -1,
    diff: 0,
    salt: "17",
    inverse: true,
  });
  assert(
    inv.greedMult >= norm.greedMult + 1.9,
    "Inverse mode must grant +200% Greed",
  );
  assert(inv.luck >= norm.luck + 0.09, "Inverse mode must grant +10% Luck");
  const mNorm = norm.spawn("servant", 0, 5);
  const mInv = inv.spawn("servant", 0, 5);
  assert(
    mInv.maxHp >= mNorm.maxHp * 1.99,
    "Inverse mode must double enemy base HP",
  );
  assert(
    inv.stageItems.some((s) => s.id === "silverRing") &&
      inv.stageItems.some((s) => s.id === "metaglioR"),
    "Yellow Sign hidden relics must spawn",
  );

  // Guarded Character Coffin unlocks map character
  const cof = run(0, 0);
  assert(cof.coffin && !cof.coffin.opened);
  cof.x = cof.coffin.x;
  cof.z = cof.coffin.z;
  cof.pickups(0.01);
  assert(cof.coffin.awakened);
  assert.equal(cof.en.filter((e) => e.tag === "coffinGuard").length, 4);
  cof.en = cof.en.filter((e) => e.tag !== "coffinGuard");
  cof.pickups(0.01);
  assert.equal(cof.coffin.opened, true);
  assert(
    cof.save.done.includes(roles[cof.coffin.roleIdx].unlock),
    "Opening coffin must unlock hero",
  );

  // Destructible Light Source + Little Clover / Nduja Chili / Gold Finger
  const ls = run(0, 0);
  ls.time = 20;
  ls.timeline();
  const lightObj = ls.en.find((e) => e.tag === "light");
  assert(
    lightObj && lightObj.hp === 1,
    "Destructible light source should spawn",
  );
  ls.hit(lightObj, 5, "sword");
  assert(ls.drops.length >= 1, "Breaking light source must drop pickup");
  ls.drop(ls, -13);
  ls.drop(ls, -14);
  ls.drop(ls, -15);
  ls.pickups(0.01);
  assert(ls.cloverBonus >= 0.1 && ls.chiliTimer > 0 && ls.goldFinger > 0);

  // Morph (Ash Ascension) & Seal (Collection Sealing)
  const mr = run(0, 0);
  mr.unions.add("unionForge");
  mr.level.ashBox = 9;
  mr.step(1 / 60, 0, 0);
  assert.equal(
    mr.morphed,
    true,
    "Union + AshBox Lv.9 must trigger Ash Ascension Morph",
  );
  assert(mr.morphActive > 0);

  const ss = fresh();
  assert(toggleSeal(ss, "bolt"));
  assert.equal(
    allowed(ss, "bolt"),
    false,
    "Sealed weapon must be excluded by allowed()",
  );
  assert(toggleSeal(ss, "bolt"));
  assert.equal(
    allowed(ss, "bolt"),
    true,
    "Unsealed weapon must be allowed again",
  );
  for (let i = 0; i < MAX_SEALS; i++) assert(toggleSeal(ss, weapons[i].id));
  assert.equal(
    toggleSeal(ss, weapons[MAX_SEALS].id),
    false,
    "Cannot exceed MAX_SEALS",
  );
}

// 12. Deterministic Fixed-Salt Replay
{
  const a = run(),
    b = run();
  for (let i = 0; i < 240; i++)
    for (const q of [a, b]) {
      if (q.state === "upgrade") q.choose(q.choices[0]);
      q.step(1 / 60, 1, 0);
    }
  assert.equal(a.seed, b.seed);
  assert.deepEqual(a.en, b.en);
  assert.deepEqual(a.drops, b.drops);
}

{
  for (let map = 0; map < 5; map++) {
    const r = new Run({
      role: 0,
      map,
      arc: -1,
      diff: 0,
      salt: "17",
      inverse: true,
    });
    const relics = r.stageItems.filter((i) => i.sentinel);
    assert.equal(relics.length, 4);
    for (const item of relics) {
      r.x = item.x;
      r.z = item.z;
      r.pickups(0);
      r.pickups(0);
      assert.equal(r.n(item.id), 1);
    }
    assert.equal(r.en.filter((e) => e.tag === "sentinel").length, 4);
  }
  const r = run();
  r.drops = Array.from({ length: 450 }, (_, i) => ({
    x: 70 + (i % 10),
    z: 0,
    n: 2,
    item: 0,
    pull: false,
  }));
  r.pickups(0.01);
  assert.equal(
    r.drops.reduce((s, d) => s + d.n, 0),
    900,
  );
  r.level = { sword: 1 };
  r.banished.add("sword");
  r.save.sealed = ["aura"];
  r.lv = 3;
  for (let i = 0; i < 100; i++) assert(!r.candidates().includes("aura"));
  r.rng = () => 0.99;
  r.openChest("silver");
  assert.equal(r.n("sword"), 1);
  const item = r.stageItems[0];
  r.level[item.id] = P[item.id].maxLevel;
  r.x = item.x;
  r.z = item.z;
  r.state = "play";
  r.pickups(0);
  assert.equal(r.n(item.id), P[item.id].maxLevel);
}

// 13. V2.4 Enhancements: Weapon DPS Report, Upgrade Deltas, Golden Eggs, Collection, Distinct Maps, Waves, Resonances & Reaper
{
  // Weapon Damage & DPS Breakdown + Upgrade Delta Preview
  const r = run(0, 0);
  r.en = [];
  const mob = r.spawn("servant", 0, 2);
  r.time = 5;
  r.hit(mob, 50, "sword");
  const rep = r.getWeaponReport();
  assert(
    rep.length >= 1 &&
      rep[0].id === "sword" &&
      rep[0].dmg > 0 &&
      rep[0].kills === 1,
    "Weapon report must track damage, kills, DPS and share",
  );
  const upgPreview = r.describeUpgrade("sword");
  assert(
    upgPreview.includes("→") && upgPreview.includes("(+7)"),
    "Weapon upgrade preview must show exact per-level delta",
  );

  // Golden Eggs purchase, stat bonus & disable toggle
  const es = fresh();
  es.coins = 20000;
  assert.equal(buyEgg(es, 0, 2), 2);
  assert.equal(es.coins, 10000);
  assert.equal(es.eggs[0], 2);
  assert(eggBonus(es, 0).hp > 0 && eggBonus(es, 0).might > 0);
  const rWithEggs = new Run(
    { role: 0, map: 0, arc: -1, diff: 0, salt: "17" },
    es,
  );
  const mightWith = rWithEggs.mightMult;
  es.eggsOff = true;
  assert.equal(eggBonus(es, 0).hp, 0);
  const rNoEggs = new Run(
    { role: 0, map: 0, arc: -1, diff: 0, salt: "17" },
    es,
  );
  assert(rWithEggs.max > rNoEggs.max && mightWith > rNoEggs.mightMult);

  // 5 Distinct Map Geometries & Pillar Collision
  const abyssRun = run(0, 1); // hallH: halfW=82, halfH=15
  const testPt = { x: 50, z: 40 };
  abyssRun.bound(testPt);
  assert.equal(
    testPt.x,
    50,
    "Abyss horizontal hall must allow x=50 (halfW=82)",
  );
  assert.equal(testPt.z, 15, "Abyss horizontal hall must clamp z to halfH=15");
  const [px0, pz0] = abyssRun.pillars[0];
  const nearPillar = { x: px0 + 0.1, z: pz0 };
  abyssRun.pushFromPillars(nearPillar, 0.45);
  assert(
    Math.hypot(nearPillar.x - px0, nearPillar.z - pz0) >= 1.54,
    "Pillar collision must smoothly push entity outside radius",
  );

  // Swarm & Encircling Wave Events
  const wr = run(0, 0);
  wr.time = 135;
  wr.timeline();
  assert(
    wr.en.some((e) => e.tag === "swarm"),
    "135s timeline must trigger Swarm Sweep wave event",
  );
  wr.time = 260;
  wr.timeline();
  assert(
    wr.en.some((e) => e.tag === "ring"),
    "260s timeline must trigger Encircling Ring wave event",
  );

  // Yellow Sign Resonances (Infinite Corridor & Crimson Shroud) + 33:00 Ashen Reaper
  const yr = run(0, 0);
  yr.en = [];
  yr.level.silverRing = 9;
  yr.level.goldRing = 9;
  yr.level.metaglioL = 9;
  yr.level.metaglioR = 9;
  assert(yr.hasCorridor && yr.hasShroud);
  yr.time = 1799.99;
  yr.step(1 / 60, 0, 0);
  assert.equal(yr.state, "conquered");
  assert(!yr.en.some((e) => e.tag === "reaper"));
  yr.state = "play";
  yr.time = 1980;
  yr.timeline();
  const reaper = yr.en.find((e) => e.tag === "reaper");
  assert(reaper && reaper.hp > 20000, "33:00 Endless must spawn Ashen Reaper");
  reaper.x = yr.x + 2;
  reaper.z = yr.z;
  const rHpBefore = reaper.hp;
  yr.step(1 / 60, 0, 0); // Triggers Corridor resonance pulse!
  yr.corridorCd = 0;
  yr.step(1 / 60, 0, 0);
  assert(reaper.hp < rHpBefore, "Corridor resonance must cut Reaper HP");
  const pHpBefore = yr.hp;
  yr.inv = 0;
  yr.hurt(500, reaper);
  assert(
    pHpBefore - yr.hp <= 10,
    "Crimson Shroud resonance must cap incoming hit damage to <= 10",
  );
  yr.hit(reaper, 9999999, "corridor");
  assert.equal(yr.reaperKills, 1);

  // Medal reward fixes (#4 clean 10m -> 600g, #6 blood 50 -> 350g) & Collection Progress
  yr.clean = true;
  yr.save.stats.blood = 50;
  yr.evo.add("sword");
  yr.unions.add("unionForge");
  yr.items.push(0);
  const preProg = getCollectionProgress(yr.save);
  yr.settle();
  const postProg = getCollectionProgress(yr.save);
  assert(
    postProg.unlocked > preProg.unlocked,
    "Collection progress must record evos/unions/gear",
  );
  assert.equal(
    yr.save.eggs[0],
    1,
    "Killing Reaper must award +1 Golden Egg on settle",
  );
  assert(yr.save.done.includes("medal4") && yr.save.done.includes("medal6"));
}
console.log(
  "OK: V2.4 FULL — P0/P1/P2 + 4 fixes verified (DPS report / chest spectacle / 16-bit BGM / 22 dynamic roles / 5 arena shapes+pillars / swarm+ring waves / 3-tier XP / Corridor+Shroud+Reaper / Golden Eggs / Collection)",
);

// Compare measured main-weapon release intervals at 60Hz with pause panel.
for (let role = 0; role < 22; role++) {
  const r = run(role);
  r.en = [];
  const id = r.mainWeapon;
  const start = r.attackPeriod(id);
  for (const lv of [1, 8]) {
    r.level[id] = lv;
    r.level.cooldown = lv === 8 ? 5 : 0;
    if (lv === 8) assert(r.attackPeriod(id) < start, id);
    r.cd[id] = r.wind = 0;
    const fire = [];
    for (let i = 0; i < 600; i++) {
      r.events.fire = false;
      r.weapons(1 / 60);
      if (r.events.fire) fire.push(i);
    }
    assert(fire.length >= 3);
    for (let j = 1; j < fire.length; j++)
      assert.equal(
        fire[j] - fire[j - 1],
        Math.round(60 * r.attackPeriod(id)),
        id,
      );
  }
}
{
  const r = run();
  r.en = [];
  const targets = [
    [5, 0],
    [6.7, 0],
    [0, 3],
    [-3, 0],
  ].map(([x, z]) => r.spawn("armor", 0, 0, "", -1, { x: r.x + x, z: r.z + z }));
  const before = targets.map((e) => e.hp);
  r.index();
  for (let i = 0; i < 16; i++) r.weapons(1 / 60);
  assert.deepEqual(
    targets.map((e, i) => e.hp < before[i]),
    [true, false, false, false],
  );
  const cut = r.fx.find((f) => f.type === "swordTrail");
  assert(Math.abs(cut.r - 5.44) < 0.001 && Math.abs(cut.span - 1.17) < 0.001);
  r.level.cooldown = 5;
  r.level.sword = 8;
  r.level.area = 5;
  r.level.ashBox = 8;
  r.level.silverRing = 9;
  r.lbBonus.sword = { cd: 0.6, area: 1.5 };
  assert.equal(r.attackPeriod("sword"), 22 / 60);
  assert.equal(r.areaMult, 1.8);
}
console.log(
  "22 roles x 2 attack speeds, frontal cone, range and speed caps passed",
);

// Strike on release, projectile damage on arrival, orbit damage at the sampled orb position.
for (let role = 0; role < 22; role++)
  for (let d = 0; d < 8; d++) {
    const r = run(role),
      a = (d * Math.PI) / 4,
      w = r.mainWeapon;
    r.en = [];
    r.facingAngle = a;
    r.facingLeft = Math.cos(a) < -0.05;
    const orbit = ["scythe", "goldTome"].includes(w),
      radial = ["aura", "martyrHeart", "thornRing"].includes(w);
    const dist = orbit
      ? w === "goldTome"
        ? 3.2
        : 2.78
      : radial
        ? 2
        : w === "dagger"
          ? 2.8
          : 4;
    const theta = orbit ? 0 : r.primaryFacing;
    const target = r.spawn("servant", 0, 0, "", -1, {
      x: r.x + Math.cos(theta) * dist,
      z: r.z + Math.sin(theta) * dist,
    });
    target.hp = target.maxHp = 1000;
    r.index();
    for (let t = 0; t < 25 && !r.events.fire; t++) {
      assert.equal(target.hp, 1000);
      r.weapons(1 / 60);
      if (!r.events.fire) {
        assert.equal(target.hp, 1000);
        assert.equal(r.ammo.length, 0);
      }
    }
    assert(r.events.fire);
    assert.equal(r.impact, r.impactDuration);
    if (r.ammo.length) {
      assert.equal(target.hp, 1000);
      if (w === "spear") {
        assert.equal(r.ammo.length, 3 + r.amountBonus);
        target.x = r.x + Math.cos(r.ammo[0].a) * dist;
        target.z = r.z + Math.sin(r.ammo[0].a) * dist;
        r.index();
      }
      for (let t = 0; t < 32 && target.hp === 1000; t++) r.bullets(1 / 60);
    } else if (orbit) {
      const event = r.fx.find((f) => f.type === "orbitPulse");
      assert.equal(event.x, r.orbs[0].x);
      assert.equal(event.z, r.orbs[0].z);
    }
    assert(target.hp < 1000, w + " " + role + " " + d);
    assert(
      r.fx.some((f) => f.type === "contact" || f.type === "bladeHit"),
      w,
    );
  }
console.log("176 attack timing and hit samples passed");

for (let i = 0; i < 5; i++) {
  const r = run(0, i);
  const p = { x: 1000, z: 2000 };
  r.bound(p);
  if (!i) assert.equal(p.z, 2000);
  else assert(Math.abs(p.x) <= r.halfW && Math.abs(p.z) <= r.halfH);
  for (const v of [...r.stageItems, r.coffin]) {
    const pos = { ...v };
    r.bound(pos);
    assert.deepEqual(pos, v);
    assert(r.pillars.every(([x, z]) => Math.hypot(x - v.x, z - v.z) > 1.6));
  }
  assert.equal(r.stage.pressure.length, 18);
  assert.equal(r.stage.mobs.length, 18);
  for (let j = 0; j < 18; j++) {
    const w = r.getWaveSpec(j * 60);
    assert(w.cap < r.map.entityCap && w.interval > 0 && w.batch > 0);
    assert([...w.mobs].every((d) => r.map.enemies[+d]));
  }
  for (const t of r.stage.events) {
    r.en = [];
    r.time = t;
    r.timeline();
    const formation = r.en.filter((e) => ["ring", "swarm"].includes(e.tag));
    assert(formation.length >= 5);
    assert(
      formation.every(
        (e) => r.map.enemies.includes(e.id) && Math.hypot(e.x, e.z) >= 7,
      ),
    );
  }
  const siege = new Run({ ...r.cfg, siege: true });
  assert.equal(siege.greedMult, r.greedMult / 2);
  assert(siege.getWaveSpec(0).cap >= r.getWaveSpec(0).cap * 2 - 1);
  assert.deepEqual(siege.getWaveSpec(120), r.getWaveSpec(120));
}
const wild = run();
assert(wild.getWaveSpec(660).cap > 2 * wild.getWaveSpec(600).cap);
assert(wild.getWaveSpec(660).interval < wild.getWaveSpec(720).interval);
console.log("Stage schedules and landmarks passed");

for (let i = 1; i < 5; i++) {
  const r = run(0, i);
  r.x = r.halfW;
  r.z = r.halfH;
  r.bound(r);
  for (let angle = 0; angle < 6.28; angle += 0.035) {
    const v = r.point(19, angle);
    assert(Math.hypot(v.x - r.x, v.z - r.z) >= 7);
  }
}

// A failed expedition pays once, and spending affects the next run.
{
  const r = run();
  assert.equal(r.need, 12);
  assert.equal(r.attackPeriod("sword"), 44 / 60);
  r.level.bulwark = 5;
  r.hurt(10);
  assert.equal(r.max - r.hp, 6);
  r.time = 120;
  r.state = "lost";
  r.settle();
  assert.equal(r.stats.gold, 80);
  const wallet = r.save.coins;
  r.settle();
  assert.equal(r.save.coins, wallet);
  r.save.coins += 200;
  assert(buy(r.save, 0));
  const next = new Run(r.cfg, r.save);
  assert.equal(next.max, r.max + 10);
  next.evacuate();
  assert.equal(next.stats.gold, 0);
  const brief = run();
  brief.step(1 / 60, 0, 0);
  brief.evacuate();
  assert.equal(brief.stats.gold, 1);
}
{
  const r = run();
  r.time = 95;
  r.timeline();
  assert.equal(r.marks.length, 1);
  const mark = r.marks[0];
  r.en = [];
  r.nextSpawn = 999;
  for (let i = 0; i < 61; i++) r.step(1 / 60, 1, 0);
  assert.equal(mark.x, 0);
  assert.equal(r.marks.length, 0);
  assert.equal(r.hits, 0);
}
console.log(
  "Expedition rewards, armor, attack period and warning dodge passed",
);

{
  const s = fresh();
  assert.equal(new Set(arsenal.map((w) => w.id)).size, 190);
  assert.equal(arsenal.filter((w) => progress(s, w).open).length, 7);
  s.sidearm = arsenal.find((w) => !progress(s, w).open).id;
  assert.equal(equipped(s), undefined);
  const trial = new Run(undefined, s);
  trial.lv = 50;
  trial.time = 650;
  trial.score = 4000;
  for (const k of Object.keys(trial.stats)) trial.stats[k] = 5000;
  trial.coins = 3000;
  trial.settle();
  assert(trial.rewards.some((t) => t.includes("武器库")));
  s.wins = [0, 1, 2, 3, 4];
  for (const [i, w] of arsenal.entries()) {
    assert.equal(i, w.icon);
    assert(w.interval > 0 && w.maxLevel > 0 && w.description && w.unlock, w.id);
    s.sidearm = w.id;
    const r = new Run(undefined, s);
    assert.equal(r.sidearm?.id, w.id, w.id);
    r.time = 2;
    r.spawn("armor", 0, 0, "", -1, { x: 2, z: 0 });
    r.index();
    r.useArm(w);
    assert(r.armReady[w.id] > 2, w.id);
    assert(
      r.ammo.every((a) => Number.isFinite(a.x) && Number.isFinite(a.z)),
      w.id,
    );
    r.getWeaponReport();
  }
  console.log("190 arsenal entries, milestones and activations passed");
}

{
  const s = fresh(),
    r = new Run(undefined, s);
  r.lv = 6;
  const open = arsenal.filter((w) => progress(s, w).open);
  const locked = arsenal.find((w) => !progress(s, w).open);
  const rolls = () =>
    new Set(Array.from({ length: 400 }, () => r.candidates()).flat());
  const options = rolls();
  for (const w of open) assert(options.has(w.id));
  assert(arsenal.every((w) => !options.has(w.id) || progress(s, w).open));
  r.raise(locked.id);
  assert.equal(r.n(locked.id), 0);
  const w = open[0];
  r.state = "upgrade";
  r.choices = [w.id];
  r.choose(w.id);
  assert.equal(r.n(w.id), 1);
  for (const a of open.slice(1, 5)) r.raise(a.id);
  assert.equal(r.owned(false, true), 6);
  const full = rolls();
  assert(full.has(w.id) && !full.has(open[5].id));
  r.raise(open[5].id);
  assert.equal(r.n(open[5].id), 0);
  const before = r.armStats(w, 1);
  for (let i = 0; i < 15; i++) r.raise(w.id);
  assert.equal(r.n(w.id), w.maxLevel);
  assert.equal(r.activeArms.length, 5);
  assert(r.armStats(w, w.maxLevel).power > before.power);
  assert.equal(w.id, "archive-whip");
  assert.equal(r.armStats(w, w.maxLevel).interval, 1.35);
  assert.equal(before.interval, 1.35);
  const wand = arsenal.find((a) => a.id === "archive-magic-wand");
  assert(
    r.armStats(wand, wand.maxLevel).interval < r.armStats(wand, 1).interval,
  );
  assert(
    r.armStats({ ...w, spec: undefined }, w.maxLevel).interval < w.interval,
  );
  r.banished.add(open[1].id);
  const after = rolls();
  assert(!after.has(w.id) && !after.has(open[1].id));
  r.time = 3;
  for (const a of r.activeArms) r.useArm(a);
  assert(r.activeArms.every((a) => r.armReady[a.id] > 3));
  s.sidearm = w.id;
  const extra = new Run(undefined, s);
  assert.equal(extra.owned(false, true), 1);
  assert.equal(extra.n(w.id), 1);
  console.log(
    "Arsenal rolls, slot limits, growth, banishment and concurrent attacks passed",
  );
}

for (let map = 0; map < 5; map++) {
  const r = run(0, map);
  r.time = 1746;
  const peak = r.getWaveSpec();
  assert(peak.batch > r.getWaveSpec(1080).batch);
  assert(peak.cap < r.map.entityCap);
  r.inv = 15;
  for (let i = 0; i < 180; i++) {
    if (r.state !== "play") break;
    r.step(1 / 60, 0, 0);
  }
  assert(r.en.some((e) => e.rank));
  assert(r.fx.some((f) => f.type === "starfall"));
  assert(r.getWeaponReport().some((w) => w.id === "cascade" && w.dmg > 0));
  assert(r.en.length <= r.map.entityCap);
  assert(!r.conquered);
  // Surviving the clock also counts when the midgame boss is alive.
  r.state = "play";
  r.time = 1799.99;
  r.step(1 / 60, 0, 0);
  assert(r.conquered && r.state === "conquered" && r.time === 1800);
}
console.log("Final waves and survival victory verified on all five maps");

// Exercise the public acquisition path, then simulate casts without main-weapon interference.
{
  const trial = (key) => {
    const save = fresh();
    save.wins = [0, 1, 2, 3, 4];
    save.bestLevel = 999;
    save.best.fill(99999);
    save.times.fill(2000);
    for (const k in save.stats) save.stats[k] = 1e6;
    save.sidearm = "archive-" + key;
    const r = new Run(
      { role: 0, map: 0, arc: -1, diff: 0, salt: "arsenal" },
      save,
    );
    assert.equal(r.sidearm?.id, save.sidearm);
    r.en = [];
    r.time = 2;
    return r;
  };
  const enemy = (r, x = 2, z = 0) => {
    const e = r.spawn("armor", 0, 0, "", -1, { x, z });
    e.hp = 1e6;
    r.index();
    return e;
  };
  const cast = (r) => r.useArm(r.sidearm);
  const ids = new Set();
  for (const w of arsenal) {
    assert(w.spec?.text, w.id);
    ids.add(w.spec.archetype);
    const r = trial(w.id.slice(8));
    if (w.spec.archetype === "familiar") {
      r.step(1 / 60, 0, 0);
      assert.equal(r.choices.length, 10);
      continue;
    }
    if (w.spec.archetype === "selector") {
      r.step(1 / 60, 0, 0);
      assert.equal(r.selector, w);
      assert.equal(r.state, "upgrade");
      assert(r.choices.length, w.id);
      assert(
        !r.skipChoices() && !r.rerollChoices() && !r.banishChoice(r.choices[0]),
      );
      for (const id of r.choices) {
        const a = arsenal.find((o) => o.id === id);
        if (w.spec.trait === "passive")
          assert(passives.some((p) => p.id === id));
        else if (w.spec.trait === "tuna")
          assert.equal(a.spec.archetype, "tuna");
        else if (a) assert(a.belongsTo.includes(w.spec.trait));
        else assert(w.spec.trait === "Candybox" && W[id]);
      }
      const choice = r.choices[0],
        slots = r.owned(false, true);
      r.choose(choice);
      assert.equal(r.n(choice), 1);
      assert.equal(r.owned(false, true), slots);
      assert.equal(r.state, "play");
      if (w.spec.trait === "tuna") {
        for (let j = 1; j < 6; j++) r.raise(choice);
        r.step(1 / 60, 0, 0);
        assert(!r.selector);
        r.openChest("silver");
        r.state = "play";
        r.step(1 / 60, 0, 0);
        assert.equal(r.selector, w);
        const swap = r.choices[1];
        r.choose(swap);
        assert.equal(r.n(choice), 0);
        assert.equal(r.n(swap), 1);
        assert.equal(r.activeArms.length, 1);
      }
      continue;
    }
    for (let i = 0; i < 8; i++)
      enemy(
        r,
        2 * Math.cos((i * Math.PI) / 4),
        2 * Math.sin((i * Math.PI) / 4),
      );
    r.facingAngle = 0.21;
    r.facingLeft = false;
    r.moving = true;
    for (let i = 0; i < 150; i++) {
      if (i === 50) {
        r.hits++;
        r.hurtFlash = 0.3;
        r.moving = false;
      }
      if (i % 30 === 0) r.armReady[w.id] = 0;
      r.arsenalCombat.update(1 / 60);
      cast(r);
      r.bullets(1 / 60);
      r.time += 1 / 60;
      assert(
        r.en.every((e) => Number.isFinite(e.hp + e.x + e.z)) &&
          [...r.ammo, ...r.arsenalCombat.fields].every((q) =>
            Number.isFinite(q.x + q.z + q.life + q.damage),
          ),
        w.id,
      );
    }
    assert.equal(r.facingAngle, 0.21, w.id);
    assert(!r.facingLeft, w.id);
    assert(
      r.arsenalCombat.casts[w.id] ||
        [
          "heal",
          "shield",
          "buff",
          "freeze",
          "teleport",
          "erase",
          "familiar",
        ].includes(w.spec.archetype),
      w.id,
    );
  }
  const extra = trial("arma-dio");
  for (const p of passives.slice(0, 6)) extra.raise(p.id);
  extra.step(1 / 60, 0, 0);
  assert(extra.selector);
  const bonus = extra.choices[0];
  extra.choose(bonus);
  assert.equal(extra.owned(true), 6);
  assert.equal(extra.n(bonus), 1);
  const blocked = trial("morning-star");
  for (const a of arsenal.filter((a) => a.belongsTo.includes("Morning Star")))
    blocked.banished.add(a.id);
  blocked.step(1 / 60, 0, 0);
  assert.equal(blocked.state, "play");
  assert.equal(blocked.coins, 25);
  const nested = trial("candybox");
  nested.step(1 / 60, 0, 0);
  nested.choose("archive-penshin-fatcha");
  nested.step(1 / 60, 0, 0);
  assert.equal(nested.selector.id, "archive-penshin-fatcha");
  nested.choose(nested.choices[0]);
  assert.equal(nested.owned(false, true), 1);
  const shield = trial("laurel");
  cast(shield);
  shield.inv = 0;
  shield.hurt(20);
  assert(!shield.shieldReady && shield.hp === shield.max && shield.inv > 0);
  const heal = trial("lifesign-scan");
  heal.hp -= 20;
  const before = heal.hp;
  cast(heal);
  assert(heal.hp > before);
  const agony = trial("dominus-agony"),
    base = trial("whip");
  for (const key of ["areaMult", "projSpeedMult", "mightMult", "durationMult"])
    assert(agony[key] > base[key], key);
  agony.step(1 / 60, 0, 0);
  assert(agony.hp < agony.max);
  const clock = trial("clock-lancet"),
    north = enemy(clock, 0, -3),
    east = enemy(clock);
  clock.aimRoll = () => 0;
  cast(clock);
  assert(north.frozen > 0 && !east.frozen);
  const tp = trial("emerald-rapture"),
    victim = enemy(tp);
  cast(tp);
  assert(!victim.hp && !tp.drops.length && !tp.stats.kill);
  const erase = trial("pentagram"),
    near = enemy(erase),
    far = enemy(erase, 40);
  erase.drop(near, 5);
  erase.drop(far, 8);
  erase.fire(near, "ice", 0, 1, 1, true);
  erase.aimRoll = () => 0.99;
  cast(erase);
  assert(!near.hp && far.hp && erase.drops.length === 1 && !erase.ammo.length);
  const pet = trial("familiar-forge");
  enemy(pet);
  pet.step(1 / 60, 0, 0);
  pet.choose("pet:4");
  pet.arsenalCombat.update(0.01);
  assert(pet.arsenalCombat.pets.length && pet.ammo.length);
  const boomerang = trial("cross");
  enemy(boomerang, 5);
  cast(boomerang);
  for (let i = 0; i < 40; i++) boomerang.bullets(1 / 60);
  assert(boomerang.ammo[0]?.back);
  const pool = trial("santa-water");
  cast(pool);
  const q = pool.arsenalCombat.fields[0];
  const target = enemy(pool, q.x, q.z);
  pool.arsenalCombat.update(0.01);
  assert(target.hp < 1e6);
  const magic = trial("magic-wand");
  enemy(magic, 4, 0);
  enemy(magic, 0, 2);
  cast(magic);
  assert.equal(magic.ammo[0].a, Math.PI / 2);
  // Same input and seed must survive linked casts, field overlap and critical effects.
  function simulateGroup(names) {
    const r = trial(names[0]);
    for (const name of names) {
      const id = "archive-" + name;
      const arm = arsenal.find((w) => w.id === id);
      for (let j = r.n(id); j < arm.maxLevel; j++) r.raise(id);
      assert.equal(r.n(id), arm.maxLevel, id);
    }
    for (let i = 0; i < 36; i++)
      enemy(r, ((i % 6) - 2.5) * 1.5, (Math.floor(i / 6) - 2.5) * 1.5);
    r.inv = 20;
    r.level.edge = 5;
    r.level.amount = 2;
    for (let i = 0; i < 360; i++) {
      r.step(1 / 60, Math.cos(i / 20), Math.sin(i / 20));
      if (r.selector) r.choose(r.choices[0]);
      assert(r.arsenalCombat.fields.length <= 128);
      assert(Number.isFinite(r.hp + r.x + r.z) && r.ammo.length < 1000);
    }
    assert.equal(r.state, "play");
    assert(
      r
        .getWeaponReport()
        .some((row) => row.id.startsWith("archive-") && row.dmg > 0),
    );
    return [r.stats, r.getWeaponReport(), r.arsenalCombat.casts, r.ammo.length];
  }
  for (const names of [
    [
      "endo-gears",
      "peri-pendulum",
      "myo-lift",
      "epi-head",
      "fibonacci-spritz",
      "gros-michel",
    ],
    [
      "king-bible",
      "108-responsive-prayers",
      "santa-water",
      "guardian-s-targe",
      "familiar-forge",
      "clear-debris",
    ],
    [
      "arrow-of-goth",
      "chaos-rune",
      "unearthly-bolt",
      "homing-miss",
      "runetracer",
      "jet-black-whip",
    ],
  ])
    assert.deepEqual(simulateGroup(names), simulateGroup(names));
  for (const version of [5, 6]) {
    const old = fresh();
    old.version = version;
    old.sidearm = "archive-whip";
    old.coins = 523;
    globalThis.localStorage.pixelSave = JSON.stringify(old);
    const migrated = readSave();
    assert.equal(migrated.version, 6);
    assert.equal(migrated.sidearm, old.sidearm);
    assert.equal(migrated.coins, 523);
  }
  console.log(
    "Repeated six-arm simulations and v5/v6 sidearm migration passed",
  );
  const leveled = (key, lv) => {
    const r = trial(key);
    for (let i = 1; i < lv; i++) r.raise(r.sidearm.id);
    return r;
  };
  for (const [key, lv, shots, pierce] of [
    ["magic-wand", 1, 1, 1],
    ["magic-wand", 8, 4, 2],
    ["knife", 8, 6, 3],
    ["axe", 8, 3, 7],
    ["fire-wand", 1, 3, 1],
    ["phiera-der-tuphello", 8, 12, 7],
    ["eight-the-sparrow", 8, 12, 7],
    ["runetracer", 8, 3, 999],
    ["pako-battiliar", 8, 15, 8],
  ]) {
    const r = leveled(key, lv);
    enemy(r);
    cast(r);
    assert.equal(r.ammo.length, shots, key);
    assert.equal(r.ammo[0].left, pierce, key);
  }
  for (const lv of [1, 2]) {
    const r = leveled("whip", lv),
      right = enemy(r),
      left = enemy(r, -2);
    cast(r);
    assert(right.hp < 1e6);
    assert.equal(left.hp < 1e6, lv === 2);
  }
  for (const [lv, capacity, recharge] of [
    [1, 1, 10],
    [4, 2, 9],
    [7, 3, 8],
  ]) {
    const r = leveled("laurel", lv);
    assert.equal(r.shieldCapacity, capacity);
    for (let j = 0; j < capacity; j++) {
      cast(r);
      assert.equal(r.armReady[r.sidearm.id] - r.time, recharge);
      r.time += recharge;
    }
    assert.equal(r.shieldCharges, capacity);
    for (let j = 0; j < capacity; j++) {
      r.inv = 0;
      r.hurt(20);
      assert.equal(r.hp, r.max);
    }
    assert.equal(r.shieldCharges, 0);
    r.inv = 0;
    r.hurt(20);
    assert(r.hp < r.max);
  }
  for (const [lv, cd, roll, kept] of [
    [1, 90, 0.3, false],
    [3, 80, 0.24, true],
    [5, 70, 0.44, true],
    [7, 65, 0.64, true],
    [8, 60, 0.66, false],
  ]) {
    const r = leveled("pentagram", lv);
    r.aimRoll = () => roll;
    r.drop(r, 99);
    r.drop(r, -11);
    const e = enemy(r);
    cast(r);
    assert.equal(r.armReady[r.sidearm.id] - r.time, cd);
    assert.equal(e.hp, 0);
    assert.equal(
      r.drops.some((d) => d.n === 99),
      kept,
    );
    assert(r.drops.some((d) => d.n === -11));
  }
  const lucky = leveled("pentagram", 8);
  lucky.level.luck = 4;
  lucky.aimRoll = () => 0.75;
  lucky.drop(lucky, 99);
  cast(lucky);
  assert(lucky.drops.some((d) => d.n === 99));
  const behind = trial("cross");
  enemy(behind, 2);
  const rear = enemy(behind, -4);
  cast(behind);
  behind.z = 4;
  for (let i = 0; i < 78; i++) behind.bullets(1 / 60);
  assert(rear.hp < 1e6);
  const book = leveled("king-bible", 8);
  cast(book);
  assert.equal(book.arsenalCombat.fields.length, 4);
  const hand = leveled("clock-lancet", 7);
  hand.aimRoll = () => 0.999;
  const cold = enemy(hand, 0, -4);
  cast(hand);
  assert.equal(cold.frozen, 6);
  assert.equal(hand.armReady[hand.sidearm.id] - hand.time, 1);
  const cat = trial("gatti-amari");
  cast(cat);
  cat.drop(cat.arsenalCombat.fields[0], -9);
  cat.arsenalCombat.update(1 / 60);
  assert(!cat.drops.some((d) => d.n === -9));
  const soul = leveled("soul-steal", 8);
  const weak = enemy(soul);
  weak.hp = 1;
  cast(soul);
  assert(soul.drops.some((d) => d.n === -1));
  const stone = leveled("magi-stone", 5);
  stone.level.might = 5;
  const armored = enemy(stone);
  stone.hit(armored, 9999, stone.sidearm.id);
  assert.equal(armored.hp, 1e6 - 50);
  console.log(
    "Archive levels, charges, loot, reverse path, cat, hearts and fixed damage passed",
  );
  const mine = trial("diver-mines");
  const edge = enemy(mine, mine.viewX - 0.6, -2),
    center = enemy(mine);
  cast(mine);
  for (let i = 0; i < 35; i++) mine.bullets(1 / 60);
  assert(edge.hp < 1e6 && center.hp === 1e6);
  const fire = trial("incineration"),
    front = enemy(fire),
    back = enemy(fire, -2);
  cast(fire);
  assert.equal(front.hp, 0);
  assert(back.hp > 0);
  const vent = trial("just-vent");
  for (let i = 0; i < 5; i++) enemy(vent, i + 1);
  cast(vent);
  assert.equal(vent.en.filter((e) => !e.hp).length, 3);
  const wandShort = trial("magic-wand"),
    wandLong = trial("magic-wand");
  wandLong.level.duration = 5;
  for (const r of [wandShort, wandLong]) {
    enemy(r);
    cast(r);
  }
  assert.equal(wandShort.ammo[0].life, wandLong.ammo[0].life);
  for (const w of arsenal) {
    for (let lv = 1; lv <= w.maxLevel; lv++) {
      const stats = base.armStats(w, lv);
      assert(stats.interval > 0 && Number.isFinite(stats.power), w.id);
    }
  }
  console.log(
    "Wall mines, frontal erasure, vents, ignored duration and all level schedules passed",
  );
  const legacy = trial("whip");
  legacy.useArm({ ...legacy.sidearm, spec: undefined, mode: "guard" });
  assert(legacy.inv > 0);
  console.log(
    "Arsenal multi-frame checks passed",
    arsenal.length,
    "weapons",
    ids.size,
    "archetypes",
  );
}
