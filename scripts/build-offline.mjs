import { build } from "esbuild";
import fs from "node:fs";
let js = (
  await build({
    entryPoints: ["src/main.ts"],
    bundle: true,
    loader: { ".png": "dataurl" },
    minify: true,
    write: false,
  })
).outputFiles[0].text;
let html = fs.readFileSync("index.html", "utf8");
fs.writeFileSync(
  "dist/Cinderfall.html",
  html.replace(
    /<script type="module"[^>]*><\/script>/,
    () => "<script>" + js + "</script>",
  ),
);
