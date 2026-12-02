# The design of Harmonia

Harmonia is a harness for keeping a phenomenon that can be written as a formula as a reproducible specimen, rather than as a picture that merely looks right. The main output is interactive HTML that opens in a browser as it stands. Computation and drawing are separate, so the same specimen can later be sent to frames of video or to a high-resolution still.

## Principles

1. **Draw the figure only from the simulation.** Do not arrange a shape by hand until it looks plausible.
2. **The simulation is deterministic.** The same parameters and the same seed produce a state that matches bit for bit. The specimens do not read the seed, but every recipe carries one.
3. **A specimen that fails its checks is not admitted to the atlas.** `build` writes only the plates that `check` has passed.
4. **A failure comes back as a formula and a parameter.** A `Fix:` names the broken law and the parameter to restore.
5. **Controls appear in the order of understanding.** Sliders are not laid out all at once. Each opening changes the question, the prose, the clue, the formula, and the parameters you may touch.

## The path through the harness

```mermaid
flowchart LR
  recipe["Specimen recipe<br/>formula, parameters, seed, openings, drawing"]
  sim["simulate"]
  check["check --json"]
  scene["Scene graph"]
  html["Interactive HTML"]
  svg["Index SVG"]
  later["Later: frame sequence / poster"]
  recipe --> sim
  sim --> check
  sim --> scene
  scene --> html
  scene --> svg
  scene --> later
  check -->|"pass only"| html
```

## The specimen recipe

One specimen is an object that gathers the following.

| Part | Role | Shipped to the browser |
| --- | --- | --- |
| `meta` | Title, openings, parameter specs, presets, citation | Yes |
| `simulate(params, seed)` | A pure function. No DOM, and no random source | Yes |
| `checks` | Invariants on the state and the parameters | No |
| `compose(state, params, stage, time)` | Turns a state into a scene graph | Yes |
| `metrics` | The numbers printed on the label | Yes |
| `timebase` | The range and speed of playback | Yes |

Parameters are numbers. An angle is in degrees. A force exponent, and the choice of integrator, are numbers too (0 or 1). The CLI overrides them with `--set key=value`.

An opening (`Stage`) is one spread of the atlas.

- `prompt` is the question that opening leaves with the reader.
- `prose` is the plain account.
- `hint` and `law` stay hidden until opened. The formula is not shown at the start.
- `pin` is the parameter values applied on entering that opening.
- `controls` are only the parameters that opening lets you touch.
- `watch` is the numbers underlined on the label.
- `presets` are a point where the law holds, and a point where it has been set aside.
- `playback` is one of `growth` (reveal points in index order), `orbit` (physical time), or `terms` (increase the number of terms).

Leave the default parameters, and the label on the plate reads “trial variant.” `check` certifies the default recipe, not the values under exploration.

## The scene graph

The intermediate form of a drawing is a list of shapes in world coordinates. y points upward.

- Points, circles, polylines, segments, arrows, polygons
- Stroke width is in CSS pixels. Position and radius are in world coordinates
- `sceneToSvg` draws the index thumbnail and the interactive figure on the plate
- `paintScene` draws the same scene to a canvas. Stills and frame output use this path
- Both use the same fit: a uniform scale, a margin, and a flip of y

A specimen’s `compose` knows nothing of canvas or SVG. When HyperFrames writes frames, take the scene at time `t` from the same function and rasterize it. Margins and labels for a poster belong outside the scene, in the HTML or in a later composition. That is why a scene does not have prose burned into it.

## `check --json`

```text
harmonia check [specimen] --json [--set key=value] [--seed n]
```

Standard output has the following shape. Omit the specimen and every plate is returned together.

```json
{
  "version": "0.1.0",
  "ok": true,
  "qualityOk": true,
  "results": [
    {
      "specimen": "phyllotaxis",
      "ok": true,
      "qualityOk": true,
      "seed": 1,
      "params": { "angleDeg": 137.507764, "count": 420 },
      "elapsedMs": 0,
      "checks": [
        {
          "id": "golden-angle",
          "kind": "symmetry",
          "title": "The divergence is the golden angle",
          "law": "α = π(3−√5)",
          "ok": true,
          "detail": "…"
        }
      ],
      "fixes": [],
      "warnings": [],
      "waived": []
    }
  ],
  "design": { "warnings": [] }
}
```

`kind` is one of five.

| kind | What it watches |
| --- | --- |
| `conservation` | A quantity that does not drain with time or with the number of terms, such as energy, angular momentum, or a Parseval sum |
| `symmetry` | The golden angle, reflection symmetry, the Runge–Lenz vector, a closed relative orbit |
| `accuracy` | Numerical error against an analytic solution or a known series |
| `divergence` | A non-finite value, a collision, a sum that leaves the plate |
| `identity` | Whether the implementation is the formula the recipe claims |

A failed entry carries `fix`, and the string begins with `Fix:`. The top-level `fixes` is that list. The process returns 0 when the law holds, 1 when a check fails, and 2 when the arguments are wrong. `qualityOk` is a separate verdict. It is false while a craft warning is open. Those warnings do not enter `fixes`, and they do not by themselves exit 1.

Checks run against the default parameters. `--set` asks whether the law still holds at that value. If it does not, the `Fix:` tells you how to return to the default formula. The tests hold both a pass on the sound case and a failure when a parameter is broken.

`build` runs the same law checks, and writes no HTML for a specimen that fails one. A quality warning does not keep a plate out of the build. `verify` does fail while a warning is open, so a built atlas is not finished until the craft is clean or waived. The colophon of a plate that passes lists the ids of the law checks that passed.

## Quality warnings

The agent skill is [skills/harmonia/SKILL.md](../skills/harmonia/SKILL.md). The floors are [skills/harmonia/references/spec.md](../skills/harmonia/references/spec.md). They are the same constants as `QUALITY` in `src/core/quality.ts`.

A warning is not a sixth `kind`. The five kinds above remain the law. A warning measures something a reader can fail even when the law holds: type under its floor, contrast under 4.5:1 for text or 3:1 for a mark or 1.7:1 for a guide, labels that overlap or leave the margin, a scene that is sparse or packed, a hero under 0.40 of the frame, a control whose sweep moves less than 0.02, an opening without a plain account of its formula, a unit that never appears on the label.

Each warning carries `measured`, `threshold`, `unit`, `scope`, and `fix`. To keep one, set `qualityWaivers` on the specimen with a rationale of at least 24 characters. A short note does not waive. `--set` does not retune the audit. The audit describes the published openings and the default parameters.

`harmonia review` writes desktop, 360px, trial-variant, and index sheets. The procedure is [skills/harmonia/references/review.md](../skills/harmonia/references/review.md). The note from the last pass is [REVIEW.md](../REVIEW.md). Do not score a plate out of 10.

## Understanding, one opening at a time

The right-hand page of a plate is a reading, not a dashboard.

1. The number of the opening, and its heading
2. The question, still unanswered
3. The plain account
4. “Clue” and the formula, inside `details`
5. The presets for that opening, and a few controls
6. Previous opening / next opening. The arrow keys move there too

The left-hand page is the figure, the label of quantitative readings, playback, and a mark that says either “verified” or “trial.” Watched numbers are underlined. Playback does not start on its own.

The atlas is set in a paper ground, a double rule, a plate number, a Latin name, and measurements in monospace. The colors are limited to ink, vermilion, verdigris, gilt, and Prussian blue.

## Directories

```text
src/cli.ts                 commands
src/core/outcome.ts        pass and fail, safe to import from a plate
src/core/check.ts          the report, and the Fix contract
src/core/quality.ts        craft warnings, floors, waivers
src/core/review.ts         desktop, 360px, trial, and index sheets
src/core/scene.ts          scene graph, SVG, canvas
src/core/integrate.ts      Verlet and Euler for a central force, and the Keplerian solution
src/html/mount.ts          the shell of the guided reading
src/html/atlas.css
src/build/site.ts          write HTML only after the checks pass
src/verify/site.ts         structural inspection of the built pages
src/specimens/<id>/
  meta.ts                  prose and openings
  simulate.ts              pure function
  checks.ts                invariants
  compose.ts               scene
  metrics.ts
  index.ts                 the plate, and the specimen with its checks
test/                      pass / fail / CLI / build
```

The browser bundle imports only the `*Plate` objects. `checks` stay on the Node side.

## The twelve plates

### Plate I — Golden-angle phyllotaxis

Vogel’s model.

```text
r_n = c n^β
θ_n = n α
α = π(3 − √5) = (3 − √5) × 180°
```

At β = 1/2, the area of the ring between neighboring radii, π(r_{n+1}² − r_n²), is the constant π c². At the golden angle, the index gaps between nearest neighbors, ignoring the core, are consecutive Fibonacci numbers. At a rational fraction of a turn (90°, 144°, and 137.5° = 55/144 of a turn), enough points fall on the same ray.

Checks: coordinates match the formula, the divergence is the golden angle, equal area, uniqueness of angle, Fibonacci parastichies, finiteness, determinism.

### Plate II — Fourier series and the Gibbs phenomenon

The classical partial sum of a square wave of amplitude A on the interval (−π, π).

```text
S_N(x) = (4A/π) Σ_{k=0}^{N−1} sin((2k+1) x) / (2k+1)
```

At x = π/2 this is the Leibniz series, and it converges to 1. The crest just before a jump tends to (2A/π) Si(π), and it does not descend below about 1.17898 A. Si(π) is computed from its series and checked against the reference value 1.1789797444721675.

Including the even orders breaks f(π − x) = f(x). The Lanczos σ factor, sinc(n/(N+1)), removes the overshoot, and the sum is no longer the classical partial sum. A decay exponent below 1 stops the coefficients from falling, and the sum diverges. Parseval’s relation Σ b_n² → 2 A² is compared with the odd partial sum.

### Plate III — Closed orbits and a 3:2 resonance

Unit mass, GM = 1, semi-major axis 1. The body is thrown from periapsis at the inverse-square vis-viva speed. The force is

```text
a = −GM r / |r|^{α+1}
H = |v|²/2 − GM / ((α−1) r^{α−1})
```

Velocity Verlet preserves H and the angular momentum L = x v_y − y v_x. The Runge–Lenz vector A = (v × L) / GM − r̂ is conserved only at α = 2. Then the orbit closes on the Keplerian period T = 2π √(a³/GM), and it agrees with the analytic ellipse

```text
x = a (cos E − e),  y = a √(1−e²) sin E
```

At α ≠ 2, H and L remain, and only A and closure fail. Explicit Euler drains H itself. A coarse step pushes the RMS against the analytic ellipse past the tolerance.

On the resonance side, two circular orbits are placed analytically. For n₁ : n₂ = 3 : 2, a₂ / a₁ = (3/2)^{2/3}, and σ = 2λ₁ − 3λ₂ is constant. Scale the outer radius by (1+δ) and σ circulates, so the relative orbit r₂ − r₁ does not close over one superperiod.

### Plate IV — Lissajous figures

```text
x = A e^{−γt} sin(ωx t + δ)
y = A e^{−γt} sin(ωy t)
```

With γ = 0 and ωx : ωy a ratio of integers, the curve closes at t = 2π, each oscillator keeps (x/A)² + (v/(Aω))² = 1, and a phase of 90° reflects the figure. The golden ratio ωy/ωx = (1+√5)/2 does not close. The crossings of the two axes count 2 ωx and 2 ωy.

### Plate V — Chladni nodal figures

On the unit square the simply supported modes are sin(mπx) sin(nπy), with eigenvalue π²(m²+n²). The swapped indices share that eigenvalue, so

```text
u = sin(mπx) sin(nπy) + α sin(nπx) sin(mπy)
```

is still one pure tone. At α = ±1 the plate mirrors across y = x. A finite-difference residual of ∇²u + λu catches a foreign mode. For m ≠ n the pair has ∫u² = (1+α²)/4.

### Plate VI — Wallpaper symmetry

p4m turns by 90° and reflects, p6m turns by 60° and reflects, and p3 turns by 120° and does not. The crystallographic restriction is 2 cos θ ∈ ℤ, so a few degrees added to the turn both miss a full circle and miss the copies. The point set is checked by rotating and reflecting the central cell onto itself, and by a lattice step.

### Plate VII — The pendulum separatrix

```text
θ'' = −sin θ
E = ½ θ̇² − cos θ
```

Libration has period T = 4 K(sin(θmax/2)), with K from the arithmetic-geometric mean. The separatrix is E = 1, or θ̇ = ±2 cos(θ/2). Above it the mass rotates. The small-angle law θ'' = −θ conserves a different energy, and explicit Euler drains E.

### Plate VIII — Two-slit interference

With s = x/(λL),

```text
I(s) = cos²(π d s + φ/2) sinc²(π a s)
```

Bright fringes of the geometric law sit at s = m/d and carry intensity sinc²(π a m / d). Dark fringes sit at half-integers. The envelope is zero at s = m/a. A relative phase slides the pattern and breaks I(s) = I(−s). The spacing remains 1/d only when the path coefficient is 1.

### Plate IX — Period doubling

```text
x ↦ r x (1 − x)
```

The fixed point x* = 1 − 1/r repels once |2 − r| > 1. The period-2 points

```text
(r + 1 ± √((r + 1)(r − 3))) / (2r)
```

attract on 3 < r < 1 + √6, and the multiplier is −1 at the right-hand end. The Lyapunov exponent on that cycle is negative. For r > 4 the orbit leaves (0, 1).

### Plate X — Epicycloids

A circle of radius b rolling on a circle of radius a, pen at distance d from the moving center. On the rim (d = b) with a/b an integer k and no slip, the curve has k cusps on the fixed circle and length 8(a+b) outside or 8(a−b) inside. The cardioid, nephroid, deltoid, and astroid are the cases k = 1, 2, 3, 4. Slip, or a pen off the rim, gives up the cusps and the length.

### Plate XI — The solar analemma

Declination δ = arcsin(sin ε sin λ) attains ±ε at the solstices. The equation of time splits exactly as

```text
E = (L − λ) + (λ − α)
```

the equation of center plus the obliquity. The true anomaly comes from M = E − e sin E. For the Earth's ε, e, and longitude of perihelion, E runs from about −14 minutes to about +16.

### Plate XII — Kepler's equal areas

Eight equal times on the orbit are compared. For any central force, dA/dt = L/2. On the inverse-square ellipse of semi-major axis 1 the common area is π √(1−e²)/8, and the speed is the vis-viva speed v² = GM(2/r − 1/a). A sideways acceleration breaks L and the areas. A different exponent keeps the areas and loses vis-viva. Explicit Euler keeps neither.

## The agent loop

```text
harmonia check --json
harmonia review
harmonia build --out dist
harmonia verify --json
```

`verify` checks that each HTML page loads no external script, stylesheet, or URL, that the colophon has `ok: true`, that the index links to the specimens and carries SVG drawn from the simulation, and that no unwaived quality warning remains. Looking at the plates is done by opening the built `dist/index.html`, and by opening `dist/review/index.html` after `review`. `serve` only delivers static files.

## Adding a specimen

1. Place `meta`, `simulate`, `checks`, `compose`, `metrics`, and `index` under `src/specimens/<id>/`.
2. `simulate` must return the same JSON for the same arguments. Do not use `Math.random` or `Date.now`.
3. Write both a default that passes and a broken parameter that fails. Begin the failure’s `fix` with `Fix:`, and include the formula and the parameter name.
4. Register it in `src/specimens/registry.ts` and in the export names of `src/build/site.ts`.
5. `npm test` and `npm run build` must pass. `build` stops when a law check fails. `verify` also stops when a quality warning is open. Waive a warning only with a rationale, in `qualityWaivers`.

Change the drawing by changing only `compose`. The law checks look at the state, so a color does not fail them. The quality audit does look at color, type, labels, and whether a control moves the figure. Change a law by changing `simulate` and `checks` together.

## Not yet

- Frame export to HyperFrames, and composition of a poster for print. The scene graph and `time` are the entrance to both.
- A random source per specimen. When one is needed, add a deterministic generator such as mulberry32, fed by the seed, under `core`.
- Remote fonts, or a renderer for mathematics. A plate opens as a single file.
