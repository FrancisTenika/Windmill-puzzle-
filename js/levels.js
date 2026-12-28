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
    // LEVEL 1: First Turn — Wind direction, solid block & activation threshold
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
          x: 590,
          y: 240,
          radius: 52,
          blades: 5,
          channel: "teal",
          canRedirect: true,
          windAngleDeg: 0, // blocked by terracotta wall -> rotate to 90° (DOWN)
          redirectRange: 640,
        },
        {
          id: "d1",
          x: 590,
          y: 500,
          radius: 54,
          blades: 5,
          channel: "teal",
          isGoal: true,
          intakeDeg: 90,
          chargeTime: 1.25,
        },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 592, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 80, y: 286, w: 100, h: 306, style: "slate" },
        { id: "o3", kind: "wall", x: 830, y: 140, w: 46, h: 452, style: "terracotta" },
      ],
      gears: [
        { id: "gr1", x: 682, y: 538, radius: 28, teeth: 10, linkedWindmill: "d1", ratio: -1.1, tint: "brass" },
        { id: "gr2", x: 500, y: 538, radius: 24, teeth: 8, linkedWindmill: "d1", ratio: 1.25, tint: "teal" },
      ],
      hints: [
        { type: "windmill", id: "w1", x: 590, y: 240, angleDeg: 90 },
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
    // LEVEL 4: Crosswind — Diagonal 45° redirection, valve & dual dynamos
    // ------------------------------------------------------------------
    {
      id: 4,
      title: "Crosswind",
      parTime: 26,
      emitters: [
        { id: "e1", x: 115, y: 195, angleDeg: 0, width: 62, range: 520, strength: 1.1 },
        { id: "e2", x: 1090, y: 510, angleDeg: 180, width: 62, range: 580, strength: 1.1 },
      ],
      valves: [
        { id: "sw1", x: 155, y: 425, radius: 26, initialOn: false, outputChannel: "violet", channel: "violet" },
      ],
      windmills: [
        {
          id: "w1",
          x: 280,
          y: 195,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 0, // rotate to 45° (DOWN-RIGHT) to w2
          redirectRange: 560,
        },
        {
          id: "w2",
          x: 515,
          y: 430,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 90, // rotate to -45° (UP-RIGHT) to d1
          redirectRange: 560,
        },
        {
          id: "w3",
          x: 735,
          y: 510,
          radius: 48,
          blades: 4,
          channel: "emerald",
          canRedirect: true,
          windAngleDeg: 180, // rotate to -45° (UP-RIGHT) to d2
          redirectRange: 560,
        },
        {
          id: "d1",
          x: 735,
          y: 210,
          radius: 50,
          blades: 5,
          channel: "amber",
          isGoal: true,
          intakeDeg: -45,
          chargeTime: 1.45,
        },
        {
          id: "d2",
          x: 960,
          y: 285,
          radius: 50,
          blades: 5,
          channel: "emerald",
          isGoal: true,
          intakeDeg: -45,
          chargeTime: 1.45,
        },
      ],
      gates: [
        { id: "g1", x: 960, y: 445, w: 32, h: 145, openDx: 0, openDy: 140, triggerChannel: "violet", channel: "violet" },
      ],
      obstacles: [
        { id: "o1", kind: "wall", x: 80, y: 592, w: 1040, h: 34, style: "wood" },
        { id: "o2", kind: "wall", x: 465, y: 105, w: 40, h: 185, style: "slate" },
        { id: "o3", kind: "wall", x: 255, y: 445, w: 44, h: 147, style: "terracotta" },
      ],
      conduits: [
        { points: [[155, 425], [155, 558], [918, 558], [918, 518], [960, 518]], channel: "violet", triggerChannel: "violet" },
      ],
      gears: [
        { id: "gr1", x: 810, y: 168, radius: 22, teeth: 8, linkedWindmill: "d1", ratio: 1.1, tint: "amber" },
        { id: "gr2", x: 1036, y: 245, radius: 22, teeth: 8, linkedWindmill: "d2", ratio: -1.1, tint: "emerald" },
      ],
      hints: [
        { type: "valve", id: "sw1", x: 155, y: 425 },
        { type: "windmill", id: "w1", x: 280, y: 195, angleDeg: 45 },
        { type: "windmill", id: "w2", x: 515, y: 430, angleDeg: -45 },
        { type: "windmill", id: "w3", x: 735, y: 510, angleDeg: -45 },
      ],
    },

    // ------------------------------------------------------------------
    // LEVEL 5: Grand Windery — All obstacles, orb, pad, booster & dual dynamos
    // ------------------------------------------------------------------
    {
      id: 5,
      title: "Grand Windery",
      parTime: 34,
      emitters: [
        { id: "e1", x: 115, y: 552, angleDeg: 0, width: 58, range: 900, strength: 1.15 },
        { id: "e2", x: 115, y: 185, angleDeg: 0, width: 64, range: 780, strength: 1.12 },
        {
          id: "b1",
          x: 955,
          y: 520,
          angleDeg: -90,
          width: 62,
          range: 540,
          strength: 1.14,
          isBooster: true,
          triggerChannel: "coral",
          channel: "coral",
        },
      ],
      valves: [
        { id: "sw1", x: 145, y: 345, radius: 26, initialOn: false, outputChannel: "violet", channel: "violet" },
      ],
      vanes: [
        // Fixed angled brass deflector redirects downward breeze RIGHT into Dynamo d1!
        { id: "v1", x: 575, y: 365, angleDeg: 45, length: 126, movable: false, rotatable: false, channel: "teal" },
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
          windAngleDeg: 0, // rotate to 90° (DOWN) onto angled deflector v1 -> RIGHT into d1!
          redirectRange: 900,
        },
        {
          id: "w2",
          x: 955,
          y: 185,
          radius: 48,
          blades: 4,
          channel: "amber",
          canRedirect: true,
          windAngleDeg: 180, // rotate to 0° (RIGHT) into d2!
          redirectRange: 400,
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
          chargeTime: 1.45,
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
          chargeTime: 1.45,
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
        { type: "windmill", id: "w2", x: 955, y: 185, angleDeg: 0 },
      ],
    },
  ];
})();
