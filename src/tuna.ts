import { arsenal, armGain, type Arm, type ArmSpec } from "./data";
import type { Run } from "./game";

export const fish = arsenal.filter((w) => w.spec?.archetype === "tuna");
export const miracle = "tuna:miracle";
export const rod = "archive-penshin-fatcha";
export class TunaChain {
  current?: Arm;
  vortex = 0;
  spin(dt: number) {
    if (this.vortex <= 0) return;
    this.vortex = Math.max(0, this.vortex - dt);
    const g = this.g;
    const rotate = (p: { x: number; z: number }, i: number, r: number) => {
      const a = (10 - this.vortex) * 3 + i * 2.4;
      p.x = g.x + r * Math.cos(a);
      p.z = g.z + r * Math.sin(a);
    };
    for (const [i, e] of g.en.entries()) {
      if (!g.hostile(e) || e.tag || e.kind === 3 || e.guard) continue;
      rotate(e, i, 4 + (i % 6));
      g.bound(e);
      e.frozen = Math.max(0.1, e.frozen);
    }
    for (const [i, p] of g.drops.entries()) {
      if (!p.n) continue;
      rotate(p, i, this.vortex ? 2.5 + (i % 4) : 0);
      p.pull = !this.vortex;
    }
    if (!this.vortex)
      for (const si of g.stageItems)
        if (!si.taken && !si.sentinel) rotate(si, 0, 0);
  }

  completed: Arm[] = [];
  final = false;
  pending = false;
  unlocked = 1;
  constructor(private g: Run) {}
  options() {
    const ids = fish
      .slice(0, Math.max(this.g.save.tunaUnlocked, this.unlocked))
      .filter(
        (w) => !this.g.banished.has(w.id) && !this.g.save.sealed.includes(w.id),
      )
      .map((w) => w.id);
    if (this.completed.length >= 6) ids.push(miracle);
    return ids;
  }
  evolve() {
    const w = this.current;
    if (!w || this.pending || this.final || this.g.n(w.id) < w.maxLevel)
      return false;
    const before = this.unlocked;
    this.completed.push(w);
    this.unlocked = Math.min(
      fish.length,
      Math.max(this.unlocked, this.g.save.tunaUnlocked) + 1,
    );
    if (!this.options().length) {
      this.completed.pop();
      this.unlocked = before;
      return false;
    }
    this.pending = true;
    return true;
  }
  get forms() {
    return [...new Set(this.completed)];
  }
  gain(key: keyof NonNullable<ArmSpec["growth"]> | "power", lv: number) {
    const bonus = (w: Arm, n: number) =>
      key === "power"
        ? (n - 1) * (w.spec!.trait === "might" ? 0.47 : 0.22)
        : armGain(w.spec!, key, n);
    const inherited = this.completed.reduce(
      (sum, w) => sum + bonus(w, w.maxLevel),
      0,
    );
    return this.final
      ? inherited / this.forms.length
      : inherited +
          (this.current && !this.pending ? bonus(this.current, lv) : 0);
  }
  interval(w: Arm, lv: number) {
    return Math.max(
      0.2,
      (this.final ? 1 : w.spec!.recast!) - this.gain("cooldown", lv),
    );
  }
  cast(w: Arm, interval: number) {
    const g = this.g,
      lv = g.n(w.id),
      c = g.arsenalCombat;
    const area = g.areaMult * (1 + this.gain("area", lv) / 100),
      life = (0.8 + this.gain("duration", lv)) * g.durationMult;
    const speed = 1 + this.gain("speed", lv) / 100,
      extra = this.gain("amount", lv) + g.amountBonus;
    const forms = this.final ? this.forms : [w];
    for (const [j, f] of forms.entries()) {
      const t = f.spec!.trait,
        a = g.facingAngle + (j * 2 * Math.PI) / forms.length,
        d = f.power * (1 + this.gain("power", lv));
      if (t === "area") {
        c.field(
          { x: g.x + 2 * Math.cos(a), z: g.z + 2 * Math.sin(a) },
          w.id,
          "area",
          2.6 * area,
          d,
          (interval * life) / 0.8,
          a,
          extra,
        );
        continue;
      }
      const count = Math.min(
        32,
        (f.spec!.count || 1) +
          Math.floor(extra) +
          (g.aimRoll() < extra % 1 ? 1 : 0),
      );
      for (let i = 0; i < count; i++) {
        const dir = a + (i - (count - 1) / 2) * (t === "amount" ? 0.32 : 0.13);
        g.fire(g, w.id, dir, 1, d);
        const b = g.ammo[g.ammo.length - 1];
        b.form = f.id;
        b.size = area * (t === "might" ? 2 : 1);
        b.left = t === "might" ? 12 : t === "duration" ? 8 : 2;
        b.life = b.total = life;
        b.velocity =
          speed *
          (t === "duration"
            ? 0.48
            : t === "speed"
              ? 1.35
              : t === "might"
                ? 0.68
                : 1);
        if (t === "cooldown") b.delay = i * 0.06;
      }
    }
  }
}
