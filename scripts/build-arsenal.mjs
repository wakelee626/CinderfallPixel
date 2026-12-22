// Rebuild from the normalized weapon database. PixelFX supplies only the PNG encoder.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const { encodePNG } = await import(
  pathToFileURL(resolve(process.argv[2] || "../pixelfx", "tools/lib/png.mjs"))
);
const db = JSON.parse(fs.readFileSync("src/data/arsenal.json"));
const W = 608,
  H = 320,
  out = Buffer.alloc(W * H * 4);
const accents = [
  "8af4f0",
  "71bfff",
  "ff625e",
  "efae48",
  "d995ff",
  "f9df73",
  "ff8846",
  "b8eb76",
  "9de1ff",
  "be8cff",
  "ff91c0",
  "56e0ba",
];
const { round: R, PI, sin, cos, abs } = Math;
const seen = new Set();
for (const { icon: i, shape: k, name, id } of db) {
  const a = Array.from({ length: 32 }, () => new Uint8Array(32));
  const tint =
    i === 82
      ? 0
      : i === 85
        ? 10
        : i === 94
          ? 2
          : i === 91 || i === 97
            ? 1
            : i === 95 || i === 96
              ? 9
              : /冰|水|霜|银|泡/.test(name)
                ? 1
                : /火|焰|燃|烬/.test(name)
                  ? 6
                  : /血|怒|红/.test(name)
                    ? 2
                    : /黑|暗|夜/.test(name)
                      ? 9
                      : (i * 7 + 3) % 12;
  const rgb = accents[tint].match(/../g).map((h) => parseInt(h, 16));
  const colors = [
    null,
    [18, 13, 30],
    [58, 46, 74],
    [112, 108, 145],
    [181, 194, 214],
    [249, 251, 255],
    [110, 59, 42],
    [216, 139, 54],
    [255, 226, 141],
    ...[0.32, 0.64, 1].map((t) =>
      rgb.map((v, j) => R(v * t + (j === 2 ? 33 : 0) * (1 - t))),
    ),
  ];
  const dot = (x, y, c) => {
    x = R(x);
    y = R(y);
    if (x > 0 && x < 31 && y > 0 && y < 31) a[y][x] = c;
  };
  function box(x, y, w, h, c) {
    for (let v = 0; v < h; v++)
      for (let u = 0; u < w; u++) dot(x + u, y + v, c);
  }
  function line(x, y, u, v, c, r = 0) {
    let n = Math.max(abs(u - x), abs(v - y), 1);
    for (let j = 0; j <= n; j++)
      box(
        x + ((u - x) * j) / n - r,
        y + ((v - y) * j) / n - r,
        r * 2 + 1,
        r * 2 + 1,
        c,
      );
  }
  function disk(x, y, r, c, inner = 0) {
    for (let v = -r; v <= r; v++)
      for (let u = -r; u <= r; u++) {
        let d = u * u + v * v;
        if (d <= r * r && d >= inner * inner) dot(x + u, y + v, c);
      }
  }
  function orb(x, y, r) {
    disk(x, y, r, 9);
    disk(x, y - 1, r - 1, 10);
    disk(x - 1, y - 2, Math.max(1, r - 3), 11);
    box(x - 2, y - 3, 2, 2, 5);
  }
  function jewel(x, y, r) {
    for (let v = -r; v <= r; v++)
      for (let u = -r; u <= r; u++)
        if (abs(u) + abs(v) <= r)
          dot(
            x + u,
            y + v,
            v === -r + abs(u) ? 5 : u < 0 ? 11 : v < 1 ? 10 : 9,
          );
  }
  function spark(x, y, c = 8) {
    line(x - 1, y, x + 1, y, c);
    line(x, y - 2, x, y + 2, c);
    dot(x, y, 5);
  }
  function path(pts, c, r = 0) {
    for (let j = 2; j < pts.length; j += 2)
      line(...pts.slice(j - 2, j + 2), c, r);
  }
  function shaft() {
    line(5, 26, 22, 9, 6, 1);
    line(4, 26, 22, 8, 7);
    line(5, 25, 9, 21, 8);
    box(3, 26, 3, 3, 7);
  }
  const v = i % 4;
  if ((i < 81 || i > 97) && k !== "banana" && k !== "gun" && k !== "missile")
    switch (k) {
      case "sword":
      case "knife":
      case "spear":
      case "arrow":
      case "fork": {
        shaft();
        const blade = k === "sword" || k === "knife",
          x = blade ? 11 : 19;
        const end = k === "knife" ? 23 : 28;
        for (let t = x; t <= end; t++) {
          const b = Math.min(end - t, blade ? 2 + (v % 2) : 2);
          for (let j = -b; j <= b; j++)
            dot(
              t + j,
              31 - t + j,
              j === -b ? 5 : j < 0 ? 4 : j === 0 ? 11 : j === b ? 10 : 3,
            );
        }
        if (blade) {
          line(6, 16, 15, 25, 6, 1);
          line(6, 15, 16, 25, 8);
          jewel(11, 20, 3);
          line(4, 26, 8, 22, 2);
          dot(5, 27, 11);
        } else if (k === "fork") {
          for (const z of [-4, 4]) {
            line(19, 12, 19 + z, 12 + z, 8);
            line(19 + z, 12 + z, 25 + z, 6 + z, 11, 1);
          }
        } else {
          line(15, 12, 19, 16, 8);
          line(6, 20, 6, 25, 11);
          line(6, 25, 11, 25, 10);
        }
        break;
      }
      case "wand":
      case "hammer":
      case "axe":
      case "flail":
        shaft();
        if (k === "wand") {
          disk(21, 10, 8, 7, 6);
          disk(20, 9, 7, 8, 7);
          orb(21, 10, 5);
          spark(25, 4);
        } else if (k === "hammer") {
          line(13, 5, 26, 18, 3, 3);
          line(12, 3, 27, 18, 4, 1);
          line(10, 4, 24, 18, 5);
          jewel(19, 11, 4);
        } else if (k === "axe") {
          for (let t = 0; t < 13; t++) {
            line(15 + t, 8 + t, 11 + t, 4 + t, 3);
            line(10 + t, 3 + t, 14 + t, 7 + t, 11);
            line(12 + t, 2 + t, 12 + t, 5 + t, 4);
          }
          path([11, 2, 17, 3, 27, 13, 29, 19], 5);
          jewel(19, 10, 3);
        } else {
          path([19, 12, 14, 6, 8, 9, 10, 15], 4);
          orb(10, 16, 6);
        }
        break;
      case "whip":
      case "wind":
      case "wave": {
        const points = [];
        for (let t = 0; t < 53; t++) {
          const b = t * 0.158 + 1.8,
            r = 13 - t * 0.18;
          points.push(16 + cos(b) * r, 15 + sin(b) * r * 0.83);
        }
        path(points, 9, 1);
        path(points, 11);
        path(points.slice(8, 25), 5);
        if (k === "whip") {
          line(4, 27, 13, 21, 6, 1);
          line(4, 26, 13, 20, 8);
          jewel(13, 20, 2 + (v % 2));
          if (i % 2)
            for (let j = 14; j < 60; j += 14)
              jewel(points[j], points[j + 1], 2);
        } else spark(21, 12);
        break;
      }
      case "gun":
      case "bow":
      case "missile": {
        line(7, 19, 13, 24, 6, 2);
        line(9, 17, 13, 21, 7, 1);
        line(9, 17, 22 + v, 4 + v, 2, 3);
        line(8, 16, 22 + v, 2 + v, 4, 1);
        line(10, 18, 24 + v, 4 + v, 10);
        line(7, 17, 20, 4, 5);
        jewel(12, 15, 3);
        if (k === "bow") {
          path([9, 3, 18, 10, 22, 14, 28, 23], 8, 1);
          path([9, 3, 6, 24, 28, 23], 4);
        } else if (k === "missile") {
          jewel(24, 6, 5);
          path([9, 21, 3, 28, 12, 23], 11, 1);
        } else {
          line(5, 17, 3, 23 + v, 6, 2);
          line(4, 18, 2, 22 + v, 7);
          line(20, 3, 26, 9, 7);
          if (v === 0) line(14, 18, 26, 6, 11, 1);
          if (v === 1) disk(10, 17, 4, 3, 3);
        }
        break;
      }
      case "book":
      case "card":
      case "box":
      case "scroll":
      case "grate":
      case "cart":
      case "chair": {
        box(5, 6, 21, 21, 6);
        box(6, 5, 19, 20, 8);
        box(7, 6, 17, 18, 9);
        box(8, 7, 15, 15, 10);
        box(10, 8, 12, 13, 9);
        if (k === "grate") for (let t = 9; t < 23; t += 3) box(7, t, 17, 2, 2);
        else if (k === "scroll") {
          for (let t of [5, 23]) box(4, t, 24, 3, 8);
          for (let t = 10; t <= 20; t += 3) box(10, t, 8, 1, 7);
        } else if (k === "cart" || k === "chair") {
          box(3, 15, 25, 3, 7);
          for (let t of [8, 23]) disk(t, 26, 3, 3);
        } else {
          box(7, 5, k === "box" ? 17 : 2, k === "box" ? 4 : 19, 7);
          jewel(16, 15, 5);
          if (k === "box") {
            box(4, 13, 23, 2, 8);
            box(14, 5, 3, 20, 7);
            jewel(15, 14, 3);
          }
        }
        break;
      }
      case "fish":
      case "wing":
      case "leaf":
      case "banana": {
        if (k === "fish") {
          path([10, 18, 3, 16, 6, 25, 15, 26, 13, 19], 10, 1);
          for (let t = 0; t < 17; t++) {
            let h = R(5 * sin((t * PI) / 16));
            line(
              10 + t - h,
              20 - t * 0.8 - h,
              10 + t + h,
              20 - t * 0.8 + h,
              10,
              1,
            );
            line(10 + t, 20 - t * 0.8, 10 + t + h, 20 - t * 0.8 + h, 4);
          }
          line(10, 18, 24, 7, 11);
          disk(22, 11, 2, 1);
          dot(21, 10, 5);
          jewel(15, 15, 2);
        } else {
          for (let t = 0; t < 6; t++) {
            let y = 5 + t * 3;
            line(5 + t, 23, 27 - t, y, 10, 1);
            line(5 + t, 22, 27 - t, y - 1, t % 2 ? 4 : 11);
          }
          path([5, 26, 17, 16, 24, 6], 8);
          if (k === "banana") {
            path([3, 21, 14, 23, 22, 18, 26, 7], 7, 2);
            path([3, 20, 13, 21, 21, 16, 25, 6], 8, 1);
          }
        }
        break;
      }
      case "bone":
        line(7, 24, 24, 7, 4, 2);
        line(6, 24, 23, 7, 5);
        for (const [x, y] of [
          [4, 22],
          [9, 27],
          [22, 4],
          [27, 9],
        ]) {
          disk(x, y, 3, 4);
          disk(x - 1, y - 1, 2, 5);
        }
        break;
      case "cross":
        box(12, 3, 8, 26, 7);
        box(4, 10, 24, 8, 7);
        box(13, 4, 4, 22, 8);
        box(5, 11, 20, 4, 8);
        jewel(15, 13, 5);
        break;
      case "bolt":
      case "claw":
      case "note":
      case "boot":
      case "fist": {
        const p =
          k === "bolt"
            ? [21, 3, 10, 16, 19, 14, 9, 28]
            : k === "note"
              ? [9, 22, 9, 8, 23, 5, 23, 20]
              : k === "boot"
                ? [9, 5, 13, 21, 24, 24]
                : [7, 16, 14, 23, 25, 12];
        path(p, 9, 2);
        path(p, 11, 1);
        path(p, 5);
        if (k === "note") {
          disk(7, 23, 4, 11);
          disk(21, 21, 4, 10);
        }
        if (k === "fist" || k === "claw")
          for (let t = 0; t < 4; t++)
            line(5 + t * 4, 16 + t, 11 + t * 5, k === "claw" ? 4 : 11, 4, 1);
        break;
      }
      case "heart":
      case "shield":
      case "gem":
      case "garlic":
      case "robe":
      case "cone": {
        const heart = k === "heart";
        for (let y = 5; y <= 28; y++) {
          let b = R(
            k === "robe" || k === "cone"
              ? 2 + (y - 5) * 0.43
              : k === "garlic"
                ? 11 * sin((PI * (y - 5)) / 23) ** 0.75
                : k === "gem"
                  ? Math.min(12, (y - 3) * 1.6, (29 - y) * 0.74)
                  : Math.min(11, (29 - y) * 0.88),
          );
          for (let j = -b; j <= b; j++)
            if (!heart || y > 9 - abs(j))
              dot(
                16 + j,
                y,
                abs(j) === b || y === 5
                  ? 8
                  : k === "garlic"
                    ? j % 4
                      ? 5
                      : 4
                    : j < 0
                      ? 10
                      : 9,
              );
        }
        if (k === "garlic") line(16, 9, 13, 3, 7, 1);
        else {
          jewel(16, 15, 5);
          spark(12, 10);
        }
        break;
      }
      case "fire":
      case "ghost":
      case "skull":
      case "statue":
      case "paw":
      case "hat":
      case "bell": {
        const hot = k === "fire";
        orb(16, 17, 10);
        if (hot) {
          for (let j = 0; j < 3; j++) {
            path([10 + j * 5, 19, 9 + j * 5, 12, 14 + j * 5, 4 + j * 2], 10, 2);
            line(10 + j * 5, 20, 12 + j * 5, 10, 11, 1);
          }
          jewel(16, 21, 5);
        } else if (k === "paw") {
          disk(16, 21, 7, 10);
          for (let j = 0; j < 4; j++)
            disk(6 + j * 6, 9 + abs(j - 1.5) * 3, 3, 11);
        } else if (k === "bell" || k === "hat") {
          box(3, 21, 26, 3, 7);
          box(5, 20, 22, 2, 8);
          jewel(16, 17, 3);
          if (k === "bell") disk(16, 5, 3, 8);
        } else {
          box(9, 20, 15, 7, 10);
          for (const x of [10, 18]) {
            box(x, 14, 5, 5, 1);
            dot(x + 2, 16, 8);
          }
          if (k === "skull")
            for (let x = 11; x <= 22; x += 3) box(x, 24, 1, 4, 1);
        }
        break;
      }
      case "flask":
      case "cup":
      case "bomb": {
        if (k === "cup") {
          box(15, 15, 3, 12, 7);
          box(10, 26, 13, 2, 8);
          disk(16, 12, 8, 10);
          box(7, 5, 19, 3, 8);
          spark(12, 12);
        } else {
          orb(16, 19, 10);
          box(13, 6, 7, 6, 4);
          box(12, 5, 9, 3, 7);
          box(12, 12, 9, 1, 5);
          if (k === "bomb") {
            line(17, 6, 22, 3, 8);
            spark(23, 4);
          } else jewel(15, 19, 4);
        }
        break;
      }
      case "rock":
        orb(13, 19, 9);
        orb(22, 9, 6);
        orb(24, 23, 4);
        break;
      case "moon":
        disk(15, 16, 12, 10);
        disk(15, 15, 11, 11);
        disk(20, 11, 10, 0);
        spark(20, 11);
        break;
      case "eye":
        for (let t = -12; t <= 12; t++) {
          let b = R(7 * cos((t * PI) / 24));
          line(16 + t, 15 - b, 16 + t, 15 + b, 4);
          dot(16 + t, 15 - b, 8);
        }
        orb(16, 15, 7);
        box(15, 10, 2, 11, 1);
        dot(14, 12, 5);
        break;
      case "star":
      case "flower":
      case "gear":
      case "planet":
      case "bubble":
      case "disc":
      case "ball":
      case "ring":
      case "clock": {
        const n = k === "gear" ? 10 : k === "star" ? 4 + v : 6;
        if (["gear", "star", "flower"].includes(k))
          for (let j = 0; j < n; j++) {
            const b = (PI * 2 * j) / n - 0.5 * PI;
            const x = 16 + cos(b) * 11,
              y = 16 + sin(b) * 11;
            if (k === "flower") disk(R(x), R(y), 3, 11);
            else {
              line(16, 16, x, y, 10, 2);
              line(15, 16, x, y, 4);
              if (k === "star")
                line(x, y, x + sin(b) * 4, y - cos(b) * 4, 11, 1);
            }
          }
        if (k === "ring") {
          disk(16, 18, 10, 7, 7);
          disk(15, 17, 10, 8, 9);
          jewel(16, 8, 5);
        } else {
          orb(16, 16, k === "star" ? 6 : 10);
          if (k === "clock") {
            disk(16, 16, 11, 8, 10);
            path([16, 8, 16, 16, 21, 18], 5);
          }
          if (k === "planet" || k === "disc") line(3, 21, 29, 11, 8, 1);
          if (k === "bubble") {
            orb(7, 7, 4);
            orb(26, 19, 4);
          }
          if (k === "gear") disk(16, 16, 4, 1);
          if (k === "star") jewel(16, 16, 5);
        }
        break;
      }
      default:
        throw Error(k);
    }
  // Distinct silhouettes for the workshop collection.
  if (i === 81) {
    box(2, 8, 28, 17, 3);
    box(3, 8, 26, 15, 4);
    box(3, 9, 26, 4, 1);
    box(5, 15, 6, 5, 7);
    box(14, 16, 11, 1, 3);
    box(14, 19, 7, 1, 3);
  }
  if (i === 82) {
    box(6, 18, 20, 6, 3);
    box(10, 22, 12, 5, 2);
    box(11, 20, 10, 4, 4);
    for (const x of [4, 23]) {
      box(x, 17, 5, 7, 2);
      box(x + 1, 16, 3, 4, 4);
    }
    box(11, 10, 10, 8, 9);
    box(13, 10, 6, 8, 10);
    disk(16, 8, 7, 11);
    disk(16, 8, 5, 9);
    box(10, 7, 13, 3, 11);
    box(12, 6, 7, 1, 5);
    box(15, 22, 3, 3, 11);
  }
  if (i === 83) {
    for (let j = 0; j < 5; j++) {
      box(7 + j, 5 + j * 3, 18, 3, 2);
      box(8 + j, 5 + j * 3, 15, 1, 4);
    }
    for (let j = 0; j < 8; j++) box(11 - j, 20 + j, 18, 1, j === 0 ? 4 : 2);
    line(7, 27, 23, 27, 3);
  }
  if (i === 84) {
    for (let t of [6, 14, 22]) {
      box(t, 7, 4, 20, 2);
      box(t, 8, 1, 17, 4);
      box(t - 1, 6, 6, 3, 3);
      box(t - 1, 24, 6, 3, 4);
    }
    box(4, 11, 24, 2, 3);
    box(6, 10, 20, 1, 5);
    box(4, 17, 24, 2, 3);
    box(6, 17, 20, 1, 11);
  }
  if (i === 85) {
    disk(9, 17, 7, 2);
    disk(9, 17, 5, 1);
    box(8, 10, 3, 2, 4);
    path([7, 18, 10, 16, 19, 24, 24, 23, 27, 18, 23, 12, 24, 8], 9, 2);
    path([7, 17, 10, 15, 19, 23, 24, 22, 26, 18, 22, 12, 23, 8], 10, 1);
    path([8, 15, 11, 15, 20, 22, 23, 21], 11);
    dot(25, 18, 5);
  }
  if (i === 86) {
    for (let t = 0; t < 11; t++) box(5 + t, 12 + t, 14, 6, 3);
    line(6, 12, 16, 22, 4, 1);
    line(16, 22, 26, 16, 2, 1);
    for (const [x, y, c] of [
      [7, 7, 8],
      [13, 10, 10],
      [20, 7, 11],
    ]) {
      box(x, y, 5, 9, 2);
      box(x + 1, y, 3, 7, c);
      dot(x + 1, y, 5);
    }
    box(9, 17, 15, 2, 5);
  }
  if (i === 87) {
    for (let y = 3; y < 24; y++) {
      let w = R((y - 3) * 0.41);
      box(
        12 + R(w * 0.5) - w,
        y,
        w * 2 + 1,
        1,
        [10, 7, 11, 8, 9][Math.floor((y - 3) / 4) % 5],
      );
    }
    line(5, 25, 26, 21, 9, 1);
    line(5, 24, 26, 20, 11);
    spark(12, 3, 8);
  }
  if (k === "gun") {
    const len = i === 89 || i === 112 ? 15 : i === 88 ? 24 : 20;
    const muzzle = 6 + len - 3;
    line(6, 21, muzzle, 27 - muzzle, 2, 2);
    line(5, 20, muzzle - 1, 26 - muzzle, 4);
    line(6, 22, muzzle, 28 - muzzle, 3);
    line(5, 19, muzzle - 2, 26 - muzzle, 5);
    line(7, 20, 5, 27, 6, 1);
    line(7, 20, 13, 14, 3, 2);
    line(6, 19, 12, 13, 4);
    box(8, 19, 3, 2, 1);
    if (i === 88 || i === 175 || i === 177) {
      line(13, 10, 18, 5, 2, 1);
      line(13, 9, 18, 4, 4);
      line(14, 16, 18, 20, 2, 1);
      line(14, 17, 17, 20, 3);
    } else if (i === 89 || i === 112) {
      disk(12, 16, 4, 3);
      disk(12, 16, 3, 2);
      dot(11, 15, 5);
      box(5, 23, 3, 4, 3);
    } else if (i === 90) {
      line(13, 17, 23, 7, 3, 1);
      line(13, 16, 23, 6, 5);
      line(6, 21, 3, 25, 6, 2);
    } else if (i === 92) {
      for (let t = 0; t < 5; t++)
        line(11 + t * 2, 13 - t * 2, 15 + t * 2, 17 - t * 2, 4);
      path([22, 5, 25, 1, 28, 5, 24, 9], 7, 1);
      spark(25, 5, 8);
    } else {
      line(11, 17, muzzle, 28 - muzzle, 10, 1);
      line(11, 17, muzzle, 28 - muzzle, 11);
      jewel(13, 15, 3);
      if (i === 91) line(18, 9, 27, 2, 5);
    }
    box(8, 17, 2, 2, 11);
  }
  if (k === "missile") {
    line(9, 22, 20, 11, 3, 3);
    line(10, 21, 22, 9, 4, 2);
    line(8, 20, 18, 10, 5);
    disk(22, 9, 6, 9);
    disk(21, 8, 5, 10);
    disk(20, 7, 3, 11);
    box(18, 5, 3, 2, 5);
    line(5, 19, 10, 24, 6, 1);
    line(3, 28, 8, 23, 7, 1);
    line(5, 26, 8, 23, 8);
  }
  if (i === 95) {
    line(7, 26, 23, 10, 2, 2);
    line(7, 25, 23, 9, 4);
    line(6, 17, 15, 26, 9, 1);
    disk(20, 11, 6, 9);
    disk(20, 11, 4, 2);
    disk(20, 11, 2, 11);
    for (let d of [-1, 1]) line(20, 11, 20 + 7 * d, 11 + 7 * d, 10);
  }
  if (i === 96) {
    path([6, 6, 18, 9, 23, 14, 25, 26], 3, 1);
    path([6, 5, 18, 8, 24, 14, 26, 26], 4);
    path([6, 6, 6, 25, 25, 26], 10);
    line(4, 27, 24, 7, 2, 1);
    line(4, 26, 25, 5, 11);
    jewel(21, 10, 3);
  }
  if (i === 97) {
    line(4, 28, 16, 16, 6, 1);
    line(4, 27, 16, 15, 4);
    path([10, 17, 10, 10, 14, 15, 24, 5, 28, 3, 23, 14, 14, 21, 10, 17], 10, 1);
    line(12, 17, 26, 6, 11, 1);
    line(13, 17, 24, 8, 5);
  }
  if (k === "banana") {
    path([4, 20, 10, 23, 17, 22, 23, 17, 26, 8], 7, 3);
    path([4, 18, 10, 20, 17, 19, 22, 15, 25, 7], 8, 1);
    box(24, 4, 4, 4, 6);
  }

  // Edge ink and a small, distinct glint for inventory-scale readability.
  if (i < 81 || i > 97) spark(4 + ((i * 11) % 23), 3 + ((i * 7) % 6), 11);
  const buf = Buffer.alloc(4096);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const c =
        a[y][x] ||
        ([
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ].some(([u, v]) => a[y + v]?.[x + u])
          ? 1
          : 0);
      if (!c) continue;
      const p = (y * 32 + x) * 4;
      buf.set([...colors[c], 255], p);
    }
  if (seen.has(buf.toString("base64"))) throw Error("duplicate " + id);
  seen.add(buf.toString("base64"));
  for (let y = 0; y < 32; y++)
    buf.copy(
      out,
      ((Math.floor(i / 19) * 32 + y) * W + (i % 19) * 32) * 4,
      y * 128,
      y * 128 + 128,
    );
  if (process.argv[3])
    fs.writeFileSync(
      resolve(process.argv[3], id + ".png"),
      encodePNG(32, 32, buf),
    );
}
fs.writeFileSync("src/assets/arsenal.png", encodePNG(W, H, out));
console.log(seen.size, "unique icons");
