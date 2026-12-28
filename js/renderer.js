(function () {
  "use strict";

  const BW = (window.BW = window.BW || {});
  const M = BW.Math;
  const E = BW.Entities;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.viewW = window.innerWidth;
      this.viewH = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;
      this.stageCanvas = document.createElement("canvas");
      this.stageCtx = this.stageCanvas.getContext("2d");
      this.staticLayersReady = false;

      // Ambient sky clouds in normalized coordinates
      this.clouds = [
        { x: 0.08, y: 0.14, s: 1.0, spd: 0.008 },
        { x: 0.34, y: 0.09, s: 0.78, spd: 0.006 },
        { x: 0.66, y: 0.16, s: 1.15, spd: 0.009 },
        { x: 0.88, y: 0.24, s: 0.85, spd: 0.007 },
        { x: 0.2, y: 0.33, s: 0.62, spd: 0.005 },
      ];

      this.resize();
    }

    resize() {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      this.viewW = nextW;
      this.viewH = nextH;
      this.dpr = nextDpr;

      const canvasWidth = Math.round(this.viewW * this.dpr);
      const canvasHeight = Math.round(this.viewH * this.dpr);
      if (this.canvas.width !== canvasWidth) this.canvas.width = canvasWidth;
      if (this.canvas.height !== canvasHeight) this.canvas.height = canvasHeight;
      const cssWidth = this.viewW + "px";
      const cssHeight = this.viewH + "px";
      if (this.canvas.style.width !== cssWidth) this.canvas.style.width = cssWidth;
      if (this.canvas.style.height !== cssHeight) this.canvas.style.height = cssHeight;

      // Leave comfortable breathing room for top/bottom HUD on standard viewports
      const padX = this.viewW < 640 ? 6 : 18;
      const padBot = this.viewH < 560 ? 18 : 34;
      const compactHudTop = this.viewW <= 420
        ? (this.viewH <= 420 ? 132 : 152)
        : this.viewW <= 1420 ? 112 : null;
      const requestedPadTop = compactHudTop || (this.viewH < 560 ? 48 : 54);
      const minStageTop = this.viewH - padBot - 200;
      const minHudTop = this.viewW <= 420 && this.viewH <= 420 ? 132 : 40;
      const padTop = this.viewW <= 1420 && this.viewH < 560
        ? Math.min(requestedPadTop, Math.max(minHudTop, minStageTop))
        : requestedPadTop;

      const availW = Math.max(200, this.viewW - padX * 2);
      const minStageHeight = this.viewW <= 420 && this.viewH <= 420
        ? Math.max(100, this.viewH - padTop - padBot)
        : 200;
      const availH = Math.max(minStageHeight, this.viewH - padTop - padBot);

      this.scale = Math.min(availW / BW.WORLD_W, availH / BW.WORLD_H);
      this.offsetX = (this.viewW - BW.WORLD_W * this.scale) * 0.5;
      this.offsetY = padTop + (availH - BW.WORLD_H * this.scale) * 0.5;

      if (!this.staticLayersReady) this._rebuildStaticLayers();
    }

    _rebuildStaticLayers() {
      this.stageCanvas.width = BW.WORLD_W;
      this.stageCanvas.height = BW.WORLD_H;
      this.drawStageFrame(this.stageCtx);
      this.staticLayersReady = true;
    }

    screenToWorld(sx, sy) {
      return {
        x: (sx - this.offsetX) / this.scale,
        y: (sy - this.offsetY) / this.scale,
      };
    }

    render(state, windSolver, ui, time) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Full-bleed sunlit sky backdrop
      this.drawBackdrop(ctx, time, ui.gustBoost || 0);

      // Transform into virtual 1200 x 700 world
      ctx.save();
      ctx.translate(this.offsetX, this.offsetY);
      ctx.scale(this.scale, this.scale);

      // 2. Clean drafting workshop stage board
      ctx.drawImage(this.stageCanvas, 0, 0);

      // 3. Decorative & mechanical conduits (behind machines)
      for (const conduit of state.conduits) {
        this.drawConduit(ctx, conduit, time);
      }

      // 4. Optional ghost hints (behind movable objects for clarity)
      if (ui.showHints && state.hints && state.hints.length > 0) {
        this.drawHints(ctx, state, time);
      }

      // 5. Gate travel rails
      for (const gate of state.gates) {
        this.drawGateTrack(ctx, gate);
      }

      // 6. Mechanical Gears
      for (const gear of state.gears) {
        this.drawGear(ctx, gear);
      }

      // 7. Ambient floating motes
      this.drawAmbientMotes(ctx, windSolver);

      // 8. Wind ribbon streamlines (layered beneath solid hardware)
      this.drawWindBeams(ctx, windSolver, time, ui.gustBoost || 0);

      // 8b. Dotted aim preview for the currently selected rotatable windmill
      if (ui.selected && ui.selected.type === "windmill" && ui.selected.canRedirect) {
        this.drawAimPreview(ctx, ui.selected, state, windSolver, time);
      }

      // Draw wind sprites beneath hardware so streaks cannot visually cross solid objects.
      this.drawWindParticles(ctx, windSolver);

      // 9. Obstacles (walls, grates, dampers)
      for (const obs of state.obstacles) {
        this.drawObstacle(ctx, obs, time);
      }

      // 10. Pressure pads
      for (const pad of state.pads) {
        this.drawPad(ctx, pad, time);
      }

      // 11. Blast gates
      for (const gate of state.gates) {
        this.drawGate(ctx, gate);
      }

      // 12. Valve switches
      for (const valve of state.valves) {
        this.drawValve(ctx, valve, ui.hovered === valve, time);
      }

      // 13. Windmills & Dynamos
      for (const wm of state.windmills) {
        this.drawWindmill(ctx, wm, ui, time);
      }

      // 14. Rolling brass orbs
      for (const orb of state.orbs) {
        this.drawOrb(ctx, orb);
      }

      // 15. Emitters & Booster Fans
      for (const em of state.emitters) {
        this.drawEmitter(ctx, em, ui, time);
      }

      // 16. Deflector vanes + interactive handles
      for (const vane of state.vanes) {
        this.drawVane(ctx, vane, ui, time);
      }

      // 17. Foreground blocked-path indicators
      this.drawBlockedMarkers(ctx, windSolver, time);

      // 17b. Rising machine-activation popups
      if (state.toasts && state.toasts.length > 0) {
        this.drawToasts(ctx, state.toasts);
      }

      // 17c. Friendly on-canvas tutorial instructions for Level 1 only (never during title overlay)
      if (state.isTutorial && ui.showTutorial) {
        this.drawTutorialOverlay(ctx, state, time);
      }

      // 18. Celebration confetti sparks (on level win)
      if (state.confetti && state.confetti.length > 0) {
        this.drawConfetti(ctx, state.confetti);
      }

      ctx.restore(); // exit world space
      ctx.restore(); // exit dpr
    }

    drawBackdrop(ctx, time, gustBoost) {
      const w = this.viewW;
      const h = this.viewH;
      this.drawBackdropBase(ctx);

      // Drifting soft clouds remain animated above the cached sky and hills.
      ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
      for (const c of this.clouds) {
        const cx = ((c.x + time * c.spd * (1 + gustBoost * 1.4)) % 1.24 - 0.12) * w;
        const cy = c.y * h;
        const r = 34 * c.s;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.9, cy - r * 0.25, r * 0.85, 0, Math.PI * 2);
        ctx.arc(cx + r * 1.85, cy + r * 0.05, r * 0.72, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.85, cy + r * 0.12, r * 0.66, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawBackdropBase(ctx) {
      const w = this.viewW;
      const h = this.viewH;
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#9ad1e3");
      sky.addColorStop(0.45, "#d8eef2");
      sky.addColorStop(0.78, "#f3f0e0");
      sky.addColorStop(1, "#f2dfb9");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Warm morning sun glow
      const sunX = w * 0.14;
      const sunY = h * 0.18;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.max(w, h) * 0.42);
      sunGrad.addColorStop(0, "rgba(255, 250, 224, 0.9)");
      sunGrad.addColorStop(0.22, "rgba(255, 238, 178, 0.36)");
      sunGrad.addColorStop(1, "rgba(255, 238, 178, 0)");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);

      // Soft rolling hillside silhouette along the bottom
      ctx.fillStyle = "rgba(116, 170, 152, 0.22)";
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.quadraticCurveTo(w * 0.22, h * 0.81, w * 0.48, h * 0.89);
      ctx.quadraticCurveTo(w * 0.76, h * 0.96, w, h * 0.82);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(205, 166, 108, 0.18)";
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.quadraticCurveTo(w * 0.28, h * 0.95, w * 0.56, h * 0.86);
      ctx.quadraticCurveTo(w * 0.84, h * 0.79, w, h * 0.91);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }

    drawStageFrame(ctx) {
      // Soft ambient card shadow for the workshop stage
      ctx.save();
      ctx.shadowColor = "rgba(34, 48, 60, 0.14)";
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 12;

      const stageGrad = ctx.createLinearGradient(0, 0, 0, BW.WORLD_H);
      stageGrad.addColorStop(0, "rgba(255, 253, 246, 0.86)");
      stageGrad.addColorStop(0.65, "rgba(246, 250, 249, 0.86)");
      stageGrad.addColorStop(1, "rgba(248, 241, 224, 0.9)");

      M.roundRectPath(ctx, 28, 28, BW.WORLD_W - 56, BW.WORLD_H - 56, 26);
      ctx.fillStyle = stageGrad;
      ctx.fill();
      ctx.restore();

      // Subtle blueprint drafting grid clipped to the stage
      ctx.save();
      M.roundRectPath(ctx, 28, 28, BW.WORLD_W - 56, BW.WORLD_H - 56, 26);
      ctx.clip();

      ctx.strokeStyle = "rgba(23, 120, 134, 0.065)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 60; x < BW.WORLD_W - 28; x += 40) {
        ctx.moveTo(x, 28);
        ctx.lineTo(x, BW.WORLD_H - 28);
      }
      for (let y = 60; y < BW.WORLD_H - 28; y += 40) {
        ctx.moveTo(28, y);
        ctx.lineTo(BW.WORLD_W - 28, y);
      }
      ctx.stroke();

      // Slightly bolder major grid lines
      ctx.strokeStyle = "rgba(23, 120, 134, 0.1)";
      ctx.beginPath();
      for (let x = 120; x < BW.WORLD_W - 28; x += 120) {
        ctx.moveTo(x, 28);
        ctx.lineTo(x, BW.WORLD_H - 28);
      }
      for (let y = 120; y < BW.WORLD_H - 28; y += 120) {
        ctx.moveTo(28, y);
        ctx.lineTo(BW.WORLD_W - 28, y);
      }
      ctx.stroke();
      ctx.restore();

      // Crisp brass stage border
      M.roundRectPath(ctx, 28, 28, BW.WORLD_W - 56, BW.WORLD_H - 56, 26);
      ctx.strokeStyle = "rgba(182, 128, 48, 0.42)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Corner brass rivets
      const corners = [
        [48, 48],
        [BW.WORLD_W - 48, 48],
        [48, BW.WORLD_H - 48],
        [BW.WORLD_W - 48, BW.WORLD_H - 48],
      ];
      for (const [cx, cy] of corners) {
        ctx.fillStyle = "#c98c32";
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff1c7";
        ctx.beginPath();
        ctx.arc(cx - 1.3, cy - 1.3, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawConduit(ctx, conduit, time) {
      const pts = conduit.points;
      if (!pts || pts.length < 2) return;
      const ch = BW.CHANNELS[conduit.channel] || BW.CHANNELS.teal;

      const tracePath = () => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i][0], pts[i][1]);
        }
      };

      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // Outer brass/dark casing
      tracePath();
      ctx.strokeStyle = "rgba(62, 74, 84, 0.25)";
      ctx.lineWidth = 14;
      ctx.stroke();

      tracePath();
      ctx.strokeStyle = conduit.active ? ch.dark : "#96a3ab";
      ctx.lineWidth = 10;
      ctx.stroke();

      // Inner core
      tracePath();
      ctx.strokeStyle = conduit.active ? ch.main : "#cfd8de";
      ctx.lineWidth = 6;
      ctx.stroke();

      // Animated flowing energy pulses
      if (conduit.active) {
        tracePath();
        ctx.strokeStyle = ch.light;
        ctx.lineWidth = 3.6;
        ctx.setLineDash([12, 16]);
        ctx.lineDashOffset = -time * 72;
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        tracePath();
        ctx.strokeStyle = ch.main;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 12]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Joint brass collars at bends
      for (let i = 1; i < pts.length - 1; i++) {
        ctx.fillStyle = conduit.active ? ch.light : "#b8c3c9";
        ctx.strokeStyle = conduit.active ? ch.dark : "#6d7b85";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pts[i][0], pts[i][1], 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    drawHints(ctx, state, time) {
      const pulse = 0.45 + 0.3 * Math.sin(time * 4.2);
      ctx.save();
      ctx.strokeStyle = `rgba(23, 150, 164, ${pulse})`;
      ctx.fillStyle = `rgba(23, 150, 164, ${pulse * 0.14})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 6]);

      for (const h of state.hints) {
        if (h.type === "vane") {
          const targetVane = state.vanes.find((v) => v.id === h.id);
          const half = (targetVane ? targetVane.length : 124) * 0.5;
          const ang = M.degToRad(h.angleDeg);
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(ang);
          M.roundRectPath(ctx, -half, -8, half * 2, 16, 8);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (h.type === "emitter") {
          const ang = M.degToRad(h.angleDeg);
          ctx.beginPath();
          ctx.moveTo(h.x, h.y);
          ctx.lineTo(h.x + Math.cos(ang) * 140, h.y + Math.sin(ang) * 140);
          ctx.stroke();
        } else if (h.type === "valve") {
          ctx.beginPath();
          ctx.arc(h.x, h.y, 38 + Math.sin(time * 5) * 4, 0, Math.PI * 2);
          ctx.stroke();
        } else if (h.type === "windmill") {
          const wm = state.windmills.find((w) => w.id === h.id);
          const r = wm ? wm.radius : 50;
          const ang = M.degToRad(h.angleDeg);
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(r * 0.45, 0);
          ctx.lineTo(r + 52, 0);
          ctx.stroke();
          // Pulsing target arrowhead
          ctx.setLineDash([]);
          ctx.fillStyle = `rgba(23, 150, 164, ${pulse * 0.85})`;
          ctx.beginPath();
          ctx.moveTo(r + 62, 0);
          ctx.lineTo(r + 42, -11);
          ctx.lineTo(r + 42, 11);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    drawGateTrack(ctx, gate) {
      ctx.save();
      const ch = BW.CHANNELS[gate.channel] || BW.CHANNELS.teal;
      ctx.strokeStyle = "rgba(34, 48, 60, 0.18)";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(gate.x + gate.w * 0.5, gate.y + gate.h * 0.5);
      ctx.lineTo(gate.x + gate.openDx + gate.w * 0.5, gate.y + gate.openDy + gate.h * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle slot box in the open position
      M.roundRectPath(ctx, gate.x + gate.openDx + 4, gate.y + gate.openDy + 4, gate.w - 8, gate.h - 8, 6);
      ctx.strokeStyle = ch.glow;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    drawGear(ctx, gear) {
      const ch = BW.CHANNELS[gear.tint] || BW.CHANNELS.brass;
      const rOuter = gear.radius;
      const rInner = gear.radius * 0.78;
      const teeth = gear.teeth;

      ctx.save();
      ctx.translate(gear.x, gear.y);
      ctx.rotate(gear.angle);

      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2;
        const step = (Math.PI * 2) / teeth;
        const a1 = a0 + step * 0.22;
        const a2 = a0 + step * 0.34;
        const a3 = a0 + step * 0.66;
        const a4 = a0 + step * 0.78;

        if (i === 0) ctx.moveTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
        else ctx.lineTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
        ctx.lineTo(Math.cos(a1) * rInner, Math.sin(a1) * rInner);
        ctx.lineTo(Math.cos(a2) * rOuter, Math.sin(a2) * rOuter);
        ctx.lineTo(Math.cos(a3) * rOuter, Math.sin(a3) * rOuter);
        ctx.lineTo(Math.cos(a4) * rInner, Math.sin(a4) * rInner);
      }
      ctx.closePath();

      const gGrad = ctx.createRadialGradient(-rOuter * 0.3, -rOuter * 0.3, 2, 0, 0, rOuter);
      gGrad.addColorStop(0, ch.light);
      gGrad.addColorStop(0.65, ch.main);
      gGrad.addColorStop(1, ch.dark);
      ctx.fillStyle = gGrad;
      ctx.fill();
      ctx.strokeStyle = ch.dark;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Inner recessed ring
      ctx.fillStyle = "rgba(255, 251, 241, 0.75)";
      ctx.beginPath();
      ctx.arc(0, 0, rInner * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ch.dark;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Spokes
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * rInner * 0.48, Math.sin(a) * rInner * 0.48);
        ctx.strokeStyle = ch.dark;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Axle pin
      ctx.fillStyle = ch.dark;
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawAmbientMotes(ctx, windSolver) {
      ctx.save();
      for (const m of windSolver.ambientMotes) {
        ctx.fillStyle = `rgba(255, 244, 200, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawWindBeams(ctx, windSolver, time, gustBoost) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (const beam of windSolver.beams) {
        if (beam.points.length < 2) continue;
        const ch = BW.CHANNELS[beam.channel] || BW.CHANNELS.teal;
        const isCenter = beam.isCenter;

        for (let i = 0; i < beam.segments.length; i++) {
          const seg = beam.segments[i];
          const s = Math.min(1, seg.strength);
          const blockedEnd = beam.blocked && i === beam.segments.length - 1;

          // Soft wide airflow ribbon
          ctx.strokeStyle = blockedEnd
            ? `rgba(229, 107, 79, ${(isCenter ? 0.32 : 0.2) * s + gustBoost * 0.04})`
            : beam.channel === "brass"
              ? `rgba(42, 168, 184, ${(isCenter ? 0.14 : 0.08) * s + gustBoost * 0.06})`
              : ch.glow.replace("0.45", String(((isCenter ? 0.18 : 0.1) * s + gustBoost * 0.06).toFixed(3)));
          // Ribbon thickness scales visibly with actual wind strength
          ctx.lineWidth = isCenter ? 10 + 16 * s + gustBoost * 6 : 6 + 7 * s;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();

          // Animated chevron flow arrows along active center beams
          if (isCenter) {
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.46 * s})`;
            ctx.lineWidth = 2.6;
            ctx.setLineDash([16, 22]);
            ctx.lineDashOffset = -time * (190 + gustBoost * 160);
            ctx.beginPath();
            ctx.moveTo(seg.x1, seg.y1);
            ctx.lineTo(seg.x2, seg.y2);
            ctx.stroke();
            ctx.setLineDash([]);

            // Crisp moving directional chevrons indicating active wind path
            const spacing = 74;
            if (seg.len >= 56) {
              const offset = (time * (110 + 75 * s + gustBoost * 90)) % spacing;
              const ang = Math.atan2(seg.dy, seg.dx);
              ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.92, 0.48 + 0.4 * s)})`;
              ctx.lineWidth = 2.2;
              for (let d = offset; d < seg.len - 18; d += spacing) {
                if (d < 18) continue;
                const ax = seg.x1 + seg.dx * d;
                const ay = seg.y1 + seg.dy * d;
                ctx.save();
                ctx.translate(ax, ay);
                ctx.rotate(ang);
                ctx.beginPath();
                ctx.moveTo(-5, -5.5);
                ctx.lineTo(3, 0);
                ctx.lineTo(-5, 5.5);
                ctx.stroke();
                ctx.restore();
              }
            }
          }
        }
      }
      ctx.restore();
    }

    drawAimPreview(ctx, wm, state, windSolver, time) {
      const prev = windSolver.computeAimPreview(wm, state);
      const activeFlow = wm.outSpool > 0.12;
      const channel = BW.CHANNELS[wm.channel] || BW.CHANNELS.teal;
      const color =
        prev.status === "blocked" ? "#e56b4f" :
          !activeFlow ? "#82919b" :
            prev.status === "target" ? "#26a87b" : channel.main;

      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -time * 42;
      ctx.beginPath();
      ctx.moveTo(prev.x1, prev.y1);
      ctx.lineTo(prev.x2, prev.y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoint status marker (emerald target ring vs coral X blocked dot)
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(prev.x2, prev.y2, prev.status === "target" ? 7.5 : 5.5, 0, Math.PI * 2);
      ctx.fill();

      if (prev.status === "blocked") {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(prev.x2 - 2.8, prev.y2 - 2.8);
        ctx.lineTo(prev.x2 + 2.8, prev.y2 + 2.8);
        ctx.moveTo(prev.x2 + 2.8, prev.y2 - 2.8);
        ctx.lineTo(prev.x2 - 2.8, prev.y2 + 2.8);
        ctx.stroke();
      } else if (prev.status === "target") {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(prev.x2, prev.y2, 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawBlockedMarkers(ctx, windSolver, time) {
      if (!windSolver.blockedMarkers || windSolver.blockedMarkers.length === 0) return;
      const pulse = 0.8 + 0.2 * Math.sin(time * 7);

      ctx.save();
      for (const m of windSolver.blockedMarkers) {
        const bx = m.x + m.nx * 10;
        const by = m.y + m.ny * 10;

        // Crisp coral stop bar flat along the obstacle face
        ctx.save();
        ctx.translate(m.x + m.nx * 2, m.y + m.ny * 2);
        ctx.rotate(Math.atan2(m.ny, m.nx) + Math.PI * 0.5);
        ctx.strokeStyle = `rgba(229, 107, 79, ${0.72 * pulse})`;
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
        ctx.restore();

        // Compact X / blocked icon pill right off the surface
        ctx.fillStyle = m.kind === "wrongIntake" ? "#d93829" : "#e56b4f";
        ctx.strokeStyle = "#fffbf1";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(bx - 3.2, by - 3.2);
        ctx.lineTo(bx + 3.2, by + 3.2);
        ctx.moveTo(bx + 3.2, by - 3.2);
        ctx.lineTo(bx - 3.2, by + 3.2);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawToasts(ctx, toasts) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const t of toasts) {
        const alpha = Math.min(1, t.life / 0.35);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = "800 12px system-ui, sans-serif";
        const tw = ctx.measureText(t.text).width + 18;
        ctx.fillStyle = t.color || "#26a87b";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        M.roundRectPath(ctx, t.x - tw * 0.5, t.y - 11, tw, 22, 11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(t.text, t.x, t.y + 0.5);
      }
      ctx.restore();
    }

    drawTutorialOverlay(ctx, state, time) {
      const w1 = state.windmills.find((w) => w.id === "w1");
      const d1 = state.windmills.find((w) => w.id === "d1");
      if (!w1 || !d1) return;

      const aligned = d1.receivingWind && !d1.blockedWrongDir;
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);

      const drawCard = (cx, cy, title, line1, line2, accent) => {
        const w = 236;
        const h = line2 ? 68 : 50;
        const x = cx - w * 0.5;
        const y = cy - h * 0.5;
        ctx.save();
        ctx.shadowColor = "rgba(34, 48, 60, 0.14)";
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        M.roundRectPath(ctx, x, y, w, h, 14);
        ctx.fillStyle = "rgba(255, 252, 244, 0.95)";
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = accent;
        ctx.font = "800 13px system-ui, sans-serif";
        ctx.fillText(title, cx, y + 18);

        ctx.fillStyle = "#334756";
        ctx.font = "600 12px system-ui, sans-serif";
        ctx.fillText(line1, cx, y + 38);

        if (line2) {
          ctx.fillStyle = "#5a6e7c";
          ctx.font = "600 11.5px system-ui, sans-serif";
          ctx.fillText(line2, cx, y + 55);
        }
        ctx.restore();
      };

      ctx.save();

      // Top objective banner inside the open arena
      if (state.objectiveText) {
        const bannerText = aligned
          ? "Great! Hold steady while the Dynamo charges to 100%"
          : state.objectiveText;
        ctx.font = "700 13.5px system-ui, sans-serif";
        const tw = ctx.measureText(bannerText).width + 36;
        const bx = BW.WORLD_W * 0.5 - tw * 0.5;
        const by = 58;
        ctx.shadowColor = "rgba(34, 48, 60, 0.08)";
        ctx.shadowBlur = 10;
        M.roundRectPath(ctx, bx, by, tw, 34, 17);
        ctx.fillStyle = "rgba(255, 251, 241, 0.92)";
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.strokeStyle = aligned ? "#26a87b" : "rgba(23, 150, 164, 0.48)";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = aligned ? "#157353" : "#125c66";
        ctx.fillText(bannerText, BW.WORLD_W * 0.5, by + 17.5);
      }

      if (!aligned) {
        // Subtle pulsing curved arrow showing clockwise rotation toward ↓ DOWN (90°)
        ctx.strokeStyle = `rgba(240, 162, 2, ${0.45 + pulse * 0.4})`;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.arc(w1.x, w1.y, w1.radius + 46, 0.08, Math.PI * 0.46);
        ctx.stroke();
        ctx.setLineDash([]);

        // Arrowhead pointing down at bottom of arc
        const ax = w1.x + Math.cos(Math.PI * 0.46) * (w1.radius + 46);
        const ay = w1.y + Math.sin(Math.PI * 0.46) * (w1.radius + 46);
        ctx.fillStyle = `rgba(240, 162, 2, ${0.7 + pulse * 0.3})`;
        ctx.beginPath();
        ctx.moveTo(ax - 10, ay + 1);
        ctx.lineTo(ax + 6, ay - 9);
        ctx.lineTo(ax + 7, ay + 9);
        ctx.closePath();
        ctx.fill();

        // Step 1 instruction card cleanly to the right of the windmill
        drawCard(
          910,
          250,
          "Step 1 · Rotate Windmill",
          "Click it or drag the brass knob",
          "Aim ↓ DOWN toward the Dynamo",
          "#c98c32"
        );

        // Short subtle label pointing to the target machine
        drawCard(
          910,
          505,
          "Target · Dynamo Machine",
          "Wait for wind at the top mouth",
          "Reaches 100% to clear Level 1",
          "#1796a4"
        );
      } else {
        // Step 2: celebrate immediate wind flow!
        drawCard(
          910,
          505,
          "Step 2 · Charging Machine!",
          "Wind path & direction match!",
          `Charge: ${Math.round(d1.charge * 100)}%`,
          "#26a87b"
        );
      }

      // Tiny friendly label beneath the wind source blower
      ctx.font = "700 11.5px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#4d6270";
      ctx.fillText("Wind Source", state.emitters[0].x, state.emitters[0].y + 52);

      ctx.restore();
    }

    drawObstacle(ctx, obs, time) {
      ctx.save();
      if (obs.kind === "hazard") {
        // Swirling turbulence vortex hazard that interrupts wind paths!
        const hx = obs.curX;
        const hy = obs.curY;
        const hr = obs.radius;

        // If moving hazard, draw subtle dotted travel path
        if (obs.moveDx !== 0 || obs.moveDy !== 0) {
          ctx.strokeStyle = "rgba(229, 107, 79, 0.28)";
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.moveTo(obs.x, obs.y);
          ctx.lineTo(obs.x + obs.moveDx, obs.y + obs.moveDy);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Outer pulsing coral storm aura
        const aura = ctx.createRadialGradient(hx, hy, hr * 0.2, hx, hy, hr * 1.15);
        aura.addColorStop(0, "rgba(182, 58, 92, 0.42)");
        aura.addColorStop(0.65, "rgba(229, 107, 79, 0.24)");
        aura.addColorStop(1, "rgba(229, 107, 79, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(hx, hy, hr * 1.15, 0, Math.PI * 2);
        ctx.fill();

        // Spinning dashed hazard ring
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(time * 2.1);
        ctx.strokeStyle = "rgba(209, 64, 58, 0.85)";
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, hr * 0.88, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Inner counter-spinning vortex spiral arms
        ctx.rotate(-time * 4.4);
        ctx.strokeStyle = "rgba(255, 224, 214, 0.82)";
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(hr * 0.22, 0, hr * 0.34, 0, Math.PI * 1.1);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();

        // Center storm core badge
        ctx.fillStyle = "#c0392b";
        ctx.strokeStyle = "#fff5f2";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hx, hy, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp lightning/warning slash glyph
        ctx.fillStyle = "#ffeaa7";
        ctx.beginPath();
        ctx.moveTo(hx + 1, hy - 7);
        ctx.lineTo(hx - 4, hy + 1);
        ctx.lineTo(hx, hy + 1);
        ctx.lineTo(hx - 1, hy + 7);
        ctx.lineTo(hx + 4, hy - 1);
        ctx.lineTo(hx, hy - 1);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
        return;
      }

      if (obs.kind === "moving") {
        // Brass rail track showing full moving obstacle travel span
        ctx.strokeStyle = "rgba(62, 74, 84, 0.24)";
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(obs.x + obs.w * 0.5, obs.y + obs.h * 0.5);
        ctx.lineTo(obs.x + obs.moveDx + obs.w * 0.5, obs.y + obs.moveDy + obs.h * 0.5);
        ctx.stroke();
        ctx.strokeStyle = "rgba(238, 160, 28, 0.45)";
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 7]);
        ctx.stroke();
        ctx.setLineDash([]);

        const x = obs.curX;
        const y = obs.curY;
        ctx.shadowColor = "rgba(34, 48, 60, 0.22)";
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 4;

        const pGrad = ctx.createLinearGradient(x, y, x + obs.w, y);
        pGrad.addColorStop(0, "#4c5c69");
        pGrad.addColorStop(0.5, "#6b7e8c");
        pGrad.addColorStop(1, "#3b4954");
        M.roundRectPath(ctx, x, y, obs.w, obs.h, 7);
        ctx.fillStyle = pGrad;
        ctx.fill();
        ctx.shadowColor = "transparent";

        // Amber/slate hazard stripes clipped inside moving piston
        ctx.save();
        M.roundRectPath(ctx, x + 3, y + 3, obs.w - 6, obs.h - 6, 5);
        ctx.clip();
        ctx.fillStyle = "#eea01c";
        for (let sy = y - 24; sy < y + obs.h + 24; sy += 26) {
          ctx.beginPath();
          ctx.moveTo(x, sy);
          ctx.lineTo(x + obs.w, sy + 13);
          ctx.lineTo(x + obs.w, sy + 23);
          ctx.lineTo(x, sy + 10);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        M.roundRectPath(ctx, x, y, obs.w, obs.h, 7);
        ctx.strokeStyle = "#26323c";
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Center brass rivet
        ctx.fillStyle = "#ffefc4";
        ctx.strokeStyle = "#6e4714";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x + obs.w * 0.5, y + obs.h * 0.5, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
        return;
      }

      if (obs.kind === "rotating") {
        const cx = obs.curX;
        const cy = obs.curY;
        ctx.strokeStyle = "rgba(201, 140, 50, 0.32)";
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 7]);
        ctx.beginPath();
        ctx.arc(cx, cy, obs.pivotRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(obs.angle);
        ctx.shadowColor = "rgba(34, 48, 60, 0.24)";
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;
        const grad = ctx.createLinearGradient(-obs.length * 0.5, 0, obs.length * 0.5, 0);
        grad.addColorStop(0, "#7b571a");
        grad.addColorStop(0.5, "#f1c15a");
        grad.addColorStop(1, "#7b571a");
        M.roundRectPath(ctx, -obs.length * 0.5, -9, obs.length, 18, 9);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.strokeStyle = "#5d4218";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = "#fff4d6";
        ctx.strokeStyle = "#7b571a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (obs.kind === "grate") {
        // Solid to orbs, transparent to wind
        M.roundRectPath(ctx, obs.x, obs.y, obs.w, obs.h, 5);
        ctx.fillStyle = "rgba(182, 134, 58, 0.12)";
        ctx.fill();
        ctx.strokeStyle = "#8a5a1b";
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Airy bars inside
        ctx.strokeStyle = "#c98c32";
        ctx.lineWidth = 2;
        if (obs.h > obs.w) {
          for (let y = obs.y + 12; y < obs.y + obs.h - 4; y += 14) {
            ctx.beginPath();
            ctx.moveTo(obs.x + 2, y);
            ctx.lineTo(obs.x + obs.w - 2, y);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(obs.x + obs.w * 0.5, obs.y + 2);
          ctx.lineTo(obs.x + obs.w * 0.5, obs.y + obs.h - 2);
          ctx.stroke();
        } else {
          for (let x = obs.x + 12; x < obs.x + obs.w - 4; x += 14) {
            ctx.beginPath();
            ctx.moveTo(x, obs.y + 2);
            ctx.lineTo(x, obs.y + obs.h - 2);
            ctx.stroke();
          }
        }
        ctx.restore();
        return;
      }

      if (obs.kind === "damper") {
        // One-way wind valve with hinged flaps + directional chevrons
        const open = obs.flapOpen;
        M.roundRectPath(ctx, obs.x, obs.y, obs.w, obs.h, 6);
        ctx.fillStyle = open > 0.25 ? "rgba(38, 168, 123, 0.12)" : "rgba(238, 160, 28, 0.12)";
        ctx.fill();
        ctx.strokeStyle = open > 0.25 ? "#1b7a58" : "#9c640c";
        ctx.lineWidth = 2.8;
        ctx.stroke();

        const louverCount = 4;
        const step = obs.h / (louverCount + 0.4);
        const pv = E.getDamperUnitVec(obs.passDir);
        const baseAngle = Math.atan2(pv.y, pv.x);

        for (let i = 0; i < louverCount; i++) {
          const lx = obs.x + obs.w * 0.5;
          const ly = obs.y + (i + 0.7) * step;
          const flapSwing = open * 0.95; // open louvers align with wind
          ctx.save();
          ctx.translate(lx - pv.x * 6, ly);
          ctx.rotate(baseAngle + (i % 2 === 0 ? -1 : 1) * (1.28 - flapSwing));
          ctx.strokeStyle = open > 0.25 ? "#26a87b" : "#c98c32";
          ctx.lineWidth = 4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(13, 0);
          ctx.stroke();
          ctx.restore();
        }

        // Crisp direction chevron centered on the damper
        const cx = obs.x + obs.w * 0.5;
        const cy = obs.y + obs.h * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(baseAngle);
        const pulse = 0.75 + 0.25 * Math.sin(time * 5);
        ctx.strokeStyle = open > 0.25 ? `rgba(38, 168, 123, ${pulse})` : "rgba(156, 100, 12, 0.75)";
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(-5, -6);
        ctx.lineTo(3, 0);
        ctx.lineTo(-5, 6);
        ctx.stroke();
        ctx.restore();

        ctx.restore();
        return;
      }

      // Solid structural wall
      ctx.shadowColor = "rgba(34, 48, 60, 0.14)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;

      const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
      let stroke = "#2e3d49";
      if (obs.style === "wood") {
        grad.addColorStop(0, "#b97f45");
        grad.addColorStop(0.5, "#9c6430");
        grad.addColorStop(1, "#7c4c21");
        stroke = "#5b3614";
      } else if (obs.style === "terracotta") {
        grad.addColorStop(0, "#df8762");
        grad.addColorStop(1, "#ba5b3a");
        stroke = "#7e351e";
      } else {
        grad.addColorStop(0, "#667d8e");
        grad.addColorStop(1, "#455866");
        stroke = "#2b3944";
      }

      M.roundRectPath(ctx, obs.x, obs.y, obs.w, obs.h, 8);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle bevel top highlight
      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(obs.x + 8, obs.y + 3);
      ctx.lineTo(obs.x + obs.w - 8, obs.y + 3);
      ctx.stroke();

      // Subtle plank / brick accent lines
      ctx.strokeStyle = "rgba(0, 0, 0, 0.12)";
      ctx.lineWidth = 1.4;
      if (obs.style === "wood" && obs.w > obs.h) {
        for (let x = obs.x + 120; x < obs.x + obs.w - 40; x += 120) {
          ctx.beginPath();
          ctx.moveTo(x, obs.y + 4);
          ctx.lineTo(x, obs.y + obs.h - 4);
          ctx.stroke();
        }
      } else if (obs.h > obs.w) {
        for (let y = obs.y + 46; y < obs.y + obs.h - 14; y += 46) {
          ctx.beginPath();
          ctx.moveTo(obs.x + 4, y);
          ctx.lineTo(obs.x + obs.w - 4, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    drawPad(ctx, pad, time) {
      const ch = BW.CHANNELS[pad.channel] || BW.CHANNELS.coral;
      const sink = pad.depress * 6;
      ctx.save();

      // Base housing recessed into floor
      M.roundRectPath(ctx, pad.x - 4, pad.y + 4, pad.w + 8, pad.h, 5);
      ctx.fillStyle = "#3f4e5a";
      ctx.fill();

      // Glowing contact plate
      M.roundRectPath(ctx, pad.x, pad.y + sink - 4, pad.w, 12, 4);
      ctx.fillStyle = pad.pressed ? ch.main : "#c98c32";
      ctx.fill();
      ctx.strokeStyle = pad.pressed ? ch.dark : "#7e5114";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Indicator glow halo when depressed
      if (pad.pressed) {
        ctx.strokeStyle = ch.light;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.65 + 0.3 * Math.sin(time * 7);
        M.roundRectPath(ctx, pad.x - 3, pad.y + sink - 7, pad.w + 6, 18, 6);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawGate(ctx, gate) {
      const ch = BW.CHANNELS[gate.channel] || BW.CHANNELS.teal;
      const x = gate.curX;
      const y = gate.curY;
      ctx.save();
      ctx.shadowColor = "rgba(34, 48, 60, 0.2)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;

      const grad = ctx.createLinearGradient(x, y, x + gate.w, y);
      grad.addColorStop(0, "#4c5d6a");
      grad.addColorStop(0.5, "#6b7e8d");
      grad.addColorStop(1, "#3f4f5c");

      M.roundRectPath(ctx, x, y, gate.w, gate.h, 7);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowColor = "transparent";

      // Diagonal color-coded hazard stripes clipped inside gate
      ctx.save();
      M.roundRectPath(ctx, x + 3, y + 3, gate.w - 6, gate.h - 6, 5);
      ctx.clip();
      ctx.fillStyle = ch.main;
      for (let sy = y - 20; sy < y + gate.h + 24; sy += 28) {
        ctx.beginPath();
        ctx.moveTo(x, sy);
        ctx.lineTo(x + gate.w, sy + 14);
        ctx.lineTo(x + gate.w, sy + 24);
        ctx.lineTo(x, sy + 10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Frame border
      M.roundRectPath(ctx, x, y, gate.w, gate.h, 7);
      ctx.strokeStyle = gate.openAmount > 0.5 ? ch.light : "#26323c";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Small glowing status pip on the door
      ctx.fillStyle = gate.openAmount > 0.5 ? "#5ef2b6" : ch.light;
      ctx.beginPath();
      ctx.arc(x + gate.w * 0.5, y + gate.h * 0.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1c2830";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }

    drawValve(ctx, valve, isHovered, time) {
      const ch = BW.CHANNELS[valve.channel] || BW.CHANNELS.violet;
      ctx.save();
      ctx.translate(valve.x, valve.y);

      if (isHovered) {
        ctx.fillStyle = "rgba(240, 162, 2, 0.2)";
        ctx.beginPath();
        ctx.arc(0, 0, valve.radius + 11, 0, Math.PI * 2);
        ctx.fill();
      }

      // Base mounting plate
      ctx.shadowColor = "rgba(34, 48, 60, 0.18)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = valve.on ? ch.light : "#e9e3d5";
      ctx.strokeStyle = valve.on ? ch.dark : "#7e5a24";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, valve.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.stroke();

      // Pulse ring when clickable & off
      if (!valve.on) {
        ctx.strokeStyle = ch.main;
        ctx.globalAlpha = 0.28 + 0.22 * Math.sin(time * 4);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, valve.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Lever arm that swings cleanly from -38° to +38°
      const leverAng = M.lerp(-0.68, 0.68, valve.anim);
      ctx.save();
      ctx.rotate(leverAng);
      ctx.strokeStyle = "#3f301e";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(0, -18);
      ctx.stroke();

      ctx.fillStyle = valve.on ? ch.main : "#c98c32";
      ctx.strokeStyle = valve.on ? ch.dark : "#5b3a16";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -20, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Center brass bolt
      ctx.fillStyle = "#c98c32";
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#5b3a16";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Small ON/OFF label badge
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = valve.on ? ch.dark : "#5a6872";
      ctx.fillText(valve.on ? "ON" : "OFF", 0, valve.radius + 14);

      ctx.restore();
    }

    drawWindmill(ctx, wm, ui, time) {
      const ch = BW.CHANNELS[wm.channel] || BW.CHANNELS.teal;
      const r = wm.radius;
      const isSelected = ui.selected === wm;
      const isHovered = ui.hovered === wm;

      ctx.save();
      ctx.translate(wm.x, wm.y);

      // 1. Directional Intake Funnel (drawn on Dynamos/Relays that require specific incoming wind direction)
      if (wm.intakeAngle !== null) {
        const mouthAng = wm.intakeAngle + Math.PI; // side wind enters FROM
        ctx.save();
        ctx.rotate(mouthAng);

        // Shielded brass housing arc on the NON-intake sides so direction gating reads instantly
        const openHalf = M.degToRad(wm.intakeToleranceDeg || 38) + 0.14;
        ctx.strokeStyle = wm.blockedWrongDir ? "#e56b4f" : "rgba(122, 86, 36, 0.55)";
        ctx.lineWidth = wm.blockedWrongDir ? 6 : 4.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, r + 17, openHalf, Math.PI * 2 - openHalf);
        ctx.stroke();

        // Open golden receiving funnel horn on the intake side
        const hornGrad = ctx.createLinearGradient(r + 2, 0, r + 30, 0);
        hornGrad.addColorStop(0, wm.receivingWind && !wm.blockedWrongDir ? "#5ef2b6" : ch.light);
        hornGrad.addColorStop(1, ch.main);
        ctx.fillStyle = hornGrad;
        ctx.strokeStyle = ch.dark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(r + 4, -18);
        ctx.lineTo(r + 28, -28);
        ctx.lineTo(r + 28, 28);
        ctx.lineTo(r + 4, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Animated inward arrow chevron showing required wind travel direction
        const slide = ((time * 18) % 8) - 4;
        ctx.strokeStyle = wm.receivingWind && !wm.blockedWrongDir ? "#ffffff" : "#22303c";
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(r + 21 - slide * 0.5, -7);
        ctx.lineTo(r + 12 - slide * 0.5, 0);
        ctx.lineTo(r + 21 - slide * 0.5, 7);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Rotating Redirector Windmill compass ring + 45° snap ticks + outgoing nozzle cowl!
      if (wm.canRedirect) {
        // Warm highlight halo behind selected windmill
        if (isSelected) {
          ctx.fillStyle = "rgba(255, 212, 96, 0.22)";
          ctx.beginPath();
          ctx.arc(0, 0, r + 32, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle dashed interactive compass ring
        if (isHovered || isSelected || (!ui.hasInteracted && wm.id === "w1")) {
          ctx.strokeStyle = isSelected ? "rgba(240, 162, 2, 0.92)" : "rgba(23, 150, 164, 0.45)";
          ctx.lineWidth = isSelected ? 2.8 : 2.2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(0, 0, r + 28, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Crisp 45° alignment tick marks
          ctx.strokeStyle = "rgba(140, 90, 24, 0.52)";
          ctx.lineWidth = 1.8;
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * (r + 23), Math.sin(a) * (r + 23));
            ctx.lineTo(Math.cos(a) * (r + 33), Math.sin(a) * (r + 33));
            ctx.stroke();
          }
        }

        // Rotating directional outlet nozzle & arrow vane behind the sails
        ctx.save();
        ctx.rotate(wm.windAngle);

        // Sculpted directional wind cowl bell pointing in wm.windAngle
        const activeOut = wm.outSpool > 0.12;
        const nozzleGrad = ctx.createLinearGradient(r * 0.45, -22, r + 24, 22);
        nozzleGrad.addColorStop(0, activeOut ? ch.light : "#f3ebd6");
        nozzleGrad.addColorStop(0.55, activeOut ? ch.main : "#d4b584");
        nozzleGrad.addColorStop(1, activeOut ? ch.dark : "#8c6b3a");

        ctx.beginPath();
        ctx.moveTo(r * 0.45, -16);
        ctx.lineTo(r + 22, -24);
        ctx.lineTo(r + 22, 24);
        ctx.lineTo(r * 0.45, 16);
        ctx.closePath();
        ctx.fillStyle = nozzleGrad;
        ctx.fill();
        ctx.strokeStyle = isSelected ? "#d48406" : activeOut ? ch.dark : "#6e5128";
        ctx.lineWidth = isSelected ? 2.6 : 2;
        ctx.stroke();

        // Bold arrow chevron on the outlet mouth so wind direction reads at a glance
        const pushOut = activeOut ? (time * 22) % 7 : 0;
        ctx.strokeStyle = activeOut ? "#ffffff" : "#5e431c";
        ctx.lineWidth = 2.8;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(r + 4 + pushOut * 0.45, -8);
        ctx.lineTo(r + 13 + pushOut * 0.45, 0);
        ctx.lineTo(r + 4 + pushOut * 0.45, 8);
        ctx.stroke();

        ctx.restore();
      }

      // Expanding activation pulse ring when machine receives sufficient wind!
      if (wm.activateFlash > 0.01) {
        const t = 1 - wm.activateFlash;
        ctx.strokeStyle = `rgba(38, 168, 123, ${wm.activateFlash * 0.9})`;
        ctx.lineWidth = 6 * wm.activateFlash + 1;
        ctx.beginPath();
        ctx.arc(0, 0, r + 10 + t * 44, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Subtle back stand / pedestal ring
      ctx.fillStyle = "rgba(34, 48, 60, 0.08)";
      ctx.beginPath();
      ctx.arc(0, 5, r + 10, 0, Math.PI * 2);
      ctx.fill();

      // Motion-blur energy ring when spinning fast
      if (wm.power > 0.22) {
        const ringAlpha = Math.min(0.45, (wm.power - 0.18) * 0.55);
        ctx.strokeStyle = wm.charged ? "rgba(38, 168, 123, 0.55)" : ch.glow.replace("0.45", ringAlpha.toFixed(2));
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r + 2, wm.angle, wm.angle + Math.PI * 1.15);
        ctx.stroke();
      }

      // Outer radial progress / speed ring
      const meterR = r + 10;
      ctx.strokeStyle = "rgba(34, 48, 60, 0.14)";
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(0, 0, meterR, 0, Math.PI * 2);
      ctx.stroke();

      const progress = wm.isGoal ? wm.charge : Math.min(1, wm.power / Math.max(0.01, wm.threshold));
      if (progress > 0.01) {
        ctx.strokeStyle = wm.isGoal && wm.charge >= 1 ? "#26a87b" : ch.main;
        ctx.lineWidth = 5.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, meterR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, progress));
        ctx.stroke();
      }

      // Rotating sails
      ctx.save();
      ctx.rotate(wm.angle);
      for (let i = 0; i < wm.blades; i++) {
        ctx.save();
        ctx.rotate((i / wm.blades) * Math.PI * 2);

        ctx.strokeStyle = "#7a4e1e";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r + 2);
        ctx.stroke();

        const bladeGrad = ctx.createLinearGradient(0, -10, 18, -r);
        if (i % 2 === 0) {
          bladeGrad.addColorStop(0, "#fff8e8");
          bladeGrad.addColorStop(1, ch.light);
        } else {
          bladeGrad.addColorStop(0, ch.main);
          bladeGrad.addColorStop(1, ch.dark);
        }

        ctx.beginPath();
        ctx.moveTo(2, -11);
        ctx.quadraticCurveTo(21, -r * 0.45, 16, -r + 3);
        ctx.quadraticCurveTo(7, -r - 2, 1, -r + 2);
        ctx.closePath();
        ctx.fillStyle = bladeGrad;
        ctx.fill();
        ctx.strokeStyle = "rgba(62, 42, 18, 0.55)";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.strokeStyle = "rgba(92, 58, 22, 0.28)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(2, -r * 0.42);
        ctx.lineTo(17, -r * 0.46);
        ctx.moveTo(2, -r * 0.72);
        ctx.lineTo(16, -r * 0.74);
        ctx.stroke();

        ctx.restore();
      }
      ctx.restore();

      // Central brass hub
      const hubGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 16);
      hubGrad.addColorStop(0, "#ffefc4");
      hubGrad.addColorStop(0.65, "#c98c32");
      hubGrad.addColorStop(1, "#7a4e16");
      ctx.fillStyle = hubGrad;
      ctx.strokeStyle = "#52320d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Goal dynamo core jewel / bulb
      if (wm.isGoal) {
        const glowAmt = wm.charge;
        if (glowAmt > 0.05) {
          const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 26 + glowAmt * 18);
          halo.addColorStop(0, `rgba(94, 242, 182, ${0.42 * glowAmt})`);
          halo.addColorStop(1, "rgba(94, 242, 182, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, 26 + glowAmt * 18, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = wm.charge >= 1 ? "#4df0b0" : glowAmt > 0.05 ? ch.light : "#3a4b57";
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.65;
        ctx.stroke();
        ctx.globalAlpha = 1;

        const badgeY = r + 24;
        ctx.fillStyle = wm.charge >= 1 ? "#26a87b" : wm.blockedWrongDir ? "#fff0ec" : "#fffbf1";
        ctx.strokeStyle = wm.charge >= 1 ? "#146348" : wm.blockedWrongDir ? "#e56b4f" : ch.dark;
        ctx.lineWidth = 1.8;
        M.roundRectPath(ctx, -30, badgeY - 10, 60, 20, 10);
        ctx.fill();
        ctx.stroke();

        ctx.font = "800 10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = wm.charge >= 1 ? "#ffffff" : wm.blockedWrongDir ? "#c0392b" : ch.dark;
        ctx.fillText(
          wm.charge >= 1 ? "FULL" : wm.blockedWrongDir ? "DIR!" : Math.round(wm.charge * 100) + "%",
          0,
          badgeY + 0.5
        );
      } else {
        // Redirector / Relay axle indicator lamp
        ctx.fillStyle = wm.active ? "#5ef2b6" : "#fff2ce";
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();

        // Compact status badge for Relay machines linked to gates/machines
        if (!wm.canRedirect && wm.outputChannel) {
          const badgeY = r + 24;
          ctx.fillStyle = wm.active ? "#26a87b" : wm.blockedWrongDir ? "#fff0ec" : "#fffbf1";
          ctx.strokeStyle = wm.active ? "#146348" : wm.blockedWrongDir ? "#e56b4f" : ch.dark;
          ctx.lineWidth = 1.8;
          M.roundRectPath(ctx, -30, badgeY - 10, 60, 20, 10);
          ctx.fill();
          ctx.stroke();

          ctx.font = "800 9.5px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = wm.active ? "#ffffff" : wm.blockedWrongDir ? "#c0392b" : "#5e6e7a";
          ctx.fillText(wm.active ? "ACTIVE" : wm.blockedWrongDir ? "DIR!" : "WAIT", 0, badgeY + 0.5);
        }
      }

      // Prominent brass rotation drag-knob on rotatable Redirector Windmills!
      if (wm.rotatable) {
        const kx = Math.cos(wm.windAngle) * (r + 28);
        const ky = Math.sin(wm.windAngle) * (r + 28);
        const activeKnob = isSelected || isHovered;

        if (!ui.hasInteracted && wm.id === "w1") {
          const p = 0.5 + 0.5 * Math.sin(time * 4.5);
          ctx.strokeStyle = `rgba(240, 162, 2, ${0.55 * p})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(kx, ky, 13 + p * 6, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = activeKnob ? "#ffcf5c" : "#fff5db";
        ctx.strokeStyle = "#7a4e16";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(kx, ky, activeKnob ? 11.5 : 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp rotate icon inside knob
        ctx.strokeStyle = "#6c430e";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(kx, ky, 4.4, 0.35, Math.PI * 1.65);
        ctx.stroke();

        // Beginner-friendly live wind direction badge when selected or hovered
        if (isSelected || isHovered) {
          const label = E.formatWindDirection(wm.windAngle);
          ctx.font = "800 11px system-ui, sans-serif";
          const bw = Math.max(76, ctx.measureText(label).width + 18);
          const by = wm.y < 110 ? r + 40 : -r - 44;
          ctx.fillStyle = isSelected ? "rgba(34, 48, 60, 0.92)" : "rgba(34, 48, 60, 0.78)";
          ctx.strokeStyle = isSelected ? "#ffcf5c" : "rgba(255,255,255,0.4)";
          ctx.lineWidth = 1.6;
          M.roundRectPath(ctx, -bw * 0.5, by - 11, bw, 22, 11);
          ctx.fill();
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fff8e4";
          ctx.fillText(label, 0, by + 0.5);
        }
      }

      ctx.restore();
    }

    drawOrb(ctx, orb) {
      const ch = BW.CHANNELS[orb.channel] || BW.CHANNELS.coral;
      ctx.save();
      ctx.translate(orb.x, orb.y);

      // Ground contact shadow
      ctx.fillStyle = "rgba(34, 48, 60, 0.2)";
      ctx.beginPath();
      ctx.ellipse(0, orb.radius - 1, orb.radius * 0.85, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotating brass bands
      ctx.save();
      ctx.rotate(orb.angle);
      const grad = ctx.createRadialGradient(-orb.radius * 0.3, -orb.radius * 0.35, 2, 0, 0, orb.radius);
      grad.addColorStop(0, "#fff2cf");
      grad.addColorStop(0.55, "#d89c3b");
      grad.addColorStop(1, "#7c4e15");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, orb.radius, 0, Math.PI * 2);
      ctx.fill();

      // Decorative stripe so rolling motion reads super clearly
      ctx.strokeStyle = ch.main;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, orb.radius - 6, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, orb.radius - 6, Math.PI - 0.7, Math.PI + 0.7);
      ctx.stroke();

      // Center rivet
      ctx.fillStyle = "#5c3912";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Crisp static specular highlight + outline
      ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
      ctx.beginPath();
      ctx.ellipse(-orb.radius * 0.32, -orb.radius * 0.34, orb.radius * 0.26, orb.radius * 0.14, -0.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#4c2f0d";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, orb.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    drawEmitter(ctx, em, ui, time) {
      const ch = BW.CHANNELS[em.channel] || BW.CHANNELS.brass;
      const isSelected = ui.selected === em;
      const isHovered = ui.hovered === em;
      const activePower = em.isBooster ? em.spool : 1;

      ctx.save();
      ctx.translate(em.x, em.y);

      // Selection compass ring for rotatable emitters
      if (em.rotatable && (isHovered || isSelected)) {
        ctx.strokeStyle = isSelected ? "rgba(240, 162, 2, 0.9)" : "rgba(240, 162, 2, 0.45)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 56, em.minAngle, em.maxAngle);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.rotate(em.angle);

      // Shadow
      ctx.shadowColor = "rgba(34, 48, 60, 0.2)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;

      // Flared brass nozzle cone
      ctx.beginPath();
      ctx.moveTo(-4, -22);
      ctx.lineTo(24, -em.width * 0.52);
      ctx.lineTo(24, em.width * 0.52);
      ctx.lineTo(-4, 22);
      ctx.closePath();

      const nozGrad = ctx.createLinearGradient(0, -em.width * 0.5, 0, em.width * 0.5);
      nozGrad.addColorStop(0, em.isBooster ? ch.light : "#f4d9a2");
      nozGrad.addColorStop(0.5, em.isBooster ? ch.main : "#c98c32");
      nozGrad.addColorStop(1, em.isBooster ? ch.dark : "#7e5114");
      ctx.fillStyle = nozGrad;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = "#4d3212";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Rear cylindrical turbine housing
      M.roundRectPath(ctx, -30, -24, 34, 48, 12);
      const bodyGrad = ctx.createLinearGradient(-30, -24, -30, 24);
      bodyGrad.addColorStop(0, "#5c7181");
      bodyGrad.addColorStop(0.5, "#3d4e5b");
      bodyGrad.addColorStop(1, "#2a3742");
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = "#1f2a33";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Side brass vent slats
      ctx.strokeStyle = "rgba(255, 226, 160, 0.45)";
      ctx.lineWidth = 2;
      for (let i = -12; i <= 12; i += 8) {
        ctx.beginPath();
        ctx.moveTo(-22, i);
        ctx.lineTo(-6, i);
        ctx.stroke();
      }

      // Status lamp
      ctx.fillStyle = activePower > 0.2 ? (em.isBooster ? "#69f0b8" : "#89f0fb") : "#60707b";
      ctx.beginPath();
      ctx.arc(-14, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1d2730";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Animated fluttering exit rim stripes
      if (activePower > 0.15) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * activePower})`;
        ctx.lineWidth = 2;
        const rimPulse = (time * 18) % 8;
        ctx.beginPath();
        ctx.moveTo(27 + rimPulse, -em.width * 0.36);
        ctx.lineTo(27 + rimPulse, em.width * 0.36);
        ctx.stroke();
      }

      ctx.restore();

      // Rotation handle knob for rotatable emitters
      if (em.rotatable) {
        const knob = E.getEmitterKnobPos(em);
        const hi = isSelected || isHovered;
        ctx.save();
        ctx.strokeStyle = hi ? "#f0a202" : "rgba(201, 140, 50, 0.6)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(em.x + Math.cos(em.angle) * 28, em.y + Math.sin(em.angle) * 28);
        ctx.lineTo(knob.x, knob.y);
        ctx.stroke();

        ctx.fillStyle = hi ? "#ffcf5c" : "#fff4d6";
        ctx.strokeStyle = "#7d4f12";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(knob.x, knob.y, hi ? 11 : 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Small rotate glyph inside knob
        ctx.strokeStyle = "#6c430e";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(knob.x, knob.y, 4.2, 0.3, Math.PI * 1.65);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawVane(ctx, vane, ui, time) {
      const ch = BW.CHANNELS[vane.channel] || BW.CHANNELS.brass;
      const isSelected = ui.selected === vane;
      const isHovered = ui.hovered === vane;
      const interactive = vane.movable || vane.rotatable;
      const half = vane.length * 0.5;
      const thick = vane.thickness;

      // Subtle track line if constrained to a rail
      if (vane.rail) {
        ctx.save();
        ctx.strokeStyle = "rgba(140, 90, 24, 0.3)";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(vane.rail.x1, vane.rail.y1);
        ctx.lineTo(vane.rail.x2, vane.rail.y2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(vane.x, vane.y);

      // Interactive halo + 45-degree alignment tick marks
      if (interactive && (isSelected || isHovered)) {
        ctx.strokeStyle = isSelected ? "rgba(240, 162, 2, 0.65)" : "rgba(23, 150, 164, 0.36)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, half + 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Tiny crisp 45° tick marks to help aim exact reflections effortlessly
        ctx.strokeStyle = "rgba(140, 90, 24, 0.45)";
        ctx.lineWidth = 1.8;
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const r1 = half + 19;
          const r2 = half + 29;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
          ctx.stroke();
        }
      }

      ctx.rotate(vane.angle);

      // Drop shadow
      ctx.shadowColor = "rgba(34, 48, 60, 0.22)";
      ctx.shadowBlur = isSelected ? 16 : 9;
      ctx.shadowOffsetY = 4;

      // Vane airfoil/mirror body
      const bodyGrad = ctx.createLinearGradient(0, -thick * 0.5, 0, thick * 0.5);
      if (vane._hitThisTick) {
        bodyGrad.addColorStop(0, "#ffffff");
        bodyGrad.addColorStop(0.5, "#fff2c6");
        bodyGrad.addColorStop(1, ch.main);
      } else {
        bodyGrad.addColorStop(0, interactive ? "#fef6df" : "#dde7ec");
        bodyGrad.addColorStop(0.5, interactive ? ch.light : "#9eb3c0");
        bodyGrad.addColorStop(1, interactive ? ch.main : "#5c7485");
      }

      M.roundRectPath(ctx, -half, -thick * 0.5, vane.length, thick, thick * 0.5);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.shadowColor = "transparent";

      ctx.strokeStyle = isSelected ? "#d48406" : interactive ? ch.dark : "#394d5b";
      ctx.lineWidth = isSelected ? 3 : 2.2;
      ctx.stroke();

      // Polished double-sided mirror highlight strip
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-half + 12, -1);
      ctx.lineTo(half - 12, -1);
      ctx.stroke();

      // End cap rivets
      ctx.fillStyle = interactive ? "#8c5a18" : "#3f5361";
      ctx.beginPath();
      ctx.arc(-half + 10, 0, 3, 0, Math.PI * 2);
      ctx.arc(half - 10, 0, 3, 0, Math.PI * 2);
      ctx.fill();

      // Center pivot mount
      ctx.fillStyle = interactive ? "#c98c32" : "#6c8190";
      ctx.strokeStyle = "#4c3111";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, interactive ? 9.5 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (vane.movable) {
        ctx.fillStyle = "#fff5d8";
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Prominent brass rotation knob on rotatable vanes
      if (vane.rotatable) {
        const knob = E.getVaneKnobPos(vane);
        const activeKnob = isSelected || isHovered || vane.hoverPart === "rot";
        ctx.save();
        ctx.strokeStyle = activeKnob ? "#f0a202" : "rgba(182, 128, 48, 0.6)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(
          vane.x + Math.cos(vane.angle) * (half + 2),
          vane.y + Math.sin(vane.angle) * (half + 2)
        );
        ctx.lineTo(knob.x, knob.y);
        ctx.stroke();

        // Subtle pulse when idle on level 1 so first-time players grab it immediately
        if (!ui.hasInteracted) {
          const p = 0.5 + 0.5 * Math.sin(time * 4.5);
          ctx.strokeStyle = `rgba(240, 162, 2, ${0.45 * p})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(knob.x, knob.y, 13 + p * 6, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = activeKnob ? "#ffcf5c" : "#fff5db";
        ctx.strokeStyle = "#7a4e16";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(knob.x, knob.y, activeKnob ? 11.5 : 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Mini rotation arc icon
        ctx.strokeStyle = "#6c430e";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(knob.x, knob.y, 4.4, 0.35, Math.PI * 1.65);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawWindParticles(ctx, windSolver) {
      ctx.save();
      ctx.lineCap = "round";

      for (const p of windSolver.particles) {
        if (p.alpha <= 0.02) continue;
        const ch = BW.CHANNELS[p.channel] || BW.CHANNELS.teal;

        if (p.isLeaf) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.atan2(p.vy, p.vx) + Math.sin(p.phase) * 0.6);
          ctx.fillStyle = `rgba(255, 250, 224, ${p.alpha})`;
          ctx.strokeStyle = `rgba(38, 168, 123, ${p.alpha * 0.8})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(0, 0, 5.2, 2.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else {
          const x2 = p.x - p.vx * p.len;
          const y2 = p.y - p.vy * p.len;
          ctx.strokeStyle =
            p.channel === "brass"
              ? `rgba(23, 150, 164, ${(p.alpha * 0.68).toFixed(3)})`
              : ch.main;
          ctx.globalAlpha = p.alpha * 0.58;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();

          ctx.strokeStyle = "#ffffff";
          ctx.globalAlpha = p.alpha * 0.82;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(p.x - p.vx * p.len * 0.55, p.y - p.vy * p.len * 0.55);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
      }

      // Impact curl puffs
      ctx.globalAlpha = 1;
      for (const imp of windSolver.impacts) {
        const a = Math.max(0, imp.life / imp.maxLife);
        if (imp.kind === "wall" || imp.kind === "wrongIntake") {
          ctx.strokeStyle =
            imp.kind === "wrongIntake"
              ? `rgba(217, 56, 41, ${a * 0.8})`
              : `rgba(229, 107, 79, ${a * 0.8})`;
          ctx.lineWidth = 1.2 + a * 1.4;
          ctx.beginPath();
          ctx.arc(imp.x, imp.y, imp.r + (1 - a) * 11, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.72})`;
        ctx.beginPath();
        ctx.arc(imp.x, imp.y, imp.r * (0.6 + (1 - a) * 1.1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawConfetti(ctx, confetti) {
      ctx.save();
      for (const c of confetti) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  BW.Renderer = Renderer;
})();
