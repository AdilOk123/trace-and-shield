import { LEVELS } from "../../lib/levels"; // relative: vitest has no @/ alias
import type { Save } from "./store";

export interface Medal {
  id: string;
  name: string;
  glyph: string;
  line: string; // how you earn it, in his world
  has: (s: Save) => boolean;
}

const story = (s: Save) => LEVELS.map((l) => s.best[l.id]?.rank);
const dailyDays = (s: Save) => new Set(Object.keys(s.best).filter((k) => k.startsWith("daily-")).map((k) => Number(k.slice(6))));

/** Daily nights played in a row, ending today (or yesterday, if today isn't played yet). */
export function dailyStreak(s: Save, today: number): number {
  const days = dailyDays(s);
  let d = days.has(today) ? today : today - 1;
  let n = 0;
  while (days.has(d--)) n++;
  return n;
}

/** The longest run of daily nights in a row, ever. */
export function longestStreak(s: Save): number {
  const days = dailyDays(s);
  let best = 0;
  for (const d of days) {
    if (days.has(d - 1)) continue; // count each run once, from its first night
    let n = 1;
    while (days.has(d + n)) n++;
    best = Math.max(best, n);
  }
  return best;
}
const cleared = (r: string | undefined) => r !== undefined && r !== "F";

/** Medals are read straight from the save, so old saves earn them too and nothing new is stored. */
export const MEDALS: Medal[] = [
  { id: "lesson", name: "Lesson learned", glyph: "!", line: "Get caught once. Everybody does.", has: (s) => s.dossier.caught > 0 },
  { id: "slipped", name: "Slipped away", glyph: "~", line: "Vanish on any night.", has: (s) => s.jobs > 0 || Object.values(s.best).some((b) => cleared(b.rank)) },
  { id: "ghost", name: "Ghost", glyph: "S", line: "Leave not a single thread: rank S.", has: (s) => Object.values(s.best).some((b) => b.rank === "S") },
  { id: "trilogy", name: "Three nights", glyph: "III", line: "Clear all three story nights.", has: (s) => story(s).every(cleared) },
  { id: "phantom", name: "Phantom", glyph: "SSS", line: "Rank S on all three story nights.", has: (s) => story(s).every((r) => r === "S") },
  { id: "selective", name: "Need to know", glyph: "K", line: "Rank S on Selective Audit: the auditor sees one chest, never the other.", has: (s) => s.best[LEVELS[2].id]?.rank === "S" },
  { id: "daily", name: "Regular", glyph: "D", line: "Clear a daily night.", has: (s) => Object.entries(s.best).some(([id, b]) => id.startsWith("daily-") && cleared(b.rank)) },
  { id: "owl", name: "Night owl", glyph: "3×", line: "Play the daily night three nights in a row.", has: (s) => longestStreak(s) >= 3 },
  { id: "shift", name: "Night shift", glyph: "5", line: "Finish 5 night jobs.", has: (s) => s.jobs >= 5 },
  { id: "rivals", name: "Old rivals", glyph: "20", line: "Finish 20 night jobs. He knows you by now.", has: (s) => s.jobs >= 20 },
  { id: "home", name: "Home", glyph: "H", line: "Put 5 things in your safehouse.", has: (s) => s.owned.length >= 5 },
];

export const earnedIds = (s: Save) => MEDALS.filter((m) => m.has(s)).map((m) => m.id);
