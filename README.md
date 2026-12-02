# Harmonia

A harness for reproducing phenomena in mathematics, physics, and astronomy with a **deterministic simulation**, and for opening them as an **interactive atlas**.

A picture that merely looks right does not pass. A specimen binds the formula, the parameters, the seed, the guided reading, and the drawing into one recipe. `check --json` tests conservation, symmetry, numerical error, and divergence. On failure it returns a `Fix:` that names the formula and the parameter responsible.

The original sketch is [mathematical-phenomena-atlas](https://github.com/kt3k/ideas/blob/main/mathematical-phenomena-atlas.md). Alongside plates that could be printed, the main output of this repository is a reading a newcomer can work through, by hand, toward the law. The design is set out in [docs/design.md](docs/design.md).

## Plates

| Plate | Specimen | What to see |
| --- | --- | --- |
| I | Golden-angle phyllotaxis | Divergence π(3−√5) and r = c√n. The parastichies are neighboring Fibonacci numbers |
| II | Fourier series and the Gibbs phenomenon | The odd partial sum. The overshoot at a jump remains (2/π)Si(π), and further terms do not remove it |
| III | Closed orbits and resonance | Only the inverse-square law conserves the Runge–Lenz vector and closes the orbit. At 3:2, σ = 2λ₁−3λ₂ stands still |

## Use

Node.js 22 or later.

```bash
npm install
npm test
npm run build
npm run serve
```

Open <http://127.0.0.1:4173>. The build is a self-contained static site, so `dist/index.html` also opens on its own.

Each plate proceeds by openings. An opening carries a question, a plain account, a folded clue and formula, the few parameters that opening allows you to touch, and the numbers to watch. Presets move between a point where the law holds and a point where it has been set aside on purpose. Leave the defaults, and the label changes to “trial variant.”

## Commands

```bash
npx tsx src/cli.ts check --json
npx tsx src/cli.ts check phyllotaxis --json
npx tsx src/cli.ts check phyllotaxis --set angleDeg=90 --json
npx tsx src/cli.ts check resonance --set integrator=1 --json
npx tsx src/cli.ts build --out dist
npx tsx src/cli.ts verify --json
npx tsx src/cli.ts review
npx tsx src/cli.ts list
```

`check` exits 0 when the law holds and 1 when a verification fails. A failing law carries `fixes`, and each entry begins with `Fix:`. The same report carries `warnings` for craft it can measure. A warning does not fail `check`. It fails `verify` until it is fixed or waived. See [Quality](#quality).

```json
{
  "ok": false,
  "results": [
    {
      "specimen": "phyllotaxis",
      "fixes": [
        "Fix: Set angleDeg to (3−√5)×180 ≈ 137.507764. …"
      ]
    }
  ]
}
```

`build` admits to the atlas only those specimens whose default parameters pass. Index thumbnails are drawn from the same scene graph as the figure in the browser.

## Quality

A plate can obey the law and still be a poor reading: type below a floor, a label that collides, a control that barely moves the figure, a formula with no plain account. The floors, and the defaults that are banned, are the agent skill [skills/harmonia/SKILL.md](skills/harmonia/SKILL.md). The numbers live in [skills/harmonia/references/spec.md](skills/harmonia/references/spec.md).

`check --json` keeps the law in `ok` and the craft in `qualityOk`, `warnings`, and `waived`. Each warning has a measurement, a threshold, and a `Fix:`. To keep one on purpose, add a `qualityWaivers` entry with a rationale. `--set` does not retune that audit. It asks whether the law still holds.

`review` writes a contact sheet to `dist/review/`: each opening at desktop width, the same opening at 360px, the trial variant, and the index. The procedure is [skills/harmonia/references/review.md](skills/harmonia/references/review.md). The last pass over these plates is [REVIEW.md](REVIEW.md).

## Development

```bash
npm run typecheck
npm test
```

Adding a specimen is described in [docs/design.md](docs/design.md), under “Adding a specimen.” The simulation calls neither `Math.random` nor the clock. The same parameters and the same seed return the same state.

## License

[MIT](LICENSE)
