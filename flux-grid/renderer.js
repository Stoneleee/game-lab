// High-DPI Canvas 2D circuit-board renderer for FLUX GRID
import { DIRS, MODULE_MAP } from './modules.js';

export class GridRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.size = 560;
    this.pad = 16;
    this.cellSize = 80;
  }

  resize(pxSize) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.size = Math.max(280, Math.floor(pxSize));
    this.canvas.width = Math.round(this.size * this.dpr);
    this.canvas.height = Math.round(this.size * this.dpr);
    this.canvas.style.width = `${this.size}px`;
    this.canvas.style.height = `${this.size}px`;
  }

  getCellAt(clientX, clientY, gridSize) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left - this.pad;
    const y = clientY - rect.top - this.pad;
    const cell = (this.size - this.pad * 2) / gridSize;
    const gx = Math.floor(x / cell);
    const gy = Math.floor(y / cell);
    if (gx < 0 || gy < 0 || gx >= gridSize || gy >= gridSize) return null;
    return { x: gx, y: gy };
  }

  cellCenter(gx, gy, gridSize) {
    const cell = (this.size - this.pad * 2) / gridSize;
    return {
      cx: this.pad + (gx + 0.5) * cell,
      cy: this.pad + (gy + 0.5) * cell,
      cell,
    };
  }

  render(sim, uiState) {
    const ctx = this.ctx;
    const n = sim.gridSize;
    const pad = this.pad;
    const boardPx = this.size - pad * 2;
    const cell = boardPx / n;
    this.cellSize = cell;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Deep slate PCB chassis backdrop
    ctx.fillStyle = '#0D1219';
    ctx.fillRect(0, 0, this.size, this.size);

    // Subtle outer PCB board frame
    this._roundRect(ctx, pad - 6, pad - 6, boardPx + 12, boardPx + 12, 14);
    ctx.fillStyle = '#111720';
    ctx.fill();
    ctx.strokeStyle =
      sim.globalOverclockTimer > 0
        ? 'rgba(255, 215, 0, 0.55)'
        : sim.expandFlash > 0
          ? `rgba(46, 229, 157, ${0.35 + sim.expandFlash * 0.65})`
          : 'rgba(148, 178, 210, 0.16)';
    ctx.lineWidth = sim.globalOverclockTimer > 0 ? 2.5 : 1.5;
    ctx.stroke();

    // 2. Draw cell sockets & special floor tiles
    const gap = Math.max(3, Math.floor(cell * 0.07));
    for (let gy = 0; gy < n; gy++) {
      for (let gx = 0; gx < n; gx++) {
        const x = pad + gx * cell + gap;
        const y = pad + gy * cell + gap;
        const w = cell - gap * 2;
        const h = cell - gap * 2;
        const buff = sim.getFloorBuff(gx, gy);
        const oc = sim.isCellOverclocked(gx, gy);

        this._roundRect(ctx, x, y, w, h, Math.max(6, cell * 0.12));
        if (buff?.kind === 'turbo') {
          ctx.fillStyle = 'rgba(255, 215, 0, 0.11)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 215, 0, 0.55)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (buff?.kind === 'locked_gold') {
          const pulse = 0.45 + Math.sin(sim.elapsed * 4.5) * 0.25;
          ctx.fillStyle = `rgba(255, 215, 0, ${0.08 + pulse * 0.08})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 215, 0, ${pulse})`;
          ctx.lineWidth = 1.8;
          ctx.stroke();
        } else {
          ctx.fillStyle = oc ? '#1B2028' : '#161D27';
          ctx.fill();
          ctx.strokeStyle = oc ? 'rgba(255, 215, 0, 0.28)' : 'rgba(148, 178, 210, 0.09)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Subtle socket corner pins
        ctx.fillStyle = 'rgba(148, 178, 210, 0.12)';
        const pin = 2;
        ctx.fillRect(x + 4, y + 4, pin, pin);
        ctx.fillRect(x + w - 6, y + h - 6, pin, pin);

        // Floor buff labels on empty cells
        if (buff && !sim.getTile(gx, gy)) {
          ctx.fillStyle = '#FFD700';
          ctx.font = `700 ${Math.max(10, Math.round(cell * 0.16))}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            buff.kind === 'turbo' ? '×1.5' : '★ 点此激活',
            x + w * 0.5,
            y + h * 0.5
          );
        }
      }
    }

    // 3. Draw passive synergy links (Resonator -> adjacent Generators & Overclocker 3x3 aura)
    for (const [k, tile] of sim.tiles.entries()) {
      const [gx, gy] = k.split(',').map(Number);
      const { cx, cy } = this.cellCenter(gx, gy, n);

      if (tile.type === 'resonator') {
        for (const d of DIRS) {
          const adj = sim.getTile(gx + d.dx, gy + d.dy);
          if (adj && adj.type === 'generator') {
            const target = this.cellCenter(gx + d.dx, gy + d.dy, n);
            ctx.save();
            ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([5, 5]);
            ctx.lineDashOffset = -sim.elapsed * 26;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(target.cx, target.cy);
            ctx.stroke();
            ctx.restore();
          }
        }
      } else if (tile.type === 'overclocker') {
        const rx = pad + Math.max(0, gx - 1) * cell + 2;
        const ry = pad + Math.max(0, gy - 1) * cell + 2;
        const rw = (Math.min(n - 1, gx + 1) - Math.max(0, gx - 1) + 1) * cell - 4;
        const rh = (Math.min(n - 1, gy + 1) - Math.max(0, gy - 1) + 1) * cell - 4;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -sim.elapsed * 20;
        this._roundRect(ctx, rx, ry, rw, rh, 10);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Tutorial 0-second guide highlight on (2, 2)
    if (!sim.tutorialDone) {
      const { x: tx, y: ty } = sim.tutorialCell;
      const x = pad + tx * cell + gap;
      const y = pad + ty * cell + gap;
      const w = cell - gap * 2;
      const h = cell - gap * 2;
      const pulse = 0.55 + Math.sin(sim.elapsed * 5.2) * 0.35;

      ctx.save();
      this._roundRect(ctx, x, y, w, h, Math.max(6, cell * 0.12));
      ctx.fillStyle = `rgba(46, 229, 157, ${0.12 + pulse * 0.12})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(46, 229, 157, ${pulse})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Animated arrow hint inside target cell
      ctx.fillStyle = '#E6FFF5';
      ctx.font = `700 ${Math.max(11, Math.round(cell * 0.17))}px system-ui, "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('点此接通', x + w * 0.5, y + h * 0.36);
      ctx.font = `800 ${Math.max(14, Math.round(cell * 0.24))}px system-ui, sans-serif`;
      ctx.fillStyle = '#2EE59D';
      ctx.fillText('→', x + w * 0.5, y + h * 0.68);
      ctx.restore();
    }

    // 5. Hover preview ghost & range highlight
    if (uiState.hoverCell && !sim.getTile(uiState.hoverCell.x, uiState.hoverCell.y)) {
      const { x: hx, y: hy } = uiState.hoverCell;
      if (uiState.tool && uiState.tool !== 'dismantle' && sim.isModuleUnlocked(uiState.tool)) {
        // Preview Resonator / Overclocker affected tiles
        if (uiState.tool === 'resonator') {
          ctx.save();
          ctx.fillStyle = 'rgba(167, 139, 250, 0.12)';
          for (const d of DIRS) {
            const ax = hx + d.dx;
            const ay = hy + d.dy;
            if (!sim.inBounds(ax, ay)) continue;
            ctx.fillRect(pad + ax * cell + gap, pad + ay * cell + gap, cell - gap * 2, cell - gap * 2);
          }
          ctx.restore();
        } else if (uiState.tool === 'overclocker') {
          ctx.save();
          ctx.fillStyle = 'rgba(255, 215, 0, 0.09)';
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const ax = hx + dx;
              const ay = hy + dy;
              if (!sim.inBounds(ax, ay)) continue;
              ctx.fillRect(pad + ax * cell + gap, pad + ay * cell + gap, cell - gap * 2, cell - gap * 2);
            }
          }
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = 0.45;
        this._drawModule(
          ctx,
          hx,
          hy,
          { type: uiState.tool, dir: uiState.placeDir, pulseFlash: 0 },
          n,
          sim.elapsed,
          false
        );
        ctx.restore();
      }
    }

    // 6. Draw all placed modules
    for (const [k, tile] of sim.tiles.entries()) {
      const [gx, gy] = k.split(',').map(Number);
      const isSelected =
        uiState.selectedCell && uiState.selectedCell.x === gx && uiState.selectedCell.y === gy;
      const isDismantleHover =
        uiState.tool === 'dismantle' &&
        uiState.hoverCell &&
        uiState.hoverCell.x === gx &&
        uiState.hoverCell.y === gy &&
        !tile.fixed;
      this._drawModule(ctx, gx, gy, tile, n, sim.elapsed, isSelected, isDismantleHover);
    }

    // 7. Draw 60fps interpolated Energy Pulses
    const prog = sim.getTickProgress();
    for (const p of sim.pulses) {
      const ix = p.prevX + (p.x - p.prevX) * prog;
      const iy = p.prevY + (p.y - p.prevY) * prog;
      const px = pad + (ix + 0.5) * cell;
      const py = pad + (iy + 0.5) * cell;
      const tx = pad + (p.prevX + 0.5) * cell;
      const ty = pad + (p.prevY + 0.5) * cell;

      const color = this._pulseColor(p.value, sim.globalOverclockTimer > 0 || p.overclocked);
      const radius = Math.min(cell * 0.2, 5.5 + Math.log10(Math.max(1, p.value)) * 2.1);

      // Luminous trail
      ctx.save();
      const grad = ctx.createLinearGradient(tx, ty, px, py);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(1, color);
      ctx.strokeStyle = grad;
      ctx.lineWidth = radius * 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx + (px - tx) * 0.2, ty + (py - ty) * 0.2);
      ctx.lineTo(px, py);
      ctx.stroke();

      // Core orb
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px, py, radius * 0.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Leak Sparks
    for (const s of sim.sparks) {
      const a = Math.max(0, s.life / s.maxLife);
      const cx = pad + (s.gx + 0.5) * cell + s.ox;
      const cy = pad + (s.gy + 0.5) * cell + s.oy;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.8 * a + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Floating Harvest Popups
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of sim.popups) {
      const a = Math.min(1, (pop.life / pop.maxLife) * 1.5);
      const { cx, cy } = this.cellCenter(pop.gx, pop.gy, n);
      ctx.globalAlpha = a;
      ctx.font = `800 ${Math.max(12, Math.round(cell * 0.22))}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#090D14';
      ctx.fillText(pop.text, cx + 1.5, cy - cell * 0.28 + pop.yOffset + 1.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, cx, cy - cell * 0.28 + pop.yOffset);
    }
    ctx.restore();

    ctx.restore();
  }

  _pulseColor(val, isGold) {
    if (isGold) return '#FFD700';
    if (val >= 500) return '#FF3B9A';
    if (val >= 60) return '#FF9F1C';
    if (val >= 12) return '#22E5FF';
    return '#2EE59D';
  }

  _drawModule(ctx, gx, gy, tile, gridSize, elapsed, isSelected, isDismantleHover = false) {
    const { cx, cy, cell } = this.cellCenter(gx, gy, gridSize);
    const pad = Math.max(4, Math.floor(cell * 0.1));
    const size = cell - pad * 2;
    const half = size * 0.5;
    const spec = MODULE_MAP[tile.type];
    const color = tile.type === 'core' ? '#2EE59D' : spec?.color || '#CBD5E1';

    ctx.save();
    ctx.translate(cx, cy);

    // Module chassis plate
    this._roundRect(ctx, -half, -half, size, size, Math.max(6, cell * 0.13));
    ctx.fillStyle = isDismantleHover
      ? 'rgba(255, 77, 109, 0.25)'
      : tile.type === 'core'
        ? '#122A25'
        : '#1C2533';
    ctx.fill();

    ctx.strokeStyle = isDismantleHover
      ? '#FF4D6D'
      : isSelected
        ? '#FFFFFF'
        : tile.pulseFlash > 0.1
          ? color
          : `${color}88`;
    ctx.lineWidth = isSelected || tile.pulseFlash > 0.2 ? 2.4 : 1.5;
    if (tile.pulseFlash > 0.15) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 12 * tile.pulseFlash;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Direction indicator(s)
    const dirAngle = DIRS[tile.dir || 0].angle;

    if (tile.type === 'core') {
      // Spinning harvest core
      ctx.save();
      ctx.rotate(elapsed * 0.9);
      ctx.strokeStyle = '#2EE59D';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const r = half * 0.68;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#2EE59D';
      ctx.beginPath();
      ctx.arc(0, 0, half * (0.28 + tile.pulseFlash * 0.08), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#091512';
      ctx.font = `800 ${Math.max(9, Math.round(cell * 0.15))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0.5);
    } else if (tile.type === 'generator') {
      this._drawOutputArrow(ctx, dirAngle, half, color);
      // Ring + charge arc
      ctx.strokeStyle = 'rgba(46, 229, 157, 0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, half * 0.44, 0, Math.PI * 2);
      ctx.stroke();

      const ch = Math.min(1, tile.charge || 0);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, half * 0.44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ch);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, half * 0.18, 0, Math.PI * 2);
      ctx.fill();
    } else if (tile.type === 'belt') {
      ctx.save();
      ctx.rotate(dirAngle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const s = half * 0.34;
      ctx.beginPath();
      ctx.moveTo(-s * 1.1, -s);
      ctx.lineTo(s * 0.1, 0);
      ctx.lineTo(-s * 1.1, s);
      ctx.moveTo(-s * 0.1, -s);
      ctx.lineTo(s * 1.1, 0);
      ctx.lineTo(-s * 0.1, s);
      ctx.stroke();
      ctx.restore();
    } else if (tile.type === 'booster') {
      this._drawOutputArrow(ctx, dirAngle, half, color);
      ctx.fillStyle = color;
      ctx.font = `800 ${Math.max(12, Math.round(cell * 0.24))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+5', 0, 0.5);
    } else if (tile.type === 'amplifier') {
      this._drawOutputArrow(ctx, dirAngle, half, color);
      ctx.fillStyle = color;
      ctx.font = `800 ${Math.max(12, Math.round(cell * 0.24))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×2', 0, 0.5);
    } else if (tile.type === 'resonator') {
      const r = half * 0.52;
      ctx.fillStyle = 'rgba(167, 139, 250, 0.25)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 4 resonance nodes
      ctx.fillStyle = color;
      for (const d of DIRS) {
        ctx.beginPath();
        ctx.arc(d.dx * half * 0.72, d.dy * half * 0.72, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (tile.type === 'merger') {
      this._drawOutputArrow(ctx, dirAngle, half, color);
      ctx.save();
      ctx.rotate(dirAngle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-half * 0.45, -half * 0.4);
      ctx.lineTo(half * 0.28, 0);
      ctx.lineTo(-half * 0.45, half * 0.4);
      ctx.stroke();
      ctx.restore();
      if (tile.buffer) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (tile.type === 'splitter') {
      // Draw TWO perpendicular output arrows (left & right of facing dir)
      const leftA = DIRS[(tile.dir + 3) % 4].angle;
      const rightA = DIRS[(tile.dir + 1) % 4].angle;
      this._drawOutputArrow(ctx, leftA, half, color);
      this._drawOutputArrow(ctx, rightA, half, color);
      ctx.save();
      ctx.rotate(dirAngle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-half * 0.35, 0);
      ctx.lineTo(0, 0);
      ctx.lineTo(0, -half * 0.45);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, half * 0.45);
      ctx.stroke();
      ctx.restore();
    } else if (tile.type === 'overclocker') {
      ctx.fillStyle = color;
      ctx.shadowColor = '#FFD700';
      ctx.shadowBlur = 10;
      const s = half * 0.56;
      ctx.beginPath();
      ctx.moveTo(s * 0.15, -s);
      ctx.lineTo(-s * 0.55, s * 0.08);
      ctx.lineTo(0, s * 0.08);
      ctx.lineTo(-s * 0.18, s);
      ctx.lineTo(s * 0.58, -s * 0.1);
      ctx.lineTo(s * 0.04, -s * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  _drawOutputArrow(ctx, angle, half, color) {
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = color;
    const tip = half * 0.88;
    const base = half * 0.56;
    const w = half * 0.24;
    ctx.beginPath();
    ctx.moveTo(tip, 0);
    ctx.lineTo(base, -w);
    ctx.lineTo(base, w);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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
}
