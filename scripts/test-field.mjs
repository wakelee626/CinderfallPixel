import { play } from "./bench.mjs";
import assert from "node:assert/strict";
const wins = new Set();
let defeats = 0,
  earlySeconds = 0,
  freshSeconds = 0;
for (const salt of [17, 42]) {
  for (const role of [0, 1]) {
    const simulate = (profile) => play(role, 0, salt, role, 1 / 60, profile);
    const first = simulate("fresh");
    const early = simulate("early");
    const veteran = simulate("veteran");
    assert(first.time > 45, "Opening should allow time to build");
    if (first.state === "lost" && first.time < 300) defeats++;
    if (veteran.conquered) wins.add(role);
    freshSeconds += first.time;
    earlySeconds += early.time;
    first.settle();
    assert(first.save.coins >= first.stats.gold && first.stats.gold > 0);
    console.log("wallet", first.save.coins);
  }
}
assert(
  defeats >= 3,
  "Fresh saves should be vulnerable in the first five minutes",
);
assert(
  earlySeconds > freshSeconds,
  "Early purchases should improve survival across seeds",
);
assert.equal(
  wins.size,
  2,
  "Both starting roles must still be able to win with upgrades",
);
