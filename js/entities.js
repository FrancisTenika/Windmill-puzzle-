(function () {
  "use strict";

  const BW = (window.BW = window.BW || {});
  const M = BW.Math;

  BW.WORLD_W = 1200;
  BW.WORLD_H = 700;

  // Shared, consistent physics constants used across all levels
  BW.PHYSICS = {
    DISTANCE_FALLOFF: 0.0002,   // natural air strength loss per pixel traveled
    VANE_RETENTION: 0.94,       // strength kept after redirecting off an angled vane
    GRATE_RETENTION: 0.94,      // strength kept after passing through a brass grate
    DAMPER_RETENTION: 0.96,     // strength kept after opening a one-way damper
    MIN_RAY_STRENGTH: 0.08,     // rays dissipate below this strength
    RAY_WEIGHT: 0.2,            // torque per clean ray hitting a rotor
    MIN_POWER_THRESHOLD: 0.42,  // consistent activation threshold for all machines
    GRAVITY: 880,
    ORB_WIND_ACCEL: 1.18,
    ORB_GROUND_DRAG: 1.15,
    ORB_AIR_DRAG: 0.3,
    GUST_STRENGTH_BONUS: 0.65,
    MAX_PROPAGATION_WAVES: 6,
  };

  // Color-coded mechanical channels for instant visual legibility
  BW.CHANNELS = {
    teal: { main: "#1796a4", light: "#8be3ec", dark: "#0d5b64", glow: "rgba(23,150,164,0.45)" },
    amber: { main: "#eea01c", light: "#ffe19a", dark: "#965e06", glow: "rgba(238,160,28,0.45)" },
    coral: { main: "#e56b4f", light: "#ffbea9", dark: "#923a25", glow: "rgba(229,107,79,0.45)" },
    emerald: { main: "#26a87b", light: "#98ecd0", dark: "#136348", glow: "rgba(38,168,123,0.45)" },
    violet: { main: "#7c63c9", light: "#cfc4f8", dark: "#463382", glow: "rgba(124,99,201,0.45)" },
    brass: { main: "#c98c32", light: "#f4d492", dark: "#7e5114", glow: "rgba(201,140,50,0.42)" },
  };

  function createEmitter(def) {
    return {
      id: def.id,
      type: "emitter",
      x: def.x,
      y: def.y,
      angle: M.degToRad(def.angleDeg || 0),
      initialAngle: M.degToRad(def.angleDeg || 0),
      width: def.width || 62,
      range: def.range || 1080,
      strength: def.strength !== undefined ? def.strength : 1.0,
      rotatable: Boolean(def.rotatable),
      minAngle: def.minAngleDeg !== undefined ? M.degToRad(def.minAngleDeg) : -Math.PI,
      maxAngle: def.maxAngleDeg !== undefined ? M.degToRad(def.maxAngleDeg) : Math.PI,
      isBooster: Boolean(def.isBooster),
      triggerChannel: def.triggerChannel || null,
      channel: def.channel || (def.isBooster ? def.triggerChannel || "teal" : "brass"),
      active: !def.isBooster,
      spinAngle: 0,
      spool: def.isBooster ? 0 : 1,
      rayCount: def.rayCount || 7,
      maxBounces: def.maxBounces !== undefined ? def.maxBounces : 5,
      label: def.label || null,
    };
  }

  function createWindmill(def) {
    const canRedirect = def.canRedirect !== undefined ? Boolean(def.canRedirect) : !def.isGoal;
    const windAngle = M.degToRad(def.windAngleDeg !== undefined ? def.windAngleDeg : 0);
    return {
      id: def.id,
      type: "windmill",
      x: def.x,
      y: def.y,
      radius: def.radius || 50,
      blades: def.blades || 4,
      channel: def.channel || "teal",
      isGoal: Boolean(def.isGoal),
      outputChannel: def.outputChannel || (def.isGoal ? null : def.channel || null),
      threshold: def.threshold !== undefined ? def.threshold : BW.PHYSICS.MIN_POWER_THRESHOLD,
      chargeTime: def.chargeTime || 1.4,
      angle: def.initialAngle !== undefined ? def.initialAngle : (def.x + def.y) * 0.01,
      angularVelocity: 0,
      maxAngularVelocity: def.maxSpeed || 9.0,
      torqueInput: 0,
      windHitCount: 0,
      blockedWrongDir: false,
      power: 0, // normalized 0..1
      charge: 0, // 0..1 for goals
      charged: false,
      active: false, // spun past threshold
      wasActive: false,
      activateFlash: 0, // immediate expanding ring pulse on activation (1..0)
      pulsePhase: 0,
      label: def.label || null,

      // Wind redirection properties (central puzzle mechanic!)
      canRedirect,
      rotatable: def.rotatable !== undefined ? Boolean(def.rotatable) : canRedirect,
      windAngle,
      initialWindAngle: windAngle,
      redirectWidth: def.redirectWidth || 58,
      redirectRange: def.redirectRange || 960,
      redirectStrength: def.redirectStrength !== undefined ? def.redirectStrength : 1.0,
      redirectRayCount: def.redirectRayCount || 7,
      redirectBounces: def.redirectBounces !== undefined ? def.redirectBounces : 3,
      outSpool: 0, // smooth 0..1 outgoing wind strength when powered by upstream air
      receivingWind: false,
      incomingStrength: 0,
      upstreamActive: false,

      // Optional directional intake on dynamos (required incoming travel direction)
      intakeAngle: def.intakeDeg !== undefined ? M.degToRad(def.intakeDeg) : null,
      intakeToleranceDeg: def.intakeToleranceDeg !== undefined ? def.intakeToleranceDeg : 38,
    };
  }

  function createVane(def) {
    return {
      id: def.id,
      type: "vane",
      x: def.x,
      y: def.y,
      angle: M.degToRad(def.angleDeg || 0),
      length: def.length || 124,
      thickness: def.thickness || 14,
      movable: def.movable !== false,
      rotatable: def.rotatable !== false,
      rail: def.rail || null, // { x1, y1, x2, y2 }
      bounds: def.bounds || { x: 60, y: 80, w: 1080, h: 560 },
      channel: def.channel || "brass",
      hitFlash: 0,
      hoverPart: null, // 'body' | 'rot' | null
    };
  }

  function createObstacle(def) {
    const kind = def.kind || "wall"; // 'wall' | 'grate' | 'damper' | 'moving' | 'hazard'
    return {
      id: def.id,
      type: "obstacle",
      kind,
      x: def.x,
      y: def.y,
      w: def.w || 0,
      h: def.h || 0,
      curX: def.x,
      curY: def.y,
      prevCurX: def.x,
      prevCurY: def.y,
      radius: def.radius || 44, // for circular storm/vortex hazards
      moveDx: def.moveDx || 0,
      moveDy: def.moveDy || 0,
      period: def.period || 4.0,
      phase: def.phase || 0,
      moveT: 0, // current 0..1 position along travel track
      angle: M.degToRad(def.angleDeg || 0),
      prevAngle: M.degToRad(def.angleDeg || 0),
      angularSpeed: M.degToRad(def.angularSpeedDeg || 0),
      length: def.length || 150,
      pivotRadius: def.pivotRadius || 42,
      passDir: def.passDir || "right", // for dampers
      flapOpen: 0, // visual animation 0..1
      flapTarget: 0,
      style: def.style || "slate", // 'slate' | 'wood' | 'terracotta'
    };
  }

  function createGate(def) {
    return {
      id: def.id,
      type: "gate",
      x: def.x,
      y: def.y,
      w: def.w,
      h: def.h,
      openDx: def.openDx || 0,
      openDy: def.openDy !== undefined ? def.openDy : -def.h,
      triggerChannel: def.triggerChannel || "teal",
      channel: def.channel || def.triggerChannel || "teal",
      invert: Boolean(def.invert),
      openAmount: 0, // 0 = closed, 1 = open
      wasOpen: false,
      curX: def.x,
      curY: def.y,
    };
  }

  function createOrb(def) {
    return {
      id: def.id,
      type: "orb",
      x: def.x,
      y: def.y,
      startX: def.x,
      startY: def.y,
      vx: 0,
      vy: 0,
      radius: def.radius || 22,
      angle: 0,
      grounded: false,
      windFx: 0,
      windFy: 0,
      channel: def.channel || "coral",
    };
  }

  function createPad(def) {
    return {
      id: def.id,
      type: "pad",
      x: def.x,
      y: def.y,
      w: def.w || 76,
      h: def.h || 16,
      outputChannel: def.outputChannel || "coral",
      channel: def.channel || def.outputChannel || "coral",
      pressed: false,
      depress: 0,
    };
  }

  function createValve(def) {
    return {
      id: def.id,
      type: "valve",
      x: def.x,
      y: def.y,
      radius: def.radius || 26,
      on: Boolean(def.initialOn),
      outputChannel: def.outputChannel || "violet",
      channel: def.channel || def.outputChannel || "violet",
      anim: def.initialOn ? 1 : 0,
    };
  }

  function createGear(def) {
    return {
      id: def.id,
      type: "gear",
      x: def.x,
      y: def.y,
      radius: def.radius || 28,
      teeth: def.teeth || 10,
      angle: def.initialAngle || 0,
      ratio: def.ratio !== undefined ? def.ratio : 1,
      channel: def.channel || "brass",
      linkedWindmill: def.linkedWindmill || null,
      triggerChannel: def.triggerChannel || null,
      tint: def.tint || "brass",
    };
  }

  function createConduit(def) {
    return {
      id: def.id || null,
      points: def.points || [],
      channel: def.channel || "teal",
      triggerChannel: def.triggerChannel || def.channel || "teal",
      flowOffset: 0,
      active: false,
      strength: 0,
    };
  }

  // Helper to get the endpoints of a vane
  function getVaneEndpoints(vane) {
    const half = vane.length * 0.5;
    const cos = Math.cos(vane.angle);
    const sin = Math.sin(vane.angle);
    return {
      x1: vane.x - cos * half,
      y1: vane.y - sin * half,
      x2: vane.x + cos * half,
      y2: vane.y + sin * half,
    };
  }

  // Rotation knob position for a vane or rotatable emitter
  function getVaneKnobPos(vane) {
    const dist = vane.length * 0.5 + 24;
    return {
      x: vane.x + Math.cos(vane.angle) * dist,
      y: vane.y + Math.sin(vane.angle) * dist,
    };
  }

  function getEmitterKnobPos(emitter) {
    const dist = 56;
    return {
      x: emitter.x + Math.cos(emitter.angle) * dist,
      y: emitter.y + Math.sin(emitter.angle) * dist,
    };
  }

  function getWindmillKnobPos(wm) {
    const dist = wm.radius + 28;
    return {
      x: wm.x + Math.cos(wm.windAngle) * dist,
      y: wm.y + Math.sin(wm.windAngle) * dist,
    };
  }

  // Human-friendly direction label for beginners (e.g. "↓ DOWN · 90°")
  function formatWindDirection(angleRad) {
    const deg = ((Math.round(M.radToDeg(angleRad)) % 360) + 360) % 360;
    const dirs = [
      { d: 0, arrow: "→", name: "RIGHT" },
      { d: 45, arrow: "↘", name: "DOWN-R" },
      { d: 90, arrow: "↓", name: "DOWN" },
      { d: 135, arrow: "↙", name: "DOWN-L" },
      { d: 180, arrow: "←", name: "LEFT" },
      { d: 225, arrow: "↖", name: "UP-L" },
      { d: 270, arrow: "↑", name: "UP" },
      { d: 315, arrow: "↗", name: "UP-R" },
    ];
    let best = dirs[0];
    let bestDiff = 999;
    for (const item of dirs) {
      let diff = Math.abs(deg - item.d);
      if (diff > 180) diff = 360 - diff;
      if (diff < bestDiff) {
        bestDiff = diff;
        best = item;
      }
    }
    if (bestDiff <= 12) {
      return `${best.arrow} ${best.name} · ${deg}°`;
    }
    return `${best.arrow} ${deg}°`;
  }

  function getDamperUnitVec(dir) {
    switch (dir) {
      case "left":
        return { x: -1, y: 0 };
      case "up":
        return { x: 0, y: -1 };
      case "down":
        return { x: 0, y: 1 };
      case "right":
      default:
        return { x: 1, y: 0 };
    }
  }

  BW.Entities = {
    createEmitter,
    createWindmill,
    createVane,
    createObstacle,
    createGate,
    createOrb,
    createPad,
    createValve,
    createGear,
    createConduit,
    getVaneEndpoints,
    getVaneKnobPos,
    getEmitterKnobPos,
    getWindmillKnobPos,
    formatWindDirection,
    getDamperUnitVec,
  };
})();
