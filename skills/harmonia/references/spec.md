# The spec

Adjectives are where the default plate lives. Given "clean, modern, elegant," the model fills every gap the same way: a dark dashboard, a glow, a wall of sliders, a formula with no sentence under it. Every adjective you turn into a number is a decision taken back from those defaults.

Write the plate to these numbers. The audit in `src/core/quality.ts` measures them. Change a number here only when a review changes the atlas, and change the constant with it.

The spec serves the reading. A striking figure that a newcomer cannot connect to the law has failed. See [pedagogy.md](pedagogy.md).

## The template

```text
GOAL:     what a newcomer can do at the end, one sentence
OUTPUT:   a static HTML plate, figure 720px wide, pad 26px; index thumbnail pad 28px
LOOK:     paper #f4efe6, sheet #f7f3ea, ink #1b1714; oxide, verdant, gilt, prussian, mist;
          display 34px, stage title 24px, prose 15px, caption 13px, metric label 11px
OBJECTS:  the phenomenon, one quiet guide, one mark that names the law (a crest, an arrow, a count)
INTERACTION: playback off until Play; at most 4 controls on an opening; a sweep moves an observable by >= 0.02
OPENINGS: 3 to 8; a question, a plain account, a folded formula; one preset that holds and one that sets the law aside
BANNED:   the defaults below, plus anything this plate must not become
QA:       check --json qualityOk, verify, review sheets at desktop, 360px, trial variant, and the index
```

## Turning words into numbers

| The word | Becomes |
| --- | --- |
| clean | a grid and a ration: spread padding 28px by 32px, column gap 34px, the accent on the question and the trial seal |
| modern | the type scale below, not a new face. Palatino, Liberation Sans, Liberation Mono |
| elegant | one hero stroke at least 1.35× the thinnest phenomenon stroke, and empty margin of 26px inside the figure |
| premium | paper and ink with measured contrast, not a material effect. No blur, no glow |
| dynamic | a control whose sweep changes the figure or a metric by at least 0.02, not a pulse |
| cinematic | not this atlas. A plate holds still until the reader scrubs |

## Composition numbers

- The phenomenon fills at least 0.40 of the frame's width or height. A dot in the middle of an empty bounds box is not a figure. Crop the bounds.
- A view needs at least 3 marks and at most 2400 marks, and at most 12000 vertices. A sunflower head is a reading. A 2500-dot texture is not.
- Figure labels are at least 13px. Two labels may overlap by at most 4px². A label may cross the 26px margin by at most 1px.
- Text a reader must read is at least 15px for prose, 16px for the question, 13px for a caption, 13px for a metric value, 11px for a metric label. Column labels may be 10px. Nothing is below 10px. On a 360px column the plate title is at least 28px and the stage title at least 22px. The desktop plate title is 34px and the index title is 40px.
- Body text clears 4.5:1 against paper `#f4efe6` and the sheet `#f7f3ea`. A phenomenon mark clears 3:1. A quiet guide clears 1.7:1. Large figure labels (18px and up) may use the 3:1 floor.
- A quiet guide is mist `#b7ad9c`, a dashed stroke, or a stroke under opacity 0.70. Everything else is a phenomenon mark.
- The paper ground stays at luminance 0.40 or higher. A dark void is not a plate.
- Desktop spread padding is at least 28px horizontal and 20px vertical. At 360px it is at least 16px. The reading column gap is at least 24px. Index cards gap at least 20px.

## Palette

| Role | Hex | May carry |
| --- | --- | --- |
| Paper | `#f4efe6` | the page |
| Sheet | `#f7f3ea` | the figure ground |
| Ink | `#1b1714` | text, axes that must be read |
| Secondary ink | `#4e463c` | captions, hints |
| Oxide | `#8d3b2f` | the question, the trial seal, one accent mark |
| Verdant | `#234237` | the verified seal, a living mark |
| Gilt | `#8d6b2f` | one guide or the watched underline, not small text (gilt on the sheet is about 4.4:1, under the 4.5:1 text floor) |
| Prussian | `#1e3a4c` | the phenomenon stroke |
| Mist | `#b7ad9c` | the quiet reference only |
| Rule | `#d3c8b4` | a hairline, at least 1.3:1 on paper |

A color more than 8 RGB units off these, or off the straight mix of two of them, is rejected. Do not invent a second palette.

## Openings, as numbers

- 3 to 8 openings. Fewer is a poster. More is a list.
- A question of at least 24 characters. A plain account of at least 80 characters. A folded formula, plus a note or a clue of at least 24 characters that says what the symbols mean.
- At least 2 presets on the plate. One matches the defaults. One changes a parameter. At least one opening offers both.
- At most 4 controls on an opening, each with a hint of at least 12 characters. At least one opening lets the reader move a parameter.
- Every parameter that declares a unit shows that unit on a metric label or its display.
- A control's sweep, from its minimum to its maximum or across its choices, changes the figure or a metric by at least 0.02. Below that, the control is inert.

## BANNED by default

These are where a generated plate lands when nothing else is decided. Each is banned unless this atlas already uses it, and then only as the spec uses it:

- a black or dark navy dashboard, neon traces, glow, bloom, particles;
- purple or blue mesh gradients, glass cards, unmotivated drop shadows (the only outer shadow is the sheet lift under `.spread` and `.index-sheet`; the only wash is one radial paper light on `body`);
- a raw wall of unlabeled sliders, every parameter on the first opening;
- a formula dumped before a plain-language account, or shown open when the reader arrives;
- decorative filler: corner brackets, HUD readouts, pill chips, three KPI cards, a logo docked in the corner;
- Inter, Space Grotesk, Instrument Serif, Geist, or JetBrains Mono as the first family (they may sit later in the stack as a fallback);
- marketing copy: unlock, seamless, supercharge, game-changer, revolutionize, effortless;
- autoplay, and a pulse or a fade that stands in for the phenomenon moving;
- a score out of 10 in a review.

After the first render, name every default the plate used anyway, from this list or not. Append each to this BANNED list, and fix it. The list grows with every plate.

## Keeping a warning

`check` reports a warning and still exits 0 when the law holds. `verify` exits 1 while a warning is open. To keep one on purpose, set `qualityWaivers` on the specimen:

```ts
qualityWaivers: [
  {
    id: "contrast_below_floor",
    scope: "resonance/lock/main",
    rationale: "The construction line is mist at 0.80 so the Prussian relative orbit stays the hero.",
  },
]
```

The rationale is required and must be at least 24 characters. Omit `scope` only when every warning of that id is the same decision. A waiver does not hide a failed law. `--set` does not retune the audit: warnings describe the published openings and the default parameters.

## QA

- `npx tsx src/cli.ts check --json` with `qualityOk: true` and `warnings: []` on the published plates.
- `npx tsx src/cli.ts verify --json` with `ok: true`.
- `npx tsx src/cli.ts review`, then the sheets: desktop, 360px, trial variant, index.
- A stranger can say what the figure is without leaving the spread. If they cannot, it is a P0. See [review.md](review.md).
