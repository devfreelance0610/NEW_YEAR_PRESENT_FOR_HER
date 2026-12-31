/**
 * AmbientFX and CelebrationFX
 * The night garden behind the balloon and letter scenes, and the petals,
 * blooms and butterflies that burst out when a balloon pops.
 */
(function () {
  const F = window.Flora;
  const { TAU, clamp, lerp } = F;

  function resizeCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  class AmbientFX {
    constructor(canvas) {
      this.canvas = canvas;
      this.enabled = true;
      this.mode = 'dawn';
      this.bloomAt = 0;
      this.setup();
      window.addEventListener('resize', () => {
        // Phones resize when the address bar slides away: ignore that one
        if (window.innerWidth === this.w && Math.abs(window.innerHeight - this.h) < 90 && 'ontouchstart' in window) return;
        this.setup();
      });
      this.start();
    }

    setup() {
      Object.assign(this, resizeCanvas(this.canvas));
      const { w, h } = this;
      const bw = Math.min(w, 1600);
      this.wall = F.foliage(bw, bw * (h / w), { blooms: 20, seed: 8 });
      this.petals = Array.from({ length: 20 }, () => this.makePetal(true));
      this.motes = Array.from({ length: 30 }, () => ({
        x: Math.random() * w, y: Math.random() * h, r: 2 + Math.random() * 5,
        vx: -4 + Math.random() * 8, vy: -5 - Math.random() * 10, a: 0.2 + Math.random() * 0.45, p: Math.random() * TAU,
      }));
      this.butterflies = Array.from({ length: w < 640 ? 4 : 6 }, (_, i) => new F.Butterfly(Math.random() * w, h * (0.2 + Math.random() * 0.5), 14 + Math.random() * 10, i));
      this.plant();
    }

    /** Roses heaped in the lower corners; the flower-gift scene joins them right across. */
    plant() {
      const { w, h, mode } = this;
      const rnd = F.seeded(mode === 'floral' ? 31 : 17);
      const unit = clamp(w / 34, 17, 36);
      const full = mode === 'floral';
      const n = Math.round(clamp(w / unit, 16, 48) * (full ? 5 : 3));
      this.bed = Array.from({ length: n }, () => {
        const side = rnd() < 0.5 ? 0 : 1;
        const d = full ? rnd() * 0.5 : Math.pow(rnd(), 1.5) * 0.4;
        const x = side ? w * (1 - d) : w * d;
        const heap = Math.pow(1 - d * (full ? 1.6 : 2.3), 1.4) * h * 0.2 + unit * (full ? 1.6 : 0.5);
        const up = rnd();
        const tone = ['crimson', 'crimson', 'rose', 'blush', 'rose', 'pearl', 'blush', 'crimson', 'peach'][Math.floor(rnd() * 9)];
        return {
          x, y: h + unit * 0.5 - up * heap, r: unit * lerp(1.12, 0.55, up) * (0.8 + rnd() * 0.4), up,
          v: F.pick(F.byTone[tone], rnd()), rot: rnd() * TAU, leaf: Math.floor(rnd() * 4),
          leafRot: (side ? -0.3 : 0.3) + (rnd() - 0.5) * 2.2, sway: rnd() * TAU, delay: d * 2.4 + rnd() * 0.7,
        };
      }).sort((a, b) => b.up - a.up);
      this.bloomAt = performance.now() / 1000;
    }

    makePetal(anywhere) {
      return {
        x: Math.random() * this.w, y: anywhere ? Math.random() * this.h : -20 - Math.random() * 40,
        size: 5 + Math.random() * 7, vx: -8 + Math.random() * 20, vy: 18 + Math.random() * 24,
        rot: Math.random() * TAU, vrot: -0.9 + Math.random() * 1.8, p: Math.random() * TAU, rate: 1 + Math.random() * 1.3,
        kind: Math.floor(Math.random() * F.PETAL_KINDS), a: 0.5 + Math.random() * 0.4,
      };
    }

    setMode(mode) {
      if (mode === this.mode) return;
      this.mode = mode;
      this.plant();
    }

    setEnabled(flag) {
      if (flag && !this.enabled) this.bloomAt = performance.now() / 1000;
      this.enabled = flag;
      if (!flag) this.ctx.clearRect(0, 0, this.w, this.h);
    }

    start() {
      let last = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (this.enabled) this.render(F.reduced ? 0 : dt, now / 1000);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    render(dt, t) {
      const { ctx, w, h } = this;
      ctx.drawImage(this.wall, 0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.motes.forEach((m) => {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -12) { m.y = h + 12; m.x = Math.random() * w; }
        ctx.globalAlpha = m.a * (0.6 + 0.4 * Math.sin(t * 1.6 + m.p));
        ctx.drawImage(F.MOTE, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
      });
      ctx.restore();

      this.petals.forEach((p, i) => {
        p.p += p.rate * dt;
        p.x += (p.vx + Math.sin(p.p) * 20) * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.y > h + 30 || p.x > w + 40) this.petals[i] = this.makePetal(false);
        F.stampPetal(ctx, p.kind, p.x, p.y, p.size, p.rot, 0.35 + 0.65 * Math.abs(Math.cos(p.p)), p.a);
      });

      const age = F.reduced ? 99 : t - this.bloomAt;
      this.bed.forEach((f) => {
        const k = clamp((age - f.delay) / 1.2, 0, 1);
        const sway = F.reduced ? 0 : Math.sin(t * 0.9 + f.sway) * 2.6 * (0.3 + f.up);
        F.stampLeaf(ctx, f.leaf, f.x + sway, f.y + f.r, f.r * 3, f.leafRot, 0.95);
        if (k <= 0) return;
        const open = 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
        F.stampFlower(ctx, f.v.glow, f.x + sway, f.y, f.r * open, f.rot + (1 - k) * 1.5, Math.min(1, k * 3));
      });

      this.butterflies.forEach((b) => {
        b.retarget -= dt;
        if (b.retarget <= 0) {
          b.retarget = 1.6 + Math.random() * 2.6;
          // Keep to the sides so they frame the words
          const side = Math.random() < 0.5 ? Math.random() * 0.27 : 0.73 + Math.random() * 0.27;
          b.tx = w * side;
          b.ty = h * (0.16 + Math.random() * 0.6);
        }
        if (dt) b.update(dt, 62);
        b.draw(ctx);
      });
    }
  }

  class CelebrationFX {
    constructor(canvas) {
      this.canvas = canvas;
      this.particles = [];
      this.raf = null;
      this.lastTime = 0;

      const dims = resizeCanvas(canvas);
      this.ctx = dims.ctx;
      this.w = dims.w;
      this.h = dims.h;

      window.addEventListener('resize', () => {
        const d = resizeCanvas(this.canvas);
        this.ctx = d.ctx;
        this.w = d.w;
        this.h = d.h;
      });
    }

    burstBalloon(x, y, options = {}) {
      const floral = Boolean(options.floral);
      const born = performance.now();
      const colors = ['#b5123c', '#efaab4', '#f0c069', '#d4486f', '#f7e6de'];

      // 1. Expanding translucent shockwave ring
      this.particles.push({
        kind: 'ring',
        x, y,
        r: 18,
        maxR: floral ? 170 : 145,
        alpha: 0.72,
        color: '#ffd2d8',
        born,
        maxLife: 0.46,
        vx: 0, vy: 0, gravity: 0, drag: 1,
      });

      // 2. Latex / petal shards radiating rapidly
      const shardCount = floral ? 48 : 42;
      for (let i = 0; i < shardCount; i++) {
        const angle = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const speed = 150 + Math.random() * 340;
        this.particles.push({
          kind: i % 3 === 0 ? 'spark' : i % 7 === 1 ? 'bloom' : 'petal',
          art: Math.floor(Math.random() * 60),
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 65,
          gravity: i % 3 === 0 ? 120 : 210,
          drag: 0.96,
          size: i % 3 === 0 ? 3 + Math.random() * 4 : 6 + Math.random() * 8,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 7,
          color: colors[Math.floor(Math.random() * colors.length)],
          born,
          maxLife: 0.95 + Math.random() * 0.65,
        });
      }

      // 3. Confetti ribbon strips
      for (let i = 0; i < 24; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 100 + Math.random() * 260;
        this.particles.push({
          kind: 'confetti',
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 110,
          gravity: 195,
          drag: 0.97,
          size: 5 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          color: colors[Math.floor(Math.random() * colors.length)],
          born,
          maxLife: 1.05 + Math.random() * 0.65,
        });
      }

      // 4. For the floral balloon, release fluttering butterflies soaring upward
      if (floral) {
        for (let i = 0; i < 16; i++) {
          const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
          const speed = 120 + Math.random() * 210;
          this.particles.push({
            kind: 'butterfly',
            x,
            y: y + 40,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 50,
            gravity: -28,
            drag: 0.985,
            size: 7 + Math.random() * 7,
            flapSpeed: 16 + Math.random() * 8,
            wobble: Math.random() * Math.PI * 2,
            wings: new F.Butterfly(0, 0, 13 + Math.random() * 12, i),
            born,
            maxLife: 1.35 + Math.random() * 0.55,
          });
        }
      }

      this.ensureRunning();
    }

    burstFromBox(x, y, floral = false) {
      const born = performance.now();
      const colors = ['#f0c069', '#efaab4', '#f7e6de', '#d4486f'];
      for (let i = 0; i < 28; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
        const speed = 140 + Math.random() * 250;
        this.particles.push({
          kind: i % 4 === 0 ? 'spark' : i % (floral ? 3 : 6) === 1 ? 'bloom' : 'petal',
          art: Math.floor(Math.random() * 60),
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 165,
          drag: 0.97,
          size: i % 4 === 0 ? 3 + Math.random() * 3.5 : 6 + Math.random() * 7,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 6,
          color: colors[Math.floor(Math.random() * colors.length)],
          born,
          maxLife: 0.95 + Math.random() * 0.55,
        });
      }
      this.ensureRunning();
    }

    /** A drift of petals blown across the screen while one scene gives way to the next. */
    sweep() {
      if (F.reduced) return;
      const { w, h } = this;
      const n = Math.round(clamp(w / 12, 46, 110));
      for (let i = 0; i < n; i++) {
        const lane = Math.random();
        this.particles.push({
          kind: i % 9 === 0 ? 'bloom' : 'petal',
          art: Math.floor(Math.random() * 60),
          x: -w * 0.32 * Math.random() - 30,
          y: h * (lane * 1.15 - 0.1),
          vx: w * (0.95 + Math.random() * 0.75),
          vy: (0.5 - lane) * 130 + (Math.random() - 0.5) * 110,
          gravity: 30, drag: 0.996,
          size: 8 + Math.random() * 13,
          rot: Math.random() * TAU,
          vrot: (Math.random() - 0.5) * 8,
          born: performance.now(),
          maxLife: 1.25 + Math.random() * 0.75,
        });
      }
      this.ensureRunning();
    }

    /** Petals and small blooms raining from above, for the bouquet. */
    shower(seconds) {
      if (F.reduced) return;
      clearInterval(this.rain);
      const end = performance.now() + seconds * 1000;
      this.rain = setInterval(() => {
        if (performance.now() > end) clearInterval(this.rain);
        for (let i = 0; i < 3; i++) {
          this.particles.push({
            kind: Math.random() < 0.14 ? 'bloom' : 'petal', art: Math.floor(Math.random() * 60),
            x: Math.random() * this.w, y: -20, vx: (Math.random() - 0.5) * 70, vy: 90 + Math.random() * 120, gravity: 26, drag: 0.995,
            size: 7 + Math.random() * 9, rot: Math.random() * TAU, vrot: (Math.random() - 0.5) * 3.4,
            born: performance.now(), maxLife: 4 + Math.random() * 2,
          });
        }
        this.ensureRunning();
      }, 110);
    }

    clearBuffer() {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.restore();
    }

    clearAll() {
      clearInterval(this.rain);
      if (this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = null;
      }
      if (this.sweepTimer) {
        clearTimeout(this.sweepTimer);
        this.sweepTimer = null;
      }
      this.particles = [];
      this.clearBuffer();
      this.canvas.style.opacity = '0';
    }

    finish() {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = null;
      this.clearBuffer();
    }

    ensureRunning() {
      this.canvas.style.opacity = '1';
      if (this.sweepTimer) clearTimeout(this.sweepTimer);
      // Hard safety sweep guarantees no particle can ever persist past 2.4s
      this.sweepTimer = setTimeout(() => {
        if (this.particles.length > 0) {
          const now = performance.now();
          this.particles = this.particles.filter((p) => (now - p.born) / 1000 < p.maxLife);
        }
        if (this.particles.length === 0) this.finish();
      }, 2400);

      if (this.raf) return;
      this.lastTime = performance.now();
      const tick = (now) => {
        const dt = Math.max(0.001, Math.min(0.045, (now - this.lastTime) / 1000));
        this.lastTime = now;
        this.render(dt, performance.now());
        if (this.particles.length > 0) {
          this.raf = requestAnimationFrame(tick);
        } else {
          this.finish();
        }
      };
      this.raf = requestAnimationFrame(tick);
    }

    render(dt, nowMs) {
      const { ctx } = this;
      this.clearBuffer();

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        const age = Math.max(0, (nowMs - p.born) / 1000);
        if (age >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        const progress = Math.min(1, Math.max(0, age / p.maxLife));
        const alpha = Math.pow(1 - progress, 1.35);

        if (p.kind === 'ring') {
          const r = p.r + (p.maxR - p.r) * (1 - Math.pow(1 - progress, 3));
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 6 * (1 - progress);
          ctx.globalAlpha = alpha * 0.85;
          ctx.stroke();
          ctx.restore();
          continue;
        }

        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = alpha;

        if (p.kind === 'petal') {
          p.rot += p.vrot * dt;
          F.stampPetal(ctx, p.art, 0, 0, p.size * 1.15, p.rot, 0.35 + 0.65 * Math.abs(Math.cos(p.rot * 1.7)), 1);
        } else if (p.kind === 'bloom') {
          p.rot += p.vrot * 0.35 * dt;
          const v = F.variants[p.art % F.variants.length];
          F.stampFlower(ctx, v.glow, 0, 0, p.size * 1.5 * Math.min(1, 0.3 + progress * 4), p.rot);
        } else if (p.kind === 'confetti') {
          p.rot += p.vrot * dt;
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.7, -p.size * 0.28, p.size * 1.4, p.size * 0.56);
        } else if (p.kind === 'spark') {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          const s = p.size;
          ctx.moveTo(0, -s * 1.4);
          ctx.lineTo(s * 0.35, -s * 0.35);
          ctx.lineTo(s * 1.4, 0);
          ctx.lineTo(s * 0.35, s * 0.35);
          ctx.lineTo(0, s * 1.4);
          ctx.lineTo(-s * 0.35, s * 0.35);
          ctx.lineTo(-s * 1.4, 0);
          ctx.lineTo(-s * 0.35, -s * 0.35);
          ctx.closePath();
          ctx.fill();
        } else if (p.kind === 'butterfly') {
          p.wobble += 4.2 * dt;
          p.x += Math.sin(p.wobble) * 32 * dt;
          p.wings.phase += p.flapSpeed * dt;
          p.wings.heading = (Math.atan2(p.vy, p.vx) + Math.PI / 2) * 0.6;
          p.wings.draw(ctx);
        }
        ctx.restore();
      }
    }
  }

  window.AmbientFX = AmbientFX;
  window.CelebrationFX = CelebrationFX;
})();