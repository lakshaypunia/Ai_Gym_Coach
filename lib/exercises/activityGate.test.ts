import { describe, expect, it } from "vitest";
import { ActivityGate } from "./activityGate";

describe("ActivityGate", () => {
  it("is false while the joint is held still", () => {
    const gate = new ActivityGate();
    let moving = true;
    for (let t = 0; t <= 4000; t += 100) moving = gate.update(165 + (t % 200 === 0 ? 1 : -1), t);
    expect(moving).toBe(false);
  });

  it("is true while moving through reps", () => {
    const gate = new ActivityGate();
    let moving = false;
    for (let t = 0; t <= 3000; t += 100) {
      const angle = 100 + 60 * Math.sin((2 * Math.PI * t) / 2000);
      moving = gate.update(angle, t);
    }
    expect(moving).toBe(true);
  });

  it("goes false again once the user stops for longer than the window", () => {
    const gate = new ActivityGate({ windowMs: 3000 });
    for (let t = 0; t <= 2000; t += 100) gate.update(t % 1000 < 500 ? 60 : 160, t);
    expect(gate.update(160, 2100)).toBe(true);
    let moving = true;
    for (let t = 2200; t <= 6000; t += 100) moving = gate.update(160, t);
    expect(moving).toBe(false);
  });

  it("is true mid-rep even without recent movement", () => {
    const gate = new ActivityGate();
    expect(gate.update(40, 0, true)).toBe(true);
  });

  it("reset() forgets earlier samples", () => {
    const gate = new ActivityGate();
    gate.update(60, 0);
    gate.update(160, 100);
    gate.reset();
    expect(gate.update(160, 200)).toBe(false);
  });
});
