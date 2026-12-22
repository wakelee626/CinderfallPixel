import { chromium } from "playwright-core";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1240, height: 900 } });
  const url = (f) =>
    "data:image/png;base64," + fs.readFileSync(f).toString("base64");
  const names = [
    "home0",
    "pause",
    "shop",
    "codex",
    "strike0",
    "strike1",
    "tundra",
    "play0",
    "home1",
    "play1",
  ];
  await p.setContent(
    "<style>body{background:#100e16;display:grid;grid-template-columns:repeat(3,400px);gap:5px}img{width:400px;height:250px;object-fit:contain}img:nth-child(9),img:nth-child(10){height:480px}</style>" +
      names
        .map((n) => '<img src="' + url("screenshots/" + n + ".png") + '">')
        .join(""),
  );
  await p.screenshot({ path: "screenshots/review.png", fullPage: true });
} finally {
  await browser.close();
}
