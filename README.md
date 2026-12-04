# AI Gym Coach

A personal trainer that runs in your web browser. Pick an exercise, allow the camera, and start training: the app draws a skeleton on your body, counts your reps, and tells you out loud when your form slips, such as "Push your knees out". After each set, an AI coach writes a short summary and suggests what to do next.

**Your video never leaves your device.** All pose tracking, rep counting and form checks run inside the browser. Only a small summary (exercise, reps, time, fault counts) is sent to the server for the AI coach.

Minor Project, B.Tech IT (Semester VII), Guru Tegh Bahadur Institute of Technology (GGSIPU), New Delhi.
Team: Lakshay Punia, Meshna Singh, Kamal Kishore Pandey, Arpit Vats. Guide: Dr. Amandeep Kaur, Head, Department of IT.

> **What's new:** v1.3 counts left and right reps separately for bicep curls and lunges, and squats and push-ups now track whichever side faces the camera. v1.2 added five gym-equipment exercises (bench press, lat pulldown, deadlift, barbell row, tricep pushdown). In v1.1, the voice and camera stop when a set ends, a "Next up" suggestion appears after every set, three home exercises were added, and the AI moved to Google's new SDK. See [CHANGES.md](CHANGES.md) for every change, file by file.

---

## Features

- **Live pose tracking:** Google's BlazePose Lite model (MediaPipe) finds 33 body points every frame, in the browser, using WebAssembly and the GPU, with automatic CPU fallback.
- **Rep counting:** a state machine with two thresholds counts only full reps. A 150 ms debounce and a visibility check stop false counts.
- **Form correction by voice:** per-exercise posture rules. A cue is spoken once when a fault starts, and only while you're actually moving.
- **Clean set flow:** **End session** stops tracking, voice cues and the camera. **Start next set** turns them back on.
- **AI coach:** Gemini (via Google Vertex AI) writes a 2–3 sentence summary after each set and a suggested workout on the home page, with rule-based fallbacks if the AI is unavailable.
- **Next up:** after each set, suggests the next exercise and a rep target. It rotates body areas, favours what you haven't done recently, and builds on your last attempt.
- **History:** every session is saved in your browser and charted.
- **Light and dark themes.**

## Exercises

| Exercise | Camera position | Counts on | Form checks |
|----------|-----------------|-----------|-------------|
| Bicep Curl | Facing, both arms in frame | Elbow angle, **each arm counted separately** (L/R) | Elbow swinging out (both arms) |
| Squat | Facing, full body | Knee angle (side facing the camera) | Knees caving in, chest dropping |
| Push-up | Side-on (either way), full body | Elbow angle (side facing the camera) | Hips sagging |
| Lunge | Side-on, full body | Front knee angle, **reps credited to the front leg** (L/R) | Torso leaning, front knee past toes |
| Shoulder Press *(new)* | Facing, head to hips | Elbow angle (hands above shoulders) | Leaning back, uneven arms |
| Lateral Raise *(new)* | Facing, both arms | Arm raise angle | Raising too high, bent elbows |

**Gym equipment** *(v1.2)*

| Exercise | Equipment | Camera position | Counts on | Form checks |
|----------|-----------|-----------------|-----------|-------------|
| Barbell Bench Press | Barbell, bench | Side-on, level with the bench | Elbow angle (hands above shoulders) | Wrists not stacked over elbows |
| Lat Pulldown | Cable machine | Facing, in front of the machine | Elbow angle (hands above shoulders) | Uneven pull |
| Barbell Deadlift | Barbell | Side-on | Hip hinge angle | Squatting the lift, bar drifting forward |
| Barbell Row | Barbell | Side-on | Elbow angle (while hinged) | Not hinged far enough |
| Tricep Pushdown | Cable machine | Side-on | Elbow angle | Elbows drifting, leaning over the bar |

After a home exercise, "Next up" only suggests home exercises; after a gym exercise it can suggest anything.

## Tech stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · MediaPipe Tasks Vision (BlazePose Lite) · Zustand · Recharts · Google Gen AI SDK (`@google/genai`, Vertex AI) · Vitest · Deployed on Render.

## Getting started

Requirements: Node.js 20+ and a webcam. Use Chrome or Edge for the best speech support.

```bash
npm install
cp .env.local.example .env.local   # optional settings: region and model
npm run dev                        # open http://localhost:3000
```

### AI coach setup (optional)

The app works without this; it uses rule-based summaries instead. To turn on Gemini:

1. Create a Google Cloud service account with access to Vertex AI, and download its JSON key.
2. Save it as `secrets.json` in the project root (see `secrets.example.json`). **Never commit it**; it is already in `.gitignore`.
3. Optional, in `.env.local`:
   - `GEMINI_LOCATION` (default `us-central1`)
   - `GEMINI_MODEL` (default `gemini-3.8-flash`)

## Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit tests (Vitest, 120 tests) |
| `npm run lint` | ESLint |
| `npm run research` | Re-runs the research simulation behind the paper and slides (see `research/README.md`) |

## Project structure

```
app/
  page.tsx                    Home page
  workout/                    Exercise picker and live workout page
  history/                    Session history and chart
  api/feedback/               AI session summary
  api/plan/                   AI suggested workout (home page)
  api/next-exercise/          AI "Next up" suggestion (v1.1)
components/
  camera/                     CameraFeed, PoseCanvas, WorkoutSession
  hud/                        Rep counter, angle readout, form banner
  summary/                    Summary popup, Next up card, suggested workout card
lib/
  pose/                       Model loading, 1€ smoothing filter
  geometry/                   Joint angle maths
  exercises/                  Exercise list, configs, rep FSM, form rules, activity gate
  recommend/                  Next-exercise recommender and AI reply checker (v1.1)
  ai/                         Gemini client, prompts, fallbacks
  audio/                      Speech with cue/announcement priorities
  store/                      Zustand session store
  storage/                    Local history (localStorage)
```

## Documentation

- [CHANGES.md](CHANGES.md): what changed in v1.1, file by file, plus a manual test checklist.
- [TECHNICAL_DETAILS.md](TECHNICAL_DETAILS.md): how every part works, in depth.
- [DEPLOY.md](DEPLOY.md): deploying to Render.
- [research/README.md](research/README.md): the research simulation and how to re-run it.

## Privacy

Camera frames and body landmarks are processed only in the browser and are never uploaded or stored. The server receives only aggregate session statistics, and the Google Cloud key is used only on the server.
