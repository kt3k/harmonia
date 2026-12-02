# Review

You built the plate, so you know which curve is the law. A newcomer sees it once, often on a phone, and will not read the source. Review is how you see the spread as they will. `check` catches what is broken and what it can measure. This pass catches what is weak. Run it after `check` passes, on every new plate and on any edit that changes layout, type, or the path of an opening.

## 1. Measure, then look

1. `npx tsx src/cli.ts check --json`. Besides failed laws, it warns on craft it can measure: type under its floor (`type_below_floor`), contrast under 4.5:1 for text, 3:1 for a mark, or 1.7:1 for a guide (`contrast_below_floor`), a label overlapping another by more than 4px² (`label_overlap`) or leaving the margin (`label_clipped`), a scene under 3 marks or over 2400 (`scene_sparse`, `scene_dense`), a hero under 0.40 of the frame (`hero_small`), a control whose sweep moves less than 0.02 (`sweep_inert`), a missing plain-language bridge (`bridge_missing`). A warning is a question. Fix it, or keep it with `qualityWaivers` and a rationale, and say why in `REVIEW.md`.
2. `npx tsx src/cli.ts review`. It writes `dist/review/index.html` and `measurements.json`: each opening on the desktop spread, the same opening in a 360px column, the trial variant, and the index. Open the sheet.
3. `npx tsx src/cli.ts verify --json` on a build. `verify` exits 1 while a warning is open. `check` does not. Do not call the plate done on a green `check` alone.

Trust the numbers over your eye where they disagree. A guide at 1.72:1 can look fine on a large monitor. The floor is 1.70:1. The measurement wins.

## 2. What to look for

First, describe each opening in one sentence as a stranger would, naming every object. An object you would have to explain from outside the spread is a P0. Then read the openings in order: does each question cause the next? Then name every default the sheet shows ([spec.md](spec.md), "BANNED by default," or one not on the list yet). Append each new default to that list, and fix it before anything else.

Then go through the sheet once per question:

| Question | What it catches |
| --- | --- |
| Does it read as what it is? | An orbit that reads as a logo, a coefficient chart that reads as a bar of UI, a trial that reads as the verified plate |
| Does the subject separate? | A phenomenon stroke under 3:1, two heroes, mist so close to the sheet that the reference disappears (under 1.7:1) |
| Framing and margin | A hero under 0.40 of the frame, a label in the 26px margin, type under 10px, a caption the 360px column clips |
| The path | An opening with no question, a formula before the prose, a control that does not move a watched number |
| The trial | The departing preset, and whether the seal's claim matches the figure |
| The index | The thumbnail is the same scene as the plate, not a separate drawing |

The 360px column has to carry the question, the prose, and the caption at the narrow sizes (plate title at least 28px, stage title at least 22px). If a line does not fit, cut words.

## 3. Notes and fixes

Write each problem as one line: `location / problem -> concrete change`. Rank them:

- **P0** breaks the read. A first-time reader cannot tell what a mark is without leaving the spread. Also a failed law, a wrong unit, a hero that is the banned look.
- **P1** weakens the plate. An inert control, a dead opening, a guide on the floor, a trial that barely departs.
- **P2** polish.

Fix every P0, then the P1s worth their time: words first, then the control that does not move, then the margin. Do not score the plate out of 10. A score finds nothing to fix. When a fix does not hold, compare the measurement before and after and change only the line that caused the difference.

## 4. The delivery note

Write `REVIEW.md` at the repository root. The short form:

- the choices you made, and the plates or arcs you did not build;
- what you measured and what you only looked at;
- the weakest opening, and what you would change with more time;
- warnings you kept on purpose, and the rationale.

The next turn reads `REVIEW.md` before changing a plate.
