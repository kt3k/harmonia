import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { sceneToSvg, type Scene } from "../src/core/scene.js";

test("the scene puts y upward", () => {
  const scene: Scene = {
    bounds: { xMin: -1, xMax: 1, yMin: -1, yMax: 1 },
    items: [{ op: "circle", x: 0, y: 1, r: 0.1, fill: "#8d3b2f" }],
  };
  const svg = sceneToSvg(scene, { width: 100, height: 100, pad: 0 });
  const cy = Number(svg.match(/cy="([^"]+)"/)?.[1]);
  assert.ok(cy < 20, `expected the top of the plate, got cy=${cy}`);
  assert.match(svg, /fill="#8d3b2f"/);
});

test("specimen implementations do not call Math.random", () => {
  const files = [
    "src/core/integrate.ts",
    "src/core/numbers.ts",
    "src/specimens/phyllotaxis/simulate.ts",
    "src/specimens/fourier/simulate.ts",
    "src/specimens/resonance/simulate.ts",
    "src/specimens/lissajous/simulate.ts",
    "src/specimens/chladni/simulate.ts",
    "src/specimens/wallpaper/simulate.ts",
    "src/specimens/pendulum/simulate.ts",
    "src/specimens/twoslit/simulate.ts",
    "src/specimens/logistic/simulate.ts",
    "src/specimens/epicycloid/simulate.ts",
    "src/specimens/analemma/simulate.ts",
    "src/specimens/kepler/simulate.ts",
  ];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.equal(source.includes("Math.random"), false, file);
    assert.equal(source.includes("Date.now"), false, file);
  }
});
