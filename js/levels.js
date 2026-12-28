(function () {
  "use strict";

  const BW = (window.BW = window.BW || {});

  // 5 tightly designed, single-screen levels built around one consistent physics system (BW.PHYSICS):
  //   - Wind direction & strength travel from emitters and rotating windmills across the arena.
  //   - Solid walls & closed gates BLOCK wind.
  //   - Angled brass deflector vanes REDIRECT wind specularly (94% strength kept).
  //   - Brass grates PASS wind (94% strength kept) while blocking rolling brass orbs.
  //   - One-way dampers PASS wind along `passDir` (96% strength kept) and BLOCK reverse wind.
  //   - Machines activate ONLY after receiving sufficient wind strength (>= MIN_POWER_THRESHOLD)
  //     and matching any directional intake funnel (`intakeDeg`).

  BW.LEVELS = [
    // ------------------------------------------------------------------
    // LEVEL 1: First Turn — Open tutorial arena (1 windmill, 1 machine)
    // ------------------------------------------------------------------
    {
      id: 1,
      title: "First Turn",
      parTime: 12,
      isTutorial: true,
      objectiveText: "Goal: Redirect wind into the Dynamo to activate it",
      emitters: [
        { id: "e1", x: 175, y: 250, angleDeg: 0, width: 66, range: 900, strength: 1.08 },
      ],
      windmills: [
        {
          id: "w1",
          x: 600,
          y: 250,
          radius: 54,
          blades: 5,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: 0, // starts pointing RIGHT — 2 clicks or drag down to 90°!
          redirectRange: 640,
        },
        {
          id: "d1",
          x: 600,
          y: 505,
          radius: 56,
          blades: 5,
          channel: "teal",
          isGoal: true,
          intakeDeg: 90,
          chargeTime: 1.2,
        },
      ],
      obstacles: [
        // Open sunlit tutorial floor — zero clutter, no blocking walls!
        { id: "o1", kind: "wall", x: 90, y: 594, w: 1020, h: 30, style: "wood" },
      ],
      gears: [
        { id: "gr1", x: 696, y: 540, radius: 26, teeth: 10, linkedWindmill: "d1", ratio: -1.1, tint: "brass" },
        { id: "gr2", x: 504, y: 540, radius: 24, teeth: 8, linkedWindmill: "d1", ratio: 1.25, tint: "teal" },
      ],
      hints: [
        { type: "windmill", id: "w1", x: 600, y: 250, angleDeg: 90 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 2: Deflect & Block — Fixed angled deflector redirects over wall
    // ------------------------------------------------------------------
    {
      id: 2,
      title: "Deflect & Block",
      parTime: 16,
      emitters: [
        { id: "e1", x: 125, y: 495, angleDeg: 0, width: 64, range: 640, strength: 1.08 },
      ],
      vanes: [
        // Fixed angled brass deflector redirects UP wind -> RIGHT over the central wall!
        { id: "v1", x: 295, y: 190, angleDeg: -45, length: 132, movable: false, rotatable: false, channel: "amber" },
      ],
      windmills: [
        {
          id: "w1",
          x: 295,
          y: 495,
          radius: 50,
          blades: 4,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: 0, // blocked by central wall -> rotate to -90° (UP) into deflector v1
          redirectRange: 1400,
        },
        {
          id: "w2",
          x: 905,
          y: 190,
          radius: 50,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 180, // rotate to 90° (DOWN) into dynamo d1
          redirectRange: 640,
        },
        {
          id: "d1",
          x: 905,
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
        { id: "gr1", x: 995, y: 536, radius: 28, teeth: 10, linkedWindmill: "d1", ratio: 1.0, tint: "brass" },
      ],
      hints: [
        { type: "windmill", id: "w1", x: 295, y: 495, angleDeg: -90 },
        { type: "windmill", id: "w2", x: 905, y: 190, angleDeg: 90 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 3: Gatekeeper — Damper, grate, relay threshold & blast gate
    // ------------------------------------------------------------------
    {
      id: 3,
      title: "Gatekeeper",
      parTime: 22,
      emitters: [
        { id: "e1", x: 120, y: 490, angleDeg: 0, width: 62, range: 640, strength: 1.08 },
        { id: "e2", x: 120, y: 210, angleDeg: 0, width: 64, range: 1120, strength: 1.1 },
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
          windAngleDeg: -90, // rotate to 0° (RIGHT) to activate relay w_rel
          redirectRange: 520,
        },
        {
          id: "w_rel",
          x: 520,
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
          x: 925,
          y: 210,
          radius: 50,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: -45, // rotate to 90° (DOWN) into dynamo d1
          redirectRange: 540,
        },
        {
          id: "d1",
          x: 925,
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
        { id: "g1", x: 635, y: 115, w: 34, h: 195, openDx: 0, openDy: -180, triggerChannel: "teal", channel: "teal" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 592, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 80, y: 310, w: 589, h: 34, style: "slate" },
        { id: "o3", kind: "wall", x: 635, y: 310, w: 34, h: 282, style: "slate" },
        // One-way damper passes rightward wind; blocks reverse flow
        { id: "dmp1", kind: "damper", x: 350, y: 150, w: 30, h: 120, passDir: "right" },
        // Brass grate allows wind through with light drag
        { id: "grt1", kind: "grate", x: 755, y: 130, w: 24, h: 160 },
      ],
      conduits: [
        { points: [[520, 490], [592, 490], [592, 212], [635, 212]], channel: "teal", triggerChannel: "teal" },
      ],
      gears: [
        { id: "gr1", x: 600, y: 132, radius: 22, teeth: 8, linkedWindmill: "w_rel", ratio: 1.4, tint: "teal" },
        { id: "gr2", x: 1012, y: 530, radius: 28, teeth: 10, linkedWindmill: "d1", ratio: 1.0, tint: "amber" },
      ],
      hints: [
        { type: "windmill", id: "w1", x: 295, y: 490, angleDeg: 0 },
        { type: "windmill", id: "w2", x: 925, y: 210, angleDeg: 90 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 4: Hazard Circuit — Moving barriers, rotating barriers & timed routes
    // ------------------------------------------------------------------
    {
      id: 4,
      title: "Hazard Circuit",
      parTime: 34,
      timeLimit: 50,
      objectiveText: "Goal: Activate both dynamos before the 50-second clock expires",
      emitters: [
        { id: "e1", x: 115, y: 175, angleDeg: 0, width: 64, range: 760, strength: 1.12 },
        { id: "e2", x: 115, y: 500, angleDeg: 0, width: 64, range: 760, strength: 1.12 },
      ],
      vanes: [
        { id: "v1", x: 615, y: 240, angleDeg: 45, length: 118, movable: false, rotatable: false, channel: "amber" },
        { id: "v2", x: 615, y: 440, angleDeg: -45, length: 118, movable: false, rotatable: false, channel: "emerald" },
      ],
      windmills: [
        {
          id: "w1",
          x: 310,
          y: 175,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 0, // route right to w2 through the timed barrier gap
          redirectRange: 500,
        },
        {
          id: "w2",
          x: 820,
          y: 175,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 180,
          redirectRange: 420,
        },
        {
          id: "w3",
          x: 310,
          y: 500,
          radius: 48,
          blades: 4,
          channel: "emerald",
          canRedirect: true,
          windAngleDeg: 0,
          redirectRange: 500,
        },
        {
          id: "w4",
          x: 820,
          y: 500,
          radius: 48,
          blades: 4,
          channel: "emerald",
          canRedirect: true,
          windAngleDeg: 180,
          redirectRange: 420,
        },
        {
          id: "d1",
          x: 1010,
          y: 175,
          radius: 50,
          blades: 5,
          channel: "amber",
          isGoal: true,
          intakeDeg: 0,
          chargeTime: 1.45,
        },
        {
          id: "d2",
          x: 1010,
          y: 500,
          radius: 50,
          blades: 5,
          channel: "emerald",
          isGoal: true,
          intakeDeg: 0,
          chargeTime: 1.45,
        },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 592, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 455, y: 260, w: 290, h: 34, style: "slate" },
        { id: "o3", kind: "wall", x: 455, y: 380, w: 290, h: 34, style: "terracotta" },
        { id: "m1", kind: "moving", x: 450, y: 120, w: 34, h: 115, moveDx: 0, moveDy: 125, period: 3.8, phase: 0.2 },
        { id: "m2", kind: "moving", x: 710, y: 430, w: 34, h: 115, moveDx: 0, moveDy: -125, period: 4.2, phase: 1.4 },
        { id: "r1", kind: "rotating", x: 615, y: 330, w: 0, h: 0, length: 230, pivotRadius: 42, angleDeg: 18, angularSpeedDeg: 38, period: 1 },
        { id: "h1", kind: "hazard", x: 920, y: 330, radius: 58, moveDx: 0, moveDy: 85, period: 4.8, phase: 0.8 },
      ],
      gears: [
        { id: "gr1", x: 1010, y: 258, radius: 22, teeth: 8, linkedWindmill: "d1", ratio: 1.1, tint: "amber" },
        { id: "gr2", x: 1010, y: 548, radius: 22, teeth: 8, linkedWindmill: "d2", ratio: -1.1, tint: "emerald" },
      ],
      hints: [
        { type: "windmill", id: "w1", x: 310, y: 175, angleDeg: 0 },
        { type: "windmill", id: "w2", x: 820, y: 175, angleDeg: 0 },
        { type: "windmill", id: "w3", x: 310, y: 500, angleDeg: 0 },
        { type: "windmill", id: "w4", x: 820, y: 500, angleDeg: 0 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 5: The Final Workshop — All systems, hazards & three dynamos
    // ------------------------------------------------------------------
    {
      id: 5,
      title: "The Final Workshop",
      parTime: 46,
      timeLimit: 65,
      objectiveText: "Goal: Route the correct wind into all three Dynamo machines",
      emitters: [
        { id: "e1", x: 115, y: 155, angleDeg: 0, width: 64, range: 920, strength: 1.14 },
        { id: "e2", x: 115, y: 520, angleDeg: 0, width: 64, range: 960, strength: 1.12 },
        { id: "e3", x: 1085, y: 335, angleDeg: 180, width: 62, range: 760, strength: 1.1 },
      ],
      valves: [
        { id: "sw1", x: 390, y: 335, radius: 26, initialOn: false, outputChannel: "violet", channel: "violet" },
      ],
      vanes: [
        { id: "v1", x: 555, y: 240, angleDeg: 45, length: 126, movable: false, rotatable: false, channel: "teal" },
        { id: "v2", x: 555, y: 440, angleDeg: -45, length: 126, movable: false, rotatable: false, channel: "amber" },
      ],
      windmills: [
        { id: "w1", x: 300, y: 155, radius: 48, blades: 5, channel: "teal", canRedirect: true, windAngleDeg: 45, redirectRange: 430 },
        { id: "w2", x: 735, y: 155, radius: 48, blades: 5, channel: "teal", canRedirect: true, windAngleDeg: 180, redirectRange: 430 },
        { id: "w3", x: 300, y: 520, radius: 48, blades: 4, channel: "amber", canRedirect: true, windAngleDeg: -45, redirectRange: 430 },
        { id: "w4", x: 735, y: 520, radius: 48, blades: 4, channel: "amber", canRedirect: true, windAngleDeg: 180, redirectRange: 430 },
        { id: "w5", x: 925, y: 335, radius: 48, blades: 5, channel: "emerald", canRedirect: true, windAngleDeg: 180, redirectRange: 380 },
        {
          id: "d1", x: 735, y: 330, radius: 54, blades: 5, channel: "teal", isGoal: true,
          threshold: 0.48, intakeDeg: 180, intakeToleranceDeg: 38, chargeTime: 1.55,
        },
        {
          id: "d2", x: 925, y: 520, radius: 54, blades: 5, channel: "amber", isGoal: true,
          threshold: 0.62, intakeDeg: 0, intakeToleranceDeg: 38, chargeTime: 1.75,
        },
        {
          id: "d3", x: 925, y: 155, radius: 56, blades: 6, channel: "emerald", isGoal: true,
          threshold: 0.78, intakeDeg: 0, intakeToleranceDeg: 34, chargeTime: 2.05,
        },
      ],
      gates: [
        { id: "g1", x: 820, y: 250, w: 34, h: 155, openDx: 0, openDy: -270, triggerChannel: "violet", channel: "violet" },
        { id: "g2", x: 820, y: 405, w: 34, h: 115, openDx: 0, openDy: 145, triggerChannel: "emerald", channel: "emerald" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 75, y: 592, w: 1050, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 455, y: 250, w: 34, h: 240, style: "slate" },
        { id: "o3", kind: "wall", x: 610, y: 250, w: 34, h: 150, style: "terracotta" },
        { id: "o4", kind: "wall", x: 610, y: 440, w: 34, h: 45, style: "slate" },
        { id: "dmp1", kind: "damper", x: 510, y: 105, w: 30, h: 100, passDir: "right" },
        { id: "grt1", kind: "grate", x: 790, y: 105, w: 24, h: 100 },
        { id: "grt2", kind: "grate", x: 790, y: 550, w: 24, h: 42 },
        { id: "m1", kind: "moving", x: 455, y: 100, w: 34, h: 145, moveDx: 0, moveDy: 150, period: 4.2, phase: 0.4 },
        { id: "m2", kind: "moving", x: 680, y: 430, w: 34, h: 130, moveDx: 0, moveDy: -130, period: 3.8, phase: 1.8 },
        { id: "r1", kind: "rotating", x: 735, y: 335, length: 220, pivotRadius: 44, angleDeg: 12, angularSpeedDeg: 32, period: 1 },
        { id: "h1", kind: "hazard", x: 1035, y: 335, radius: 52, moveDx: 0, moveDy: 110, period: 5.2, phase: 1.1 },
      ],
      conduits: [
        { points: [[390, 335], [390, 580], [820, 580], [820, 520]], channel: "violet", triggerChannel: "violet" },
        { points: [[925, 335], [925, 250], [820, 250]], channel: "emerald", triggerChannel: "emerald" },
      ],
      gears: [
        { id: "gr1", x: 735, y: 405, radius: 24, teeth: 9, linkedWindmill: "d1", ratio: 1.25, tint: "teal" },
        { id: "gr2", x: 925, y: 548, radius: 24, teeth: 9, linkedWindmill: "d2", ratio: -1.2, tint: "amber" },
        { id: "gr3", x: 925, y: 92, radius: 26, teeth: 10, linkedWindmill: "d3", ratio: 1.35, tint: "emerald" },
      ],
      hints: [
        { type: "valve", id: "sw1", x: 390, y: 335 },
        { type: "windmill", id: "w1", x: 300, y: 155, angleDeg: 0 },
        { type: "windmill", id: "w2", x: 735, y: 155, angleDeg: 0 },
        { type: "windmill", id: "w3", x: 300, y: 520, angleDeg: 0 },
        { type: "windmill", id: "w4", x: 735, y: 520, angleDeg: 0 },
        { type: "windmill", id: "w5", x: 925, y: 335, angleDeg: 180 },
      ],
    },
  ];
})();
