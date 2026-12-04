# AI Gym Coach v1.3.1: History Chart Fix and Research Scripts

- **History chart tooltip fix** (`app/history/page.tsx`): when several sessions shared a date (for example three on 19 Nov), tapping any of those bars showed the first one's reps. The bars were keyed by the date text, so the chart treated them as one category. Each bar now has a unique key, the axis still shows the date, and the tooltip shows the exercise and time, e.g. "Squat · Nov 19, 1:30 PM · Reps: 10".
- **No black frame after tapping the chart** (`app/globals.css`): the chart's keyboard-focus outline is hidden after a mouse click or tap, and still shown for keyboard users.
- **Research simulation in the repo** (`research/`, `npm run research`): the scripts behind the paper's results and the presentation charts, now reproducible by anyone. See `research/README.md`. Adds `tsx` as a dev dependency.

---

# AI Gym Coach v1.3: Left and Right Rep Counting

Built on v1.2 (commit `aaa161d`). **Checks:** 120 of 120 tests pass (13 new), and type check, lint and build pass.

| Exercise | What changed | Why |
|----------|--------------|-----|
| **Bicep Curl** | Each arm has its **own counter**. The HUD shows the total plus "L 5 · R 4", the voice says "Left 5" / "Right 4", and the elbow check now watches both arms. | Alternating curls are counted per arm. Curling both arms together counts one rep for each arm. A hidden arm just pauses its own counter. |
| **Lunge** | Each rep is **credited to the front leg**: "L 6 · R 6" on the HUD and in the summary. | The front leg is worked out from foot position (the ankle further in the direction the toes point). In a deep lunge the back knee can bend as much as the front one, so knee angle alone can pick the wrong leg. |
| **Squat** | Tracks **whichever side faces the camera** (the HUD shows "Left Knee" or "Right Knee"). | Both legs move together, so a left/right split would only double-count. Before, only the left side was tracked. |
| **Push-up** | Same automatic side choice ("Left Elbow" or "Right Elbow"). | It's a side-on exercise, so you can now face either way. |

**Files changed:**

| File | Change |
|------|--------|
| `lib/exercises/types.ts` | New `Side` type and three optional config fields: `bilateral` (one counter per side), `repSide(frame)` (which side a rep belongs to) and `autoSide` (use the more visible side). |
| `lib/exercises/primary.ts` | New `sideJoint()` (swaps a left joint for its right-side mirror) and `resolveSide()` (more visible side; a tie means left). The angle and visibility helpers now use the resolved side. |
| `lib/exercises/repTracker.ts` | **New.** Wraps the counter(s): two independent counters for `bilateral`, credits the side at the deepest point of the rep for `repSide`, and a single counter otherwise. Returns the HUD angle and label, the reps completed this frame (with side), and whether the user is mid-rep. |
| `lib/exercises/feedback.ts` | Form rules measure on the resolved side. |
| `lib/exercises/configs.ts` | Curl: `bilateral` plus an elbow check on both arms. Squat and push-up: `autoSide` with side-neutral labels (`knee`, `torso_lean`, `elbow`, `body_line`). Lunge: `repSide`, and front-leg detection by foot position, also used by the knee-past-toes check. |
| `lib/store/sessionStore.ts` | New `sideReps`. `incrementRep(side?)` counts the total and the side, and `startNewSet()` clears both. |
| `lib/ai/types.ts` | `SessionStats` gets an optional `sideReps`, saved in history and sent to the AI coach. |
| `components/camera/WorkoutSession.tsx` | Uses `RepTracker`, speaks "Left 5" / "Right 4" for sided exercises, and shows the side in the angle readout. |
| `components/hud/RepCounter.tsx` | An optional small "L x · R y" line under the total. |
| `components/summary/SessionSummaryModal.tsx` | The Reps box shows "L x R y" for sided exercises. |
| Tests | New `lib/exercises/repTracker.test.ts` (11): alternating and simultaneous curls, a hidden arm, the right-arm elbow check, lunge legs credited correctly even when the back knee bends more, and squats counted from the right side. 2 new store tests for side counts. |

**Extra manual checks:**
- Alternate curls (left, right, left…): L and R go up separately, and the voice says the side.
- Curl both arms together: each counter goes up by one per rep.
- Lunge with alternating legs, side-on: L and R match the leg you stepped forward with.
- Turn the other way for squats and push-ups: counting still works, and the readout shows "Right …".

---

# AI Gym Coach v1.2: Gym Equipment Exercises

Adds five exercises that need gym equipment, built on v1.1 (commit `cfe7a97`). **Checks:** 107 of 107 tests pass (22 new), and type check, lint and build pass.

| Exercise | Equipment | Camera | Counting angle | Down / up | Posture checks (spoken message) |
|----------|-----------|--------|----------------|-----------|---------------------------------|
| Barbell Bench Press | Barbell, bench | Side-on, level with the bench | Shoulder–elbow–wrist | 95° / 155° | Forearm tilted more than 25° in the lower half ("Stack your wrists over your elbows"). Only counts while the hands are above the shoulder. |
| Lat Pulldown | Cable machine | Facing, in front of the machine | Shoulder–elbow–wrist | 90° / 150° | Wrists at different heights ("Pull both arms evenly"). Only counts while the hands are at or above shoulder height. |
| Barbell Deadlift | Barbell | Side-on | Shoulder–hip–knee (hip hinge) | 100° / 165° | Knee below 85° at the bottom ("Hinge at your hips, don't squat the lift"). Wrist far in front of the ankle ("Keep the bar close to your legs"). |
| Barbell Row | Barbell | Side-on | Shoulder–elbow–wrist | 100° / 155° | Torso less than 45° forward ("Hinge further forward, chest toward the floor"). Only counts while hinged more than 30°. |
| Tricep Pushdown | Cable machine | Side-on | Shoulder–elbow–wrist | 95° / 155° | Upper arm more than 30° from the torso ("Keep your elbows pinned to your sides"). Torso leaning more than 25° ("Stand tall, don't lean over the bar"). |

All thresholds are **starting values**; tune them with a real camera at the gym.

**Files changed:**

| File | Change |
|------|--------|
| `lib/exercises/list.ts` | New `requiresGym` field on every exercise (the original six are `false`), a new `"back"` muscle group, and the five exercises. |
| `lib/exercises/configs.ts` | The five configs, plus a shared `torsoLeanDeg()` helper. |
| `app/workout/page.tsx` | The picker shows home exercises first, then a **Gym equipment** section using the same card style. |
| `lib/recommend/nextExercise.ts` | New `allowedNextExercises()`. After a home exercise, "Next up" never suggests a gym exercise; after a gym exercise, anything can be suggested. |
| `app/api/next-exercise/route.ts`, `lib/ai/buildNextExercisePrompt.ts`, `components/summary/NextExerciseCard.tsx` | The AI prompt, the JSON schema and the reply check all use that same allowed list, so the AI can't break the rule either. |
| `lib/ai/buildPlanPrompt.ts` | Gym exercises are marked "(gym)" in the home-page plan prompt, and the AI is asked to prefer home exercises for a first session. |
| Tests | New `lib/exercises/gymExercises.test.ts` (19): each exercise counts reps, its posture rules fire, and position checks stop false reps. 3 new gym-rule tests: 2 in the recommender, 1 in the reply checker. The plan-prompt test now also checks the gym exercise names. |

**Extra manual checks (at the gym):** do 8–10 reps of each exercise with the camera placed as the tip says, and compare the app's count with your own. During the row, stand up between sets (no extra reps). During the pulldown, drop your hands to your lap (no extra reps).

---

# AI Gym Coach v1.1: What Changed

This upgrade is built on commit `968a44d` (15 Sep 2026). The look of the app is unchanged. The only new things on screen are:

- three new exercise cards
- a "Next up" card and new buttons in the end-of-set popup
- a "Camera paused" screen between sets
- one "Camera tip" line under the camera

**Checks run on this version:** 85 of 85 tests pass (35 old, 50 new). `npx tsc --noEmit`, `npm run lint` and `npm run build` also pass.

---

## Summary

| # | Change | Type |
|---|--------|------|
| 1 | Voice cues, rep counting and the camera now stop when a set ends | Bug fix |
| 2 | Gemini calls moved to Google's new SDK and a current model | Bug fix |
| 3 | Bicep-curl threshold 30° → 40°; plan fallback used the oldest session; exercise names were hard-coded in the AI prompt | Bug fixes |
| 4 | "Next up": suggests the next exercise after every set | New feature |
| 5 | Three new exercises: Lunge, Shoulder Press, Lateral Raise | New feature |

---

## 1. Set-end bug: voice, reps and camera kept running

**What users saw:** after pressing **End session**, the camera stayed on and the voice kept giving posture cues (for example "Keep your elbow tucked in") behind the summary popup. Reps could also keep counting behind it.

**Why it happened:**
1. Pose tracking never stopped. `<PoseCanvas active={cameraReady}>` stayed on while the popup was open, so every frame still ran the rep counter and form rules.
2. Every `speak()` call cancelled whatever was speaking, so a posture cue cut off "Set complete" and the popup's ▶ Play summary.
3. Form rules were checked on every frame, even while resting or walking to the laptop.
4. The camera could only be stopped by leaving the page.
5. "Done" restarted the session clock straight away.
6. Speech wasn't cancelled when leaving the page.

**What changed:**

| File | Change |
|------|--------|
| `lib/store/sessionStore.ts` | New `phase: "active" \| "summary"` with `setPhase()` and `startNewSet()`. `startNewSet()` clears reps and faults, restarts the clock and sets the phase back to `"active"`. |
| `lib/audio/speak.ts` | Rewritten with two priorities. A **cue** (posture or rep number) is rate-limited and is dropped while cues are off or while an announcement is playing. An **announcement** ("Set complete…", ▶ Play) always plays. New `stopSpeaking()` and `setCuesEnabled()`. |
| `lib/exercises/activityGate.ts` | **New.** Posture cues are only given while the joint angle has moved at least 12° in the last 3 seconds, or the user is mid-rep. Rep counting doesn't depend on it. |
| `components/camera/CameraFeed.tsx` | New `enabled` prop. When it is `false`, the camera stream is stopped (camera light off) and "Camera paused" is shown. When it is `true` again, the camera restarts. |
| `components/camera/WorkoutSession.tsx` | **End session** now: (1) sets the phase to `"summary"`, (2) calls `stopSpeaking()`, (3) announces "Set complete". Tracking and the camera are switched off while the popup is open, and every frame is ignored unless the phase is `"active"`. Speech is stopped when leaving the page. |
| `components/summary/SessionSummaryModal.tsx` | "Done" is replaced by **Start next set** (same exercise; turns the camera back on) and **Finish** (goes to History). ▶ Play is now an announcement, so cues can't cut it off. |

---

## 2. Gemini SDK and model (AI summaries were falling back every time)

Google removed the Generative AI module of `@google-cloud/vertexai` on **24 Jun 2026**, and retired `gemini-2.5-flash` on Vertex AI on **20 Oct 2026**. Because the routes catch errors, the app showed the fixed fallback text for every summary and plan.

| File | Change |
|------|--------|
| `package.json` / `package-lock.json` | Removed `@google-cloud/vertexai` and the unused `@google/generative-ai`. Added `@google/genai` (Google's replacement SDK). |
| `lib/ai/geminiClient.ts` | Rewritten with `GoogleGenAI({ vertexai: true, … })`. It still reads the same `secrets.json` service-account key. The new helper `generateText(prompt, config?)` replaces `getGeminiModel()` and `extractResponseText()`. The model comes from `GEMINI_MODEL` and defaults to `gemini-3.8-flash`. |
| `app/api/feedback/route.ts`, `app/api/plan/route.ts` | Use `generateText()`. The response JSON is the same as before, including `fallback: true` on failure. |
| `.env.local.example`, `render.yaml` | Added `GEMINI_MODEL=gemini-3.8-flash`. |

**Action for you:** if Google retires that model later, change `GEMINI_MODEL` in `.env.local` and in Render's Environment tab. No code change is needed.

---

## 3. Small fixes

| File | Change |
|------|--------|
| `lib/exercises/configs.ts` | **Bicep-curl `downThresholdDeg` 30 → 40.** The research simulation showed that with the 1€ filter's ~100 ms lag, 30° misses about 3 of every 20 curls. 40° counted exactly in 98% of trials at 1% landmark noise. |
| `lib/ai/fallbacks.ts` | **New.** `fallbackSummary` and `fallbackPlan` moved here from the routes so they can be tested. **Bug fix:** `fallbackPlan` used `history[history.length - 1]`, the *oldest* session, because history is stored newest first. It now uses `history[0]`. |
| `lib/ai/buildPlanPrompt.ts` | The exercise list in the prompt is built from `EXERCISES` instead of the hard-coded "bicep curl, squat, or push-up", so new exercises appear automatically. |

---

## 4. New feature: "Next up" after every set

When the summary popup opens, a **Next up** card suggests the next exercise and a rep target, with a **Start <exercise> →** button.

| File | Change |
|------|--------|
| `lib/exercises/list.ts` | Each exercise now has `muscleGroup`, `region` (upper/lower), `defaultTargetReps` and `cameraTip`. |
| `lib/recommend/nextExercise.ts` | **New.** Rule-based recommender. It never repeats the exercise just done, prefers a different body region and then a different muscle group, and picks the one done least recently. Target reps = last attempt × 1.1, rounded and kept between 5 and 25; if never done, the exercise's default. It returns a one-sentence reason. |
| `lib/recommend/parseSuggestion.ts` | **New.** Checks Gemini's reply: the id must be a real exercise (not the one just done), reps a whole number from 3 to 30, and the reason no more than 200 characters. |
| `lib/ai/buildNextExercisePrompt.ts` | **New.** Prompt that lists only the allowed exercise ids. |
| `app/api/next-exercise/route.ts` | **New.** `POST { justCompleted, history }` → `{ suggestion, fallback? }`. Asks Gemini for JSON using a response schema. Any error or invalid reply returns the rule-based suggestion. Only session statistics are sent, never video or body points. |
| `components/summary/NextExerciseCard.tsx` | **New.** Shows the rule-based suggestion instantly, then swaps in the AI one if a valid answer arrives within 5 seconds. |
| `app/workout/[exerciseId]/page.tsx` | `WorkoutSession` is keyed by exercise id, so moving to the suggested exercise starts a fresh session. |

---

## 5. New feature: Lunge, Shoulder Press, Lateral Raise

**Engine changes** (the three existing exercises behave exactly as before):

| File | Change |
|------|--------|
| `lib/exercises/types.ts` | Three optional settings on `ExerciseConfig`: `primaryAngle(frame)` (custom angle for counting), `isInPosition(frame)` (when it is false, counting freezes and form rules are skipped) and `isVisible(frame)` (custom visibility check). |
| `lib/exercises/primary.ts` | **New.** Helpers that apply those settings: `computePrimaryAngle`, `isPrimaryVisible`, `isInWorkingPosition`. |
| `lib/exercises/feedback.ts` | Skips rules when out of position, and uses the custom angle when an exercise defines one. |
| `lib/exercises/configs.ts` | Added `LEFT_FOOT_INDEX` (31) and `RIGHT_FOOT_INDEX` (32), plus the three configs below. |
| `components/camera/WorkoutSession.tsx` | Uses the helpers above, and shows the exercise's camera tip under the camera. |

**The exercises.** All thresholds are **starting values**; tune them with a real camera.

| Exercise | Counting angle | Down / up | Posture checks (spoken message) |
|----------|---------------|-----------|---------------------------------|
| Lunge (side-on) | The more bent knee (front leg), hip–knee–ankle | 105° / 160° | Torso leaning more than 25° ("Keep your torso upright"). Front knee past the toes near the bottom ("Keep your front knee behind your toes"). |
| Shoulder Press (facing camera) | Left shoulder–elbow–wrist | 95° / 155° | Only counts while the hands are at or above shoulder height, so letting the arms hang down never counts as a rep. Shoulder–hip–knee below 160° ("Don't lean back, squeeze your glutes"). Wrists at different heights ("Press both arms evenly"). |
| Lateral Raise (facing camera) | Left hip–shoulder–elbow (arm raise) | 30° / 75° | Above 110° ("Stop at shoulder height"). Elbow below 140° once the arm is raised ("Keep your arms almost straight"). |

---

## New tests (50)

| File | What it proves |
|------|----------------|
| `lib/audio/speak.test.ts` (6) | A cue never interrupts an announcement, `stopSpeaking()` blocks cues until they're re-enabled, announcements still play, and the gap rule works. |
| `lib/exercises/activityGate.test.ts` (5) | Holding still gives false, repeated movement gives true, it turns false again after stopping, and mid-rep is always true. |
| `lib/store/sessionStore.test.ts` (3) | `startNewSet()` resets reps, faults, phase and clock. |
| `lib/recommend/nextExercise.test.ts` (10) | No repeat, region switch, least recent first, different muscle group, and the target-rep rounding and limits. |
| `lib/recommend/parseSuggestion.test.ts` (5) | Unknown ids, out-of-range reps, bad reasons and bad JSON are all rejected. |
| `lib/ai/fallbacks.test.ts` (5) | The plan fallback uses the newest session, and the prompt lists all 6 exercises. |
| `lib/exercises/newExercises.test.ts` (16) | Each new exercise counts reps and its posture rules fire (and stay quiet on good form). The shoulder press doesn't count a rep with the arms down, and the curl threshold is 40°. |

---

## Manual test checklist (real browser, real camera)

The automated tests can't use a camera. Run `npm run dev`, open Chrome and check:

1. **Bicep curl:** do 10 reps, then **End session**. No posture cues after the popup opens, the count stays at 10, and the camera light goes off.
2. Press **▶ Play**: the summary plays all the way through.
3. **Start next set**: the camera comes back and the count starts from 0.
4. Stand still or walk around for 10 s in the middle of a set: no posture cues.
5. The **Next up** card shows a different exercise, and its button opens it.
6. **Lunge** (side-on), **Shoulder Press** and **Lateral Raise** (facing the camera): do 10 reps each and compare the app's count with your own. During the press, let your arms hang: no extra reps.
7. Curl at normal speed: no missed reps (checks the 40° threshold).
8. Turn off the internet or remove `secrets.json`: the summary and Next up still show fallback text.

If any threshold feels wrong, adjust it in `lib/exercises/configs.ts`.

---

## Before you push

- Copy this folder's contents over your local repo (it has no `.git` folder, no `node_modules` and no `secrets.json`). Then run `npm install`, `npm test` and `npm run build`.
- Keep `secrets.json` out of git (it's already in `.gitignore`).
- On Render, add `GEMINI_MODEL=gemini-3.8-flash` to the environment, or redeploy from `render.yaml`.
