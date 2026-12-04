// Synthetic-noise evaluation of the AI Gym Coach signal pipeline (research paper, Section 4,
// and the presentation's results slide). Uses the project's real LandmarkSmoother,
// angle and RepCounterFsm code. Seeded, so every run gives the same numbers.
// Run from the repo root:  npm run research
import { LandmarkSmoother } from "../lib/pose/smoothing";
import { angleBetweenPoints } from "../lib/geometry/angles";
import { RepCounterFsm } from "../lib/exercises/fsm";
import { FeedbackEngine } from "../lib/exercises/feedback";
import { EXERCISE_CONFIGS } from "../lib/exercises/configs";
import fs from "node:fs";

// Seeded PRNG (mulberry32) + Box-Muller so every run is reproducible.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r: () => number) {
  const u = Math.max(r(), 1e-12), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

type Ex = { name: string; hi: number; lo: number; partialLo: number; down: number; up: number; l1: number; l2: number };
const CURL: Ex = { name: "bicep_curl", hi: 168, lo: 22, partialLo: 75, down: 30, up: 160, l1: 0.2, l2: 0.18 };
const CURL_40: Ex = { ...CURL, name: "bicep_curl_40deg", down: 40 }; // threshold the app uses since v1.1
const SQUAT: Ex = { name: "squat", hi: 174, lo: 82, partialLo: 128, down: 100, up: 165, l1: 0.22, l2: 0.22 };

const FPS = 30;

// Build a ground-truth angle trajectory: full reps plus partial reps (which
// must NOT be counted) with randomized period and short pauses.
function trajectory(ex: Ex, r: () => number, fullReps: number, partialReps: number) {
  const kinds: ("full" | "partial")[] = [];
  for (let i = 0; i < fullReps; i++) kinds.push("full");
  for (let i = 0; i < partialReps; i++) kinds.splice(Math.floor(r() * (kinds.length + 1)), 0, "partial");
  const angles: number[] = [];
  for (let i = 0; i < FPS; i++) angles.push(ex.hi); // 1 s standing start
  for (const k of kinds) {
    const period = 1.6 + r() * 1.8; // 1.6-3.4 s per rep
    const n = Math.round(period * FPS);
    const lo = k === "full" ? ex.lo + r() * 4 : ex.partialLo + r() * 8;
    for (let i = 0; i < n; i++) {
      const ph = (1 - Math.cos((2 * Math.PI * i) / n)) / 2; // 0 -> 1 -> 0
      angles.push(ex.hi - (ex.hi - lo) * ph);
    }
    const pause = Math.round(r() * 0.6 * FPS);
    for (let i = 0; i < pause; i++) angles.push(ex.hi);
  }
  for (let i = 0; i < FPS; i++) angles.push(ex.hi);
  return { angles, trueCount: fullReps };
}

// Place three 2-D points so the angle at B equals theta (A fixed above B).
function pointsFor(theta: number, ex: Ex) {
  const B = { x: 0.5, y: 0.5 };
  const A = { x: 0.5, y: 0.5 - ex.l1 };
  const t = (theta * Math.PI) / 180; // angle measured from BA (pointing up)
  const C = { x: 0.5 + ex.l2 * Math.sin(t), y: 0.5 - ex.l2 * Math.cos(t) };
  return [A, B, C];
}

interface Cond { smooth: boolean; hysteresis: boolean; debounce: boolean }

function runTrial(ex: Ex, sigma: number, seed: number, cond: Cond, outlierRate = 0.01) {
  const r = rng(seed);
  const { angles, trueCount } = trajectory(ex, r, 20, 5);
  const smoother = new LandmarkSmoother();
  const fsm = new RepCounterFsm(ex.down, ex.up, cond.debounce ? 150 : 0);
  const mid = (ex.down + ex.up) / 2;
  let naiveState: "above" | "below" = "above";
  let count = 0;
  let se = 0, seRaw = 0;
  const trace: { t: number; truth: number; raw: number; out: number }[] = [];
  let tMs = 0;
  for (let i = 0; i < angles.length; i++) {
    tMs += 1000 / FPS + gauss(r) * 2; // timestamp jitter
    const pts = pointsFor(angles[i], ex).map((p) => {
      const s = r() < outlierRate ? sigma * 6 : sigma;
      return { x: p.x + gauss(r) * s, y: p.y + gauss(r) * s, z: 0, visibility: 0.95 };
    });
    const used = cond.smooth ? smoother.smooth(pts, tMs) : pts;
    const rawA = angleBetweenPoints(pts[0], pts[1], pts[2]);
    const a = angleBetweenPoints(used[0], used[1], used[2]);
    se += (a - angles[i]) ** 2;
    seRaw += (rawA - angles[i]) ** 2;
    if (seed === 1) trace.push({ t: tMs / 1000, truth: angles[i], raw: rawA, out: a });
    if (cond.hysteresis) {
      if (fsm.update(a, true, tMs).repCompleted) count++;
    } else {
      // Naive single-threshold counter: one rep per upward crossing of the midpoint.
      if (naiveState === "below" && a > mid) { naiveState = "above"; count++; }
      else if (naiveState === "above" && a < mid) naiveState = "below";
    }
  }
  return { count, trueCount, rmse: Math.sqrt(se / angles.length), rmseRaw: Math.sqrt(seRaw / angles.length), trace };
}

const sigmas = [0.002, 0.005, 0.01, 0.015, 0.02];
const conds: Record<string, Cond> = {
  "Naive threshold (raw)": { smooth: false, hysteresis: false, debounce: false },
  "Hysteresis FSM (raw)": { smooth: false, hysteresis: true, debounce: false },
  "FSM + debounce (raw)": { smooth: false, hysteresis: true, debounce: true },
  "Full pipeline (1-euro + FSM + debounce)": { smooth: true, hysteresis: true, debounce: true },
};
const TRIALS = 50;
const results: Record<string, unknown> = {};
for (const ex of [CURL, CURL_40, SQUAT]) {
  const exRes: Record<string, unknown> = {};
  for (const [name, cond] of Object.entries(conds)) {
    const row: Record<string, { mae: number; exact: number; over: number; under: number }> = {};
    for (const s of sigmas) {
      let ae = 0, exact = 0, over = 0, under = 0;
      for (let k = 1; k <= TRIALS; k++) {
        const { count, trueCount } = runTrial(ex, s, k * 7919 + Math.round(s * 1e5), cond);
        ae += Math.abs(count - trueCount);
        if (count === trueCount) exact++;
        if (count > trueCount) over += count - trueCount; else under += trueCount - count;
      }
      row[String(s)] = { mae: ae / TRIALS, exact: exact / TRIALS, over: over / TRIALS, under: under / TRIALS };
    }
    exRes[name] = row;
  }
  // Angle RMSE raw vs smoothed
  const rm: Record<string, { raw: number; smooth: number }> = {};
  for (const s of sigmas) {
    let a = 0, b = 0;
    for (let k = 1; k <= TRIALS; k++) {
      const res = runTrial(ex, s, k * 104729 + Math.round(s * 1e5), conds["Full pipeline (1-euro + FSM + debounce)"]);
      a += res.rmseRaw; b += res.rmse;
    }
    rm[String(s)] = { raw: a / TRIALS, smooth: b / TRIALS };
  }
  exRes["angleRmse"] = rm;
  results[ex.name] = exRes;
}

// Lag of the smoothed signal: noise-free trajectory, cross-correlate.
{
  const r = rng(42);
  const { angles } = trajectory(CURL, r, 10, 0);
  const sm = new LandmarkSmoother();
  const out: number[] = [];
  let tMs = 0;
  for (const th of angles) {
    tMs += 1000 / FPS;
    const pts = pointsFor(th, CURL).map((p) => ({ x: p.x, y: p.y, z: 0, visibility: 1 }));
    const s = sm.smooth(pts, tMs);
    out.push(angleBetweenPoints(s[0], s[1], s[2]));
  }
  let best = 0, bestErr = Infinity;
  for (let lag = 0; lag <= 10; lag++) {
    let e = 0;
    for (let i = 20; i < angles.length - 10; i++) e += (out[i] - angles[i - lag]) ** 2;
    if (e < bestErr) { bestErr = e; best = lag; }
  }
  results["lagFrames"] = best;
  results["lagMs"] = (best * 1000) / FPS;
}

// Per-frame CPU cost of the JS stage (smoothing 33 landmarks + angles + FSM + rules).
{
  const cfg = EXERCISE_CONFIGS["squat"];
  const sm = new LandmarkSmoother();
  const fsm = new RepCounterFsm(cfg.downThresholdDeg, cfg.upThresholdDeg);
  const fe = new FeedbackEngine(cfg);
  const r = rng(7);
  const N = 200000;
  const frames = Array.from({ length: 1000 }, () =>
    Array.from({ length: 33 }, () => ({ x: r(), y: r(), z: r(), visibility: 0.9 })),
  );
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    const lm = sm.smooth(frames[i % 1000], i * 33.3);
    const fr = { landmarks: lm, timestampMs: i * 33.3 };
    const a = angleBetweenPoints(lm[23], lm[25], lm[27]);
    fsm.update(a, true, i * 33.3);
    fe.evaluate(fr);
  }
  results["usPerFrame"] = ((performance.now() - t0) * 1000) / N;
}

fs.mkdirSync("research/results", { recursive: true });
fs.writeFileSync("research/results/counting.json", JSON.stringify(results, null, 2));
const tr = runTrial(CURL, 0.01, 1, conds["Full pipeline (1-euro + FSM + debounce)"]).trace;
fs.writeFileSync("research/results/curl_trace.json", JSON.stringify(tr));
for (const ex of ["bicep_curl", "bicep_curl_40deg", "squat"]) {
  console.log(`\n${ex}: exact-count trials (%) at noise 0.2 / 0.5 / 1 / 1.5 / 2 % of frame`);
  for (const [name, row] of Object.entries(results[ex] as Record<string, Record<string, { exact: number }>>)) {
    if (name === "angleRmse") continue;
    console.log(`  ${name.padEnd(42)} ${Object.values(row).map((v) => String(Math.round(v.exact * 100)).padStart(4)).join(" ")}`);
  }
}
console.log(`\nFilter lag: ${results.lagFrames} frames (${results.lagMs} ms); JS cost per frame: ${(results.usPerFrame as number).toFixed(2)} µs`);
console.log("Full results: research/results/counting.json");
