import { play } from "./bench.mjs";
let failures = [],
  covered = new Set(),
  builds = new Set();
for (let j = 0; j < 10; j++)
  for (let i = 0; i < 10; i++) {
    let map = (j + i) % 5,
      route = Number(j >= 5);
    let r = play(i, map, j + 1, route, 1 / 10, "veteran");
    if (!r.conquered) failures.push([i, map, j + 1]);
    else {
      covered.add(i + ":" + map);
      builds.add(i + ":" + route);
    }
  }
console.log({ failures, pairs: covered.size, routes: builds.size });
if (covered.size < 50 || builds.size < 20) process.exitCode = 1;
