# Asset audit

There are no original CAD assemblies, meshes or simulation files. Every 3D model on the site is procedural geometry written for it, and every scene says so on screen.

## What already existed

| Folder | Contents | Use in the animations |
| --- | --- | --- |
| `assets/formula-sae/` (34 files) | Team CAD renders: initial parameterized undertray, five-piece split, brackets and cables, strakes, vortex generator. Also Star-CCM+ figures (Cp, scrape maps, venturi sweep), Ansys deformation, layup photos and the finished venturi part | Reference for the undertray model's proportions and feature list. Not reused as textures. The real CFD figures stay on the case-study page as the actual results |
| `assets/cutouts/` (14) | Background-removed versions of the renders above, plus Tesla stand-ins and project figures | Unchanged: hero, cards |
| `assets/baur-research/` (22) | Real CT slices, segmentation outputs (3- and 4-ROI), 3D delamination and channel renders, plots | Drawn directly into the CT story (`ctscan.js`): raw slice, preprocessed slice, 3- and 4-ROI segmentations, final segmentation, 3D delamination. Real images, no generated data |
| `assets/collins/` (2) | Collins Aerospace logo (black on white, 900×500) and a representative RAT on a test stand | The logo is the source for `assets/logos/collins-aerospace.png`. No crimping-tool photos or CAD exist, so the tool is modeled from the page's written description |
| `assets/tesla/` (3) | Tesla logo (black on white, 738×414), plus representative FANUC robot and linear-gantry photos (their background-removed versions are in `assets/cutouts/`) | The logo is the source for `assets/logos/tesla.png`. The gantry and FANUC cutouts stay in the Tesla page gallery. The FANUC cutout no longer appears at the top of that page |
| Projects (`fea-*`, `airfoil-*`, `ae353-*`, `spacecraft-*`, `uav-*`) | Real outputs from Abaqus, XFLR5 and MATLAB, plus project figures | Unchanged. These pages already have honest visuals, and a procedural 3D layer would add motion without adding information |

## What was created

| Asset | Type | Honesty label shown on the page |
| --- | --- | --- |
| `assets/js/scenes/undertray.js` | Procedural Three.js model: center floor (the monocoque), two venturi tunnels with inlet ramps, throat and diffuser, full and partial strakes, vortex-generator half-round, ghost monocoque, mounting cables, exploded view | "Simplified illustrative model built for this site, not the team's CAD". The exploded beat adds: "Sections pulled apart for clarity; these are not the actual split lines" |
| Undertray airflow beat | Shader-animated streamlines through the tunnels and under the floor | "Conceptual airflow illustration, not Star-CCM+ output" |
| `assets/js/scenes/crimp.js` | Procedural model: base and rail guides, carriage with saddle, lead screw with T-handle, snap-fit punch tip, generic actuator, hammer and loose punch for the "before" beat | "Illustrative model inferred from the written description, not the Collins design" |
| `assets/js/scenes/automation.js` | Generic cell: extrusion frame, two-axis gantry with gripper, conveyor with trays, generic six-axis arm with suction end effector | "Illustrative automation concept, not actual production equipment". No logos, no real layout, no cycle times |
| Timing diagram (Tesla story) | Inline SVG with four schematic lanes | "Schematic only, not a real timing chart" |
| `assets/js/scenes/ctscan.js` | 2D canvas story over the real CT images: slice stack, crossfades, before/after wipes | "Images from the study; the wipes and labels are added for this page" |
| `assets/posters/*.jpg` (showcase, undertray, nosecone, dampercover, crimp, automation) | 1600 px wide renders of the procedural scenes | Same labels, shown in static mode |
| `assets/vendor/three.module.min.js` | Three.js r160 (MIT licence), vendored | n/a |

## Company logos and card visuals

| Asset | Source | Where it appears |
| --- | --- | --- |
| `assets/logos/tesla.png` (167×160) | Trimmed from `assets/tesla/tesla-logo.png`. White made transparent, original black ink, no recolouring or distortion | Tesla card on the landing page (beside the company name), and the Tesla page header (beside "Work experience", above the title) |
| `assets/logos/collins-aerospace.png` (571×96) | Trimmed from `assets/collins/collins-aerospace-logo.png`, processed the same way | The Collins card and the Collins page header, in the same positions |
| `assets/cards/automation-cell.webp` + `.png` | Rendered from `assets/js/scenes/automation.js` (three-quarter view, transparent background) | Tesla card on the landing page, captioned "Illustrative automated manufacturing system; not actual Tesla equipment". Replaces `assets/cutouts/tesla-gantry.png` on the card |
| `assets/cards/crimping-tool.webp` + `.png` | Rendered from `assets/js/scenes/crimp.js` (three-quarter view, transparent background) | Collins card on the landing page, captioned "Simplified illustrative model of the crimping tool". Replaces the before/after hammer-and-punch panel |

The logos are black artwork, so they sit on a small light plate (the site's `--plate` colour) rather than being recoloured, so they read on both the paper pages and the graphite stages. Neither logo is placed on any illustrative machinery.

### Replaced or removed

- The Tesla card's gantry cutout was replaced by the automation-cell render. The cutout is still used in the Tesla page gallery.
- The Collins card's before/after process panel was replaced by the crimping-tool render. The −70% figure moved into the card's metric row, scoped to the C-17 crimping step.
- The FANUC robot at the top of the Tesla page was removed. The later FANUC image in the gallery, with its caption, remains.

## Model accuracy limits

- **Undertray.** These follow the page:
  - the integrated concept with the monocoque as the floor
  - two outboard venturis
  - a short inlet that narrows to clear the A-arms
  - a diffuser
  - full and partial strakes
  - the vortex generator along the skirt
  - cables to the monocoque

  Dimensions are not to scale. Tunnel heights, lengths and the 5° diffuser limit are not modeled numerically.
- **Crimping tool.**
  - These follow the description: the rail around the actuator's diameter, the screw drive, the snap-fit tip, a multi-part assembly.
  - These are my inference: the layout (screw behind a carriage, tip on the opposite end plate), the proportions and the actuator shape.
  - The actuator is deliberately generic.
- **Automation cell.** The sequence follows the Tesla write-up: a double-axis gantry lifts a tray, takes parts out of packaging, loads an oven and unloads it, and a six-axis arm with end-of-arm tooling makes a separate transfer. The layout, proportions, oven design, tray chute, part shape and the robot's task are generic inventions, labelled as illustrative.

## Gaps worth filling

- Any photo of the finished crimping tool, if Collins allows it, would be stronger evidence than the model.
- A resume PDF (`assets/resume.pdf`) would let the site add resume links.
- The two Tesla stand-in images and the RAT photo are stock or representative. See `CONTENT_REVIEW.md` about image rights.

## Geometry that still needs the original CAD

- **Whole car (`car.js`).** Proportions come from the team's renders and CFD figures. Wheels, suspension, wings, hoops and the driver are placeholders.
- **Nosecone and damper cover.** The nosecone's height, tip width and length use the page's numbers; the surfaces between them, the fastener positions and the cover's profile are estimated.
- **Undertray split.** It follows the five-piece render, with simplified split lines and no brackets.
- **Crimping tool.** The whole layout is inferred from the written description.
