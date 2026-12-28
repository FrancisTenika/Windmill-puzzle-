(function () {
  "use strict";

  const BW = (window.BW = window.BW || {});

  // All coordinates are in the 1200 x 700 virtual world.
  // Angles: 0 = right, 90 = down, 180 = left, -90 = up.
  // Deflector reflection law:
  //   Vane angle  45° (\): Right -> Down, Down -> Right, Left -> Up, Up -> Left
  //   Vane angle -45° (/): Right -> Up,   Up -> Right,   Left -> Down, Down -> Left

  BW.LEVELS = [
    // ------------------------------------------------------------------
    // LEVEL 1: First Breeze — Rotate one vane to spin the dynamo
    // ------------------------------------------------------------------
    {
      id: 1,
      title: "First Breeze",
      parTime: 10,
      emitters: [
        { id: "e1", x: 150, y: 240, angleDeg: 0, width: 66, range: 1050, strength: 1.05, rayCount: 7 },
      ],
      vanes: [
        { id: "v1", x: 640, y: 240, angleDeg: 6, length: 136, movable: false, rotatable: true, channel: "brass" },
      ],
      windmills: [
        { id: "w1", x: 640, y: 500, radius: 56, blades: 5, channel: "teal", isGoal: true, chargeTime: 1.3 },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 590, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 80, y: 286, w: 96, h: 304, style: "slate" },
        { id: "o3", kind: "wall", x: 860, y: 170, w: 42, h: 420, style: "terracotta" },
      ],
      gears: [
        { id: "gr1", x: 726, y: 536, radius: 28, teeth: 10, linkedWindmill: "w1", ratio: -1.1, tint: "brass" },
        { id: "gr2", x: 556, y: 536, radius: 24, teeth: 8, linkedWindmill: "w1", ratio: 1.25, tint: "teal" },
      ],
      hints: [
        { type: "vane", id: "v1", x: 640, y: 240, angleDeg: 45 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 2: Over the Wall — Bounce breeze up and over a central tower
    // ------------------------------------------------------------------
    {
      id: 2,
      title: "Over the Wall",
      parTime: 16,
      emitters: [
        { id: "e1", x: 130, y: 510, angleDeg: 0, width: 64, range: 1750, strength: 1.08, rayCount: 7 },
      ],
      vanes: [
        { id: "v1", x: 340, y: 390, angleDeg: -10, length: 128, movable: true, rotatable: true, channel: "brass" },
        { id: "v2", x: 370, y: 205, angleDeg: -12, length: 128, movable: true, rotatable: true, channel: "brass" },
        // Fixed upper-right bounce vane guides the overhead breeze down into the dynamo
        { id: "v3", x: 920, y: 190, angleDeg: 45, length: 132, movable: false, rotatable: false, channel: "teal" },
      ],
      windmills: [
        { id: "w1", x: 920, y: 470, radius: 55, blades: 5, channel: "teal", isGoal: true, chargeTime: 1.35 },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 590, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 560, y: 290, w: 54, h: 300, style: "slate" },
        { id: "o3", kind: "wall", x: 614, y: 455, w: 140, h: 32, style: "terracotta" },
      ],
      gears: [
        { id: "gr1", x: 1005, y: 525, radius: 28, teeth: 10, linkedWindmill: "w1", ratio: 1.0, tint: "brass" },
      ],
      hints: [
        { type: "vane", id: "v1", x: 340, y: 510, angleDeg: -45 },
        { type: "vane", id: "v2", x: 340, y: 190, angleDeg: -45 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 3: Relay Boost — Spin a relay windmill to power a booster fan
    // ------------------------------------------------------------------
    {
      id: 3,
      title: "Relay Boost",
      parTime: 18,
      emitters: [
        { id: "e1", x: 130, y: 500, angleDeg: 0, width: 64, range: 960, strength: 1.05 },
        {
          id: "b1",
          x: 520,
          y: 210,
          angleDeg: 0,
          width: 64,
          range: 920,
          strength: 1.08,
          isBooster: true,
          triggerChannel: "teal",
          channel: "teal",
        },
      ],
      vanes: [
        { id: "v1", x: 310, y: 500, angleDeg: -8, length: 130, movable: false, rotatable: true, channel: "teal" },
        { id: "v2", x: 890, y: 210, angleDeg: -10, length: 130, movable: true, rotatable: true, channel: "amber" },
      ],
      windmills: [
        { id: "w1", x: 310, y: 210, radius: 52, blades: 4, channel: "teal", isGoal: false, outputChannel: "teal" },
        { id: "w2", x: 890, y: 480, radius: 56, blades: 5, channel: "amber", isGoal: true, chargeTime: 1.35 },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 590, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 640, y: 315, w: 46, h: 275, style: "slate" },
        { id: "o3", kind: "wall", x: 100, y: 330, w: 96, h: 26, style: "terracotta" },
      ],
      conduits: [
        { points: [[310, 210], [520, 210]], channel: "teal", triggerChannel: "teal" },
      ],
      gears: [
        { id: "gr1", x: 405, y: 210, radius: 22, teeth: 8, linkedWindmill: "w1", ratio: 1.2, tint: "teal" },
        { id: "gr2", x: 974, y: 530, radius: 28, teeth: 10, linkedWindmill: "w2", ratio: -1.1, tint: "amber" },
      ],
      hints: [
        { type: "vane", id: "v1", x: 310, y: 500, angleDeg: -45 },
        { type: "vane", id: "v2", x: 890, y: 210, angleDeg: 45 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 4: Blast Gate — Aim the lower blower to raise the upper gate
    // ------------------------------------------------------------------
    {
      id: 4,
      title: "Blast Gate",
      parTime: 20,
      emitters: [
        { id: "e1", x: 140, y: 490, angleDeg: -38, rotatable: true, minAngleDeg: -65, maxAngleDeg: 35, width: 62, range: 760, strength: 1.05 },
        { id: "e2", x: 140, y: 215, angleDeg: 0, width: 64, range: 1080, strength: 1.08 },
      ],
      vanes: [
        { id: "v1", x: 930, y: 290, angleDeg: 0, length: 132, movable: true, rotatable: true, channel: "amber" },
      ],
      windmills: [
        { id: "w1", x: 440, y: 490, radius: 50, blades: 4, channel: "teal", isGoal: false, outputChannel: "teal" },
        { id: "w2", x: 930, y: 485, radius: 56, blades: 5, channel: "amber", isGoal: true, chargeTime: 1.35 },
      ],
      gates: [
        { id: "g1", x: 660, y: 120, w: 34, h: 190, openDx: 0, openDy: -175, triggerChannel: "teal", channel: "teal" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 590, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 80, y: 310, w: 614, h: 34, style: "slate" },
        { id: "o3", kind: "wall", x: 660, y: 310, w: 34, h: 280, style: "slate" },
      ],
      conduits: [
        { points: [[440, 490], [580, 490], [580, 215], [660, 215]], channel: "teal", triggerChannel: "teal" },
      ],
      gears: [
        { id: "gr1", x: 625, y: 132, radius: 22, teeth: 8, linkedWindmill: "w1", ratio: 1.4, tint: "teal" },
        { id: "gr2", x: 1018, y: 525, radius: 28, teeth: 10, linkedWindmill: "w2", ratio: 1.0, tint: "amber" },
      ],
      hints: [
        { type: "emitter", id: "e1", x: 140, y: 490, angleDeg: 0 },
        { type: "vane", id: "v1", x: 930, y: 215, angleDeg: 45 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 5: Grates & Valves — Dual dynamos with valve switch & damper
    // ------------------------------------------------------------------
    {
      id: 5,
      title: "Grates & Valves",
      parTime: 24,
      emitters: [
        { id: "e1", x: 120, y: 195, angleDeg: 0, width: 64, range: 1080, strength: 1.08 },
        { id: "e2", x: 120, y: 495, angleDeg: 0, width: 64, range: 1120, strength: 1.08 },
      ],
      valves: [
        { id: "sw1", x: 240, y: 345, radius: 26, initialOn: false, outputChannel: "violet", channel: "violet" },
      ],
      vanes: [
        { id: "v1", x: 660, y: 495, angleDeg: 0, length: 126, movable: true, rotatable: true, channel: "amber" },
        { id: "v2", x: 660, y: 345, angleDeg: 0, length: 126, movable: true, rotatable: true, channel: "amber" },
      ],
      windmills: [
        { id: "w1", x: 960, y: 195, radius: 52, blades: 5, channel: "teal", isGoal: true, chargeTime: 1.45 },
        { id: "w2", x: 960, y: 345, radius: 52, blades: 5, channel: "amber", isGoal: true, chargeTime: 1.45 },
      ],
      gates: [
        { id: "g1", x: 560, y: 115, w: 32, h: 160, openDx: 0, openDy: -145, triggerChannel: "violet", channel: "violet" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 590, w: 1040, h: 34, style: "wood" },
        // One-way damper passes rightward wind effortlessly
        { id: "d1", kind: "damper", x: 300, y: 135, w: 30, h: 120, passDir: "right" },
        // Tall brass grate divides the workshop while letting wind whistle right through
        { id: "grt1", kind: "grate", x: 430, y: 110, w: 26, h: 480 },
        // Solid blocker forces lower wind to bounce up through v1 -> v2
        { id: "o2", kind: "wall", x: 810, y: 410, w: 42, h: 180, style: "terracotta" },
        { id: "o3", kind: "wall", x: 560, y: 275, w: 32, h: 24, style: "slate" },
      ],
      conduits: [
        { points: [[240, 345], [340, 345], [340, 195], [560, 195]], channel: "violet", triggerChannel: "violet" },
      ],
      gears: [
        { id: "gr1", x: 1042, y: 238, radius: 24, teeth: 9, linkedWindmill: "w1", ratio: 1.1, tint: "teal" },
        { id: "gr2", x: 1042, y: 388, radius: 24, teeth: 9, linkedWindmill: "w2", ratio: -1.1, tint: "amber" },
      ],
      hints: [
        { type: "valve", id: "sw1", x: 240, y: 345 },
        { type: "vane", id: "v1", x: 660, y: 495, angleDeg: -45 },
        { type: "vane", id: "v2", x: 660, y: 345, angleDeg: -45 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 6: Rolling Pressure — Push the brass orb onto the pad with wind
    // ------------------------------------------------------------------
    {
      id: 6,
      title: "Rolling Pressure",
      parTime: 26,
      emitters: [
        { id: "e1", x: 115, y: 215, angleDeg: 0, width: 62, range: 1650, strength: 1.1 },
        { id: "e2", x: 430, y: 215, angleDeg: 0, width: 64, range: 900, strength: 1.08 },
      ],
      vanes: [
        { id: "v1", x: 245, y: 300, angleDeg: 10, length: 124, movable: true, rotatable: true, channel: "coral" },
        { id: "v2", x: 255, y: 465, angleDeg: 0, length: 124, movable: true, rotatable: true, channel: "coral" },
      ],
      orbs: [
        { id: "orb1", x: 420, y: 550, radius: 22, channel: "coral" },
      ],
      pads: [
        { id: "p1", x: 780, y: 558, w: 86, h: 16, outputChannel: "coral", channel: "coral" },
      ],
      windmills: [
        { id: "w1", x: 970, y: 215, radius: 55, blades: 5, channel: "emerald", isGoal: true, chargeTime: 1.35 },
      ],
      gates: [
        { id: "g1", x: 685, y: 120, w: 34, h: 190, openDx: 0, openDy: -175, triggerChannel: "coral", channel: "coral" },
      ],
      obstacles: [
        // Main rolling floor track
        { id: "o1", kind: "wall", x: 80, y: 574, w: 1040, h: 38, style: "wood" },
        // Left backstop so orb can't roll out left
        { id: "o2", kind: "wall", x: 80, y: 440, w: 34, h: 134, style: "slate" },
        // Grate stop right past the pressure pad: stops orb, lets wind pass!
        { id: "grt1", kind: "grate", x: 874, y: 460, w: 24, h: 114 },
        // Upper divider housing emitter e2
        { id: "o3", kind: "wall", x: 350, y: 115, w: 36, h: 205, style: "slate" },
        { id: "o4", kind: "wall", x: 350, y: 310, w: 369, h: 30, style: "terracotta" },
      ],
      conduits: [
        { points: [[823, 558], [823, 410], [702, 410], [702, 310]], channel: "coral", triggerChannel: "coral" },
      ],
      gears: [
        { id: "gr1", x: 1052, y: 262, radius: 24, teeth: 8, linkedWindmill: "w1", ratio: 1.15, tint: "emerald" },
      ],
      hints: [
        { type: "vane", id: "v1", x: 240, y: 215, angleDeg: 45 },
        { type: "vane", id: "v2", x: 240, y: 540, angleDeg: 45 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 7: Counterflow — Chain booster, damper, gate & twin dynamos
    // ------------------------------------------------------------------
    {
      id: 7,
      title: "Counterflow",
      parTime: 28,
      emitters: [
        { id: "e1", x: 115, y: 185, angleDeg: 0, width: 62, range: 960, strength: 1.08 },
        {
          id: "b1",
          x: 425,
          y: 185,
          angleDeg: 0,
          width: 64,
          range: 920,
          strength: 1.12,
          isBooster: true,
          triggerChannel: "teal",
          channel: "teal",
        },
        { id: "e2", x: 1085, y: 515, angleDeg: 180, width: 64, range: 1040, strength: 1.08 },
      ],
      vanes: [
        { id: "v1", x: 255, y: 185, angleDeg: -5, length: 124, movable: false, rotatable: true, channel: "teal" },
        { id: "v2", x: 860, y: 185, angleDeg: 0, length: 124, movable: true, rotatable: true, channel: "amber" },
        { id: "v3", x: 580, y: 515, angleDeg: 0, length: 124, movable: true, rotatable: true, channel: "emerald" },
      ],
      windmills: [
        { id: "w1", x: 255, y: 465, radius: 52, blades: 4, channel: "teal", isGoal: false, outputChannel: "teal" },
        { id: "w2", x: 860, y: 365, radius: 50, blades: 5, channel: "amber", isGoal: true, chargeTime: 1.5 },
        { id: "w3", x: 580, y: 335, radius: 50, blades: 5, channel: "emerald", isGoal: true, chargeTime: 1.5 },
      ],
      gates: [
        { id: "g1", x: 715, y: 425, w: 34, h: 165, openDx: 0, openDy: -155, triggerChannel: "teal", channel: "teal" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 590, w: 1040, h: 34, style: "wood" },
        // Damper allows booster flow right, blocks reverse air
        { id: "d1", kind: "damper", x: 640, y: 125, w: 32, h: 120, passDir: "right" },
        // Mid separator pillar
        { id: "o2", kind: "wall", x: 400, y: 295, w: 42, h: 295, style: "slate" },
        { id: "o3", kind: "wall", x: 965, y: 115, w: 38, h: 320, style: "terracotta" },
      ],
      conduits: [
        { points: [[255, 465], [345, 465], [345, 185], [425, 185]], channel: "teal", triggerChannel: "teal" },
        { points: [[345, 465], [345, 508], [715, 508]], channel: "teal", triggerChannel: "teal" },
      ],
      gears: [
        { id: "gr1", x: 350, y: 185, radius: 22, teeth: 8, linkedWindmill: "w1", ratio: 1.25, tint: "teal" },
        { id: "gr2", x: 936, y: 365, radius: 22, teeth: 8, linkedWindmill: "w2", ratio: -1.1, tint: "amber" },
      ],
      hints: [
        { type: "vane", id: "v1", x: 255, y: 185, angleDeg: 45 },
        { type: "vane", id: "v2", x: 860, y: 185, angleDeg: 45 },
        { type: "vane", id: "v3", x: 580, y: 515, angleDeg: 45 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 8: Grand Windery — The full Rube-Goldberg workshop finale
    // ------------------------------------------------------------------
    {
      id: 8,
      title: "Grand Windery",
      parTime: 36,
      emitters: [
        { id: "e1", x: 115, y: 552, angleDeg: 0, width: 58, range: 900, strength: 1.15 },
        { id: "e2", x: 115, y: 185, angleDeg: 0, width: 64, range: 1550, strength: 1.1 },
        {
          id: "b1",
          x: 960,
          y: 520,
          angleDeg: -90,
          width: 62,
          range: 900,
          strength: 1.12,
          isBooster: true,
          triggerChannel: "coral",
          channel: "coral",
        },
      ],
      valves: [
        { id: "sw1", x: 145, y: 345, radius: 26, initialOn: false, outputChannel: "violet", channel: "violet" },
      ],
      vanes: [
        { id: "v1", x: 615, y: 245, angleDeg: -10, length: 122, movable: true, rotatable: true, channel: "teal" },
        { id: "v2", x: 615, y: 380, angleDeg: 10, length: 122, movable: true, rotatable: true, channel: "teal" },
        { id: "v3", x: 960, y: 185, angleDeg: 6, length: 122, movable: false, rotatable: true, channel: "amber" },
      ],
      orbs: [
        { id: "orb1", x: 350, y: 556, radius: 22, channel: "coral" },
      ],
      pads: [
        { id: "p1", x: 660, y: 564, w: 86, h: 16, outputChannel: "coral", channel: "coral" },
      ],
      windmills: [
        { id: "w1", x: 805, y: 365, radius: 50, blades: 5, channel: "teal", isGoal: true, chargeTime: 1.55 },
        { id: "w2", x: 1085, y: 185, radius: 48, blades: 5, channel: "amber", isGoal: true, chargeTime: 1.55 },
      ],
      gates: [
        { id: "g0", x: 225, y: 465, w: 30, h: 115, openDx: 0, openDy: -108, triggerChannel: "violet", channel: "violet" },
        { id: "g1", x: 465, y: 105, w: 32, h: 165, openDx: 0, openDy: -150, triggerChannel: "coral", channel: "coral" },
      ],
      obstacles: [
        // Main rolling floor
        { id: "o1", kind: "wall", x: 75, y: 580, w: 1055, h: 36, style: "wood" },
        // Grate catches orb cleanly right on the pressure pad
        { id: "grt1", kind: "grate", x: 752, y: 485, w: 22, h: 95 },
        // One-way damper on upper stream
        { id: "d1", kind: "damper", x: 315, y: 125, w: 30, h: 120, passDir: "right" },
        // Structural framing beams
        { id: "o2", kind: "wall", x: 225, y: 270, w: 30, h: 195, style: "slate" },
        { id: "o3", kind: "wall", x: 465, y: 270, w: 32, h: 165, style: "terracotta" },
        { id: "grt2", kind: "grate", x: 890, y: 395, w: 140, h: 20 },
      ],
      conduits: [
        { points: [[145, 345], [240, 345], [240, 465]], channel: "violet", triggerChannel: "violet" },
        { points: [[703, 564], [703, 520], [960, 520]], channel: "coral", triggerChannel: "coral" },
        { points: [[703, 520], [481, 520], [481, 270]], channel: "coral", triggerChannel: "coral" },
      ],
      gears: [
        { id: "gr1", x: 874, y: 328, radius: 22, teeth: 8, linkedWindmill: "w1", ratio: 1.2, tint: "teal" },
        { id: "gr2", x: 1085, y: 266, radius: 22, teeth: 8, linkedWindmill: "w2", ratio: -1.15, tint: "amber" },
      ],
      hints: [
        { type: "valve", id: "sw1", x: 145, y: 345 },
        { type: "vane", id: "v1", x: 615, y: 185, angleDeg: 45 },
        { type: "vane", id: "v2", x: 615, y: 365, angleDeg: 45 },
        { type: "vane", id: "v3", x: 960, y: 185, angleDeg: -45 },
      ],
    },
  ];
})();
