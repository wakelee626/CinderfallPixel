import { play } from "./bench.mjs";
const r = play(0, 0, 17, 0, 1 / 60, "veteran");
console.log(r.state, r.time.toFixed(1), r.level);
console.table(
  r.getWeaponReport().map(({ id, dmg, share }) => ({ id, dmg, share })),
);
