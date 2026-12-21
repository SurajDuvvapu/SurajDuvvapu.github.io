# Animation fix notes: crimping contact and automation motion

Both scenes are still procedural Three.js models driven by scroll (`assets/js/scenes/crimp.js` and `assets/js/scenes/automation.js`). The page copy, the story beats, the camera style and the reduced-motion fallback are unchanged. Each scene's `apply()` remains a pure function of scroll progress, so reverse scrolling and fast jumps land on exactly the same frame as slow forward scrolling.

## Collins crimping tool

### What was wrong

- **The two methods contacted different points.** The hand punch stood vertically and pressed the top of the collar, at the collar's mid-length. The fixture's punch tip pressed the collar's front face, on the actuator's axis. The two positions were hard-coded separately (`collar = cx + 0.05 + 0.335` versus a tip built at x = 0.585) and had no relationship to each other.
- **The actuator was in a different place in each method.** The hand-tool beat used stroke 0, where the actuator is drawn back by 0.54. The fixture made contact at stroke 1. Even with matching contact geometry, the two crimps would have landed on different points in space.
- **The hammer did not strike the punch.** It hung above the punch at an angle, and its face was neither on nor square to the punch's axis.
- **Clipping that predated this fix, found by the sweep:**
  - At strokes near 0, the actuator's clevis went through the rear plate.
  - The actuator body sank 0.003 units into the carriage block.
  - The screw thread poked into the thrust pad.
  - Both end plates were embedded in the rail base.
  - The snap-fit tip slid *into* the front plate when it popped out (`tipOut`), and again in the exploded view.

### What changed

- **One shared crimp point:**
  - `CRIMP_LOCAL` is the centre of the collar's front face, in the actuator's own frame.
  - `CRIMP_NORMAL` is the outward normal there.
  - `CRIMP_POSE` is where the actuator sits at the moment of the crimp.
  - `crimpWorld = CRIMP_POSE + CRIMP_LOCAL`. A `crimpTarget` Object3D sits on the actuator at that point.
- **The fixture tip is built from `crimpWorld`.** The punch's point is `crimpWorld`, and its axis is the crimp normal. Stroke is defined backwards from the crimp pose (`actuatorX(s) = CRIMP_POSE.x - (1 - s) * TRAVEL`), so full stroke puts the target exactly on the tip. The carriage and screw follow the actuator.
- **The hand punch is placed from the same point.** It sits on the crimp axis with its point on `crimpWorld`, oriented by `setFromUnitVectors(+x, CRIMP_NORMAL)`.
- **The hammer is built so its face meets the punch's striking end.** It is built from that end and swings about the hand: drawn back at the start of the story, it lands on the punch by 4% of scroll and holds there. At impact its face is square to the punch axis.
- **The actuator pose is identical in both methods.** The hand-tool beat and the first tool beat now both use stroke 1, so only the method changes between them.
- **The hand tools and the fixture never show at the same time.** One fades out over the first half of the change and the other fades in over the second half, so the hammer and the tip never overlap.
- **A small accent mark appears at the crimp point once either method strikes,** so both beats show the indentation in the same place.
- **The geometry fixes:**
  - Travel is limited to 0.41 so the clevis clears the rear plate.
  - The actuator axis is raised by 0.006.
  - The thread stops short of each end of the screw.
  - The end plates now stand on the base.
  - The tip pulls out toward the actuator and lifts straight up in the exploded view, so it never moves into the plate.
- **The `tip` beat now holds stroke at 0.85** while the tip is pulled out, so the beat shows a gap instead of a tip floating off the actuator.

## Tesla automation cell

### What was wrong

- **Products were never picked.** The gantry and the arm drove to hard-coded coordinates. The trays drifted continuously on a timer (`ph * 0.22`) that had nothing to do with the pick moments, so the grippers usually closed on empty belt. Nothing ever attached to a gripper. The gantry's drop-off point and the arm's place position were empty space.
- **Trays popped.** They vanished at the end of the belt (`t.visible = x < 1.0`).
- **The arm passed close to the frame.** Its sine-wave swing turned toward the posts at (0.62, ±0.4) and reached into the frame along an arbitrary path. Its pose was set directly from that sine, with no relationship to any target, so nothing kept the arm clear of the frame.
- **The gantry fingers would have collided with parts.** When open, they were wider than the gap to the neighbouring parts in a tray.

### What changed

- **One cycle timeline drives everything** (`T` in `automation.js`). There are three cycles across the story. In cycle k:
  1. The gantry takes one part from tray k at station G and sets it in pocket k+1 of a fixture on the table.
  2. The arm lifts tray k−1 at station R and stacks it on an outfeed stand past the end of the belt.
  3. The belt indexes one pitch, but only while both machines are clear of it.
- **The pick targets are the visible product objects themselves:**
  - `gantryPickTarget(k)` is the rest pose of `pickPart[k]`, the part in a known slot of tray k.
  - `robotPickTarget(k)` is the top centre of `trayObj[k-1]`.
  - Both are computed from the same rest-pose functions that position those objects, so the targets cannot drift from the products.
- **The grippers visibly close.** The gantry has two fingers that close across the part to exactly its diameter. The arm has a tray gripper whose two jaws close on the tray's ends. Its wrist roll keeps the tray square to the line throughout the carry.
- **Attach and release.** At the grasp instant, a carry offset is computed from the gripper's world matrix and the product's world matrix (`inverse(gripperAtGrasp) × product`). While carried, the product's matrix is the gripper's current world matrix times that offset, so it moves rigidly with the jaws. At release it stays where the gripper left it, and that pose equals the intended pocket or stack layer. Nothing pops, slides or disappears. All five trays stay in the scene the whole time: one starts at station R, and the last one ends at station G.
- **The arm is driven by inverse kinematics.** The tool always points down. Moves run as straight lines in bearing, reach and height around the pedestal. The arm works only on the side away from the frame: pick at bearing 138°, stand at 38°, parked at 120° above station R. It never turns toward the posts and never reaches into the frame. The frame is unchanged; no member was hidden, moved or made transparent.
- **The gantry and the arm never meet.** The gantry works inside the frame (station G and the fixture) and the arm outside it (station R and the stand). Their envelopes do not overlap; the closest approach is 0.21 between the arm and the gantry's bounding box.
- **Products sit on surfaces.** Trays sit on the belt and on each other in the stack. Parts sit in their trays or on the fixture. The fixture and the stand are new, visible destinations.

## How it was verified

A temporary harness page (deleted afterwards) loaded each scene module and reproduced `story.js`'s beat interpolation exactly. It read world-space transforms through a small `inspect()` method each scene now exposes, which adds nothing visible to the page.

### Contact and alignment

The numbers below are world-space distances.

**Collins:**

| Check | Result |
| --- | --- |
| Hand punch point to `crimpTarget` | 0 |
| Fixture tip point to `crimpTarget` | 0 |
| Hand punch to fixture tip | 0 |
| Actuator matrix: hand beat vs tool beat vs full stroke | identical (max difference 0) |
| Hammer face to punch striking end at impact | 3e-17 |
| Hammer face normal vs punch axis (dot product) | 1.0 |
| Smallest tip-to-target gap while the tip is visible | 0, so the tip never penetrates |

**Tesla:**

| Check | Result |
| --- | --- |
| Gantry grasp point to its part, every cycle | 0 |
| Finger gap at grasp vs part diameter | equal |
| Arm tool point to tray top centre, every cycle | ≤ 3e-16 |
| Jaw gap at grasp vs tray length | equal |
| Released pose vs intended pocket or stack layer | ≤ 5e-16 position, 0° rotation |
| Product position jump across each grasp, release and belt start/stop (±1e-5 progress) | ≤ 1.2e-7 |

### Clipping

At each sample, the harness took points just inside every surface (0.0025 units in, so surfaces that merely touch don't count). It then tested those points against every other visible closed mesh, using bounding-box pre-filtering and ray parity.

- **Collins:** every pair of parts, plus the hammer head against the punch. Two pairs are designed to overlap and were excluded: the screw threading through its nut, and the carriage runners riding on the rail guides.
- **Tesla:** pairs checked were arm/tool ↔ frame, table/fixture/stand, conveyor and gantry; gantry ↔ frame; and every tray and part against the frame, conveyor, table/fixture/stand, both machines and each other.

Result: **0 penetrations in every run.** The arm's closest approach to the frame is 0.073, and a carried tray's is 0.058, in scene units where a frame post is 0.04 wide.

### Sampling

| Run | Samples |
| --- | --- |
| Collins, desktop | 601 evenly spaced |
| Collins, mobile | 301 |
| Tesla, desktop | 721 evenly spaced, plus every grasp and release instant and mid-carry points (739 total) |
| Tesla, mobile | 379 |

Each run started at progress 0 and ended at 1, and covered every beat, every midpoint and every tween in between. Each scene was evaluated forward, in reverse and in random order, and all three produced identical transforms at every sample.

### Debug views and browser checks

- **Debug renders** were taken at the key moments: the hammer drawn back and at impact, the method swap, full stroke, the grasps, mid-carry, the releases, the belt index, and the end. Markers showed the crimp target, punch point, tip point and gripper points, with bounding boxes on the arm links and frame members. They were reviewed and then deleted.
- **In Chrome**, served locally, both detail pages were scrolled through the story at desktop width and in 390 px frames. The only console error came from a browser extension. No page overflowed sideways.
- **Camera fix:** the hand-tool beat's camera was re-framed after the phone view cut off the hammer.
- **The landing-page card images** (`assets/cards/automation-cell.*`, `crimping-tool.*`) were re-rendered from the corrected scenes.

## Remaining limitations

- **Clearances are illustrative.** The models are simplified and inferred, not CAD, and are not engineering checks of real hardware.
- **The penetration test is sampled, not exact.** It would miss an overlap thinner than about 0.0025 units, or one that falls between samples. At the sample densities above, either would be far below what is visible on screen.
- **The arm uses an analytic, simplified six-axis chain.** Wrist pitch and roll are computed so the tool stays vertical and square to the line. It does not model a specific robot's joint limits.
- **The hand-tool beat shows one strike, not repeated blows.** The 70% figure still refers only to the specific C-17 actuator crimping step, as the page says.
