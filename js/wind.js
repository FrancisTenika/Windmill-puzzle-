(function () {
  "use strict";

  const BW = (window.BW = window.BW || {});
  const M = BW.Math;
  const E = BW.Entities;

  class WindSolver {
    constructor() {
      this.beams = []; // Solved rays from emitters AND redirecting windmills
      this.blockedMarkers = []; // Visual markers where wind is stopped by walls/gates/wrong-way intakes
      this.particles = [];
      this.impacts = []; // Short-lived puff sparks where wind hits walls/vanes/wrong intakes
      this.ambientMotes = [];
      this.maxParticles = 380;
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
      this.blockedMarkers.length = 0;
    }

    spawnImpact(x, y, nx, ny, channel, kind) {
      if (this.impacts.length > 100) return;
      const spread = kind === "wrongIntake" ? 1.8 : 1.3;
      const speed = kind === "wrongIntake" ? 42 + Math.random() * 58 : 28 + Math.random() * 52;
      const ang = Math.atan2(ny, nx) + (Math.random() - 0.5) * spread;
      this.impacts.push({
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life: 0.24 + Math.random() * 0.22,
        maxLife: 0.45,
        r: kind === "wrongIntake" ? 2.6 + Math.random() * 2.4 : 2 + Math.random() * 2.2,
        channel: kind === "wrongIntake" ? "coral" : channel,
        kind,
      });
      if (kind === "wall" || kind === "wrongIntake") {
        BW.Audio.playBlockedWind(kind === "wrongIntake");
      }
    }

    // Emit a bundle of parallel rays from an emitter OR a redirecting windmill
    _emitBundle(originX, originY, angle, width, range, strength, rayCount, maxBounces, channel, sourceId, sourceWindmillId, nozzleOffset, state, worldBounds) {
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);
      const perpX = -dirY;
      const perpY = dirX;
      const usableWidth = width * 0.86;

      for (let i = 0; i < rayCount; i++) {
        const frac = rayCount === 1 ? 0 : i / (rayCount - 1) - 0.5;
        const ox = originX + dirX * nozzleOffset + perpX * (frac * usableWidth);
        const oy = originY + dirY * nozzleOffset + perpY * (frac * usableWidth);
        const isCenter = i === Math.floor(rayCount / 2);

        const beam = this.traceRay(
          ox,
          oy,
          dirX,
          dirY,
          range,
          strength,
          maxBounces,
          channel,
          sourceId,
          sourceWindmillId,
          isCenter,
          state,
          worldBounds
        );
        this.beams.push(beam);
      }
    }

    // Multi-wave unified solver:
    // 1. Source emitters & powered boosters emit first.
    // 2. Any redirector windmill receiving unobstructed wind spools up and emits
    //    a fresh directional beam strictly along its chosen windAngle!
    // 3. Cycles are strictly blocked so a windmill never powers itself.
    solve(state, gustBoost) {
      this.beams.length = 0;
      this.blockedMarkers.length = 0;

      for (const wm of state.windmills) {
        wm.torqueInput = 0;
        wm.windHitCount = 0;
        wm.incomingStrength = 0;
        wm.receivingWind = false;
        wm.blockedWrongDir = false;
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

      const P = BW.PHYSICS;
      const worldBounds = M.rectSegments(-20, -20, BW.WORLD_W + 40, BW.WORLD_H + 40);
      const boostMult = 1 + gustBoost * P.GUST_STRENGTH_BONUS;

      // Wave 0: Source emitters & active mechanical boosters
      for (const emitter of state.emitters) {
        const effectiveStrength = emitter.isBooster ? emitter.spool * emitter.strength : emitter.strength;
        if (effectiveStrength < P.MIN_RAY_STRENGTH) continue;

        this._emitBundle(
          emitter.x,
          emitter.y,
          emitter.angle,
          emitter.width,
          emitter.range,
          effectiveStrength * boostMult,
          emitter.rayCount || 7,
          emitter.maxBounces !== undefined ? emitter.maxBounces : 4,
          emitter.channel,
          emitter.id,
          null,
          22,
          state,
          worldBounds
        );
      }

      // Waves 1..N: Propagate wind through rotating Redirector Windmills!
      const emittedWindmills = new Set();
      for (let wave = 0; wave < P.MAX_PROPAGATION_WAVES; wave++) {
        let anyEmitted = false;
        for (const wm of state.windmills) {
          if (!wm.canRedirect || emittedWindmills.has(wm.id)) continue;
          // Only redirect when ACTUALLY receiving real wind from upstream
          if (wm.windHitCount < 1) continue;

          emittedWindmills.add(wm.id);
          wm.receivingWind = true;

          // Only emit outgoing wind stream once spun up above minimum threshold
          if (wm.outSpool < P.MIN_RAY_STRENGTH) continue;

          const outStrength = wm.outSpool * wm.redirectStrength * boostMult;
          this._emitBundle(
            wm.x,
            wm.y,
            wm.windAngle,
            wm.redirectWidth || 58,
            wm.redirectRange || 960,
            outStrength,
            wm.redirectRayCount || 7,
            wm.redirectBounces !== undefined ? wm.redirectBounces : 3,
            wm.channel || "teal",
            "wm:" + wm.id,
            wm.id,
            wm.radius * 0.56,
            state,
            worldBounds
          );
          anyEmitted = true;
        }
        if (!anyEmitted) break;
      }

      // Mark final receivingWind state for passive/goal windmills too
      for (const wm of state.windmills) {
        wm.receivingWind = wm.windHitCount >= 1;
      }
    }

    traceRay(ox, oy, dx, dy, remainingDist, strength, maxBounces, channel, emitterId, sourceWindmillId, isCenter, state, worldBounds) {
      const points = [{ x: ox, y: oy }];
      const segments = [];
      let cx = ox;
      let cy = oy;
      let cdx = dx;
      let cdy = dy;
      let distLeft = remainingDist;
      let curStrength = strength;
      let lastVaneId = null;
      let totalLen = 0;
      let blocked = false;

      const P = BW.PHYSICS;
      // Normalized ray weight so 5–7 clean rays hitting yields full 100% power
      const rayWeight = P.RAY_WEIGHT;
      // Avoid double-hitting the same windmill across separate bounces of the same ray
      const hitWindmillsThisRay = new Set();
      if (sourceWindmillId) hitWindmillsThisRay.add(sourceWindmillId);

      for (let bounce = 0; bounce <= maxBounces; bounce++) {
        if (distLeft <= 4 || curStrength < P.MIN_RAY_STRENGTH) break;

        let bestT = distLeft;
        let hit = null;

        // 1. Solid walls, moving pistons, storm hazards & one-way dampers
        for (const obs of state.obstacles) {
          if (obs.kind === "grate") continue;
          if (obs.kind === "hazard") {
            const hitRadius = obs.radius + 1.5;
            const startsInside =
              M.distSq(cx, cy, obs.curX, obs.curY) <= hitRadius * hitRadius;
            const tHit = startsInside
              ? 0
              : M.rayCircleIntersect(cx, cy, cdx, cdy, obs.curX, obs.curY, hitRadius, bestT);
            if (tHit !== null && tHit < bestT) {
              const hx = cx + cdx * tHit;
              const hy = cy + cdy * tHit;
              const nx = (hx - obs.curX) / hitRadius;
              const ny = (hy - obs.curY) / hitRadius;
              bestT = tHit;
              hit = { kind: "hazard", res: { t: tHit, x: hx, y: hy, nx, ny }, obj: obs };
            }
            continue;
          }
          if (obs.kind === "rotating") {
            const lx = Math.cos(obs.angle) * obs.length * 0.5;
            const ly = Math.sin(obs.angle) * obs.length * 0.5;
            const res = M.rayCapsuleIntersect(
              cx, cy, cdx, cdy,
              obs.curX - lx, obs.curY - ly, obs.curX + lx, obs.curY + ly,
              9, bestT
            );
            if (res && res.t < bestT) {
              bestT = res.t;
              hit = { kind: "wall", res, obj: obs };
            }
            continue;
          }
          if (obs.kind === "damper") {
            const res = M.rayRectIntersect(cx, cy, cdx, cdy, obs.x, obs.y, obs.w, obs.h, bestT, 1.5);
            if (res && res.t < bestT) {
              const pv = E.getDamperUnitVec(obs.passDir);
              const alignment = cdx * pv.x + cdy * pv.y;
              if (alignment > 0.25) {
                obs.flapTarget = 1;
              } else {
                bestT = res.t;
                hit = { kind: "damperBlock", res, obj: obs };
              }
            }
            continue;
          }

          const oxRect = obs.kind === "moving" ? obs.curX : obs.x;
          const oyRect = obs.kind === "moving" ? obs.curY : obs.y;
          const res = M.rayRectIntersect(cx, cy, cdx, cdy, oxRect, oyRect, obs.w, obs.h, bestT, 1.5);
          if (res && res.t < bestT) {
            bestT = res.t;
            hit = { kind: obs.kind === "moving" ? "moving" : "wall", res, obj: obs };
          }
        }

        // 2. Blast gates (solid at current animated position)
        for (const gate of state.gates) {
          const res = M.rayRectIntersect(cx, cy, cdx, cdy, gate.curX, gate.curY, gate.w, gate.h, bestT, 1.5);
          if (res && res.t < bestT) {
            bestT = res.t;
            hit = { kind: "gate", res, obj: gate };
          }
        }

        // 3. Deflector vanes (reflective mirrors)
        for (const vane of state.vanes) {
          if (vane.id === lastVaneId) continue;
          const ep = E.getVaneEndpoints(vane);
          const res = M.rayCapsuleIntersect(
            cx, cy, cdx, cdy, ep.x1, ep.y1, ep.x2, ep.y2, vane.thickness * 0.5 + 1.5, bestT
          );
          if (res && res.t < bestT) {
            bestT = res.t;
            hit = { kind: "vane", res, obj: vane };
          }
        }

        // 4. Passive machines absorb wind only when the path reaches them unobstructed.
        for (const wm of state.windmills) {
          if (hitWindmillsThisRay.has(wm.id) || (wm.canRedirect && wm.intakeAngle === null)) continue;
          const alignment = wm.intakeAngle === null
            ? 1
            : cdx * Math.cos(wm.intakeAngle) + cdy * Math.sin(wm.intakeAngle);
          const minDot = wm.intakeAngle === null
            ? -1
            : Math.cos(M.degToRad(wm.intakeToleranceDeg || 38));
          const correctDirection = alignment >= minDot;
          if (wm.canRedirect && correctDirection) continue;

          const hitRadius = wm.radius * (wm.isGoal ? 0.92 : 0.88);
          const startsInside = M.distSq(cx, cy, wm.x, wm.y) <= hitRadius * hitRadius;
          const tHit = startsInside
            ? 0
            : M.rayCircleIntersect(cx, cy, cdx, cdy, wm.x, wm.y, hitRadius, bestT);
          if (tHit !== null && tHit < bestT) {
            const hx = cx + cdx * tHit;
            const hy = cy + cdy * tHit;
            const nx = (hx - wm.x) / hitRadius;
            const ny = (hy - wm.y) / hitRadius;
            bestT = tHit;
            hit = {
              kind: !correctDirection ? "wrongIntake" : wm.isGoal ? "goalIntake" : "machineIntake",
              res: { t: tHit, x: hx, y: hy, nx, ny },
              obj: wm,
            };
          }
        }

        // 5. Redirector windmill absorption: a redirector catches the incoming wind
        //    and re-emits it cleanly along its OWN windAngle (so it stops continuing straight through!)
        for (const wm of state.windmills) {
          if (!wm.canRedirect || hitWindmillsThisRay.has(wm.id)) continue;
          const hitRadius = wm.radius * 0.88;
          const startsInside = M.distSq(cx, cy, wm.x, wm.y) <= hitRadius * hitRadius;
          const tHit = startsInside
            ? 0
            : M.rayCircleIntersect(cx, cy, cdx, cdy, wm.x, wm.y, hitRadius, bestT);
          if (tHit !== null && tHit < bestT) {
            const hx = cx + cdx * tHit;
            const hy = cy + cdy * tHit;
            bestT = tHit;
            hit = { kind: "redirector", res: { t: tHit, x: hx, y: hy, nx: -cdx, ny: -cdy }, obj: wm };
          }
        }

        // 6. World boundary clip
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

        // Distance-based natural strength attenuation along this segment
        let segEndStrength = curStrength * Math.max(0.45, 1 - segLen * P.DISTANCE_FALLOFF);

        // Apply gentle aerodynamic drag for grates & open dampers crossed by this segment
        for (const obs of state.obstacles) {
          if (obs.kind !== "grate" && obs.kind !== "damper") continue;
          const cp = M.closestPointOnSegment(obs.x + obs.w * 0.5, obs.y + obs.h * 0.5, cx, cy, endX, endY);
          if (M.pointInRect(cp.x, cp.y, obs.x - 1, obs.y - 1, obs.w + 2, obs.h + 2)) {
            if (obs.kind === "grate") {
              segEndStrength *= P.GRATE_RETENTION;
            } else if (obs.kind === "damper") {
              const pv = E.getDamperUnitVec(obs.passDir);
              if (cdx * pv.x + cdy * pv.y > 0.25) segEndStrength *= P.DAMPER_RETENTION;
            }
          }
        }
        const midStrength = (curStrength + segEndStrength) * 0.5;

        // Apply wind push force to rolling brass orbs
        for (const orb of state.orbs) {
          const cp = M.closestPointOnSegment(orb.x, orb.y, cx, cy, endX, endY);
          const d = M.dist(orb.x, orb.y, cp.x, cp.y);
          if (d <= orb.radius * 1.42) {
            const proximity = 1 - d / (orb.radius * 1.48);
            const push = midStrength * 102 * (0.48 + proximity * 0.52);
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
          strength: midStrength,
          len: segLen,
        });
        points.push({ x: endX, y: endY });
        totalLen += segLen;
        distLeft -= segLen;
        curStrength = segEndStrength;

        if (!hit || hit.kind === "bounds") {
          break;
        }

        if (hit.kind === "redirector") {
          const wm = hit.obj;
          wm.torqueInput += segEndStrength * rayWeight * 1.05;
          wm.incomingStrength += segEndStrength * rayWeight;
          wm.windHitCount += 1;
          wm.receivingWind = true;
          hitWindmillsThisRay.add(wm.id);
          if (isCenter && Math.random() < 0.2) {
            this.spawnImpact(hit.res.x, hit.res.y, hit.res.nx, hit.res.ny, channel, "vane");
          }
          // Ray is cleanly absorbed here and re-emitted along wm.windAngle!
          break;
        }

        if (hit.kind === "goalIntake" || hit.kind === "machineIntake") {
          const wm = hit.obj;
          wm.torqueInput += segEndStrength * rayWeight * 1.05;
          wm.incomingStrength += segEndStrength * rayWeight;
          wm.windHitCount += 1;
          wm.receivingWind = true;
          hitWindmillsThisRay.add(wm.id);
          break;
        }

        if (hit.kind === "wrongIntake") {
          blocked = true;
          hit.obj.blockedWrongDir = true;
          if (isCenter) {
            this.blockedMarkers.push({
              x: hit.res.x,
              y: hit.res.y,
              nx: hit.res.nx,
              ny: hit.res.ny,
              kind: "wrongIntake",
            });
          }
          if (Math.random() < 0.24) {
            this.spawnImpact(hit.res.x, hit.res.y, hit.res.nx, hit.res.ny, channel, "wrongIntake");
          }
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
          curStrength *= P.VANE_RETENTION;
          lastVaneId = vane.id;
          if (isCenter && Math.random() < 0.28) {
            this.spawnImpact(hit.res.x, hit.res.y, hit.res.nx, hit.res.ny, channel, "vane");
          }
        } else {
          blocked = true;
          if (isCenter) {
            this.blockedMarkers.push({
              x: hit.res.x,
              y: hit.res.y,
              nx: hit.res.nx,
              ny: hit.res.ny,
              kind: hit.kind, // 'wall' | 'gate' | 'damperBlock'
            });
          }
          if (Math.random() < 0.14) {
            this.spawnImpact(hit.res.x, hit.res.y, hit.res.nx, hit.res.ny, channel, "wall");
          }
          break;
        }
      }

      return {
        emitterId,
        sourceWindmillId,
        channel,
        strength,
        points,
        segments,
        isCenter,
        totalLen,
        blocked,
      };
    }

    _particleCollides(ax, ay, bx, by, particle, beam, state) {
      const moveX = bx - ax;
      const moveY = by - ay;
      const distance = Math.hypot(moveX, moveY);
      const dirX = distance > 1e-6 ? moveX / distance : particle.vx;
      const dirY = distance > 1e-6 ? moveY / distance : particle.vy;
      const radius = particle.isLeaf ? 2.8 : 2.2;

      const hitsCircle = (cx, cy, colliderRadius) => {
        const totalRadius = colliderRadius + radius;
        const nearest = M.closestPointOnSegment(cx, cy, ax, ay, bx, by);
        return M.distSq(cx, cy, nearest.x, nearest.y) <= totalRadius * totalRadius;
      };
      const hitsMovingCircle = (cx, cy, colliderRadius, prevX, prevY) => {
        const totalRadius = colliderRadius + radius;
        const nearest = M.closestPointOnSegment(
          0, 0,
          ax - prevX, ay - prevY,
          bx - cx, by - cy
        );
        return M.distSq(0, 0, nearest.x, nearest.y) <= totalRadius * totalRadius;
      };

      for (const obs of state.obstacles) {
        if (obs.kind === "grate") continue;
        if (obs.kind === "damper") {
          const pass = E.getDamperUnitVec(obs.passDir);
          if (dirX * pass.x + dirY * pass.y > 0.25) continue;
        }
        if (obs.kind === "hazard") {
          if (obs.moveDx || obs.moveDy) {
            if (hitsMovingCircle(
              obs.curX, obs.curY, obs.radius,
              obs.prevCurX, obs.prevCurY
            )) return true;
          } else if (hitsCircle(obs.curX, obs.curY, obs.radius)) {
            return true;
          }
          continue;
        }
        if (obs.kind === "rotating") {
          const angleSweep = Math.abs(obs.angle - obs.prevAngle);
          const sweepPadding = obs.length * Math.abs(Math.sin(angleSweep * 0.5));
          const halfX = Math.cos(obs.angle) * obs.length * 0.5;
          const halfY = Math.sin(obs.angle) * obs.length * 0.5;
          if (M.rayCapsuleIntersect(
            ax, ay, dirX, dirY,
            obs.curX - halfX, obs.curY - halfY,
            obs.curX + halfX, obs.curY + halfY,
            9 + radius + sweepPadding, distance
          )) return true;
          continue;
        }

        if (obs.kind === "moving") {
          const relativeAx = ax - obs.prevCurX;
          const relativeAy = ay - obs.prevCurY;
          const relativeBx = bx - obs.curX;
          const relativeBy = by - obs.curY;
          const relativeX = relativeBx - relativeAx;
          const relativeY = relativeBy - relativeAy;
          const relativeDistance = Math.hypot(relativeX, relativeY);
          const relativeDirX = relativeDistance > 1e-6 ? relativeX / relativeDistance : dirX;
          const relativeDirY = relativeDistance > 1e-6 ? relativeY / relativeDistance : dirY;
          if (M.rayRectIntersect(
            relativeAx, relativeAy, relativeDirX, relativeDirY,
            0, 0, obs.w, obs.h, relativeDistance, radius
          )) return true;
          continue;
        }

        const x = obs.kind === "moving" ? obs.curX : obs.x;
        const y = obs.kind === "moving" ? obs.curY : obs.y;
        if (M.rayRectIntersect(ax, ay, dirX, dirY, x, y, obs.w, obs.h, distance, radius)) {
          return true;
        }
      }

      for (const gate of state.gates) {
        if (M.rayRectIntersect(
          ax, ay, dirX, dirY, gate.curX, gate.curY, gate.w, gate.h, distance, radius
        )) return true;
      }

      for (const vane of state.vanes) {
        const ep = E.getVaneEndpoints(vane);
        if (M.rayCapsuleIntersect(
          ax, ay, dirX, dirY, ep.x1, ep.y1, ep.x2, ep.y2,
          vane.thickness * 0.5 + radius, distance
        )) return true;
      }

      for (const wm of state.windmills) {
        if (wm.id === beam.sourceWindmillId) continue;
        const machineRadius = wm.radius * (wm.isGoal ? 0.92 : 0.88);
        if (hitsCircle(wm.x, wm.y, machineRadius)) return true;
      }
      return false;
    }

    // Lightweight single-ray aim preview for the selected windmill (works even before wind arrives!)
    computeAimPreview(wm, state) {
      const dx = Math.cos(wm.windAngle);
      const dy = Math.sin(wm.windAngle);
      const ox = wm.x + dx * (wm.radius * 0.56);
      const oy = wm.y + dy * (wm.radius * 0.56);
      let bestT = Math.min(wm.redirectRange || 700, 620);
      let status = "open"; // 'open' | 'blocked' | 'target'

      for (const obs of state.obstacles) {
        if (obs.kind === "grate") continue;
        if (obs.kind === "hazard") {
          const hitRadius = obs.radius + 1.5;
          const startsInside =
            M.distSq(ox, oy, obs.curX, obs.curY) <= hitRadius * hitRadius;
          const tHit = startsInside
            ? 0
            : M.rayCircleIntersect(ox, oy, dx, dy, obs.curX, obs.curY, hitRadius, bestT);
          if (tHit !== null && tHit < bestT) {
            bestT = tHit;
            status = "blocked";
          }
          continue;
        }
        if (obs.kind === "rotating") {
          const lx = Math.cos(obs.angle) * obs.length * 0.5;
          const ly = Math.sin(obs.angle) * obs.length * 0.5;
          const res = M.rayCapsuleIntersect(
            ox,
            oy,
            dx,
            dy,
            obs.curX - lx,
            obs.curY - ly,
            obs.curX + lx,
            obs.curY + ly,
            9,
            bestT
          );
          if (res && res.t < bestT) {
            bestT = res.t;
            status = "blocked";
          }
          continue;
        }
        const oxRect = obs.kind === "moving" ? obs.curX : obs.x;
        const oyRect = obs.kind === "moving" ? obs.curY : obs.y;
        const res = M.rayRectIntersect(ox, oy, dx, dy, oxRect, oyRect, obs.w, obs.h, bestT, 1.5);
        if (res && res.t < bestT) {
          if (obs.kind === "damper") {
            const pv = E.getDamperUnitVec(obs.passDir);
            if (dx * pv.x + dy * pv.y > 0.25) continue;
          }
          bestT = res.t;
          status = "blocked";
        }
      }
      for (const gate of state.gates) {
        const res = M.rayRectIntersect(ox, oy, dx, dy, gate.curX, gate.curY, gate.w, gate.h, bestT, 1.5);
        if (res && res.t < bestT) {
          bestT = res.t;
          status = "blocked";
        }
      }
      for (const v of state.vanes) {
        const ep = E.getVaneEndpoints(v);
        const res = M.rayCapsuleIntersect(
          ox, oy, dx, dy, ep.x1, ep.y1, ep.x2, ep.y2, v.thickness * 0.5 + 1.5, bestT
        );
        if (res && res.t < bestT) {
          bestT = res.t;
          status = "target";
        }
      }
      for (const other of state.windmills) {
        if (other.id === wm.id) continue;
        const targetRadius = other.radius * (other.isGoal ? 0.92 : 0.88);
        const startsInside =
          M.distSq(ox, oy, other.x, other.y) <= targetRadius * targetRadius;
        const t = startsInside
          ? 0
          : M.rayCircleIntersect(ox, oy, dx, dy, other.x, other.y, targetRadius, bestT);
        if (t !== null && t < bestT) {
          if (other.intakeAngle !== null) {
            const minDot = Math.cos(M.degToRad(other.intakeToleranceDeg || 38));
            const align = dx * Math.cos(other.intakeAngle) + dy * Math.sin(other.intakeAngle);
            status = align >= minDot ? "target" : "blocked";
          } else {
            status = "target";
          }
          bestT = t;
        }
      }
      for (const orb of state.orbs) {
        const t = M.rayCircleIntersect(ox, oy, dx, dy, orb.x, orb.y, orb.radius * 1.25, bestT);
        if (t !== null && t < bestT) {
          bestT = t;
          status = "target";
        }
      }
      return {
        x1: wm.x + dx * (wm.radius + 26),
        y1: wm.y + dy * (wm.radius + 26),
        x2: ox + dx * bestT,
        y2: oy + dy * bestT,
        status,
      };
    }

    updateParticles(dt, gustBoost, state) {
      for (const m of this.ambientMotes) {
        m.phase += dt * 1.4;
        m.x += (m.vx + gustBoost * 36) * dt;
        m.y += (m.vy + Math.sin(m.phase) * 8) * dt;
        if (m.x > BW.WORLD_W + 20) m.x = -20;
        if (m.y < -20) m.y = BW.WORLD_H + 20;
        if (m.y > BW.WORLD_H + 20) m.y = -20;
      }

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

      if (this.beams.length > 0 && this.particles.length < this.maxParticles) {
        const rate = Math.min(310, 62 + this.beams.length * 9 + gustBoost * 100);
        this.spawnAccum += rate * dt;
        while (this.spawnAccum >= 1 && this.particles.length < this.maxParticles) {
          this.spawnAccum -= 1;
          const beamIndex = (Math.random() * this.beams.length) | 0;
          const beam = this.beams[beamIndex];
          if (!beam || beam.segments.length === 0 || beam.totalLen < 20) continue;

          const isLeaf = Math.random() < 0.08;
          this.particles.push({
            beamIndex,
            emitterId: beam.emitterId,
            channel: beam.channel,
            dist: Math.random() * Math.min(60, beam.totalLen * 0.25),
            speed: (265 + Math.random() * 140) * (1 + gustBoost * 0.65),
            lateral: (Math.random() - 0.5) * 14,
            waveAmp: 1.5 + Math.random() * 3.0,
            waveFreq: 5 + Math.random() * 4,
            phase: Math.random() * Math.PI * 2,
            len: isLeaf ? 6 : 16 + Math.random() * 24,
            isLeaf,
            x: beam.points[0].x,
            y: beam.points[0].y,
            vx: 1,
            vy: 0,
            alpha: 0,
          });
        }
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        const beam = this.beams[p.beamIndex];
        if (!beam || beam.emitterId !== p.emitterId || beam.segments.length === 0) {
          this.particles.splice(i, 1);
          continue;
        }

        // Particle speed scales visibly with actual local wind strength!
        let curSegStrength = 1;
        let accum = 0;
        let seg = beam.segments[beam.segments.length - 1];
        let localT = 1;
        for (let s = 0; s < beam.segments.length; s++) {
          const cand = beam.segments[s];
          if (p.dist <= accum + cand.len) {
            seg = cand;
            localT = cand.len > 0.001 ? (p.dist - accum) / cand.len : 0;
            curSegStrength = cand.strength;
            break;
          }
          accum += cand.len;
        }

        const speedScale = 0.55 + Math.min(1.15, curSegStrength * 0.55);
        p.dist += p.speed * speedScale * (1 + gustBoost * 0.35) * dt;
        if (p.dist >= beam.totalLen) {
          this.particles.splice(i, 1);
          continue;
        }

        p.phase += p.waveFreq * dt;
        const perpX = -seg.dy;
        const perpY = seg.dx;
        const sway = Math.sin(p.phase) * p.waveAmp;

        const nextX = seg.x1 + seg.dx * seg.len * localT + perpX * (p.lateral * 0.55 + sway);
        const nextY = seg.y1 + seg.dy * seg.len * localT + perpY * (p.lateral * 0.55 + sway);
        if (this._particleCollides(p.x, p.y, nextX, nextY, p, beam, state)) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x = nextX;
        p.y = nextY;
        p.vx = seg.dx;
        p.vy = seg.dy;

        const fadeIn = Math.min(1, p.dist / 30);
        const fadeOut = Math.min(1, (beam.totalLen - p.dist) / 42);
        p.alpha = fadeIn * fadeOut * Math.min(1, seg.strength * 0.92);
      }
    }
  }

  BW.WindSolver = WindSolver;
})();
