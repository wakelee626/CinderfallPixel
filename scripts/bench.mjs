import { build } from "esbuild";

const code = (
  await build({
    stdin: {
      contents:
        "export * from './src/game';export {fresh,powerups} from './src/data'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: "esm",
  })
).outputFiles[0].contents;

const { Run, fresh, powerups } = await import(
  "data:text/javascript;base64," + Buffer.from(code).toString("base64")
);

export function play(
  role,
  map,
  salt,
  route = 0,
  dt = 1 / 60,
  profile = "fresh",
) {
  const save = fresh();
  if (profile === "early")
    save.bought.splice(0, 10, 2, 2, 1, 0, 1, 0, 1, 0, 2, 1);
  if (profile === "veteran")
    save.bought = powerups.map((p, i) => (i < 16 ? p.max : 0));
  const r = new Run({ role, map, diff: 0, arc: -1, salt: String(salt) }, save);
  const pref = route
    ? [
        "bow",
        "frostStaff",
        "bolt",
        "aura",
        "amount",
        "might",
        "magnet",
        "swift",
        "armor",
      ]
    : [
        "sword",
        "hammer",
        "aura",
        "bolt",
        "might",
        "bulwark",
        "armor",
        "magnet",
        "area",
      ];
  const times = [];

  for (let i = 0; i < 1801 / dt; i++) {
    if (r.state === "upgrade") {
      const rank = (x) =>
        pref.includes(x) ? pref.indexOf(x) : x === "heal" ? 32 : 14;
      r.choose([...r.choices].sort((a, b) => rank(a) - rank(b))[0]);
    }
    if (r.state === "arcana") r.chooseArcana(r.arcanaChoices[0]);
    if (r.state === "gear") r.equip(-1);
    if (r.state === "chest") r.state = "play";
    if (r.state !== "play") break;

    // Realistic manual-facing kiting AI:
    // - Pick up nearby chests/arcana chests
    // - When enemies are very close (<3.2), kite away; otherwise turn/steer toward boss or nearest enemy cluster so directional attacks engage!
    let mx = Math.cos(r.time * 0.71),
      mz = Math.sin(r.time * 0.71);

    const chestDrop = r.drops.find((d) => d.n === -11 || d.n === -12);
    let nearest = null,
      nearD = Infinity;
    for (const e of r.en) {
      if (e.hp <= 0 || e.hidden > 0 || e.tag === "relic") continue;
      const d = Math.hypot(e.x - r.x, e.z - r.z);
      if (d < nearD) {
        nearD = d;
        nearest = e;
      }
    }

    if (chestDrop && nearD > 2.4) {
      const a = Math.atan2(chestDrop.z - r.z, chestDrop.x - r.x);
      mx = Math.cos(a);
      mz = Math.sin(a);
    } else if (nearest && nearD < 2.6) {
      // Kite away when surrounded
      const a = Math.atan2(r.z - nearest.z, r.x - nearest.x);
      mx = Math.cos(a);
      mz = Math.sin(a);
    } else if (r.boss && r.boss.hp > 0) {
      // Face & orbit boss
      const a = Math.atan2(r.boss.z - r.z, r.boss.x - r.x);
      const bd = Math.hypot(r.boss.x - r.x, r.boss.z - r.z);
      mx = bd > 5 ? Math.cos(a) : Math.cos(a + (i % 40 < 20 ? 0.15 : 1.7));
      mz = bd > 5 ? Math.sin(a) : Math.sin(a + (i % 40 < 20 ? 0.15 : 1.7));
    } else if (nearest && nearD < 14) {
      // Aim toward nearest enemy periodically while strafing
      const a = Math.atan2(nearest.z - r.z, nearest.x - r.x);
      const phase = i % 36 < 22 ? 0 : 1.35;
      mx = Math.cos(a + phase);
      mz = Math.sin(a + phase);
    }

    // Move away from a nearby warning without reading future spawns.
    const danger = r.marks.find(
      (m) => Math.hypot(m.x - r.x, m.z - r.z) < m.r + 0.5,
    );
    if (danger) {
      const a = Math.atan2(r.z - danger.z, r.x - danger.x);
      mx = Math.cos(a);
      mz = Math.sin(a);
    }
    const t0 = performance.now();
    r.step(dt, mx, mz);
    times.push(performance.now() - t0);
  }

  times.sort((a, b) => a - b);
  console.log(
    profile,
    Math.floor(r.coins),
    role,
    map,
    salt,
    route,
    r.state,
    r.time.toFixed(1),
    r.score,
    r.lv,
    Math.ceil(r.hp),
    r.evo.size,
    r.unions.size,
    r.hits,
    times[Math.floor(times.length * 0.95)].toFixed(3),
  );
  return r;
}
