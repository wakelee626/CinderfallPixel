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
  Run,
  fresh,
  readSave,
  persist,
  buy,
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
  [roles, maps, names, foes, weapons, unions, passives, arcs, powerups, gear, mods].map(
    (a) => a.length,
  ),
  [22, 5, 20, 38, 16, 4, 23, 22, 18, 8, 7],
);

// 2. Strict directional attack & NO auto-turn toward monsters
{
  // Knight facing right (facingAngle = 0), enemy ONLY to the left (-3, 0)
  const k = run(0, 0);
  k.en = [];
  k.nextSpawn = 999;
  const leftMob = k.spawn("servant", Math.PI, 3, "", -1, { x: -3, z: 0 });
  const initHp = leftMob.hp;
  for (let i = 0; i < 40; i++) k.step(1 / 60, 0, 0);
  assert.equal(k.facingAngle, 0, "Knight must not auto-turn toward monster behind");
  assert.equal(k.facingLeft, false, "Knight sprite must not auto-flip");
  assert.equal(leftMob.hp, initHp, "Knight slash facing right must NOT hit enemy on left");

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
  assert(rg.ammo.length >= 1, "Ranger must fire on cooldown without target lock");
  assert.equal(rg.facingLeft, false, "Ranger must not auto-turn left");
  assert(Math.cos(rg.ammo[0].a) > 0.99, "Ranger arrow must travel strictly along facingAngle (right)");
}

// 3. Progressive / escalating monster spawn curve (no 345-bat flood at t=0!)
{
  const r0 = run(0, 0);
  assert(r0.en.length <= 22, `Initial enemies should be light, got ${r0.en.length}`);
  const s0 = r0.getSpawnSpec(0);
  const s90 = r0.getSpawnSpec(90);
  const s240 = r0.getSpawnSpec(240);
  const s600 = r0.getSpawnSpec(600);
  assert(s0.interval > s90.interval && s90.interval > s240.interval && s240.interval >= s600.interval);
  assert(s0.batch <= s90.batch && s90.batch <= s240.batch && s240.batch <= s600.batch);
  assert(s0.cap < s90.cap && s90.cap < s240.cap && s240.cap <= s600.cap);
}

// 4. All 16 Weapon Evolutions triggered via Chest (Base Lv.8 + Passive Lv.1+ -> Evo & Cooldown Reset)
for (const w of weapons) {
  const r = run();
  r.level = { [w.id]: 8, [w.evolveWith]: 1 };
  r.cd[w.id] = 5;
  assert(r.can(w.id), `Weapon ${w.id} should be evolvable with Lv.1 ${w.evolveWith}`);
  r.openChest();
  assert(r.evo.has(w.id), `Chest should evolve ${w.id}`);
  assert.equal(r.n(w.id), 1);
  assert.equal(r.cd[w.id], 0, "Evolution should immediately reset weapon cooldown");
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
  r.openChest();
  assert(r.unions.has(u.id), `Chest should forge union ${u.id}`);
  assert(r.merged.has(u.a) && r.merged.has(u.b));
  assert.equal(r.owned(false, true), 1, "Union must merge into 1 slot and free 1 slot");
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
  assert(hpIce - ice.hp > hpFire - fire.hp, "Fire must deal bonus damage vs ice-weak foe");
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
  assert.equal(r.state, "conquered");
  r.state = "play";
  r.step(1 / 60, 0, 1);
  assert(r.time > 900);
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
  assert(Object.keys(localStorage).some((k) => k.startsWith("pixelSave.backup")));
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
  assert(redGem && redGem.n >= 180, "Excess XP gems over 400 must merge into Red Mega Gem");
  const totalXpAfter = rg.drops.reduce((acc, d) => acc + (d.n > 0 ? d.n : 0), 0);
  assert.equal(totalXpAfter, 900, "Red Gem consolidation must lose ZERO experience");

  // Limit Break (Great Gospel)
  const lb = new Run({ role: 0, map: 0, arc: -1, diff: 0, salt: "17", limitBreak: true });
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
  for (const w of ["sword", "bow", "aura", "bolt", "fireball", "dagger"]) lb.evo.add(w);
  lb.state = "upgrade";
  lb.choices = lb.candidates();
  assert(lb.choices.length > 0 && lb.choices[0].startsWith("lb:"), "Limit Break must offer lb: weapon upgrades");
  const targetWid = lb.choices[0].slice(3);
  lb.cd[targetWid] = 3;
  lb.choose(lb.choices[0]);
  assert.equal(lb.lbBonus[targetWid].lv, 1);
  assert.equal(lb.cd[targetWid], 0);

  // Inverse Mode (Gracia's Mirror) & Yellow Sign hidden endgame relics
  const norm = new Run({ role: 0, map: 0, arc: -1, diff: 0, salt: "17", inverse: false });
  const inv = new Run({ role: 0, map: 0, arc: -1, diff: 0, salt: "17", inverse: true });
  assert(inv.greedMult >= norm.greedMult + 1.9, "Inverse mode must grant +200% Greed");
  assert(inv.luck >= norm.luck + 0.09, "Inverse mode must grant +10% Luck");
  const mNorm = norm.spawn("servant", 0, 5);
  const mInv = inv.spawn("servant", 0, 5);
  assert(mInv.maxHp >= mNorm.maxHp * 1.99, "Inverse mode must double enemy base HP");
  assert(inv.stageItems.some((s) => s.id === "silverRing") && inv.stageItems.some((s) => s.id === "metaglioR"), "Yellow Sign hidden relics must spawn");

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
  assert(cof.save.done.includes(roles[cof.coffin.roleIdx].unlock), "Opening coffin must unlock hero");

  // Destructible Light Source + Little Clover / Nduja Chili / Gold Finger
  const ls = run(0, 0);
  ls.time = 20;
  ls.timeline();
  const lightObj = ls.en.find((e) => e.tag === "light");
  assert(lightObj && lightObj.hp === 1, "Destructible light source should spawn");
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
  assert.equal(mr.morphed, true, "Union + AshBox Lv.9 must trigger Ash Ascension Morph");
  assert(mr.morphActive > 0);

  const ss = fresh();
  assert(toggleSeal(ss, "bolt"));
  assert.equal(allowed(ss, "bolt"), false, "Sealed weapon must be excluded by allowed()");
  assert(toggleSeal(ss, "bolt"));
  assert.equal(allowed(ss, "bolt"), true, "Unsealed weapon must be allowed again");
  for (let i = 0; i < MAX_SEALS; i++) assert(toggleSeal(ss, weapons[i].id));
  assert.equal(toggleSeal(ss, weapons[MAX_SEALS].id), false, "Cannot exceed MAX_SEALS");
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

console.log(
  "OK: V2.0 FULL — 22 roles / 16 weapons+evos / 4 unions / 23 passives / 18 powerups / 22 arcanas / 5 coffins / light sources / gift / morph / seal / red gem / limit break / inverse / directional no-auto-turn",
);
