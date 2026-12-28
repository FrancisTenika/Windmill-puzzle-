(function () {
  "use strict";

  const BW = (window.BW = window.BW || {});

  const MathUtil = {
    clamp(v, min, max) {
      return v < min ? min : v > max ? max : v;
    },

    lerp(a, b, t) {
      return a + (b - a) * t;
    },

    smoothstep(edge0, edge1, x) {
      const t = MathUtil.clamp((x - edge0) / (edge1 - edge0), 0, 1);
      return t * t * (3 - 2 * t);
    },

    damp(current, target, lambda, dt) {
      return MathUtil.lerp(current, target, 1 - Math.exp(-lambda * dt));
    },

    dist(x1, y1, x2, y2) {
      return Math.hypot(x2 - x1, y2 - y1);
    },

    distSq(x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      return dx * dx + dy * dy;
    },

    dot(ax, ay, bx, by) {
      return ax * bx + ay * by;
    },

    cross(ax, ay, bx, by) {
      return ax * by - ay * bx;
    },

    normalizeAngle(a) {
      const twoPi = Math.PI * 2;
      a = a % twoPi;
      if (a > Math.PI) a -= twoPi;
      if (a < -Math.PI) a += twoPi;
      return a;
    },

    degToRad(d) {
      return (d * Math.PI) / 180;
    },

    radToDeg(r) {
      return (r * 180) / Math.PI;
    },

    snapAngle(angle, stepDeg) {
      const step = MathUtil.degToRad(stepDeg);
      return Math.round(angle / step) * step;
    },

    // Ray (ox, oy) + t*(dx, dy) with unit (dx, dy) vs segment (x1, y1)-(x2, y2)
    // Returns { t, u, x, y, nx, ny } or null.
    raySegmentIntersect(ox, oy, dx, dy, x1, y1, x2, y2, maxT) {
      const sx = x2 - x1;
      const sy = y2 - y1;
      const denom = dx * sy - dy * sx;
      if (Math.abs(denom) < 1e-8) return null;

      const qx = x1 - ox;
      const qy = y1 - oy;
      const t = (qx * sy - qy * sx) / denom;
      if (t < 0.001 || t > maxT) return null;

      const u = (qx * dy - qy * dx) / denom;
      if (u < 0 || u > 1) return null;

      const len = Math.hypot(sx, sy);
      if (len < 1e-6) return null;

      // Normal facing against the incoming ray
      let nx = -sy / len;
      let ny = sx / len;
      if (dx * nx + dy * ny > 0) {
        nx = -nx;
        ny = -ny;
      }

      return {
        t,
        u,
        x: ox + dx * t,
        y: oy + dy * t,
        nx,
        ny,
      };
    },

    // Closest point on segment AB to point P
    closestPointOnSegment(px, py, ax, ay, bx, by) {
      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = abx * abx + aby * aby;
      if (lenSq < 1e-8) return { x: ax, y: ay, t: 0 };
      const t = MathUtil.clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
      return {
        x: ax + abx * t,
        y: ay + aby * t,
        t,
      };
    },

    // Reflect unit vector (dx, dy) across unit normal (nx, ny)
    reflect(dx, dy, nx, ny) {
      const d = 2 * (dx * nx + dy * ny);
      return { x: dx - d * nx, y: dy - d * ny };
    },

    // Ray vs Circle intersection -> returns closest t >= 0 within maxT, or null
    rayCircleIntersect(ox, oy, dx, dy, cx, cy, r, maxT) {
      const fx = ox - cx;
      const fy = oy - cy;
      const b = 2 * (fx * dx + fy * dy);
      const c = fx * fx + fy * fy - r * r;
      let disc = b * b - 4 * c;
      if (disc < 0) return null;
      disc = Math.sqrt(disc);
      const t1 = (-b - disc) * 0.5;
      const t2 = (-b + disc) * 0.5;
      if (t1 >= 0.001 && t1 <= maxT) return t1;
      if (t2 >= 0.001 && t2 <= maxT) return t2;
      return null;
    },

    // Ray vs expanded rectangle; expansion gives small wind sprites real width.
    rayRectIntersect(ox, oy, dx, dy, x, y, w, h, maxT, radius) {
      const pad = radius || 0;
      const left = x - pad;
      const top = y - pad;
      const width = w + pad * 2;
      const height = h + pad * 2;
      const endX = ox + dx * maxT;
      const endY = oy + dy * maxT;
      if (
        Math.max(ox, endX) < left ||
        Math.min(ox, endX) > left + width ||
        Math.max(oy, endY) < top ||
        Math.min(oy, endY) > top + height
      ) return null;
      if (MathUtil.pointInRect(ox, oy, left, top, width, height)) {
        return { t: 0, x: ox, y: oy, nx: -dx, ny: -dy };
      }

      let closest = null;
      for (const edge of MathUtil.rectSegments(left, top, width, height)) {
        const hit = MathUtil.raySegmentIntersect(
          ox, oy, dx, dy, edge[0], edge[1], edge[2], edge[3], maxT
        );
        if (hit && (!closest || hit.t < closest.t)) closest = hit;
      }
      return closest;
    },

    // Ray vs capsule around a line segment, used by rotating arms and vanes.
    rayCapsuleIntersect(ox, oy, dx, dy, x1, y1, x2, y2, radius, maxT) {
      const closest = MathUtil.closestPointOnSegment(ox, oy, x1, y1, x2, y2);
      const startDx = ox - closest.x;
      const startDy = oy - closest.y;
      if (startDx * startDx + startDy * startDy <= radius * radius) {
        const startLen = Math.hypot(startDx, startDy) || 1;
        const nx = Math.hypot(startDx, startDy) > 1e-6 ? startDx / startLen : -dx;
        const ny = Math.hypot(startDx, startDy) > 1e-6 ? startDy / startLen : -dy;
        return { t: 0, x: ox, y: oy, nx, ny };
      }

      const sx = x2 - x1;
      const sy = y2 - y1;
      const segmentLength = Math.hypot(sx, sy);
      let closestHit = null;
      const consider = (hit) => {
        if (hit && (!closestHit || hit.t < closestHit.t)) closestHit = hit;
      };

      if (segmentLength > 1e-6) {
        const nx = -sy / segmentLength;
        const ny = sx / segmentLength;
        consider(MathUtil.raySegmentIntersect(
          ox, oy, dx, dy,
          x1 + nx * radius, y1 + ny * radius,
          x2 + nx * radius, y2 + ny * radius,
          maxT
        ));
        consider(MathUtil.raySegmentIntersect(
          ox, oy, dx, dy,
          x1 - nx * radius, y1 - ny * radius,
          x2 - nx * radius, y2 - ny * radius,
          maxT
        ));
      }

      for (const end of [[x1, y1], [x2, y2]]) {
        const t = MathUtil.rayCircleIntersect(ox, oy, dx, dy, end[0], end[1], radius, maxT);
        if (t !== null && (!closestHit || t < closestHit.t)) {
          const hx = ox + dx * t;
          const hy = oy + dy * t;
          const nx = (hx - end[0]) / radius;
          const ny = (hy - end[1]) / radius;
          closestHit = { t, x: hx, y: hy, nx, ny };
        }
      }
      return closestHit;
    },

    // Get the 4 edges of an axis-aligned rectangle
    rectSegments(x, y, w, h) {
      return [
        [x, y, x + w, y],
        [x + w, y, x + w, y + h],
        [x + w, y + h, x, y + h],
        [x, y + h, x, y],
      ];
    },

    // Point inside AABB
    pointInRect(px, py, x, y, w, h) {
      return px >= x && px <= x + w && py >= y && py <= y + h;
    },

    // Rounded rectangle path helper for Canvas 2D
    roundRectPath(ctx, x, y, w, h, r) {
      const rad = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    },

    // Circle vs AABB collision resolution -> returns { hit, nx, ny, depth }
    circleRectResolve(cx, cy, r, rx, ry, rw, rh) {
      const closestX = MathUtil.clamp(cx, rx, rx + rw);
      const closestY = MathUtil.clamp(cy, ry, ry + rh);
      const dx = cx - closestX;
      const dy = cy - closestY;
      const dSq = dx * dx + dy * dy;
      if (dSq >= r * r) return null;

      if (dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        return {
          hit: true,
          nx: dx / d,
          ny: dy / d,
          depth: r - d,
        };
      }
      // Circle center is inside the rect; push out along minimum penetration axis
      const left = cx - rx;
      const right = rx + rw - cx;
      const top = cy - ry;
      const bottom = ry + rh - cy;
      const minP = Math.min(left, right, top, bottom);
      if (minP === left) return { hit: true, nx: -1, ny: 0, depth: left + r };
      if (minP === right) return { hit: true, nx: 1, ny: 0, depth: right + r };
      if (minP === top) return { hit: true, nx: 0, ny: -1, depth: top + r };
      return { hit: true, nx: 0, ny: 1, depth: bottom + r };
    },
  };

  BW.Math = MathUtil;
})();
