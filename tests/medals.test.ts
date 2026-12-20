import { describe, expect, it } from "vitest";
import { dailyStreak, earnedIds, longestStreak } from "../src/components/game/medals";
import type { Save } from "../src/components/game/store";
import { NEW_OPERATION } from "../src/lib/cases";
import { EMPTY_DOSSIER } from "../src/lib/dossier";

const blank: Save = { best: {}, paid: {}, earned: 0, spent: 0, owned: [], dossier: EMPTY_DOSSIER, jobs: 0, muted: false, cases: {}, op: NEW_OPERATION, voice: { audio: true, volume: 0.8, subtitles: true }, guide: false };

describe("medals: read straight from the save", () => {
  it("a new player has none", () => {
    expect(earnedIds(blank)).toEqual([]);
  });

  it("getting caught on the first night still earns one", () => {
    const s = { ...blank, best: { "glass-wallet": { rank: "F" as const, kept: 0 } }, dossier: { ...EMPTY_DOSSIER, rounds: 1, caught: 1 } };
    expect(earnedIds(s)).toEqual(["lesson"]);
  });

  it("a perfect campaign plus five jobs and a daily", () => {
    const S = { rank: "S" as const, kept: 100 };
    const s = { ...blank, best: { "glass-wallet": S, "timing-trap": S, "selective-audit": S, "daily-3": { rank: "B" as const, kept: 40 } }, jobs: 5 };
    expect(earnedIds(s)).toEqual(["slipped", "ghost", "trilogy", "phantom", "selective", "daily", "shift"]);
  });

  it("counts daily streaks from the save", () => {
    const B = { rank: "B" as const, kept: 1 };
    const s = { ...blank, best: { "daily-3": B, "daily-4": B, "daily-5": B, "daily-8": B, "daily-9": B } };
    expect(dailyStreak(s, 9)).toBe(2);
    expect(dailyStreak(s, 10)).toBe(2); // today not played yet: yesterday's run still counts
    expect(dailyStreak(s, 11)).toBe(0);
    expect(longestStreak(s)).toBe(3);
    expect(earnedIds(s)).toContain("owl");
    expect(earnedIds({ ...s, best: { "daily-8": B, "daily-9": B } })).not.toContain("owl");
  });

  it("an A on one night clears it but is not a phantom", () => {
    const s = { ...blank, best: { "glass-wallet": { rank: "S" as const, kept: 106 }, "timing-trap": { rank: "A" as const, kept: 90 }, "selective-audit": { rank: "S" as const, kept: 57 } } };
    expect(earnedIds(s)).toContain("trilogy");
    expect(earnedIds(s)).not.toContain("phantom");
  });
});
