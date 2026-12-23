import rawArsenal from "./arsenal.json";
import zh from "./arsenal.zh.json";

export const arsenal: Arm[] = rawArsenal.map((w) => ({
  ...w,
  ...zh[w.id as keyof typeof zh],
  searchAlias: [w.name, w.sourceName, w.evolution, w.description].join(" "),
}));
export interface ArmSpec {
  archetype: string;
  text: string;
  trait?: string;
  count?: number;
  tech?: boolean;
  noDuration?: boolean;
  noSpeed?: boolean;
  addAmount?: boolean;
  recast?: number;
  growth?: Partial<
    Record<
      "amount" | "pierce" | "area" | "speed" | "duration" | "cooldown",
      Record<string, number | undefined>
    >
  >;

  speed?: number;
  pierce?: number;
  bounce?: number;
}
export type Arm = Omit<(typeof rawArsenal)[number], "spec"> & {
  family?: string;
  searchAlias?: string;
  spec?: ArmSpec;
};
export function armGain(
  spec: ArmSpec,
  key: keyof NonNullable<ArmSpec["growth"]>,
  level: number,
) {
  const steps = spec.growth?.[key];
  if (!steps) return 0;
  let value = 0;
  for (const threshold in steps)
    if (Number(threshold) <= level) value += steps[threshold] ?? 0;
  return value;
}
export function armPeriod(w: Arm, lv: number) {
  const s = w.spec;
  return s?.recast
    ? Math.max(
        0.08,
        Math.round(100 * (s.recast - armGain(s, "cooldown", lv))) / 100,
      )
    : Math.round((w.interval * 100) / (1 + (lv - 1) * 0.075)) * 0.01;
}
export const armIndex = new Map<string, Arm>(
  arsenal.map((item) => [item.id, item]),
);
export const armModes: Record<string, string> = {
  slash: "左右交替 · 扇形斩",
  horizontal: "左右交替 · 直射",
  fan: "左右交替 · 三连散射",
  aim: "锁定最近目标",
  scatter: "随机三向 · 穿透反弹",
  pulse: "环形冲击",
  blast: "随机目标 · 爆炸",
  guard: "无敌 0.8 秒",
  heal: "回复 6 点生命",
  bolt: "随机雷击最多 3 人",
  frost: "锁定 · 冻结 0.75 秒",
  pierce: "锁定 · 贯穿",
};
export function progress(s: Save, w: Arm) {
  const { metric, target } = w.condition;
  const labels: Record<string, string> = {
    kill: "累计击败",
    lights: "摧毁光源",
    chicken: "拾取灰烬鸡腿",
    rosary: "拾取净化圣物",
    clock: "拾取时滞之钟",
    burn: "灼烧击杀",
    crit: "累计暴击",
    freeze: "累计冻结",
    move: "累计移动",
    heal: "累计治疗",
    gems: "收集魂晶",
    orbitKill: "环绕击杀",
    gold: "累计获得金币",
    level: "单局等级",
    time: "单局生存秒数",
    best: "单局击败",
    wins: "征服地图",
    start: "初始开放",
  };
  const value =
    metric === "level"
      ? s.bestLevel
      : metric === "time"
        ? Math.max(...s.times)
        : metric === "best"
          ? Math.max(...s.best)
          : metric === "wins"
            ? s.wins.length
            : metric === "start"
              ? 0
              : s.stats[metric as keyof Save["stats"]];
  return {
    target,
    value: Math.floor(value),
    label: labels[metric],
    open: testSaves.has(s) || value >= target,
  };
}
export function equipped(s: Save) {
  const item = armIndex.get(s.sidearm);
  return item && progress(s, item).open ? item : undefined;
}
import db from "./balance.json";
export default db;

export const {
  roles,
  weapons,
  unions,
  passives,
  powerups,
  maps,
  foes,
  names,
  gear,
  ach,
  arcs,
} = db;

export const W = Object.fromEntries(weapons.map((w) => [w.id, w]));
export const U = Object.fromEntries(unions.map((u) => [u.id, u]));
export const P = Object.fromEntries(passives.map((p) => [p.id, p]));
export const F = Object.fromEntries(foes.map((f) => [f.id, f]));

export const mods = [
  "巨型",
  "迅捷",
  "吸血",
  "灼烧光环",
  "护盾",
  "分身",
  "精英",
];

export const prices = powerups.map((p) => p.basePrice);
export const storeLabels = powerups.map((p) => `${p.name} (${p.perLevel})`);

export const skillName = (k: string) =>
  U[k]?.name || W[k]?.name || P[k]?.name || armIndex.get(k)?.name || k;

export const skillIconIndex = (k: string, evolved = false): number => {
  if (U[k]) return U[k].icon;
  if (W[k]) return evolved ? W[k].evoIcon : W[k].icon;
  if (P[k]) return P[k].icon;
  if (k === "heal") return 36;
  if (k === "gold") return 37;
  return 0;
};

export function hash32(...parts: Array<string | number>): number {
  let h = 0x811c9dc5;
  for (const p of parts) {
    const s = String(p);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeSeed(
  roleId: string,
  mapId: string,
  difficulty: string,
  startLuck: number,
  salt: number | string = Date.now(),
): number {
  return hash32(roleId, mapId, difficulty, startLuck, salt);
}

export const POWERUP_COUNT = powerups.length;
export const MAX_SEALS = 5;
export const EGG_PRICE = 5000;

export function fresh() {
  return {
    version: 6,
    bestLevel: 0,
    sidearm: "",
    coins: 0,
    stones: 0,
    bought: Array(POWERUP_COUNT).fill(0) as number[],
    legacy: [0, 0, 0, 0],
    shards: 0,
    crypt: 0,
    best: [0, 0, 0, 0, 0],
    times: [0, 0, 0, 0, 0],
    opened: [0],
    wins: [] as number[],
    done: ["initial", "arc6"],
    tunaUnlocked: 1,
    sealed: [] as string[],
    eggs: Array(roles.length).fill(0) as number[],
    eggsOff: false,
    stats: {
      kill: 0,
      move: 0,
      blood: 0,
      gems: 0,
      burn: 0,
      heal: 0,
      gold: 0,
      picked: 0,
      freeze: 0,
      deaths: 0,
      crit: 0,
      orbitKill: 0,
      lights: 0,
      chicken: 0,
      rosary: 0,
      clock: 0,
    },
  };
}

export type Save = ReturnType<typeof fresh>;

function normalizeBought(arr: unknown): number[] {
  const out = Array(POWERUP_COUNT).fill(0);
  if (Array.isArray(arr)) {
    for (let i = 0; i < Math.min(arr.length, POWERUP_COUNT); i++) {
      const n = Number(arr[i]);
      out[i] = Number.isInteger(n) && n >= 0 ? Math.min(powerups[i].max, n) : 0;
    }
  }
  return out;
}

function valid(o: Save) {
  return (
    (o?.version === 5 || o?.version === 6) &&
    Array.isArray(o.done) &&
    !!o.stats &&
    [o.coins, o.stones, o.shards].every((n) => Number.isFinite(n) && n >= 0) &&
    [o.best, o.times, o.legacy, o.opened, o.wins, o.bought].every(
      (a) => Array.isArray(a) && a.every((n) => Number.isInteger(n) && n >= 0),
    ) &&
    o.best.length === 5 &&
    o.times.length === 5 &&
    o.bought.length >= 4 &&
    o.legacy.length === 4
  );
}

export function readSave(): Save {
  const s = fresh();
  try {
    const raw = localStorage.pixelSave;
    if (raw) {
      const o = JSON.parse(raw);
      if (valid(o)) {
        const merged = fresh();
        merged.coins = Number(o.coins) || 0;
        merged.stones = Number(o.stones) || 0;
        merged.shards = Number(o.shards) || 0;
        merged.crypt = Number(o.crypt) || 0;
        merged.bought = normalizeBought(o.bought);
        merged.legacy = o.legacy.slice(0, 4);
        merged.best = o.best.slice(0, 5);
        merged.times = o.times.slice(0, 5);
        merged.opened = Array.from(new Set([0, ...o.opened]));
        merged.wins = Array.from(new Set(o.wins));
        merged.done = Array.from(new Set(["initial", "arc6", ...o.done]));
        merged.tunaUnlocked = Number.isInteger(o.tunaUnlocked)
          ? Math.min(6, Math.max(1, o.tunaUnlocked))
          : 1;
        merged.sealed = Array.isArray(o.sealed)
          ? Array.from(
              new Set<string>(
                o.sealed.filter(
                  (id: unknown): id is string =>
                    typeof id === "string" && (!!W[id] || !!P[id]),
                ),
              ),
            ).slice(0, MAX_SEALS)
          : [];
        merged.eggs = Array(roles.length).fill(0);
        if (Array.isArray(o.eggs)) {
          for (let i = 0; i < Math.min(o.eggs.length, roles.length); i++) {
            const n = Number(o.eggs[i]);
            merged.eggs[i] =
              Number.isInteger(n) && n >= 0 ? Math.min(9999, n) : 0;
          }
        }
        merged.eggsOff = Boolean(o.eggsOff);
        for (const k of Object.keys(
          merged.stats,
        ) as (keyof typeof merged.stats)[]) {
          const val = Number(o.stats?.[k]);
          merged.stats[k] = Number.isFinite(val) && val >= 0 ? val : 0;
        }
        merged.bestLevel = Number.isSafeInteger(o.bestLevel)
          ? Math.max(0, o.bestLevel)
          : 0;
        merged.sidearm = typeof o.sidearm === "string" ? o.sidearm : "";
        if (!equipped(merged)) merged.sidearm = "";
        return merged;
      }
      throw Error("存档版本或格式异常");
    }
    const v = JSON.parse(localStorage.cinderfall_save_v4 || "null");
    s.best[0] = Number(v ? v.bestField : localStorage.pixelBest) || 0;
    s.crypt = Number(v?.bestCrypt) || 0;
    s.shards = Number(v?.shards) || 0;
    s.legacy = ["vitality", "might", "haste", "magnet"].map((k) =>
      Math.max(0, Math.min(5, Number(v?.talents?.[k]) || 0)),
    );
  } catch {
    try {
      s.best[0] = Number(localStorage.pixelBest) || 0;
    } catch {}
  }
  return s;
}

const testSaves = new WeakSet<Save>();

export function testSave(): Save {
  const s = fresh();
  testSaves.add(s);
  s.opened = maps.map((_, i) => i);
  s.wins = [...s.opened];
  s.coins = 1000000;
  s.tunaUnlocked = 6;
  s.done = [
    ...new Set([
      ...s.done,
      ...roles.map((h) => h.unlock),
      ...ach.map((a) => a.id),
      ...arcs.map((_, i) => "arc" + i),
      ...weapons.map((w) => "evo:" + w.id),
      ...unions.map((u) => "union:" + u.id),
      ...gear.map((_, i) => "gear:" + i),
      ...passives.map((p) => "found:" + p.id),
    ]),
  ];
  return s;
}

export function persist(s: Save) {
  if (testSaves.has(s)) return true;
  try {
    const old = localStorage.pixelSave;
    if (old) {
      try {
        const v = JSON.parse(old);
        if (!valid(v)) throw Error();
      } catch {
        localStorage.setItem("pixelSave.backup." + Date.now(), old);
      }
    }
    localStorage.setItem("pixelSave", JSON.stringify(s));
    localStorage.pixelBest = String(Math.max(...s.best, s.crypt));
    return true;
  } catch {
    try {
      localStorage.pixelBest = String(
        Math.max(...s.best, Number(localStorage.pixelBest) || 0),
      );
    } catch {}
    return false;
  }
}

export function powerupPrice(s: Save, i: number): number {
  const def = powerups[i];
  if (!def) return 2000;
  // Official Vampire Survivors PowerUp formula: InitialPrice * (1 + Bought) * (1 + TotalBought / 10)
  const totalRanks = s.bought.reduce((a, b) => a + b, 0);
  return Math.round(def.basePrice * (s.bought[i] + 1) * (1 + totalRanks / 10));
}

export function buy(s: Save, i: number): boolean {
  if (i < POWERUP_COUNT) {
    const def = powerups[i];
    const price = powerupPrice(s, i);
    if (!def || s.bought[i] >= def.max || s.coins < price) return false;
    s.coins -= price;
    s.bought[i]++;
    return true;
  }
  const mapIdx = i - POWERUP_COUNT + 1;
  if (!maps[mapIdx] || s.opened.includes(mapIdx) || s.coins < 2000)
    return false;
  s.coins -= 2000;
  s.opened.push(mapIdx);
  return true;
}

export function refundPowerups(s: Save): number {
  // Refund all spent gold from PowerUps (classic VS feature)
  let refund = 0;
  const sim = fresh();
  for (let i = 0; i < POWERUP_COUNT; i++) {
    for (let rank = 0; rank < s.bought[i]; rank++) {
      refund += powerupPrice(sim, i);
      sim.bought[i]++;
    }
  }
  s.bought = Array(POWERUP_COUNT).fill(0);
  s.coins += refund;
  return refund;
}

export function toggleSeal(s: Save, id: string): boolean {
  if (!W[id] && !P[id]) return false;
  const idx = s.sealed.indexOf(id);
  if (idx >= 0) {
    s.sealed.splice(idx, 1);
    return true;
  }
  if (s.sealed.length >= MAX_SEALS) return false;
  s.sealed.push(id);
  return true;
}

export const allowed = (s: Save, id: string) => {
  if (s.sealed?.includes(id)) return false;
  const a = ach.find(
    (a) => a.unlocks.weapon === id || a.unlocks.passive === id,
  );
  return !a || s.done.includes(a.id);
};

export function buyEgg(s: Save, roleIdx: number, count = 1): number {
  if (roleIdx < 0 || roleIdx >= roles.length || count <= 0) return 0;
  s.eggs ??= Array(roles.length).fill(0);
  let bought = 0;
  for (let i = 0; i < count; i++) {
    if (s.coins < EGG_PRICE || s.eggs[roleIdx] >= 9999) break;
    s.coins -= EGG_PRICE;
    s.eggs[roleIdx] = (s.eggs[roleIdx] || 0) + 1;
    bought++;
  }
  return bought;
}

export function eggBonus(s: Save, roleIdx: number) {
  const n = s.eggsOff ? 0 : s.eggs?.[roleIdx] || 0;
  if (n <= 0) {
    return {
      count: 0,
      hp: 0,
      might: 0,
      speed: 0,
      armor: 0,
      luck: 0,
      greed: 0,
      cd: 0,
      magnet: 0,
    };
  }
  // Soft diminishing scaling so high egg counts remain fun and numerically finite
  const eff = n <= 50 ? n : 50 + Math.sqrt(n - 50) * 7;
  return {
    count: n,
    hp: Math.round(eff * 2),
    might: eff * 0.012,
    speed: Math.min(1.5, eff * 0.006),
    armor: Math.min(20, Math.floor(eff / 5)),
    luck: eff * 0.01,
    greed: eff * 0.015,
    cd: Math.min(0.25, eff * 0.003),
    magnet: Math.min(6, eff * 0.04),
  };
}

export function getCollectionProgress(s: Save) {
  const unlockedWeapons = weapons.filter(
    (w) =>
      !ach.some((a) => a.unlocks.weapon === w.id && !s.done.includes(a.id)),
  ).length;
  const discoveredEvos = weapons.filter((w) =>
    s.done.includes("evo:" + w.id),
  ).length;
  const discoveredUnions = unions.filter((u) =>
    s.done.includes("union:" + u.id),
  ).length;
  const unlockedPassives = passives.filter((p) =>
    p.rarity === 0
      ? s.wins.length > 0 || s.done.includes("found:" + p.id)
      : !ach.some((a) => a.unlocks.passive === p.id && !s.done.includes(a.id)),
  ).length;
  const unlockedArcs = arcs.filter(
    (_, i) => i === 6 || s.done.includes("arc" + i),
  ).length;
  const discoveredGear = gear.filter((_, i) =>
    s.done.includes("gear:" + i),
  ).length;
  const unlocked =
    unlockedWeapons +
    discoveredEvos +
    discoveredUnions +
    unlockedPassives +
    unlockedArcs +
    discoveredGear;
  const total =
    weapons.length +
    weapons.length +
    unions.length +
    passives.length +
    arcs.length +
    gear.length;
  return {
    unlocked,
    total,
    pct: Math.round((unlocked / total) * 100),
    unlockedWeapons,
    discoveredEvos,
    discoveredUnions,
    unlockedPassives,
    unlockedArcs,
    discoveredGear,
  };
}
