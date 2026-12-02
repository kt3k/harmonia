# The look

Left alone, a plate of an equation comes out as a dark chart with a glow. Banning that look only moves the default to the next one: cream paper, a serif, and a row of identical cards. The atlas already has a medium. Use it, in the numbers below, which are the same numbers as [spec.md](spec.md).

## The medium

A Harmonia plate is a naturalist's sheet. Paper, ink, one accent, one quiet guide. Not a dashboard, and not a poster with a formula printed on it.

- **Paper** `#f4efe6` is the page. **Sheet** `#f7f3ea` is the figure. Both stay light: luminance at least 0.40.
- **Ink** `#1b1714` is every word that must be read, and an axis that is part of the claim.
- **Oxide** `#8d3b2f` is the question, the plate number, the trial seal, and at most one mark in the figure (a crest, a body).
- **Verdant** `#234237` is the verified seal, and a mark that is alive in the phenomenon (a floret, an outer body).
- **Gilt** `#8d6b2f` is one guide or the underline on a watched metric. It is about 4.4:1 on the sheet, so it is not small text. Small text needs 4.5:1.
- **Prussian** `#1e3a4c` is the phenomenon stroke: the partial sum, the orbit, the parastichy when it is the thing being counted.
- **Mist** `#b7ad9c` is the reference that is not the claim: a Keplerian ellipse behind a precessing orbit, the zero axis, the inertial circles beside a relative curve.

A gradient in the figure is banned. The page may carry one radial wash of paper-white at the top of `body`, and nothing else. Drop shadows on marks are banned. The sheet itself lifts with the shadow already on `.spread` and `.index-sheet`.

Mixes are allowed only along the line between two of these colors. The florets that run from verdant to gilt are that kind of mix. A neon green is not.

## Type

The first families are Palatino, Liberation Sans, and Liberation Mono. Inter and JetBrains Mono may remain later in the stack. They must not become the face the plate is set in.

| Role | Size | Notes |
| --- | --- | --- |
| Index title | 40px, 28px at 360px | the atlas name |
| Plate title | 34px, 28px at 360px | the phenomenon |
| Stage title | 24px, 22px at 360px | the opening |
| Formula | 18px | inside the fold, centered |
| Question | 16px | oxide, a 2px rule on the left |
| Prose | 15px | the plain account |
| Index card | 14px | |
| Caption, metric value | 13px | the value is monospace |
| Hint, seal, inset label | 12px | |
| Metric label, kicker, colophon | 11px | |
| Column label | 10px | letterspaced, above the colophon |

Nothing goes below 10px. If a line does not fit, cut words. Do not shrink type.

Figure labels, when a plate needs them, are at least 13px, in ink or another color that clears 4.5:1 (or 3:1 at 18px and above). They stay inside the 26px margin. Two of them overlap by at most 4px².

## Stroke and whitespace

Phenomenon strokes use at most 5 widths, and the hero is at least 1.35× the thinnest of them. Guides may share one weight. An inset of equal bars (the Fourier coefficients) is a chart of one weight and is not asked to perform a hierarchy.

The live figure keeps a 26px pad. The index thumbnail keeps 28px. Desktop padding on the spread is 28px 32px 20px. At 360px it is 22px 18px 16px, and the audit requires at least 16px. The reading column gap is 34px (floor 24px). Index cards gap 22px (floor 20px). A control stacks with 14px under it.

## What not to add

A second accent. A frame around the frame. Tick marks that are not read. A legend that repeats the caption. A gradient mesh behind the orbit. If a new plate seems to need a new color, it needs a different mark in the colors above, or a change to this file and to `QUALITY` together.
