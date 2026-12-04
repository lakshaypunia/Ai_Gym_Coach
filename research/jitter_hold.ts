// Held-still jitter trace used for the presentation's "jitter problem" chart.
// Run from the repo root:  npm run research
import { LandmarkSmoother } from "../lib/pose/smoothing";
import { angleBetweenPoints } from "../lib/geometry/angles";
import fs from "node:fs";
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r: () => number) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
// Elbow held still at 90° for 4 s at 30 fps, landmark noise σ = 1% of the frame (same model as the paper).
const r = rng(2026), sm = new LandmarkSmoother(), sigma = 0.01;
const A = { x: 0.5, y: 0.3 }, B = { x: 0.5, y: 0.5 }, C = { x: 0.68, y: 0.5 };
const out: { t: number; raw: number; smooth: number }[] = [];
let t = 0;
for (let i = 0; i < 150; i++) {
  t += 1000 / 30;
  const pts = [A, B, C].map((p) => ({ x: p.x + gauss(r) * sigma, y: p.y + gauss(r) * sigma, z: 0, visibility: 1 }));
  const s = sm.smooth(pts, t);
  out.push({ t: t / 1000, raw: angleBetweenPoints(pts[0], pts[1], pts[2]), smooth: angleBetweenPoints(s[0], s[1], s[2]) });
}
const sd = (k: "raw" | "smooth") => { const v = out.slice(30).map((o) => o[k]); const m = v.reduce((a, b) => a + b) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };
fs.mkdirSync("research/results", { recursive: true });
fs.writeFileSync("research/results/jitter_hold.json", JSON.stringify(out));
console.log("sd raw", sd("raw").toFixed(2), "sd smooth", sd("smooth").toFixed(2), "range raw", Math.min(...out.map(o=>o.raw)).toFixed(1), Math.max(...out.map(o=>o.raw)).toFixed(1));
