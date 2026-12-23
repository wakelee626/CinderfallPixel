import { TunaChain, rod, miracle } from "./tuna";
import {
  armIndex,
  armGain,
  armPeriod,
  armModes,
  arsenal,
  progress,
  equipped,
  type Arm,
} from "./data";
import { stages } from "./stages";
import motions from "./data/motion.json";
import db, {
  ach,
  arcs,
  roles,
  weapons,
  unions,
  passives,
  maps,
  foes,
  names,
  gear,
  mods,
  makeSeed,
  mulberry32,
  allowed,
  skillName,
  skillIconIndex,
  eggBonus,
  W,
  U,
  P,
  F,
  Save,
  fresh,
} from "./data";

import { ArsenalCombat } from "./arsenalCombat";
export type V = { x: number; z: number };

export type Mob = V & {
  spawnTime: number;
  softened?: number;
  disarmed?: number;
  id: string;
  name: string;
  ai: string;
  rank?: boolean;
  phase: number;
  hp: number;
  maxHp: number;
  speed: number;
  r: number;
  xp: number;
  kind: number; // 0:skeleton/humanoid 1:bat 2:heavy armor 3:boss/mini 4:elite 5:wraith/spirit
  mods: string[];
  tag: string;
  skill: number;
  cd: number;
  cast: number;
  recovery: number;
  heading?: number;
  releaseAngle: number;
  age: number;
  hit: number;
  frozen: number;
  freezeStart?: number; // Mob age at the first hit, preserved on refresh.
  slow: number;
  slowEnd: number;
  shield: number;
  burn: number;
  vuln: number;
  vulnEnd: number;
  boost: number;
  dash: number;
  dx: number;
  dz: number;
  hidden: number;
  child: boolean;
  guard: number;
  heal: number;
};

export type Bullet = V & {
  form?: string;
  guided?: boolean;
  launchAngle?: number;
  delay?: number;
  velocity?: number;
  size?: number;
  a: number;
  life: number;
  total: number;
  id: string;
  damage: number;
  left: number;
  bounces: number;
  hit: Map<Mob, number>;
  bad: boolean;
  back: boolean;
  volley: Set<Mob>;
};

export type ChestTier = "bronze" | "silver" | "multi" | "gold";
export type Drop = V & {
  tier?: ChestTier;
  gift?: string;
  n: number;
  // >0 xp gem (red=true for consolidated Red Mega Experience Gem)
  // -1 bloodstone (+25 HP)
  // -2 gold coin
  // -3 coin bag (+25 gold)
  // -4 vacuum/magnet
  // -5 freeze bell (Orologion)
  // -6 holy water (full heal + 3s invuln)
  // -7 revive cross (+1 revive)
  // -8 relic gear
  // -9 ash drumstick (+40 HP + 1s invuln)
  // -10 purifying rosary (screen clear)
  // -11 treasure chest (evolution / union / multi-item)
  // -12 arcana chest (pick arcana)
  // -13 little clover (+10% run Luck)
  // -14 nduja chili (4s directional flamethrower burst)
  // -16 equipment gift (direct pickup)
  // -15 gold finger (8s gold frenzy invuln + speed + might)
  pull: boolean;
  item: number;
  red?: boolean;
};

export type StagePassive = V & {
  id: string;
  taken: boolean;
  sentinel?: "sleeping" | "awake";
};

export type StageCoffin = V & {
  roleIdx: number;
  awakened: boolean;
  opened: boolean;
};

export type LimitBreakStat = {
  lv: number;
  might: number;
  area: number;
  cd: number;
  amount: number;
};

export type ChestRewardItem = {
  kind: "union" | "evo" | "gift" | "upgrade" | "gold";
  id: string;
  name: string;
  desc: string;
  icon: number;
};

export type ChoiceState =
  | "play"
  | "upgrade"
  | "arcana"
  | "lost"
  | "evacuated"
  | "conquered"
  | "gear"
  | "chest";

export type SpawnSpec = {
  interval: number;
  batch: number;
  cap: number;
};

const { sin, cos, PI, abs, min, max, floor, sqrt, atan2 } = Math,
  TAU = 2 * PI;
const dist = (a: V, b: V) => sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);

export type Config = {
  role: number;
  map: number;
  arc: number;
  diff: number;
  salt: string;
  limitBreak?: boolean;
  inverse?: boolean;
  siege?: boolean;
};

const unionPeriod: Record<string, number> = {
  unionForge: 0.43,
  unionEquinox: 0.29,
  unionCrown: 0.69,
  unionSamsara: 0.19,
};
const minCycle: Record<string, number> = {
  sword: 16,
  bloodBlade: 14,
  hammer: 24,
  dagger: 9,
  bow: 11,
  spear: 13,
  fireball: 22,
  frostStaff: 16,
  axe: 24,
  aura: 32,
  bolt: 26,
  scythe: 9,
  goldTome: 10,
  curseBrand: 24,
  martyrHeart: 22,
  thornRing: 15,
  unionForge: 16,
  unionCrown: 26,
  unionEquinox: 11,
  unionSamsara: 9,
};
function weaponPower(id: string) {
  const power: Record<string, number> = db.combat.weaponPower;
  return power[id] ?? 1;
}

export class Run {
  x = 0;
  z = 0;
  time = 0;
  score = 0;
  hp: number;
  max: number;
  lv = 1;
  xp = 0;
  need = db.combat.firstLevelXp;
  inv = 0;
  stride = 0;
  wind = 0;
  windDuration = 1;
  impactDuration = 1;
  impact = 0;
  a = 0;
  facingAngle = 0;
  facingLeft = false;
  moving = false;
  shake = 0;
  fragments: { mob: Mob; at: number }[] = [];
  bloodSpray?: V & { at: number; dir: number };
  private shatter(e: Mob) {
    if (this.fragments.length >= 96) this.fragments.shift();
    this.fragments.push({ mob: e, at: this.time });
  }
  hurtFlash = 0;
  hitStop = 0; // brief hit-pause on crits / heavy hits (consumed by the frame loop)
  combo = 0;
  maxCombo = 0;
  comboTimer = 0;
  fever = 0; // Arcana XV Disco of Gold fever timer
  cloverBonus = 0; // Little Clover run Luck bonus
  chiliTimer = 0; // Nduja Chili directional flamethrower timer
  goldFinger = 0; // Gold Finger rush timer
  morphActive = 0; // Ash Ascension Morph active burst timer
  morphCd = 0;
  morphed = false;
  state: ChoiceState = "play";

  en: Mob[] = [];
  ammo: Bullet[] = [];
  drops: Drop[] = [];
  fx: (V & {
    primary?: boolean;
    type: string;
    r: number;
    life: number;
    a: number;
    span: number;
  })[] = [];
  numbers: (V & {
    value: number;
    life: number;
    crit: boolean;
    blade?: boolean;
    weak?: boolean;
  })[] = [];
  marks: (V & { r: number; life: number; ice: boolean })[] = [];
  zones: (V & { r: number; life: number; type: string })[] = [];
  chests: (V & { tier?: ChestTier; id: number; arcana?: boolean })[] = [];
  stageItems: StagePassive[] = [];
  coffin: StageCoffin | null = null;
  orbs: (V & { kind: string })[] = [];

  level: Record<string, number> = {};
  cd: Record<string, number> = {};
  lbBonus: Record<string, LimitBreakStat> = {};
  evo = new Set<string>();
  merged = new Set<string>();
  unions = new Set<string>();
  banished = new Set<string>();
  arcanas: number[] = [];
  arcanaChoices: number[] = [];
  items: number[] = [];
  pending = -1;
  choices: string[] = [];
  chestRewards: ChestRewardItem[] = [];

  rerolls = 2;
  skips = 1;
  banishes = 1;

  title = "";
  notice = 0;
  coins = 0;
  expeditionGold = 0;
  unlockGold = 0;
  stones = 0;
  revive = 0;
  revivesUsed = 0;
  oath = false;
  dodge = 0;
  chill = 0;
  poison = 0;

  stats = {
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
  };

  hits = 0;
  crit = 0;
  shots = 0;
  pierce = 0;
  reflected = 0;
  peak = 0;
  upgrades = 0;
  fast = false;
  clean = false;
  private survived = false;
  private nextCascade = db.combat.finale.start;
  private cascadeStep = 0;
  private finaleProgress(t: number) {
    const { start, peak } = db.combat.finale;
    return min(1, max(0, (t - start) / (peak - start)));
  }
  settled = false;
  rewards: string[] = [];

  seed: number;
  rng: () => number;
  aimRoll: () => number;
  private nextSide: Record<string, number> = {};

  hero: (typeof roles)[number];
  map: (typeof maps)[number];
  role: number;
  arc: number;
  diff: number;
  mainWeapon: string;
  pool: typeof foes = [];
  boss?: Mob;

  private grid = new Map<number, Mob[]>();
  private tick = 0;
  nextWave = 90;
  namedIdx = 0;
  eventWarn = false;
  nextNamed = 150;
  nextEvent = 135;
  eventIdx = 0;
  nextReaper = db.combat.survivalSeconds + 180;
  reaperWarn = false;
  reaperKills = 0;
  corridorCd = 0;
  shroudCd = 0;
  corridorAwake = false;
  shroudAwake = false;
  weaponStats: Record<
    string,
    { dmg: number; kills: number; acquiredAt: number }
  > = {};
  nextRelic = 0;
  nextLight = 12;
  nextSpawn = 0;
  private nextBag = 0;
  private nextFood = 0;
  private nextMiracle = db.combat.miracleCooldown;
  private nextEliteChest = 0;
  private nextStrike = db.combat.firstStrike;
  private nextDrain = 0;
  nextGob = 0;
  nextGroove = 60;
  nextTomePurge = 18;
  arcanaBossIdx = 0;
  warn = false;
  bossWarn = false;
  events = {
    hit: false,
    fire: false,
    weapon: "",
    pickup: 0,
    chest: false,
    chestSlots: 0,
  };

  constructor(
    public cfg: Config = {
      role: 0,
      map: 0,
      arc: -1,
      diff: 0,
      salt: String(Date.now()),
    },
    public save: Save = fresh(),
  ) {
    const safeRole = cfg.role >= 0 && cfg.role < roles.length ? cfg.role : 0;
    const safeMap = cfg.map >= 0 && cfg.map < maps.length ? cfg.map : 0;
    this.cfg = { ...cfg, role: safeRole, map: safeMap };
    this.hero = roles[safeRole];
    this.sidearm = equipped(save);
    this.availableArms = arsenal.filter((w) => progress(save, w).open);
    this.role = [
      "ranger",
      "mage",
      "crossbow",
      "summoner",
      "druid",
      "ashPriest",
      "frostMage",
      "sage",
      "windWalker",
      "soulCaller",
    ].includes(this.hero.id)
      ? 1
      : 0;
    this.map = maps[safeMap];
    this.nextEvent = this.stage.events[0];
    this.nextNamed = this.stage.elites[0];
    this.arc = cfg.arc;
    this.diff = cfg.diff;
    this.stones = save.stones;
    this.seed = makeSeed(
      this.hero.id,
      this.map.id,
      String(this.diff),
      save.bought[3] || 0,
      cfg.salt,
    );
    this.rng = mulberry32(this.seed);
    this.aimRoll = mulberry32(this.seed ^ 0x5321bc78);

    if (cfg.arc >= 0 && cfg.arc < arcs.length) {
      this.arcanas.push(cfg.arc);
    }

    // PowerUp reroll & revival bonuses + Arcana XX / IV bonuses
    const rerollRank = save.bought[7] || 0;
    this.rerolls = 2 + rerollRank;
    this.skips = 1 + rerollRank;
    this.banishes = 1 + rerollRank;
    this.revive += save.bought[13] || 0;
    if (this.hasArc(20)) {
      this.rerolls += 3;
      this.skips += 3;
      this.banishes += 3;
    }
    if (this.hasArc(4)) this.revive += 3;

    // Spawn fixed stage ground passives (can exceed normal 6-passive cap!)
    for (const entry of this.map.stageItems || []) {
      const pid = String(entry[0]);
      const sx = Number(entry[1]) || 0;
      const sz = Number(entry[2]) || 0;
      if (P[pid]) {
        const pt = { x: this.cfg.inverse ? -sx : sx, z: sz };
        this.bound(pt);
        this.stageItems.push({ ...pt, id: pid, taken: false });
      }
    }

    // Yellow Sign hidden endgame relics (appear after 1st conquest or in Inverse mode)
    if (save.wins.length > 0 || this.cfg.inverse) {
      const rx = this.halfW * 0.78;
      const rz = this.halfH * 0.78;
      const hiddenRelics: Array<[string, number, number]> = [
        ["silverRing", 0, -rz],
        ["goldRing", 0, rz],
        ["metaglioL", -rx, 0],
        ["metaglioR", rx, 0],
      ];
      for (const [pid, sx, sz] of hiddenRelics) {
        const pt = { x: this.cfg.inverse ? -sx : sx, z: sz };
        this.bound(pt);
        this.stageItems.push({
          ...pt,
          id: pid,
          taken: false,
          sentinel: "sleeping",
        });
      }
    }

    // Guarded Character Coffin landmark
    if (this.map.coffin) {
      const [roleIdx, cx, cz] = this.map.coffin;
      const pt = { x: this.cfg.inverse ? -cx : cx, z: cz };
      this.bound(pt);
      this.coffin = { ...pt, roleIdx, awakened: false, opened: false };
    }

    // Pick starting weapon & passive (supports All King random)
    const startW =
      this.hero.startWeapon === "random"
        ? this.pick(weapons.filter((w) => allowed(save, w.id))).id
        : this.hero.startWeapon;
    const startP =
      this.hero.startPassive === "random"
        ? this.pick(passives.filter((p) => p.rarity > 0 && allowed(save, p.id)))
            .id
        : this.hero.startPassive;
    this.mainWeapon = startW;

    const eb = eggBonus(save, safeRole);
    this.hp = this.max = Math.round(
      (this.hero.hp +
        eb.hp +
        (save.bought[0] || 0) * 10 +
        (save.legacy[0] || 0) * 15) *
        this.all,
    );
    this.raise(startW);
    this.raise(startP);
    if (this.sidearm) {
      this.raise(this.sidearm.id);
      this.armReady[this.sidearm.id] = 1;
    }
    this.hp = this.max;

    this.nextRelic = 30 + this.rng() * 25;
    this.nextGob = 40 + this.rng() * 50;
    this.refresh();

    // Progressive start: light welcoming ring of 16-18 foes instead of instant 345-bat flood
    const initialCount =
      Math.round((safeMap === 0 ? 16 : 18) * this.stage.density) *
      (cfg.siege ? 2 : 1);
    for (let i = 0; i < initialCount; i++) {
      const id =
        safeMap === 0
          ? i % 3 === 0
            ? "servant"
            : "wastelandbat"
          : i % 3
            ? "servant"
            : this.pick(this.pool).id;
      this.spawn(
        id,
        safeMap === 1 || safeMap === 3
          ? (safeMap === 1 ? 0 : PI / 2) +
              (i % 2) * PI +
              (this.rng() - 0.5) * 1.3
          : (TAU * i) / initialCount + (this.rng() - 0.5) * 0.25,
        12.5 + this.rng() * 8.5,
      );
    }
  }

  hasArc(idx: number): boolean {
    return this.arcanas.includes(idx);
  }

  get all(): number {
    return (
      (this.hero.id === "allKing" ? 1.05 : 1) * (1 + this.revivesUsed * 0.12)
    );
  }

  get T(): number {
    return floor(this.time / 60);
  }

  get seasonMult(): number {
    return this.hasArc(13) ? 2 : 1;
  }

  get emptyWeaponSlots(): number {
    return max(0, 6 - this.owned(false, true));
  }

  get eggs() {
    return eggBonus(this.save, this.cfg.role);
  }

  get hasCorridor(): boolean {
    const s = this.n("silverRing"),
      g = this.n("goldRing");
    return s >= 1 && g >= 1 && s + g >= 12;
  }

  get hasShroud(): boolean {
    const l = this.n("metaglioL"),
      r = this.n("metaglioR");
    return l >= 1 && r >= 1 && l + r >= 12;
  }

  get luck(): number {
    const base =
      this.n("luck") * 0.1 +
      this.cloverBonus +
      this.eggs.luck +
      (this.save.bought[3] || 0) * 0.1 +
      (this.cfg.inverse ? 0.1 : 0) +
      (this.all - 1);
    return base * this.seasonMult;
  }

  get armorStat(): number {
    return (
      (this.arsenalCombat.vengeance > 0 ? 3 : 0) +
      this.n("bulwark") +
      this.n("metaglioR") +
      (this.save.bought[4] || 0) +
      (this.hero.id === "ironGuard" ? 1 : 0) +
      (this.hero.id === "paladin" ? min(3, floor(this.lv / 15)) : 0) +
      this.eggs.armor +
      this.revivesUsed
    );
  }

  get growthMult(): number {
    const sageBonus =
      this.hero.id === "sage" ? 1.15 + min(0.3, floor(this.lv / 5) * 0.03) : 1;
    return (
      (1 +
        (this.n("growth") * 0.1 +
          (this.save.bought[6] || 0) * 0.08 +
          (this.save.bought[17] || 0) * 0.15) *
          this.seasonMult) *
      sageBonus *
      (this.diff & 2 ? 1.2 : 1) *
      (this.diff & 4 ? 1.3 : 1)
    );
  }

  get greedMult(): number {
    return (
      (1 +
        (this.n("greed") * 0.12 +
          (this.save.bought[5] || 0) * 0.1 +
          this.eggs.greed) *
          this.seasonMult +
        (this.cfg.inverse ? 2.0 : 0) +
        (this.goldFinger > 0 ? 1.5 : 0)) *
      (this.cfg.siege ? 0.5 : 1) *
      (this.hero.id === "goldHunter" ? 1.2 : 1) *
      (this.diff & 1 ? 1.3 : 1) *
      (this.diff & 4 ? 1.5 : 1) *
      (this.has(7) ? 1.4 : 1)
    );
  }

  get curseMult(): number {
    const relicCurse =
      (this.n("silverRing") +
        this.n("goldRing") +
        this.n("metaglioL") +
        this.n("metaglioR")) *
      0.05;
    const boxCurse = this.n("ashBox") >= 9 ? 0.8 : 0;
    return (
      (1 +
        (this.n("curse") * 0.1 +
          (this.save.bought[16] || 0) * 0.1 +
          relicCurse +
          boxCurse) *
          this.seasonMult) *
      (this.hero.id === "cursedChild" ? 1.1 : 1) *
      (this.diff & 1 ? 1.2 : 1) *
      (this.diff & 4 ? 1.3 : 1)
    );
  }

  get areaMult(): number {
    const wave = this.hasArc(18) ? 1 + 0.35 * sin(this.time * 0.65) : 1;
    const boxLv = min(8, this.n("ashBox"));
    const roleArea =
      (this.hero.id === "mage" ? min(0.3, floor(this.lv / 10) * 0.06) : 0) +
      (this.hero.id === "druid" ? min(0.25, floor(this.lv / 12) * 0.05) : 0) +
      (this.hero.id === "ironGuard" ? min(0.4, this.armorStat * 0.04) : 0);
    return min(
      1.8,
      (1 +
        this.agony +
        0.1 * this.n("area") +
        0.08 * boxLv +
        0.05 * this.n("silverRing") +
        roleArea +
        (this.save.bought[10] || 0) * 0.06) *
        this.all *
        max(0.75, wave),
    );
  }

  get durationMult(): number {
    const wave = this.hasArc(17) ? 1 + 0.5 * sin(this.time * 0.5) : 1;
    const boxLv = min(8, this.n("ashBox"));
    const roleDur =
      (this.hero.id === "summoner" ? min(0.4, floor(this.lv / 12) * 0.1) : 0) +
      (this.hero.id === "druid" ? min(0.25, floor(this.lv / 12) * 0.05) : 0);
    return (
      (1 +
        this.agony +
        0.12 * this.n("duration") +
        0.08 * boxLv +
        0.05 * this.n("silverRing") +
        roleDur +
        (this.save.bought[14] || 0) * 0.08) *
      this.all *
      max(0.5, wave)
    );
  }

  get projSpeedMult(): number {
    const wave = this.hasArc(5) ? 1.1 + 0.4 * sin(this.time * 0.9) : 1;
    const boxLv = min(8, this.n("ashBox"));
    const roleSpd =
      (this.hero.id === "ranger" ? min(0.4, floor(this.lv / 12) * 0.1) : 0) +
      (this.hero.id === "windWalker"
        ? min(0.25, floor(this.lv / 12) * 0.05)
        : 0);
    return (
      (1 +
        this.agony +
        0.12 * this.n("haste") +
        0.08 * boxLv +
        roleSpd +
        (this.save.bought[11] || 0) * 0.1) *
      this.all *
      max(0.5, wave)
    );
  }

  get cooldownMult(): number {
    const frostCd =
      this.hero.id === "frostMage" ? min(0.15, floor(this.lv / 12) * 0.03) : 0;
    let cd =
      1 -
      (this.arsenalCombat.vengeance > 0 ? 0.12 : 0) -
      (this.save.bought[9] || 0) * 0.04 -
      frostCd -
      this.eggs.cd;
    if (this.hasArc(3) && this.moving) cd *= 0.78;
    if (this.hasArc(20)) cd *= 1 - 0.08 * this.emptyWeaponSlots;
    return max(0.48, cd / this.all);
  }

  get amountBonus(): number {
    const roleAmt =
      this.hero.id === "crossbow" || this.hero.id === "nightWalker"
        ? min(2, floor(this.lv / 20))
        : this.hero.id === "smith"
          ? min(2, floor(this.lv / 25))
          : 0;
    return (
      this.n("amount") +
      roleAmt +
      (this.save.bought[12] || 0) +
      (this.hasArc(10) ? 1 : 0)
    );
  }

  get mightMult(): number {
    const boxLv = min(8, this.n("ashBox"));
    let m =
      this.all *
      (1 +
        this.agony +
        (this.arsenalCombat.moon ? 0.1 : 0) +
        0.1 * this.n("might") +
        0.08 * boxLv +
        (this.n("ashBox") >= 9 ? 0.25 : 0) +
        0.05 * this.n("goldRing") +
        this.eggs.might) *
      (1 +
        (this.save.bought[1] || 0) * 0.05 +
        (this.save.legacy[1] || 0) * 0.08);
    if (this.hero.id === "knight")
      m *= 1 + min(0.3, floor(this.lv / 10) * 0.06);
    if (this.hero.id === "goldHunter")
      m *= 1 + min(0.35, floor(this.coins / 60) * 0.01);
    if (this.hero.id === "martyr")
      m *= 1 + floor(max(0, 1 - this.hp / max(1, this.max)) * 10) * 0.04;
    if (this.hero.id === "cursedChild")
      m *= 1 + max(0, this.curseMult - 1) * 0.25;
    if (this.hero.id === "soulCaller")
      m *= 1 + min(0.36, max(0, this.magnetRange - 3.2) * 0.03);
    if (this.hero.id === "allKing")
      m *= 1 + min(0.45, max(0, this.lv - 1) * 0.01);
    if (this.hero.id === "flameKnight" && this.hp >= this.max * 0.99) m *= 1.2;
    if (this.hasArc(9)) m *= 1 + this.armorStat * 0.06;
    if (this.hasArc(20)) m *= 1 + 0.2 * this.emptyWeaponSlots;
    if (this.fever > 0) m *= 1.25;
    if (this.goldFinger > 0) m *= 1.5;
    if (this.morphActive > 0) m *= 1.8;
    return m;
  }

  get moveSpeedStat(): number {
    const windMult =
      this.hero.id === "windWalker"
        ? 1.1 + min(0.25, floor(this.lv / 12) * 0.05)
        : 1;
    return (
      (this.hero.speed + this.eggs.speed) *
      (1 +
        0.1 * this.n("archive-sonic-dash") +
        0.08 * this.n("swift") +
        (this.save.bought[2] || 0) * 0.05 +
        (this.save.legacy[2] || 0) * 0.05) *
      windMult *
      this.stage.pace *
      (this.has(1) ? 1.2 : 1) *
      (this.goldFinger > 0 ? 1.35 : 1) *
      this.all *
      (this.chill > 0 ? 0.58 : 1)
    );
  }

  get magnetRange(): number {
    return (
      (3.2 + this.n("magnet") * 1.3 + this.eggs.magnet) *
      (1 +
        (this.save.bought[15] || 0) * 0.15 +
        (this.save.legacy[3] || 0) * 0.18) *
      this.all
    );
  }

  get naturalRecovery(): number {
    return (
      (this.arsenalCombat.vengeance > 0 ? 2 : 0) +
      0.6 * this.n("regen") +
      0.4 * this.n("metaglioL") +
      (this.save.bought[8] || 0) * 0.3 +
      (this.hero.id === "monk" ? 0.4 + min(1.6, floor(this.lv / 15) * 0.4) : 0)
    );
  }

  getStats() {
    return {
      might: Math.round(this.mightMult * 100),
      area: Math.round(this.areaMult * 100),
      projSpeed: Math.round(this.projSpeedMult * 100),
      amount: this.amountBonus,
      duration: Math.round(this.durationMult * 100),
      cooldown: Math.round((1 - this.cooldownMult) * 100),
      magnet: Number(this.magnetRange.toFixed(1)),
      luck: Math.round(this.luck * 100),
      maxHp: Math.round(this.max),
      recovery: Number(this.naturalRecovery.toFixed(1)),
      armor: this.armorStat,
      retaliatory: Math.round(
        (0.2 * this.n("reflect") + (this.hero.id === "paladin" ? 0.3 : 0)) *
          100,
      ),
      moveSpeed: Number(this.moveSpeedStat.toFixed(1)),
      growth: Math.round(this.growthMult * 100),
      greed: Math.round(this.greedMult * 100),
      curse: Math.round(this.curseMult * 100),
      revival: this.revive + Number(this.has(2) && !this.oath),
    };
  }

  get radius() {
    return this.map.mapRadius;
  }

  get mapShape(): string {
    return (this.map as { shape?: string }).shape || "circle";
  }

  get halfW(): number {
    return (this.map as { halfW?: number }).halfW || this.map.mapRadius;
  }

  get halfH(): number {
    return (this.map as { halfH?: number }).halfH || this.map.mapRadius;
  }

  get pillars(): [number, number][] {
    return ((this.map as { pillars?: number[][] }).pillars || []) as [
      number,
      number,
    ][];
  }

  get main() {
    return this.mainWeapon;
  }

  get cloak() {
    return this.has(5) && this.time >= 10 && this.time % 10 < 2;
  }

  n(id: string) {
    return this.level[id] || 0;
  }

  has(i: number) {
    return this.items.includes(i);
  }

  pick<T>(list: readonly T[]): T {
    return list[floor(this.rng() * list.length)];
  }

  msg(t: string) {
    this.title = t;
    this.notice = 2.8;
  }

  effect(p: V, type: string, r: number, a = 0, span = 0, primary = false) {
    this.fx.push({ x: p.x, z: p.z, type, r, a, span, primary, life: 0.25 });
  }

  private isOutOfBounds(p: V): boolean {
    if (this.mapShape === "open") return false;
    const sh = this.mapShape,
      hw = this.halfW,
      hh = this.halfH;
    if (sh === "hallH" || sh === "hallV") {
      return abs(p.x) > hw || abs(p.z) > hh;
    }
    if (sh === "oval") {
      return (p.x / hw) ** 2 + (p.z / hh) ** 2 > 1;
    }
    if (sh === "octagon") {
      const r = this.radius;
      return abs(p.x) > r || abs(p.z) > r || abs(p.x) + abs(p.z) > r * 1.42;
    }
    return p.x * p.x + p.z * p.z > this.radius * this.radius;
  }

  bound(p: V) {
    if (this.mapShape === "open") return;
    const sh = this.mapShape,
      hw = this.halfW,
      hh = this.halfH;
    if (sh === "hallH" || sh === "hallV") {
      p.x = max(-hw, min(hw, p.x));
      p.z = max(-hh, min(hh, p.z));
      return;
    }
    if (sh === "oval") {
      const q = sqrt((p.x / hw) ** 2 + (p.z / hh) ** 2);
      if (q > 1) {
        p.x /= q;
        p.z /= q;
      }
      return;
    }
    if (sh === "octagon") {
      const r = this.radius;
      p.x = max(-r, min(r, p.x));
      p.z = max(-r, min(r, p.z));
      const sum = abs(p.x) + abs(p.z),
        cap = r * 1.42;
      if (sum > cap) {
        const over = (sum - cap) * 0.5;
        p.x -= Math.sign(p.x) * over;
        p.z -= Math.sign(p.z) * over;
      }
      return;
    }
    const d = sqrt(p.x * p.x + p.z * p.z);
    if (d > this.radius) {
      p.x *= this.radius / d;
      p.z *= this.radius / d;
    }
  }

  pushFromPillars(p: V, entityR = 0.45) {
    const pr = 1.1 + entityR;
    for (const [px, pz] of this.pillars) {
      const dx = p.x - px,
        dz = p.z - pz,
        d2 = dx * dx + dz * dz;
      if (d2 < pr * pr) {
        const d = sqrt(d2) || 0.01;
        p.x = px + (dx / d) * pr;
        p.z = pz + (dz / d) * pr;
      }
    }
  }

  point(d: number, a = this.rng() * TAU, p: V = this) {
    const v = { x: p.x + d * cos(a), z: p.z + d * sin(a) };
    if (this.isOutOfBounds(v) && d > 6) {
      v.x = p.x - d * cos(a);
      v.z = p.z - d * sin(a);
    }
    this.bound(v);
    // At a corner both antipodal candidates can project onto the player.
    if (d >= 10 && dist(v, p) < 7) {
      const toward = atan2(-p.z, -p.x) + sin(a) * 0.3;
      v.x = p.x + cos(toward) * d;
      v.z = p.z + sin(toward) * d;
      this.bound(v);
    }
    return v;
  }

  getSpawnSpec(t = this.time): SpawnSpec {
    const early = min(1, max(0, t) / 180);
    const late = min(1, max(0, t) / 600);
    const mins = floor(max(0, t) / 60);
    const charmMult = 1 + (this.save.bought[17] || 0) * 0.15;
    const density = this.curseMult * charmMult;
    const interval = max(
      0.22,
      (1.28 - 0.72 * early - 0.34 * late) / sqrt(density),
    );
    const batch = max(1, floor((2 + 4 * early + 4 * late) * density));
    const cap = min(
      this.map.entityCap - 10,
      Math.ceil((28 + 135 * early + 195 * late + mins * 18) * density),
    );
    return { interval, batch, cap };
  }

  refresh() {
    this.pool = foes.filter(
      (f, i) => (i < 8 || this.map.enemies.includes(f.id)) && f.t <= this.T,
    );
  }

  gold(n: number) {
    const g = n * this.greedMult * (1 + this.luck * 0.2);
    this.coins += g;
    if (this.hasArc(15)) {
      this.fever = 5;
      this.drain(min(2, g * 0.25));
    }
  }

  // Multi-target hits and chain kills share a recovery window.
  drain(n: number) {
    if (this.hp >= this.max || this.time < this.nextDrain) return;
    this.nextDrain = this.time + 0.5;
    this.heal(n);
  }

  heal(n: number) {
    const amount = n * (this.hasArc(6) ? 2 : 1);
    const h = min(amount, this.max - this.hp);
    if (amount > h) this.arsenalCombat.onHeal();
    this.hp += h;
    this.stats.heal += h;
    // Arcana VI Sarabande of Healing: healing damages nearby foes!
    if (this.hasArc(6) && amount >= 1 && this.en.length) {
      this.effect(this, "healWave", 4.5);
      this.near(this, 4.5, (e) => this.hit(e, amount, "aura"));
    }
  }

  private trackWeapon(id: string) {
    return (this.weaponStats[id] ??= {
      dmg: 0,
      kills: 0,
      acquiredAt: this.time,
    });
  }

  getWeaponReport() {
    const entries = Object.entries(this.weaponStats).filter(
      ([, v]) => v.dmg > 0 || v.kills > 0,
    );
    const totalDmg = max(
      1,
      entries.reduce((s, [, v]) => s + v.dmg, 0),
    );
    const specialLabels: Record<string, [string, number]> = {
      cascade: ["星陨齐射", 12],
      burn: ["炽焰灼烧", 2],
      reflect: ["荆棘反伤", 111],
      corridor: ["时空裂隙（双环）", 119],
      shroud: ["猩红圣幕（双圣徽）", 121],
    };
    return entries
      .map(([id, v]) => {
        const isUnion = this.unions.has(id) || !!U[id];
        const isEvo = this.evo.has(id);
        const sp = specialLabels[id];
        const name =
          this.arsenalCombat.evolved.get(id) ??
          (id === this.sidearm?.id
            ? this.sidearm.name
            : sp
              ? sp[0]
              : isUnion && U[id]
                ? U[id].name
                : isEvo && W[id]
                  ? W[id].evolveInto
                  : skillName(id));
        const icon = sp ? sp[1] : skillIconIndex(id, isEvo || isUnion);
        const activeSecs = max(1, this.time - v.acquiredAt);
        return {
          id,
          name,
          icon,
          dmg: Math.round(v.dmg),
          kills: v.kills,
          dps: Math.round(v.dmg / activeSecs),
          share: Math.min(100, Math.round((v.dmg / totalDmg) * 100)),
        };
      })
      .sort((a, b) => b.dmg - a.dmg);
  }

  describeUpgrade(id: string): string {
    const arm = armIndex.get(id);
    if (arm) return this.armSummary(arm, this.n(id) + 1);
    const w = W[id];
    if (w) {
      const lv = this.n(id);
      if (lv <= 0)
        return (
          w.formula + " · " + (1 / this.attackPeriod(id)).toFixed(2) + " 次/秒"
        );
      const nl = lv + 1;
      const [base, inc, interval, short] = w.stats;
      const parts: string[] = [
        `伤害 ${+((base + inc * lv) * weaponPower(id)).toFixed(2)} → ${+((base + inc * nl) * weaponPower(id)).toFixed(2)} (+${+(inc * weaponPower(id)).toFixed(2)})`,
      ];
      if (short > 0) {
        const curCd = this.attackPeriod(id);
        const nextCd = this.attackPeriod(
          id,
          undefined,
          undefined,
          undefined,
          nl,
        );
        if (curCd > nextCd)
          parts.push(
            `攻速 ${(1 / curCd).toFixed(2)} → ${(1 / nextCd).toFixed(2)} 次/秒`,
          );
      }
      if (id === "bow") {
        if (nl === 3 || nl === 5) parts.push("✦ 齐射箭矢 +1");
        if (nl % 2 === 0) parts.push("穿透 +1");
      } else if (id === "fireball") {
        if (nl === 4) parts.push("✦ 爆炸半径 ×1.45 质变");
        if (nl === 5 || nl === 8) parts.push("✦ 齐射火球 +1");
      } else if (id === "frostStaff") {
        if (nl === 5 || nl === 8) parts.push("✦ 齐射冰锥 +1");
        if (nl % 3 === 0) parts.push("穿透 +1");
      } else if (id === "dagger") {
        if (nl === 4 || nl === 7) parts.push("✦ 连刺段数 +1");
        else parts.push("刺击距离 +0.14");
      } else if (id === "scythe") {
        if (nl === 4) parts.push("✦ 环绕旋镰 +1");
        else parts.push("旋镰半径与转速提升");
      } else if (id === "axe") {
        if (nl === 4) parts.push("✦ 回旋战斧 +1");
        if (nl % 3 === 0) parts.push("穿透 +1");
      } else if (id === "spear") {
        if (nl % 3 === 0) parts.push("✦ 贯穿次数 +1");
      } else if (id === "sword") {
        if (nl === 6) parts.push("✦ 击退力度强化");
        parts.push("斩弧与距离扩大");
      } else if (id === "hammer" || id === "bloodBlade") {
        parts.push("挥击覆盖范围扩大");
      } else if (id === "bolt" || id === "curseBrand") {
        parts.push("✦ 打击目标 +1");
      } else if (id === "aura" || id === "thornRing" || id === "martyrHeart") {
        parts.push("光环覆盖半径扩大");
      }
      if (
        this.horizontal(id) &&
        db.combat.sideRate[nl] !== db.combat.sideRate[lv]
      )
        parts.push("左右交替提速");
      if (nl === 8) parts.push("★ 满级就绪");
      return parts.join(" · ");
    }
    const p = P[id];
    if (p) return p.perLevel;
    return "即时恢复生命或获取金币。";
  }

  selector?: Arm;
  private pendingTools: Arm[] = [];
  private extraArm = "";
  private extraGifts = new Set<string>();
  private extraPassive = "";
  readonly tuna = new TunaChain(this);
  private toolOptions(w: Arm) {
    const pool = w.spec!.trait;
    if (w.spec!.archetype === "familiar")
      return this.arsenalCombat.petOptions();
    if (pool === "tuna")
      return this.tuna.current && !this.tuna.pending ? [] : this.tuna.options();
    const eligible = (id: string) =>
      !this.banished.has(id) && !this.save.sealed.includes(id);
    if (pool === "passive")
      return passives
        .filter(
          (p) =>
            eligible(p.id) &&
            p.rarity > 0 &&
            allowed(this.save, p.id) &&
            !this.n(p.id),
        )
        .map((p) => p.id);
    const options = arsenal
      .filter(
        (a) =>
          eligible(a.id) &&
          !this.n(a.id) &&
          a.spec?.archetype !== "tuna" &&
          (!this.tuna.current || a.id !== rod) &&
          !!pool &&
          a.belongsTo.includes(pool) &&
          (pool !== "Candybox" || this.availableArms.includes(a)),
      )
      .map((a) => a.id);
    if (pool === "Candybox")
      for (const a of weapons)
        if (eligible(a.id) && !this.n(a.id) && allowed(this.save, a.id))
          options.push(a.id);
    return options;
  }
  private openTool() {
    const w = this.pendingTools.shift();
    if (!w) return false;
    this.choices = this.toolOptions(w);
    if (!this.choices.length) {
      this.gold(25);
      this.msg(w.name + " · 无可选项，获得 25 金");
      return false;
    }
    this.selector = w;
    this.state = "upgrade";
    return true;
  }
  raise(id: string, grant = false) {
    const prev = this.n(id);
    const arm = armIndex.get(id);
    if (
      grant &&
      prev &&
      arm?.spec?.archetype === "familiar" &&
      this.arsenalCombat.petOptions().length
    ) {
      this.pendingTools.push(arm);
      return;
    }
    if (prev >= (arm?.maxLevel ?? P[id]?.maxLevel ?? 8)) return;
    if (arm) {
      if (!prev) {
        if (
          (!grant && !this.availableArms.includes(arm)) ||
          this.banished.has(id) ||
          (!grant &&
            arm !== this.sidearm &&
            arm.spec?.trait !== "passive" &&
            this.owned(false, true) >= 6)
        )
          return;
        if (arm.spec?.archetype === "tuna") {
          if (this.tuna.current) return;
          this.tuna.current = arm;
        }
        if (
          arm.spec?.archetype === "selector" ||
          arm.spec?.archetype === "familiar"
        ) {
          this.pendingTools.push(arm);
          this.level[id] = 1;
          return;
        }
        if (grant && !this.availableArms.includes(arm))
          this.availableArms.push(arm);
        this.activeArms.push(arm);
        this.trackWeapon(id);
      }
      this.armReady[id] = this.time;
    }
    this.level[id] = prev + 1;
    // VS rule: upgrading an existing weapon resets its cooldown for immediate satisfaction
    if (W[id]) {
      this.cd[id] = 0;
      this.trackWeapon(id);
    }
    if (id === "armor") {
      this.max += 12;
      this.heal(12);
    }
    if (id === "goldRing") {
      this.max += 15;
      this.heal(15);
    }
    if (id === "revival") {
      this.revive += 1;
    }
  }

  // VS evolution rule: Base weapon Lv.8 + required passive held (>= 1)
  can(id: string): boolean {
    const w = W[id];
    return (
      !!w &&
      !this.evo.has(id) &&
      !this.merged.has(id) &&
      this.n(id) >= 8 &&
      this.n(w.evolveWith) >= 1
    );
  }

  canUnion(uid: string): boolean {
    const u = U[uid];
    return (
      !!u &&
      !this.unions.has(uid) &&
      this.evo.has(u.a) &&
      this.evo.has(u.b) &&
      !this.merged.has(u.a) &&
      !this.merged.has(u.b)
    );
  }

  owned(pass: boolean, total = false): number {
    if (pass) {
      return passives.filter(
        (p) => p.id !== this.extraPassive && this.n(p.id) > 0,
      ).length;
    }
    const activeW = weapons.filter(
      (w) =>
        this.n(w.id) > 0 &&
        w.id !== this.extraArm &&
        !this.extraGifts.has(w.id) &&
        !this.merged.has(w.id) &&
        (total || !this.evo.has(w.id)),
    ).length;
    return (
      activeW +
      this.activeArms.filter(
        (w) => w !== this.sidearm && w.id !== this.extraArm,
      ).length +
      (total ? this.unions.size : 0)
    );
  }

  private weightedPick<T extends { rarity: number }>(arr: T[]): T {
    let total = 0;
    for (const item of arr) total += item.rarity || 50;
    let roll = this.rng() * total;
    for (const item of arr) {
      roll -= item.rarity || 50;
      if (roll <= 0) return item;
    }
    return arr[arr.length - 1];
  }

  candidates(): string[] {
    const canTakeNewW = this.owned(false, true) < 6;
    const canTakeNewP = this.owned(true) < 6;

    const pool: Array<{ id: string; rarity: number }> = [];
    for (const w of weapons) {
      if (
        this.save.sealed.includes(w.id) ||
        this.banished.has(w.id) ||
        this.merged.has(w.id) ||
        this.evo.has(w.id)
      )
        continue;
      const lv = this.n(w.id);
      if (lv > 0 && lv < 8) pool.push({ id: w.id, rarity: w.rarity * 1.4 });
      else if (lv === 0 && canTakeNewW && allowed(this.save, w.id))
        pool.push({ id: w.id, rarity: w.rarity });
    }
    // Bound the combined weight of new finds as the permanent collection grows.
    const finds: Array<{ id: string; rarity: number }> = [];
    let weight = 0;
    for (const w of this.availableArms) {
      if (w.spec?.archetype === "tuna" && !this.n(w.id)) continue;
      if (this.banished.has(w.id)) continue;
      const lv = this.n(w.id),
        rarity = w.rarity ?? 50;
      if (lv > 0 && lv < w.maxLevel)
        pool.push({ id: w.id, rarity: max(60, rarity) * 1.4 });
      else if (
        !lv &&
        (canTakeNewW || w.spec?.trait === "passive") &&
        (w.spec?.archetype !== "selector" || this.toolOptions(w).length)
      ) {
        finds.push({ id: w.id, rarity });
        weight += rarity;
      }
    }
    const factor = 500 / max(500, weight);
    for (const w of finds) pool.push({ id: w.id, rarity: w.rarity * factor });
    for (const p of passives) {
      if (this.banished.has(p.id) || this.save.sealed?.includes(p.id)) continue;
      const lv = this.n(p.id);
      if (lv > 0 && lv < p.maxLevel)
        pool.push({ id: p.id, rarity: max(40, p.rarity) * 1.35 });
      else if (
        lv === 0 &&
        p.rarity > 0 &&
        canTakeNewP &&
        allowed(this.save, p.id)
      )
        pool.push({ id: p.id, rarity: p.rarity });
    }

    const out: string[] = [];
    const avail = [...pool];
    while (out.length < 3 && avail.length > 0) {
      const picked = this.weightedPick(avail);
      out.push(picked.id);
      avail.splice(avail.indexOf(picked), 1);
    }

    // Guarantee early build-defining weapon choices on Lv.2-3
    if (
      this.lv <= 3 &&
      out.length > 0 &&
      !out.some(
        (k) => W[k] && (k === this.mainWeapon || k === "aura" || k === "bolt"),
      )
    ) {
      const fallback = this.lv === 2 ? this.mainWeapon : "aura";
      if (
        pool.some((item) => item.id === fallback) &&
        !out.includes(fallback)
      ) {
        out[0] = fallback;
      }
    }

    if (out.length > 0) return out;

    // Limit Break (Great Gospel): allow maxed/evolved/union weapons to scale infinitely!
    if (this.cfg.limitBreak) {
      const lbPool = [
        ...Array.from(this.unions),
        ...Object.keys(this.level).filter(
          (id) =>
            W[id] &&
            !this.merged.has(id) &&
            (this.evo.has(id) || this.n(id) >= 8),
        ),
      ];
      if (lbPool.length > 0) {
        const shuffled = [...lbPool];
        const lbOut: string[] = [];
        while (lbOut.length < 3 && shuffled.length > 0) {
          const picked = shuffled.splice(
            floor(this.rng() * shuffled.length),
            1,
          )[0];
          lbOut.push("lb:" + picked);
        }
        return lbOut;
      }
    }

    return ["heal", "gold"];
  }

  // Return the preview and the actual award from the same rule.
  nextBreak(id: string) {
    const st = this.lbBonus[id];
    const roll = ((st?.lv ?? 0) + 1) % 4;
    const single = [
      "sword",
      "bloodBlade",
      "hammer",
      "unionForge",
      "aura",
      "thornRing",
      "martyrHeart",
      "unionCrown",
    ].includes(id);
    if (roll === 0 && !single && (st?.amount ?? 0) < 8) return "数量 +1";
    if (roll === 2 && (st?.area ?? 0) < 1.49) return "范围 +10%";
    if (
      roll === 3 &&
      (st?.cd ?? 0) < 0.59 &&
      this.attackPeriod(id, (st?.cd ?? 0) + 0.06) < this.attackPeriod(id)
    )
      return "冷却 −6%";
    return "伤害 +15%";
  }
  autoBreak = false;
  randomBreak(always = false): boolean {
    if (
      this.state !== "upgrade" ||
      !this.choices.length ||
      !this.choices.every((id) => id.startsWith("lb:"))
    )
      return false;
    this.autoBreak = always;
    this.choose(this.pick(this.choices));
    return true;
  }

  rerollChoices(): boolean {
    if (this.selector) return false;
    if (this.state !== "upgrade" || this.rerolls <= 0) return false;
    this.rerolls--;
    this.choices = this.candidates();
    return true;
  }

  skipChoices(): boolean {
    if (this.selector) return false;
    if (this.state !== "upgrade" || this.skips <= 0) return false;
    this.skips--;
    this.xp += Math.round(this.need * 0.2);
    this.state = "play";
    this.choices = [];
    return true;
  }

  banishChoice(id: string): boolean {
    if (this.selector) return false;
    if (
      this.state !== "upgrade" ||
      this.banishes <= 0 ||
      !this.choices.includes(id) ||
      id.startsWith("lb:") ||
      id === "heal" ||
      id === "gold"
    )
      return false;
    this.banishes--;
    this.banished.add(id);
    this.state = "play";
    this.choices = [];
    this.msg("已放逐 · " + skillName(id));
    return true;
  }

  choose(id: string) {
    if (this.state !== "upgrade" || !this.choices.includes(id)) return;
    if (this.selector) {
      const tool = this.selector;
      this.selector = undefined;
      this.choices = [];
      this.state = "play";
      if (tool.spec?.archetype === "familiar") {
        this.arsenalCombat.summon(id);
        return;
      }
      if (tool.spec?.trait === "passive") this.extraPassive = id;
      if (tool === this.sidearm || this.extraArm === tool.id)
        this.extraArm = id;
      if (tool.id === rod) {
        const previous = this.tuna.current;
        this.tuna.pending = false;
        if (id === miracle && previous) {
          this.tuna.final = true;
          this.armReady[previous.id] = this.time;
          return;
        }
        if (previous) {
          if (this.extraArm === previous.id || previous === this.sidearm)
            this.extraArm = id;
          this.activeArms.splice(this.activeArms.indexOf(previous), 1);
          delete this.level[previous.id];
          delete this.armReady[previous.id];
          this.tuna.current = undefined;
        }
      }
      this.raise(id, true);
      return;
    }
    if (id.startsWith("lb:")) {
      const wid = id.slice(3);
      const st = (this.lbBonus[wid] ??= {
        lv: 0,
        might: 0,
        area: 0,
        cd: 0,
        amount: 0,
      });
      const reward = this.nextBreak(wid);
      st.lv++;
      if (reward === "伤害 +15%") st.might += 0.15;
      else if (reward === "范围 +10%") st.area += 0.1;
      else if (reward === "冷却 −6%") st.cd += 0.06;
      else st.amount += 1;
      this.cd[wid] = 0;
      this.msg(`极限突破 · ${skillName(wid)} +${st.lv} · ${reward}`);
    } else if (id === "heal") this.heal(60);
    else if (id === "gold") this.gold(25);
    else this.raise(id);
    this.upgrades++;
    this.state = "play";
    this.choices = [];
  }

  openArcanaSelection() {
    const unlocked = arcs
      .map((_, i) => i)
      .filter(
        (i) =>
          !this.arcanas.includes(i) &&
          (i === 6 ||
            this.save.done.includes("arc" + i) ||
            this.arcanas.length < (this.cfg.inverse ? 4 : 3)),
      );
    // Prioritize actually unlocked arcanas first, fallback to pool if < 4 unlocked
    const strictlyUnlocked = unlocked.filter(
      (i) => i === 6 || this.save.done.includes("arc" + i),
    );
    const src = strictlyUnlocked.length >= 2 ? strictlyUnlocked : unlocked;
    const pool = [...src];
    const picks: number[] = [];
    while (picks.length < 4 && pool.length > 0) {
      const idx = floor(this.rng() * pool.length);
      picks.push(pool.splice(idx, 1)[0]);
    }
    if (!picks.length) return;
    this.arcanaChoices = picks;
    this.state = "arcana";
  }

  rerollArcanas(): boolean {
    if (this.state !== "arcana" || this.rerolls <= 0) return false;
    this.rerolls--;
    const exclude = new Set([...this.arcanas, ...this.arcanaChoices]);
    const pool = arcs.map((_, i) => i).filter((i) => !exclude.has(i));
    if (!pool.length) {
      this.openArcanaSelection();
      return true;
    }
    const picks: number[] = [];
    while (picks.length < 4 && pool.length > 0) {
      picks.push(pool.splice(floor(this.rng() * pool.length), 1)[0]);
    }
    this.arcanaChoices = picks;
    return true;
  }

  chooseArcana(idx: number) {
    if (this.state !== "arcana" || !this.arcanaChoices.includes(idx)) return;
    this.arcanas.push(idx);
    if (idx === 4) this.revive += 3;
    if (idx === 20) {
      this.rerolls += 3;
      this.skips += 3;
      this.banishes += 3;
    }
    this.msg(`奥术觉醒 · ${arcs[idx][0]} ${arcs[idx][1]}`);
    this.arcanaChoices = [];
    this.state = "play";
  }

  equip(i: number) {
    if (this.state !== "gear") return;
    if (i >= 0 && i <= this.items.length && i < 4) this.items[i] = this.pending;
    this.state = "play";
  }

  chestTier: ChestTier = "bronze";
  chestTierAt(time: number): ChestTier {
    return time + 1e-7 >= 600 ? "silver" : "bronze";
  }
  openChest(tier: ChestTier = this.chestTierAt(this.time)) {
    this.chestTier = tier;
    this.events.chest = true;
    this.chestRewards = [];

    // Roll VS chest reward count: 1 (standard), 3 (lucky/Game Killer), or 5 (jackpot!)
    const roll = this.rng();
    const luckBoost = min(0.45, this.luck * 0.35);
    const slots =
      tier === "gold"
        ? 1
        : tier === "multi"
          ? 3
          : this.hasArc(0)
            ? roll < 0.25 + luckBoost
              ? 5
              : 3
            : roll < 0.08 + luckBoost * 0.4
              ? 5
              : roll < 0.26 + luckBoost
                ? 3
                : 1;

    // Snapshot eligibility before awarding upgrades so one chest cannot unlock its own recipe.
    const budget = tier === "multi" ? slots : tier === "silver" ? 1 : 0;
    const evolving = budget > 0 && this.tuna.evolve();
    const pairs = budget ? unions.filter((u) => this.canUnion(u.id)) : [];
    const recipes = budget ? weapons.filter((w) => this.can(w.id)) : [];
    const techs = budget
      ? this.activeArms.filter((w) => this.arsenalCombat.canEvolve(w))
      : [];

    for (let s = 0; s < slots; s++) {
      if (!s && evolving) {
        this.pendingTools.push(armIndex.get(rod)!);
        this.chestRewards.push({
          kind: "evo",
          id: rod,
          name: "金枪鱼进化 · 第" + this.tuna.completed.length + "次",
          desc: "领取后选择新形态，保留此前的升级加成",
          icon: 0,
        });
        continue;
      }
      // 1. Check Union first (merges 2 evolved weapons -> 1 slot, frees a weapon slot!)
      const readyUnion = s < budget && pairs.find((u) => this.canUnion(u.id));
      if (readyUnion) {
        this.unions.add(readyUnion.id);
        this.merged.add(readyUnion.a);
        this.merged.add(readyUnion.b);
        this.level[readyUnion.id] = 1;
        this.cd[readyUnion.id] = 0;
        this.trackWeapon(readyUnion.id);
        this.chestRewards.push({
          kind: "union",
          id: readyUnion.id,
          name: `二阶合成 · ${readyUnion.name}`,
          desc: readyUnion.effect,
          icon: readyUnion.icon,
        });
        this.msg(`二阶合成 · ${readyUnion.name}（释放 1 个武器槽）`);
        continue;
      }

      // 2. Check Evolution next (VS rule: base weapon Lv.8 + passive Lv.1+ + Chest!)
      const readyEvo = s < budget && recipes.shift();
      if (readyEvo) {
        this.evo.add(readyEvo.id);
        this.level[readyEvo.id] = 1;
        this.cd[readyEvo.id] = 0; // Cooldown reset immediately!
        if (readyEvo.id === "martyrHeart") this.revive += 1;
        this.chestRewards.push({
          kind: "evo",
          id: readyEvo.id,
          name: `超武进化 · ${readyEvo.evolveInto}`,
          desc: readyEvo.evolveEffect,
          icon: readyEvo.evoIcon,
        });
        this.msg(`超武进化 · ${readyEvo.evolveInto}`);
        continue;
      }

      const tech = s < budget && techs.shift();
      if (tech) {
        const name = this.arsenalCombat.evolve(tech);
        this.chestRewards.push({
          id: tech.id,
          kind: "evo",
          name: "闪悟进化 · " + name,
          desc: tech.name + " · " + this.arsenalCombat.evolutionHint(tech),
          icon: tech.icon,
        });
        continue;
      }
      if (tier === "gold") {
        const unowned = weapons.filter(
          (w) =>
            this.n(w.id) === 0 &&
            !this.banished.has(w.id) &&
            !this.merged.has(w.id) &&
            allowed(this.save, w.id),
        );
        if (unowned.length > 0) {
          const gift = this.pick(unowned);
          this.drops.push({
            x: this.x + 2,
            z: this.z,
            n: -16,
            item: gift.icon,
            gift: gift.id,
            pull: false,
          });
          this.bound(this.drops[this.drops.length - 1]);
          this.chestRewards.push({
            kind: "gift",
            id: gift.id,
            name: `奇迹赠礼 · ${gift.name}`,
            desc: `地面掉落，靠近拾取（额外武器）：${gift.formula}`,
            icon: gift.icon,
          });
          this.msg(`奇迹赠礼 · 掉落 ${gift.name}`);
          continue;
        }
      }

      // 3. Upgrade an owned non-maxed weapon or passive
      const upgradable = [
        ...weapons
          .filter(
            (w) =>
              this.n(w.id) > 0 &&
              this.n(w.id) < 8 &&
              !this.evo.has(w.id) &&
              !this.merged.has(w.id),
          )
          .map((w) => w.id),
        ...this.activeArms
          .filter((w) => this.n(w.id) < w.maxLevel)
          .map((w) => w.id),
        ...passives
          .filter((p) => this.n(p.id) > 0 && this.n(p.id) < p.maxLevel)
          .map((p) => p.id),
      ].filter(
        (id) => !this.banished.has(id) && !this.save.sealed.includes(id),
      );
      if (upgradable.length > 0) {
        const pickId = this.pick(upgradable);
        this.raise(pickId);
        this.chestRewards.push({
          kind: "upgrade",
          id: pickId,
          name: `${this.arsenalCombat.evolved.get(pickId) ?? skillName(pickId)} 等级 ${this.n(pickId)}`,
          desc: armIndex.has(pickId)
            ? this.armSummary(armIndex.get(pickId)!, this.n(pickId))
            : W[pickId]?.formula || P[pickId]?.perLevel || "强化提升",
          icon: skillIconIndex(pickId, false),
        });
        continue;
      }

      // 4. Bonus Gold Bag
      const bonusGold = 35 + floor(this.rng() * 35);
      this.gold(bonusGold);
      this.chestRewards.push({
        kind: "gold",
        id: "gold",
        name: `秘宝金币袋 +${Math.round(bonusGold * this.greedMult)}`,
        desc: "沉甸甸的金币袋，可用于强化商店永久升级。",
        icon: 11,
      });
    }

    this.events.chestSlots = this.chestRewards.length;
    this.title = this.chestRewards[0]?.name || "秘宝宝箱";
    this.state = "chest";
  }

  spawn(
    id: string,
    a = this.rng() * TAU,
    d = 22,
    tag = "",
    skill = -1,
    pos?: V,
  ) {
    const def = F[id] || F.servant,
      elite =
        tag === "elite" ||
        tag === "sentinel" ||
        tag === "guard" ||
        tag === "coffinGuard" ||
        tag === "named",
      major =
        tag === "mini" ||
        tag === "boss" ||
        tag === "arcanaBoss" ||
        tag === "reaper";
    const m = elite
      ? [tag === "named" ? names[skill].mod : this.pick(mods)]
      : [];
    if (elite && this.rng() < min(0.7, 0.15 + 0.025 * this.T))
      m.push(this.pick(mods.filter((k) => !m.includes(k))));
    // P0-1: enemy toughness grows sublinearly and caps near 5× (was `1 + time/145`,
    // linear & unbounded — it outran player DPS and turned late game into a wall).
    const hpMult =
      (1 + 4 * (1 - Math.exp(-this.time / 600))) *
      (1 + db.combat.finale.healthBonus * this.finaleProgress(this.time));
    // Wave density already raises XP per minute.
    let hp =
      def.hp *
      hpMult *
      this.curseMult *
      (this.cfg.inverse ? 2 * (1 + 0.05 * this.T) : 1) *
      (elite ? 3 : 1) *
      (m.includes("巨型") ? 2 : 1);
    if (tag === "sentinel") hp *= 3;
    if (tag === "named") hp *= skill === 0 ? 4.5 : 3;
    if (tag === "boss")
      hp = this.map.hp * db.combat.bossHpScale * (this.cfg.inverse ? 2 : 1);
    if (tag === "mini") hp = db.mini[skill].hp * (this.cfg.inverse ? 1.8 : 1);
    if (tag === "arcanaBoss")
      hp = (1200 + this.T * 240) * (this.cfg.inverse ? 1.6 : 1);
    if (tag === "reaper")
      hp = (26000 + this.T * 1400) * (this.cfg.inverse ? 1.7 : 1);
    if (tag === "swarm") hp *= 0.52;
    if (tag === "ring") hp *= 0.85;
    if (tag === "goblin") hp = 100;
    if (tag === "gold") hp = 480;
    if (tag === "relic") hp = 50;
    if (tag === "light") hp = 1;
    else if (this.diff & 4) hp *= 1.35;

    const name =
      tag === "boss"
        ? this.map.boss
        : tag === "reaper"
          ? "烬夜死神"
          : tag === "arcanaBoss"
            ? "奥术守卫"
            : tag === "mini"
              ? db.mini[skill].name
              : tag === "named"
                ? names[skill].name
                : tag === "sentinel"
                  ? "黄印守望者"
                  : tag === "goblin"
                    ? "宝藏哥布林"
                    : tag === "gold"
                      ? "金怪"
                      : tag === "relic"
                        ? "圣物"
                        : tag === "light"
                          ? "烛台光源"
                          : def.name;

    const isSpirit = /wraith|ghost|spirit|frostsprite/.test(id);
    const e: Mob = {
      ...(pos || this.point(d, a)),
      id,
      name,
      tag,
      skill,
      ai: def.ai,
      phase: a,
      hp,
      maxHp: hp,
      speed:
        tag === "reaper"
          ? 5.2
          : major
            ? 3.7
            : tag === "gold"
              ? 0.65
              : tag === "goblin"
                ? 4
                : tag === "ring"
                  ? def.speed * 0.56
                  : def.speed * (1 + (this.curseMult - 1) * 0.35),
      r: major
        ? 1.22
        : def.r * (elite ? 1.25 : 1) * (m.includes("巨型") ? 1.55 : 1),
      xp: def.xp,
      kind: major
        ? 3
        : elite
          ? 4
          : isSpirit
            ? 5
            : /蝠|翼|蛾/.test(def.name)
              ? 1
              : def.hp >= 60
                ? 2
                : 0,
      mods: m,
      spawnTime: this.time,
      age: 0,
      cd: 1.5,
      cast: 2,
      recovery: 0,
      releaseAngle: 0,
      hit: 0,
      frozen: 0,
      slow: 0,
      slowEnd: 0,
      shield: 0,
      burn: 0,
      vuln: 0,
      vulnEnd: 0,
      boost: 0,
      dash: 0,
      dx: 0,
      dz: 0,
      hidden: 0,
      child: false,
      guard: 0,
      heal: 0,
    };

    if (this.en.length >= this.map.entityCap) {
      if (!tag || tag === "elite" || tag === "swarm" || tag === "ring")
        return e;
      let idx = this.en.findIndex(
        (q) =>
          !q.tag || q.tag === "elite" || q.tag === "swarm" || q.tag === "ring",
      );
      if (idx < 0) {
        if (tag !== "boss" && tag !== "arcanaBoss" && tag !== "reaper")
          return e;
        idx = 0;
      }
      this.en[idx] = e;
    } else this.en.push(e);
    return e;
  }

  drop(p: V & { spawnTime?: number }, n: number, item = 0, tier?: ChestTier) {
    const d: Drop = { x: p.x, z: p.z, n, item, pull: false };
    if (n === -11) d.tier = tier ?? this.chestTierAt(p.spawnTime ?? this.time);
    this.drops.push(d);
  }

  equipment(p: V) {
    const a = gear
      .map((_, i) => i)
      .filter(
        (i) =>
          !this.has(i) && !this.drops.some((d) => d.n === -8 && d.item === i),
      );
    if (a.length) this.drop(p, -8, this.pick(a));
    else this.gold(25);
  }

  kill(e: Mob, k: string) {
    if (e.tag === "light") {
      this.stats.lights++;
      // Destructible Gothic Light Source (Candelabra / Brazier) — VS Light Source pickup table!
      const roll = this.rng() / (1 + this.luck * 0.45);
      const dropCode =
        roll < 0.04
          ? -10 // Purifying Rosary
          : roll < 0.09
            ? -15 // Gold Finger
            : roll < 0.16
              ? -14 // Nduja Chili
              : roll < 0.25
                ? -13 // Little Clover
                : roll < 0.36
                  ? -4 // Vacuum
                  : roll < 0.46
                    ? -5 // Orologion
                    : roll < 0.62
                      ? -9 // Ash Drumstick
                      : roll < 0.8
                        ? -3 // Coin Bag
                        : -2; // Coin
      this.drop(e, dropCode);
      return;
    }
    if (e.tag === "relic") {
      const r = this.rng();
      if (r < 0.08 + this.luck * 0.05) {
        this.drop(e, -10); // Purifying Rosary!
        this.msg("圣物破碎 · 净化圣物现身");
      } else if (r < 0.25) {
        this.drop(e, -3); // Coin Bag
        this.msg("圣物破碎 · 掉落金币袋");
      } else if (r < min(0.82, 0.62 + this.luck * 0.15)) {
        this.equipment(e);
        this.msg("圣物破碎 · 装备现身");
      } else {
        this.spawn(this.pick(this.pool).id, 0, 0, "elite", -1, e);
        this.msg("圣物破碎 · 释放精英");
      }
      return;
    }

    if (e.kind === 3) this.arsenalCombat.bosses++;
    this.score++;
    this.stats.kill++;
    if (k) this.trackWeapon(k).kills++;
    this.combo++;
    this.comboTimer = 2;
    this.maxCombo = max(this.maxCombo, this.combo);

    if (k === "burn" || e.burn > 0) this.stats.burn++;
    if (k === "reflect") this.reflected++;
    if (k === "scythe" || k === "goldTome" || k === "unionSamsara")
      this.stats.orbitKill++;
    if (this.has(3)) this.drain(2);
    if ((k === "scythe" && this.evo.has(k)) || k === "unionSamsara")
      this.drain(1);
    if (k === "bloodBlade" && this.evo.has(k)) this.gold(2);
    if (k === "goldTome" && this.evo.has(k)) this.gold(1);

    // Arcana XII Out of Bounds: frozen enemies explode on death!
    if (this.hasArc(12) && e.frozen > 0) {
      this.effect(e, "frost", 3.4);
      this.near(e, 3.4, (q) => {
        if (q !== e && q.hp > 0) this.hit(q, 32, "frostStaff");
      });
    }

    this.shatter(e);

    if (e.tag === "boss") {
      this.msg("中场首领已击败 · 坚守至 30:00");
      this.gold(220);
      this.drop(e, -11, 0, "multi");
      return;
    }
    if (e.tag === "reaper") {
      this.reaperKills++;
      this.gold(666);
      this.drop(e, -11, 0, "multi");
      this.msg("🏆 弑神壮举 · 击败烬夜死神！结算获赠余烬金蛋 +1");
      return;
    }
    if (e.tag === "arcanaBoss") {
      this.drop(e, -12); // Violet Arcana Chest!
      this.msg("奥术守卫击破 · 拾取奥术宝箱");
      return;
    }
    if (e.tag === "mini") {
      if (e.age <= 30) this.fast = true;
      this.gold(e.skill === 3 ? 50 : 25);
      this.drop(e, -11); // Drops a VS Treasure Chest!
      if (e.skill === 0) this.drop(e, -1);
      if (e.skill === 3 || (e.skill === 2 && this.rng() < 0.75))
        this.equipment(e);
      return;
    }
    if (e.tag === "named") {
      const reward = names[e.skill].drop;
      this.gold(Number(reward.match(/\d+/)?.[0] || 30));
      this.drop(e, -11); // Named elites drop Treasure Chests for Evolution/Union!
      if (reward.includes("血石")) this.drop(e, -1);
      if (reward.includes("装备")) this.equipment(e);
      return;
    }
    if (e.tag === "gold") {
      this.gold(25);
      if (this.aimRoll() < 0.08 * (1 + this.luck)) this.drop(e, -11, 0, "gold");
    }
    if (e.tag === "goblin" && e.age <= 20) {
      this.gold(55 + floor(this.rng() * 55));
      this.drop(e, -11);
    }
    if (e.mods.length) this.gold(e.mods.includes("精英") ? 5 : 2);
    if (
      e.tag === "elite" &&
      this.time >= this.nextEliteChest &&
      this.rng() < 0.25 + this.luck * 0.15
    ) {
      this.nextEliteChest =
        this.time + db.combat.eliteChestCooldown * min(1, this.time / 360);
      this.drop(e, -11);
    }

    if (!e.child && (e.mods.includes("分身") || e.ai.includes("分裂"))) {
      for (const j of [-1, 1]) {
        const q = this.spawn(e.id, 0, 0, "", -1, { x: e.x + j * 0.5, z: e.z });
        q.child = true;
        q.hp = q.maxHp = e.mods.includes("分身") ? e.maxHp / 2 : 8;
        q.r *= 0.65;
      }
    }
    if (e.ai.includes("死亡留"))
      this.zone(e, 2.4, e.id === "ghost" ? "ice" : "lava");

    const dropBonus =
      1 +
      this.luck +
      (e.vulnEnd > 0 ? 0.25 : 0) +
      (this.hero.id === "cursedChild" ? 0.1 : 0);
    // Keep XP flowing when a supply is on cooldown. Guaranteed rewards bypass this.
    const roll = this.rng() / dropBonus;
    let n = e.xp;
    if (roll < 0.048) {
      if (this.time >= this.nextFood) {
        this.nextFood =
          this.time + db.combat.foodCooldown * min(1, 0.2 + this.time / 480);
        n = roll < 0.032 ? -1 : -9;
      }
    } else if (roll < 0.128) {
      n = -2;
      if (roll >= 0.115 && this.time >= this.nextBag) {
        n = -3;
        this.nextBag = this.time + (this.time < 150 ? 4 : 20);
      }
    } else if (roll < 0.158 && this.time >= this.nextMiracle) {
      this.nextMiracle = this.time + db.combat.miracleCooldown;
      n =
        roll < 0.14
          ? -4
          : roll < 0.15
            ? -5
            : roll < 0.157 || this.revive > 0
              ? -6
              : -7;
    }
    this.drop(this.point(this.rng() * 1.3, this.rng() * TAU, e), n);
  }

  zone(p: V, r: number, type: string, life = 3) {
    this.zones.push({ x: p.x, z: p.z, r, type, life });
  }

  hurt(n: number, e?: Mob) {
    if (
      this.hp <= 0 ||
      this.inv > 0 ||
      this.cloak ||
      this.goldFinger > 0 ||
      this.morphActive > 0
    )
      return;
    if (e && (e.disarmed || 0) > this.time) return;
    if (this.shieldReady) {
      if (this.shieldCharges === this.shieldCapacity) {
        const w = armIndex.get("archive-laurel")!;
        this.armReady[w.id] =
          this.time +
          (armPeriod(w, this.n(w.id)) * this.cooldownMult) / this.attackSpeed;
      }
      this.shieldCharges--;
      this.inv = this.armStats(
        armIndex.get("archive-laurel")!,
        this.n("archive-laurel"),
      ).guard;
      this.effect(this, "block", 2);
      return;
    }
    if (this.has(1) && this.dodge <= 0) {
      this.dodge = 5;
      return;
    }
    let reduced = max(1, n - min(this.armorStat, n * db.combat.armorCap));
    if (this.hasShroud) {
      const fullShroud = this.n("metaglioL") >= 9 && this.n("metaglioR") >= 9;
      reduced = min(fullShroud ? 10 : 14, reduced);
    }
    this.hits++;
    this.hp = max(0, this.hp - reduced);
    this.inv = this.hasShroud ? 0.85 : 0.56;
    this.shake = 0.22;
    this.hurtFlash = 0.3;
    this.bloodSpray = {
      x: this.x,
      z: this.z,
      at: this.time,
      dir: e ? atan2(this.z - e.z, this.x - e.x) : this.facingAngle + PI,
    };
    this.events.hit = true;
    if (this.hasShroud && this.shroudCd <= 0) {
      this.shroudCd = 1.2;
      const sr = 6.8 * this.areaMult;
      this.effect(this, "shroud", sr);
      const shroudDmg = 85 + this.armorStat * 16 + this.max * 0.3;
      this.near(this, sr, (q) => {
        if (q.tag !== "relic" && q.tag !== "light")
          this.hit(q, shroudDmg, "shroud");
      });
    }
    if (e) {
      if (e.mods.includes("吸血")) e.hp = min(e.maxHp, e.hp + 2);
      const ref =
        0.2 * this.n("reflect") +
        (this.hero.id === "paladin" ? 0.3 : 0) +
        (this.hasArc(9) ? 0.35 : 0);
      if (ref > 0) {
        this.hit(
          e,
          reduced * ref + (this.hasArc(9) ? this.armorStat * 4 : 0),
          "reflect",
        );
        if (this.hasArc(9)) this.max += 0.5;
      }
    }
    if (this.hp <= 0 && (this.revive > 0 || (this.has(2) && !this.oath))) {
      if (this.revive > 0) this.revive--;
      else this.oath = true;
      this.revivesUsed++;
      if (this.hasArc(4)) this.max += 15;
      this.hp = this.max * 0.55;
      this.inv = 3;
      // Martyr / Immortal Flame / Samsara revival nova!
      if (
        this.hero.id === "martyr" ||
        this.evo.has("martyrHeart") ||
        this.unions.has("unionSamsara")
      ) {
        this.effect(this, "ring", 14);
        this.near(this, 14, (q) => this.hit(q, 240, "martyrHeart"));
      }
      this.msg("复生 · 3 秒圣焰庇护");
    }
  }

  private getWeaponElement(k: string): string {
    return U[k]?.element || W[k]?.element || (k === "burn" ? "fire" : "");
  }

  hit(e: Mob, v: number, k: string) {
    if (e.hp <= 0 || e.hidden > 0) return;
    if (e.mods.includes("护盾") && e.shield <= 0) {
      e.shield = 3;
      this.effect(e, "block", 1, atan2(this.z - e.z, this.x - e.x));
      return;
    }
    const ult = this.evo.has(k) || this.unions.has(k);
    const melee =
      k === "sword" ||
      k === "dagger" ||
      k === "hammer" ||
      k === "bloodBlade" ||
      k === "unionForge";
    const spec = armIndex.get(k)?.spec;
    const baseCrit =
      k !== "burn"
        ? 0.06 +
          0.04 * this.n("edge") +
          (this.hero.id === "assassin" ? 0.1 : 0) +
          (this.hero.id === "nightWalker" ? 0.15 : 0) +
          (ult && k === "dagger" ? 0.2 : 0) +
          (this.hasArc(16) ? 0.18 : 0)
        : 0;
    const critChance = spec
      ? this.arsenalCombat.criticalChance(spec.trait, baseCrit)
      : baseCrit;
    const crit = critChance > 0 && this.rng() < critChance;
    if (crit) {
      this.crit++;
      this.stats.crit++;
      if (k === "bloodBlade") this.drain(1.5);
    }

    let critMult = ult && k === "dagger" ? 2.5 : 2;
    if (this.hero.id === "assassin")
      critMult += max(0, this.moveSpeedStat / this.hero.speed - 1) * 0.4;
    if (this.hasArc(16)) critMult *= 1.5;
    let dmg = v * (crit ? critMult : 1);

    if (k !== "burn" && k !== "reflect" && k !== "corridor") {
      dmg *= this.mightMult;
      if (
        this.has(6) &&
        ["aura", "thornRing", "fireball", "martyrHeart", "unionCrown"].includes(
          k,
        )
      )
        dmg *= 1.3;
      if (melee && this.has(0)) dmg *= 1.25;
      if (
        this.hero.id === "soulCaller" &&
        ["scythe", "goldTome", "unionSamsara"].includes(k)
      )
        dmg *= 1.2;
    } else if (k === "burn" && this.hero.id === "ashPriest") {
      dmg *= 1.15;
    }

    // Elemental weakness / resistance (ENRICHMENT.md §2.4)
    const elem = this.getWeaponElement(k);
    if (this.hero.id === "ashPriest" && elem === "fire" && k !== "burn") {
      dmg *= 1 + min(0.25, floor(this.lv / 10) * 0.05);
    }
    const def = F[e.id];
    let isWeak = false;
    if (elem && def) {
      if (def.weak === elem) {
        dmg *= 1.35;
        isWeak = true;
      } else if (def.resist === elem) {
        dmg *= 0.8;
      }
    }

    if (e.vulnEnd > 0) dmg *= 1 + e.vuln;
    if (this.hasArc(12) && e.frozen > 0) dmg *= 1.35;

    if (
      k === "fireball" ||
      (k === "sword" && ult) ||
      k === "unionForge" ||
      k === "martyrHeart" ||
      (melee && this.has(0))
    )
      e.burn = 3;

    // Arcana XIX Heart of Fire: fire hits trigger secondary lava splash
    if (
      this.hasArc(19) &&
      elem === "fire" &&
      k !== "burn" &&
      this.rng() < 0.25
    ) {
      this.effect(e, "ring", 2.2);
      this.near(e, 2.2, (q) => {
        if (q !== e && q.hp > 0) q.hp -= dmg * 0.35;
      });
    }

    if (e.ai.includes("高防") || e.id === "mammoth") dmg *= 0.78;
    if (spec?.trait === "fixed") dmg = 10 * this.n(k);
    if (k && e.tag !== "light" && e.tag !== "relic") {
      this.trackWeapon(k).dmg += max(0, dmg);
    }
    e.hp -= dmg;
    if (e.hit <= 0 && this.fx.length < 90 && e.tag !== "light") {
      const heavy = k === "hammer" || k === "axe";
      const row = crit
        ? 2
        : k === "frostStaff"
          ? 4
          : k === "fireball"
            ? 8
            : heavy
              ? 1
              : k === "curseBrand"
                ? 5
                : k === "goldTome"
                  ? 7
                  : 0;
      if (crit || heavy) this.shake = max(this.shake, heavy ? 0.095 : 0.06);
      // Hit-pause: one brief impact freeze per hit, skipped during an active stop.
      if ((crit || heavy) && this.hitStop <= 0)
        this.hitStop = heavy ? 0.06 : 0.045;
      if (k === "sword" || k === "bloodBlade")
        this.effect(e, "bladeHit", crit ? 2 : 1);
      else if (
        e.hp > 0 ||
        crit ||
        heavy ||
        k === this.mainWeapon ||
        this.unions.has(k)
      )
        this.effect(
          e,
          "contact",
          row,
          Math.atan2(e.z - this.z, e.x - this.x),
          0,
          k === this.activeMain,
        );
    }
    e.hit = 0.09;
    e.heal = 0;

    if (this.numbers.length < 110)
      this.numbers.push({
        x: e.x,
        z: e.z,
        value: Math.ceil(dmg),
        crit,
        weak: isWeak,
        blade: k === "sword" || k === "bloodBlade",
        life: 0.46,
      });

    if (e.hp <= 0) this.kill(e, k);
    if (spec) this.arsenalCombat.afterHit(e, k, spec.trait, crit, v);
  }

  freezeMob(e: Mob, dur: number) {
    const mult = this.hero.id === "frostMage" ? 1.3 : 1;
    const wasFrozen = e.frozen > 0;
    e.frozen = max(
      e.frozen,
      dur *
        mult *
        ((e.softened || 0) > this.time ? 1.5 : 1) *
        (e.tag === "boss" ? 0.25 : 1),
    );
    if (!wasFrozen) {
      e.freezeStart = e.age;
      this.stats.freeze++;
    }
  }

  private index() {
    for (const bucket of this.grid.values()) bucket.length = 0;
    for (const e of this.en)
      if (e.hp > 0 && e.hidden <= 0) {
        const key = floor(e.x / 3) + floor(e.z / 3) * 256;
        const b = this.grid.get(key);
        if (b) b.push(e);
        else this.grid.set(key, [e]);
      }
  }

  near(p: V, r: number, cb: (e: Mob) => void) {
    for (let i = floor((p.x - r) / 3); i <= floor((p.x + r) / 3); i++)
      for (let j = floor((p.z - r) / 3); j <= floor((p.z + r) / 3); j++) {
        const arr = this.grid.get(i + 256 * j);
        if (arr) for (const e of arr) if (e.hp > 0 && dist(e, p) <= r) cb(e);
      }
  }

  horizontal(id: string) {
    return (
      W[id]?.kind === "melee" ||
      id === "unionForge" ||
      id === "bow" ||
      id === "axe"
    );
  }

  private side(id: string) {
    return this.nextSide[id] ?? (this.facingLeft ? PI : 0);
  }

  get primaryFacing() {
    return this.horizontal(this.activeMain)
      ? this.side(this.activeMain)
      : this.facingAngle;
  }

  private aim(id: string, fallback: number, level: number, evolved: boolean) {
    if (this.horizontal(id)) return this.side(id);
    if (id === "spear" || id === "unionEquinox") return this.aimRoll() * TAU;
    if (id !== "frostStaff" && id !== "fireball") return fallback;
    // Snapshot an in-range enemy at release. No homing or movement changes.
    const range = min(
      17.6 * this.durationMult * this.projSpeedMult,
      evolved ? 23 : 15 + 0.72 * level,
    );
    let angle = fallback,
      best = Infinity,
      seen = 0;
    this.near(this, range, (e) => {
      if (e.tag === "light" || e.tag === "relic" || e.hidden > 0) return;
      const d = dist(this, e);
      if (id === "fireball" ? this.aimRoll() < 1 / ++seen : d < best) {
        best = d;
        angle = atan2(e.z - this.z, e.x - this.x);
      }
    });
    return !isFinite(best) && id === "fireball" ? this.aimRoll() * TAU : angle;
  }

  fire(p: V, id: string, a: number, n: number, dmg: number, bad = false) {
    const volley = new Set<Mob>();
    const l = this.n(id);
    const u = this.evo.has(id) || this.unions.has(id);
    for (let j = 0; j < n; j++) {
      const horizontal = !bad && (id === "bow" || id === "axe");
      const prism = !bad && (id === "spear" || id === "unionEquinox");
      const lane = j - (n - 1) * 0.5;
      // Keep a centre shot on the selected target even with an even projectile count.
      const spread =
        !bad && (id === "frostStaff" || id === "fireball")
          ? (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.11
          : lane * 0.14;
      const arc = prism && this.hasArc(1) ? PI : TAU;
      const angle = horizontal
        ? a
        : a + ((bad && n > 3) || prism ? (arc * j) / n : spread);
      const life = bad
        ? 4
        : id === "axe"
          ? min(1.7, 1.25 * this.durationMult)
          : min(
              0.8 * this.durationMult,
              (u ? 23 : 15 + 0.72 * l) / (22 * this.projSpeedMult),
            );
      const left =
        id === "bow" || id === "unionEquinox"
          ? 2 +
            floor(l / 2) +
            this.n("edge") +
            Number(this.hero.id === "ranger") +
            (u ? 3 : 0)
          : id === "spear"
            ? (1 + floor(l / 3)) * (u ? 2 : 1)
            : id === "frostStaff"
              ? 1 + floor(l / 3) + (u ? 2 : 0)
              : id === "axe"
                ? 2 + floor(l / 3)
                : 1;
      const bounces =
        !bad &&
        (this.hasArc(7) ||
          (this.hasArc(11) &&
            (id === "fireball" ||
              id === "frostStaff" ||
              id === "unionEquinox")))
          ? 3
          : 0;
      if (!bad) this.shots++;
      this.ammo.push({
        x: p.x,
        z: p.z + (horizontal ? lane * 0.32 : 0),
        id,
        a: angle,
        bad,
        life: prism ? life * db.combat.prismRange : life,
        total: prism ? life * db.combat.prismRange : life,
        damage: dmg,
        left: left + (prism ? db.combat.prismPierce : 0),
        bounces: bounces + (prism ? db.combat.prismBounces : 0),
        hit: new Map(),
        back: false,
        volley,
      });
    }
  }

  // Aim policies never overwrite player movement.
  get attackSpeed() {
    return 1 + 0.08 * this.n("cooldown");
  }
  get activeMain() {
    if (!this.unions.size) return this.mainWeapon;
    return (
      [...this.unions].find(
        (id) => U[id].a === this.mainWeapon || U[id].b === this.mainWeapon,
      ) ?? this.mainWeapon
    );
  }
  // Quantize the full cycle once. Wind-up is part of the interval.
  attackPeriod(
    id: string,
    bonus = this.lbBonus[id]?.cd ?? 0,
    mult = this.cooldownMult,
    speed = this.attackSpeed,
    n = this.evo.has(id) || U[id] ? 8 : max(1, this.n(id)),
  ) {
    const stats = W[id]?.stats;
    const base = stats ? stats[2] - stats[3] * n : (unionPeriod[id] ?? 0.5);
    // One release is one side. Apply cadence before quantizing to simulation ticks.
    const rate = this.horizontal(id)
      ? (db.combat.sideRate[n] ?? 1) * (this.hasArc(1) ? 1.25 : 1)
      : 1;
    const ticks = Math.max(
      Math.ceil((minCycle[id] ?? 15) * db.combat.cycleScale),
      Math.round(
        (60 * db.combat.cycleScale * base * mult * max(0.4, 1 - bonus)) /
          (speed * rate),
      ),
    );
    return ticks / 60;
  }
  readonly sidearm: Arm | undefined;
  readonly availableArms: Arm[];
  readonly activeArms: Arm[] = [];
  armReady: Record<string, number> = {};
  private armStats(w: Arm, lv: number) {
    const rank = lv - 1;
    return {
      power: Math.round(w.power * (1 + rank * 0.22)),
      interval:
        w === this.tuna.current ? this.tuna.interval(w, lv) : armPeriod(w, lv),
      heal: 6 + rank * 2,
      guard:
        w.spec?.archetype === "shield"
          ? 0.5 + 0.2 * [2, 3, 5, 6].filter((x) => lv >= x).length
          : (80 + rank * 6) / 100,
    };
  }
  private armSummary(w: Arm, lv: number) {
    const stats = this.armStats(w, lv);
    if (w.spec)
      return (
        w.spec.text +
        ([
          "selector",
          "familiar",
          "shield",
          "buff",
          "heal",
          "freeze",
          "teleport",
          "erase",
        ].includes(w.spec.archetype)
          ? ""
          : " · 基础威力 " + stats.power) +
        (["selector", "familiar"].includes(w.spec.archetype)
          ? ""
          : " · 间隔 " +
            stats.interval.toFixed(2) +
            " 秒 · 上限 " +
            w.maxLevel +
            " 级")
      );
    const effect =
      w.mode === "guard"
        ? "无敌 " + stats.guard + " 秒"
        : w.mode === "heal"
          ? "恢复 " + stats.heal + " 点生命"
          : armModes[w.mode] + " · " + stats.power + " 伤害";
    return (
      effect +
      " · 基础间隔 " +
      stats.interval.toFixed(2) +
      " 秒 · 上限 " +
      w.maxLevel +
      " 级"
    );
  }
  readonly arsenalCombat = new ArsenalCombat(this);
  triggerArm(w: Arm) {
    if (!w.spec || w.spec.archetype === "selector") return;
    const { power, interval } = this.armStats(w, this.n(w.id));
    if (w.spec.archetype === "clock")
      this.arsenalCombat.cast(w, power, interval, true);
    else this.castArm(w, power, interval);
  }
  viewX = 16;
  viewZ = 9;
  shieldCharges = 0;
  get shieldReady() {
    return this.shieldCharges > 0;
  }
  get shieldCapacity() {
    const lv = this.n("archive-laurel");
    return Number(lv > 0) + Number(lv >= 4) + Number(lv >= 7);
  }

  private clockHand = 0;
  private get agony() {
    return this.n("archive-dominus-agony") * 0.08;
  }
  visible(p: V) {
    return (
      Math.abs(p.x - this.x) <= this.viewX &&
      Math.abs(p.z - this.z) <= this.viewZ
    );
  }
  hostile(e: Mob) {
    return e.hp > 0 && e.hidden <= 0 && e.tag !== "light" && e.tag !== "relic";
  }
  private protectedTarget(e: Mob) {
    return (
      e.kind === 3 ||
      e.guard > 0 ||
      ["guard", "coffinGuard", "sentinel", "named", "reaper"].includes(e.tag)
    );
  }
  eraseMob(e: Mob, id: string, power: number) {
    if (this.protectedTarget(e)) {
      this.hit(e, power * 4, id);
      return;
    }
    e.hp = 0;
    this.shatter(e);
  }
  private castArm(w: Arm, power: number, interval: number): boolean {
    const { id } = w,
      lv = this.n(id),
      spec = w.spec!;
    switch (spec.archetype) {
      case "selector":
        return true;
      case "buff":
        this.effect(this, "ring", 2);
        return true;
      case "shield":
        this.shieldCharges = min(this.shieldCapacity, this.shieldCharges + 1);
        this.effect(this, "block", 1);
        return true;
      case "heal":
        this.heal(
          (1 + armGain(spec, "amount", lv) + this.amountBonus) *
            (6 + this.naturalRecovery),
        );
        this.effect(this, "healWave", 2);
        return true;
      case "freeze": {
        const a = ((this.clockHand++ % 12) * PI) / 6 - PI / 2;
        const length = Math.ceil(Math.hypot(this.viewX, this.viewZ));
        for (let j = 1; j <= length; j++)
          this.effect(
            { x: this.x + j * cos(a), z: this.z + j * sin(a) },
            "frost",
            0.65,
          );
        this.near(this, length, (e) => {
          const x = e.x - this.x,
            z = e.z - this.z;
          if (
            this.hostile(e) &&
            x * cos(a) + z * sin(a) >= 0 &&
            this.visible(e) &&
            Math.abs(x * sin(a) - z * cos(a)) <= 1 + e.r
          )
            this.freezeMob(
              e,
              (2 + armGain(spec, "duration", lv)) * this.durationMult,
            );
        });
        return true;
      }
      case "teleport": {
        const targets = this.en.filter(
          (e) => this.hostile(e) && this.visible(e) && !this.protectedTarget(e),
        );
        for (
          let i = 0;
          i < 1 + armGain(spec, "amount", lv) + this.amountBonus &&
          targets.length;
          i++
        ) {
          const [e] = targets.splice(floor(this.aimRoll() * targets.length), 1);
          this.effect(e, "ring", 1.3);
          e.hp = 0;
        }
        return true;
      }
      case "erase": {
        const keep =
          this.aimRoll() <
          min(
            1,
            [0.1, 0.25, 0.45, 0.65][floor((lv - 1) / 2)] * (1 + this.luck),
          );
        for (const e of this.en.slice())
          if (this.hostile(e) && this.visible(e)) {
            if (keep && !this.protectedTarget(e)) {
              e.hp = 0;
              this.kill(e, id);
            } else this.eraseMob(e, id, power);
          }
        if (!keep)
          this.drops = this.drops.filter(
            (d) => !this.visible(d) || [-8, -11, -12].includes(d.n),
          );
        this.ammo = this.ammo.filter((b) => !b.bad || !this.visible(b));
        this.effect(this, "holyWave", this.viewX);
        return true;
      }
      case "familiar":
        return true;
    }
    return this.arsenalCombat.cast(w, power, interval);
  }
  private useArm(w: Arm) {
    const { id, mode } = w;
    if (
      this.time < this.armReady[id] ||
      (w.spec?.archetype === "shield" &&
        this.shieldCharges >= this.shieldCapacity)
    )
      return;
    const { power, interval, heal, guard } = this.armStats(w, this.n(id));
    this.armReady[id] =
      this.time + (interval * this.cooldownMult) / this.attackSpeed;
    if (w.spec && this.castArm(w, power, interval)) return;
    if (mode === "heal") {
      this.heal(heal);
      this.effect(this, "healWave", 2);
      return;
    }
    if (mode === "guard") {
      this.inv = max(this.inv, guard);
      this.effect(this, "block", 1);
      return;
    }
    if (mode === "slash" || mode === "horizontal" || mode === "fan") {
      const a = this.side(id);
      this.nextSide[id] = a === 0 ? PI : 0;
      if (mode === "slash") {
        this.effect(this, "slash", 4, a, 1.2);
        this.near(this, 5, (e) => {
          if (
            dist(this, e) <= 4 + e.r &&
            cos(atan2(e.z - this.z, e.x - this.x) - a) >= cos(1.2)
          )
            this.hit(e, power, id);
        });
      } else this.fire(this, id, a, mode === "fan" ? 3 : 1, power);
      return;
    }
    if (mode === "pulse") {
      this.effect(this, "holyWave", 3.8);
      this.near(this, 3.8, (e) => this.hit(e, power, id));
      return;
    }
    if (mode === "scatter") {
      const a = this.aimRoll() * TAU;
      for (let i = 0; i < 3; i++) {
        this.fire(this, id, a + (i * TAU) / 3, 1, power);
        const shot = this.ammo[this.ammo.length - 1];
        shot.left = 2;
        shot.bounces = 1;
      }
      return;
    }
    const targets: Mob[] = [];
    this.near(this, 14, (e) => {
      if (e.tag !== "light" && e.tag !== "relic" && e.hidden <= 0)
        targets.push(e);
    });
    if (!targets.length) {
      this.armReady[id] = this.time + 0.2;
      return;
    }
    if (mode === "bolt") {
      for (let i = 0; i < 3 && targets.length; i++) {
        const [e] = targets.splice(floor(this.aimRoll() * targets.length), 1);
        this.effect(e, "bolt", 0.6);
        this.hit(e, power, id);
      }
      return;
    }
    const target =
      mode === "blast"
        ? targets[floor(this.aimRoll() * targets.length)]
        : targets.reduce((p, e) => (dist(this, e) < dist(this, p) ? e : p));
    this.fire(this, id, atan2(target.z - this.z, target.x - this.x), 1, power);
    if (mode === "pierce") this.ammo[this.ammo.length - 1].left = 5;
  }

  private weapons(dt: number) {
    this.orbs = [];
    const area = this.areaMult;
    const extra = this.amountBonus;
    const cdMult = this.cooldownMult,
      speed = this.attackSpeed;
    const facing = this.facingAngle;

    // Build list of active weapons (unmerged base/evolved weapons + active unions)
    const activeIds: string[] = [];
    for (const id in this.level) {
      if ((W[id] && !this.merged.has(id)) || U[id]) activeIds.push(id);
    }

    for (const id of activeIds) {
      const isUnion = !!U[id];
      const w = W[id];
      const u = this.evo.has(id) || isUnion;
      const n = u ? 8 : this.n(id);

      const [base, inc] = w
        ? w.stats
        : id === "unionForge"
          ? [38, 10]
          : id === "unionEquinox"
            ? [26, 7]
            : id === "unionCrown"
              ? [24, 9]
              : [26, 8];
      const lb = this.lbBonus[id];
      const wArea = min(1.95, area * (1 + (lb?.area || 0)));
      const wExtra = extra + (lb?.amount || 0);
      const dmg = (base + inc * n) * (1 + (lb?.might || 0)) * weaponPower(id);
      const cooldown = this.attackPeriod(id, lb?.cd ?? 0, cdMult, speed);

      // Orbit weapons update every frame
      if (id === "scythe" || id === "goldTome" || id === "unionSamsara") {
        const count =
          (id === "unionSamsara"
            ? 6
            : 1 +
              Number(n >= 4) +
              Number(this.hero.id === "summoner") +
              (u ? 2 : 0)) + wExtra;
        const speedMul = id === "goldTome" ? 0.72 : 0.92;
        const r = (id === "goldTome" ? 3.2 : 2.6 + 0.18 * n) * wArea;
        for (let j = 0; j < count; j++) {
          const ang =
            (this.time / db.combat.cycleScale) * (speedMul + 0.05 * n) * TAU +
            (TAU * j) / count;
          this.orbs.push({
            x: this.x + r * cos(ang),
            z: this.z + r * sin(ang),
            kind: id,
          });
        }
      }

      // Gold Tome evolved periodic purge
      if (id === "goldTome" && u) {
        this.nextTomePurge -= dt;
        if (this.nextTomePurge <= 0) {
          this.nextTomePurge = 16 * cdMult;
          this.effect(this, "ring", 14);
          this.near(this, 14, (e) => {
            if (e.kind !== 3) this.hit(e, dmg * 4, id);
            else this.hit(e, dmg * 2, id);
          });
        }
      }

      this.cd[id] = (this.cd[id] || 0) - dt;
      if (this.cd[id] > 1e-8) continue;

      const isMain =
        id === this.mainWeapon ||
        (isUnion &&
          (U[id].a === this.mainWeapon || U[id].b === this.mainWeapon));
      if (isMain) {
        if (this.wind <= 0) {
          this.windDuration = this.wind = min(
            motions[this.cfg.role].wind / 1000,
            cooldown * 0.36,
          );
          this.a = this.primaryFacing;
        }
        this.wind = max(0, this.wind - dt);
        if (this.wind > 1e-8) continue;
        this.wind = 0;
        this.cd[id] = max(
          dt,
          cooldown - (Math.ceil(this.windDuration / dt - 1e-8) - 1) * dt,
        );
        this.impactDuration = this.impact = min(
          motions[this.cfg.role].recover / 1000,
          cooldown * 0.57,
        );

        // NEVER overwrite this.facingLeft toward a monster!
        this.events.fire = true;
        this.events.weapon = id;
      } else {
        this.cd[id] = cooldown;
        if (!this.events.weapon) this.events.weapon = id;
      }

      const face = this.aim(id, facing, n, u);
      if (isMain) this.a = face;
      const reverse = this.horizontal(id) ? (face === 0 ? PI : 0) : face + PI;
      if (this.horizontal(id)) this.nextSide[id] = reverse;
      const dirs =
        !this.horizontal(id) && this.hasArc(1) ? [face, reverse] : [face];
      let count = 0;

      switch (id) {
        case "sword":
        case "bloodBlade":
        case "unionForge": {
          const range =
            id === "unionForge"
              ? min(10, 7.1 * wArea)
              : min(
                  9.2,
                  ((id === "bloodBlade" ? 4.55 : 5.25) +
                    0.19 * n +
                    0.18 * this.n("edge")) *
                    wArea,
                );
          const span =
            id === "unionForge"
              ? 1.55
              : min(
                  1.55,
                  (id === "bloodBlade" ? 1.08 : 1.12) +
                    0.05 * n +
                    (this.hasArc(10) && isMain ? 0.18 : 0),
                );
          for (const dir of dirs) {
            this.effect(
              this,
              id === "unionForge"
                ? "evoSlash"
                : id === "sword"
                  ? "swordTrail"
                  : "bloodTrail",
              range,
              dir,
              span,
              isMain,
            );
            this.near(this, range + 1.6, (e) => {
              const b = atan2(e.z - this.z, e.x - this.x),
                d = dist(e, this);
              if (d <= range + e.r && cos(b - dir) >= cos(span)) {
                this.hit(e, (dmg + 5 * this.n("edge")) * (u ? 1.4 : 1), id);
                if (id === "unionForge") {
                  e.vuln = max(e.vuln, 0.25);
                  e.vulnEnd = 4;
                }
                count++;
                if (e.kind !== 3 && e.tag !== "relic" && e.speed) {
                  const kb =
                    (n >= 6 ? 1.35 : 0.95) *
                    (this.hero.id === "knight" ? 1.5 : 1);
                  e.x += cos(b) * kb;
                  e.z += sin(b) * kb;
                  this.bound(e);
                }
              }
            });
          }
          break;
        }
        case "hammer": {
          const range = min(
            8,
            (4.2 + 0.18 * n + 0.17 * this.n("edge")) * wArea,
          );
          const span = 1.11 + 0.05 * n;
          for (const dir of dirs) {
            const impactPt = {
              x: this.x + cos(dir) * (range * 0.58),
              z: this.z + sin(dir) * (range * 0.58),
            };
            this.effect(impactPt, "slam", range * 0.42);
            this.effect(this, "slash", range, dir, span, isMain);
            this.near(this, range + 1.4, (e) => {
              const b = atan2(e.z - this.z, e.x - this.x),
                d = dist(e, this);
              if (d <= range + e.r && cos(b - dir) >= cos(span)) {
                this.hit(e, dmg * (u ? 1.35 : 1), id);
                if (u) {
                  e.vuln = max(e.vuln, 0.25);
                  e.vulnEnd = 4;
                }
                count++;
                if (e.kind !== 3 && e.tag !== "relic" && e.speed) {
                  const kb = u ? 2.4 : 1.7;
                  e.x += cos(dir) * kb;
                  e.z += sin(dir) * kb;
                  this.bound(e);
                }
              }
            });
          }
          break;
        }
        case "dagger": {
          const range = min(
            6,
            (3.12 + 0.14 * n + 0.14 * this.n("edge")) * wArea,
          );
          const span = db.combat.daggerSpan + 0.04 * n;
          const strikes = (n >= 7 ? 3 : n >= 4 ? 2 : 1) + wExtra;
          for (const dir of dirs) {
            this.effect(this, "slash", range, dir, span, isMain);
            const hits: Mob[] = [];
            this.near(this, range + 1.0, (e) => {
              const b = atan2(e.z - this.z, e.x - this.x),
                d = dist(e, this);
              if (d <= range + e.r && cos(b - dir) >= cos(span)) {
                hits.push(e);
              }
            });
            hits.sort((p, q) => dist(p, this) - dist(q, this));
            for (let j = 0; j < strikes; j++) {
              const target = hits[j % max(1, hits.length)];
              if (target && target.hp > 0) {
                this.hit(target, dmg, id);
                count++;
              }
            }
          }
          break;
        }
        case "aura":
        case "thornRing":
        case "martyrHeart":
        case "unionCrown": {
          const range = min(
            id === "unionCrown" ? 9 : 7.8,
            (id === "aura" || id === "unionCrown"
              ? 3.05 + 0.39 * n
              : id === "martyrHeart"
                ? 2.88 + 0.26 * n
                : 2.38 + 0.16 * n) * wArea,
          );
          this.effect(
            this,
            id === "thornRing" || id === "unionCrown"
              ? "thorns"
              : id === "martyrHeart"
                ? "soulWave"
                : "holyWave",
            range,
            face,
            0,
            isMain,
          );
          const missingRatio = max(0, 1 - this.hp / max(1, this.max));
          const martyrBonus = id === "martyrHeart" ? 1 + missingRatio * 1.2 : 1;
          this.near(this, range, (e) => {
            if ((id === "aura" && u) || id === "unionCrown") e.mods = [];
            if (id === "thornRing" || id === "unionCrown") {
              e.slow =
                0.15 +
                0.015 * n +
                (u ? 0.15 : 0) +
                (this.hero.id === "druid" ? 0.2 : 0);
              e.slowEnd = 2 * this.durationMult;
              if (u) e.burn = 1.5;
            }
            this.hit(
              e,
              dmg *
                martyrBonus *
                ((id === "aura" && u) || id === "unionCrown" ? 1.5 : 1),
              id,
            );
            count++;
          });
          break;
        }
        case "bolt":
        case "curseBrand": {
          const range = min(15, (8.6 + 0.42 * n) * wArea);
          const targets: Mob[] = [];
          this.near(this, range, (e) => {
            if (e.tag !== "light" && e.tag !== "relic" && e.hidden <= 0)
              targets.push(e);
          });
          const maxTargets =
            n +
            1 +
            wExtra +
            (u ? 2 : 0) +
            (id === "bolt" && this.has(4) ? 1 : 0);
          const limit = min(targets.length, maxTargets);
          if (id === "bolt") {
            // Sample without replacement, leaving spawn and loot RNG untouched.
            for (let j = 0; j < limit; j++) {
              const k = j + floor(this.aimRoll() * (targets.length - j));
              [targets[j], targets[k]] = [targets[k], targets[j]];
            }
          } else targets.sort((p, q) => dist(p, this) - dist(q, this));
          for (const e of targets.slice(0, limit)) {
            this.effect(
              e,
              id === "bolt" ? "bolt" : "curseMark",
              id === "bolt" ? 0.6 : 1.4,
            );
            if (id === "bolt" && u) this.freezeMob(e, 0.5);
            if (id === "curseBrand") {
              e.vuln = max(e.vuln, u ? 0.4 : 0.25);
              e.vulnEnd = 4.5 * this.durationMult;
            }
            this.hit(e, dmg * (id === "bolt" && this.has(4) ? 1.3 : 1), id);
            count++;
          }
          break;
        }
        case "scythe":
        case "goldTome":
        case "unionSamsara": {
          for (const v of this.orbs) {
            if (v.kind !== id) continue;
            const radius = 1.12 * wArea;
            if (isMain)
              this.effect(
                v,
                "orbitPulse",
                radius,
                atan2(v.z - this.z, v.x - this.x),
                0,
                true,
              );
            this.near(v, radius, (e) => {
              this.hit(e, dmg, id);
              count++;
              if (id === "goldTome" && e.kind !== 3 && e.speed) {
                const ang = atan2(e.z - this.z, e.x - this.x);
                e.x += cos(ang) * 0.45;
                e.z += sin(ang) * 0.45;
                this.bound(e);
              }
            });
          }
          break;
        }
        default: {
          // Horizontal volleys use parallel lanes. Prisms spread around a random axis.
          const mainExtra = this.hasArc(10) && isMain ? 2 : 0;
          const num =
            (id === "bow" || id === "unionEquinox"
              ? 1 +
                Number(n >= 3) +
                Number(n >= 5) +
                (id === "unionEquinox" ? 2 : 0)
              : id === "fireball" || id === "frostStaff"
                ? 1 + Number(n >= 5) + Number(n >= 8)
                : id === "axe"
                  ? 1 +
                    Number(n >= 4) +
                    Number(this.hero.id === "smith") +
                    (u ? 2 : 0)
                  : 1) +
            wExtra +
            (id === "spear" ? 2 : 0) +
            mainExtra;
          for (const dir of dirs) {
            this.fire(
              this,
              id,
              dir,
              num,
              dmg +
                (id === "bow" || id === "unionEquinox"
                  ? 4 * this.n("edge")
                  : 0),
            );
          }
        }
      }
      this.peak = max(this.peak, count);
    }

    // Arcana XXI Blood Astronomia: special damage zone scaling with Amount + Magnet
    if (this.hasArc(21) && this.tick % 24 === 0) {
      const r = min(8.5, this.magnetRange * 0.85);
      this.effect(this, "ring", r);
      this.near(this, r, (e) =>
        this.hit(
          e,
          14 + this.amountBonus * 6 + this.n("magnet") * 4,
          "curseBrand",
        ),
      );
    }
  }

  private bullets(dt: number) {
    const pSpd = this.projSpeedMult;
    for (const b of this.ammo) {
      const id = b.id,
        u = this.evo.has(id) || this.unions.has(id);
      if (id === "axe" && b.life < b.total / 2) {
        if (!b.back) {
          b.back = true;
          if (u) {
            b.hit.clear();
            b.left = 4;
          }
        }
        b.a = atan2(this.z - b.z, this.x - b.x);
        if (dist(this, b) < 0.65) b.life = 0;
      }
      if (b.life <= 0) continue;
      if (b.delay && b.delay > 0) {
        b.delay -= dt;
        continue;
      }
      const arm = armIndex.get(id);
      if (arm?.spec) this.arsenalCombat.move(b, arm.spec, dt);
      const baseSpeed = b.bad ? 5.2 : id === "axe" ? (b.back ? 24 : 14) : 22;
      const step =
        dt *
        (b.velocity ?? 1) *
        baseSpeed *
        (b.bad ? (this.cfg.siege ? 0.8 : 1) : arm?.spec?.noSpeed ? 1 : pSpd);
      b.x += step * cos(b.a);
      b.z += step * sin(b.a);
      b.life -= dt;

      if (b.bad) {
        let hitPillar = false;
        for (const [px, pz] of this.pillars) {
          if ((b.x - px) ** 2 + (b.z - pz) ** 2 < 1.35) {
            b.life = 0;
            hitPillar = true;
            break;
          }
        }
        if (hitPillar) continue;
        if (dist(b, this) < 0.62) {
          this.hurt(b.damage);
          b.life = 0;
          if (id === "ice") this.chill = 2;
          if (id === "poison") this.poison = 3;
        }
        continue;
      }

      this.near(b, 2.5, (e) => {
        if (
          b.life <= 0 ||
          b.left <= 0 ||
          dist(e, b) >
            e.r + (b.size ?? 1) * 0.28 * (1 + (this.lbBonus[id]?.area ?? 0))
        )
          return;
        const last = b.hit.get(e);
        if (
          last !== undefined &&
          (!u ||
            !["bow", "spear", "unionEquinox"].includes(id) ||
            this.time - last < 0.045)
        )
          return;
        if (b.hit.size) this.pierce++;
        b.hit.set(e, this.time);

        if (arm?.spec && this.arsenalCombat.impact(b, arm.spec, e)) {
          b.life = 0;
          return;
        }
        if (!arm?.spec && arm?.mode === "blast") {
          this.effect(b, "fireWave", 2.1);
          this.near(b, 2.1, (q) => this.hit(q, b.damage, id));
        } else if (id === "fireball") {
          const n = this.n(id),
            r =
              (1.1 + 0.12 * n) *
              (n >= 4 ? 1.45 : 1) *
              (u ? 1.75 : 1) *
              min(1.65, this.areaMult * (1 + (this.lbBonus[id]?.area ?? 0)));
          this.effect(b, "fireWave", r);
          let hits = 0;
          this.near(b, r, (q) => {
            this.hit(q, b.damage, id);
            hits++;
          });
          this.peak = max(this.peak, hits);
          if (u) this.zone(b, r, "fire", 3 * this.durationMult);
        } else {
          const bossBow =
            e.kind === 3 && (id === "bow" || id === "unionEquinox");
          this.hit(
            e,
            b.damage * (bossBow ? (b.volley.has(e) ? 0.34 : 0.66) : 1),
            id,
          );
          b.volley.add(e);
          if (!arm?.spec && arm?.mode === "frost") this.freezeMob(e, 0.75);

          if (id === "frostStaff" || id === "unionEquinox") {
            e.slow = max(e.slow, 0.35);
            e.slowEnd = max(e.slowEnd, 2.2 * this.durationMult);
            if ((u || id === "unionEquinox") && this.rng() < 0.35)
              this.freezeMob(e, 1.4);
            if (id === "unionEquinox") {
              e.burn = 3;
              this.effect(b, "frost", 1.8);
            }
          }
          if (this.hasArc(14) && this.rng() < 0.22) this.freezeMob(e, 1.2);
          if (this.hero.id === "crossbow" && e.kind !== 3 && e.speed) {
            e.x += cos(b.a) * 0.45;
            e.z += sin(b.a) * 0.45;
            this.bound(e);
          }
        }

        if (b.bounces > 0) {
          b.bounces--;
          b.a += PI * (0.45 + this.aimRoll() * 0.5);
        } else if (--b.left <= 0 && !(id === "axe" && u && !b.back)) {
          b.life = 0;
        }
      });

      // Arcana II Twilight Requiem: expired projectiles explode!
      if (!b.bad && b.life <= 0 && this.hasArc(2)) {
        this.effect(b, "ring", 2.1);
        this.near(b, 2.1, (q) => this.hit(q, b.damage * 0.65, b.id));
      }
    }
    this.ammo = this.ammo.filter((b) => b.life > 0);
  }

  get stage() {
    return stages[this.cfg.map];
  }
  get enemyPace() {
    return this.stage.foe * (this.cfg.siege ? 0.8 : 1);
  }
  getWaveSpec(t = this.time) {
    const base = this.getSpawnSpec(t);
    const end = db.combat.finale;
    if (t >= end.start) {
      const p = this.finaleProgress(t);
      const minute = floor(t / 60);
      const surge = minute % 3 === 2 || t >= end.peak;
      const factor = surge ? 1 : 0.86;
      return {
        cap: this.map.entityCap - 26,
        interval: base.interval + (end.interval - base.interval) * p,
        batch: Math.round(
          (base.batch + (end.batch - base.batch) * p) *
            factor *
            Math.sqrt(this.stage.density),
        ),
        mobs: this.stage.mobs[12 + (minute % 5)],
      };
    }
    const minute = Math.min(17, floor(max(t, 0) / 60));
    const pressure = this.stage.pressure[minute] / 100;
    const scale =
      this.stage.density * pressure * (this.cfg.siege && t < 120 ? 2 : 1);
    const cap = min(this.map.entityCap - 26, Math.ceil(base.cap * scale));
    return {
      cap,
      interval: max(0.16, base.interval / sqrt(pressure)),
      batch: max(1, Math.round((base.batch * scale) / sqrt(pressure))),
      mobs: this.stage.mobs[minute],
    };
  }

  // Distribute strikes around the player, one living target per angular sector.
  private cascade() {
    if (this.time < this.nextCascade) return;
    const p = this.finaleProgress(this.time);
    if (!this.cascadeStep) this.msg("星陨齐射觉醒 · 持续轰击周围敌群");
    this.nextCascade = this.time + 0.66 - 0.52 * p;
    const count = 3 + floor(p * 6),
      phase = this.cascadeStep++ * 2.4;
    const targets: Mob[] = [];
    const radius = 5 + ((this.cascadeStep * 7) % 10);
    for (const e of this.en) {
      if (e.hp <= 0 || e.hidden > 0 || e.tag === "light" || e.tag === "relic")
        continue;
      const d = dist(this, e);
      if (d > 23) continue;
      const index = floor(
        (((((atan2(e.z - this.z, e.x - this.x) - phase) % TAU) + TAU) % TAU) *
          count) /
          TAU,
      );
      const last = targets[index];
      if (!last || abs(d - radius) < abs(dist(this, last) - radius))
        targets[index] = e;
    }
    targets.forEach((e, i) => {
      const kind = (i + this.cascadeStep) % 4;
      const r = kind === 0 ? 2.4 : 3.1;
      this.effect(e, ["bolt", "fireWave", "iceFall", "holyWave"][kind], r);
      this.effect(e, "starfall", r, kind);
      this.near(e, r, (q) => {
        this.hit(
          q,
          [12, 30, 22, 46][kind] + min(80, this.lv) * 0.15,
          "cascade",
        );
      });
    });
  }
  private assault(idx: number) {
    const map = this.cfg.map,
      alt = idx % 2,
      n = min(20, 10 + this.T * 2);
    const id =
      this.map.enemies[
        [
          [0, 3],
          [1, 0],
          [0, 4],
          [4, 0],
          [0, 4],
        ][map][alt]
      ];
    this.msg(
      this.stage.attacks[alt] +
        " · " +
        [
          ["侧移避开", "突破缺口"],
          ["贴轨变线", "沿缺口穿行"],
          ["寻找生路", "避开交点"],
          ["横移躲闪", "穿过裂隙"],
          ["切出夹角", "冲出包围"],
        ][map][alt],
    );
    const axis = map === 1 ? 0 : map === 3 ? PI / 2 : this.rng() * TAU;
    for (let j = 0; j < n && this.en.length < this.map.entityCap - 4; j++) {
      const ring = map === 2 ? !alt : alt && map !== 1 && map !== 3;
      if (ring) {
        // Leave a navigable sector.
        const a = axis + ((j + 1) * TAU) / (n + 2);
        this.spawn(id, a, map === 2 ? 11 : 13.5, "ring");
        continue;
      }
      const split = map === 1 || map === 2 || map === 4;
      const row = split ? floor(j / 2) : j;
      const a =
        axis +
        (split
          ? (j % 2) * (map === 2 ? PI / 2 : map === 4 ? PI * 0.65 : PI)
          : 0);
      const front = this.point(17, a);
      const dir = atan2(this.z - front.z, this.x - front.x);
      const wall = alt && (map === 1 || map === 3);
      const off = wall
        ? (row - (split ? n / 2 : n) / 2) * (split ? 2.6 : 1.45)
        : (row - (split ? n / 2 : n) / 2) * 0.86;
      if (wall && abs(off) < 1.6) continue;
      const depth = wall ? 0 : (row % 3) * 1.25;
      const pos = {
        x: front.x - sin(dir) * off - cos(dir) * depth,
        z: front.z + cos(dir) * off - sin(dir) * depth,
      };
      this.bound(pos);
      if (dist(pos, this) < 7) continue;
      const e = this.spawn(id, dir, 0, wall ? "ring" : "swarm", -1, pos);
      const speed = wall ? 2.35 : 6.4;
      e.dash = (wall ? 20 : 34) / speed / this.enemyPace;
      e.dx = cos(dir) * speed;
      e.dz = sin(dir) * speed;
    }
  }

  // Snapshot the path once. Moving sideways after the warning always works.
  private bombard() {
    const boss = this.boss && this.boss.hp > 0;
    const phase = boss ? 3 : this.time >= 600 ? 2 : this.time >= 300 ? 1 : 0;
    this.nextStrike = this.time + db.combat.strikeIntervals[phase];
    const a = this.facingAngle;
    const lead = this.moving ? min(8, this.moveSpeedStat * 0.9) : 0;
    const mark = (d: number, side: number) => {
      this.marks.push({
        x: this.x + cos(a) * d - sin(a) * side,
        z: this.z + sin(a) * d + cos(a) * side,
        life: 1,
        r: 2.25,
        ice: this.cfg.map === 4,
      });
    };
    mark(0, 0);
    if (phase && lead > 2.25) mark(lead, 0);
    if (phase >= 2) mark(lead, this.eventIdx % 2 ? 3.8 : -3.8);
    if (boss) mark(lead, this.eventIdx % 2 ? -3.8 : 3.8);
  }

  timeline() {
    const t = this.time,
      T = this.T;
    if (t >= this.nextStrike) {
      if (this.nextStrike === db.combat.firstStrike)
        this.msg("陨火将至 · 侧移躲开预警圈");
      this.bombard();
    }
    if (t >= this.nextSpawn) {
      const spec = this.getWaveSpec(t);
      this.nextSpawn = t + spec.interval;
      this.refresh();
      const local = this.pool.filter((f) =>
        spec.mobs.includes(String(this.map.enemies.indexOf(f.id))),
      );
      const finale = this.finaleProgress(t);
      const lane = this.cfg.map === 1 || this.cfg.map === 3;
      for (let j = 0; j < spec.batch && this.en.length < spec.cap; j++) {
        const mob = this.pick(
          local.length && this.rng() < 0.78 ? local : this.pool,
        );
        const a = lane
          ? (this.cfg.map === 3 ? PI / 2 : 0) +
            (this.rng() < 0.5 ? PI : 0) +
            (this.rng() - 0.5) * 1.15
          : this.rng() * TAU;
        const mass =
          finale > 0 && j < Math.round(spec.batch * sqrt(finale) * 0.94);
        const e = this.spawn(
          mob.id,
          a,
          mass ? 15 + this.rng() * 8 : 19 + this.rng() * 7,
          !mass && t >= 45 && this.rng() < min(0.08, 0.015 + 0.005 * T)
            ? "elite"
            : "",
        );
        // Slow front ranks stay visible while faster flankers break through.
        if (mass) {
          e.ai = "追踪";
          e.speed = db.combat.finale.driftSpeed + this.rng() * 1.6;
          e.xp = 1;
          e.rank = true;
          e.hp = e.maxHp = max(350, e.maxHp) * (1 + finale * 1.6);
        }
      }
    }
    if (t >= this.nextEvent - 4 && t < this.nextEvent && !this.eventWarn) {
      this.eventWarn = true;
      this.msg(this.stage.attacks[this.eventIdx % 2] + " · 4 秒后突袭");
    }
    if (t >= this.nextEvent) {
      this.assault(this.eventIdx++);
      this.eventWarn = false;
      this.nextEvent = this.stage.events[this.eventIdx] ?? this.nextEvent + 125;
    }

    // Arcana VIII Mad Groove: periodically pull all gems & coins on map
    if (this.hasArc(8) && t >= this.nextGroove) {
      this.nextGroove += 60;
      for (const p of this.drops)
        if (p.n > 0 || p.n === -2 || p.n === -3) p.pull = true;
      this.msg("狂乱律动 · 牵引全场秘宝");
    }

    // 5:00 & 10:00 Arcana Chest Bosses (Inverse mode adds a 12:00 bonus Arcana Boss!)
    const arcTimes = this.cfg.inverse
      ? [...(this.map.arcanaTimes || [300, 600]), 720]
      : this.map.arcanaTimes || [300, 600];
    const maxArcanas = this.cfg.inverse ? 4 : 3;
    if (
      this.arcanaBossIdx < arcTimes.length &&
      t >= arcTimes[this.arcanaBossIdx] &&
      this.arcanas.length < maxArcanas
    ) {
      this.arcanaBossIdx++;
      this.spawn(
        "armor",
        this.rng() * TAU,
        15,
        "arcanaBoss",
        this.arcanaBossIdx,
      );
      this.msg("奥术守卫降临 · 击败获取奥术宝箱");
    }

    if (t >= this.nextLight) {
      this.nextLight = t + max(7, 14 / (1 + this.luck * 0.35));
      if (this.en.filter((e) => e.tag === "light").length < 4) {
        const l = this.spawn(
          "servant",
          this.rng() * TAU,
          11 + this.rng() * 8,
          "light",
        );
        l.speed = 0;
        l.r = 0.55;
      }
    }

    if (t >= this.nextRelic) {
      this.nextRelic = t + 30 + this.rng() * 30;
      if (this.en.filter((e) => e.tag === "relic").length < 3)
        this.spawn(
          "servant",
          this.rng() * TAU,
          (0.18 + this.rng() * 0.32) * this.radius,
          "relic",
        );
    }

    if (t >= this.nextGob) {
      this.nextGob = t + 65 + this.rng() * 85;
      this.spawn("servant", this.rng() * TAU, 8, "goblin");
    }

    if (t >= this.nextNamed) {
      this.nextNamed =
        this.stage.elites[++this.namedIdx] ?? this.nextNamed + 150;
      for (let j = 0; j < (this.rng() < min(0.45, T * 0.025) ? 2 : 1); j++) {
        const k = this.cfg.map * 4 + floor(this.rng() * 4);
        this.spawn(names[k].base, this.rng() * TAU, 16, "named", k);
        this.msg(names[k].name + " 出没");
      }
    }

    if (t >= this.nextWave - 3 && !this.warn) {
      this.warn = true;
      this.msg("首领波来袭 · 3 秒");
    }

    if (t >= this.nextWave) {
      this.warn = false;
      const wave = this.nextWave / 90;
      this.nextWave += 90;
      for (let j = 0; j < min(3, 1 + floor(T / 2)); j++) {
        const k = (wave - 1 + j) % min(4, max(1, T));
        this.spawn("armor", this.rng() * TAU, 16, "mini", k);
      }
      this.spawn("armor", this.rng() * TAU, 12, "gold");
      if (wave % 2 === 0) {
        const c = {
          ...this.point(15),
          id: wave,
          tier: this.chestTierAt(this.time),
        };
        this.chests.push(c);
        for (let j = 0; j < 3; j++)
          this.spawn(
            "armor",
            0,
            0,
            "guard",
            -1,
            this.point(2, (j * TAU) / 3, c),
          ).guard = wave;
        this.msg("秘宝降临 · 击杀三名守卫");
      }
    }

    if (!this.bossWarn && t >= 890) {
      this.bossWarn = true;
      this.msg("十秒后降临 · " + this.map.boss);
      this.notice = 10;
    }

    if (!this.boss && t >= 900) {
      this.boss = this.spawn(
        "armor",
        this.rng() * TAU,
        15,
        "boss",
        this.cfg.map,
      );
      this.msg(this.map.boss + " · 中场挑战");
    }

    // 33:00+ Endless Endgame Reaper Challenge (VS Red Death counterpart!)
    if (!this.reaperWarn && t >= this.nextReaper - 10) {
      this.reaperWarn = true;
      this.msg("☠ 终焉钟声 · 十秒后【烬夜死神】降临！");
    }
    if (t >= this.nextReaper) {
      this.reaperWarn = false;
      this.nextReaper += 180;
      this.spawn("wraith", this.rng() * TAU, 14, "reaper", 0);
      this.msg("☠ 烬夜死神降临 · 双环与双圣徽共鸣可破不灭神躯！");
    }
  }

  private special(e: Mob, a: number, d: number, x: number, z: number) {
    const k = e.skill,
      b = e.tag === "boss";
    const summon = (id: string, n = 5, tag = "") => {
      for (let i = 0; i < n; i++)
        this.spawn(id, 0, 0, tag, -1, this.point(2, (TAU * i) / n, e));
    };
    const ring = (id = "shot", n = 14) =>
      this.fire(e, id, this.time, n, 10, true);
    const strike = (ice = false, num = 3) => {
      for (let i = 0; i < num; i++)
        this.marks.push({
          x: this.x + 1.8 * x + (i ? cos(i * 2.8) * 3 : 0),
          z: this.z + 1.8 * z + (i ? sin(i * 2.8) * 3 : 0),
          life: 1,
          r: 2.35,
          ice,
        });
    };
    const rush = (speed = 13) => {
      e.dash = 0.65;
      e.dx = cos(a) * speed;
      e.dz = sin(a) * speed;
    };
    const boost = () => {
      for (const q of this.en) if (dist(q, e) < 8) q.boost = 4;
    };

    e.cast = 4;
    if (e.tag === "reaper") {
      this.effect(e, "evoSlash", 7.5, a, PI);
      if (d < 7.5) this.hurt(36, e);
      ring("shot", 16);
      rush(16);
      e.cast = 2.8;
      return;
    }
    if (e.tag === "arcanaBoss") {
      ring("shot", 12);
      strike(false, 2);
      return;
    }
    if (e.tag === "mini") {
      if (!k) summon("bloodwing");
      if (k === 1) rush();
      if (k === 2) {
        ring();
        strike();
        e.cast = e.hp < 1425 ? 1.65 : 2.8;
      }
      if (k === 3) ring("shot", 20);
    } else if (b) {
      if (e.hp <= e.maxHp / 2) e.cast = 2.6;
      if (k === 0) {
        summon("wastelandbat", 8);
        rush();
      }
      if (k === 1) {
        this.x += cos(a + PI) * min(d, 3);
        this.z += sin(a + PI) * min(d, 3);
        ring();
      }
      if (k === 2) {
        summon("ghost");
        e.heal = 1.3;
        this.msg("亡者祭司引导治疗 · 命中打断");
      }
      if (k === 3) {
        strike(false, 6);
        ring("fire");
        if (e.hp < e.maxHp * 0.67) rush(26);
        if (e.hp < e.maxHp * 0.34) summon("flameimp", 3, "elite");
      }
      if (k === 4) {
        this.chill = 2;
        strike(true, 7);
        summon("frostsprite");
        ring("ice");
      }
    } else
      switch (k) {
        case 0:
          summon("wastelandwolf");
          break;
        case 1:
          this.zone(this, 3, "poison");
          break;
        case 2:
          boost();
          break;
        case 3:
          Object.assign(e, this.point(4));
          ring();
          break;
        case 4:
          this.effect(e, "slash", 6, a, 1);
          if (d < 6) {
            this.hurt(15);
            this.x += cos(a) * 2;
            this.z += sin(a) * 2;
          }
          break;
        case 5:
          ring("shot", 22);
          break;
        case 6:
          summon("shadowbat");
          e.hidden = 0.55;
          rush();
          break;
        case 7:
          rush();
          ring();
          break;
        case 8:
          this.zone(this, 5, "ice");
          break;
        case 9:
          this.effect(e, "ring", 7);
          if (d < 7) this.hurt(18);
          break;
        case 10:
          this.chill = 2;
          this.x -= cos(a) * 2;
          this.z -= sin(a) * 2;
          break;
        case 11:
          summon("ghost");
          boost();
          break;
        case 12:
          this.zone(this, 4, "lava");
          break;
        case 13:
          strike(false, 5);
          ring("fire");
          break;
        case 14:
          summon("embermoth");
          this.zone(e, 4, "lava");
          break;
        case 15:
          rush();
          break;
        case 16:
          strike(true);
          break;
        case 17:
          ring("ice");
          break;
        case 18:
          rush();
          ring("ice", 18);
          break;
        case 19:
          summon("icewolf");
          this.chill = 2;
      }
  }

  private advance(e: Mob, dt: number, x: number, z: number) {
    e.hit -= dt;
    e.age += dt;
    e.shield -= dt;
    e.hidden -= dt;
    e.boost -= dt;
    e.slowEnd -= dt;
    e.frozen -= dt;
    e.vulnEnd -= dt;
    if (e.vulnEnd <= 0) e.vuln = 0;

    if (e.burn > 0) {
      e.burn -= dt;
      if (this.tick % 15 === 0) this.hit(e, 2.5, "burn");
      if (this.hero.id === "mage") {
        e.slow = max(e.slow, 0.12);
        e.slowEnd = max(e.slowEnd, 1.5);
      }
    }
    if (e.hp <= 0 || e.tag === "relic" || e.tag === "light" || e.frozen > 0)
      return;
    if (e.tag === "goblin" && e.age > 20) {
      e.hp = 0;
      return;
    }
    if (e.heal > 0 && (e.heal -= dt) <= 0)
      e.hp = min(e.maxHp, e.hp + e.maxHp * 0.1);

    const d = dist(this, e) || 0.01;
    let a = atan2(this.z - e.z, this.x - e.x);
    const q = e.ai;

    e.recovery = max(0, e.recovery - dt);
    if (e.skill >= 0 && (e.cast -= dt) <= 0) {
      e.releaseAngle = a;
      this.special(e, a, d, x, z);
      e.recovery = 0.36;
    }
    if (e.hidden > 0) return;

    let speed =
      e.kind === 3
        ? d > 6
          ? 7.8
          : 3.6
        : e.speed + (e.speed && !e.rank ? min(1080, this.time) * 0.007 : 0);
    if (e.rank && d > 17) speed += min(10, (d - 17) * 1.5);
    speed *= this.enemyPace;
    if (this.cfg.inverse) speed *= 1 + 0.005 * this.T;
    if (e.mods.includes("迅捷")) speed *= 1.35;
    if (e.boost > 0) speed *= 1.2;
    if (e.slowEnd > 0) speed *= 1 - e.slow;
    if (e.tag === "goblin") speed *= -1;
    if (e.guard && d > 6) {
      const c = this.chests.find((c) => c.id === e.guard);
      if (c && dist(c, e) > 2) a = atan2(c.z - e.z, c.x - e.x);
      else speed = 0;
    }
    if (q.includes("波动")) a += 0.34 * sin(this.time * 5 + e.phase);
    if (q.includes("远程") && d < 9) speed *= d < 5 ? -0.4 : 0;

    if ((e.cd -= dt) <= 0) {
      e.cd = 5;
      if (q.includes("远程")) {
        e.cd = 2.4;
        this.fire(
          e,
          e.id === "abysslizard"
            ? "poison"
            : e.id === "salamander"
              ? "fire"
              : e.id === "archer"
                ? "shot"
                : "ice",
          a,
          1,
          8,
          true,
        );
      }
      if (q.includes("冲刺") || q.includes("俯冲")) {
        e.dash = 0.42;
        e.dx = cos(a) * 10;
        e.dz = sin(a) * 10;
        if (q.includes("俯冲")) e.hidden = 0.2;
      }
      if (/潜|相位/.test(q)) {
        Object.assign(e, this.point(3.4));
        e.hidden = 0.65;
        this.effect(e, "ring", 1.3);
      }
      if (e.id === "blizzardwraith") this.zone(e, 3, "ice");
    }

    if (e.dash > 0) {
      e.dash -= dt;
      e.x += e.dx * dt * this.enemyPace;
      e.z += e.dz * dt * this.enemyPace;
      if (e.tag === "swarm") e.heading = atan2(e.dz, e.dx);
      if (this.tick % 7 === 0 && (e.skill === 15 || e.tag === "boss"))
        this.zone(e, 1.8, "lava");
    } else if (d > e.r + 0.22) {
      e.heading = speed < 0 ? a + PI : a;
      e.x += speed * cos(a) * dt;
      e.z += speed * sin(a) * dt;
    }
    if (e.kind !== 1 && e.kind !== 5 && e.tag !== "swarm") {
      this.pushFromPillars(e, min(0.55, e.r * 0.65));
    }
    this.bound(e);

    if ((e.disarmed || 0) > this.time) return;
    if (e.mods.includes("灼烧光环") && d < 2.5 && this.tick % 60 === 0)
      this.hurt(6);
    if (e.id === "embermoth" && d < 1.6) this.poison = 1;
    if (q.includes("自爆") && d < (e.id === "rat" ? 1.2 : 1.5)) {
      this.hurt(e.id === "rat" ? 10 : 14);
      this.effect(e, "ring", 1.5);
      e.hp = 0;
    } else if (d < e.r + 0.42) {
      if (e.id === "frostsprite") this.chill = 2;
      this.hurt(
        (e.kind === 3
          ? 24
          : 8 +
            min(15, this.time / 60) * db.combat.contactPerMinute +
            (e.mods.length ? 2 : 0)) *
          (this.diff & 1 ? 1.1 : 1) *
          (e.mods.includes("巨型") ? 1.45 : 1),
        e,
      );
    }
  }

  pickups(dt: number) {
    const range = this.magnetRange;
    for (const f of this.drops) {
      if (this.tuna.vortex > 0) continue;
      const d = dist(this, f);
      const isChestDrop = f.n === -11 || f.n === -12 || f.n === -16;
      if (!isChestDrop && d < range) f.pull = true;
      if (d < (isChestDrop ? 1.15 : 0.78)) {
        const n = f.n;
        f.n = 0;
        this.events.pickup++;
        if (n > 0) {
          this.stats.gems++;
          if (this.hasArc(0)) {
            // Arcana 0 Game Killer: XP gems explode instead of granting XP!
            this.effect(f, "ring", 3.5);
            this.near(f, 3.5, (e) => this.hit(e, 30 + n * 10, "fireball"));
          } else {
            this.xp += n * this.growthMult;
          }
        }
        if (n === -1) {
          this.stats.blood++;
          this.heal(25);
        }
        if (n === -2) {
          this.gold(1);
          this.stats.picked++;
        }
        if (n === -3) {
          this.gold(25);
          this.stats.picked += 25;
          this.msg("金币袋 +25 金");
        }
        if (n === -4 && this.tuna.completed.length) {
          this.tuna.vortex = 10;
          this.msg("增殖漩涡 · 10 秒后收集掉落物");
        } else if (n === -4) {
          for (const p of this.drops)
            if (p.n > 0 || p.n === -2 || p.n === -3) p.pull = true;
          this.msg("聚魂磁铁 · 吸附全图晶石与金币");
        }
        if (n === -5) {
          this.stats.clock++;
          this.arsenalCombat.clockPickup();
          for (const e of this.en) this.freezeMob(e, 3.5);
          this.msg("时滞之钟 · 冻结全场 3.5 秒");
        }
        if (n === -6) {
          this.heal(this.max);
          this.inv = 3;
          this.msg("圣水庇护 · 生命回满且无敌 3 秒");
        }
        if (n === -7) {
          this.revive++;
          this.msg("复活十字 · 复活次数 +1");
        }
        if (n === -8 && !this.has(f.item)) {
          if (this.items.length < 4) {
            this.items.push(f.item);
            this.msg("装备 · " + gear[f.item][0]);
          } else {
            this.state = "gear";
            this.pending = f.item;
            break;
          }
        }
        if (n === -9) {
          this.stats.chicken++;
          this.heal(40);
          this.inv = max(this.inv, 1);
          this.msg("灰烬鸡腿 · 恢复 40 生命");
        }
        if (n === -10) {
          this.stats.rosary++;
          this.effect(this, "ring", 22);
          for (const e of this.en) {
            if (e.tag === "relic") continue;
            if (e.kind === 3 || e.tag === "named") this.hit(e, 380, "aura");
            else this.hit(e, e.maxHp + 999, "aura");
          }
          this.msg("净化圣物 · 圣光清屏！");
        }
        if (n === -16 && f.gift) {
          if (!this.n(f.gift)) {
            this.raise(f.gift, true);
            this.extraGifts.add(f.gift);
          } else this.gold(25);
        }
        if (n === -11) {
          this.openChest(f.tier);
          break;
        }
        if (n === -12) {
          if (this.arcanas.length >= (this.cfg.inverse ? 4 : 3))
            this.openChest("bronze");
          else {
            this.openArcanaSelection();
            if (this.state === "play") this.openChest("silver");
          }
          break;
        }
        if (n === -13) {
          this.cloverBonus += 0.1;
          this.msg("幸运四叶草 · 本局幸运 +10%");
        }
        if (n === -14) {
          this.chiliTimer = 4.2;
          this.msg("烈焰魔椒 · 4 秒面朝喷火狂潮！");
        }
        if (n === -15) {
          this.goldFinger = 8;
          this.msg("黄金魔指 · 8 秒无敌狂金加速！");
        }
      } else if (f.pull) {
        f.x += ((this.x - f.x) * 18 * dt) / d;
        f.z += ((this.z - f.z) * 18 * dt) / d;
      }
    }

    if (this.state !== "play") {
      this.drops = this.drops.filter((f) => f.n !== 0);
      return;
    }
    // Guarded Character Coffin interaction (ENRICHMENT.md §4.1)
    if (this.coffin && !this.coffin.opened) {
      const dc = dist(this, this.coffin);
      if (!this.coffin.awakened && dc < 11) {
        this.coffin.awakened = true;
        for (let j = 0; j < 4; j++) {
          this.spawn(
            "armor",
            0,
            0,
            "coffinGuard",
            -1,
            this.point(2.4, (j * TAU) / 4, this.coffin),
          );
        }
        this.msg("古棺守卫苏醒 · 击败 4 名守卫开启棺材");
      } else if (
        this.coffin.awakened &&
        dc < 1.65 &&
        !this.en.some((e) => e.tag === "coffinGuard" && e.hp > 0)
      ) {
        this.coffin.opened = true;
        const unlockedRole = roles[this.coffin.roleIdx];
        if (unlockedRole && !this.save.done.includes(unlockedRole.unlock)) {
          this.save.done.push(unlockedRole.unlock);
          this.rewards.push(`棺材解锁 · ${unlockedRole.name}`);
          this.msg(`开启古棺 · 解锁隐藏职业【${unlockedRole.name}】！`);
        } else {
          this.msg("开启古棺 · 获得秘宝金币 +120 与宝箱");
        }
        this.gold(120);
        this.openChest();
        return;
      }
    }

    // Fixed stage ground passives (VS rule: can exceed 6-passive limit!)
    for (const si of this.stageItems) {
      if (si.taken) continue;
      const distance = dist(this, si);
      if (si.sentinel === "sleeping" && distance < 6) {
        si.sentinel = "awake";
        this.spawn(
          "armor",
          0,
          0,
          "sentinel",
          -1,
          this.point(2.8, Math.atan2(si.z - this.z, si.x - this.x), si),
        );
        this.msg("黄印守望者苏醒 · 拾取后仍会追击");
      }
      if (distance < 1.25) {
        if (this.n(si.id) >= P[si.id].maxLevel) {
          si.taken = true;
          this.gold(25);
          this.msg("秘宝已满级 · 转化为金币");
          continue;
        }
        si.taken = true;
        this.raise(si.id);
        this.events.pickup++;
        this.msg(`关卡秘宝 · 获得 ${skillName(si.id)} 等级 ${this.n(si.id)}`);
      }
    }

    this.drops = this.drops.filter(
      (f) =>
        f.n !== 0 &&
        (f.n > 0 ||
          f.n === -8 ||
          f.n === -11 ||
          f.n === -12 ||
          f.red ||
          f.pull ||
          dist(this, f) < 65),
    );

    // Vampire Survivors Red Experience Gem Consolidation (>400 XP gems -> 1 Red Mega Gem, zero XP lost!)
    let xpCount = 0;
    for (const f of this.drops) if (f.n > 0 && !f.red) xpCount++;
    if (xpCount > 400) {
      let existingRed = this.drops.find((f) => f.red && f.n > 0);
      let excess = xpCount - 360;
      let mergedXp = 0;
      let anchor: V | null = null;
      const kept: Drop[] = [];
      for (const f of this.drops) {
        if (excess > 0 && f.n > 0 && !f.red && !f.pull) {
          mergedXp += f.n;
          if (!anchor) anchor = { x: f.x, z: f.z };
          excess--;
        } else {
          kept.push(f);
        }
      }
      if (mergedXp > 0) {
        if (existingRed) {
          existingRed.n += mergedXp;
        } else if (anchor) {
          kept.push({
            x: anchor.x,
            z: anchor.z,
            n: mergedXp,
            pull: false,
            item: 0,
            red: true,
          });
        }
      }
      this.drops = kept;
    }

    if (this.drops.length > 900) {
      let remove = this.drops.length - 900;
      this.drops = this.drops.filter(
        (f) =>
          f.n > 0 ||
          f.n === -8 ||
          f.n === -11 ||
          f.n === -12 ||
          f.red ||
          remove-- <= 0,
      );
    }

    if (this.state !== "play") return;
    for (const c of this.chests) {
      if (
        dist(c, this) < 1.5 &&
        !this.en.some((e) => e.guard === c.id && e.hp > 0)
      ) {
        this.chests.splice(this.chests.indexOf(c), 1);
        this.openChest(c.tier);
        return;
      }
    }
  }

  step(dt: number, x: number, z: number) {
    if (this.state !== "play") return;
    if (this.pendingTools.length && this.openTool()) return;
    this.tick++;
    this.time += dt;
    this.events = {
      hit: false,
      fire: false,
      weapon: "",
      pickup: 0,
      chest: false,
      chestSlots: 0,
    };
    this.inv -= dt;
    this.dodge -= dt;
    this.chill -= dt;
    this.fever = max(0, this.fever - dt);
    this.chiliTimer = max(0, this.chiliTimer - dt);
    this.goldFinger = max(0, this.goldFinger - dt);
    this.morphActive = max(0, this.morphActive - dt);
    this.morphCd = max(0, this.morphCd - dt);
    this.corridorCd = max(0, this.corridorCd - dt);
    this.shroudCd = max(0, this.shroudCd - dt);
    this.notice -= dt;

    // Yellow Sign Endgame Resonances (Infinite Corridor & Crimson Shroud counterparts)
    if (this.hasCorridor && !this.corridorAwake) {
      this.corridorAwake = true;
      this.corridorCd = 0.5;
      this.msg("✦ 双环共鸣觉醒 · 【时空裂隙】周期冻结并斩削生命！");
    }
    if (this.hasShroud && !this.shroudAwake) {
      this.shroudAwake = true;
      this.msg("✦ 双圣徽共鸣觉醒 · 【猩红圣幕】承伤封顶并复仇爆裂！");
    }
    if (this.hasCorridor && this.corridorCd <= 0) {
      this.corridorCd = max(2.8, 8.5 * this.cooldownMult);
      const cr = 13.5 * this.areaMult;
      const fullCorridor = this.n("silverRing") >= 9 && this.n("goldRing") >= 9;
      this.effect(this, "corridor", cr);
      this.near(this, cr, (e) => {
        if (e.tag === "relic" || e.tag === "light") return;
        this.freezeMob(e, 1.8);
        const cut =
          e.tag === "reaper"
            ? e.hp * (fullCorridor ? 0.16 : 0.1)
            : e.kind === 3
              ? min(1400, e.hp * (fullCorridor ? 0.1 : 0.07))
              : e.hp * (fullCorridor ? 0.5 : 0.38);
        this.hit(e, max(12, cut), "corridor");
      });
    }

    // Nduja Chili directional flamethrower along manual facingAngle!
    if (this.chiliTimer > 0 && this.tick % 6 === 0) {
      this.fire(
        this,
        "fireball",
        this.facingAngle + (this.rng() - 0.5) * 0.25,
        1,
        24,
      );
    }

    // Ash Ascension Morph (Union + AshBox Lv.9 OR AllKing Lv.25)
    if (
      !this.morphed &&
      ((this.unions.size > 0 && this.n("ashBox") >= 9) ||
        (this.hero.id === "allKing" && this.lv >= 25))
    ) {
      this.morphed = true;
      this.morphActive = 4.5;
      this.morphCd = 14;
      this.msg("✦ 灰烬神化变身 · 周期星陨无敌形态觉醒！✦");
    }
    if (this.morphed && this.morphCd <= 0) {
      this.morphActive = 4;
      this.morphCd = 14;
    }
    if (this.morphActive > 0 && this.tick % 12 === 0) {
      this.effect(this, "ring", 9.5);
      this.near(this, 9.5, (e) => {
        if (e.tag !== "relic" && e.tag !== "light") this.hit(e, 48, "aura");
      });
    }

    if (this.poison > 0) {
      this.poison -= dt;
      if (this.tick % 60 === 0) this.hurt(5);
    }
    if ((this.comboTimer -= dt) <= 0) this.combo = 0;
    this.shake = max(0, this.shake - dt);
    this.hurtFlash = max(0, this.hurtFlash - dt);
    this.impact = max(0, this.impact - dt);
    if (this.fragments.length)
      this.fragments = this.fragments.filter((q) => this.time - q.at < 0.42);
    this.fx = this.fx.filter((f) => (f.life -= dt) > 0);
    this.numbers = this.numbers.filter((f) => (f.life -= dt) > 0);

    const moveLen = sqrt(x * x + z * z);
    this.moving = moveLen > 0.08;
    if (this.moving) {
      this.facingAngle = atan2(z, x);
      if (abs(x) > 0.05) this.facingLeft = x < 0;
    }

    const speed = this.moveSpeedStat;
    const delta = (dt * speed) / max(1, moveLen);
    const old = { x: this.x, z: this.z };
    this.x += x * delta;
    this.z += z * delta;
    this.pushFromPillars(this, 0.45);
    this.bound(this);
    const moved = dist(this, old);
    this.stats.move += moved;
    this.stride += moved;

    if (this.tick % 60 === 0 && this.hp > 0) {
      const rec =
        this.naturalRecovery +
        (this.hero.id === "monk" && this.tick % 300 === 0 ? 1.6 : 0);
      if (rec > 0) this.heal(rec);
    }

    if (this.hp <= 0) {
      this.state = "lost";
      return;
    }

    this.timeline();
    this.tuna.spin(dt);

    for (const e of this.en) {
      this.advance(e, dt, x, z);
    }
    this.index();

    if (this.tick % 5 === 0)
      for (const e of this.en)
        if (e.speed && e.tag !== "relic")
          this.near(e, 1.12, (q) => {
            const dx = e.x - q.x,
              dz = e.z - q.z,
              d = sqrt(dx * dx + dz * dz);
            if (d > 0) {
              const v = 0.23 * (1.12 / d - 1);
              e.x += dx * v;
              e.z += dz * v;
            }
          });

    if (this.hp <= 0) {
      this.state = "lost";
      return;
    }

    if (this.agony)
      this.hp = max(min(this.hp, 1), this.hp - dt * (1 + this.agony * 4));
    if (this.activeArms.length || this.arsenalCombat.pets.length)
      this.arsenalCombat.update(dt);
    this.cascade();
    this.weapons(dt);
    for (const w of this.activeArms) this.useArm(w);
    this.bullets(dt);

    this.marks = this.marks.filter((m) => {
      if ((m.life -= dt) > 0) return true;
      if (dist(m, this) < m.r) {
        this.hurt(24);
        if (m.ice) this.chill = 2;
      }
      this.effect(m, m.ice ? "iceFall" : "fireFall", m.r);
      return false;
    });

    this.zones = this.zones.filter((q) => {
      if (q.type === "fire") {
        if (this.tick % 15 === 0)
          this.near(q, q.r, (e) => this.hit(e, 5.5, "burn"));
      } else if (dist(this, q) < q.r) {
        if (q.type !== "lava") this.chill = 2;
        if (q.type !== "ice") this.hurt(7);
      }
      return (q.life -= dt) > 0;
    });

    this.bound(this);
    this.en = this.en.filter(
      (e) =>
        e.hp > 0 &&
        (this.mapShape !== "open" ||
          (e.tag &&
            !["swarm", "ring", "elite", "light", "relic"].includes(e.tag)) ||
          dist(this, e) < 54),
    );
    if (this.hp <= 0) {
      this.state = "lost";
      return;
    }

    if (this.time >= 600 && this.hits === 0) this.clean = true;
    if (!this.survived && this.time + 1e-7 >= db.combat.survivalSeconds) {
      this.time = db.combat.survivalSeconds;
      this.state = "conquered";
      this.survived = true;
      return;
    }

    this.pickups(dt);

    if (this.state === "play" && this.xp >= this.need) {
      this.xp -= this.need;
      this.lv++;
      // VS 3-tier escalating XP curve: snappy early game, solid midgame, prevents Lv.200 popup flood late!
      this.need +=
        db.combat.xpSteps[this.lv <= 20 ? 0 : this.lv <= 45 ? 1 : 2] +
        (this.lv === 21 ? 10 : this.lv === 46 ? 20 : 0);
      if (
        this.hero.id === "flameKnight" &&
        this.lv <= 61 &&
        (this.lv - 1) % 12 === 0
      ) {
        this.max += 12;
        this.heal(12);
      }
      this.choices = this.candidates();
      if (this.choices[0] === "heal") {
        if (this.hp < this.max * 0.65) this.heal(60);
        else this.gold(20);
        this.choices = [];
      } else {
        this.state = "upgrade";
        if (this.autoBreak) this.randomBreak(true);
      }
    }
  }

  get conquered() {
    return this.survived;
  }

  evacuate() {
    if (this.state !== "lost") this.state = "evacuated";
    this.settle();
  }

  settle() {
    if (this.settled) return;
    this.settled = true;
    this.save.tunaUnlocked = max(this.save.tunaUnlocked, this.tuna.unlocked);
    const locked = arsenal.filter((w) => !progress(this.save, w).open);
    const s = this.save,
      i = this.cfg.map,
      t = this.time,
      m = s.stats;
    if (this.state === "lost") {
      this.stats.deaths = 1;
      this.expeditionGold = db.combat.defeatGold;
    }
    // A short expedition still pays one coin once the simulation has started.
    this.expeditionGold += min(180, max(t > 0 ? 1 : 0, floor(t / 15) * 5));
    this.coins += this.expeditionGold;
    s.best[i] = max(s.best[i], this.score);
    s.times[i] = max(s.times[i], floor(t));
    if (this.conquered && !s.wins.includes(i)) {
      s.wins.push(i);
      this.coins += 500;
      if (i < 4 && !s.opened.includes(i + 1)) s.opened.push(i + 1);
    }
    this.stats.gold = floor(this.coins);
    s.coins += this.stats.gold;
    s.stones = this.stones;
    for (const k of Object.keys(m) as (keyof typeof m)[]) m[k] += this.stats[k];

    s.bestLevel = max(s.bestLevel, this.lv);
    const obtained = locked.filter((w) => progress(s, w).open);
    if (obtained.length)
      this.rewards.push(
        "武器库 · " +
          obtained
            .slice(0, 3)
            .map((w) => w.name)
            .join("、") +
          (obtained.length > 3 ? " 等 " + obtained.length + " 件" : ""),
      );
    // Record discovered Collection entries (evolutions, unions, gear, hidden relics)
    const markSeen = (key: string) => {
      if (!s.done.includes(key)) s.done.push(key);
    };
    for (const wid of this.evo) markSeen("evo:" + wid);
    for (const uid of this.unions) markSeen("union:" + uid);
    for (const gid of this.items) markSeen("gear:" + gid);
    for (const pid of ["silverRing", "goldRing", "metaglioL", "metaglioR"]) {
      if (this.n(pid) > 0) markSeen("found:" + pid);
    }
    if (this.reaperKills > 0) {
      s.eggs ??= Array(roles.length).fill(0);
      s.eggs[this.cfg.role] = min(
        9999,
        (s.eggs[this.cfg.role] || 0) + this.reaperKills,
      );
    }

    const add = (id: string, name: string, g = 0) => {
      if (!s.done.includes(id)) {
        s.done.push(id);
        this.rewards.push(name);
        this.unlockGold += g;
        s.coins += g;
        m.gold += g;
        return true;
      }
      return false;
    };

    // 22 Character unlocks
    const roleUnlocks: boolean[] = [
      true,
      true,
      m.kill >= 500,
      m.move >= 2000,
      m.blood >= 20,
      s.wins.length > 0,
      this.score >= 300,
      t >= 600 && this.hits >= 30,
      m.gems >= 1000,
      t >= 900,
      m.burn >= 200,
      m.freeze >= 100,
      m.gold >= 1000,
      m.deaths >= 5,
      t >= 1200,
      this.lv >= 30,
      t >= 600 && this.hits >= 50,
      m.move >= 3000,
      t >= 300 && this.hits === 0,
      m.crit >= 100,
      m.orbitKill >= 500,
      s.wins.length === 5,
    ];
    roleUnlocks.forEach((ok, j) => {
      if (ok && roles[j]) add(roles[j].unlock, roles[j].name);
    });

    // 20 Weapon/Passive achievements
    const achConds: boolean[] = [
      m.burn >= 200,
      this.crit >= 30,
      m.kill >= 1000,
      this.pierce >= 100,
      m.gems >= 500,
      t >= 300 && this.hits >= 15,
      m.move >= 1500,
      this.upgrades >= 20,
      t >= 600,
      this.peak >= 20,
      this.shots >= 300,
      m.heal >= 100,
      m.picked >= 500,
      this.reflected >= 10,
      t >= 600 && this.hits >= 50,
      m.freeze >= 100,
      this.lv >= 30,
      m.gold >= 1000,
      t >= 1200,
      m.deaths >= 5,
    ];
    achConds.forEach((ok, j) => {
      if (ok && ach[j]) add(ach[j].id, ach[j].name);
    });

    // 10 Medals
    [
      t >= 300,
      s.wins.includes(0),
      s.wins.includes(1),
      this.score >= 1000,
      this.clean,
      this.fast,
      m.blood >= 50,
      m.gold >= 5000,
      this.evo.size > 0 || this.unions.size > 0,
      s.wins.length === 5,
    ].forEach((ok, j) => {
      if (ok && db.medals[j]) {
        add(
          "medal" + j,
          db.medals[j][0],
          [100, 0, 0, 200, 600, 300, 350, 500, 400, 0][j],
        );
      }
    });
    if (this.reaperKills > 0) {
      add("reaperSlayer", "弑神者 · 斩落烬夜死神", 500);
    }

    // 22 Arcana unlocks (hero Lv.20 or 15-min stage clear)
    const hid = this.hero.id;
    const arcConds: boolean[] = [
      s.wins.includes(3), // 0 烬灭
      hid === "assassin" && this.lv >= 20, // I 孪生
      hid === "paladin" && this.lv >= 20, // II 暮光安魂
      hid === "druid" && this.lv >= 20, // III 悲叹公主
      hid === "monk" && this.lv >= 20, // IV 觉醒
      hid === "mage" && this.lv >= 20, // V 暗夜混沌
      true, // VI 治愈咏叹 (initial)
      hid === "crossbow" && this.lv >= 20, // VII 铁蓝意志
      i === 0 && t >= 900, // VIII 狂乱律动
      hid === "knight" && this.lv >= 20, // IX 神圣血统
      hid === "ranger" && this.lv >= 20, // X 开端
      hid === "windWalker" && this.lv >= 20, // XI 珍珠圆舞
      i === 4 && t >= 900, // XII 出界
      hid === "cursedChild" && this.lv >= 20, // XIII 邪恶季节
      hid === "frostMage" && this.lv >= 20, // XIV 水晶牢狱
      i === 1 && t >= 900, // XV 黄金迪斯科
      hid === "nightWalker" && this.lv >= 20, // XVI 斩击
      hid === "sage" && this.lv >= 20, // XVII 失物之画
      hid === "ashPriest" && this.lv >= 20, // XVIII 幻象布加洛
      hid === "smith" && this.lv >= 20, // XIX 火之心
      i === 2 && t >= 900, // XX 寂静古圣所
      hid === "summoner" && this.lv >= 20, // XXI 血之星象
    ];
    arcConds.forEach((ok, j) => {
      if (ok && arcs[j]) add("arc" + j, `奥术 ${arcs[j][0]} · ${arcs[j][1]}`);
    });
  }
}
