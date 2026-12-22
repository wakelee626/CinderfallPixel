// Original integer-grid sprites. Run inside the project's headless Canvas asset builder.
export function forge() {
  const { round: R, sin: S, cos: C, PI, abs, min, max, hypot } = Math;
  const ink = 0x0c0911,
    gold = 0xe4ad55,
    bone = 0xf3dfb4,
    steel = 0x98a4b7,
    red = 0xb4302d,
    ice = 0x67e5ff,
    wood = 0x95542f,
    skin = 0xc28660,
    white = 0xfff7da;
  const shade = (c, k) =>
    [16, 8, 0].reduce(
      (s, i) => s | (min(255, R(((c >> i) & 255) * k)) << i),
      0,
    );
  let N, pixels;
  function px(x, y, c) {
    x = R(x);
    y = R(y);
    if (x >= 0 && x < N && y >= 0 && y < N) pixels[y * N + x] = c;
  }
  function ellipse(x, y, w, h, c, k = 0) {
    for (let j = -h; j <= h; j++)
      for (let i = -w; i <= w; i++) {
        const u = i / w,
          v = j / h,
          z = 1 - u * u - v * v;
        if (z >= 0)
          px(
            x + i,
            y + j,
            k
              ? shade(
                  c,
                  [0.32, 0.55, 0.8, 1, 1.34, 1.76][
                    min(
                      5,
                      max(
                        0,
                        Math.floor(
                          1.9 +
                            Math.sqrt(z) * 1.35 -
                            u * 0.9 -
                            v * 1.85 +
                            ((i + j) % 2) * 0.16,
                        ),
                      ),
                    )
                  ],
                )
              : c,
          );
      }
  }
  function orb(x, y, r, c, h = r) {
    ellipse(x, y, r, h, c, 1);
  }
  function l(x, y, X, Y, c, t = 1) {
    let n = max(1, Math.ceil(max(abs(X - x), abs(Y - y))));
    for (let i = 0; i <= n; i++) {
      let a = x + ((X - x) * i) / n,
        b = y + ((Y - y) * i) / n;
      if (t === 1) px(a, b, c);
      else ellipse(a, b, t - 1, t - 1, c);
    }
  }
  function rod(x, y, X, Y, c, t = 2) {
    l(x, y, X, Y, ink, t + 1);
    l(x, y, X, Y, shade(c, 0.55), t);
    l(x, y - 1, X, Y - 1, c);
    px(x, y - 1, white);
  }
  function path(c, ...p) {
    for (let i = 2; i < p.length; i += 2)
      l(p[i - 2], p[i - 1], p[i], p[i + 1], c);
  }
  function poly(c, ...p) {
    let ys = p.filter((_, i) => i % 2);
    for (let y = Math.floor(min(...ys)); y <= Math.ceil(max(...ys)); y++) {
      let a = [];
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        let u = p[i + 1],
          v = p[j + 1];
        if (u <= y != v <= y)
          a.push(p[i] + ((y - u) * (p[j] - p[i])) / (v - u));
      }
      a.sort((x, y) => x - y);
      for (let i = 0; i < a.length; i += 2) l(a[i], y, a[i + 1], y, c);
    }
  }
  function ring(x, y, r, c, h = r) {
    for (let i = 0; i < 96; i++)
      px(x + r * C((i * PI) / 48), y + h * S((i * PI) / 48), c);
  }
  function star(x, y, c, r = 2) {
    l(x - r, y, x + r, y, c);
    l(x, y - r, x, y + r, c);
    px(x, y, white);
  }
  function gem(x, y, w, h, c) {
    poly(shade(c, 0.5), x, y - h, x + w, y, x, y + h, x - w, y);
    poly(c, x, y - h, x + w, y, x, y + h, x - 1, y);
    poly(shade(c, 1.5), x, y - h, x - 1, y, x - w, y);
    path(white, x - w + 1, y - 1, x, y - h + 1, x + 1, y - h + 2);
  }
  function plume(x, y, t, c, n = 10) {
    for (let i = 0; i < n; i++) {
      let X = x - i,
        Y =
          y -
          R(S((i / n) * PI) * 3) +
          R(S(t + i * 0.45) * i * 0.22 + (i * i) / (n * 2));
      l(X, Y, X, Y + 3, shade(c, 0.55));
      px(X, Y, c);
      px(X, Y + 1, shade(c, 1.3));
    }
  }
  function atlas(size, cols, rows, paint, scale = 1) {
    N = size;
    const cv = document.createElement("canvas");
    cv.width = N * cols * scale;
    cv.height = N * rows * scale;
    const ctx = cv.getContext("2d"),
      data = ctx.createImageData(cv.width, cv.height);
    for (let row = 0; row < rows; row++)
      for (let f = 0; f < cols; f++) {
        pixels = new Int32Array(N * N).fill(-1);
        paint(row, f);
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            let i = y * N + x,
              c = pixels[i];
            if (c < 0) {
              if (
                !(
                  (x && pixels[i - 1] >= 0) ||
                  (x < N - 1 && pixels[i + 1] >= 0) ||
                  pixels[i - N] >= 0 ||
                  pixels[i + N] >= 0
                )
              )
                continue;
              c = ink;
            }
            for (let u = 0; u < scale; u++)
              for (let v = 0; v < scale; v++) {
                let j =
                  4 *
                  (((row * N + y) * scale + u) * cv.width +
                    (f * N + x) * scale +
                    v);
                // Dither steel, worn cloth and leather without blurring contour pixels.
                if (size >= 80 && c !== ink) {
                  const n = (x * 23 + y * 47 + x * y * 3) % 17;
                  const k = n < 2 ? 0.73 : n > 14 ? 1.17 : 0.94;
                  c = shade(c, k);
                }
                data.data[j] = c >> 16;
                data.data[j + 1] = (c >> 8) & 255;
                data.data[j + 2] = c & 255;
                data.data[j + 3] = 255;
              }
          }
      }
    ctx.putImageData(data, 0, 0);
    return cv.toDataURL();
  }
  function icon(group, id) {
    const loot = group === 2,
      pass = group === 1,
      up = !group && id >= 16,
      k = up ? id - 16 : id;
    const w = group === 0 && id < 32;
    const m = loot
      ? [
          0x219dff,
          gold,
          0xeb2547,
          red,
          gold,
          gold,
          red,
          ice,
          0xad6cff,
          bone,
          wood,
          gold,
          0x5ae470,
          red,
          gold,
          0xc179ff,
          red,
          wood,
          ice,
          red,
          ice,
          steel,
          gold,
          gold,
        ][id]
      : pass
        ? [
            red,
            ice,
            steel,
            bone,
            ice,
            ice,
            gold,
            red,
            steel,
            red,
            0x52d762,
            steel,
            steel,
            wood,
            gold,
            gold,
            0xac6bb4,
            bone,
            red,
            steel,
            gold,
            ice,
            red,
            bone,
          ][id]
        : [
            0xed5426,
            gold,
            0xfa6321,
            0xa887ff,
            gold,
            ice,
            0x78dfc6,
            bone,
            steel,
            0x67b54d,
            gold,
            ice,
            gold,
            0xef2141,
            0xb077ef,
            red,
          ][k] || gold;
    if (!loot) {
      const trim = up ? gold : pass ? 0x66778f : 0x926642;
      for (let q = 0; q < 32; q++) {
        l(0, q, 31, q, shade(m, 0.09 + abs(23 - q) * 0.005));
        for (let d of [0, 31]) {
          px(q, d, trim);
          px(d, q, trim);
        }
      }
      for (let x of [2, 29]) for (let y of [2, 29]) orb(x, y, 1, trim);
      for (let q = 0; q < 23; q++)
        px(4 + ((q * 17) % 24), 4 + ((q * 7) % 23), shade(m, 0.34));
      if (up) {
        ring(16, 16, 12, shade(m, 0.52));
        for (let q = 0; q < 6; q++)
          star(16 + 11 * C((q * PI) / 3), 16 + 11 * S((q * PI) / 3), gold, 1);
      }
    }
    function jewel() {
      gem(16, 16, 10, 13, m);
      path(shade(m, 0.6), 6, 16, 13, 13, 23, 14, 26, 16, 17, 20, 6, 16);
      path(white, 13, 13, 16, 4, 20, 13);
      star(12, 12, white, 2);
    }
    function heart() {
      orb(12, 12, 6, m);
      orb(20, 12, 6, m);
      poly(m, 6, 13, 16, 27, 26, 13);
      poly(shade(m, 0.58), 20, 13, 26, 13, 16, 27);
      path(bone, 13, 16, 16, 14, 18, 17, 21, 13);
      star(11, 10, white);
    }
    function shield() {
      poly(steel, 5, 8, 16, 4, 27, 8, 25, 19, 16, 28, 7, 19);
      poly(shade(m, 0.5), 8, 10, 16, 6, 24, 10, 22, 18, 16, 25, 10, 18);
      path(white, 6, 8, 16, 4, 26, 8);
      rod(16, 7, 16, 23, gold);
      rod(10, 12, 22, 12, gold, 1);
      gem(16, 14, 3, 5, m);
    }
    function band() {
      ring(16, 17, 10, shade(m, 0.6), 9);
      ring(16, 16, 9, m, 8);
      ring(16, 15, 8, bone, 7);
      gem(16, 8, 4, 5, pass && id === 19 ? ice : red);
      star(9, 11, white);
    }
    function book() {
      rod(9, 7, 9, 24, wood, 3);
      poly(0x893530, 10, 5, 25, 7, 25, 26, 10, 25);
      path(gold, 10, 5, 25, 7, 25, 26, 10, 25, 10, 5);
      l(10, 23, 24, 24, bone);
      gem(17, 14, 5, 7, m);
    }
    function blade() {
      rod(6, 26, 13, 19, wood);
      rod(7, 15, 17, 25, gold);
      poly(k === 13 ? m : steel, 10, 19, 21, 7, 27, 4, 24, 11, 14, 22);
      path(white, 10, 19, 21, 7, 27, 4);
      l(14, 20, 24, 10, up ? gold : shade(m, 0.72), 2);
      orb(12, 20, 2, m);
    }
    if (w) {
      switch (k) {
        case 0:
        case 13:
          blade();
          break;
        case 1:
          path(bone, 5, 8, 14, 19, 24, 27);
          rod(5, 8, 16, 7, wood);
          rod(16, 7, 24, 15, gold);
          rod(24, 15, 24, 27, wood);
          l(5, 26, 26, 5, bone);
          gem(24, 7, 3, 4, m);
          break;
        case 2:
          for (let q = 0; q < 4; q++)
            poly(
              q % 2 ? gold : red,
              8 + q * 4,
              18,
              13 + q * 4,
              4 + q * 2,
              14 + q * 4,
              18,
            );
          orb(14, 18, 9, m);
          orb(12, 18, 5, gold);
          star(12, 18, white, 3);
          break;
        case 3:
        case 7:
          rod(6, 26, 19, 13, k === 7 ? wood : steel);
          gem(21, 10, 5, 7, m);
          path(white, 16, 13, 26, 4, 23, 14);
          if (k === 3) rod(5, 21, 16, 26, gold);
          break;
        case 4:
        case 9:
          band();
          for (let q = 0; q < 9; q++) {
            let a = q * 0.698;
            rod(
              16 + 9 * C(a),
              16 + 8 * S(a),
              16 + 12 * C(a + 0.3),
              16 + 12 * S(a + 0.3),
              m,
              1,
            );
          }
          break;
        case 5:
          poly(ice, 18, 4, 8, 17, 15, 17, 11, 28, 25, 12, 18, 12, 23, 4);
          path(white, 21, 5, 12, 15, 18, 15, 12, 25);
          break;
        case 6:
          rod(10, 27, 14, 5, wood);
          poly(steel, 5, 9, 12, 4, 21, 6, 27, 17, 19, 10, 11, 9);
          path(white, 5, 9, 12, 4, 21, 6, 27, 17);
          gem(14, 9, 2, 3, m);
          break;
        case 8:
        case 10:
          rod(7, 26, 23, 7, wood);
          rod(12, 6, 25, 17, steel, 4);
          if (k === 8) {
            poly(steel, 20, 13, 27, 11, 24, 23, 16, 19);
            l(16, 19, 24, 23, white);
          }
          gem(19, 11, 3, 5, gold);
          break;
        case 11:
          rod(8, 27, 19, 11, wood);
          gem(20, 10, 6, 8, ice);
          star(17, 9, white);
          break;
        case 12:
          book();
          break;
        case 14:
          ring(16, 16, 10, m);
          path(m, 16, 5, 24, 22, 7, 15, 25, 15, 9, 22, 16, 5);
          star(16, 16, white);
          break;
        case 15:
          heart();
      }
      if (up) {
        star(7, 7, bone);
        star(24, 23, gold);
        gem(16, 27, 3, 3, m);
      }
    } else if (pass) {
      switch (id) {
        case 0:
          blade();
          break;
        case 1:
        case 18:
          jewel();
          ring(16, 16, 11, gold, 5);
          break;
        case 2:
        case 11:
        case 12:
          shield();
          if (id === 11) for (let x of [8, 16, 24]) gem(x, 8, 2, 5, red);
          if (id === 2) rod(7, 9, 25, 9, steel, 3);
          break;
        case 3:
        case 4:
        case 13:
          for (let q = 0; q < 4; q++)
            rod(8 + q * 2, 18 + q * 2, 25, 5 + q * 4, m);
          rod(7, 25, 21, 14, gold);
          if (id === 13) rod(12, 23, 24, 24, wood, 3);
          if (id === 4) star(9, 9, ice, 4);
          break;
        case 5:
        case 6:
          if (id === 5) {
            orb(16, 16, 11, gold);
            orb(16, 16, 9, steel);
            path(ink, 16, 9, 16, 16, 21, 19);
          } else {
            rod(8, 7, 24, 24, steel);
            rod(24, 7, 8, 24, steel);
            rod(6, 6, 26, 6, gold);
            rod(6, 25, 26, 25, gold);
            gem(16, 11, 4, 4, gold);
          }
          break;
        case 7:
          ring(16, 16, 10, m);
          ring(16, 16, 6, gold);
          star(16, 16, white, 4);
          break;
        case 8:
          for (let q = 0; q < 3; q++) {
            rod(7 + q * 3, 24, 11 + q * 6, 9, wood);
            gem(11 + q * 6, 9, 3, 5, steel);
          }
          break;
        case 9:
          heart();
          break;
        case 10:
          for (let d of [-1, 1])
            for (let t of [-1, 1]) orb(16 + 5 * d, 15 + 5 * t, 5, m);
          l(16, 15, 11, 26, gold);
          break;
        case 14:
          book();
          break;
        case 15:
          orb(16, 15, 10, gold);
          ring(16, 15, 7, wood);
          gem(16, 15, 4, 6, bone);
          break;
        case 16:
          orb(16, 15, 9, m);
          l(10, 15, 21, 15, ink, 3);
          for (let d of [-1, 1]) {
            rod(16 + 6 * d, 12, 16 + 10 * d, 5, bone);
            px(16 + 4 * d, 15, red);
          }
          break;
        case 17:
          rod(16, 6, 16, 26, bone, 3);
          rod(7, 12, 25, 12, gold, 3);
          gem(16, 12, 3, 4, red);
          break;
        case 19:
        case 20:
          band();
          break;
        case 21:
        case 22:
          band();
          gem(id === 21 ? 11 : 21, 16, 5, 10, m);
          break;
        default:
          orb(16, 16, 10, bone);
          for (let x of [11, 21]) for (let y of [11, 21]) orb(x, y, 2, ink);
      }
    } else if (loot) {
      if (id >= 16) {
        switch (id) {
          case 16:
            blade();
            for (let j = 0; j < 5; j++)
              l(12 + j * 2, 16 - j * 2, 10 + j * 2, 10 - j, red, 2);
            star(19, 11, gold);
            break;
          case 17:
            rod(13, 8, 11, 22, wood, 5);
            rod(11, 23, 23, 24, wood, 4);
            for (let j = 0; j < 3; j++)
              rod(13, 9 + j * 4, 23, 4 + j * 4, steel, 1);
            break;
          case 18:
            ring(16, 16, 11, gold);
            ring(16, 16, 9, bone);
            gem(16, 16, 5, 10, ice);
            break;
          case 19:
            heart();
            for (let d of [-1, 1]) rod(16 + 5 * d, 13, 16 + d, 21, bone, 1);
            break;
          case 20:
            rod(7, 26, 21, 10, wood);
            rod(11, 6, 25, 16, steel, 4);
            path(ice, 8, 6, 5, 17, 11, 14, 7, 22);
            gem(18, 11, 3, 6, ice);
            break;
          case 21:
            poly(0x635c90, 5, 27, 11, 7, 16, 4, 21, 7, 27, 27, 17, 24);
            poly(ink, 13, 7, 19, 7, 23, 26, 10, 26);
            rod(10, 11, 22, 11, gold, 1);
            gem(16, 12, 2, 3, red);
            break;
          case 22:
            shield();
            star(16, 12, bone, 6);
            break;
          case 23:
            path(gold, 6, 4, 16, 17, 26, 4);
            gem(16, 18, 7, 10, gold);
            star(14, 17, bone);
            break;
        }
      } else if (id < 3) jewel();
      else if (id === 3) heart();
      else if (id === 4 || id === 5) {
        orb(16, 18, 10, m);
        if (id === 5) {
          orb(16, 17, 10, wood);
          rod(12, 7, 20, 7, gold);
          rod(11, 10, 21, 10, wood);
        }
        ring(16, 18, 7, gold);
        gem(16, 18, 3, 5, bone);
      } else if (id === 6) {
        for (let d of [-1, 1]) {
          rod(16 + d * 7, 8, 16 + d * 7, 21, red, 4);
          rod(16 + d * 7, 6, 16 + d * 7, 10, steel, 4);
        }
        rod(10, 22, 22, 22, steel, 4);
      } else if (id === 7) {
        orb(16, 16, 11, gold);
        orb(16, 16, 9, ice);
        path(ink, 16, 9, 16, 16, 22, 14);
      } else if (id === 11) {
        ring(16, 16, 10, gold);
        rod(16, 5, 16, 26, white);
        rod(9, 13, 23, 13, white);
        gem(16, 13, 3, 4, ice);
      } else if (id === 8) {
        orb(16, 19, 9, m);
        rod(16, 11, 16, 5, ice, 3);
        rod(12, 5, 20, 5, gold);
        star(12, 16, white);
      } else if (id === 9) {
        rod(16, 5, 16, 27, gold, 3);
        rod(7, 12, 25, 12, bone, 3);
        gem(16, 12, 3, 4, red);
      } else if (id === 10) {
        rod(6, 25, 18, 14, bone);
        orb(19, 13, 8, wood);
        orb(16, 16, 6, wood);
        star(18, 9, gold);
      } else if (id === 12) {
        for (let d of [-1, 1])
          for (let t of [-1, 1]) orb(16 + 5 * d, 15 + 5 * t, 5, m);
        l(16, 15, 11, 26, gold);
      } else if (id === 13) {
        poly(red, 5, 26, 12, 19, 16, 8, 24, 11, 18, 22);
        rod(19, 11, 24, 5, 0x5d9848);
        l(12, 21, 18, 12, gold);
      } else {
        orb(16, 14, 11, wood, 7);
        for (let y = 14; y <= 25; y++)
          l(5, y, 27, y, shade(wood, y % 4 ? 0.73 : 0.4));
        for (let x of [6, 25]) rod(x, 11, x, 25, m);
        rod(5, 15, 26, 15, m);
        gem(16, 17, 4, 6, m);
      }
    } else {
      if (id === 32) {
        blade();
        rod(7, 6, 24, 24, wood);
        rod(6, 12, 14, 5, steel, 3);
        gem(16, 16, 4, 5, red);
      } else if (id === 33) {
        orb(16, 16, 10, ice);
        ellipse(13, 13, 8, 8, ink);
        star(11, 11, gold, 5);
        rod(7, 24, 25, 6, white, 1);
      } else if (id === 34) {
        for (let q = -2; q <= 2; q++)
          gem(16 + 5 * q, 13 + abs(q), 2, 8 - abs(q), 0x77df8e);
        rod(6, 20, 26, 20, gold);
        gem(16, 19, 3, 5, red);
      } else if (id === 35) {
        ring(16, 16, 11, steel);
        for (let d of [-1, 1]) {
          let x = 16 + 5 * d;
          rod(x, 8, x, 24, gold);
          path(white, x - 6 * d, 12, x, 6, x + 5 * d, 10);
        }
        star(16, 16, 0xd990ff, 3);
      } else {
        switch (id) {
          case 36:
            orb(16, 12, 8, gold);
            orb(16, 10, 6, red, 3);
            rod(16, 18, 16, 24, gold);
            rod(10, 25, 22, 25, gold);
            break;
          case 37:
          case 38:
          case 45:
          case 46:
            icon(2, { 37: 5, 38: 14, 45: 10, 46: 9 }[id]);
            break;
          case 39:
          case 42:
            for (let j = 6; j < 26; j++)
              l(9, j, 23, j, id === 39 ? 0x552672 : wood);
            path(gold, 9, 6, 23, 6, 23, 26, 9, 26, 9, 6);
            if (id === 39) gem(16, 16, 5, 8, 0xb77af3);
            else {
              l(16, 9, 16, 22, bone);
              l(12, 13, 20, 13, bone);
            }
            break;
          case 40:
            star(16, 16, gold, 11);
            gem(16, 16, 7, 8, red);
            break;
          case 41:
            orb(16, 16, 11, 0xb566ec);
            ellipse(20, 13, 9, 9, ink);
            star(20, 13, ice);
            break;
          case 43:
            ring(16, 12, 6, steel);
            orb(16, 19, 8, red, 6);
            l(16, 17, 16, 22, ink, 2);
            break;
          case 44:
            orb(16, 14, 7, gold, 9);
            rod(7, 21, 25, 21, wood);
            orb(16, 24, 2, bone);
            break;
          case 47:
            orb(16, 18, 7, gold);
            rod(13, 17, 13, 5, gold, 2);
            rod(13, 19, 6, 15, gold);
            star(19, 8, white);
        }
      }
    }
  }
  function shot(row, f) {
    const a = (f * PI) / 4;
    if (row === 0 || row === 1) {
      rod(4, 16, 21, 16, row ? gold : wood, 1);
      poly(steel, 19, 11, 29, 16, 19, 21, 21, 16);
      l(20, 12, 28, 16, white);
      for (let d of [-1, 1]) rod(10, 16, 4, 16 + 4 * d, row ? ice : bone, 1);
      if (row) star(19, 16, gold, 2);
    } else if (row === 2) {
      for (let q = -2; q <= 2; q++) {
        let y = 16 + q * 2;
        poly(
          q % 2 ? red : gold,
          22,
          y - 4,
          3 + R(2 * S(a + q)),
          y + R(S(a) * 3),
          22,
          y + 5,
        );
      }
      orb(20, 16, 7, 0xf86a24);
      orb(20, 16, 4, gold);
      star(19, 15, white);
    } else if (row === 3) {
      let x = 16 + R(8 * C(a)),
        y = 16 + R(8 * S(a));
      rod(32 - x, 32 - y, x, y, wood);
      rod(x - 5 * S(a), y + 5 * C(a), x + 5 * S(a), y - 5 * C(a), steel, 3);
      gem(x, y, 2, 3, gold);
    } else if (row === 4 || row === 5) {
      const c = row === 4 ? ice : gold;
      poly(c, 2, 16, 17, 10, 29, 16, 17, 22);
      path(white, 2, 16, 18, 15, 29, 16);
      star(16 + R(6 * C(a)), 15, white);
      if (row === 5) l(6, 19, 23, 19, ice);
    } else if (row === 6 || row === 7) {
      rod(9, 26, 14, 5, wood);
      poly(steel, 5, 10, 14, 4, 23, 7, 28, 18, 18, 11, 10, 9);
      path(white, 5, 10, 14, 4, 23, 7, 28, 18);
      gem(14, 8, 3, 4, row === 6 ? ice : red);
    } else {
      orb(16, 16, 8, red);
      ring(16, 16, 8, 0xff733a);
      star(16, 16, gold, 4);
    }
    star(16 + R(10 * C(a)), 16 + R(9 * S(a)), row === 8 ? red : bone, 1);
  }
  return {
    "spells.png": atlas(32, 8, 9, shot),
    "arms.png": atlas(32, 8, 6, (r, f) => icon(0, r * 8 + f), 2),
    "charms.png": atlas(32, 6, 4, (r, f) => icon(1, r * 6 + f), 2),
    "spoils.png": atlas(32, 8, 3, (r, f) => icon(2, r * 8 + f), 2),
  };
}
