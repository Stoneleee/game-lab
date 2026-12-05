// v2 High-DPI Canvas 2D renderer for SHARD PULSE
// - 0-5s visual onboarding: animated ghost cursor glide + highlighted target cube reticle
// - Clear visual attribution for Laser focus-ramp lock brackets, Auto Orbs, Chain Arcs, and Shockwaves
// - Respects Reduced FX & Hide Damage Numbers settings + Safari-safe DPR cap (<= 2)

export class ArenaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.width = 960;
    this.height = 640;
    this.dust = Array.from({ length: 30 }, (_, i) => ({
      x: ((i * 197.3) % 1000) / 1000,
      y: ((i * 353.7) % 1000) / 1000,
      r: 1 + (i % 3) * 0.55,
      speed: 0.004 + (i % 5) * 0.0018,
      alpha: 0.07 + (i % 4) * 0.035,
    }));
  }

  resize(width, height) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, Math.floor(width));
    this.height = Math.max(320, Math.floor(height));
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  render(sim) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const reduced = sim.settings.reducedFx;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Deep indigo radial background
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    bgGrad.addColorStop(0, '#131C36');
    bgGrad.addColorStop(0.6, '#0D1326');
    bgGrad.addColorStop(1, '#080C18');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle floating ambient dust (skipped in Reduced FX)
    if (!reduced) {
      for (const d of this.dust) {
        const px = ((d.x + sim.elapsed * d.speed) % 1) * w;
        const py = ((d.y + Math.sin(sim.elapsed * 0.4 + d.x * 8) * 0.015 + 1) % 1) * h;
        ctx.fillStyle = `rgba(124, 210, 255, ${d.alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Screen shake transform (disabled in Reduced FX or while paused)
    if (!reduced && !sim.paused && sim.shake > 0.15) {
      const sx = (Math.random() - 0.5) * sim.shake * 1.3;
      const sy = (Math.random() - 0.5) * sim.shake * 1.3;
      ctx.translate(sx, sy);
    }

    // 2. 0-5s Visual Onboarding Guide (animated ghost cursor trajectory toward highlighted cube)
    if (!sim.timerStarted && sim.phase === 'arena') {
      this._drawOnboardingCue(ctx, sim, w, h);
    }

    // 3. Pooled Shockwaves & Pulse Wave Ripples
    for (let i = 0; i < sim.shockwaves.length; i++) {
      const sw = sim.shockwaves[i];
      if (!sw.active) continue;
      const a = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = a * 0.7;
      ctx.lineWidth = 3 * a + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < sim.pulseRings.length; i++) {
      const pr = sim.pulseRings[i];
      if (!pr.active) continue;
      const a = Math.max(0, pr.life / pr.maxLife);
      ctx.save();
      ctx.strokeStyle = pr.overdrive ? '#FFD700' : '#22E5FF';
      ctx.globalAlpha = a * 0.52;
      ctx.lineWidth = 2.4 * a;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Focus-Ramp Laser Turrets & Target Lock Brackets
    for (const t of sim.lasers) {
      if (t.beamTo) {
        const ramp = t.beamTo.ramp || 0;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle =
          sim.overdriveTimer > 0
            ? 'rgba(255, 215, 0, 0.45)'
            : `rgba(255, 159, 28, ${0.32 + ramp * 0.25})`;
        ctx.lineWidth = 7 + ramp * 6;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.beamTo.x, t.beamTo.y);
        ctx.stroke();

        ctx.strokeStyle = '#FFF7D6';
        ctx.lineWidth = 2.2 + ramp * 1.4;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.beamTo.x, t.beamTo.y);
        ctx.stroke();

        // Target lock brackets around focused enemy (clear visual attribution!)
        const br = (t.beamTo.radius || 24) + 7;
        ctx.strokeStyle = '#FFD166';
        ctx.lineWidth = 2;
        this._drawLockBrackets(ctx, t.beamTo.x, t.beamTo.y, br);
        ctx.restore();
      }

      // Turret chassis + focus charge ring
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
      ctx.fillStyle = '#FFD700';
      ctx.fillRect(4, -3, 13, 6);
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Geometric Target Shapes
    for (const s of sim.shapes) {
      this._drawShape(ctx, s, sim.elapsed, reduced);
    }

    // 6. Pooled Chain Lightning Arcs
    for (let i = 0; i < sim.arcs.length; i++) {
      const arc = sim.arcs[i];
      if (!arc.active) continue;
      const a = Math.max(0, arc.life / arc.maxLife);
      this._drawLightning(ctx, arc.x1, arc.y1, arc.x2, arc.y2, a, reduced);
    }

    // 7. Auto Orbs & Luminous Trails
    for (const orb of sim.orbs) {
      if (orb.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < orb.trail.length; i++) {
          const t = i / orb.trail.length;
          ctx.strokeStyle =
            sim.overdriveTimer > 0
              ? `rgba(255, 220, 77, ${t * 0.62})`
              : `rgba(255, 159, 28, ${t * 0.56})`;
          ctx.lineWidth = orb.radius * 1.45 * t;
          ctx.beginPath();
          ctx.moveTo(orb.trail[i - 1].x, orb.trail[i - 1].y);
          ctx.lineTo(orb.trail[i].x, orb.trail[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      if (!reduced) {
        ctx.shadowColor = '#FF9F1C';
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = '#FFF5D6';
      ctx.strokeStyle = '#FF9F1C';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 8. Pooled Shard Pickups (with subtle magnetic tether when locked-on!)
    for (let i = 0; i < sim.pickups.length; i++) {
      const pk = sim.pickups[i];
      if (!pk.active) continue;
      if (pk.age >= 0.85 && !reduced) {
        ctx.save();
        ctx.strokeStyle = 'rgba(124, 248, 255, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pk.x, pk.y);
        ctx.lineTo(sim.cursor.x, sim.cursor.y);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(pk.x, pk.y);
      ctx.rotate(sim.elapsed * 5 + pk.age * 4);
      ctx.fillStyle = pk.color;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.1;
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

    // 9. Pooled Particles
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

    // 10. Hover-to-Act Cursor Pulse Ring
    if (sim.cursor.active && sim.phase === 'arena') {
      const r = sim.stats.pulseRadius;
      const isOd = sim.overdriveTimer > 0;
      const ringColor = isOd ? '#FFD700' : '#22E5FF';
      ctx.save();
      const fieldGrad = ctx.createRadialGradient(
        sim.cursor.x,
        sim.cursor.y,
        r * 0.1,
        sim.cursor.x,
        sim.cursor.y,
        r
      );
      fieldGrad.addColorStop(0, isOd ? 'rgba(255, 215, 0, 0.14)' : 'rgba(34, 229, 255, 0.12)');
      fieldGrad.addColorStop(0.85, isOd ? 'rgba(255, 215, 0, 0.04)' : 'rgba(34, 229, 255, 0.04)');
      fieldGrad.addColorStop(1, 'rgba(34, 229, 255, 0)');
      ctx.fillStyle = fieldGrad;
      ctx.beginPath();
      ctx.arc(sim.cursor.x, sim.cursor.y, r, 0, Math.PI * 2);
      ctx.fill();

      if (!reduced) {
        ctx.shadowColor = ringColor;
        ctx.shadowBlur = sim.cursor.down ? 16 : 10;
      }
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = sim.cursor.down ? 3 : 2.2;
      ctx.beginPath();
      ctx.arc(sim.cursor.x, sim.cursor.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 1.5;
      const rot = sim.elapsed * (isOd ? 5 : 2.1);
      for (let k = 0; k < 3; k++) {
        const start = rot + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(sim.cursor.x, sim.cursor.y, r + 4, start, start + 0.45);
        ctx.stroke();
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sim.cursor.x, sim.cursor.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 11. Pooled Floating Numbers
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
      ctx.fillText(t.text, t.x + 1.4, t.y + 1.4);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();

    // 12. Overdrive Screen Edge Bloom
    if (sim.overdriveTimer > 0) {
      const pulse = reduced ? 0.18 : 0.26 + Math.sin(sim.elapsed * 14) * 0.08;
      ctx.save();
      const edge = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.36,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      edge.addColorStop(0, 'rgba(255, 215, 0, 0)');
      edge.addColorStop(1, `rgba(255, 200, 40, ${pulse})`);
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawOnboardingCue(ctx, sim, w, h) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const pulse = 1 + Math.sin(sim.elapsed * 3.4) * 0.07;

    ctx.save();
    // Highlight target cube & animate a smooth ghost cursor arc gliding toward it
    const target = sim.shapes.find((s) => s.id === sim.guideShapeId) || sim.shapes[0];
    if (target) {
      // Target lock ring on recommended first cube
      ctx.strokeStyle = 'rgba(34, 229, 255, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(target.x, target.y, target.radius + 11 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Dashed trajectory curve from center -> target
      const tPhase = (sim.elapsed * 0.72) % 1;
      const ease = tPhase < 0.75 ? tPhase / 0.75 : 1;
      const gx = cx + (target.x - cx) * ease;
      const gy = cy + (target.y - cy) * ease;

      ctx.strokeStyle = 'rgba(34, 229, 255, 0.34)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Animated ghost cursor pulse ring
      ctx.strokeStyle = `rgba(34, 229, 255, ${0.72 * (1 - tPhase * 0.35)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#E6FCFF';
      ctx.beginPath();
      ctx.arc(gx, gy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center soft ring + crisp bilingual micro-cue
    ctx.strokeStyle = 'rgba(34, 229, 255, 0.38)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(cx, cy, 68 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(232, 248, 255, 0.94)';
    ctx.font = '700 16px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MOVE / DRAG TO BREAK', cx, cy - 8);
    ctx.fillStyle = 'rgba(154, 194, 232, 0.9)';
    ctx.font = '500 13px system-ui, "PingFang SC", sans-serif';
    ctx.fillText('Hover to attack. The timer starts on your first hit.', cx, cy + 16);
    ctx.restore();
  }

  _drawLockBrackets(ctx, x, y, r) {
    const len = 7;
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (const [sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + sx * r, y + sy * (r - len));
      ctx.lineTo(x + sx * r, y + sy * r);
      ctx.lineTo(x + sx * (r - len), y + sy * r);
      ctx.stroke();
    }
  }

  _drawShape(ctx, s, elapsed, reduced) {
    const hpRatio = Math.max(0, s.hp / s.maxHp);
    const scale = s.scalePop * (s.hitFlash > 0 ? 1.11 : 1.0);
    const isFlash = s.hitFlash > 0;

    ctx.save();
    ctx.translate(s.x, s.y);

    if (s.type === 'prism' && Number.isFinite(s.ttl)) {
      const pct = Math.max(0, s.ttl / s.maxTtl);
      ctx.strokeStyle = 'rgba(255, 215, 0, 0.28)';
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

    if (!reduced) {
      ctx.shadowColor = isFlash ? '#FFFFFF' : s.glow;
      ctx.shadowBlur = isFlash ? 18 : 11;
    }
    ctx.fillStyle = isFlash ? '#FFFFFF' : s.color;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;

    if (s.type === 'cube') {
      const half = s.radius * 0.82;
      this._roundRect(ctx, -half, -half, half * 2, half * 2, 5);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-half * 0.55, -half * 0.55, half * 0.6, half * 0.32);
    } else if (s.type === 'hex') {
      this._polygon(ctx, 6, s.radius * 0.72);
      ctx.fill();
      ctx.stroke();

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

  _drawLightning(ctx, x1, y1, x2, y2, alpha, reduced) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const steps = reduced ? 3 : 5;
    const pts = [{ x: x1, y: y1 }];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const jitter = (Math.random() - 0.5) * 18;
      pts.push({
        x: x1 + dx * t + nx * jitter,
        y: y1 + dy * t + ny * jitter,
      });
    }
    pts.push({ x: x2, y: y2 });

    ctx.strokeStyle = '#22E5FF';
    ctx.lineWidth = reduced ? 3 : 4.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
  }
}
