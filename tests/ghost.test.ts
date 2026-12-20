import { describe, expect, it } from "vitest";
import { adapt, EMPTY_DOSSIER, fileRound, habit, noticeHabit } from "../src/lib/dossier";
import { evaluateRound } from "../src/lib/evaluateRound";
import { ROUTES } from "../src/lib/fixtures";
import { dailyJob, dayNumber, makeJob } from "../src/lib/jobs";
import { freshAddress, LEVELS } from "../src/lib/levels";
import { previewMove, watcherSenses } from "../src/lib/senses";
import { solveLevel } from "../src/lib/solver";
import { buildSteps } from "../src/lib/validation";

const [glass, timing, audit] = LEVELS;
const stepsOf = (route: keyof (typeof ROUTES)[string], i: number) => buildSteps(ROUTES[LEVELS[i].id][route], LEVELS[i]).steps;

describe("solveLevel: the ghost route", () => {
  it("finds a no-signal route (rank S) for every story level", () => {
    expect(LEVELS.map((l) => solveLevel(l)?.result.battle.rank)).toEqual(["S", "S", "S"]);
  });

  it("keeps more than the hand-written solutions", () => {
    expect(solveLevel(glass)!.result.battle.kept).toBe(106);
    expect(solveLevel(timing)!.result.battle.kept).toBe(103);
    expect(solveLevel(audit)!.result.battle.kept).toBe(57);
  });

  it("is deterministic and only uses fresh addresses for your own coins", () => {
    const a = solveLevel(glass)!;
    expect(solveLevel(glass)!.drafts).toEqual(a.drafts);
    const own = a.drafts.filter((d) => d.kind === "unshield").map((d) => (d.kind === "unshield" ? d.address : ""));
    expect(own).toEqual([freshAddress(1), freshAddress(2)]);
  });

  it("returns null when no route can win", () => {
    expect(solveLevel({ ...glass, targetPayout: 500 })).toBeNull();
  });
});

describe("watcherSenses: what he is watching right now", () => {
  it("the Lamp watches exits for the timing window after a deposit, then goes dark", () => {
    const after = watcherSenses(buildSteps([{ kind: "shield", amount: 99 }], glass).steps, glass);
    expect(after.lamp).toEqual([{ txId: "tx-1", tick: 0, until: 3, ticksLeft: 3 }]);
    const waited = watcherSenses(buildSteps([{ kind: "shield", amount: 99 }, { kind: "wait", ticks: 3 }], glass).steps, glass);
    expect(waited.lamp).toEqual([]);
  });

  it("the Scale remembers deposits ± tolerance, the Eye remembers addresses", () => {
    const s = watcherSenses(stepsOf("naive", 0), glass);
    expect(s.scale).toEqual([{ txId: "tx-1", amount: 99, low: 96, high: 102 }]);
    expect(s.eye).toEqual([glass.sourceAddress]);
  });

  it("previewMove names exactly the rules a move would fire", () => {
    const steps = buildSteps([{ kind: "shield", amount: 99 }], glass).steps;
    expect(previewMove(steps, { kind: "unshield", amount: 98, address: glass.sourceAddress }, glass).fires.sort()).toEqual(
      ["ADDRESS_REUSE", "AMOUNT_MATCH", "TIMING_WINDOW"],
    );
    expect(previewMove(steps, { kind: "unshield", amount: 50, address: freshAddress(1) }, glass).fires).toEqual(["TIMING_WINDOW"]);
    expect(previewMove(steps, { kind: "unshield", amount: 500, address: freshAddress(1) }, glass).ok).toBe(false);
  });
});

describe("dossier: the Watcher learns your habits", () => {
  it("files the shortest gap and closest amount of a round", () => {
    const steps = stepsOf("solution", 1);
    const d = fileRound(EMPTY_DOSSIER, steps, evaluateRound(steps, timing));
    expect(d).toMatchObject({ rounds: 1, caught: 0, gaps: [5], margins: [48] });
  });

  it("needs a habit seen twice before adapting, then widens only what you exploit", () => {
    expect(habit([4])).toBeNull();
    const d = { ...EMPTY_DOSSIER, rounds: 3, gaps: [4, 5, 4], margins: [5, 6, 5] };
    const { level, adaptations } = adapt(glass, d);
    expect(level.timingWindow).toBe(4);
    expect(level.tickLimit).toBe(glass.tickLimit + 1);
    expect(level.amountTolerance).toBe(5);
    expect(adaptations.map((a) => a.field)).toEqual(["timingWindow", "amountTolerance"]);
    expect(glass.timingWindow).toBe(3); // the story level is untouched
  });

  it("notices when a withdrawal repeats a habit from his file", () => {
    const route = (wait: number, amount: number) =>
      buildSteps([{ kind: "shield", amount: 99 }, { kind: "wait", ticks: wait }, { kind: "unshield", amount, address: freshAddress(1) }], glass).steps;
    const file = { ...EMPTY_DOSSIER, rounds: 2, gaps: [4, 4], margins: [5, 5] };
    // every move takes a tick, so waiting 3 surfaces 4 ticks after the dive
    expect(noticeHabit(file, route(3, 60))).toMatch(/^4 ticks/);
    expect(noticeHabit(file, route(4, 94))).toMatch(/^5 lighter/);
    expect(noticeHabit(file, route(4, 60))).toBeNull();
    expect(noticeHabit(EMPTY_DOSSIER, route(3, 94))).toBeNull(); // no file yet
    expect(noticeHabit(file, route(3, 60).slice(0, 2))).toBeNull(); // last move isn't a withdrawal
  });
});

describe("makeJob: night jobs", () => {
  it("every job is winnable, deterministic and varied", () => {
    const jobs = Array.from({ length: 30 }, (_, i) => makeJob(i + 1, EMPTY_DOSSIER));
    for (const j of jobs) expect(j.ghost.result.outcome).toBe("victory");
    expect(makeJob(7, EMPTY_DOSSIER).level).toEqual(jobs[6].level);
    expect(new Set(jobs.map((j) => j.client)).size).toBeGreaterThan(4);
    expect(jobs.some((j) => j.level.audit)).toBe(true);
  });

  it("is tuned against the dossier and still winnable", () => {
    const d = { ...EMPTY_DOSSIER, rounds: 4, gaps: [6, 6, 6], margins: [9, 9, 9] };
    const jobs = Array.from({ length: 20 }, (_, i) => makeJob(i + 1, d));
    expect(jobs.some((j) => j.adaptations.length > 0)).toBe(true);
    for (const j of jobs) expect(j.ghost.result.outcome).toBe("victory");
  });
});

describe("case file", () => {
  it("senseChecks explains every sense for one withdrawal", async () => {
    const { senseChecks } = await import("../src/lib/casefile");
    const steps = stepsOf("naive", 0);
    const c = senseChecks(steps, evaluateRound(steps, glass), glass, "tx-2")!;
    expect([c.eye.fired, c.scale.fired, c.lamp.fired]).toEqual([true, true, true]);
    const ghost = solveLevel(glass)!;
    const g = buildSteps(ghost.drafts, glass).steps;
    const gc = senseChecks(g, ghost.result, glass, "tx-3")!;
    expect([gc.eye.fired, gc.scale.fired, gc.lamp.fired]).toEqual([false, false, false]);
    expect(gc.lamp.text).toBe("4 ticks after the last dive. The lamp only watches 3.");
    expect(senseChecks(steps, evaluateRound(steps, glass), glass, "tx-1")).toBeNull();
  });

  it("explainFixes gives one fix per mistake with both routes' numbers", async () => {
    const { explainFixes } = await import("../src/lib/casefile");
    const steps = stepsOf("naive", 0);
    const fixes = explainFixes(glass, steps, evaluateRound(steps, glass), solveLevel(glass)!);
    expect(fixes).toHaveLength(3);
    expect(fixes[0]).toContain("t1-fresh-1, t1-fresh-2");
    expect(fixes[1]).toContain("55 + 42");
    expect(fixes[2]).toContain("waited 3 and surfaced 4 ticks after");
    const leak = stepsOf("naive", 2);
    expect(explainFixes(audit, leak, evaluateRound(leak, audit), solveLevel(audit)!).some((f) => f.startsWith("The key"))).toBe(true);
  });
});

describe("dailyJob: one night for everyone", () => {
  it("counts days from launch in UTC", () => {
    expect(dayNumber(Date.UTC(2026, 11, 20, 0, 0))).toBe(1);
    expect(dayNumber(Date.UTC(2026, 11, 20, 23, 59))).toBe(1);
    expect(dayNumber(Date.UTC(2026, 11, 21, 0, 0))).toBe(2);
  });

  it("is the same job for every player and ignores habits", () => {
    const a = dailyJob(3);
    expect(dailyJob(3)).toEqual(a);
    expect(a.adaptations).toEqual([]);
    expect(a.level.id).toBe("daily-3");
    expect(a.level.name.startsWith("Daily #3")).toBe(true);
    expect(dailyJob(4).level).not.toEqual(a.level);
  });

  it("is always winnable", () => {
    for (let d = 1; d <= 30; d++) expect(dailyJob(d).ghost.result.outcome).toBe("victory");
  });
});
