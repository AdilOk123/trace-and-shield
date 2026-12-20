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
  { id: "shift", name: "Night shift", glyph: "5", line: "Finish 5 night jobs.", has: (s) => s.jobs >= 5 },
  { id: "rivals", name: "Old rivals", glyph: "20", line: "Finish 20 night jobs. He knows you by now.", has: (s) => s.jobs >= 20 },
  { id: "home", name: "Home", glyph: "H", line: "Put 5 things in your safehouse.", has: (s) => s.owned.length >= 5 },
];

export const earnedIds = (s: Save) => MEDALS.filter((m) => m.has(s)).map((m) => m.id);
