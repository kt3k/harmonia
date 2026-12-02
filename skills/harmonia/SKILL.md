---
name: harmonia
description: Build or review a Harmonia plate, the interactive atlas of a mathematical, physical, or astronomical phenomenon. Use when adding a specimen, changing a figure, openings, presets, or type, or when a plate is being judged by adjectives instead of measurements.
---

# Harmonia

Harmonia publishes a phenomenon as a plate a newcomer can work, by hand, from a picture to the law. The figure is drawn from a deterministic simulation. `check` proves the law. The quality audit proves the plate is readable. A picture that merely looks right does not pass, and neither does a plate that is only "clean" or "modern."

Read the reference that matches the work, then build, then measure.

| When | Read |
| --- | --- |
| Before any new plate, or when a brief is made of adjectives | [references/spec.md](references/spec.md) |
| Color, type, stroke, paper, margins | [references/look.md](references/look.md) |
| Openings, presets, the path from intuition to the law | [references/pedagogy.md](references/pedagogy.md) |
| Scrubbing, playback, controls, trial variants | [references/interaction.md](references/interaction.md) |
| After `check` passes, before you call the plate done | [references/review.md](references/review.md) |

The executable floors live in `src/core/quality.ts` as `QUALITY`. The spec names the same numbers. If a review changes a floor, change both.

## Loop

1. Write the plate against the spec. One phenomenon, one law, openings in the order a newcomer can follow.
2. `npx tsx src/cli.ts check --json`. A failed law exits 1 and every entry in `fixes` begins with `Fix:`. `warnings` are craft measurements. They do not fail this command. `qualityOk` is false while any warning is open.
3. Fix every warning, or keep it with `qualityWaivers: [{ id, scope?, rationale }]`. The rationale has to say why, at least 24 characters. A shrug does not waive.
4. `npx tsx src/cli.ts review`. Open `dist/review/index.html`: desktop, the 360px column, the trial variant, the index.
5. Follow [references/review.md](references/review.md). Write `REVIEW.md`. Do not score the plate out of 10.
6. `npm test`, `npm run build`, `npm run verify`. `verify` exits 1 while an unwaived warning remains. `build` still admits a plate whose law passes; do not ship it until `verify` is clean.

## Rules that do not bend

- Natural English in source, plates, and docs. The language test rejects Japanese characters.
- Draw only from `simulate`. Do not arrange a shape until it looks plausible.
- The formula stays folded until the reader has a plain account.
- An opening shows at most 4 controls, each with a hint. A control that barely moves the figure is a warning (`sweep_inert`, floor 0.02).
- Use the atlas inks. A color more than 8 RGB units off paper, ink, oxide, verdant, gilt, prussian, and mist is banned.
- After the first render, name every default the plate used anyway. Add each to the BANNED list in the spec, and fix it. The list grows.

## What a warning contains

`id`, `scope`, `measured`, `threshold`, `unit`, `detail`, and `fix`. The fix begins with `Fix:` and names the change. Trust `measured` over your eye when they disagree: a 1.72:1 guide can look acceptable on a large monitor and still sit on the floor.
