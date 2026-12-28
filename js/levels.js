(function () {
  "use strict";

  const BW = (window.BW = window.BW || {});

  // All coordinates are in the 1200 x 700 virtual world.
  // Angles: 0 = right, 90 = down, 180 = left, -90 = up, 45 = down-right, -45 = up-right.
  //
  // CORE MECHANIC: Rotating Redirector Windmills!
  //   Windmills with `canRedirect: true` catch incoming wind and emit a fresh directional
  //   wind stream along their `windAngleDeg`. Players click (step +45°) or drag the
  //   windmill / brass knob to aim the wind!
  //
  // DIRECTIONAL DYNAMOS:
  //   Goal windmills with `intakeDeg` ONLY charge when incoming wind travels in that
  //   direction (±tolerance) along an unobstructed path.

  BW.LEVELS = [
    // ------------------------------------------------------------------
    // LEVEL 1: First Turn — Rotate one windmill to redirect wind down
    // ------------------------------------------------------------------
    {
      id: 1,
      title: "First Turn",
      parTime: 10,
      emitters: [
        { id: "e1", x: 145, y: 240, angleDeg: 0, width: 64, range: 900, strength: 1.05 },
      ],
      windmills: [
        {
          id: "w1",
          x: 600,
          y: 240,
          radius: 52,
          blades: 5,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: 0, // starts pointing into the right wall
          redirectRange: 640,
        },
        {
          id: "d1",
          x: 600,
          y: 505,
          radius: 54,
          blades: 5,
          channel: "teal",
          isGoal: true,
          intakeDeg: 90, // must receive wind travelling DOWN
          chargeTime: 1.25,
        },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 592, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 80, y: 286, w: 100, h: 306, style: "slate" },
        { id: "o3", kind: "wall", x: 830, y: 140, w: 46, h: 452, style: "terracotta" },
      ],
      gears: [
        { id: "gr1", x: 690, y: 540, radius: 28, teeth: 10, linkedWindmill: "d1", ratio: -1.1, tint: "brass" },
        { id: "gr2", x: 510, y: 540, radius: 24, teeth: 8, linkedWindmill: "d1", ratio: 1.25, tint: "teal" },
      ],
      hints: [
        { type: "windmill", id: "w1", x: 600, y: 240, angleDeg: 90 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 2: Twin Turns — Chain 3 windmills up and over a central wall
    // ------------------------------------------------------------------
    {
      id: 2,
      title: "Twin Turns",
      parTime: 16,
      emitters: [
        { id: "e1", x: 125, y: 495, angleDeg: 0, width: 64, range: 640, strength: 1.06 },
      ],
      windmills: [
        {
          id: "w1",
          x: 305,
          y: 495,
          radius: 50,
          blades: 4,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: 0, // blocked by central wall -> turn to -90 (UP)
          redirectRange: 620,
        },
        {
          id: "w2",
          x: 305,
          y: 195,
          radius: 50,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 180, // turn to 0 (RIGHT)
          redirectRange: 760,
        },
        {
          id: "w3",
          x: 910,
          y: 195,
          radius: 50,
          blades: 4,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: 0, // turn to 90 (DOWN)
          redirectRange: 620,
        },
        {
          id: "d1",
          x: 910,
          y: 490,
          radius: 54,
          blades: 5,
          channel: "teal",
          isGoal: true,
          intakeDeg: 90,
          chargeTime: 1.3,
        },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 592, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 555, y: 290, w: 54, h: 302, style: "slate" },
        { id: "o3", kind: "wall", x: 609, y: 452, w: 130, h: 30, style: "terracotta" },
      ],
      gears: [
        { id: "gr1", x: 998, y: 536, radius: 28, teeth: 10, linkedWindmill: "d1", ratio: 1.0, tint: "brass" },
      ],
      hints: [
        { type: "windmill", id: "w1", x: 305, y: 495, angleDeg: -90 },
        { type: "windmill", id: "w2", x: 305, y: 195, angleDeg: 0 },
        { type: "windmill", id: "w3", x: 910, y: 195, angleDeg: 90 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 3: Around the Tower — Loop wind clockwise through a damper & grate
    // ------------------------------------------------------------------
    {
      id: 3,
      title: "Around the Tower",
      parTime: 22,
      emitters: [
        { id: "e1", x: 118, y: 340, angleDeg: 0, width: 62, range: 520, strength: 1.08 },
      ],
      windmills: [
        {
          id: "w1",
          x: 280,
          y: 340,
          radius: 48,
          blades: 4,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: 0, // blocked by tower -> turn to -90 (UP)
          redirectRange: 480,
        },
        {
          id: "w2",
          x: 280,
          y: 155,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 90, // turn to 0 (RIGHT) through damper
          redirectRange: 800,
        },
        {
          id: "w3",
          x: 915,
          y: 155,
          radius: 48,
          blades: 4,
          channel: "coral",
          canRedirect: true,
          windAngleDeg: 0, // turn to 90 (DOWN) through grate
          redirectRange: 540,
        },
        {
          id: "w4",
          x: 915,
          y: 495,
          radius: 48,
          blades: 4,
          channel: "emerald",
          canRedirect: true,
          windAngleDeg: 90, // turn to 180 (LEFT) into dynamo intake!
          redirectRange: 540,
        },
        {
          id: "d1",
          x: 600,
          y: 495,
          radius: 52,
          blades: 5,
          channel: "emerald",
          isGoal: true,
          intakeDeg: 180, // wind MUST travel LEFT into right-side mouth!
          chargeTime: 1.35,
        },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 592, w: 1040, h: 34, style: "wood" },
        // Central tower
        { id: "o2", kind: "wall", x: 475, y: 245, w: 250, h: 165, style: "slate" },
        // One-way damper passes rightward wind effortlessly
        { id: "dmp1", kind: "damper", x: 585, y: 95, w: 30, h: 120, passDir: "right" },
        // Grate lets downward breeze whistle right through
        { id: "grt1", kind: "grate", x: 845, y: 278, w: 140, h: 22 },
      ],
      gears: [
        { id: "gr1", x: 600, y: 328, radius: 42, teeth: 12, linkedWindmill: "d1", ratio: -0.9, tint: "brass" },
      ],
      hints: [
        { type: "windmill", id: "w1", x: 280, y: 340, angleDeg: -90 },
        { type: "windmill", id: "w2", x: 280, y: 155, angleDeg: 0 },
        { type: "windmill", id: "w3", x: 915, y: 155, angleDeg: 90 },
        { type: "windmill", id: "w4", x: 915, y: 495, angleDeg: 180 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 4: Gatekeeper — Redirect lower wind to open the upper gate
    // ------------------------------------------------------------------
    {
      id: 4,
      title: "Gatekeeper",
      parTime: 22,
      emitters: [
        { id: "e1", x: 120, y: 490, angleDeg: 0, width: 62, range: 640, strength: 1.06 },
        { id: "e2", x: 120, y: 210, angleDeg: 0, width: 64, range: 980, strength: 1.08 },
      ],
      windmills: [
        {
          id: "w1",
          x: 295,
          y: 490,
          radius: 48,
          blades: 4,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: -90, // turn to 0 (RIGHT) to spin relay w_rel!
          redirectRange: 520,
        },
        {
          id: "w_rel",
          x: 525,
          y: 490,
          radius: 48,
          blades: 4,
          channel: "teal",
          canRedirect: false,
          outputChannel: "teal",
          intakeDeg: 0,
        },
        {
          id: "w2",
          x: 900,
          y: 210,
          radius: 50,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: -45, // turn to 90 (DOWN) to charge dynamo!
          redirectRange: 540,
        },
        {
          id: "d1",
          x: 900,
          y: 490,
          radius: 54,
          blades: 5,
          channel: "amber",
          isGoal: true,
          intakeDeg: 90,
          chargeTime: 1.35,
        },
      ],
      gates: [
        { id: "g1", x: 645, y: 115, w: 34, h: 195, openDx: 0, openDy: -180, triggerChannel: "teal", channel: "teal" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 592, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 80, y: 310, w: 599, h: 34, style: "slate" },
        { id: "o3", kind: "wall", x: 645, y: 310, w: 34, h: 282, style: "slate" },
      ],
      conduits: [
        { points: [[525, 490], [600, 490], [600, 212], [645, 212]], channel: "teal", triggerChannel: "teal" },
      ],
      gears: [
        { id: "gr1", x: 610, y: 132, radius: 22, teeth: 8, linkedWindmill: "w_rel", ratio: 1.4, tint: "teal" },
        { id: "gr2", x: 988, y: 530, radius: 28, teeth: 10, linkedWindmill: "d1", ratio: 1.0, tint: "amber" },
      ],
      hints: [
        { type: "windmill", id: "w1", x: 295, y: 490, angleDeg: 0 },
        { type: "windmill", id: "w2", x: 900, y: 210, angleDeg: 90 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 5: Split & Switch — Valve, damper, grate & twin dynamos
    // ------------------------------------------------------------------
    {
      id: 5,
      title: "Split & Switch",
      parTime: 26,
      emitters: [
        { id: "e1", x: 115, y: 200, angleDeg: 0, width: 64, range: 820, strength: 1.08 },
        { id: "e2", x: 115, y: 495, angleDeg: 0, width: 64, range: 820, strength: 1.08 },
      ],
      valves: [
        { id: "sw1", x: 240, y: 350, radius: 26, initialOn: false, outputChannel: "violet", channel: "violet" },
      ],
      windmills: [
        {
          id: "w1",
          x: 700,
          y: 200,
          radius: 48,
          blades: 4,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: -90, // turn to 0 (RIGHT) into D1
          redirectRange: 480,
        },
        {
          id: "w2",
          x: 645,
          y: 495,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 0, // blocked by wall -> turn to -90 (UP)
          redirectRange: 380,
        },
        {
          id: "w3",
          x: 645,
          y: 350,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 180, // turn to 0 (RIGHT) into D2
          redirectRange: 540,
        },
        {
          id: "d1",
          x: 990,
          y: 200,
          radius: 50,
          blades: 5,
          channel: "teal",
          isGoal: true,
          intakeDeg: 0,
          chargeTime: 1.4,
        },
        {
          id: "d2",
          x: 990,
          y: 350,
          radius: 50,
          blades: 5,
          channel: "amber",
          isGoal: true,
          intakeDeg: 0,
          chargeTime: 1.4,
        },
      ],
      gates: [
        { id: "g1", x: 405, y: 115, w: 32, h: 170, openDx: 0, openDy: -155, triggerChannel: "violet", channel: "violet" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 592, w: 1040, h: 34, style: "wood" },
        { id: "dmp1", kind: "damper", x: 525, y: 140, w: 30, h: 120, passDir: "right" },
        { id: "grt1", kind: "grate", x: 455, y: 340, w: 26, h: 252 },
        { id: "o2", kind: "wall", x: 830, y: 415, w: 42, h: 177, style: "terracotta" },
        { id: "o3", kind: "wall", x: 405, y: 285, w: 32, h: 24, style: "slate" },
      ],
      conduits: [
        { points: [[240, 350], [335, 350], [335, 200], [405, 200]], channel: "violet", triggerChannel: "violet" },
      ],
      gears: [
        { id: "gr1", x: 1068, y: 240, radius: 22, teeth: 8, linkedWindmill: "d1", ratio: 1.1, tint: "teal" },
        { id: "gr2", x: 1068, y: 390, radius: 22, teeth: 8, linkedWindmill: "d2", ratio: -1.1, tint: "amber" },
      ],
      hints: [
        { type: "valve", id: "sw1", x: 240, y: 350 },
        { type: "windmill", id: "w1", x: 700, y: 200, angleDeg: 0 },
        { type: "windmill", id: "w2", x: 645, y: 495, angleDeg: -90 },
        { type: "windmill", id: "w3", x: 645, y: 350, angleDeg: 0 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 6: Wind & Stone — Redirect wind to roll a brass orb onto a pad
    // ------------------------------------------------------------------
    {
      id: 6,
      title: "Wind & Stone",
      parTime: 28,
      emitters: [
        { id: "e1", x: 118, y: 210, angleDeg: 0, width: 62, range: 520, strength: 1.08 },
        { id: "e2", x: 425, y: 210, angleDeg: 0, width: 64, range: 780, strength: 1.08 },
      ],
      windmills: [
        {
          id: "w1",
          x: 265,
          y: 210,
          radius: 46,
          blades: 4,
          channel: "coral",
          canRedirect: true,
          windAngleDeg: 0, // blocked by wall -> turn to 90 (DOWN)
          redirectRange: 520,
        },
        {
          id: "w2",
          x: 265,
          y: 524,
          radius: 44,
          blades: 4,
          channel: "coral",
          canRedirect: true,
          windAngleDeg: 180, // turn to 0 (RIGHT) to push orb!
          redirectWidth: 58,
          redirectRange: 800,
          redirectStrength: 1.15,
        },
        {
          id: "w3",
          x: 960,
          y: 210,
          radius: 50,
          blades: 4,
          channel: "emerald",
          canRedirect: true,
          windAngleDeg: 180, // turn to 90 (DOWN) into dynamo!
          redirectRange: 520,
        },
        {
          id: "d1",
          x: 960,
          y: 482,
          radius: 52,
          blades: 5,
          channel: "emerald",
          isGoal: true,
          intakeDeg: 90,
          chargeTime: 1.35,
        },
      ],
      orbs: [
        { id: "orb1", x: 430, y: 550, radius: 22, channel: "coral" },
      ],
      pads: [
        { id: "p1", x: 780, y: 558, w: 86, h: 16, outputChannel: "coral", channel: "coral" },
      ],
      gates: [
        { id: "g1", x: 660, y: 115, w: 34, h: 195, openDx: 0, openDy: -180, triggerChannel: "coral", channel: "coral" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 574, w: 1040, h: 38, style: "wood" },
        { id: "o2", kind: "wall", x: 80, y: 440, w: 34, h: 134, style: "slate" },
        { id: "grt1", kind: "grate", x: 874, y: 460, w: 24, h: 114 },
        { id: "o3", kind: "wall", x: 355, y: 115, w: 36, h: 205, style: "slate" },
        { id: "o4", kind: "wall", x: 355, y: 310, w: 339, h: 30, style: "terracotta" },
      ],
      conduits: [
        { points: [[823, 558], [823, 410], [677, 410], [677, 310]], channel: "coral", triggerChannel: "coral" },
      ],
      gears: [
        { id: "gr1", x: 1046, y: 525, radius: 24, teeth: 8, linkedWindmill: "d1", ratio: 1.15, tint: "emerald" },
      ],
      hints: [
        { type: "windmill", id: "w1", x: 265, y: 210, angleDeg: 90 },
        { type: "windmill", id: "w2", x: 265, y: 524, angleDeg: 0 },
        { type: "windmill", id: "w3", x: 960, y: 210, angleDeg: 90 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 7: Crosswind — Diagonal 45° windmill redirection & dual dynamos
    // ------------------------------------------------------------------
    {
      id: 7,
      title: "Crosswind",
      parTime: 30,
      emitters: [
        { id: "e1", x: 115, y: 195, angleDeg: 0, width: 62, range: 520, strength: 1.08 },
        { id: "e2", x: 1090, y: 510, angleDeg: 180, width: 62, range: 580, strength: 1.08 },
      ],
      valves: [
        { id: "sw1", x: 155, y: 425, radius: 26, initialOn: false, outputChannel: "violet", channel: "violet" },
      ],
      windmills: [
        {
          id: "w1",
          x: 285,
          y: 195,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 0, // aim 45° diagonal down-right to w2!
          redirectRange: 540,
        },
        {
          id: "w2",
          x: 520,
          y: 430,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 90, // aim -45° diagonal up-right to D1!
          redirectRange: 540,
        },
        {
          id: "w3",
          x: 740,
          y: 510,
          radius: 48,
          blades: 4,
          channel: "emerald",
          canRedirect: true,
          windAngleDeg: 180, // aim -45° diagonal up-right to D2!
          redirectRange: 560,
        },
        {
          id: "d1",
          x: 740,
          y: 210,
          radius: 50,
          blades: 5,
          channel: "amber",
          isGoal: true,
          intakeDeg: -45, // must receive UP-RIGHT diagonal wind!
          chargeTime: 1.45,
        },
        {
          id: "d2",
          x: 965,
          y: 285,
          radius: 50,
          blades: 5,
          channel: "emerald",
          isGoal: true,
          intakeDeg: -45, // must receive UP-RIGHT diagonal wind!
          chargeTime: 1.45,
        },
      ],
      gates: [
        { id: "g1", x: 960, y: 445, w: 32, h: 145, openDx: 0, openDy: 140, triggerChannel: "violet", channel: "violet" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 592, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 470, y: 105, w: 40, h: 185, style: "slate" },
        { id: "o3", kind: "wall", x: 255, y: 445, w: 44, h: 147, style: "terracotta" },
      ],
      conduits: [
        { points: [[155, 425], [155, 558], [918, 558], [918, 518], [960, 518]], channel: "violet", triggerChannel: "violet" },
      ],
      gears: [
        { id: "gr1", x: 814, y: 168, radius: 22, teeth: 8, linkedWindmill: "d1", ratio: 1.1, tint: "amber" },
        { id: "gr2", x: 1040, y: 245, radius: 22, teeth: 8, linkedWindmill: "d2", ratio: -1.1, tint: "emerald" },
      ],
      hints: [
        { type: "valve", id: "sw1", x: 155, y: 425 },
        { type: "windmill", id: "w1", x: 285, y: 195, angleDeg: 45 },
        { type: "windmill", id: "w2", x: 520, y: 430, angleDeg: -45 },
        { type: "windmill", id: "w3", x: 740, y: 510, angleDeg: -45 },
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
        { id: "e2", x: 115, y: 185, angleDeg: 0, width: 64, range: 760, strength: 1.1 },
        {
          id: "b1",
          x: 955,
          y: 520,
          angleDeg: -90,
          width: 62,
          range: 520,
          strength: 1.14,
          isBooster: true,
          triggerChannel: "coral",
          channel: "coral",
        },
      ],
      valves: [
        { id: "sw1", x: 145, y: 345, radius: 26, initialOn: false, outputChannel: "violet", channel: "violet" },
      ],
      windmills: [
        {
          id: "w1",
          x: 575,
          y: 185,
          radius: 48,
          blades: 4,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: 0, // turn to 90 (DOWN) to w2!
          redirectRange: 440,
        },
        {
          id: "w2",
          x: 575,
          y: 365,
          radius: 48,
          blades: 4,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: -90, // turn to 0 (RIGHT) into D1!
          redirectRange: 420,
        },
        {
          id: "w3",
          x: 955,
          y: 185,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 180, // turn to 0 (RIGHT) into D2!
          redirectRange: 380,
        },
        {
          id: "d1",
          x: 780,
          y: 365,
          radius: 50,
          blades: 5,
          channel: "teal",
          isGoal: true,
          intakeDeg: 0,
          chargeTime: 1.5,
        },
        {
          id: "d2",
          x: 1090,
          y: 185,
          radius: 48,
          blades: 5,
          channel: "amber",
          isGoal: true,
          intakeDeg: 0,
          chargeTime: 1.5,
        },
      ],
      orbs: [
        { id: "orb1", x: 350, y: 556, radius: 22, channel: "coral" },
      ],
      pads: [
        { id: "p1", x: 655, y: 564, w: 86, h: 16, outputChannel: "coral", channel: "coral" },
      ],
      gates: [
        { id: "g0", x: 225, y: 465, w: 30, h: 115, openDx: 0, openDy: -108, triggerChannel: "violet", channel: "violet" },
        { id: "g1", x: 425, y: 105, w: 32, h: 165, openDx: 0, openDy: -150, triggerChannel: "coral", channel: "coral" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 75, y: 580, w: 1055, h: 36, style: "wood" },
        { id: "grt1", kind: "grate", x: 748, y: 485, w: 22, h: 95 },
        { id: "dmp1", kind: "damper", x: 295, y: 125, w: 30, h: 120, passDir: "right" },
        { id: "o2", kind: "wall", x: 225, y: 270, w: 30, h: 195, style: "slate" },
        { id: "o3", kind: "wall", x: 425, y: 270, w: 32, h: 165, style: "terracotta" },
        { id: "grt2", kind: "grate", x: 885, y: 395, w: 140, h: 20 },
      ],
      conduits: [
        { points: [[145, 345], [240, 345], [240, 465]], channel: "violet", triggerChannel: "violet" },
        { points: [[698, 564], [698, 520], [955, 520]], channel: "coral", triggerChannel: "coral" },
        { points: [[698, 520], [441, 520], [441, 270]], channel: "coral", triggerChannel: "coral" },
      ],
      gears: [
        { id: "gr1", x: 856, y: 320, radius: 22, teeth: 8, linkedWindmill: "d1", ratio: 1.2, tint: "teal" },
        { id: "gr2", x: 1090, y: 268, radius: 22, teeth: 8, linkedWindmill: "d2", ratio: -1.15, tint: "amber" },
      ],
      hints: [
        { type: "valve", id: "sw1", x: 145, y: 345 },
        { type: "windmill", id: "w1", x: 575, y: 185, angleDeg: 90 },
        { type: "windmill", id: "w2", x: 575, y: 365, angleDeg: 0 },
        { type: "windmill", id: "w3", x: 955, y: 185, angleDeg: 0 },
      ],
    },
  ];
})();
