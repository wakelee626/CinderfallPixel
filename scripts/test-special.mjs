import { build } from "esbuild";
import assert from "node:assert/strict";
const { outputFiles } = await build({
  stdin: {
    contents:
      "export * from './src/data';export * from './src/game';export * from './src/tuna'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: "esm",
});
const {
  weapons: base,
  passives,
  Run,
  arsenal,
  fresh,
  fish,
  rod,
  miracle,
  readSave,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
function run(id) {
  const s = fresh();
  s.wins = [0, 1, 2, 3, 4];
  s.times.fill(3600);
  s.best.fill(1e6);
  s.bestLevel = 999;
  for (const k in s.stats) s.stats[k] = 1e6;
  s.sidearm = id;
  const g = new Run({ role: 0, map: 0, diff: 0, arc: -1, salt: "special" }, s);
  assert.equal(g.sidearm.id, id);
  g.en = [];
  g.time = 2;
  g.inv = 0;
  g.drops = [];
  g.facingAngle = 0;
  return g;
}
function enemy(g, x = 2, z = 0) {
  const e = g.spawn("armor", 0, 0, "", -1, { x, z });
  e.hp = 1e6;
  g.index();
  return e;
}
function step(g) {
  g.step(1 / 60, 0, 0);
}
function advance(g, n = 90) {
  for (let i = 0; i < n; i++) {
    g.time += 1 / 60;
    g.index();
    g.arsenalCombat.update(1 / 60);
    g.bullets(1 / 60);
  }
}
const forge = "archive-familiar-forge";
for (let i = 0; i < 10; i++) {
  const g = run(forge),
    c = g.arsenalCombat,
    slots = g.owned(false, true);
  step(g);
  g.choose("pet:" + i);
  assert.equal(g.owned(false, true), slots);
  const pet = c.pets[0];
  assert(pet.info.icon);
  const e = enemy(g, 3, 0);
  g.hp = 20;
  advance(g, 85);
  if (i === 0) assert(g.hp > 20);
  else assert(e.hp < 1e6, pet.info.name);
  if (i === 5 || i === 9) {
    pet.wait = 0;
    c.update(0.01);
    assert(
      g.ammo.some(
        (b) => b.id === (i === 5 ? "archive-troll-bomb" : "archive-fire-wand"),
      ),
    );
    if (i === 9) {
      const hp = e.hp;
      pet.wait = 0;
      c.update(0.01);
      assert(e.hp < hp);
    }
  }
  if (i === 4)
    for (const lv of [19, 20, 40, 60, 80]) {
      g.lv = lv;
      g.ammo = [];
      pet.wait = 0;
      c.update(0.01);
      assert.equal(g.ammo.length, 1 + Math.min(3, Math.floor(lv / 20)));
    }
  g.raise(forge, true);
  step(g);
  assert.equal(g.choices.length, 9);
  assert(!g.choices.includes(pet.info.id));
  g.choose(g.choices[0]);
  assert.equal(c.pets.length, 2);
}
console.log(
  "Forge: 10 companion effects, spell rotation, level steps and second grant",
);
const catId = "archive-gatti-amari";
function cat() {
  const g = run(catId);
  g.aimRoll = () => 0;
  g.useArm(g.sidearm);
  const c = g.arsenalCombat,
    q = c.fields[0];
  q.x = q.z = 0;
  return { g, c, q };
}
{
  const { g, c, q } = cat();
  const hp = g.hp;
  c.update(0.001);
  assert(g.hp < hp);
  for (const n of [1, -11, -12, -8, -4, -10]) g.drop(q, n);
  for (let j = 0; j < 25; j++) {
    g.drop(q, -9);
    q.next = 0;
    c.update(0.001);
  }
  assert.equal(c.chicken, 25);
  assert.equal(g.drops.length, 6);
  assert(g.drops.every((p) => !p.pull));
  g.inv = 0;
  const safe = g.hp;
  q.next = 0;
  c.update(0.001);
  assert.equal(g.hp, safe);
  const speed = q.phase;
  g.drop(q, -13);
  q.next = 0;
  c.update(0.001);
  assert.equal(q.phase, 2 * speed);
  g.drop(q, -5);
  q.next = 0;
  c.update(0.001);
  const x = q.x;
  c.update(0.4);
  assert.equal(q.x, x);
  assert(g.drops.some((d) => d.n === -5));
  q.frozen = 0;
  g.drop(q, -14);
  q.next = 0;
  const e = enemy(g);
  c.update(0.001);
  assert(!c.fields.length && e.hp < 1e6);
}
{
  const { g, c, q } = cat();
  c.fields.push({ ...q });
  const e = enemy(g, 1);
  c.update(0.01);
  assert.equal(c.fields[0].kind, "scuffle");
  const hp = e.hp;
  advance(g, 15);
  assert(e.hp < hp);
}
console.log(
  "Cats: scratches, food, clover, clock, chili, protected loot and repeated scuffle hits",
);
const weapons = arsenal.filter((w) => w.spec.tech);
assert.equal(weapons.length, 14);
for (const w of weapons) {
  const g = run(w.id),
    c = g.arsenalCombat;
  g.aimRoll = () => 0.99;
  g.hp = 1;
  for (let i = 0; i < 8; i++)
    enemy(g, 2 * Math.cos((i * Math.PI) / 4), 2 * Math.sin((i * Math.PI) / 4));
  const blasts = [],
    blast = c.blast.bind(c);
  c.blast = (p, r, d, id, fx) => {
    blasts.push({ r, d, fx });
    blast(p, r, d, id, fx);
  };
  const start = g.facingAngle;
  g.useArm(w);
  assert(c.learned.has(w.id) && c.glimmer.first, w.id);
  assert(w.spec.text.includes(c.glimmer.name));
  const trigger = c.glimmer.release;
  assert(trigger > g.time);
  g.time = trigger - 0.001;
  c.update(0.001);
  assert.equal(c.pendingTech.length, 1);
  g.time = trigger;
  c.update(0.001);
  assert.equal(c.pendingTech.length, 0);
  const has = (k) => c.fields.some((q) => q.kind === k);
  switch (w.spec.trait) {
    case "carve":
      assert.equal(blasts.filter((b) => b.fx === "frost").length, 4);
      break;
    case "kick":
      assert.equal(blasts.filter((b) => b.fx === "bolt").length, 3);
      break;
    case "upward":
      assert.equal(blasts.filter((b) => b.fx === "slam").length, 3);
      break;
    case "rage":
      assert.equal(blasts[0].d, 2 * w.power);
      assert.equal(blasts[0].r, 2 * g.areaMult);
      break;
    case "swallow":
      assert(g.ammo.some((b) => b.a === Math.PI && b.delay > 0));
      break;
    case "whirlwind":
      assert.equal(c.fields.filter((q) => q.kind === "whirl").length, 2);
      break;
    case "machine":
      assert(has("expandShock"));
      break;
    case "ballistic":
      assert.equal(g.ammo.filter((b) => b.guided).length, 5);
      break;
    case "eagle":
      assert.equal(g.en.filter((e) => e.burn === 3).length, 5);
      break;
    case "clone":
      assert(has("moonfall"));
      break;
    case "twin":
      assert(has("grave"));
      break;
    case "fury":
      assert(has("inferno"));
      break;
    case "divine":
      assert.equal(g.ammo.filter((b) => b.left === 99).length, 3);
      break;
    case "punch":
      assert.equal(g.ammo.filter((b) => b.life === 0.22).length, 6);
      break;
  }
  advance(g);
  assert(
    g.en.some((e) => e.hp < 1e6),
    w.id,
  );
  assert.equal(start, g.facingAngle);
  c.glimmer = undefined;
  g.armReady[w.id] = 0;
  g.useArm(w);
  assert(!c.glimmer);
  if (w.spec.trait === "rage") {
    assert.equal(blasts.at(-1).r, g.areaMult);
    assert.equal(blasts.at(-1).d, w.power);
  }
  g.aimRoll = () => 0;
  g.armReady[w.id] = 0;
  g.useArm(w);
  assert.equal(c.glimmer.first, false);
}
for (let mask = 0; mask < 16; mask++) {
  const g = run("archive-spirit-rings"),
    c = g.arsenalCombat;
  enemy(g);
  const fired = [],
    keys = ["areaMult", "projSpeedMult", "durationMult", "growthMult"];
  keys.forEach((k, i) =>
    Object.defineProperty(g, k, { value: mask & (1 << i) ? 1.55 : 1.549 }),
  );
  const tech = c.tech.bind(c);
  c.tech = (t, ...args) => {
    fired.push(t);
    tech(t, ...args);
  };
  g.useArm(g.sidearm);
  assert.deepEqual(
    fired,
    ["machine", "divine", "whirlwind", "eagle"].filter(
      (_, i) => mask & (1 << i),
    ),
  );
}
console.log(
  "Glimmer: 14 first and learned casts, low-HP lockout, 16 ring combinations",
);

function chest(g) {
  const w = g.tuna.current;
  for (let i = g.n(w.id); i < w.maxLevel; i++) g.raise(w.id);
  step(g);
  assert(!g.selector);
  g.openChest("silver");
  assert.equal(g.state, "chest");
  assert.equal(g.chestRewards.filter((x) => x.id === rod).length, 1);
  g.state = "play";
  step(g);
  assert.equal(g.selector.id, rod);
}
{
  const g = run(rod),
    t = g.tuna;
  step(g);
  assert.deepEqual(g.choices, [fish[0].id]);
  g.choose(g.choices[0]);
  chest(g);
  g.choose(fish[0].id);
  assert.equal(t.gain("speed", 1), 40);
  chest(g);
  g.choose(fish[1].id);
  assert.equal(t.gain("speed", 1), 80);
  const e = enemy(g, 9);
  g.drop(g, -4);
  g.drop(e, -11);
  g.drop(e, -11);
  g.pickups(0.01);
  assert.equal(t.vortex, 10);
  t.spin(0.1);
  assert(e.frozen > 0);
  g.pickups(0.01);
  assert.equal(g.state, "play");
  t.spin(10);
  g.pickups(0.01);
  assert.equal(g.state, "chest");
  assert.equal(g.drops.filter((d) => d.n === -11).length, 1);
  g.state = "play";
  g.pickups(0.01);
  assert.equal(g.state, "chest");
  assert(!g.drops.some((d) => d.n === -11));
  g.settle();
  assert.equal(g.save.tunaUnlocked, 3);
}
{
  const g = run(rod),
    t = g.tuna,
    slots = g.owned(false, true);
  step(g);
  for (const [i, w] of fish.entries()) {
    assert(g.choices.includes(w.id));
    assert(!g.choices.includes(miracle));
    g.choose(w.id);
    assert.equal(g.owned(false, true), slots);
    assert.equal(g.activeArms.length, 1);
    assert.equal(g.n(w.id), 1);
    chest(g);
    assert.equal(t.completed.length, i + 1);
  }
  assert(g.choices.includes(miracle));
  g.choose(fish[0].id);
  chest(g);
  g.choose(miracle);
  assert(t.final);
  assert.equal(t.forms.length, 6);
  assert.equal(t.gain("speed", 6), 100 / 6);
  g.ammo = [];
  g.arsenalCombat.fields = [];
  g.useArm(t.current);
  assert.equal(new Set(g.ammo.map((b) => b.form)).size, 5);
  assert(g.arsenalCombat.fields.some((q) => q.kind === "area"));
  g.openChest("silver");
  assert(!g.chestRewards.some((x) => x.id === rod));
  assert.equal(t.completed.length, 7);
}
for (const n of [undefined, -10, 999, "6", 3]) {
  const s = fresh();
  s.tunaUnlocked = n;
  globalThis.localStorage = { pixelSave: JSON.stringify(s) };
  assert.equal(readSave().tunaUnlocked, n === 999 ? 6 : n === 3 ? 3 : 1);
}
console.log(
  "Tuna: six forms, repeats, carry, optional seventh evolution, final split, vortex, two chests and save migration",
);

{
  const g = run(forge),
    c = g.arsenalCombat;
  step(g);
  g.choose("pet:2");
  const p = c.pets[0],
    hp = g.hp;
  assert.equal(p.maxHp, 200);
  assert.equal(p.speed, g.hero.speed * 1.2);
  const e = enemy(g, p.x, p.z);
  c.update(0.001);
  assert(p.hp < 200 && g.hp === hp);
  const before = p.hp;
  c.update(0.001);
  assert.equal(p.hp, before);
  p.hp = 1;
  p.inv = 0;
  c.update(0.001);
  assert.equal(p.down, 12);
  const turn = p.turn;
  c.update(1);
  assert.equal(p.turn, turn);
  assert.equal(p.hp, 0);
  p.down = 0.001;
  advance(g, 1);
  assert.equal(p.hp, 200);
  assert(p.inv > 0);
  assert.equal(g.hp, hp);
}
{
  const g = run("archive-fleuret");
  const e = enemy(g);
  e.mods = [];
  g.hit(e, 3, "sword");
  assert(e.hit > 0);
  assert.equal(g.fragments.length, 0);
  g.hit(e, 1e8, "sword");
  g.hit(e, 1e8, "sword");
  assert.equal(g.fragments.length, 1);
  g.inv = 2;
  g.hurt(10, e);
  assert(!g.bloodSpray);
  g.inv = 0;
  g.hurt(10, e);
  assert(g.bloodSpray);
  assert.equal(g.bloodSpray.dir, Math.PI);
  for (let i = 0; i < 30; i++) step(g);
  assert.equal(g.fragments.length, 0);
}
{
  const g = run("archive-fleuret");
  g.time = 599.99;
  const m = g.spawn("armor", 0, 0, "mini", 0, { x: g.x, z: g.z });
  g.time = 601;
  g.kill(m, "sword");
  const drop = g.drops.find((q) => q.n === -11);
  assert.equal(drop.tier, "bronze");
  assert.equal(g.chestTierAt(600), "silver");
  const equip = () => {
    for (const w of base.slice(0, 4)) {
      g.level[w.id] = 8;
      g.level[w.evolveWith] = 1;
    }
  };
  equip();
  g.rng = () => 0;
  g.pickups(0.01);
  assert.equal(g.chestTier, "bronze");
  assert.equal(g.evo.size, 0);
  assert.equal(g.chestRewards.length, 5);
  g.openChest("silver");
  assert.equal(g.evo.size, 1);
  assert.equal(g.chestRewards.length, 5);
  g.openChest("multi");
  assert.equal(g.evo.size, 4);
  const slots = g.owned(false, true);
  g.openChest("gold");
  const gift = g.drops.find((q) => q.n === -16);
  assert(gift);
  assert.equal(g.n(gift.gift), 0);
  g.state = "play";
  g.x = gift.x;
  g.z = gift.z;
  g.pickups(0.01);
  assert.equal(g.n(gift.gift), 1);
  assert.equal(g.owned(false, true), slots);
}
{
  const g = run("archive-fleuret");
  g.cfg.inverse = true;
  g.arcanas = [1, 2, 3];
  g.drop(g, -12);
  g.pickups(0.01);
  assert.equal(g.state, "arcana");
  g.state = "play";
  g.arcanas.push(4);
  g.drop(g, -12);
  g.pickups(0.01);
  assert.equal(g.state, "chest");
  assert.equal(g.chestTier, "bronze");
}
{
  const g = run(fish[0].id);
  g.level[fish[0].id] = 6;
  g.openChest("bronze");
  assert(!g.tuna.pending);
  g.openChest("silver");
  assert(g.tuna.pending);
}
const catalysts = {
  whirlwind: "duration",
  kick: "regen",
  eagle: "might",
  clone: "armor",
  twin: "ashBox",
  fury: "curse",
  rage: "greed",
};
let second = 0;
for (const w of weapons) {
  const g = run(w.id),
    c = g.arsenalCombat;
  const e = enemy(g);
  g.aimRoll = () => 0;
  g.level[w.id] = w.maxLevel;
  assert(!c.canEvolve(w));
  g.useArm(w);
  advance(g, 14);
  const req = catalysts[w.spec.trait];
  if (req) {
    delete g.level[req];
    assert(!c.canEvolve(w), w.id);
    g.level[req] = 1;
  }
  assert(c.canEvolve(w), w.id);
  g.rng = () => 0.99;
  g.openChest("bronze");
  assert(!c.evolved.size);
  g.openChest("silver");
  assert.equal(c.evolved.get(w.id), w.evolution);
  const chained = !req;
  assert.equal(g.n(w.id), chained ? 1 : w.maxLevel);
  g.level[w.id] = w.maxLevel;
  assert(!c.canEvolve(w));
  g.useArm(w);
  advance(g, 26);
  assert(c.learned.has(w.evolution));
  assert(c.glimmer.name);
  if (chained) {
    second++;
    assert(c.canEvolve(w));
    g.openChest("silver");
    assert.notEqual(c.evolved.get(w.id), w.evolution);
    g.useArm(w);
    advance(g, 26);
    assert(c.learned.has(c.evolved.get(w.id)));
  }
  assert(!c.canEvolve(w));
  assert(Number.isFinite(e.hp));
}
assert.equal(second, 7);
{
  const g = run("archive-spirit-rings"),
    w = g.sidearm,
    c = g.arsenalCombat;
  g.level = { [w.id]: 8 };
  for (const [i, p] of passives.slice(0, 5).entries()) {
    assert(!c.canEvolve(w));
    g.level[p.id] = p.maxLevel;
  }
  assert(c.canEvolve(w));
  g.openChest("silver");
  assert.equal(c.evolved.get(w.id), w.evolution);
  const e = enemy(g, 1);
  g.useArm(w);
  assert(e.hp < 1e6);
}
{
  const g = run("archive-fleuret"),
    w = g.sidearm,
    c = g.arsenalCombat;
  enemy(g);
  let luck = 0;
  Object.defineProperty(g, "luck", { get: () => luck });
  for (const [lv, l, learned, expected] of [
    [1, 0, false, 0.06],
    [6, 0, false, 0.084],
    [1, 1, false, 0.12],
    [1, 0, true, 0.16],
    [6, 12, true, 0.75],
  ]) {
    g.level[w.id] = lv;
    luck = l;
    let hits = 0;
    for (let i = 0; i < 1000; i++) {
      c.learned.clear();
      if (learned) c.learned.add(w.id);
      g.aimRoll = () => (i + 0.5) / 1000;
      c.pendingTech = [];
      c.glimmer = undefined;
      g.fx = [];
      g.numbers = [];
      g.armReady[w.id] = 0;
      g.useArm(w);
      if (c.glimmer) hits++;
    }
    assert.equal(hits, expected * 1000);
  }
}
console.log(
  "Impact, companion HP, chest tiers, 15 first and 7 second evolutions, 5000 glimmer rolls passed",
);
