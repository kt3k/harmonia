import { sceneToSvg, type PlateFigure, type Scene } from "../core/scene.js";
import type { MetricReading, ParamSpec, Preset, SpecimenMeta, Stage, Timebase } from "../specimens/types.js";

export type Colophon = {
  ok: boolean;
  seed: number;
  checks: string[];
  specimen: string;
};

export type MountedPlate = {
  id: string;
  meta: SpecimenMeta;
  defaults: Record<string, number>;
  seed: number;
  simulate: (params: Record<string, number>, seed: number) => unknown;
  compose: (state: unknown, params: Record<string, number>, stage: Stage, time: number) => PlateFigure;
  metrics: (state: unknown, params: Record<string, number>) => MetricReading[];
  timebase: (params: Record<string, number>, stage: Stage) => Timebase | null;
};

type Params = Record<string, number>;

export function mount(root: HTMLElement, plate: MountedPlate, colophon: Colophon | null): void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const params: Params = { ...plate.defaults };
  let stageIndex = 0;
  let follow = true;
  let playing = false;
  let time = 0;
  let cacheKey = "";
  let cacheState: unknown;
  const specById = new Map(plate.meta.params.map((spec) => [spec.id, spec]));

  root.innerHTML = shell(plate.meta);
  const frame = required<HTMLElement>(root, ".frame");
  const mainHost = required<HTMLElement>(root, "#figure");
  const insetHost = required<HTMLElement>(root, "#inset");
  const caption = required<HTMLElement>(root, ".caption");
  const metricList = required<HTMLElement>(root, ".metrics");
  const kicker = required<HTMLElement>(root, ".kicker");
  const stageTitle = required<HTMLElement>(root, ".stage-title");
  const prompt = required<HTMLElement>(root, ".prompt");
  const prose = required<HTMLElement>(root, ".prose");
  const hint = required<HTMLDetailsElement>(root, ".hint-fold");
  const law = required<HTMLDetailsElement>(root, ".law-fold");
  const presetRow = required<HTMLElement>(root, ".presets");
  const controls = required<HTMLElement>(root, ".controls");
  const advanced = required<HTMLDetailsElement>(root, ".advanced");
  const transport = required<HTMLElement>(root, ".transport");
  const timeSlider = required<HTMLInputElement>(root, "[data-time]");
  const timeReadout = required<HTMLElement>(root, ".time-readout");
  const seal = required<HTMLElement>(root, ".seal");
  const ticks = required<HTMLElement>(root, ".ticks");
  const prev = required<HTMLButtonElement>(root, "[data-dir='-1']");
  const next = required<HTMLButtonElement>(root, "[data-dir='1']");
  const play = required<HTMLButtonElement>(root, "[data-play]");
  const followInput = required<HTMLInputElement>(root, "[data-follow]");

  plate.meta.stages.forEach((stage, index) => {
    const tick = document.createElement("button");
    tick.type = "button";
    tick.title = stage.title;
    tick.setAttribute("aria-label", stage.kicker);
    tick.addEventListener("click", () => go(index, follow));
    ticks.append(tick);
  });
  prev.addEventListener("click", () => go(stageIndex - 1, follow));
  next.addEventListener("click", () => go(stageIndex + 1, follow));
  followInput.addEventListener("change", () => {
    follow = followInput.checked;
  });
  play.addEventListener("click", () => {
    playing = !playing;
    play.setAttribute("aria-pressed", playing ? "true" : "false");
    play.textContent = playing ? "Stop" : "Play";
    if (playing && time >= (plate.timebase(params, current())?.max ?? 1) - 1e-6) time = 0;
  });
  timeSlider.addEventListener("input", () => {
    playing = false;
    play.setAttribute("aria-pressed", "false");
    play.textContent = "Play";
    time = Number(timeSlider.value);
    paint();
  });
  window.addEventListener("keydown", (event) => {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA")) return;
    if (event.key === "ArrowRight") go(stageIndex + 1, follow);
    if (event.key === "ArrowLeft") go(stageIndex - 1, follow);
    if (event.key === " ") {
      event.preventDefault();
      play.click();
    }
  });

  const resize = new ResizeObserver(() => paint());
  resize.observe(frame);
  go(0, true);
  if (reduced) playing = false;

  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (playing) {
      const stage = current();
      const base = plate.timebase(params, stage);
      if (base) {
        time += dt * base.speed;
        if (time > base.max) time = stage.playback === "terms" ? 1 : 0;
        timeSlider.value = String(time);
        paint();
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  function current(): Stage {
    return plate.meta.stages[stageIndex] ?? plate.meta.stages[0]!;
  }

  function go(index: number, applyPins: boolean): void {
    const count = plate.meta.stages.length;
    stageIndex = Math.min(count - 1, Math.max(0, index));
    const stage = current();
    if (applyPins) {
      for (const [key, value] of Object.entries(stage.pin)) params[key] = value;
    }
    const base = plate.timebase(params, stage);
    time = initialTime(stage, base);
    playing = false;
    play.textContent = "Play";
    play.setAttribute("aria-pressed", "false");
    renderReading(stage);
    renderInstruments(stage);
    paint();
  }

  function renderReading(stage: Stage): void {
    kicker.textContent = `${stage.kicker} of ${plate.meta.stages.length}`;
    stageTitle.textContent = stage.title;
    prompt.textContent = stage.prompt;
    prose.textContent = stage.prose;
    hint.hidden = !stage.hint;
    hint.querySelector("p")!.textContent = stage.hint ?? "";
    law.hidden = !stage.law;
    if (stage.law) {
      law.querySelector("summary")!.textContent = stage.law.title;
      const expr = law.querySelector(".expr");
      if (expr) expr.innerHTML = stage.law.expression;
      const note = law.querySelector(".note");
      if (note) note.textContent = stage.law.note ?? "";
    }
    [...ticks.children].forEach((tick, index) => {
      if (index === stageIndex) tick.setAttribute("aria-current", "true");
      else tick.removeAttribute("aria-current");
    });
    prev.disabled = stageIndex === 0;
    next.disabled = stageIndex === plate.meta.stages.length - 1;
    caption.textContent = stage.caption;
    const aspect = stage.figure?.view === "pair" ? "pair" : stage.figure?.view === "wide" || plate.id === "fourier" ? "wide" : "square";
    frame.dataset.aspect = aspect;
  }

  function renderInstruments(stage: Stage): void {
    presetRow.replaceChildren();
    const presets = stage.presets
      .map((id) => plate.meta.presets.find((preset) => preset.id === id))
      .filter((preset): preset is Preset => preset !== undefined);
    for (const preset of presets) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = preset.label;
      button.title = preset.blurb;
      button.addEventListener("click", () => {
        for (const [key, value] of Object.entries(preset.params)) params[key] = value;
        renderInstruments(current());
        paint();
      });
      presetRow.append(button);
    }
    controls.replaceChildren();
    if (stage.controls.length === 0) {
      const note = document.createElement("p");
      note.className = "quiet";
      note.textContent = "On this opening, begin with the figure and the numbers on the label.";
      controls.append(note);
    }
    for (const id of stage.controls) {
      const spec = specById.get(id);
      if (spec) controls.append(control(spec));
    }
    const advancedHost = advanced.querySelector(".advanced-body");
    if (advancedHost) {
      advancedHost.replaceChildren();
      for (const spec of plate.meta.params) {
        if (!spec.advanced || stage.controls.includes(spec.id)) continue;
        advancedHost.append(control(spec));
      }
    }
  }

  function control(spec: ParamSpec): HTMLLabelElement {
    const label = document.createElement("label");
    label.className = "control";
    const top = document.createElement("span");
    top.className = "control-top";
    const name = document.createElement("span");
    name.textContent = spec.label;
    const value = document.createElement("span");
    value.className = "control-value";
    top.append(name, value);
    label.append(top);
    if (spec.choices) {
      const select = document.createElement("select");
      for (const choice of spec.choices) {
        const option = document.createElement("option");
        option.value = String(choice.value);
        option.textContent = choice.label;
        select.append(option);
      }
      select.value = String(params[spec.id] ?? spec.default);
      select.addEventListener("change", () => {
        params[spec.id] = Number(select.value);
        value.textContent = display(spec, params[spec.id] ?? spec.default);
        paint();
      });
      label.append(select);
    } else {
      const input = document.createElement("input");
      input.type = "range";
      input.min = String(spec.min);
      input.max = String(spec.max);
      input.step = String(spec.step);
      input.value = String(params[spec.id] ?? spec.default);
      input.addEventListener("input", () => {
        params[spec.id] = Number(input.value);
        if (spec.id === "terms" && current().playback === "terms") time = params.terms ?? time;
        value.textContent = display(spec, params[spec.id] ?? spec.default);
        paint();
      });
      label.append(input);
    }
    value.textContent = display(spec, params[spec.id] ?? spec.default);
    const hintText = document.createElement("span");
    hintText.className = "hint";
    hintText.textContent = spec.hint;
    label.append(hintText);
    return label;
  }

  function paint(): void {
    const stage = current();
    const base = plate.timebase(params, stage);
    const frameParams = { ...params };
    let shownTime = time;
    if (stage.playback === "terms") {
      const max = base?.max ?? frameParams.terms ?? 1;
      shownTime = Math.min(Math.max(time, 1), max);
      frameParams.terms = Math.round(shownTime);
    }
    const state = stateFor(frameParams);
    const figure = plate.compose(state, frameParams, stage, shownTime);
    paintSvg(mainHost, figure.main, 26);
    const hasInset = figure.inset !== undefined;
    frame.dataset.hasInset = hasInset ? "true" : "false";
    insetHost.hidden = !hasInset;
    if (figure.inset) paintSvg(insetHost, figure.inset, 10, "#f7f3ea");
    mainHost.querySelector("svg")?.setAttribute("aria-label", figure.caption);
    const insetLabel = root.querySelector(".inset-label");
    if (insetLabel) insetLabel.textContent = figure.insetLabel ?? "Coefficients";
    renderMetrics(plate.metrics(state, frameParams), stage);
    renderSeal();
    renderPresetsPressed(stage);
    if (base) {
      transport.hidden = false;
      timeSlider.min = stage.playback === "terms" ? "1" : "0";
      timeSlider.max = String(base.max);
      timeSlider.step = stage.playback === "terms" ? "1" : String(base.max / 600);
      if (document.activeElement !== timeSlider) timeSlider.value = String(shownTime);
      timeReadout.textContent = `${base.label} ${formatTime(shownTime, stage)}`;
    } else {
      transport.hidden = true;
    }
    const footerChecks = root.querySelector("[data-checks]");
    if (footerChecks && colophon) footerChecks.textContent = colophon.checks.join(" · ");
  }

  function stateFor(next: Params): unknown {
    const key = JSON.stringify(next);
    if (key !== cacheKey) {
      cacheState = plate.simulate(next, plate.seed);
      cacheKey = key;
    }
    return cacheState;
  }

  function renderMetrics(readings: MetricReading[], stage: Stage): void {
    metricList.replaceChildren();
    const watched = new Set(stage.watch);
    const ordered = [...readings].sort((a, b) => Number(watched.has(b.id)) - Number(watched.has(a.id)));
    for (const reading of ordered) {
      const item = document.createElement("li");
      item.dataset.metric = reading.id;
      if (watched.has(reading.id)) item.classList.add("watched");
      const label = document.createElement("span");
      label.className = "metric-label";
      label.textContent = reading.label;
      const value = document.createElement("span");
      value.className = "metric-value";
      value.textContent = reading.display;
      item.append(label, value);
      metricList.append(item);
    }
  }

  function renderSeal(): void {
    const off = plate.meta.params.some((spec) => {
      const value = params[spec.id];
      const tol = Math.max(spec.step * 0.49, 1e-8);
      return value === undefined || Math.abs(value - spec.default) > tol;
    });
    seal.className = off ? "seal variant" : "seal verified";
    seal.textContent = off
      ? "Trial variant. These parameters have left the default specimen that check certifies."
      : "Verified specimen. The defaults have passed conservation, symmetry, and numerical error.";
  }

  function renderPresetsPressed(stage: Stage): void {
    const buttons = [...presetRow.querySelectorAll("button")];
    stage.presets.forEach((id, index) => {
      const preset = plate.meta.presets.find((item) => item.id === id);
      const button = buttons[index];
      if (!preset || !button) return;
      const pressed = Object.entries(preset.params).every(([key, value]) => params[key] === value);
      button.setAttribute("aria-pressed", pressed ? "true" : "false");
    });
  }
}

function initialTime(stage: Stage, base: Timebase | null): number {
  if (!base) return 0;
  if (stage.playback === "growth" || stage.playback === "terms") return base.max;
  if (stage.figure?.view === "pair") return base.max * 0.27;
  return base.max * 0.12;
}

function formatTime(time: number, stage: Stage): string {
  if (stage.playback === "growth") return `${Math.round(time * 100)}%`;
  if (stage.playback === "terms") return String(Math.round(time));
  return time.toFixed(2);
}

function display(spec: ParamSpec, value: number): string {
  const choice = spec.choices?.find((item) => item.value === value);
  if (choice) return choice.label;
  const digits = spec.digits ?? 2;
  const text = value.toFixed(digits);
  return spec.unit ? `${text}${spec.unit}` : text;
}

function paintSvg(host: HTMLElement, scene: Scene, pad: number, background?: string): void {
  const width = Math.max(2, Math.round(host.clientWidth));
  const height = Math.max(2, Math.round(host.clientHeight || width * 0.62));
  host.innerHTML = sceneToSvg(scene, { width, height, pad, background });
}

function shell(meta: SpecimenMeta): string {
  return `
    <article class="spread" data-specimen="${escapeAttr(meta.id)}">
      <header class="mast">
        <div>
          <p class="brand">Harmonia</p>
          <p class="brand-sub">Atlas of phenomena</p>
        </div>
        <div>
          <p class="plate-no">Plate ${escapeText(meta.plate)}</p>
          <p class="latin">${escapeText(meta.latin)}</p>
        </div>
      </header>
      <h1 class="specimen-title">${escapeText(meta.title)}</h1>
      <p class="summary">${escapeText(meta.summary)}</p>
      <div class="hairline"></div>
      <div class="grid">
        <figure class="plate">
          <div class="frame" data-aspect="square" data-has-inset="false">
            <div id="figure" class="figure-host" role="img"></div>
            <p class="inset-label">Coefficients</p>
            <div id="inset" class="inset-host" hidden></div>
          </div>
          <figcaption>
            <p class="caption"></p>
            <ol class="metrics"></ol>
          </figcaption>
          <div class="transport" hidden>
            <button type="button" class="text-button" data-play aria-pressed="false">Play</button>
            <input data-time type="range" min="0" max="1" step="0.001" value="0" aria-label="Time">
            <span class="time-readout"></span>
          </div>
          <p class="seal verified"></p>
        </figure>
        <section class="reading">
          <p class="kicker"></p>
          <h2 class="stage-title"></h2>
          <p class="prompt"></p>
          <p class="prose"></p>
          <details class="fold hint-fold">
            <summary>Clue</summary>
            <p></p>
          </details>
          <details class="fold law-fold">
            <summary>Law</summary>
            <p class="expr"></p>
            <p class="note"></p>
          </details>
          <div class="presets"></div>
          <form class="controls"></form>
          <details class="fold advanced">
            <summary>Numerical parameters</summary>
            <div class="advanced-body"></div>
          </details>
          <label class="hint follow"><input data-follow type="checkbox" checked> On changing opening, restore that opening's arrangement</label>
          <nav class="pager" aria-label="Openings">
            <button type="button" data-dir="-1">Previous</button>
            <div class="ticks"></div>
            <button type="button" data-dir="1">Next</button>
          </nav>
        </section>
      </div>
      <footer class="colophon">
        <div><strong>SEED</strong>${meta.id} · ${escapeText(meta.citation)}</div>
        <div><strong>VERIFIED</strong><span data-checks></span></div>
        <div><strong>PLATE</strong>${escapeText(meta.plate)} · ${escapeText(meta.latin)}</div>
      </footer>
    </article>
  `;
}

function required<T extends Element>(root: ParentNode, selector: string): T {
  const node = root.querySelector(selector);
  if (!node) throw new Error(`missing ${selector}`);
  return node as T;
}

function escapeText(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function escapeAttr(value: string): string {
  return escapeText(value).replaceAll('"', "&quot;");
}
