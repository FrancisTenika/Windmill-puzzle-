(function () {
  "use strict";

  const BW = (window.BW = window.BW || {});
  const M = BW.Math;
  const E = BW.Entities;

  class InputController {
    constructor(canvas, renderer, callbacks) {
      this.canvas = canvas;
      this.renderer = renderer;
      this.cb = callbacks; // { getState, isOverlayOpen, isLevelsOpen, onInteract, onGust, onReset, onNext, onPrev, onToggleHint, onToggleMute, onTogglePause }

      this.hovered = null;
      this.selected = null;
      this.dragMode = null; // 'move' | 'rotateVane' | 'rotateEmitter' | 'rotateWindmill' | null
      this.dragOffsetX = 0;
      this.dragOffsetY = 0;
      this.downScreenX = 0;
      this.downScreenY = 0;
      this.didDragRotate = false;
      this.lastSnapDeg = null;
      this.pointerId = null;

      this._bind();
    }

    clearSelection() {
      this.selected = null;
      this.hovered = null;
      this.dragMode = null;
    }

    _bind() {
      this.canvas.addEventListener("pointerdown", (e) => this._onDown(e));
      this.canvas.addEventListener("contextmenu", (e) => this._onContextMenu(e));
      window.addEventListener("pointermove", (e) => this._onMove(e));
      window.addEventListener("pointerup", (e) => this._onUp(e));
      window.addEventListener("pointercancel", (e) => this._onUp(e));
      this.canvas.addEventListener("wheel", (e) => this._onWheel(e), { passive: false });
      window.addEventListener("keydown", (e) => this._onKey(e));
    }

    _onContextMenu(e) {
      e.preventDefault();
      const state = this.cb.getState();
      if (!state || this.cb.isOverlayOpen()) return;
      BW.Audio.unlock();
      const pt = this._toWorld(e);
      const hit = this._hitTest(pt.x, pt.y, state);
      if (hit && hit.part === "rotateWindmill") {
        this.cb.onInteract();
        const snapped = M.snapAngle(hit.entity.windAngle, 45);
        hit.entity.windAngle = M.normalizeAngle(snapped - M.degToRad(45));
        this.selected = hit.entity;
        BW.Audio.playTick(0.92);
      }
    }

    _toWorld(e) {
      const rect = this.canvas.getBoundingClientRect();
      return this.renderer.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    }

    _hitTest(wx, wy, state) {
      // 1. Rotation handles first (generous touch radius)
      for (let i = state.windmills.length - 1; i >= 0; i--) {
        const wm = state.windmills[i];
        if (!wm.rotatable) continue;
        const knob = E.getWindmillKnobPos(wm);
        if (M.dist(wx, wy, knob.x, knob.y) <= 22) {
          return { entity: wm, part: "rotateWindmill", isKnob: true };
        }
      }
      for (let i = state.vanes.length - 1; i >= 0; i--) {
        const v = state.vanes[i];
        if (!v.rotatable) continue;
        const knob = E.getVaneKnobPos(v);
        if (M.dist(wx, wy, knob.x, knob.y) <= 22) {
          return { entity: v, part: "rotateVane" };
        }
      }
      for (let i = state.emitters.length - 1; i >= 0; i--) {
        const em = state.emitters[i];
        if (!em.rotatable) continue;
        const knob = E.getEmitterKnobPos(em);
        if (M.dist(wx, wy, knob.x, knob.y) <= 22) {
          return { entity: em, part: "rotateEmitter" };
        }
      }

      // 2. Valve switches
      for (let i = state.valves.length - 1; i >= 0; i--) {
        const sw = state.valves[i];
        if (M.dist(wx, wy, sw.x, sw.y) <= sw.radius + 10) {
          return { entity: sw, part: "valve" };
        }
      }

      // 3. Rotatable Redirector Windmill body (click = +45°, drag = aim!)
      for (let i = state.windmills.length - 1; i >= 0; i--) {
        const wm = state.windmills[i];
        if (!wm.rotatable) continue;
        if (M.dist(wx, wy, wm.x, wm.y) <= wm.radius + 10) {
          return { entity: wm, part: "rotateWindmill", isKnob: false };
        }
      }

      // 4. Vane bodies
      for (let i = state.vanes.length - 1; i >= 0; i--) {
        const v = state.vanes[i];
        if (!v.movable && !v.rotatable) continue;
        const ep = E.getVaneEndpoints(v);
        const cp = M.closestPointOnSegment(wx, wy, ep.x1, ep.y1, ep.x2, ep.y2);
        if (M.dist(wx, wy, cp.x, cp.y) <= 20) {
          return { entity: v, part: v.movable ? "move" : "rotateVane" };
        }
      }

      // 5. Rotatable emitter body
      for (let i = state.emitters.length - 1; i >= 0; i--) {
        const em = state.emitters[i];
        if (!em.rotatable) continue;
        if (M.dist(wx, wy, em.x, em.y) <= 34) {
          return { entity: em, part: "rotateEmitter" };
        }
      }

      return null;
    }

    _onDown(e) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const state = this.cb.getState();
      if (!state || this.cb.isOverlayOpen()) return;

      BW.Audio.unlock();
      const pt = this._toWorld(e);
      const hit = this._hitTest(pt.x, pt.y, state);

      if (!hit) {
        this.selected = null;
        return;
      }

      this.cb.onInteract();

      if (hit.part === "valve") {
        const sw = hit.entity;
        sw.on = !sw.on;
        this.selected = null;
        BW.Audio.playSwitch(sw.on);
        return;
      }

      this.pointerId = e.pointerId;
      this.selected = hit.entity;
      this.dragMode = hit.part;
      this.downScreenX = e.clientX;
      this.downScreenY = e.clientY;
      this.didDragRotate = false;
      const startAng = hit.part === "rotateWindmill" ? hit.entity.windAngle : hit.entity.angle;
      this.lastSnapDeg = Math.round(M.radToDeg(startAng || 0));

      if (hit.part === "move") {
        this.dragOffsetX = hit.entity.x - pt.x;
        this.dragOffsetY = hit.entity.y - pt.y;
        this.canvas.style.cursor = "grabbing";
      } else {
        this.canvas.style.cursor = "grabbing";
      }
      e.preventDefault();
    }

    _applyMagneticSnap(angleRad, forceHard) {
      const deg = M.radToDeg(angleRad);
      // Soft magnetic snap to cardinal & 45° diagonals so exact bounces feel super satisfying!
      const snapRadius = forceHard ? 22 : 4.2;
      const nearest45 = Math.round(deg / 45) * 45;
      if (Math.abs(deg - nearest45) <= snapRadius) {
        return M.degToRad(nearest45);
      }
      if (forceHard) {
        return M.snapAngle(angleRad, 15);
      }
      return angleRad;
    }

    _onMove(e) {
      const state = this.cb.getState();
      if (!state) return;
      const pt = this._toWorld(e);

      if (this.dragMode && this.selected && (this.pointerId === null || e.pointerId === this.pointerId)) {
        const ent = this.selected;

        if (this.dragMode === "move") {
          let nx = pt.x + this.dragOffsetX;
          let ny = pt.y + this.dragOffsetY;

          if (ent.rail) {
            const cp = M.closestPointOnSegment(nx, ny, ent.rail.x1, ent.rail.y1, ent.rail.x2, ent.rail.y2);
            nx = cp.x;
            ny = cp.y;
          } else {
            const b = ent.bounds || { x: 64, y: 76, w: 1072, h: 556 };
            nx = M.clamp(nx, b.x, b.x + b.w);
            ny = M.clamp(ny, b.y, b.y + b.h);
          }
          ent.x = nx;
          ent.y = ny;
        } else if (this.dragMode === "rotateVane") {
          let ang = Math.atan2(pt.y - ent.y, pt.x - ent.x);
          ang = this._applyMagneticSnap(ang, e.shiftKey);
          const snapDeg = Math.round(M.radToDeg(ang) / 15) * 15;
          if (snapDeg !== this.lastSnapDeg) {
            BW.Audio.playTick(1 + (Math.abs(snapDeg) % 45 === 0 ? 0.25 : 0));
            this.lastSnapDeg = snapDeg;
          }
          ent.angle = ang;
        } else if (this.dragMode === "rotateWindmill") {
          const moveDist = Math.hypot(e.clientX - this.downScreenX, e.clientY - this.downScreenY);
          if (moveDist > 6) {
            this.didDragRotate = true;
            let ang = Math.atan2(pt.y - ent.y, pt.x - ent.x);
            ang = this._applyMagneticSnap(ang, e.shiftKey);
            const snapDeg = Math.round(M.radToDeg(ang) / 15) * 15;
            if (snapDeg !== this.lastSnapDeg) {
              BW.Audio.playTick(1 + (Math.abs(snapDeg) % 45 === 0 ? 0.25 : 0));
              this.lastSnapDeg = snapDeg;
            }
            ent.windAngle = ang;
          }
        } else if (this.dragMode === "rotateEmitter") {
          let ang = Math.atan2(pt.y - ent.y, pt.x - ent.x);
          ang = this._applyMagneticSnap(ang, e.shiftKey);
          ang = M.clamp(ang, ent.minAngle, ent.maxAngle);
          const snapDeg = Math.round(M.radToDeg(ang) / 15) * 15;
          if (snapDeg !== this.lastSnapDeg) {
            BW.Audio.playTick(0.95);
            this.lastSnapDeg = snapDeg;
          }
          ent.angle = ang;
        }
        return;
      }

      if (this.cb.isOverlayOpen()) {
        this.canvas.style.cursor = "default";
        this.hovered = null;
        return;
      }

      // Hover state update
      const hit = this._hitTest(pt.x, pt.y, state);
      this.hovered = hit ? hit.entity : null;
      for (const v of state.vanes) v.hoverPart = null;
      if (hit && hit.entity.type === "vane") {
        hit.entity.hoverPart = hit.part === "rotateVane" ? "rot" : "body";
      }

      if (!hit) this.canvas.style.cursor = "default";
      else if (hit.part === "valve") this.canvas.style.cursor = "pointer";
      else if (hit.part === "rotateWindmill") this.canvas.style.cursor = hit.isKnob ? "grab" : "pointer";
      else this.canvas.style.cursor = "grab";
    }

    _onUp(e) {
      if (this.pointerId !== null && e.pointerId !== this.pointerId) return;
      // Short click on a rotatable windmill steps its wind direction cleanly by +45° (Shift = -45°)
      if (this.dragMode === "rotateWindmill" && this.selected && !this.didDragRotate) {
        const step = M.degToRad(e.shiftKey ? -45 : 45);
        const snapped = M.snapAngle(this.selected.windAngle, 45);
        this.selected.windAngle = M.normalizeAngle(snapped + step);
        BW.Audio.playTick(e.shiftKey ? 0.92 : 1.18);
      }
      this.dragMode = null;
      this.pointerId = null;
      this.canvas.style.cursor = this.hovered ? (this.hovered.type === "valve" ? "pointer" : "grab") : "default";
    }

    _onWheel(e) {
      const state = this.cb.getState();
      if (!state || this.cb.isOverlayOpen()) return;
      const target = this.hovered && this.hovered.rotatable ? this.hovered : this.selected && this.selected.rotatable ? this.selected : null;
      if (!target) return;

      e.preventDefault();
      BW.Audio.unlock();
      this.cb.onInteract();

      const step = M.degToRad(e.shiftKey ? 15 : 45);
      const dir = e.deltaY > 0 ? 1 : -1;
      if (target.type === "windmill") {
        target.windAngle = M.normalizeAngle(target.windAngle + dir * step);
      } else {
        let next = target.angle + dir * step;
        if (target.type === "emitter") {
          next = M.clamp(next, target.minAngle, target.maxAngle);
        }
        target.angle = next;
      }
      this.selected = target;
      BW.Audio.playTick(dir > 0 ? 1.08 : 0.92);
    }

    _onKey(e) {
      const key = e.key.toLowerCase();
      if (key === "escape") {
        this.cb.onTogglePause();
        return;
      }
      if (key === " " || e.code === "Space") {
        if (!this.cb.isOverlayOpen()) {
          e.preventDefault();
          BW.Audio.unlock();
          this.cb.onGust();
        }
        return;
      }
      if (key === "r") {
        if (!this.cb.isOverlayOpen()) this.cb.onReset();
        return;
      }
      if (key === "h") {
        if (!this.cb.isOverlayOpen()) this.cb.onToggleHint();
        return;
      }
      if (key === "m") {
        this.cb.onToggleMute();
        return;
      }
      if (key === "n") {
        if (!this.cb.isOverlayOpen()) this.cb.onNext();
        return;
      }
      if (key === "p") {
        if (!this.cb.isOverlayOpen()) this.cb.onPrev();
        return;
      }
      if (key === "l") {
        if (!this.cb.isOverlayOpen() || this.cb.isLevelsOpen()) this.cb.onToggleLevels();
        return;
      }

      // Keyboard rotate for selected (or hovered) rotatable piece
      const target = this.selected && this.selected.rotatable ? this.selected : this.hovered && this.hovered.rotatable ? this.hovered : null;
      if (!target || this.cb.isOverlayOpen()) return;

      const step = M.degToRad(e.shiftKey ? 45 : 15);
      if (key === "q" || key === "arrowleft") {
        e.preventDefault();
        this.cb.onInteract();
        if (target.type === "windmill") {
          target.windAngle = M.normalizeAngle(target.windAngle - step);
        } else {
          target.angle = target.type === "emitter" ? M.clamp(target.angle - step, target.minAngle, target.maxAngle) : target.angle - step;
        }
        BW.Audio.playTick(0.92);
      } else if (key === "e" || key === "arrowright") {
        e.preventDefault();
        this.cb.onInteract();
        if (target.type === "windmill") {
          target.windAngle = M.normalizeAngle(target.windAngle + step);
        } else {
          target.angle = target.type === "emitter" ? M.clamp(target.angle + step, target.minAngle, target.maxAngle) : target.angle + step;
        }
        BW.Audio.playTick(1.08);
      }
    }
  }

  BW.InputController = InputController;
})();
