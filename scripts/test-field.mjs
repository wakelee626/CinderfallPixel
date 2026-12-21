import { play } from "./bench.mjs";
import assert from "node:assert/strict";
for (let i = 0; i < 2; i++) assert(play(i, 0, 17, i).conquered);
