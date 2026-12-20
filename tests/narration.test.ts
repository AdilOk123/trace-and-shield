import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluateRound } from "../src/lib/evaluateRound";
import { ROUTES } from "../src/lib/fixtures";
import { LEVELS } from "../src/lib/levels";
import { audioOf, cueAfter, debriefVoice, RECORDED, script, SYNTHETIC, verdictVoice } from "../src/lib/narration";
import { buildSteps } from "../src/lib/validation";

const audit = LEVELS[2];

/** Plays a route move by move and collects what the handler says after each. */
function cues(route: "naive" | "solution", level = audit) {
  const steps = buildSteps(ROUTES[level.id][route], level).steps;
  const heard: string[] = [];
  return steps.map((_, i) => {
    const v = cueAfter(steps.slice(0, i), steps.slice(0, i + 1), level, heard);
    if (v) heard.push(v.id);
    return v?.id ?? null;
  });
}

describe("narration", () => {
  it("speaks at discoveries and consequences, once each, and stays quiet otherwise", () => {
    expect(cues("solution")).toEqual(["n3-first-sink", null, "n3-first-link", null, "n3-key-clean"]);
    expect(cues("naive")).toEqual(["n3-first-sink", "n3-first-link", null, "n3-key-over"]);
  });

  it("narrates only the one finished case", () => {
    for (const level of LEVELS.slice(0, 2)) {
      expect(script(level)).toEqual([]);
      expect(cues("naive", level).every((c) => c === null)).toBe(true);
      expect(debriefVoice(level)).toBeNull();
    }
  });

  it("gives the verdict line the engine's outcome earns", () => {
    const end = (route: "naive" | "solution") => verdictVoice(evaluateRound(buildSteps(ROUTES[audit.id][route], audit).steps, audit), audit)!.id;
    expect(end("solution")).toBe("n3-escaped");
    expect(end("naive")).toBe("n3-short"); // under his limit, but the audit failed
  });

  it("keeps lines short, ids unique, and every line in the recording script", () => {
    const lines = script(audit);
    const doc = readFileSync("docs/NARRATION.md", "utf8");
    expect(new Set(lines.map((l) => l.id)).size).toBe(lines.length);
    for (const l of lines) {
      expect(l.text.length).toBeLessThanOrEqual(140);
      expect(doc).toContain(l.id);
      expect(doc).toContain(l.text);
    }
  });

  it("only claims recordings that exist on disk", () => {
    const ids = new Set(script(audit).map((l) => l.id));
    for (const id of RECORDED) {
      expect(ids.has(id)).toBe(true);
      expect(existsSync(`public/narration/${id}.mp3`)).toBe(true);
    }
  });

  it("voices only the handler, says which takes are synthetic, and lets a human take win", () => {
    const lines = script(audit);
    for (const id of SYNTHETIC) {
      const line = lines.find((l) => l.id === id);
      expect(line?.who).toBe("handler");
      expect(existsSync(`public/narration/synthetic/${id}.wav`)).toBe(true);
      expect(audioOf(id)).toEqual(RECORDED.has(id) ? { src: `/narration/${id}.mp3`, human: true } : { src: `/narration/synthetic/${id}.wav`, human: false });
    }
    expect(lines.filter((l) => l.who === "watcher").every((l) => audioOf(l.id) === null)).toBe(true);
  });
});
