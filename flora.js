/**
 * Flora
 * Shared night-garden artwork: roses, peonies, blossoms, leaves, petals and butterflies.
 * Everything is painted once into small canvases, then stamped, so scenes stay smooth on phones.
 */
(function () {
  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  function seeded(seed) {
    let s = (seed * 9301 + 49297) % 233280;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)));
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function makeCanvas(w, h = w) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  /* ------------------------------------------------------------------
     Flowers
     ------------------------------------------------------------------ */

  /** One petal pointing up from the flower's middle: dark at the base, lit along its rim. */
  function petal(g, R, o) {
    const { angle, len, wid, base, tip, rim, notch = 0, shadow = 0.5, start = 0 } = o;
    g.save();
    g.rotate(angle);
    g.beginPath();
    g.moveTo(0, -start);
    g.bezierCurveTo(wid * 0.55, -start - len * 0.1, wid * 1.08, -len * 0.62, wid * 0.52, -len * 0.95);
    if (notch) {
      g.quadraticCurveTo(wid * 0.22, -len * 1.04, 0, -len * (1 - notch));
      g.quadraticCurveTo(-wid * 0.22, -len * 1.04, -wid * 0.52, -len * 0.95);
    } else {
      g.quadraticCurveTo(0, -len * 1.07, -wid * 0.52, -len * 0.95);
    }
    g.bezierCurveTo(-wid * 1.08, -len * 0.62, -wid * 0.55, -start - len * 0.1, 0, -start);
    g.closePath();

    const f = g.createRadialGradient(0, 0, len * 0.08, 0, 0, len * 1.04);
    f.addColorStop(0, css(base));
    f.addColorStop(0.5, css(mix(base, tip, 0.45)));
    f.addColorStop(0.86, css(tip));
    f.addColorStop(1, css(rim));
    g.shadowColor = `rgba(16,0,8,${shadow})`;
    g.shadowBlur = R * 0.12;
    g.fillStyle = f;
    g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = css(rim, 0.4);
    g.lineWidth = Math.max(0.5, R * 0.014);
    g.stroke();
    g.restore();
  }

  function stamens(g, R, n, len, col, rnd) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.3;
      const l = len * (0.65 + rnd() * 0.5);
      g.strokeStyle = css(col, 0.6);
      g.lineWidth = Math.max(0.5, R * 0.016);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * l, Math.sin(a) * l);
      g.stroke();
      g.fillStyle = css(mix(col, [255, 255, 255], 0.35));
      g.beginPath();
      g.arc(Math.cos(a) * l, Math.sin(a) * l, R * 0.034, 0, TAU);
      g.fill();
    }
  }

  /** Paint a flower of radius R at the origin. Species ids match the portrait data (0-5). */
  function paintFlower(g, R, species, colour, centre, seed) {
    const rnd = seeded(seed);
    // Pale blooms shade towards dusty rose, deep ones towards near-black wine
    const pale = clamp((colour[1] - 90) / 110, 0, 1);
    const grey = Math.max(...colour) - Math.min(...colour) < 8; // neutral templates for the portraits
    const shade = grey ? [70, 66, 66] : mix([22, 0, 10], [158, 58, 84], pale);
    const deep = mix(colour, shade, 0.7);
    const dark = mix(colour, shade, 0.36);
    const light = mix(colour, [255, 226, 224], 0.08 + pale * 0.3);
    const rim = mix(colour, [255, 238, 234], 0.3 + pale * 0.34);
    const ring = (count, len, wid, rot, t, extra = {}) => {
      for (let i = 0; i < count; i++) {
        petal(g, R, {
          angle: rot + (i / count) * TAU + (rnd() - 0.5) * 0.2,
          len: R * len * (0.95 + rnd() * 0.1),
          wid: R * wid,
          base: mix(deep, dark, t),
          tip: mix(dark, light, 0.35 + t * 0.55),
          rim,
          ...extra,
        });
      }
    };

    if (species === 0) {
      // Garden rose: wide cupped petals closing into a spiral heart
      ring(5, 1.0, 0.72, 0.2, 0.55);
      ring(5, 0.88, 0.66, 0.82, 0.7);
      ring(5, 0.7, 0.54, 0.35, 0.6);
      ring(4, 0.53, 0.44, 1.0, 0.8);
      ring(3, 0.38, 0.36, 0.3, 0.6);
      g.fillStyle = css(deep);
      g.beginPath();
      g.arc(0, 0, R * 0.17, 0, TAU);
      g.fill();
      g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const r = R * (0.225 - i * 0.05);
        g.strokeStyle = css(mix(dark, rim, 0.35 + i * 0.12), 0.9);
        g.lineWidth = R * 0.038;
        g.beginPath();
        g.arc(0, 0, r, i * 1.9, i * 1.9 + 3.5);
        g.stroke();
      }
    } else if (species === 1) {
      // Daisy
      ring(13, 0.98, 0.17, 0.1, 0.65, { shadow: 0.3 });
      ring(13, 0.9, 0.17, 0.34, 1, { shadow: 0.3 });
      const d = g.createRadialGradient(-R * 0.07, -R * 0.07, 0, 0, 0, R * 0.27);
      d.addColorStop(0, css(mix(centre, [255, 244, 210], 0.4)));
      d.addColorStop(0.7, css(centre));
      d.addColorStop(1, css(mix(centre, [60, 20, 0], 0.55)));
      g.fillStyle = d;
      g.beginPath();
      g.arc(0, 0, R * 0.26, 0, TAU);
      g.fill();
      for (let i = 0; i < 30; i++) {
        const r = R * 0.23 * Math.sqrt(i / 30);
        g.fillStyle = i % 2 ? css(mix(centre, [90, 40, 0], 0.5), 0.7) : css([255, 240, 200], 0.6);
        g.beginPath();
        g.arc(Math.cos(i * 2.4) * r, Math.sin(i * 2.4) * r, R * 0.019, 0, TAU);
        g.fill();
      }
    } else if (species === 2) {
      // Peony: ruffled, many-petalled
      ring(8, 1.0, 0.46, 0, 0.5, { notch: 0.1 });
      ring(8, 0.88, 0.42, 0.4, 0.75, { notch: 0.14 });
      ring(7, 0.72, 0.36, 0.1, 0.6, { notch: 0.12 });
      ring(7, 0.55, 0.3, 0.5, 0.9, { notch: 0.16 });
      ring(6, 0.38, 0.22, 0.2, 0.75, { notch: 0.14 });
      stamens(g, R, 9, R * 0.15, centre, rnd);
    } else if (species === 3) {
      // Cherry blossom
      ring(5, 1.0, 0.6, 0, 0.95, { notch: 0.16, shadow: 0.34 });
      const c = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.42);
      c.addColorStop(0, css(mix(colour, [176, 24, 70], 0.7), 0.85));
      c.addColorStop(1, css(mix(colour, [176, 24, 70], 0.7), 0));
      g.fillStyle = c;
      g.beginPath();
      g.arc(0, 0, R * 0.42, 0, TAU);
      g.fill();
      stamens(g, R, 12, R * 0.34, centre, rnd);
    } else if (species === 4) {
      // Ranunculus: tight concentric layers
      [[9, 1.0, 0.44], [9, 0.85, 0.4], [8, 0.7, 0.36], [7, 0.55, 0.3], [6, 0.4, 0.25], [5, 0.26, 0.18]]
        .forEach(([n, l, w], i) => ring(n, l, w, i * 0.37, 0.45 + (i % 2) * 0.35, { shadow: 0.6 }));
      g.fillStyle = css(mix(deep, [40, 70, 30], 0.4));
      g.beginPath();
      g.arc(0, 0, R * 0.08, 0, TAU);
      g.fill();
    } else {
      // Cosmos
      ring(8, 1.0, 0.38, 0, 0.7, { notch: 0.09, shadow: 0.4 });
      ring(8, 0.9, 0.34, 0.39, 1, { notch: 0.09, shadow: 0.4 });
      g.fillStyle = css(mix(centre, [80, 34, 0], 0.35));
      g.beginPath();
      g.arc(0, 0, R * 0.17, 0, TAU);
      g.fill();
      stamens(g, R, 14, R * 0.17, centre, rnd);
    }
  }

  const FLOWER_SIZE = 384;
  const FLOWER_R = 0.34; // painted radius as a share of the sprite, leaving room for its glow

  /** Halved copies of a sprite, so small stamps stay crisp instead of shimmering. */
  function withMips(c) {
    const chain = [c];
    while (chain[chain.length - 1].width > 60) {
      const from = chain[chain.length - 1];
      const to = makeCanvas(from.width / 2, from.height / 2);
      const g = to.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(from, 0, 0, to.width, to.height);
      chain.push(to);
    }
    return chain;
  }
  const RATIO = Math.min(window.devicePixelRatio || 1, 2);
  function level(chain, px) {
    let i = 0;
    while (i < chain.length - 1 && chain[i + 1].width >= px * RATIO) i++;
    return chain[i];
  }

  function flowerSprite(draw, colour, glow) {
    const c = makeCanvas(FLOWER_SIZE);
    const g = c.getContext('2d');
    g.translate(FLOWER_SIZE / 2, FLOWER_SIZE / 2);
    const R = FLOWER_SIZE * FLOWER_R;
    if (glow) {
      const h = g.createRadialGradient(0, 0, R * 0.6, 0, 0, FLOWER_SIZE / 2);
      h.addColorStop(0, css(colour, glow));
      h.addColorStop(0.5, css(colour, glow * 0.3));
      h.addColorStop(1, css(colour, 0));
      g.fillStyle = h;
      g.fillRect(-FLOWER_SIZE / 2, -FLOWER_SIZE / 2, FLOWER_SIZE, FLOWER_SIZE);
    }
    draw(g, R);
    return withMips(c);
  }

  /*
   * Roses rendered from 3D models (assets/roses.webp), 8 cells across:
   * cells 0-14 from above, 15-29 turned to the side, 30-35 neutral ones that are
   * tinted for the portraits, 36-39 leaves.
   * sp: which neutral rose (0-5) has the same shape.
   */
  const CELL = 320;
  const ROSES = [
    { c: '#c30b1d', tone: 'crimson', sp: 0 }, // Red Naomi
    { c: '#4a0310', tone: 'crimson', sp: 0 }, // Black Baccara
    { c: '#e94f86', tone: 'rose', sp: 5 }, // pink hybrid tea
    { c: '#f3b9bd', tone: 'blush', sp: 5 }, // Sweet Avalanche
    { c: '#f4efe4', tone: 'pearl', sp: 0 }, // White Avalanche
    { c: '#f6c21c', tone: 'gold', sp: 0 }, // yellow
    { c: '#ee5a18', tone: 'gold', sp: 0 }, // orange
    { c: '#f3bd92', tone: 'peach', sp: 4 }, // Juliet
    { c: '#bd97d2', tone: 'lilac', sp: 5 }, // Ocean Song
    { c: '#e580a4', tone: 'rose', sp: 2 }, // cabbage rose
    { c: '#dd6a70', tone: 'peach', sp: 0 }, // Fire and Ice
    { c: '#ee91a8', tone: 'rose', sp: 1 }, // spray rose
    { c: '#cb1530', tone: 'crimson', sp: 1 }, // miniature
    { c: '#f6bccd', tone: 'blush', sp: 3 }, // wild rose
    { c: '#a80d20', tone: 'crimson', sp: 0 }, // bud
  ];
  const VARIANTS = [];
  const byTone = {};
  const NEUTRAL = [];
  const pick = (list, r = Math.random()) => list[Math.floor(r * list.length) % list.length];
  const pickTone = (tone, r) => pick(byTone[tone], r);

  function addVariant(v, colour, draw) {
    const item = { ...v, colour, plain: flowerSprite(draw, colour, 0), glow: flowerSprite(draw, colour, 0.3) };
    VARIANTS.push(item);
    (byTone[v.tone] = byTone[v.tone] || []).push(item);
  }

  function buildFromAtlas(img) {
    const cell = (i) => [(i % 8) * CELL, Math.floor(i / 8) * CELL, CELL, CELL];
    ROSES.forEach((v, i) => {
      [i, i + 15].forEach((n) => addVariant(v, hex(v.c), (g, R) => {
        const s = R * 2.08;
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, ...cell(n), -s / 2, -s / 2, s, s);
      }));
    });
    for (let i = 0; i < 6; i++) {
      const c = makeCanvas(96);
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, ...cell(30 + i), 0, 0, 96, 96);
      NEUTRAL.push(c);
    }
    for (let i = 0; i < 4; i++) {
      const c = makeCanvas(CELL / 2, CELL);
      c.getContext('2d').drawImage(img, (cell(36 + i)[0]) + CELL / 4, cell(36 + i)[1], CELL / 2, CELL, 0, 0, CELL / 2, CELL);
      LEAVES[i] = withMips(c);
    }
  }

  /** Painted stand-ins, used only if the rendered roses cannot be loaded. */
  function buildPainted() {
    const shape = [0, 4, 2, 3, 4, 2];
    ROSES.forEach((v, i) => addVariant(v, hex(v.c), (g, R) => paintFlower(g, R, shape[v.sp], hex(v.c), hex('#f0c069'), i + 11)));
    shape.forEach((sp, i) => {
      const c = makeCanvas(96);
      const g = c.getContext('2d');
      g.translate(48, 48);
      paintFlower(g, 44, sp, [246, 244, 242], [255, 246, 224], i * 7 + 3);
      NEUTRAL.push(c);
    });
  }

  const ready = new Promise((done) => {
    const img = new Image();
    img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => {
      buildFromAtlas(img);
      done();
    });
    img.onerror = () => {
      buildPainted();
      done();
    };
    img.src = 'assets/roses.webp';
  });

  /** Stamp a flower so its painted radius is `r` px. */
  function stampFlower(ctx, sprite, x, y, r, rot, alpha = 1) {
    const s = r / FLOWER_R;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha *= alpha;
    ctx.drawImage(level(sprite, s), -s / 2, -s / 2, s, s);
    ctx.restore();
  }

  /* ------------------------------------------------------------------
     Leaves and loose petals
     ------------------------------------------------------------------ */
  const LEAVES = ['#1d4a2c', '#17402a', '#2b5a30', '#123423'].map((h) => {
    const col = hex(h);
    const c = makeCanvas(64, 128);
    const g = c.getContext('2d');
    g.translate(32, 124);
    const f = g.createLinearGradient(-26, 0, 26, 0);
    f.addColorStop(0, css(mix(col, [150, 196, 150], 0.22)));
    f.addColorStop(0.49, css(col));
    f.addColorStop(0.51, css(mix(col, [0, 8, 6], 0.38)));
    f.addColorStop(1, css(mix(col, [0, 8, 6], 0.18)));
    g.fillStyle = f;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(34, -28, 30, -84, 0, -120);
    g.bezierCurveTo(-30, -84, -34, -28, 0, 0);
    g.fill();
    g.strokeStyle = css(mix(col, [190, 220, 180], 0.35), 0.5);
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -114);
    for (let i = 1; i < 7; i++) {
      const y = -14 * i - 4;
      const w = 20 * Math.sin((i / 7.4) * Math.PI);
      g.moveTo(0, y);
      g.lineTo(w, y - 12);
      g.moveTo(0, y);
      g.lineTo(-w, y - 12);
    }
    g.stroke();
    return withMips(c);
  });
  function stampLeaf(ctx, i, x, y, len, rot, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha *= alpha;
    ctx.drawImage(level(LEAVES[i % LEAVES.length], len * 0.5), -len * 0.25, -len, len * 0.5, len);
    ctx.restore();
  }

  const PETALS = ['#b5123c', '#d4486f', '#efaab4', '#f6d5d6', '#f7e6de'].map((h) => {
    const col = hex(h);
    const c = makeCanvas(48);
    const g = c.getContext('2d');
    g.translate(24, 42);
    petal(g, 20, {
      angle: 0, len: 36, wid: 20,
      base: mix(col, [40, 0, 16], 0.42), tip: col, rim: mix(col, [255, 246, 240], 0.5), notch: 0.08, shadow: 0,
    });
    return c;
  });
  function stampPetal(ctx, i, x, y, size, rot, turn, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(turn, 1);
    ctx.globalAlpha *= alpha;
    ctx.drawImage(PETALS[i % PETALS.length], -size, -size, size * 2, size * 2);
    ctx.restore();
  }

  const MOTE = (() => {
    const c = makeCanvas(32);
    const g = c.getContext('2d');
    const f = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    f.addColorStop(0, 'rgba(255,248,236,1)');
    f.addColorStop(0.22, 'rgba(255,214,206,.75)');
    f.addColorStop(1, 'rgba(240,140,160,0)');
    g.fillStyle = f;
    g.fillRect(0, 0, 32, 32);
    return c;
  })();

  /* ------------------------------------------------------------------
     Butterflies
     ------------------------------------------------------------------ */
  const U = 84; // sprite pixels per wing unit
  const WINGS = [
    { base: '#e8809a', inner: '#ffd9dc', edge: '#4a0f26', spot: '#fff0ec' }, // blush
    { base: '#c01c48', inner: '#f4728a', edge: '#2a0614', spot: '#ffd9d2' }, // ruby
    { base: '#f3dcd6', inner: '#fffaf4', edge: '#8a5a64', spot: '#c23a62' }, // pearl
    { base: '#ec9147', inner: '#ffd08a', edge: '#2c110b', spot: '#fff3df' }, // monarch
    { base: '#6d9fe0', inner: '#d3e8ff', edge: '#101c3e', spot: '#f2f8ff' }, // moonlit blue
  ].map((w) => {
    const col = { base: hex(w.base), inner: hex(w.inner), edge: hex(w.edge), spot: hex(w.spot) };
    const c = makeCanvas(U * 1.7, U * 2.3);
    const g = c.getContext('2d');
    g.translate(U * 0.12, U * 1.22);
    g.scale(U, U);

    const fore = new Path2D('M0 -.04C.2 -.5 .7 -.98 1.2 -1.04C1.38 -1.04 1.36 -.82 1.27 -.66C1.3 -.52 1.18 -.44 1.14 -.34C1.1 -.2 .98 -.16 .88 -.05C.6 .06 .24 .07 0 .03Z');
    const hind = new Path2D('M0 0C.34 -.06 .72 -.03 .93 .15C1.06 .26 1.0 .4 1.0 .5C.98 .62 .86 .66 .82 .78C.72 .92 .6 .9 .5 .86C.36 .8 .3 .62 .22 .46C.14 .32 .05 .2 0 .1Z');

    const wing = (path, veins, dots, reach) => {
      g.save();
      g.shadowColor = css(col.base, 0.75);
      g.shadowBlur = U * 0.12;
      const f = g.createRadialGradient(0.05, 0, 0.04, 0.1, 0, reach);
      f.addColorStop(0, css(mix(col.base, col.edge, 0.45)));
      f.addColorStop(0.24, css(col.base));
      f.addColorStop(0.55, css(col.inner));
      f.addColorStop(0.8, css(col.base));
      f.addColorStop(1, css(mix(col.base, col.edge, 0.55)));
      g.fillStyle = f;
      g.fill(path);
      g.restore();

      g.save();
      g.clip(path);
      g.strokeStyle = css(col.edge, 0.88);
      g.lineWidth = 0.19;
      g.stroke(path);
      g.lineWidth = 0.021;
      g.strokeStyle = css(col.edge, 0.6);
      veins.forEach(([x, y, cx, cy]) => {
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(cx, cy, x, y);
        g.stroke();
      });
      g.fillStyle = css(col.spot, 0.95);
      dots.forEach(([x, y, r]) => {
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      });
      g.restore();
    };
    wing(hind,
      [[0.95, 0.2, 0.5, 0], [0.98, 0.45, 0.5, 0.12], [0.8, 0.76, 0.42, 0.28], [0.52, 0.86, 0.24, 0.36]],
      [[0.93, 0.29, 0.028], [0.92, 0.46, 0.032], [0.8, 0.65, 0.032], [0.63, 0.81, 0.028]], 1.12);
    wing(fore,
      [[1.24, -0.98, 0.5, -0.6], [1.26, -0.74, 0.55, -0.44], [1.2, -0.5, 0.56, -0.28], [1.08, -0.28, 0.54, -0.13], [0.86, -0.06, 0.46, -0.02]],
      [[1.23, -0.92, 0.036], [1.22, -0.74, 0.04], [1.17, -0.57, 0.036], [1.08, -0.38, 0.034], [0.96, -0.2, 0.03]], 1.55);
    return c;
  });

  class Butterfly {
    constructor(x, y, size, kind = Math.floor(Math.random() * WINGS.length)) {
      this.x = x;
      this.y = y;
      this.size = size;
      this.kind = kind % WINGS.length;
      this.vx = (Math.random() - 0.5) * 60;
      this.vy = (Math.random() - 0.5) * 30;
      this.phase = Math.random() * TAU;
      this.rate = 11 + Math.random() * 5;
      this.wander = Math.random() * TAU;
      this.heading = Math.random() * TAU;
      this.bank = 0;
      this.glide = 0;
      this.tx = x;
      this.ty = y;
      this.retarget = 0;
      this.perch = null;
      this.dust = Math.random();
      this.alpha = 1;
    }

    /** Steer towards (tx, ty) in loose, dipping arcs with short glides between wing beats. */
    update(dt, speed = 70) {
      this.wander += dt * 2.3;
      const dx = this.tx - this.x;
      const dy = this.ty - this.y;
      const d = Math.hypot(dx, dy) || 1;

      if (this.perch && d < 7) {
        this.x = lerp(this.x, this.tx, Math.min(1, dt * 7));
        this.y = lerp(this.y, this.ty, Math.min(1, dt * 7));
        this.vx = this.vy = 0;
        this.phase += dt * 1.7;
        this.turnTo(this.perch.rot, dt * 3);
        this.bank = lerp(this.bank, 0, dt * 4);
        return;
      }
      const go = this.perch ? speed * clamp(d / 60, 0.35, 1.5) : speed;
      const loose = this.perch ? clamp(d / 160, 0, 1) : 1;
      const ax = (dx / d) * go + Math.sin(this.wander) * 34 * loose;
      const ay = (dy / d) * go + Math.cos(this.wander * 1.37) * 30 * loose;
      this.vx = lerp(this.vx, ax, Math.min(1, dt * 2.4));
      this.vy = lerp(this.vy, ay, Math.min(1, dt * 2.4));
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      this.glide -= dt;
      if (this.glide < -1.4 - this.dust) this.glide = 0.32;
      this.phase += dt * (this.glide > 0 ? 2.2 : this.rate);
      const before = this.heading;
      this.turnTo(Math.atan2(this.vy, this.vx) + Math.PI / 2, dt * 3.4);
      this.bank = lerp(this.bank, clamp((this.heading - before) / Math.max(dt, 0.001) / 3, -1, 1), dt * 5);
    }

    turnTo(angle, amount) {
      let diff = (angle - this.heading) % TAU;
      if (diff > Math.PI) diff -= TAU;
      if (diff < -Math.PI) diff += TAU;
      this.heading += diff * Math.min(1, amount);
    }

    draw(ctx, alpha = 1) {
      const s = this.size;
      // Slow opening, quicker snap shut
      const beat = 0.5 + 0.5 * Math.sin(this.phase + 0.45 * Math.sin(this.phase));
      const open = lerp(0.16, 1, beat);
      const lift = (1 - open) * 0.32;
      const spr = WINGS[this.kind];
      const k = s / U;
      ctx.save();
      ctx.globalAlpha *= alpha * this.alpha;
      ctx.translate(this.x, this.y - (this.perch ? 0 : (beat - 0.5) * s * 0.3));
      ctx.rotate(this.heading);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.transform(side * open * (1 - side * this.bank * 0.24), -lift, 0, 1, 0, 0);
        ctx.drawImage(spr, -U * 0.12 * k, -U * 1.22 * k, spr.width * k, spr.height * k);
        ctx.restore();
      }
      ctx.fillStyle = '#1c0a10';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.14, s * 0.062, s * 0.4, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -s * 0.27, s * 0.075, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,205,205,.7)';
      ctx.lineWidth = Math.max(0.5, s * 0.028);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.3);
      ctx.quadraticCurveTo(-s * 0.08, -s * 0.6, -s * 0.28, -s * 0.76);
      ctx.moveTo(0, -s * 0.3);
      ctx.quadraticCurveTo(s * 0.08, -s * 0.6, s * 0.28, -s * 0.76);
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------
     Backdrop: a wall of night foliage, soft and out of focus at the back
     ------------------------------------------------------------------ */
  function foliage(w, h, { blooms = 26, seed = 5 } = {}) {
    const rnd = seeded(seed);
    const out = makeCanvas(w, h);
    const g = out.getContext('2d');
    g.fillStyle = '#0a0b0f';
    g.fillRect(0, 0, w, h);
    const unit = clamp(Math.max(w, h) / 9, 74, 150);

    // Drawn tiny and enlarged, which blurs it in every browser
    const layer = (scale, leaves, flowers, alpha) => {
      const c = makeCanvas(w * scale, h * scale);
      const k = c.getContext('2d');
      k.scale(scale, scale);
      for (let i = 0; i < leaves; i++) {
        stampLeaf(k, Math.floor(rnd() * 4), rnd() * w, rnd() * h * 1.05, unit * (0.7 + rnd() * 0.8), rnd() * TAU, 0.5 + rnd() * 0.5);
      }
      for (let i = 0; i < flowers; i++) {
        const v = pick(rnd() < 0.62 ? byTone.crimson : rnd() < 0.6 ? byTone.rose : byTone.blush, rnd());
        stampFlower(k, v.plain, rnd() * w, rnd() * h * 0.8, unit * (0.16 + rnd() * 0.2), rnd() * TAU, 0.75);
      }
      g.globalAlpha = alpha;
      g.imageSmoothingQuality = 'high';
      g.drawImage(c, 0, 0, w, h);
      g.globalAlpha = 1;
    };
    const area = (w * h) / (unit * unit);
    layer(0.06, area * 5, blooms * 1.5, 0.72);
    layer(0.16, area * 3, blooms, 0.6);

    // Falls away to near-black navy towards the bottom, darker at the edges
    let f = g.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, 'rgba(8,8,14,.42)');
    f.addColorStop(0.4, 'rgba(8,8,14,.3)');
    f.addColorStop(0.74, 'rgba(10,9,17,.82)');
    f.addColorStop(1, 'rgba(10,9,17,.97)');
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
    f = g.createRadialGradient(w / 2, h * 0.42, Math.min(w, h) * 0.2, w / 2, h * 0.45, Math.max(w, h) * 0.72);
    f.addColorStop(0, 'rgba(6,5,10,.1)');
    f.addColorStop(1, 'rgba(6,5,10,.74)');
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
    return out;
  }

  window.Flora = {
    TAU, clamp, lerp, mix, css, hex, seeded, makeCanvas,
    paintFlower, stampFlower, stampLeaf, stampPetal,
    ready, neutral: NEUTRAL, variants: VARIANTS, byTone, pick, pickTone,
    MOTE, WING_KINDS: WINGS.length, PETAL_KINDS: PETALS.length,
    Butterfly, foliage,
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
})();
