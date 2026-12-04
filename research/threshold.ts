// Threshold-margin and jitter study (research paper, Tables 4 and 5): bicep-curl exact-count
// rate for different "down" thresholds and filter beta values, plus angle jitter while holding still.
// Run from the repo root:  npm run research
import { LandmarkSmoother } from "../lib/pose/smoothing";
import { angleBetweenPoints } from "../lib/geometry/angles";
import { RepCounterFsm } from "../lib/exercises/fsm";
import fs from "node:fs";
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r: () => number) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const FPS = 30;
const CURL = { hi: 168, lo: 22, partialLo: 75, l1: 0.2, l2: 0.18 };
function traj(r: () => number) {
  const kinds: string[] = Array(20).fill("full");
  for (let i = 0; i < 5; i++) kinds.splice(Math.floor(r() * (kinds.length + 1)), 0, "partial");
  const a: number[] = Array(FPS).fill(CURL.hi);
  for (const k of kinds) { const n = Math.round((1.6 + r() * 1.8) * FPS); const lo = k === "full" ? CURL.lo + r() * 4 : CURL.partialLo + r() * 8;
    for (let i = 0; i < n; i++) a.push(CURL.hi - (CURL.hi - lo) * (1 - Math.cos(2 * Math.PI * i / n)) / 2);
    const p = Math.round(r() * 0.6 * FPS); for (let i = 0; i < p; i++) a.push(CURL.hi); }
  for (let i = 0; i < FPS; i++) a.push(CURL.hi); return a;
}
function pts(th: number) { const t = th * Math.PI / 180; return [{ x: .5, y: .5 - CURL.l1 }, { x: .5, y: .5 }, { x: .5 + CURL.l2 * Math.sin(t), y: .5 - CURL.l2 * Math.cos(t) }]; }
function trial(seed: number, sigma: number, down: number, beta: number) {
  const r = rng(seed); const a = traj(r); const sm = new LandmarkSmoother(1.0, beta); const fsm = new RepCounterFsm(down, 160, 150);
  let c = 0, t = 0;
  for (const th of a) { t += 1000 / FPS + gauss(r) * 2;
    const p = pts(th).map(q => { const s = r() < 0.01 ? sigma * 6 : sigma; return { x: q.x + gauss(r) * s, y: q.y + gauss(r) * s, z: 0, visibility: .95 }; });
    const s = sm.smooth(p, t); if (fsm.update(angleBetweenPoints(s[0], s[1], s[2]), true, t).repCompleted) c++; }
  return c - 20;
}
const out: Record<string, Record<string, { mae: number; exact: number; bias: number }>> = {};
for (const beta of [0.3, 1.0]) for (const down of [30, 35, 40, 45]) {
  const key = `beta=${beta},down=${down}`; out[key] = {};
  for (const sigma of [0.005, 0.01, 0.02]) { let ae = 0, ex = 0, b = 0;
    for (let k = 1; k <= 50; k++) { const e = trial(k * 7919 + Math.round(sigma * 1e5), sigma, down, beta); ae += Math.abs(e); b += e; if (e === 0) ex++; }
    out[key][String(sigma)] = { mae: ae / 50, exact: ex / 50, bias: b / 50 }; }
}
// static jitter: hold at 90 deg for 10 s
const jit: Record<string, { raw: number; smooth: number }> = {};
for (const sigma of [0.002, 0.005, 0.01, 0.015, 0.02]) {
  const r = rng(99); const sm = new LandmarkSmoother(); const raw: number[] = [], smo: number[] = []; let t = 0;
  for (let i = 0; i < FPS * 10; i++) { t += 1000 / FPS; const p = pts(90).map(q => ({ x: q.x + gauss(r) * sigma, y: q.y + gauss(r) * sigma, z: 0, visibility: 1 }));
    const s = sm.smooth(p, t); if (i > FPS) { raw.push(angleBetweenPoints(p[0], p[1], p[2])); smo.push(angleBetweenPoints(s[0], s[1], s[2])); } }
  const sd = (x: number[]) => { const m = x.reduce((a, b) => a + b) / x.length; return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length); };
  jit[String(sigma)] = { raw: sd(raw), smooth: sd(smo) };
}
fs.mkdirSync("research/results", { recursive: true });
fs.writeFileSync("research/results/threshold_and_jitter.json", JSON.stringify({ ablation: out, jitter: jit }, null, 2));
for (const [k, v] of Object.entries(out)) console.log(k, Object.entries(v).map(([s, x]) => `${s}: mae=${x.mae.toFixed(2)} ex=${x.exact} bias=${x.bias.toFixed(2)}`).join(" | "));
console.log(jit);
