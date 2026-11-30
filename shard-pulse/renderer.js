// High-DPI Canvas 2D renderer for SHARD PULSE
// Deep indigo (#0B1020) + high-contrast neon geometry + crisp particles + overdrive edge bloom

export class ArenaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.width = 960;
    this.height = 640;
    this.dust = Array.from({ length: 36 }, (_, i) => ({
      x: ((i * 197.3) % 1000) / 1000,
      y: ((i * 353.7) % 1000) / 1000,
      r: 1 + (i % 3) * 0.6,
      speed: 0.005 + (i % 5) * 0.002,
      alpha: 0.08 + (i % 4) * 0.04,
    }));
  }

  resize(width, height) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  render(sim) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Deep indigo radial background
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bgGrad.addColorStop(0, '#131C36');
    bgGrad.addColorStop(0.6, '#0D1326');
    bgGrad.addColorStop(1, '#080C18');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle floating ambient dust (depth without grid cliché)
    for (const d of this.dust) {
      const px = ((d.x + sim.elapsed * d.speed) % 1) * w;
      const py = ((d.y + Math.sin(sim.elapsed * 0.4 + d.x * 8) * 0.015 + 1) % 1) * h;
      ctx.fillStyle = `rgba(124, 210, 255, ${d.alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Screen shake transform
    if (sim.shake > 0.15) {
      const sx = (Math.random() - 0.5) * sim.shake * 1.4;
      const sy = (Math.random() - 0.5) * sim.shake * 1.4;
      ctx.translate(sx, sy);
    }

    // 2. Zero-tutorial center prompt before first damage
    if (!sim.timerStarted && sim.phase === 'arena') {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const pulse = 1 + Math.sin(sim.elapsed * 3.2) * 0.08;
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 229, 255, 0.42)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(cx, cy, 74 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(226, 248, 255, 0.92)';
      ctx.font = '700 16px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MOVE / DRAG TO BREAK', cx, cy - 8);
      ctx.fillStyle = 'rgba(138, 180, 220, 0.85)';
      ctx.font = '500 13px system-ui, "PingFang SC", sans-serif';
      ctx.fillText('滑动光标或手指粉碎方块 · 首次命中开始计时', cx, cy + 16);
      ctx.restore();
    }

    // 3. Shockwaves & pulse wave ripples
    for (const sw of sim.shockwaves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = a * 0.72;
      ctx.lineWidth = 3 * a + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const pr of sim.pulseRings) {
      const a = Math.max(0, pr.life / pr.maxLife);
      ctx.save();
      ctx.strokeStyle = pr.overdrive ? '#FFD700' : '#22E5FF';
      ctx.globalAlpha = a * 0.55;
      ctx.lineWidth = 2.5 * a;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Laser Turrets & Beams
    for (const t of sim.lasers) {
      if (t.beamTo) {
        ctx.save();
        ctx.lineCap = 'round';
        // Outer glow
        ctx.strokeStyle = sim.overdriveTimer > 0 ? 'rgba(255, 215, 0, 0.42)' : 'rgba(255, 159, 28, 0.38)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.beamTo.x, t.beamTo.y);
        ctx.stroke();
        // Inner white-hot core
        ctx.strokeStyle = '#FFF7D6';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.beamTo.x, t.beamTo.y);
        ctx.stroke();
        // Impact flare
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.arc(t.beamTo.x, t.beamTo.y, 5 + Math.sin(sim.elapsed * 30) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Turret chassis
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.angle);
      ctx.fillStyle = '#18223C';
      ctx.strokeStyle = '#FF9F1C';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Barrel
      ctx.fillStyle = '#FFD700';
      ctx.fillRect(4, -3, 13, 6);
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Geometric Target Shapes
    for (const s of sim.shapes) {
      this._drawShape(ctx, s, sim.elapsed);
    }

    // 6. Chain Lightning Arcs
    for (const arc of sim.arcs) {
      const a = Math.max(0, arc.life / arc.maxLife);
      this._drawLightning(ctx, arc.x1, arc.y1, arc.x2, arc.y2, a);
    }

    // 7. Auto Orbs & velocity ribbons
    for (const orb of sim.orbs) {
      if (orb.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < orb.trail.length; i++) {
          const t = i / orb.trail.length;
          ctx.strokeStyle = sim.overdriveTimer > 0 ? `rgba(255, 220, 77, ${t * 0.65})` : `rgba(255, 159, 28, ${t * 0.6})`;
          ctx.lineWidth = orb.radius * 1.5 * t;
          ctx.beginPath();
          ctx.moveTo(orb.trail[i - 1].x, orb.trail[i - 1].y);
          ctx.lineTo(orb.trail[i].x, orb.trail[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.shadowColor = '#FF9F1C';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#FFF5D6';
      ctx.strokeStyle = '#FF9F1C';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 8. Shard Pickups
    for (const pk of sim.pickups) {
      ctx.save();
      ctx.translate(pk.x, pk.y);
      ctx.rotate(sim.elapsed * 5 + pk.age * 4);
      ctx.fillStyle = pk.color;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      const r = pk.radius;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.78, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.78, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 9. Particles (pooled)
    for (let i = 0; i < sim.particles.length; i++) {
      const p = sim.particles[i];
      if (!p.active) continue;
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      const sz = p.size * (0.4 + 0.6 * a);
      if (p.shape === 'tri') {
        ctx.beginPath();
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.86, sz * 0.6);
        ctx.lineTo(-sz * 0.86, sz * 0.6);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
      }
      ctx.restore();
    }

    // 10. Cursor Pulse Ring
    if (sim.cursor.active && sim.phase === 'arena') {
      const r = sim.stats.pulseRadius;
      const isOd = sim.overdriveTimer > 0;
      const ringColor = isOd ? '#FFD700' : '#22E5FF';
      ctx.save();
      // Soft interior field fill
      const fieldGrad = ctx.createRadialGradient(
        sim.cursor.x,
        sim.cursor.y,
        r * 0.1,
        sim.cursor.x,
        sim.cursor.y,
        r
      );
      fieldGrad.addColorStop(0, isOd ? 'rgba(255, 215, 0, 0.14)' : 'rgba(34, 229, 255, 0.12)');
      fieldGrad.addColorStop(0.85, isOd ? 'rgba(255, 215, 0, 0.05)' : 'rgba(34, 229, 255, 0.04)');
      fieldGrad.addColorStop(1, 'rgba(34, 229, 255, 0)');
      ctx.fillStyle = fieldGrad;
      ctx.beginPath();
      ctx.arc(sim.cursor.x, sim.cursor.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Main luminous ring
      ctx.shadowColor = ringColor;
      ctx.shadowBlur = sim.cursor.down ? 18 : 11;
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = sim.cursor.down ? 3 : 2.2;
      ctx.beginPath();
      ctx.arc(sim.cursor.x, sim.cursor.y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating accent arcs
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.6;
      const rot = sim.elapsed * (isOd ? 5 : 2.1);
      for (let k = 0; k < 3; k++) {
        const start = rot + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(sim.cursor.x, sim.cursor.y, r + 4, start, start + 0.45);
        ctx.stroke();
      }

      // Crisp center reticle dot
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sim.cursor.x, sim.cursor.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 11. Floating Numbers
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < sim.texts.length; i++) {
      const t = sim.texts[i];
      if (!t.active) continue;
      const a = Math.min(1, (t.life / t.maxLife) * 1.6);
      ctx.globalAlpha = a;
      const size = Math.round(14 * t.scale);
      ctx.font = `800 ${size}px "JetBrains Mono", "Space Grotesk", monospace`;
      ctx.fillStyle = '#070B16';
      ctx.fillText(t.text, t.x + 1.5, t.y + 1.5);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();

    // 12. Overdrive screen edge bloom
    if (sim.overdriveTimer > 0) {
      const pulse = 0.28 + Math.sin(sim.elapsed * 14) * 0.1;
      ctx.save();
      const edge = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      edge.addColorStop(0, 'rgba(255, 215, 0, 0)');
      edge.addColorStop(1, `rgba(255, 200, 40, ${pulse})`);
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawShape(ctx, s, elapsed) {
    const hpRatio = Math.max(0, s.hp / s.maxHp);
    const scale = s.scalePop * (s.hitFlash > 0 ? 1.12 : 1.0);
    const isFlash = s.hitFlash > 0;

    ctx.save();
    ctx.translate(s.x, s.y);

    // Golden Prism escape countdown ring (stays upright around diamond)
    if (s.type === 'prism' && Number.isFinite(s.ttl)) {
      const pct = Math.max(0, s.ttl / s.maxTtl);
      ctx.strokeStyle = 'rgba(255, 215, 0, 0.3)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius + 9, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FFD700';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
    }

    ctx.rotate(s.rot);
    ctx.scale(scale, scale);

    ctx.shadowColor = isFlash ? '#FFFFFF' : s.glow;
    ctx.shadowBlur = isFlash ? 20 : 12;
    ctx.fillStyle = isFlash ? '#FFFFFF' : s.color;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;

    if (s.type === 'cube') {
      const half = s.radius * 0.82;
      this._roundRect(ctx, -half, -half, half * 2, half * 2, 5);
      ctx.fill();
      ctx.stroke();
      // Subtle inner neon facet
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-half * 0.55, -half * 0.55, half * 0.6, half * 0.32);
    } else if (s.type === 'hex') {
      // Inner solid hex
      this._polygon(ctx, 6, s.radius * 0.72);
      ctx.fill();
      ctx.stroke();

      // Peeling double-layer outer armor frame (strips off in 6 segments based on HP!)
      ctx.shadowBlur = 0;
      const armorSegs = Math.ceil(hpRatio * 6);
      const outerR = s.radius * 1.06;
      ctx.strokeStyle = isFlash ? '#FFFFFF' : '#FFD166';
      ctx.lineWidth = 3.2;
      for (let i = 0; i < armorSegs; i++) {
        const a1 = (Math.PI * 2 * i) / 6;
        const a2 = (Math.PI * 2 * (i + 1)) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.stroke();
      }
    } else if (s.type === 'splitter' || s.type === 'mini') {
      this._polygon(ctx, 3, s.radius * 1.05);
      ctx.fill();
      ctx.stroke();
      if (s.type === 'splitter') {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1.4;
        this._polygon(ctx, 3, s.radius * 0.45);
        ctx.stroke();
      }
    } else if (s.type === 'prism') {
      // Rotating golden diamond with shimmering facet
      const r = s.radius;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 0.88, 0);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(-r * 0.88, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 + Math.sin(elapsed * 10) * 0.3})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.65);
      ctx.lineTo(r * 0.48, 0);
      ctx.lineTo(0, r * 0.65);
      ctx.lineTo(-r * 0.48, 0);
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();

    // Compact HP bar underneath damaged high-HP targets
    if (hpRatio < 0.99 && s.maxHp > 10) {
      const bw = s.radius * 1.7;
      const bh = 4;
      const bx = s.x - bw * 0.5;
      const by = s.y + s.radius + 8;
      ctx.fillStyle = 'rgba(8, 12, 24, 0.82)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = s.color;
      ctx.fillRect(bx, by, bw * hpRatio, bh);
    }
  }

  _polygon(ctx, sides, r) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (Math.PI * 2 * i) / sides - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  _drawLightning(ctx, x1, y1, x2, y2, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const steps = 6;
    const pts = [{ x: x1, y: y1 }];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const jitter = (Math.random() - 0.5) * 22;
      pts.push({
        x: x1 + dx * t + nx * jitter,
        y: y1 + dy * t + ny * jitter,
      });
    }
    pts.push({ x: x2, y: y2 });

    ctx.strokeStyle = '#22E5FF';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
  }
}
