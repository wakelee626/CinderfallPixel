import { build } from "esbuild";
import assert from "node:assert/strict";
const { outputFiles } = await build({
  stdin: {
    contents: "export * from './src/game';export * from './src/data'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: "esm",
});
const { Run, maps, roles } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].text).toString("base64")
);
let count = 0;
for (const [role] of roles.entries())
  for (const [map] of maps.entries()) {
    const r = new Run({
      role,
      map,
      arc: -1,
      diff: 0,
      salt: "review",
      inverse: true,
      limitBreak: true,
    });
    assert.equal(r.stageItems.filter((i) => i.sentinel).length, 4);
    for (let j = 0; j < 180; j++) {
      if (r.state === "upgrade") r.choose(r.choices[0]);
      r.step(1 / 60, Math.cos(j / 50), Math.sin(j / 50));
    }
    assert(
      r.time > 2.95 &&
        r.hp > 0 &&
        Object.values(r.getStats()).every(Number.isFinite),
      role + "/" + map,
    );
    count++;
  }
console.log("PASS", count, "inverse starts x 180 steps");
