/**
 * GardenExperience
 * One canvas, four moments:
 *   garden   a moonlit bed of roses blooms open, butterflies drift through it
 *   ascent   the blooms lift off and trace a heart
 *   heart    the finished flower heart beats softly, butterflies settle on it
 *   portrait 2,600 small flowers form each of the four photos in turn
 */
(function () {
  const F = window.Flora;
  const { TAU, clamp, lerp } = F;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeBack = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

  const GARDEN_SECONDS = 7.5;
  const HEART_BUILD = 4.1; // last flower lands
  const HEART_SECONDS = 11;
  const PORTRAIT_SECONDS = 8;
  const MORPH = 2.3;
  const TINT = 80; // px, size of one tinted portrait flower

  // Where her face sits in each photo [x, y, half-width, half-height]: flowers thin out here
  const FACES = [[0.57, 0.41, 0.15, 0.29], [0.62, 0.44, 0.24, 0.42], [0.45, 0.34, 0.25, 0.28], [0.59, 0.35, 0.26, 0.31]];

  /** Heart curve, x and y in about -1..1, starting at the notch and running clockwise. */
  function heartPoint(t) {
    const s = Math.sin(t);
    return [
      (16 * s * s * s) / 17,
      -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 15.4,
    ];
  }
  const OUTLINE = Array.from({ length: 361 }, (_, i) => heartPoint((i / 360) * TAU));
  function insideHeart(x, y) {
    let inside = false;
    for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
      const [xi, yi] = OUTLINE[i];
      const [xj, yj] = OUTLINE[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  /** n points evenly spaced along the outline. */
  function alongHeart(n) {
    const len = [0];
    for (let i = 1; i < OUTLINE.length; i++) {
      len.push(len[i - 1] + Math.hypot(OUTLINE[i][0] - OUTLINE[i - 1][0], OUTLINE[i][1] - OUTLINE[i - 1][1]));
    }
    const total = len[len.length - 1];
    const pts = [];
    let k = 1;
    for (let i = 0; i < n; i++) {
      const d = (i / n) * total;
      while (len[k] < d) k++;
      const f = (d - len[k - 1]) / (len[k] - len[k - 1] || 1);
      pts.push([lerp(OUTLINE[k - 1][0], OUTLINE[k][0], f), lerp(OUTLINE[k - 1][1], OUTLINE[k][1], f), i / n]);
    }
    return pts;
  }

  class GardenExperience {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cb = callbacks;
      this.portraits = window.PORTRAIT_DATA || [];
      this.images = this.portraits.map((p) => {
        const img = new Image();
        img.src = p.src;
        return img;
      });

      this.active = false;
      this.raf = null;
      this.elapsed = 0;
      this.phase = 'garden';
      this.phaseTime = 0;
      this.autoSlideshow = !F.reduced;
      this.softGlow = true;
      this.currentPortraitIdx = 0;
      this.morphTime = 0;
      this.fadeOut = 1; // portrait flowers fading as the heart returns
      this.heartAlpha = 1;
      this.quality = 1;
      this.slow = 0;
      this.pointer = { x: 0, y: 0, sx: 0, sy: 0 };

      this.tints = new Map();
      this.templates = F.neutral;

      this.resize();
      window.addEventListener('resize', () => {
        if (window.innerWidth === this.w && Math.abs(window.innerHeight - this.h) < 90 && 'ontouchstart' in window) return;
        this.resize();
        if (!this.active) return;
        this.build();
        if (this.phase === 'portrait') this.aimPortrait(true);
        if (this.phase === 'heart') this.launchHeart(true);
      });
      window.addEventListener('pointermove', (e) => {
        this.pointer.x = (e.clientX / Math.max(1, this.w) - 0.5) * 2;
        this.pointer.y = (e.clientY / Math.max(1, this.h) - 0.5) * 2;
      }, { passive: true });
    }

    resize() {
      this.dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2) * this.quality);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.floor(this.w * this.dpr);
      this.canvas.height = Math.floor(this.h * this.dpr);
      this.canvas.style.width = `${this.w}px`;
      this.canvas.style.height = `${this.h}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.wall = null;
    }

    /* ---------------------------------------------------------------
       Setting the scene
       --------------------------------------------------------------- */
    build() {
      const { w, h } = this;
      if (!this.wall) {
        this.wall = F.foliage(Math.min(w, 1600), Math.min(w, 1600) * (h / w), { blooms: 24 });
        this.night = this.paintNight();
        this.carpet = this.paintCarpet();
      }
      this.buildBed();
      this.buildHeart();
      this.buildParticles();

      const n = clamp(Math.round(w / 52), 13, 24);
      this.butterflies = Array.from({ length: n }, (_, i) => {
        const near = Math.random();
        const b = new F.Butterfly(Math.random() * w, h * lerp(0.2, 0.75, Math.random()), lerp(13, 30, near * near) * clamp(w / 900, 0.8, 1.15), [0, 1, 2, 0, 3, 1, 2, 4][i % 8]);
        b.tx = Math.random() * w;
        b.ty = h * lerp(0.15, 0.7, Math.random());
        return b;
      });
      this.motes = Array.from({ length: 46 }, () => ({
        x: Math.random() * w, y: Math.random() * h, r: 2 + Math.random() * 5,
        vx: -5 + Math.random() * 12, vy: -5 - Math.random() * 13, p: Math.random() * TAU, a: 0.2 + Math.random() * 0.5,
      }));
      this.dust = [];
      this.petals = [];
    }

    /** Still part of the garden scene: night sky, moon glow, dark hedges. */
    paintNight() {
      const { w, h } = this;
      const c = F.makeCanvas(w, h);
      const g = c.getContext('2d');
      let f = g.createLinearGradient(0, 0, 0, h);
      f.addColorStop(0, '#080911');
      f.addColorStop(0.3, '#160f1d');
      f.addColorStop(0.52, '#3a1a2b');
      f.addColorStop(0.62, '#241220');
      f.addColorStop(1, '#070a0b');
      g.fillStyle = f;
      g.fillRect(0, 0, w, h);

      const rnd = F.seeded(9);
      for (let i = 0; i < clamp((w * h) / 6500, 60, 190); i++) {
        g.fillStyle = `rgba(255,236,230,${0.12 + rnd() * 0.55})`;
        g.beginPath();
        g.arc(rnd() * w, rnd() * rnd() * h * 0.55, 0.4 + rnd() * 0.9, 0, TAU);
        g.fill();
      }
      const mx = w * 0.72;
      const my = h * 0.19;
      const mr = clamp(Math.min(w, h) * 0.06, 24, 52);
      f = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 9);
      f.addColorStop(0, 'rgba(255,214,208,.42)');
      f.addColorStop(0.25, 'rgba(240,150,168,.14)');
      f.addColorStop(1, 'rgba(240,150,168,0)');
      g.fillStyle = f;
      g.fillRect(0, 0, w, h);
      f = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, 0, mx, my, mr);
      f.addColorStop(0, '#fffaf4');
      f.addColorStop(0.8, '#f9ded8');
      f.addColorStop(1, '#efc3c2');
      g.fillStyle = f;
      g.beginPath();
      g.arc(mx, my, mr, 0, TAU);
      g.fill();

      // Hedges, darkest and largest at the front
      [[0.55, 34, 0.5], [0.62, 50, 0.65], [0.72, 72, 0.85], [0.86, 92, 1]].forEach(([y, len, a], row) => {
        for (let i = 0; i < w / (len * 0.13); i++) {
          const x = rnd() * (w + 80) - 40;
          const yy = h * y + Math.sin(x / (90 + row * 40) + row) * 13 + rnd() * h * 0.13;
          F.stampLeaf(g, Math.floor(rnd() * 4), x, yy + len * 0.5, len * (0.7 + rnd() * 0.6), (rnd() - 0.5) * 2, a);
        }
        const sh = g.createLinearGradient(0, h * y, 0, h);
        sh.addColorStop(0, 'rgba(6,8,12,0)');
        sh.addColorStop(0.5, `rgba(6,8,12,${0.36 - row * 0.05})`);
        g.fillStyle = sh;
        g.fillRect(0, h * y, w, h);
      });
      return c;
    }

    /** The far rows: hundreds of small roses that open together behind the living bed. */
    paintCarpet() {
      const { w, h } = this;
      const k = Math.min(window.devicePixelRatio || 1, 1.5);
      const c = F.makeCanvas(w * k, h * k);
      const g = c.getContext('2d');
      g.scale(k, k);
      const rnd = F.seeded(77);
      const big = clamp(w / 1000, 0.92, 1.15);
      const n = clamp(Math.round((w * h) / 620), 520, 1700);
      const all = Array.from({ length: n }, () => ({ d: Math.pow(rnd(), 0.72), x: rnd() * (w + 40) - 20, j: rnd(), t: rnd(), v: rnd(), a: rnd() * TAU })).sort((a, b) => a.d - b.d);
      all.forEach((f) => {
        const y = h * 0.545 + f.d * h * 0.5 + Math.sin(f.x / 130) * 12 * (1 - f.d) + f.j * 8;
        const r = lerp(4.5, 25, f.d) * (0.75 + f.j * 0.45) * big;
        if (f.j < 0.34) F.stampLeaf(g, Math.floor(f.v * 4), f.x, y + r, r * 2.5, (f.t - 0.5) * 2.6, 0.9);
        F.stampFlower(g, this.gardenRose(f.t, f.v).plain, f.x, y, r, f.a, 1);
      });
      // Cooler and dimmer with distance
      g.globalCompositeOperation = 'source-atop';
      const f = g.createLinearGradient(0, h * 0.52, 0, h);
      f.addColorStop(0, 'rgba(24,10,26,.66)');
      f.addColorStop(0.45, 'rgba(14,8,18,.4)');
      f.addColorStop(1, 'rgba(8,6,12,.3)');
      g.fillStyle = f;
      g.fillRect(0, 0, w, h);
      return c;
    }

    /** Mostly crimson, rose and blush, with a few peach and lilac ones among them. */
    gardenRose(roll, r) {
      return F.pickTone(roll < 0.36 ? 'crimson' : roll < 0.58 ? 'rose' : roll < 0.8 ? 'blush' : roll < 0.91 ? 'pearl' : roll < 0.97 ? 'peach' : 'lilac', r);
    }

    buildBed() {
      const { w, h } = this;
      const n = clamp(Math.floor((w * h) / 1750), 260, 560);
      const top = h * 0.56;
      this.bed = Array.from({ length: n }, () => {
        const depth = Math.pow(Math.random(), 0.66);
        const roll = Math.random();
        const v = this.gardenRose(roll, Math.random());
        const x = Math.random() * (w + 60) - 30;
        return {
          v, depth, x,
          y: top + depth * (h * 1.03 - top) + Math.sin(x / 130) * 12 * (1 - depth),
          r: lerp(6, 50, depth * depth * 0.75 + depth * 0.25) * (0.72 + Math.random() * 0.5) * clamp(w / 1000, 0.92, 1.15),
          rot: Math.random() * TAU,
          leaf: Math.floor(Math.random() * 4),
          leafy: Math.random() < 0.6,
          leafRot: (Math.random() - 0.5) * 2.4,
          sway: Math.random() * TAU,
          rate: 0.7 + Math.random() * 0.7,
          // Bloom spreads outwards from the middle
          delay: (Math.abs(x - w / 2) / w) * 1.9 + Math.random() * 0.9,
        };
      }).sort((a, b) => a.depth - b.depth);
    }

    heartBox() {
      const { w, h } = this;
      const size = Math.min(w * 0.43, h * 0.315, 330);
      return { cx: w / 2, cy: h * 0.425, s: size };
    }

    buildHeart() {
      const { cx, cy, s } = this.heartBox();
      const slots = [];
      const add = (x, y, r, v, order, extra = {}) => slots.push({
        tx: cx + x * s, ty: cy + y * s, r: r * s, v, order,
        rot: Math.random() * TAU, sway: Math.random() * TAU, ...extra,
      });
      const rnd = Math.random;

      // Leaves tucked behind the edge
      alongHeart(54).forEach(([x, y, t]) => {
        const a = Math.atan2(y, x) + (rnd() - 0.5) * 1.3;
        add(x * 0.99, y * 0.99, 0.22 + rnd() * 0.12, null, t < 0.5 ? t * 1.4 : (1 - t) * 1.4, { leaf: Math.floor(rnd() * 4), rot: a + Math.PI / 2 });
      });

      // Filling: dusty rose on the left, a blush drift through the middle, crimson on the right
      const placed = [];
      for (let tries = 0; tries < 5200 && placed.length < 260; tries++) {
        const x = rnd() * 2 - 1;
        const y = rnd() * 2.1 - 1.1;
        if (!insideHeart(x / 0.93, y / 0.93)) continue;
        const r = tries < 500 ? 0.125 + rnd() * 0.035 : tries < 1700 ? 0.085 + rnd() * 0.025 : 0.05 + rnd() * 0.02;
        if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < (p.r + r) * 0.76)) continue;
        placed.push({ x, y, r });
      }
      placed.sort((a, b) => a.r - b.r);
      placed.forEach(({ x, y, r }) => {
        const lean = x + y * 0.35 + (rnd() - 0.5) * 0.5;
        const tone = Math.abs(lean + 0.02) < 0.13 && rnd() < 0.6 ? 'blush' : lean < 0 ? (rnd() < 0.62 ? 'rose' : 'crimson') : rnd() < 0.86 ? 'crimson' : 'rose';
        let v = F.pickTone(tone);
        if (r > 0.12 && tone === 'crimson') v = F.byTone.crimson[rnd() < 0.72 ? 0 : 2];
        add(x, y, r, v, 0.9 + rnd() * 0.75);
      });

      // The pale edge, traced from the point up both sides
      alongHeart(76).forEach(([x, y, t], i) => {
        const j = i % 2 ? 1.012 : 0.965;
        const v = F.pickTone(rnd() < 0.68 ? 'blush' : 'pearl');
        add(x * j, y * j, i % 2 ? 0.07 + rnd() * 0.014 : 0.088 + rnd() * 0.016, v, 0.05 + Math.abs(t - 0.5) * 1.8, { edge: true });
      });
      this.slots = slots;
    }

    buildParticles() {
      const most = this.portraits.reduce((m, p) => Math.max(m, p.points.length), 0);
      this.parts = Array.from({ length: most }, () => ({
        x: 0, y: 0, size: 0, sx: 0, sy: 0, cx: 0, cy: 0, tx: 0, ty: 0, s0: 0, s1: 0,
        c0: [180, 30, 60], c1: [180, 30, 60], sp: 0, a: 0, a1: 0, delay: 0, sway: Math.random() * TAU,
        amp: 0.5 + Math.random() * 0.9, layer: 0, face: 0, on: false,
      }));
    }

    /* ---------------------------------------------------------------
       Moving between moments
       --------------------------------------------------------------- */
    startGarden() {
      this.active = true;
      this.phase = 'garden';
      this.phaseTime = 0;
      this.elapsed = 0;
      this.fadeOut = 1;
      this.build();
      this.notify();
      if (this.raf) return;
      let last = performance.now();
      const loop = (now) => {
        const raw = (now - last) / 1000;
        last = now;
        if (this.active) {
          this.watchSpeed(raw);
          this.update(Math.min(0.045, raw));
          this.render();
        }
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    stop() {
      this.active = false;
    }

    /** On a slow phone, drop the canvas resolution one notch rather than stutter. */
    watchSpeed(raw) {
      if (raw > 0.2) return;
      this.slow = lerp(this.slow, raw > 0.03 ? 1 : 0, 0.02);
      if (this.slow > 0.75 && this.quality > 0.6 && this.dpr > 1) {
        this.quality -= 0.2;
        this.slow = 0;
        const { wall, night, carpet } = this;
        this.resize();
        this.wall = wall;
        this.night = night;
        this.carpet = carpet;
      }
    }

    triggerAscent() {
      if (this.phase !== 'garden') return;
      this.phase = 'ascent';
      this.phaseTime = 0;
      this.launchHeart(F.reduced);
      this.notify();
    }

    /** Send every heart flower from the garden (or from the last portrait) to its place. */
    launchHeart(instant, from) {
      const { w, h } = this;
      this.heartTime = instant ? 99 : 0;
      this.heartAlpha = 1;
      this.slots.forEach((q, i) => {
        const src = from ? from[(i * 37) % from.length] : this.bed[(i * 7) % this.bed.length];
        q.sx = src ? src.x : Math.random() * w;
        q.sy = src ? src.y : h;
        q.r0 = from ? 5 : (src ? src.r : 12) * 0.8;
        const side = q.sx < w / 2 ? -1 : 1;
        q.cx = lerp(q.sx, q.tx, 0.45) + side * (60 + Math.random() * w * 0.16);
        q.cy = Math.min(q.sy, q.ty) - 30 - Math.random() * h * 0.16;
        q.spin = (Math.random() - 0.5) * 5;
        q.delay = q.order * 1.35 + Math.random() * 0.22;
      });
      // A few butterflies settle on the pale edge, the rest keep circling
      const seats = this.slots.filter((q) => q.edge);
      this.butterflies.forEach((b, i) => {
        b.perch = null;
        if (i % 4 === 0 && seats.length) {
          const q = seats[(i * 11 + 9) % seats.length];
          b.perch = { slot: q, rot: Math.atan2(q.ty - this.h * 0.42, q.tx - w / 2) + Math.PI / 2 + (Math.random() - 0.5) * 0.7 };
        }
      });
    }

    /** Come back to a portrait from a later scene. */
    resume(index) {
      this.active = true;
      this.goToPortrait(index);
    }

    showHeart() {
      if (this.phase === 'garden') return this.triggerAscent();
      if (this.phase !== 'portrait') return undefined;
      const live = this.parts.filter((m) => m.on);
      this.phase = 'heart';
      this.phaseTime = 0;
      this.fadeOut = 0;
      this.launchHeart(F.reduced, live);
      return this.notify();
    }

    goToPortrait(index) {
      const n = this.portraits.length;
      if (!n) return;
      if (index >= n && this.cb.onFinish) {
        this.cb.onFinish();
        return;
      }
      if (index < 0 || index >= n) {
        this.showHeart();
        return;
      }
      const fromHeart = this.phase !== 'portrait';
      if (fromHeart) {
        const src = this.slots.filter((q) => q.v);
        this.parts.forEach((m, i) => {
          const q = src[i % src.length];
          m.x = q.x ?? q.tx;
          m.y = q.y ?? q.ty;
          m.size = i < src.length ? q.r * 2 : q.r * 0.9;
          m.c1 = q.v.colour;
          m.sp = q.v.sp;
        });
      }
      this.phase = 'portrait';
      this.phaseTime = 0;
      this.fadeOut = 1;
      this.currentPortraitIdx = index;
      this.aimPortrait(F.reduced);
      this.notify();
    }

    portraitRect(aspect) {
      const phone = this.w < 640;
      const top = phone ? 118 : 74;
      const bottom = phone ? 152 : 104;
      const room = Math.min(Math.max(220, this.h - top - bottom), 680);
      const maxW = this.w * (phone ? 0.9 : 0.8);
      const rh = Math.min(room, maxW / aspect);
      const rw = rh * aspect;
      return { x: (this.w - rw) / 2, y: top + (this.h - top - bottom - rh) / 2, w: rw, h: rh };
    }

    aimPortrait(instant) {
      const p = this.portraits[this.currentPortraitIdx];
      const r = this.portraitRect(p.aspect);
      const big = Math.max(r.w, r.h);
      const mx = r.x + r.w / 2;
      const my = r.y + r.h / 2;
      this.parts.forEach((m, i) => {
        const q = p.points[i];
        m.on = Boolean(q);
        if (!q) return;
        // q = [x, y, radius, r, g, b, species, angle, priority, layer, inFace]
        m.sx = m.x;
        m.sy = m.y;
        m.s0 = m.size;
        m.c0 = m.c1;
        m.sp0 = m.sp;
        m.tx = r.x + q[0] * r.w;
        m.ty = r.y + q[1] * r.h;
        m.s1 = Math.max(6, q[2] * big * 1.98);
        m.c1 = [q[3], q[4], q[5]];
        m.sp = q[6];
        m.a1 = q[7];
        m.layer = q[9];
        const f = FACES[this.currentPortraitIdx];
        const d = f ? Math.hypot((q[0] - f[0]) / f[2], (q[1] - f[1]) / f[3]) : 2;
        m.face = clamp((1.5 - d) / 0.55, 0, 1);
        const dist = Math.hypot(m.tx - m.sx, m.ty - m.sy);
        const swirl = Math.atan2(m.ty - my, m.tx - mx) + 1.15;
        const push = Math.min(190, 36 + dist * 0.28);
        m.cx = (m.sx + m.tx) / 2 + Math.cos(swirl) * push;
        m.cy = (m.sy + m.ty) / 2 + Math.sin(swirl) * push - 24;
        // Edges of the picture gather first, her face last
        m.delay = m.face * 0.4 + (m.layer ? 0.14 : 0) + Math.random() * 0.2;
      });
      this.morphTime = instant ? 99 : 0;
      this.butterflies.forEach((b) => (b.perch = null));
      this.warm = 0;
    }

    setAutoSlideshow(flag) {
      this.autoSlideshow = Boolean(flag);
      if (flag) this.phaseTime = Math.min(this.phaseTime, 3);
      this.notify();
    }

    setSoftGlow(flag) {
      this.softGlow = Boolean(flag);
      this.notify();
    }

    notify() {
      if (!this.cb.onStateChange) return;
      const p = this.portraits[this.currentPortraitIdx] || {};
      const { cy, s } = this.heartBox();
      this.cb.onStateChange({
        phase: this.phase,
        portraitIdx: this.currentPortraitIdx,
        totalPortraits: this.portraits.length,
        portraitTitle: p.title || '',
        portraitSubtitle: p.subtitle || '',
        autoSlideshow: this.autoSlideshow,
        softGlow: this.softGlow,
        heartBottom: cy + s * 1.12,
      });
    }

    /* ---------------------------------------------------------------
       Every frame
       --------------------------------------------------------------- */
    update(dt) {
      this.elapsed += dt;
      this.phaseTime += dt;
      const pt = this.pointer;
      pt.sx = lerp(pt.sx, pt.x, dt * 3);
      pt.sy = lerp(pt.sy, pt.y, dt * 3);

      this.motes.forEach((m) => {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -12) { m.y = this.h + 12; m.x = Math.random() * this.w; }
        if (m.x > this.w + 12) m.x = -12;
      });

      if (this.phase === 'garden') {
        if (this.autoSlideshow && this.phaseTime > GARDEN_SECONDS) this.triggerAscent();
      } else if (this.phase === 'ascent' || this.phase === 'heart') {
        this.heartTime += dt;
        this.fadeOut = Math.min(1, this.fadeOut + dt / 1.1);
        this.moveHeart();
        if (this.phase === 'ascent' && this.heartTime > 1.5) {
          this.phase = 'heart';
          this.phaseTime = 0;
          this.notify();
        }
        if (this.phase === 'heart' && this.autoSlideshow && this.phaseTime > HEART_SECONDS) this.goToPortrait(0);
      } else {
        this.morphTime += dt;
        this.heartAlpha = Math.max(0, this.heartAlpha - dt * 2.6);
        this.movePortrait();
        this.warmNext();
        if (this.autoSlideshow && this.phaseTime > PORTRAIT_SECONDS) this.goToPortrait(this.currentPortraitIdx + 1);
      }
      this.moveButterflies(dt);
      this.moveLoose(dt);
    }

    /** Two soft thumps, then a rest. */
    beat() {
      if (F.reduced || this.heartTime < HEART_BUILD) return 0;
      const t = (this.heartTime - HEART_BUILD) % 1.7;
      const bump = (at, wide) => Math.exp(-Math.pow((t - at) / wide, 2));
      return bump(0.16, 0.09) + bump(0.46, 0.12) * 0.62;
    }

    moveHeart() {
      const { cx, cy } = this.heartBox();
      const k = 1 + this.beat() * 0.022;
      this.slots.forEach((q) => {
        const t = clamp((this.heartTime - q.delay) / 1.55, 0, 1);
        const e = easeInOut(t);
        const i = 1 - e;
        const sway = t === 1 && !F.reduced ? Math.sin(this.elapsed * 1.2 + q.sway) : 0;
        q.t = t;
        q.x = i * i * q.sx + 2 * i * e * q.cx + e * e * (cx + (q.tx - cx) * k) + sway * 0.7;
        q.y = i * i * q.sy + 2 * i * e * q.cy + e * e * (cy + (q.ty - cy) * k);
        q.size = lerp(q.r0, q.r, e) * (t < 1 ? 1 : k);
        q.turn = q.rot + i * q.spin + sway * 0.035;
      });
      const thump = this.beat() > 0.92;
      if (thump && !this.thumped) this.shed(5);
      this.thumped = thump;
    }

    /** Let a few petals fall from the heart. */
    shed(n) {
      const { cx, cy, s } = this.heartBox();
      for (let i = 0; i < n; i++) {
        this.petals.push({
          x: cx + (Math.random() - 0.5) * s * 1.7, y: cy + (Math.random() - 0.3) * s,
          vx: (Math.random() - 0.5) * 36, vy: 14 + Math.random() * 22, kind: Math.floor(Math.random() * F.PETAL_KINDS),
          size: 6 + Math.random() * 6, rot: Math.random() * TAU, p: Math.random() * TAU, life: 6,
        });
      }
    }

    movePortrait() {
      const span = MORPH - 0.6;
      this.parts.forEach((m) => {
        if (!m.on) return;
        const t = clamp((this.morphTime - m.delay) / span, 0, 1);
        m.t = t;
        if (t < 1) {
          const e = easeInOut(t);
          const i = 1 - e;
          m.x = i * i * m.sx + 2 * i * e * m.cx + e * e * m.tx;
          m.y = i * i * m.sy + 2 * i * e * m.cy + e * e * m.ty;
          m.size = lerp(m.s0, m.s1, easeOut(t));
          m.a = m.a1 + i * 2.4;
        } else {
          const s = F.reduced ? 0 : this.elapsed;
          m.x = m.tx + Math.sin(s * 1.1 + m.sway) * m.amp;
          m.y = m.ty + Math.cos(s * 0.9 + m.sway) * m.amp;
          m.size = m.s1;
          m.a = m.a1 + Math.sin(s * 0.75 + m.sway) * 0.07;
        }
      });
    }

    /** Prepare the next photo's flower colours a few at a time while this one is on show. */
    warmNext() {
      const next = this.portraits[this.currentPortraitIdx + 1];
      if (!next || this.morphTime < MORPH) return;
      for (let i = 0; i < 24 && this.warm < next.points.length; i++, this.warm++) {
        const q = next.points[this.warm];
        this.tint(q[6], [q[3], q[4], q[5]]);
      }
    }

    moveButterflies(dt) {
      const { w, h } = this;
      const heart = this.phase === 'ascent' || this.phase === 'heart';
      const box = this.heartBox();
      const rect = this.phase === 'portrait' ? this.portraitRect(this.portraits[this.currentPortraitIdx].aspect) : null;
      this.butterflies.forEach((b) => {
        b.retarget -= dt;
        if (b.perch) {
          b.tx = b.perch.slot.x ?? b.perch.slot.tx;
          b.ty = (b.perch.slot.y ?? b.perch.slot.ty) - 3;
        } else if (b.retarget <= 0) {
          b.retarget = 1.3 + Math.random() * 2.2;
          if (rect) {
            // Step around the outside of the picture, never across her face
            const now = Math.atan2(b.y - (rect.y + rect.h / 2), b.x - (rect.x + rect.w / 2));
            const a = now + (b.dust > 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.6);
            const c = Math.cos(a);
            const s = Math.sin(a);
            const reach = 1 / Math.max(Math.abs(c) / (rect.w / 2 + 26), Math.abs(s) / (rect.h / 2 + 24));
            b.tx = clamp(rect.x + rect.w / 2 + c * (reach + Math.random() * 60), 14, w - 14);
            b.ty = clamp(rect.y + rect.h / 2 + s * (reach + Math.random() * 36), 20, h - 30);
          } else if (heart) {
            const a = Math.random() * TAU;
            const r = box.s * (1.15 + Math.random() * 0.75);
            b.tx = clamp(box.cx + Math.cos(a) * r, 20, w - 20);
            b.ty = clamp(box.cy + Math.sin(a) * r * 0.95, 30, h * 0.86);
          } else {
            b.tx = w * (0.04 + Math.random() * 0.92);
            b.ty = h * (0.2 + Math.random() * 0.62);
          }
        }
        b.update(dt, this.phase === 'ascent' ? 130 : b.perch ? 110 : 72);
        if (rect) {
          const inX = Math.min(b.x - rect.x, rect.x + rect.w - b.x);
          const inY = Math.min(b.y - rect.y, rect.y + rect.h - b.y);
          if (inX > 0 && inY > 0) {
            // Slip out by the nearest side
            const out = 210 * dt;
            if (inX < inY) b.x += b.x < rect.x + rect.w / 2 ? -out : out;
            else b.y += b.y < rect.y + rect.h / 2 ? -out : out;
          }
        }
        // A trace of light behind each one in flight
        if (!F.reduced && Math.hypot(b.vx, b.vy) > 30 && Math.random() < dt * 7 && this.dust.length < 130) {
          this.dust.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 8, vy: 5 + Math.random() * 10, r: 2 + Math.random() * 3.5, life: 1 });
        }
      });
    }

    moveLoose(dt) {
      this.dust = this.dust.filter((d) => {
        d.life -= dt * 0.8;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        return d.life > 0;
      });
      this.petals = this.petals.filter((p) => {
        p.life -= dt;
        p.p += dt * 1.9;
        p.x += (p.vx + Math.sin(p.p) * 26) * dt;
        p.y += p.vy * dt;
        p.rot += dt * 0.8;
        return p.life > 0 && p.y < this.h + 20;
      });
      if (this.phase === 'garden' && !F.reduced && Math.random() < dt * 2.4) {
        this.petals.push({
          x: Math.random() * this.w, y: -10, vx: 8 + Math.random() * 18, vy: 24 + Math.random() * 26, life: 20, size: 5 + Math.random() * 6,
          kind: Math.floor(Math.random() * F.PETAL_KINDS), rot: Math.random() * TAU, p: Math.random() * TAU,
        });
      }
    }

    /* ---------------------------------------------------------------
       Drawing
       --------------------------------------------------------------- */
    render() {
      const { ctx, w, h } = this;
      ctx.globalAlpha = 1;
      if (this.phase === 'garden' || (this.phase === 'ascent' && this.phaseTime < 1.6)) {
        const lift = this.phase === 'ascent' ? easeInOut(clamp(this.phaseTime / 1.5, 0, 1)) : 0;
        if (lift > 0) this.drawWall();
        ctx.save();
        ctx.globalAlpha = 1 - lift;
        ctx.translate(0, lift * h * 0.35);
        this.drawGarden();
        ctx.restore();
      } else {
        this.drawWall();
      }

      if (this.phase === 'portrait') {
        if (this.img.complete-e){
        this.drawPortrait();}
        if (this.heartAlpha > 0) this.drawHeart(this.heartAlpha);
      } else if (this.phase !== 'garden') {
        if (this.fadeOut < 1) this.drawParts(1 - this.fadeOut);
        this.drawHeart(1);
      }
      this.drawLoose();
      this.butterflies.forEach((b) => b.draw(ctx));
    }

    drawWall() {
      const { ctx, w, h, pointer } = this;
      ctx.drawImage(this.wall, -10 - pointer.sx * 7, -10 - pointer.sy * 5, w + 20, h + 20);
      const heart = this.phase === 'portrait' ? 0 : clamp((this.heartTime - 1) / 2.4, 0, 1);
      if (heart > 0) {
        const { cx, cy, s } = this.heartBox();
        const f = ctx.createRadialGradient(cx, cy, s * 0.3, cx, cy, s * 2);
        f.addColorStop(0, `rgba(214,60,100,${heart * (0.3 + this.beat() * 0.12)})`);
        f.addColorStop(1, 'rgba(214,60,100,0)');
        ctx.fillStyle = f;
        ctx.fillRect(0, 0, w, h);
      }
    }

    drawGarden() {
      const { ctx, w, h, pointer, elapsed } = this;
      ctx.drawImage(this.night, 0, 0, w, h);
      const grown = F.reduced || this.phase !== 'garden' ? 1 : easeOut(clamp(this.phaseTime / 2.6, 0, 1));
      ctx.save();
      ctx.globalAlpha *= grown;
      ctx.drawImage(this.carpet, -8 - pointer.sx * 6, (1 - grown) * 26, w + 16, h);
      ctx.restore();
      const time = F.reduced ? 99 : this.phase === 'garden' ? this.phaseTime : 99;
      this.bed.forEach((f) => {
        const t = clamp((time - f.delay) / 1.25, 0, 1);
        const sway = F.reduced ? 0 : Math.sin(elapsed * f.rate + f.sway) * lerp(1, 6, f.depth);
        const x = f.x + sway - pointer.sx * f.depth * 22;
        const y = f.y - pointer.sy * f.depth * 6;
        if (f.leafy) F.stampLeaf(ctx, f.leaf, x - sway * 0.6, y + f.r * 1.15, f.r * 2.5, f.leafRot, lerp(0.5, 0.95, f.depth));
        if (t <= 0) return;
        // Open from a tight, turned bud
        const open = easeBack(t);
        F.stampFlower(ctx, f.v.glow, x, y, f.r * open, f.rot + (1 - t) * 1.7 + sway * 0.012, lerp(0.5, 1, f.depth) * Math.min(1, t * 3));
      });
      const g = ctx.createLinearGradient(0, h * 0.8, 0, h);
      g.addColorStop(0, 'rgba(8,8,14,0)');
      g.addColorStop(1, 'rgba(8,8,14,.6)');
      ctx.fillStyle = g;
      ctx.fillRect(0, h * 0.8, w, h * 0.2);
    }

    drawHeart(alpha) {
      const { ctx } = this;
      this.slots.forEach((q) => {
        if (q.x === undefined || (q.t === 0 && this.phase === 'heart' && this.fadeOut < 1)) return;
        const a = alpha * Math.min(1, 0.15 + q.t * 4);
        if (!q.v) F.stampLeaf(ctx, q.leaf, q.x, q.y, q.size * 1.25, q.turn, a);
        else F.stampFlower(ctx, q.edge ? q.v.glow : q.v.plain, q.x, q.y, q.size, q.turn, a);
      });
    }

    /** A flower template tinted to one of the photo's colours. */
    tint(species, colour) {
      const q = colour.map((v) => Math.min(255, Math.round(v / 14) * 14));
      const key = species * 16777216 + q[0] * 65536 + q[1] * 256 + q[2];
      const hit = this.tints.get(key);
      if (hit) return hit;
      if (this.tints.size > 2600) this.tints.delete(this.tints.keys().next().value);
      const tpl = this.templates[species];
      const c = F.makeCanvas(TINT);
      const g = c.getContext('2d');
      g.drawImage(tpl, 0, 0, TINT, TINT);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = `rgb(${q.map((v) => Math.min(255, Math.round(v * 1.16 + 8))).join()})`;
      g.fillRect(0, 0, TINT, TINT);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(tpl, 0, 0, TINT, TINT);
      this.tints.set(key, c);
      return c;
    }

    drawParts(fade) {
      const { ctx, dpr } = this;
      const settled = clamp((this.morphTime - 0.9) / 1.3, 0, 1);
      ctx.save();
      for (let layer = 0; layer < 2; layer++) {
        for (let i = 0; i < this.parts.length; i++) {
          const m = this.parts[i];
          if (!m.on || m.layer !== layer) continue;
          const early = m.t < 0.45;
          const spr = this.tint(early ? m.sp0 : m.sp, early ? m.c0 : m.c1);
          const k = (m.size / TINT) * dpr * (0.6 + 0.4 * fade);
          const c = Math.cos(m.a) * k;
          const s = Math.sin(m.a) * k;
          const y = m.y - (1 - fade) * 60;
          ctx.globalAlpha = fade * (this.softGlow ? lerp(0.74, 0.03, m.face * settled) : 1);
          ctx.setTransform(c, s, -s, c, m.x * dpr, y * dpr);
          ctx.drawImage(spr, -TINT / 2, -TINT / 2);
        }
      }
      ctx.restore();
    }

    drawPortrait() {
      const { ctx } = this;
      const p = this.portraits[this.currentPortraitIdx];
      const r = this.portraitRect(p.aspect);
      const img = this.images[this.currentPortraitIdx];
      const settled = clamp((this.morphTime - 0.5) / (MORPH - 0.5), 0, 1);
      const e = easeOut(settled);
      const corner = Math.min(r.w, r.h) * 0.06;

      ctx.save();
      const halo = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h / 2, r.h * 0.3, r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.85);
      halo.addColorStop(0, `rgba(206,70,106,${0.3 * e})`);
      halo.addColorStop(1, 'rgba(206,70,106,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, this.w, this.h);

      if (settled > 0.72) {
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.w, r.h, corner);
        ctx.clip();
      }
      if (this.softGlow && img.complete && img.naturalWidth) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.w, r.h, corner);
        ctx.clip();
        ctx.globalAlpha = e * 0.94;
        ctx.drawImage(img, r.x, r.y, r.w, r.h);
        ctx.restore();
      }
      this.drawParts(1);
      ctx.restore();
      this.drawWreath(r, settled);
    }

    /** Roses gathered on two corners of the picture, clear of her face. */
    drawWreath(r, settled) {
      if (settled < 0.7) return;
      if (!this.wreath) {
        const rnd = F.seeded(21);
        this.wreath = Array.from({ length: 44 }, (_, i) => {
          const along = Math.pow(rnd(), 1.9);
          const tone = ['crimson', 'blush', 'rose', 'crimson', 'pearl'][i % 5];
          return { corner: i % 2, side: i % 4 < 2, along, off: (rnd() - 0.5) * 2 * (1 - along * 0.7), r: (1.05 - along * 0.6) * (0.75 + rnd() * 0.4), v: F.pick(F.byTone[tone], rnd()), rot: rnd() * TAU, leaf: Math.floor(rnd() * 4) };
        }).sort((a, b) => b.along - a.along);
      }
      const unit = clamp(Math.min(r.w, r.h) * 0.046, 10, 25);
      const place = (q) => {
        const d = q.along * (q.side ? r.w : r.h) * 0.34;
        const x = q.side ? d : q.off * unit;
        const y = q.side ? q.off * unit : d;
        return q.corner ? [r.x + r.w - x, r.y + y] : [r.x + x, r.y + r.h - y];
      };
      this.wreath.forEach((q) => {
        const [x, y] = place(q);
        const t = clamp(((settled - 0.7) / 0.3 - q.along * 0.3) / 0.7, 0, 1);
        F.stampLeaf(this.ctx, q.leaf, x, y, unit * 2.7 * t, q.rot, 0.95);
      });
      this.wreath.forEach((q) => {
        const [x, y] = place(q);
        const t = clamp(((settled - 0.7) / 0.3 - q.along * 0.3) / 0.7, 0, 1);
        const sway = F.reduced ? 0 : Math.sin(this.elapsed + q.rot) * 0.05;
        if (t > 0) F.stampFlower(this.ctx, q.v.glow, x, y, unit * q.r * easeBack(t), q.rot + sway, 1);
      });
    }

    drawLoose() {
      const { ctx, elapsed } = this;
      this.petals.forEach((p) => F.stampPetal(ctx, p.kind, p.x, p.y, p.size, p.rot, 0.35 + 0.65 * Math.abs(Math.cos(p.p)), Math.min(0.9, p.life)));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const r0 = this.phase === 'portrait' ? this.portraitRect(this.portraits[this.currentPortraitIdx].aspect) : null;
      this.motes.forEach((m) => {
        if (r0 && m.x > r0.x && m.x < r0.x + r0.w && m.y > r0.y && m.y < r0.y + r0.h) return;
        ctx.globalAlpha = m.a * (0.55 + 0.45 * Math.sin(elapsed * 1.8 + m.p));
        ctx.drawImage(F.MOTE, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
      });
      this.dust.forEach((d) => {
        ctx.globalAlpha = d.life * 0.75;
        const r = d.r * (0.5 + d.life * 0.5);
        ctx.drawImage(F.MOTE, d.x - r, d.y - r, r * 2, r * 2);
      });
      ctx.restore();
    }
  }

  window.GardenExperience = GardenExperience;
})();
