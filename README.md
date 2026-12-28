# BreezeWorks

BreezeWorks is a single-screen wind-routing puzzle game built with HTML, CSS, and vanilla JavaScript. Aim windmills to route air through machines, deflectors, gates, and moving hazards.

## Run

Open `index.html` in a modern browser. No build step, package installation, or server is required.

## How to play

- Rotate redirecting windmills so their outgoing air reaches the required Dynamo machines.
- Route wind around obstacles; solid walls and closed gates block air, vanes deflect it, and grates let it pass.
- Machines need sufficient wind from the correct direction. Inactive, active, and blocked paths use distinct visual styles.
- Complete levels in order to unlock the next arena. Progress is saved in the browser's local storage.
- Earn points for each activated machine, level completion, and remaining time.

## Controls

| Action | Control |
| --- | --- |
| Aim a windmill | Drag its body or handle |
| Rotate a windmill | Click for 45-degree steps; Shift-click rotates in reverse |
| Fine-tune selected windmill | Mouse wheel, or Q/E and the arrow keys |
| Send a gust | Space or the Gust button |
| Toggle hints | H or the lightbulb button |
| Pause or resume | Escape or the pause button |
| Restart level | R or the restart button |
| Open level selection | L or the levels button |
| Toggle sound | M or the sound button |
| Move between unlocked levels | P/N or the previous/next buttons |

## Levels

1. **First Turn** — redirect wind into one Dynamo.
2. **Deflect & Block** — use a deflector and route around a wall.
3. **Gatekeeper** — operate a relay, damper, grate, and blast gate.
4. **Hazard Circuit** — time two routes around moving and rotating barriers.
5. **The Final Workshop** — coordinate three routes, a valve, gates, and hazards.

The final level displays a special victory screen when all three Dynamos are charged.

## Sound and animation

The game generates its wind ambience and gameplay cues with the browser's Web Audio API; press **Start** to enable audio. Machine activation, blocked wind, controls, gusts, victory, and defeat each have distinct feedback. Use the speaker button or **M** to mute and unmute. Active machines pulse when they start, while blocked paths show animated impact markers.
