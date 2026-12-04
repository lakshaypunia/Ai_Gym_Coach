# Research simulation

These scripts produce the numbers in the research paper and in the presentation's results and jitter slides. They import the app's real code (`lib/pose/smoothing.ts`, `lib/geometry/angles.ts`, `lib/exercises/fsm.ts`). The random generator is seeded, so every run gives the same numbers.

```bash
npm install
npm run research      # ~15 seconds
```

| Script | What it measures | Output |
|--------|------------------|--------|
| `counting.ts` | Exact-count rate and count error for 4 counters (naive threshold, state machine, + debounce, full pipeline with the 1€ filter) at 5 noise levels, 50 trials each. Runs bicep curl at 30° (paper), bicep curl at 40° (current app, used on the slides) and squat. Also filter lag and the cost of each frame. | `results/counting.json` |
| `threshold.ts` | Bicep-curl exact-count rate for "down" thresholds 30–45° and filter β 0.3 / 1.0 (paper Table 5), plus angle jitter while holding still (paper Table 4). | `results/threshold_and_jitter.json` |
| `jitter_hold.ts` | Angle in every frame while an elbow is held still at 90° for 5 s, raw vs filtered (presentation's jitter chart). | `results/jitter_hold.json` |

**How a trial works:** a known angle trajectory (20 full reps plus 5 half reps that must not be counted, with random speed and pauses) is turned into three 2-D landmarks at 30 frames/s. Gaussian noise of 0.2–2% of the frame size is added to each coordinate, with 1% outliers at 6× noise. The noisy points then go through the app's smoothing, angle and counting code. The noise is simulated; these results show how each part of the pipeline helps, not real-world accuracy, which needs a user study.
