/* ============================================================
   particles.js — lightweight canvas particle engine.
   Handles DPR scaling, resize, reduced-motion, and a simple
   physics loop for bouncing "molecule" particles with optional
   collision glow. Reused by several modules.
   ============================================================ */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export class ParticleStage {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} [opts]
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.running = false;
    this.raf = null;
    this.opts = Object.assign({
      aspect: 0.52,          // height / width
      background: 'transparent',
      wallBounce: true,
      onTick: null,          // (stage, dt) => void
    }, opts);
    this.reduced = REDUCED;
    this._resize = this._resize.bind(this);
    this._loop = this._loop.bind(this);
    window.addEventListener('resize', this._resize);
    this._resize();
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = this.canvas.clientWidth || this.canvas.parentElement.clientWidth || 600;
    const cssH = Math.round(cssW * this.opts.aspect);
    this.canvas.style.height = cssH + 'px';
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = cssW; this.h = cssH; this.dpr = dpr;
  }

  clearParticles() { this.particles = []; }

  /** Add a molecule particle. */
  add(p) {
    this.particles.push(Object.assign({
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      vx: (Math.random() - 0.5) * 60,
      vy: (Math.random() - 0.5) * 60,
      r: 10,
      color: '#34d399',
      label: '',
      glow: 0,
    }, p));
    return this.particles[this.particles.length - 1];
  }

  /** Populate with `n` particles of a spec. */
  spawn(n, spec) {
    for (let i = 0; i < n; i++) this.add(typeof spec === 'function' ? spec(i) : { ...spec });
  }

  setSpeedScale(s) { this.speedScale = s; }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    if (this.reduced) {
      // draw a single static frame, no animation loop
      this._draw();
      this.running = false;
      return;
    }
    this.raf = requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this._resize);
  }

  _loop(now) {
    if (!this.running) return;
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.05) dt = 0.05; // clamp after tab-switch
    this._update(dt);
    this._draw();
    this.raf = requestAnimationFrame(this._loop);
  }

  _update(dt) {
    const scale = this.speedScale ?? 1;
    for (const p of this.particles) {
      p.x += p.vx * dt * scale;
      p.y += p.vy * dt * scale;
      if (this.opts.wallBounce) {
        if (p.x < p.r) { p.x = p.r; p.vx = Math.abs(p.vx); }
        if (p.x > this.w - p.r) { p.x = this.w - p.r; p.vx = -Math.abs(p.vx); }
        if (p.y < p.r) { p.y = p.r; p.vy = Math.abs(p.vy); }
        if (p.y > this.h - p.r) { p.y = this.h - p.r; p.vy = -Math.abs(p.vy); }
      }
      if (p.glow > 0) p.glow = Math.max(0, p.glow - dt * 2.2);
    }
    if (this.opts.onTick) this.opts.onTick(this, dt);
  }

  /** Detect pairwise collisions, invoking cb(a,b). Throttled by flag. */
  detectCollisions(cb) {
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const dist = Math.hypot(dx, dy);
        const min = a.r + b.r;
        if (dist < min && dist > 0) {
          // elastic-ish separation
          const nx = dx / dist, ny = dy / dist;
          const overlap = (min - dist) / 2;
          a.x += nx * overlap; a.y += ny * overlap;
          b.x -= nx * overlap; b.y -= ny * overlap;
          const dvx = a.vx - b.vx, dvy = a.vy - b.vy;
          const dot = dvx * nx + dvy * ny;
          if (dot < 0) {
            a.vx -= dot * nx; a.vy -= dot * ny;
            b.vx += dot * nx; b.vy += dot * ny;
          }
          if (cb) cb(a, b);
        }
      }
    }
  }

  _draw() {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    if (this.opts.background && this.opts.background !== 'transparent') {
      ctx.fillStyle = this.opts.background;
      ctx.fillRect(0, 0, w, h);
    }
    for (const p of this.particles) {
      ctx.save();
      const glow = p.glow || 0;
      if (glow > 0) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 18 * glow + 6;
      }
      // bond line for diatomic look
      const grd = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.2, p.x, p.y, p.r);
      grd.addColorStop(0, lighten(p.color));
      grd.addColorStop(1, p.color);
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (p.label) {
        ctx.fillStyle = readableText(p.color);
        ctx.font = `700 ${Math.max(9, p.r * 0.9)}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.label, p.x, p.y);
      }
    }
  }

  /** One-shot burst of expanding rings (used for reaction flashes). */
  flash(x, y, color = '#fbbf24') {
    if (this.reduced) return;
    const start = performance.now();
    const dur = 500;
    const ctx = this.ctx;
    const anim = (now) => {
      const t = (now - start) / dur;
      if (t >= 1) return;
      // drawn on top of next frames; simplest is to piggyback via particle glow
      requestAnimationFrame(anim);
    };
    requestAnimationFrame(anim);
    // simplest visible effect: give nearby particles a glow
    for (const p of this.particles) {
      if (Math.hypot(p.x - x, p.y - y) < 60) p.glow = 1;
    }
  }
}

function lighten(hex) {
  const { r, g, b } = hexToRgb(hex);
  const f = 0.4;
  return `rgb(${Math.round(r + (255 - r) * f)},${Math.round(g + (255 - g) * f)},${Math.round(b + (255 - b) * f)})`;
}
function readableText(hex) {
  const { r, g, b } = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? '#0b0e13' : '#ffffff';
}
function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const int = parseInt(n, 16);
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
}

export { hexToRgb };
