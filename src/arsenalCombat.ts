import type { Run, Mob, V, Bullet } from "./game";
import { passives, armIndex, armGain, type Arm, type ArmSpec } from "./data";
const { PI, sin, cos, min, max, floor, abs, atan2 } = Math,
  TAU = 2 * PI;
const dist = (a: V, b: V) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a: V, b: V) => atan2(b.z - a.z, b.x - a.x);
const offset = (p: V, d: number, a: number) => ({
  x: p.x + d * cos(a),
  z: p.z + d * sin(a),
});
// [passive, first evolved technique, second form, final technique, wind-up frames]
const paths: Record<string, [string, string, string, string, number]> = {
  carve: ["", "惊雷突进", "西洋刺剑", "极突", 5],
  swallow: ["", "气刃", "昼光之刃", "生命之雨", 6],
  whirlwind: ["duration", "双洪流", "", "", 8],
  upward: ["", "截击", "加拉廷", "破坏斩", 9],
  punch: ["", "神龙火拳", "鎏金之手", "千手", 4],
  kick: ["regen", "三龙踢", "", "", 6],
  machine: ["", "轰击", "分歧之枪", "日光雨", 5],
  ballistic: ["", "人造冰雹", "太阳神火箭炮", "宇宙狂欢", 8],
  eagle: ["might", "跳弹", "", "", 5],
  clone: ["armor", "万花筒", "", "", 7],
  twin: ["ashBox", "散花", "", "", 8],
  fury: ["curse", "逆三角", "", "", 9],
  rage: ["greed", "绯红先驱", "", "", 5],
  divine: ["", "星尘", "罗恩格林", "三位一体", 6],
  rings: ["", "混沌灾变", "", "", 6],
};
const techNames: Record<string, string> = {
  carve: "晶刻",
  swallow: "燕返",
  whirlwind: "双旋",
  upward: "猛牛",
  punch: "罗刹",
  kick: "雷踢",
  machine: "冲击波",
  ballistic: "弹道齐射",
  eagle: "鹰火",
  clone: "月落",
  twin: "掘墓",
  fury: "狱火",
  rage: "血怒",
  divine: "神枪",
};
export const familiars = [
  ["花精", "refectio", "在脚下展开治疗阵", "#8affb2"],
  ["朱雀", "raging-fire", "标记敌群，延迟喷发火焰", "#ff7355"],
  ["雷龙", "fulgur", "雷击最近目标并波及周围", "#ffdc60"],
  ["霜虎", "ice-fang", "沿直线升起冰牙，冻结敌人", "#7ce5ff"],
  ["岩龟", "rock-riot", "投出穿透岩块", "#bea28d"],
  ["南瓜魔", "curved-knife", "交替投掷弯刀与爆弹", "#ff983e"],
  ["小恶魔", "trident", "三叉戟扇射", "#f66d9c"],
  ["幽魂", "summon-spirit", "放出追踪灵火", "#b7e7ff"],
  ["苦蝶", "garlic", "绕身释放驱魔波", "#d99fff"],
  ["木杖灵", "magic-wand", "轮换魔弹、火球与落雷", "#92c958"],
].map(([name, key, text, color], i) => ({
  id: "pet:" + i,
  name,
  key,
  text,
  color,
  icon: armIndex.get("archive-" + key)!,
}));
type Pet = V & {
  hp: number;
  maxHp: number;
  speed: number;
  level: number;
  amount: number;
  inv: number;
  down: number;
  info: (typeof familiars)[number];
  wait: number;
  turn: number;
};
type Field = V & {
  turn?: number;
  frozen?: number;
  clock?: V;
  id: string;
  kind: string;
  r: number;
  damage: number;
  life: number;
  total: number;
  next: number;
  a: number;
  phase: number;
};
export class ArsenalCombat {
  fields: Field[] = [];
  casts: Record<string, number> = {};
  private anchors = new Map<string, V>();
  private movingTime = 0;
  private lastAngle = 0;
  private lastLeft = false;
  private chicken = 0;
  private stored = 0;
  private lastHits = 0;
  private streak = 0;
  private nextClock = 0;
  private clockUntil = 0;
  private overheal = false;
  bosses = 0;
  vengeance = 0;
  moon = false;
  constructor(private g: Run) {}
  onHeal() {
    if (this.g.n("archive-guardian-s-targe")) this.overheal = true;
  }
  private targets(p: V, r = 15) {
    const g = this.g,
      out: Mob[] = [];
    g.near(p, r, (e) => {
      if (g.hostile(e)) out.push(e);
    });
    return out.sort((a, b) => dist(a, p) - dist(b, p));
  }
  private blast(p: V, r: number, d: number, id: string, fx = "fireWave") {
    const g = this.g;
    g.effect(p, fx, r);
    g.near(p, r, (e) => g.hit(e, d, id));
  }
  pets: Pet[] = [];
  petOptions() {
    return familiars
      .filter((f) => !this.pets.some((p) => p.info === f))
      .map((f) => f.id);
  }
  summon(id: string) {
    const info = familiars.find((f) => f.id === id);
    if (info && this.petOptions().includes(id))
      this.pets.push({
        info,
        hp: 200,
        maxHp: 200,
        speed: 1.2 * this.g.hero.speed,
        level: this.g.lv,
        amount: 1,
        inv: 0,
        down: 0,
        wait: 0,
        turn: 0,
        ...offset(this.g, 1.6, 0),
      });
  }
  private companions(dt: number) {
    const g = this.g;
    for (const [i, p] of this.pets.entries()) {
      if (p.down > 0) {
        p.down = max(0, p.down - dt);
        if (p.down > 0) continue;
        p.hp = p.maxHp;
        p.inv = 2;
        Object.assign(p, offset(g, 1.6, 0));
        g.effect(p, "healWave", 1);
      }
      p.inv = max(0, p.inv - dt);
      p.level = max(p.level, g.lv);
      const n = (p.amount = 1 + min(3, floor(p.level / 20)));
      const goal = offset(g, 1.9, g.time * 1.7 + (i * TAU) / this.pets.length);
      const delta = dist(p, goal);
      if (delta > 15) Object.assign(p, goal);
      else
        Object.assign(p, offset(p, min(delta, p.speed * dt), angle(p, goal)));
      g.bound(p);
      if (!p.inv)
        g.near(p, 2.5, (m) => {
          if (p.inv || !g.hostile(m) || m.frozen > 0 || dist(m, p) > m.r + 0.32)
            return;
          p.hp = max(0, p.hp - (m.kind === 3 ? 28 : 12));
          p.inv = 0.65;
          if (!p.hp) {
            p.down = 12;
            g.effect(p, "ring", 1);
          }
        });
      if (p.down) continue;
      p.wait -= dt;
      if (p.wait > 0) continue;
      const { key, icon } = p.info,
        targets = this.targets(p);
      if (!targets.length && !["refectio", "garlic"].includes(key)) {
        p.wait = 0.15;
        continue;
      }
      const mode =
        key === "magic-wand"
          ? ["magic-wand", "fire-wand", "fulgur"][p.turn % 3]
          : key === "curved-knife" && p.turn % 2
            ? "troll-bomb"
            : key;
      const id = "archive-" + mode,
        d = icon.power;
      p.turn++;
      p.wait = mode === "refectio" ? 5 : 1.65;
      for (let j = 0; j < n; j++) {
        const target = targets[j % targets.length] || g,
          a = angle(p, target) + (j - (n - 1) / 2) * 0.12;
        switch (mode) {
          case "refectio":
            this.field(offset(g, 0.45, j * 2), id, "heal", 2.2, 0, 2.4);
            break;
          case "raging-fire":
            this.field(target, id, "flare", 2, d * 2, 0.5 + j * 0.12);
            break;
          case "fulgur":
            this.blast(target, 1.8, d * 2, id, "bolt");
            break;
          case "ice-fang":
            for (let h = 1; h <= 5; h++)
              this.field(offset(p, h * 1.45, a), id, "ice", 0.9, d * 0.45, 1.1);
            break;
          case "garlic":
            this.blast(p, 3, d, id, "holyWave");
            break;
          default: {
            const count = mode === "trident" ? 3 : 1;
            for (let k = 0; k < count; k++) {
              g.fire(p, id, a + (k - (count - 1) / 2) * 0.26, 1, d);
              const b = g.ammo[g.ammo.length - 1];
              b.delay = j * 0.09;
              if (mode === "rock-riot") {
                b.left = 5;
                b.size = 1.8;
                b.velocity = 0.7;
              }
              if (mode === "summon-spirit") b.guided = true;
            }
          }
        }
      }
    }
  }
  private roam(q: Field, dt: number) {
    const g = this.g;
    if (q.frozen && q.frozen > 0) {
      q.frozen -= dt;
      return;
    }
    if ((q.turn = (q.turn ?? 0) - dt) <= 0) {
      q.turn = 0.45 + g.aimRoll();
      q.a += (g.aimRoll() - 0.5) * 2.8;
    }
    if (abs(q.x - g.x) > g.viewX * 0.86 || abs(q.z - g.z) > g.viewZ * 0.86)
      q.a = angle(q, g);
    Object.assign(q, offset(q, dt * 5 * q.phase * g.projSpeedMult, q.a));
    if (q.next > 0) return;
    q.next = 0.24;
    const idx = g.drops.findIndex(
      (d) =>
        [-9, -13, -14, -5].includes(d.n) && d !== q.clock && dist(q, d) < 1.25,
    );
    if (idx >= 0) {
      const drop = g.drops[idx];
      if (drop.n === -5) {
        q.clock = drop;
        q.frozen = 1.8;
        g.effect(q, "frost", 1);
        return;
      }
      g.drops.splice(idx, 1);
      if (drop.n === -9) {
        this.chicken++;
        g.effect(q, "healWave", 1);
      }
      if (drop.n === -13) q.phase *= 2;
      if (drop.n === -14) {
        q.life = 0;
        this.blast(q, 3.6, q.damage * 4, q.id);
        return;
      }
    }
    const friend = this.fields.find(
      (o) =>
        o !== q &&
        o.life > 0 &&
        (o.frozen ?? 0) <= 0 &&
        o.kind === "cat" &&
        dist(o, q) < 1.2,
    );
    const luck = max(0.1, 1 + g.luck),
      chance = luck * 1.1 ** min(25, this.chicken);
    if (friend && g.aimRoll() < 0.35 * chance) {
      friend.life = q.life = 0;
      this.field(
        q,
        q.id,
        "scuffle",
        2.6 * g.areaMult,
        q.damage + this.chicken,
        2 * g.durationMult,
      );
      return;
    }
    if (dist(q, g) < 0.85 && this.chicken < 25 && g.aimRoll() < 0.08 / chance)
      g.hurt(4);
    if (g.aimRoll() < 0.55 * chance)
      g.near(q, q.r + 1, (e) => {
        if (dist(q, e) <= q.r + e.r) {
          g.hit(e, q.damage + this.chicken, q.id);
          g.effect(e, "slash", 1.1, q.a, 0.7);
        }
      });
  }
  field(
    p: V,
    id: string,
    kind: string,
    r: number,
    damage: number,
    life: number,
    a = 0,
    phase = 0,
  ) {
    if (this.fields.length >= 128) this.fields.shift();
    this.fields.push({
      x: p.x,
      z: p.z,
      id,
      kind,
      r,
      damage,
      life,
      total: life,
      next: 0,
      a,
      phase,
    });
  }
  update(dt: number) {
    const g = this.g;
    this.releaseTech();
    this.companions(dt);
    this.movingTime = g.moving ? this.movingTime + dt : 0;
    this.vengeance = max(0, this.vengeance - dt);
    const damaged = g.hits !== this.lastHits;
    this.lastHits = g.hits;
    for (const w of g.activeArms) {
      const t = w.spec?.trait;
      if (damaged && t === "vengeance") this.vengeance = 4;
      if (
        (damaged &&
          ((["combo", "night", "scream", "sword", "shield"].includes(t || "") &&
            w.id !== "archive-alucart-sworb") ||
            (t === "bat" && g.aimRoll() < 0.5))) ||
        (t === "guard" && this.overheal) ||
        (t === "misery" &&
          g.moving &&
          cos(g.facingAngle - this.lastAngle) < 0.99)
      )
        g.armReady[w.id] = 0;
      if (t === "turn" && this.lastLeft !== g.facingLeft)
        this.blast(g, 4 * g.areaMult, w.power * 2, w.id, "holyWave");
    }
    this.lastAngle = g.facingAngle;
    this.lastLeft = g.facingLeft;
    this.overheal = false;
    this.moon = false;
    for (const q of this.fields) {
      const k = q.kind,
        age = q.total - q.life;
      q.life -= dt;
      q.next -= dt;
      if (k === "cat") {
        if (q.life > 0) this.roam(q, dt);
        continue;
      }
      if (["flare", "moonfall", "grave"].includes(k)) {
        if (q.life <= 0)
          this.blast(
            q,
            q.r,
            q.damage,
            q.id,
            k === "flare" ? "fireWave" : k === "grave" ? "slam" : "bladeHit",
          );
        continue;
      }

      if (
        [
          "bible",
          "beads",
          "heart",
          "planet",
          "block",
          "whirl",
          "frog",
          "xp",
          "bat",
          "guard",
          "shadow",
        ].includes(k)
      ) {
        const spec = armIndex.get(q.id)!.spec!;
        const speed =
          (spec.noSpeed ? 1 : g.projSpeedMult) *
          (1 + armGain(spec, "speed", g.n(q.id)) / 100);
        const a = q.a + age * (k === "planet" ? 1.4 : 2.8) * speed;
        const orbit = q.phase + (k === "frog" ? sin(age * 6) * 1.5 : 0);
        Object.assign(q, offset(g, orbit, a));
        if (k === "block" || k === "guard")
          for (const b of g.ammo) if (b.bad && dist(b, q) < 1) b.life = 0;
      } else if (
        k === "debris" ||
        k === "follow" ||
        k === "fire" ||
        k === "iceHead" ||
        k === "vengeance"
      )
        Object.assign(q, offset(g, q.phase, q.a));
      else if (k === "bubbles" || k === "hex") {
        q.x += dt * 2 * cos(q.a);
        q.z += dt * 2 * sin(q.a);
      }
      if (k === "moon" && dist(g, q) < q.r) this.moon = true;
      if (k === "drill" && !g.moving) {
        g.fire(q, q.id, g.facingAngle, 1, q.damage * 3);
        q.life = 0;
      }
      if (k === "mine") {
        if (dist(g, q) < q.r) {
          for (let j = 0; j < 3 + g.amountBonus; j++)
            this.blast(offset(q, 1.4, j * 2.4), 2, q.damage, q.id);
          q.life = 0;
        }
        continue;
      }
      if (q.life <= 0) {
        if (k === "rage" || (k === "mirage" && g.aimRoll() < 0.4))
          this.blast(q, q.r * 1.6, q.damage * 3, q.id);
        continue;
      }
      if (q.next > 0) continue;
      q.next =
        k === "frog"
          ? 0.52
          : k === "scuffle"
            ? 0.09
            : k === "area"
              ? 0.3 / (1 + q.phase)
              : 0.32;
      if (k === "heal") {
        if (dist(g, q) < q.r) g.heal(0.65);
        for (const p of this.pets)
          if (!p.down && dist(p, q) < q.r) p.hp = min(p.maxHp, p.hp + 1);
      }
      if (k === "debris" || k === "guard" || k === "vengeance") {
        const e = this.targets(q)[0];
        if (e) {
          g.fire(q, q.id, angle(q, e), 1, q.damage);
          const spec = armIndex.get(q.id)!.spec!,
            b = g.ammo[g.ammo.length - 1];
          b.left = 1 + armGain(spec, "pierce", g.n(q.id));
          b.velocity = 1 + armGain(spec, "speed", g.n(q.id)) / 100;
        }
      }
      if (k === "heal") continue;
      if (k === "xp") {
        const d = g.drops.find((d) => d.n > 0 && dist(q, d) < 4);
        if (d && g.aimRoll() < 0.45) d.pull = true;
      }
      const r = this.radius(q);
      g.near(q, r + 1.5, (e) => {
        if (dist(q, e) > r + e.r) return;
        if (k === "mirage" || k === "ice" || k === "iceHead")
          g.freezeMob(e, 0.65);
        if (k === "fire" || k === "firewall" || k === "inferno") e.burn = 2;
        if (k === "shadow" && g.aimRoll() < 0.45) {
          e.slow = 0.5;
          e.slowEnd = 2;
        }
        g.hit(e, q.damage, q.id);
      });
    }
    this.fields = this.fields.filter((q) => q.life > 0);
  }
  radius(q: Field) {
    return (
      q.r * (q.kind.startsWith("expand") ? 1 - (0.85 * q.life) / q.total : 1)
    );
  }
  private scale(t: string) {
    const g = this.g;
    switch (t) {
      case "sprint":
        return 1 + min(2, this.movingTime * 0.35);
      case "growth":
        return g.growthMult;
      case "boss":
        return 1 + this.bosses * 0.25;
      case "speed":
      case "string":
      case "carve":
        return g.projSpeedMult;
      case "duration":
      case "whirlwind":
        return g.durationMult;
      case "might":
      case "far":
        return g.mightMult;
      case "iron":
        return 1 + 0.2 * g.armorStat;
      case "beads":
        return 1 + abs(g.curseMult - g.luck);
      case "hex":
        return g.curseMult;
      case "inferno":
        return 1 + Math.log2(1 + g.stats.kill) * 0.12;
      case "night":
        return g.greedMult;
      case "expandFire":
      case "expand":
        return g.areaMult;
      case "seasons":
        return g.durationMult * (1 + g.amountBonus * 0.25);
      case "kick":
        return g.hp >= g.max ? 2 : 1;
      case "tongue":
      case "flail":
        return 1 + g.naturalRecovery * 0.3;
      case "arrow":
      case "misery":
        return 1 + 0.35 * g.amountBonus;
      case "dash":
        return (g.areaMult * g.moveSpeedStat) / g.hero.speed;
      case "planet":
        return 1 + Math.log2(1 + g.stats.gold) * 0.15;
      case "vanitas":
        return 1 + g.max / 200;
      case "hydro":
        return g.durationMult * g.projSpeedMult;
      case "glass":
        return 1 + Number(g.moving) * 0.5 + Number(g.time < this.clockUntil);
      default:
        return 1;
    }
  }
  clockPickup() {
    this.clockUntil = this.g.time + 3.5;
  }
  evolved = new Map<string, string>();
  private finalForms = new Set<string>();
  private pendingTech: {
    at: number;
    id: string;
    dir: number;
    d: number;
    t: string;
    rank: number;
  }[] = [];
  private stage(id: string) {
    return this.finalForms.has(id) && paths[armIndex.get(id)!.spec!.trait!][2]
      ? 2
      : this.evolved.has(id)
        ? 1
        : 0;
  }
  private learnedKey(id: string) {
    return this.evolved.get(id) ?? id;
  }
  canEvolve(w: Arm) {
    const g = this.g,
      t = w.spec?.trait || "",
      path = paths[t];
    if (
      !path ||
      (!w.spec?.tech && t !== "rings") ||
      g.n(w.id) < w.maxLevel ||
      this.finalForms.has(w.id)
    )
      return false;
    if (t === "rings")
      return (
        !this.evolved.has(w.id) &&
        passives.filter((p) => g.n(p.id) >= p.maxLevel).length >= 5
      );
    return (
      this.learned.has(this.learnedKey(w.id)) && (!path[0] || g.n(path[0]) > 0)
    );
  }
  evolutionHint(w: Arm) {
    const t = w.spec?.trait || "",
      path = paths[t];
    if (!path || (!w.spec?.tech && t !== "rings")) return "";
    if (this.finalForms.has(w.id)) return "终阶";
    if (t === "rings")
      return this.evolved.has(w.id) ? "混沌灾变" : "满级 + 五件满级被动 + 银箱";
    const passive = passives.find((p) => p.id === path[0]);
    return (
      "满级 + " +
      (this.learned.has(this.learnedKey(w.id)) ? "已领悟" : "待领悟") +
      (passive ? " + " + passive.name : "") +
      " + 银箱"
    );
  }
  evolve(w: Arm) {
    if (!this.canEvolve(w)) throw Error("Invalid evolution " + w.id);
    const path = paths[w.spec!.trait!],
      id = w.id,
      second = this.evolved.has(id);
    const name = second ? path[2] : w.evolution;
    this.evolved.set(id, name);
    this.g.armReady[id] = this.g.time;
    if (second || !path[2]) this.finalForms.add(id);
    else this.g.level[id] = 1;
    return name;
  }
  chance(w: Arm) {
    const g = this.g,
      learned = this.learned.has(this.learnedKey(w.id));
    // Per eligible attack, capped to keep repeated rolls meaningful at high Luck.
    return min(
      0.75,
      (learned ? 0.16 : 0.06) *
        (1 + max(0, g.luck)) *
        (1 + 0.08 * (g.n(w.id) - 1)),
    );
  }
  private releaseTech() {
    const g = this.g;
    while (this.pendingTech.length && this.pendingTech[0].at <= g.time + 1e-7) {
      const { id, t, d, dir, rank } = this.pendingTech.shift()!;
      const targets = this.targets(g);
      if (!rank) {
        this.tech(t, id, d, dir);
        continue;
      }
      const A = g.areaMult;
      switch (t) {
        case "carve":
        case "divine":
          for (let j = -rank; j <= rank; j++)
            this.tech(
              "divine",
              id,
              d * (t === "divine" && rank === 2 ? 1.5 : 1),
              dir + j * 0.23,
            );
          break;
        case "swallow":
          if (rank === 1) this.field(g, id, "expandShock", 7 * A, 5 * d, 0.72);
          else
            for (const m of targets.slice(0, 6))
              this.blast(m, 2 * A, d * 3, id, "holyWave");
          break;
        case "upward":
          this.tech("upward", id, d * 1.5, dir);
          this.tech("upward", id, d, dir + PI);
          if (rank === 2) this.blast(g, 5 * A, d * 3, id, "slam");
          break;
        case "punch":
          this.tech("punch", id, d * 1.5, dir);
          if (rank === 1)
            this.field(offset(g, 3, dir), id, "inferno", 2 * A, d, 1);
          else this.tech("whirlwind", id, d, dir);
          break;
        case "machine":
        case "ballistic":
          for (const [j, m] of targets.slice(0, rank * 4).entries()) {
            this.field(
              m,
              id,
              t === "machine" ? "flare" : "grave",
              2 * A,
              d * 3,
              0.08 + j * 0.07,
            );
            if (t === "ballistic") g.freezeMob(m, 0.6);
          }
          break;
        case "whirlwind":
          this.tech(t, id, d, dir);
          this.tech(t, id, d, dir + PI / 2);
          break;
        case "kick":
          for (const delta of [-0.75, 0, 0.75])
            this.blast(offset(g, 2.5, dir + delta), 2 * A, d * 3, id, "bolt");
          break;
        case "eagle":
          for (const m of targets.slice(0, 5)) {
            g.fire(g, id, angle(g, m), 1, d * 2);
            const b = g.ammo[g.ammo.length - 1];
            b.bounces = 4;
            b.left = 5;
          }
          break;
        case "clone":
          for (const m of targets.slice(0, 6))
            this.field(m, id, "moonfall", 2 * A, d * 3, 0.25);
          break;
        case "twin":
          for (let j = 0; j < 10; j++)
            g.fire(g, id, dir + (j * TAU) / 10, 1, d * 2);
          break;
        case "fury":
          for (let j = 0; j < 3; j++)
            this.field(
              offset(g, 3, dir + (j * TAU) / 3),
              id,
              "inferno",
              3 * A,
              d * 2,
              2,
            );
          break;
        case "rage":
          for (const m of targets.slice(0, 4))
            this.blast(m, 2 * A, d * 2 * g.greedMult, id, "bladeHit");
          if (targets.length) g.heal(1);
          break;
      }
    }
  }
  learned = new Set<string>();
  glimmer?: { release: number; name: string; until: number; first: boolean };
  private desperate = new Set<string>();
  private tech(t: string, id: string, d: number, a: number) {
    const g = this.g,
      A = g.areaMult,
      targets = this.targets(g);
    const shot = (
      p: V,
      dir: number,
      delay: number,
      size: number,
      pierce: number,
    ) => {
      g.fire(p, id, dir, 1, d * 2);
      const b = g.ammo[g.ammo.length - 1];
      b.delay = delay;
      b.left = pierce;
      b.size = size * A;
      return b;
    };
    switch (t) {
      case "carve":
        for (let i = 1; i <= 4; i++)
          this.blast(offset(g, 1.35 * i, a), 1.1 * A, d * 1.5, id, "frost");
        break;
      case "swallow":
        shot(g, a, 0, 1.4, 12);
        shot(offset(g, 6, a), a + PI, 0.25, 1.4, 12);
        break;
      case "whirlwind":
        for (const dir of [a, a + PI])
          this.field(g, id, "whirl", 1.4 * A, d, 2 * g.durationMult, dir, 2.4);
        break;
      case "upward":
        for (let i = 1; i <= 3; i++)
          this.blast(offset(g, 2 * i, a), 1.7 * A, d * 2, id, "slam");
        break;
      case "punch":
        for (let i = 0; i < 6; i++)
          shot(
            g,
            (g.facingLeft ? PI : 0) + (i % 2 ? -0.09 : 0.09),
            i * 0.055,
            1,
            2,
          ).life = 0.22;
        break;
      case "kick":
        this.blast(offset(g, 1.8, a), 2 * A, d * 2, id, "slam");
        for (const m of targets.slice(0, 3))
          this.blast(m, 1.1 * A, d, id, "bolt");
        break;
      case "machine":
        this.field(g, id, "expandShock", 7 * A, d * 1.5, 0.72);
        break;
      case "ballistic":
        for (let i = 0; i < 5; i++)
          shot(g, a + (i - 2) * 0.6, i * 0.1, 1.2, 1).guided = true;
        break;
      case "eagle":
        for (const m of targets.slice(0, 5)) {
          m.burn = 3;
          this.blast(m, 1.25 * A, d * 1.5, id);
        }
        break;
      case "clone":
        for (const m of targets.slice(0, 3)) {
          this.field(m, id, "moonfall", 1.8 * A, d * 2, 0.42);
          g.effect(m, "bladeHit", 1.8);
        }
        break;
      case "twin":
        for (const sign of [-1, 1])
          for (let i = 1; i <= 3; i++)
            this.field(
              offset(g, sign * i * 1.7, 0),
              id,
              "grave",
              1.3 * A,
              d * 2,
              i * 0.16,
            );
        break;
      case "fury":
        for (let j = 0; j < 6; j++)
          this.field(
            offset(g, 3, a + (j * TAU) / 6),
            id,
            "inferno",
            1.8 * A,
            d,
            1.8,
          );
        break;
      case "rage":
        for (
          let j = 0;
          j <
            2 +
              g.amountBonus +
              armGain(armIndex.get(id)!.spec!, "amount", g.n(id)) &&
          targets.length;
          j++
        )
          this.blast(targets[j % targets.length], 2 * A, 2 * d, id, "bladeHit");
        break;
      case "divine":
        for (let j = -1; j <= 1; j++)
          shot(
            offset(g, j * 0.8, a + PI / 2),
            a,
            0.1 * abs(j),
            1.6,
            99,
          ).velocity = 1.55;
        break;
    }
  }
  cast(w: Arm, power: number, interval: number, linked = false) {
    const g = this.g,
      { id } = w,
      s = w.spec!,
      k = s.archetype,
      t = s.trait || "",
      lv = g.n(id),
      roll = g.aimRoll;
    const n = (this.casts[id] = (this.casts[id] || 0) + 1),
      A = g.areaMult * (1 + armGain(s, "area", lv) / 100),
      D = s.noDuration ? 1 : g.durationMult,
      speed = 1 + armGain(s, "speed", lv) / 100,
      duration = armGain(s, "duration", lv),
      extra = g.amountBonus;
    let a = g.facingAngle,
      count =
        (s.count || 1) + armGain(s, "amount", lv) + (s.addAmount ? extra : 0),
      d =
        power *
        this.scale(t) *
        (this.stage(id) === 2
          ? 2.8
          : this.stage(id)
            ? paths[t][2]
              ? 2.2
              : 1.5
            : 1);
    const fan = (dir: number, num: number, p: V = g, spread = 0.14) => {
      for (let i = 0; i < num; i++) {
        const bdir = dir + (i - (num - 1) / 2) * spread;
        g.fire(p, id, bdir, 1, d);
        const b = g.ammo[g.ammo.length - 1];
        b.left = (s.pierce || 1) + armGain(s, "pierce", lv);
        b.size = A;
        b.life = (0.8 + duration) * D;
        if (s.noDuration)
          b.life = (15 + 0.72 * lv) / (22 * (s.noSpeed ? 1 : g.projSpeedMult));
        b.bounces += s.bounce || 0;
        b.velocity = (s.speed || 1) * speed;
        if (t === "axe") {
          b.size = 1 + 2 * A;
          b.life = 1.1;
          b.a =
            (g.facingLeft ? -PI + 0.99 : -0.99) + (i - (num - 1) / 2) * 0.22;
          b.delay = i * 0.095;
        }
        if (t === "wall")
          b.life =
            (4 * (g.viewX + g.viewZ)) / (22 * g.projSpeedMult * b.velocity);
        if (t === "bomb") b.velocity = 0.55;
        if (t === "cart") b.bounces += extra;
        if (t === "hats") {
          b.velocity = 0.5 + roll();
          b.bounces += floor(roll() * 4);
          b.damage *= 0.6 + roll();
        }
        if (t === "speed" && k === "tuna") b.velocity *= 1.1;
        if (t === "venom" && g.projSpeedMult >= max(g.mightMult, D))
          b.velocity *= 1.6;
        if (t === "venom" && g.mightMult > max(g.projSpeedMult, D))
          b.damage *= 1.6;
        if (t === "venom" && D > max(g.projSpeedMult, g.mightMult)) b.life *= 2;
        if (t === "short" || t === "punch") b.life = 0.14;
        if (t === "flail" || t === "linger" || t === "ice" || t === "shield")
          b.life = 1.7 * D;
        if (k === "bounce")
          b.life = (1.9 + duration) * D + (t === "globus" ? 0.4 * extra : 0);
        if (k === "return") b.life = t === "cross" ? 1.55 : 1.15;
        if (
          ["six", "rifle", "machine", "decay", "quick"].includes(t) ||
          (k === "aim" && !t)
        ) {
          b.a = dir;
          b.delay =
            i * (t === "quick" ? 0.1 - 0.02 * floor(lv / 2) + 0.02 : 0.075);
        }
        b.total = b.life;
      }
    };
    if (s.tech) {
      const key = this.learnedKey(id),
        rank = this.stage(id);
      if (g.hp > g.max * 0.3) this.desperate.delete(id);
      const forced = g.hp <= g.max * 0.2 && !this.desperate.has(id);
      const first = !this.learned.has(key);
      if ((forced || roll() < this.chance(w)) && this.targets(g).length) {
        if (forced) this.desperate.add(id);
        this.learned.add(key);
        const path = paths[t],
          name = rank === 2 ? path[3] : rank ? path[1] : techNames[t];
        const frames = path[4] + (first ? 3 : 0);
        this.glimmer = {
          name,
          until: g.time + 1,
          first,
          release: g.time + frames / 60,
        };
        if (first) g.msg("闪悟 · " + name);
        const queue = (frame: number, dir: number) =>
          this.pendingTech.push({
            at: g.time + frame / 60,
            id,
            dir,
            d,
            t,
            rank,
          });
        queue(frames, a);
        if (!first && t !== "rage" && roll() < min(0.5, 0.1 * (1 + g.luck)))
          queue(frames + 9, a + PI / 5);
        this.pendingTech.sort((x, y) => x.at - y.at);
        if (t === "rage" && !rank) return true;
      }
    }
    if (t === "drain") g.hp = max(min(1, g.hp), g.hp - 2);
    if (g.moving && (t === "flowers" || t === "haste"))
      g.armReady[id] = g.time + (g.armReady[id] - g.time) * 0.55;
    if (t === "claw")
      g.armReady[id] =
        g.time + (g.armReady[id] - g.time) * (0.35 + (0.65 * g.hp) / g.max);
    switch (k) {
      case "whip":
      case "cone":
      case "aura": {
        if (k === "whip" && !t) {
          for (let j = 0; j < count; j++) {
            const dir = (g.facingLeft ? PI : 0) + PI * (j % 2);
            const p = { x: g.x, z: g.z - floor(j / 2) * 0.7 };
            g.effect(p, "slash", 5.5 * A, dir, 0.4);
            g.near(p, 5.5 * A, (e) => {
              if (
                (e.x - p.x) * cos(dir) >= 0 &&
                abs(e.z - p.z) <= 1.35 * A + e.r
              )
                g.hit(e, d, id);
            });
          }
          return true;
        }
        if (k === "whip") a = (n % 2 ? 0 : PI) + (g.facingLeft ? PI : 0);
        const r =
          (k === "whip"
            ? 5.5
            : t === "fist"
              ? 2.25
              : t === "divine"
                ? 5
                : 3.6) * A;
        if (t === "invincible") g.inv = max(g.inv, 0.55);
        if (t === "combo" || t === "night" || t === "sword")
          d *= 1 + 0.1 * g.armorStat;
        if (t === "mace") count += extra;
        if (t === "swipe") count += extra + max(0, Math.round(3 - g.luck * 2));
        if (t === "platinum" && n % 3 === 0)
          for (let i = 0; i < 4; i++) fan((i * PI) / 2, 1);
        if (t === "dragon" && n % 7 === 0) fan(a, 1);
        g.effect(
          g,
          k === "aura" ? "holyWave" : "slash",
          r,
          a,
          k === "whip" ? 0.4 : 1,
        );
        g.near(g, r, (e) => {
          const delta = angle(g, e) - a;
          if (
            (k === "whip" &&
              (cos(delta) < 0 || abs(e.z - g.z) > 1.35 * A + e.r)) ||
            (k === "cone" && cos(delta) < 0.54)
          )
            return;
          if (
            (t === "erase" || (t === "sonic" && roll() < 0.08 * g.curseMult)) &&
            g.hostile(e)
          ) {
            g.eraseMob(e, id, d);
            return;
          }
          if (t === "push" || t === "scream" || t === "garlic") {
            if (t === "garlic") e.softened = g.time + 3;
            if (e.kind !== 3) {
              Object.assign(
                e,
                offset(
                  e,
                  (t === "garlic" ? 0.35 : 2.5) *
                    ((e.softened || 0) > g.time ? 1.6 : 1),
                  angle(g, e),
                ),
              );
              g.bound(e);
            }
          }
          if (t === "flame") e.burn = 3;
          for (let j = 0; j < count && e.hp > 0; j++)
            g.hit(e, d * (t === "glass" && e.frozen > 0 ? 2 : 1), id);
        });
        return true;
      }
      case "strike": {
        const targets =
          t === "soul"
            ? g.en.filter((e) => g.visible(e) && g.hostile(e))
            : this.targets(g);
        if (t === "combo") d *= 1 + 0.1 * g.armorStat;
        if (t === "far") targets.reverse();
        if (t === "soul") count = targets.length;
        for (let j = 0; j < count && targets.length; j++) {
          const e =
            t === "random" || t === "rift"
              ? targets.splice(floor(roll() * targets.length), 1)[0]
              : targets[t === "combo" ? 0 : j % targets.length];
          g.effect(
            e,
            t === "combo" || t === "sword" || t === "clone"
              ? "bladeHit"
              : "bolt",
            1,
          );
          if (t === "rift") {
            g.eraseMob(e, id, d);
            if (roll() < 0.35) this.field(e, id, "rift", 2, d, 2);
          } else if (t === "rage") this.blast(e, A, d, id, "bladeHit");
          else if (t === "random") this.blast(e, 0.65 * A, d, id, "ring");
          else g.hit(e, d, id);
        }
        return true;
      }
      case "tuna":
        g.tuna.cast(w, interval);
        return true;
      case "gun":
      case "horizontal":
      case "fixed":
      case "spiral":
      case "rain":
      case "arc":
      case "bounce": {
        if (t === "bat") {
          for (let j = 0; j < count; j++) {
            const p = offset(g, 8, (j * TAU) / count);
            fan(angle(p, g), 1, p);
            g.ammo[g.ammo.length - 1].delay = j * 0.04;
          }
          return true;
        }
        if (t === "shield" && g.time > 0 && g.hurtFlash <= 0) return true;
        if (t === "javelin") count += floor(D * 2);
        if (t === "back") a += PI;
        if (t === "upward") a = -PI / 2;
        if (t === "luck" && roll() < (1 + g.luck) * 0.25) count += 6;
        if (t === "cart" || k === "horizontal") a = g.facingLeft ? PI : 0;
        if (k === "rain" || t === "furniture")
          for (let i = 0; i < count; i++)
            fan(PI / 2, 1, { x: g.x + (roll() - 0.5) * 10, z: g.z - 7 });
        else if (t === "rock") {
          if (!this.anchors.has(id)) this.anchors.set(id, offset(g, 2, 0));
          fan(a, count, this.anchors.get(id));
        } else if (k === "fixed" || k === "spiral") {
          const phase =
            k === "fixed"
              ? t === "diagonal"
                ? PI / 4
                : 0
              : n * 0.73 * (t === "dark" ? -1 : 1);
          if (t === "diagonal" || t === "cardinal") {
            for (let i = 0; i < 4; i++)
              for (let j = 0; j < count; j++) {
                fan(phase + (i * PI) / 2, 1);
                g.ammo[g.ammo.length - 1].delay = j * 0.08;
              }
          } else
            for (let i = 0; i < count; i++) fan(phase + (i * TAU) / count, 1);
          if (t === "spritz" && !linked && roll() < 0.3) {
            const others = g.activeArms.filter(
              (o) => o !== w && o.spec?.archetype !== "buff",
            );
            if (others.length)
              g.triggerArm(others[floor(roll() * others.length)]);
            else g.cd[g.activeMain] = 0;
          }
        } else if (t === "wall") {
          for (let j = 0; j < count; j++) {
            const right = j % 2 === 0;
            fan(right ? PI / 2 : -PI / 2, 1, {
              x: g.x + (right ? 1 : -1) * (g.viewX - 0.6),
              z: g.z + (right ? -1 : 1) * (g.viewZ - 0.6),
            });
            g.ammo[g.ammo.length - 1].delay = floor(j / 2) * 0.18;
          }
        } else
          fan(
            k === "bounce" && t !== "cart" ? roll() * TAU : a,
            count,
            g,
            t === "wide" ? 0.32 : 0.14,
          );
        return true;
      }
      case "aim":
      case "random":
      case "homing":
      case "return": {
        const targets = this.targets(g).filter(
          (e) => t !== "stock" || cos(angle(g, e) - a) > 0.55,
        );
        if (!targets.length) {
          if (t === "stock") this.stored = min(8, this.stored + 1);
          else g.armReady[id] = g.time + 0.2;
          return true;
        }
        if (t === "stock") {
          count += this.stored;
          this.stored = 0;
        }
        if (t === "heavy") d *= 1.65;
        fan(
          angle(
            g,
            targets[k === "random" ? floor(roll() * targets.length) : 0],
          ),
          count,
        );
        return true;
      }
      case "line": {
        if (t === "black" || t === "vanitas") {
          const target = this.targets(g)[0];
          if (!target) return true;
          a = angle(g, target);
          g.hit(target, d, id);
          const p = t === "vanitas" ? target : g;
          if (t === "vanitas") a += PI / 2;
          for (let i = 0; i < 8; i++)
            this.field(
              offset(p, i - (t === "vanitas" ? 4 : 0), a),
              id,
              t,
              0.85 * A,
              d * 0.38,
              1.4 * D,
            );
          return true;
        }
        if (t === "vertical" || t === "dark") a = PI / 2;
        if (t === "phaser") d *= 1 + 0.65 * (extra + count - 1);
        for (const dir of t === "holy" ? [0, PI / 2] : [a]) {
          const both = ["holy", "dark", "vertical"].includes(t);
          const len = t === "firewall" ? 5 + (extra + count - 1) * 2 : 11;
          for (let i = both ? -len : 1; i <= len; i++) {
            const p = offset(g, i, dir);
            if (t === "vertical" || t === "holy") g.effect(p, "holyWave", 0.8);
            else
              this.field(
                p,
                id,
                t,
                t === "phaser" ? 0.62 : 0.92 * A,
                d * 0.42,
                1.5 * D,
              );
          }
          if (t === "vertical" || t === "holy")
            g.near(g, len, (e) => {
              if (abs(sin(angle(g, e) - dir)) * dist(g, e) < A + e.r)
                g.hit(e, d, id);
            });
        }
        return true;
      }
      case "pool":
      case "trail": {
        if (k === "trail" && !g.moving) {
          g.armReady[id] = g.time + 0.08;
          return true;
        }
        for (let i = 0; i < count; i++) {
          const dir = a + (i * TAU) / count;
          const p =
            t === "water"
              ? offset(g, 2 + roll() * 5, roll() * TAU)
              : t === "above"
                ? { x: g.x + (i - 1) * 2, z: g.z - 3 }
                : t === "mine" || t === "inferno"
                  ? offset(g, 3, dir)
                  : offset(g, count > 1 ? 2 : 0, dir);
          const kind = t === "follow" && roll() > 0.5 ? "water" : t;
          this.field(
            p,
            id,
            kind,
            (t.startsWith("expand") ? 4 : k === "trail" ? 1.25 : 2) * A,
            d * 0.52,
            (2.6 + duration) * D,
            dir,
            count > 1 ? 2 : 0,
          );
        }
        return true;
      }
      case "orbit":
      case "pet": {
        if (t === "cat") {
          for (let j = 0; j < count; j++) {
            const dir = roll() * TAU;
            const p = offset(g, 3 + roll() * 3, dir);
            this.field(
              p,
              id,
              "cat",
              A,
              d * 0.65,
              (6 + duration) * D,
              dir + PI,
              speed,
            );
            g.effect(p, "ring", 1);
          }
          return true;
        }
        this.fields = this.fields.filter((q) => q.id !== id || t === "guard");
        for (let j = 0; j < count; j++) {
          const head = ["fire", "ice", "vengeance"].includes(t);
          const dir = head ? a : n * 0.7 + (j * TAU) / count;
          const radius = head
            ? 2.6
            : t === "planet"
              ? 3 + j * 0.65
              : t === "beads"
                ? 3.4
                : 2.7;
          this.field(
            offset(g, radius, dir),
            id,
            t === "ice" ? "iceHead" : t,
            (head ? 1.8 : 0.92) * A,
            d * 0.65,
            t === "bible"
              ? (3 + duration) * D
              : max(interval * 1.1, (1.6 + duration) * D),
            dir,
            radius,
          );
        }
        return true;
      }
      case "clock": {
        d *= 1 + 0.25 * (extra + g.stats.clock);
        const dir =
          t === "gear"
            ? n * 0.67
            : t === "pendulum"
              ? sin(n) * PI
              : t === "lift"
                ? -PI / 2
                : a;
        for (let i = 1; i <= 3; i++)
          this.blast(offset(g, i * 1.9, dir), 1.45 * A, d, id, "slam");
        if (!linked && g.time >= this.nextClock) {
          this.nextClock = g.time + 0.2;
          for (const other of g.activeArms)
            if (other !== w && other.spec?.archetype === "clock")
              g.triggerArm(other);
        }
        return true;
      }
      case "bird":
      case "burst": {
        const target = t === "cluster" ? this.targets(g)[0] : undefined;
        if (target) g.hit(target, d, id);
        if (t === "chaos") count += floor(D * g.projSpeedMult * 3);
        if (t === "chaos") count += extra;
        if (
          t === "lights" &&
          roll() < 0.25 * (1 + g.luck) &&
          g.en.filter((e) => e.tag === "light").length < 6
        ) {
          const e = g.spawn("servant", roll() * TAU, 6, "light");
          e.speed = 0;
          e.r = 0.55;
        }
        if (t === "rings" && this.evolved.has(id))
          this.blast(g, 6 * A, d * 3, id, "holyWave");
        if (t === "rings")
          for (const [j, m] of [
            g.areaMult,
            g.projSpeedMult,
            g.durationMult,
            g.growthMult,
          ].entries())
            if (m >= 1.55)
              this.tech(
                ["machine", "divine", "whirlwind", "eagle"][j],
                id,
                d,
                a,
              );
        const center =
          k === "bird"
            ? offset(g, 5, g.time * (t === "white" ? 1 : -1))
            : target || g;
        for (let j = 0; j < count; j++) {
          if (t === "vent") {
            const e = this.targets(g)[0];
            if (e) g.eraseMob(e, id, d);
            continue;
          }
          const p = offset(
            center,
            k === "bird" || target ? 1 : t === "trident" ? 2 + j * 2 : 4,
            t === "trident"
              ? 0
              : (t === "seasons" ? PI / 4 : t === "chaos" ? roll() * TAU : 0) +
                  (j * TAU) / count,
          );
          const arc =
            t === "prism"
              ? g.arcanas.find((v) => [2, 14, 19].includes(v))
              : undefined;
          this.blast(
            p,
            (arc === 2 ? 3 : 1.85) * A,
            d,
            id,
            t === "fulgur" ? "bolt" : "fireWave",
          );
          if (arc === 14 || arc === 19)
            g.near(p, 2 * A, (e) => {
              if (arc === 14) g.freezeMob(e, 1);
              else e.burn = 3;
            });
        }
        return true;
      }
    }
    return false;
  }
  move(b: Bullet, s: ArmSpec, dt: number) {
    const g = this.g,
      t = s.trait,
      k = s.archetype;
    if (b.form === "archive-tonnado") b.a += dt * 4;
    if (b.form === "archive-tonn-omoto")
      b.a += dt * 7 * cos((b.total - b.life) * 16);
    if (k === "homing" || b.guided) {
      const e = this.targets(b, 10)[0];
      if (e) b.a = angle(b, e);
    }
    if (t === "cross") {
      if (!b.back && b.life <= b.total - 0.42) {
        b.a += PI;
        b.hit.clear();
        b.back = true;
      }
    } else if (k === "return" && b.life < b.total * 0.5) {
      if (!b.back) {
        b.hit.clear();
        b.back = true;
      }
      b.a = angle(b, g);
      if (dist(b, g) < 0.55) b.life = 0;
    }
    if (t === "wall") {
      const x = g.viewX - 0.6,
        z = g.viewZ - 0.6;
      if (b.a === PI / 2 && b.z >= g.z + z) {
        b.z = g.z + z;
        b.a = PI;
      } else if (b.a === PI && b.x <= g.x - x) {
        b.x = g.x - x;
        b.a = -PI / 2;
      } else if (b.a === -PI / 2 && b.z <= g.z - z) {
        b.z = g.z - z;
        b.a = 0;
      } else if (b.a === 0 && b.x >= g.x + x) {
        b.x = g.x + x;
        b.a = PI / 2;
      }
    } else if (t === "axe") {
      const sign = cos(b.a) < 0 ? -1 : 1;
      if (b.launchAngle === undefined) b.launchAngle = b.a;
      b.a = atan2(
        3 * (1 - b.life / b.total) - 1.5,
        sign * max(0.3, abs(cos(b.launchAngle)) * 1.8),
      );
    } else if (k === "arc") b.a += dt * (t === "banana" ? 2 : 3.3);
    if (t === "dragon") b.a += sin(b.life * 21) * dt * 6;
    if (t === "spin" || t === "upward") b.a += dt * 1.2;
    if (t === "decay") b.damage *= Math.exp(-dt * 2.4);
    if (t === "grow") b.size = 1 + 4 * (b.total - b.life);
    if (k === "bounce") {
      if (abs(b.x - g.x) >= g.viewX && cos(b.a) * (b.x - g.x) > 0)
        b.a = PI - b.a;
      if (abs(b.z - g.z) >= g.viewZ && sin(b.a) * (b.z - g.z) > 0) b.a = -b.a;
    }
    if (b.life <= dt && ["grenade", "bomb", "wall"].includes(t || "")) {
      this.blast(b, 2.5, b.damage, b.id);
      b.life = 0;
    }
  }
  impact(b: Bullet, s: ArmSpec, e: Mob) {
    const g = this.g,
      t = s.trait;
    if (
      ["grenade", "bomb", "wall", "missile", "ballistic", "wine"].includes(
        t || "",
      ) ||
      (t === "cherry" && g.aimRoll() < 0.45 * (1 + g.luck))
    ) {
      this.blast(b, 2.35 * g.areaMult, b.damage, b.id);
      return true;
    }
    if (t === "saw") this.field(b, b.id, "saw", 1.4, b.damage * 0.65, 1.6);
    if (
      t === "pin" ||
      (t === "ice" && g.aimRoll() < 0.35) ||
      (t === "frost" && g.aimRoll() < 0.18)
    )
      g.freezeMob(e, 1.2);
    if (t === "slow" && g.aimRoll() < 0.45) {
      e.slow = 0.6;
      e.slowEnd = 2;
    }
    if (t === "defang" && g.aimRoll() < 0.35) e.disarmed = g.time + 2;
    if (t === "venom") e.burn = 3;
    if (t === "luck" && e.kind !== 3) {
      Object.assign(e, offset(e, 2, b.a));
      g.bound(e);
    }
    return false;
  }
  criticalChance(t: string | undefined, base: number) {
    if (t === "fixed") return 0;
    if (t === "banana") return 1 / 6;
    if (t === "luck") return min(1, base + 0.15 * this.g.luck);
    return (
      base +
      (["crit", "javelin", "sprint", "arrow", "criticalZone", "goth"].includes(
        t || "",
      )
        ? 0.19
        : 0)
    );
  }
  afterHit(
    e: Mob,
    id: string,
    t: string | undefined,
    crit: boolean,
    power: number,
  ) {
    const g = this.g;
    if (t === "criticalZone") {
      this.streak = crit ? this.streak + 1 : 0;
      if (crit && this.fields.filter((q) => q.id === id).length < 4)
        this.field(
          e,
          id,
          "critical",
          2,
          power * (1 + this.streak * 0.08 * g.revivesUsed),
          1.6,
        );
    }
    if (t === "night" && g.aimRoll() < 0.15) g.drain(2);
    if (
      e.hp <= 0 &&
      (t === "heart" || t === "soul" || (t === "flowers" && g.n(id) >= 8))
    ) {
      const lv = g.n(id);
      const chance =
        t === "soul"
          ? lv >= 8
            ? 1
            : lv >= 5
              ? 0.75
              : lv >= 2
                ? 0.5
                : 0.25
          : 0.16;
      if (g.aimRoll() < chance * (1 + g.luck)) g.drop(e, -1);
    }
    if (crit && t === "misery")
      g.armReady[id] = min(g.armReady[id], g.time + 0.15);
    if (crit && t === "banana" && !this.splash) {
      this.splash = true;
      this.blast(e, 2, power, id, "fireWave");
      this.splash = false;
    }
    if (crit && t === "goth" && g.time >= this.nextVolley) {
      this.nextVolley = g.time + 0.5;
      g.fire(g, id, g.facingAngle, 8, power);
    }
  }
  private splash = false;
  private nextVolley = 0;
}
