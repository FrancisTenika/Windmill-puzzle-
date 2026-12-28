(function () {
  "use strict";

  const BW = (window.BW = window.BW || {});
  const M = BW.Math;
  const E = BW.Entities;

  class WindSolver {
    constructor() {
      this.beams = []; // Solved rays: { emitterId, channel, strength, points: [{x,y},...], segments: [{x1,y1,x2,y2,dx,dy,strength,len}], isCenter, totalLen }
      this.particles = [];
      this.impacts = []; // Short-lived puff sparks where wind hits walls/vanes
      this.ambientMotes = [];
      this.maxParticles = 320;
      this.spawnAccum = 0;

      for (let i = 0; i < 36; i++) {
        this.ambientMotes.push({
          x: Math.random() * BW.WORLD_W,
          y: Math.random() * BW.WORLD_H,
          r: 1.5 + Math.random() * 2.4,
          vx: 10 + Math.random() * 14,
          vy: (Math.random() - 0.5) * 6,
          alpha: 0.14 + Math.random() * 0.2,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    resetParticles() {
      this.particles.length = 0;
      this.impacts.length = 0;
      this.beams.length = 0;
    }

    spawnImpact(x, y, nx, ny, channel, kind) {
      if (this.impacts.length > 90) return;
      const count = kind === "vane" ? 1 : 1;
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 1.4;
        const speed = 28 + Math.random() * 52;
        const ang = Math.atan2(ny, nx) + spread;
        this.impacts.push({
          x,
          y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          life: 0.25 + Math.random() * 0.22,
          maxLife: 0.45,
          r: 2 + Math.random() * 2.4,
          channel,
          kind,
        });
      }
    }

    // Solve all rays from active emitters and accumulate torque on windmills + forces on orbs
    solve(state, gustBoost) {
      this.beams.length = 0;

      // Clear per-tick accumulators
      for (const wm of state.windmills) {
        wm.torqueInput = 0;
        wm.windHitCount = 0;
      }
      for (const obs of state.obstacles) {
        if (obs.kind === "damper") {
          obs.flapTarget = 0;
        }
      }
      for (const orb of state.orbs) {
        orb.windFx = 0;
        orb.windFy = 0;
      }
      for (const v of state.vanes) {
        v._hitThisTick = false;
      }

      const worldBounds = M.rectSegments(-20, -20, BW.WORLD_W + 40, BW.WORLD_H + 40);

      for (const emitter of state.emitters) {
        const effectiveStrength = emitter.isBooster ? emitter.spool * emitter.strength : emitter.strength;
        if (effectiveStrength < 0.08) continue;

        const dirX = Math.cos(emitter.angle);
        const dirY = Math.sin(emitter.angle);
        const perpX = -dirY;
        const perpY = dirX;

        const rayCount = emitter.rayCount || 7;
        const usableWidth = emitter.width * 0.86;
        const nozzleOffset = 22;

        const boostMult = 1 + gustBoost * 0.85;

        for (let i = 0; i < rayCount; i++) {
          const frac = rayCount === 1 ? 0 : i / (rayCount - 1) - 0.5;
          const ox = emitter.x + dirX * nozzleOffset + perpX * (frac * usableWidth);
          const oy = emitter.y + dirY * nozzleOffset + perpY * (frac * usableWidth);
          const isCenter = i === Math.floor(rayCount / 2);

          const beam = this.traceRay(
            ox,
            oy,
            dirX,
            dirY,
            emitter.range,
            effectiveStrength * boostMult,
            emitter.maxBounces,
            emitter.channel,
            emitter.id,
            isCenter,
            state,
            worldBounds
          );
          this.beams.push(beam);
        }
      }
    }

    traceRay(ox, oy, dx, dy, remainingDist, strength, maxBounces, channel, emitterId, isCenter, state, worldBounds) {
      const points = [{ x: ox, y: oy }];
      const segments = [];
      let cx = ox;
      let cy = oy;
      let cdx = dx;
      let cdy = dy;
      let distLeft = remainingDist;
      let curStrength = strength;
      let lastVaneId = null;
      let lastDamperId = null;
      let totalLen = 0;

      // Normalize ray strength factor so 7 rays hitting a windmill yields comfortable torque
      const rayWeight = 1 / 5;

      for (let bounce = 0; bounce <= maxBounces; bounce++) {
        if (distLeft <= 4 || curStrength < 0.08) break;

        let bestT = distLeft;
        let hit = null;

        // 1. Check solid walls & closed dampers
        for (const obs of state.obstacles) {
          if (obs.kind === "grate") continue;
          if (obs.kind === "damper") {
            if (obs.id === lastDamperId) continue;
            const segs = M.rectSegments(obs.x, obs.y, obs.w, obs.h);
            for (let s = 0; s < segs.length; s++) {
              const e = segs[s];
              const res = M.raySegmentIntersect(cx, cy, cdx, cdy, e[0], e[1], e[2], e[3], bestT);
              if (res && res.t < bestT) {
                const pv = E.getDamperUnitVec(obs.passDir);
                const alignment = cdx * pv.x + cdy * pv.y;
                if (alignment > 0.25) {
                  // Open the damper flap and let wind pass through!
                  obs.flapTarget = 1;
                } else {
                  bestT = res.t;
                  hit = { kind: "damperBlock", res, obj: obs };
                }
              }
            }
            continue;
          }

          // Solid wall
          const segs = M.rectSegments(obs.x, obs.y, obs.w, obs.h);
          for (let s = 0; s < segs.length; s++) {
            const e = segs[s];
            const res = M.raySegmentIntersect(cx, cy, cdx, cdy, e[0], e[1], e[2], e[3], bestT);
            if (res && res.t < bestT) {
              bestT = res.t;
              hit = { kind: "wall", res, obj: obs };
            }
          }
        }

        // 2. Check moving blast gates
        for (const gate of state.gates) {
          const segs = M.rectSegments(gate.curX, gate.curY, gate.w, gate.h);
          for (let s = 0; s < segs.length; s++) {
            const e = segs[s];
            const res = M.raySegmentIntersect(cx, cy, cdx, cdy, e[0], e[1], e[2], e[3], bestT);
            if (res && res.t < bestT) {
              bestT = res.t;
              hit = { kind: "gate", res, obj: gate };
            }
          }
        }

        // 3. Check deflector vanes (reflective!)
        for (const vane of state.vanes) {
          if (vane.id === lastVaneId) continue;
          const ep = E.getVaneEndpoints(vane);
          const res = M.raySegmentIntersect(cx, cy, cdx, cdy, ep.x1, ep.y1, ep.x2, ep.y2, bestT);
          if (res && res.t < bestT) {
            bestT = res.t;
            hit = { kind: "vane", res, obj: vane };
          }
        }

        // 4. World boundary clip
        for (let s = 0; s < worldBounds.length; s++) {
          const e = worldBounds[s];
          const res = M.raySegmentIntersect(cx, cy, cdx, cdy, e[0], e[1], e[2], e[3], bestT);
          if (res && res.t < bestT) {
            bestT = res.t;
            hit = { kind: "bounds", res };
          }
        }

        const endX = hit ? hit.res.x : cx + cdx * bestT;
        const endY = hit ? hit.res.y : cy + cdy * bestT;
        const segLen = bestT;

        // Apply continuous interaction with windmills & orbs along this unobstructed segment
        for (const wm of state.windmills) {
          const cp = M.closestPointOnSegment(wm.x, wm.y, cx, cy, endX, endY);
          const d = M.dist(wm.x, wm.y, cp.x, cp.y);
          if (d <= wm.radius * 0.98) {
            // Better torque near the sail blades, still generous across the rotor
            const bladeFactor = 0.62 + 0.55 * (1 - Math.abs(d / wm.radius - 0.52));
            wm.torqueInput += curStrength * rayWeight * bladeFactor;
            wm.windHitCount += 1;
          }
        }

        for (const orb of state.orbs) {
          const cp = M.closestPointOnSegment(orb.x, orb.y, cx, cy, endX, endY);
          const d = M.dist(orb.x, orb.y, cp.x, cp.y);
          if (d <= orb.radius * 1.38) {
            const proximity = 1 - d / (orb.radius * 1.45);
            const push = curStrength * 92 * (0.45 + proximity * 0.55);
            orb.windFx += cdx * push;
            orb.windFy += cdy * push;
          }
        }

        segments.push({
          x1: cx,
          y1: cy,
          x2: endX,
          y2: endY,
          dx: cdx,
          dy: cdy,
          strength: curStrength,
          len: segLen,
        });
        points.push({ x: endX, y: endY });
        totalLen += segLen;
        distLeft -= segLen;

        if (!hit || hit.kind === "bounds") {
          break;
        }

        if (hit.kind === "vane") {
          const vane = hit.obj;
          vane._hitThisTick = true;
          const r = M.reflect(cdx, cdy, hit.res.nx, hit.res.ny);
          const len = Math.hypot(r.x, r.y) || 1;
          cdx = r.x / len;
          cdy = r.y / len;
          cx = hit.res.x + hit.res.nx * 1.6;
          cy = hit.res.y + hit.res.ny * 1.6;
          curStrength *= 0.95;
          lastVaneId = vane.id;
          lastDamperId = null;
          if (isCenter && Math.random() < 0.28) {
            this.spawnImpact(hit.res.x, hit.res.y, hit.res.nx, hit.res.ny, channel, "vane");
          }
        } else {
          // Blocked by wall, closed gate, or closed damper
          if (Math.random() < 0.14) {
            this.spawnImpact(hit.res.x, hit.res.y, hit.res.nx, hit.res.ny, channel, "wall");
          }
          break;
        }
      }

      return {
        emitterId,
        channel,
        strength,
        points,
        segments,
        isCenter,
        totalLen,
      };
    }

    updateParticles(dt, gustBoost) {
      // Ambient drifting workshop pollen/motes
      for (const m of this.ambientMotes) {
        m.phase += dt * 1.4;
        m.x += (m.vx + gustBoost * 36) * dt;
        m.y += (m.vy + Math.sin(m.phase) * 8) * dt;
        if (m.x > BW.WORLD_W + 20) m.x = -20;
        if (m.y < -20) m.y = BW.WORLD_H + 20;
        if (m.y > BW.WORLD_H + 20) m.y = -20;
      }

      // Update puff impacts
      for (let i = this.impacts.length - 1; i >= 0; i--) {
        const p = this.impacts[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.impacts.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.08, dt);
      }

      // Spawn new wind particles along active beams
      if (this.beams.length > 0 && this.particles.length < this.maxParticles) {
        const rate = Math.min(260, 52 + this.beams.length * 10 + gustBoost * 95);
        this.spawnAccum += rate * dt;
        while (this.spawnAccum >= 1 && this.particles.length < this.maxParticles) {
          this.spawnAccum -= 1;
          const beam = this.beams[(Math.random() * this.beams.length) | 0];
          if (!beam || beam.segments.length === 0 || beam.totalLen < 20) continue;

          // Keep a lively mix of fast air streaks and soft floating wisps
          const isLeaf = Math.random() < 0.08;
          this.particles.push({
            beamIndex: this.beams.indexOf(beam),
            emitterId: beam.emitterId,
            channel: beam.channel,
            dist: Math.random() * Math.min(70, beam.totalLen * 0.25),
            speed: (260 + Math.random() * 140) * (1 + gustBoost * 0.65),
            lateral: (Math.random() - 0.5) * 14,
            waveAmp: 1.5 + Math.random() * 3.2,
            waveFreq: 5 + Math.random() * 4,
            phase: Math.random() * Math.PI * 2,
            len: isLeaf ? 6 : 16 + Math.random() * 24,
            isLeaf,
            x: beam.points[0].x,
            y: beam.points[0].y,
            vx: 1,
            vy: 0,
            alpha: 0,
            life: 1,
          });
        }
      }

      // Advance particles along their matching live beam path
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        const beam = this.beams[p.beamIndex];
        if (!beam || beam.emitterId !== p.emitterId || beam.segments.length === 0) {
          this.particles.splice(i, 1);
          continue;
        }

        p.dist += p.speed * (1 + gustBoost * 0.35) * dt;
        if (p.dist >= beam.totalLen) {
          this.particles.splice(i, 1);
          continue;
        }

        // Find current segment along beam
        let accum = 0;
        let seg = beam.segments[beam.segments.length - 1];
        let localT = 1;
        for (let s = 0; s < beam.segments.length; s++) {
          const cand = beam.segments[s];
          if (p.dist <= accum + cand.len) {
            seg = cand;
            localT = cand.len > 0.001 ? (p.dist - accum) / cand.len : 0;
            break;
          }
          accum += cand.len;
        }

        p.phase += p.waveFreq * dt;
        const perpX = -seg.dy;
        const perpY = seg.dx;
        const sway = Math.sin(p.phase) * p.waveAmp;

        p.x = seg.x1 + seg.dx * seg.len * localT + perpX * (p.lateral * 0.55 + sway);
        p.y = seg.y1 + seg.dy * seg.len * localT + perpY * (p.lateral * 0.55 + sway);
        p.vx = seg.dx;
        p.vy = seg.dy;

        const fadeIn = Math.min(1, p.dist / 36);
        const fadeOut = Math.min(1, (beam.totalLen - p.dist) / 48);
        p.alpha = fadeIn * fadeOut * Math.min(1, seg.strength * 0.9);
      }
    }
  }

  BW.WindSolver = WindSolver;
})();
