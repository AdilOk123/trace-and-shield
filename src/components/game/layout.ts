import { freshAddress } from "@/lib/levels";
import type { LevelConfig } from "@/lib/types";

/** Scene coordinates. The SVG viewBox is W×H; HTML overlays use pct() to land on the same spots. */
export const W = 1600;
export const H = 760;
export const SURFACE = 548;
export const EYE = { x: 800, y: 119 };
export const LAMP = { x: 868, y: 262 };
export const YOUR_DOOR = { x: 196, y: 540 };
export const PILE = { x: 300, y: 488 };
export const PAYEE_DOOR = { x: 1530, y: 540 };
export const CHEST_Y = 690;

export const pct = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });

export const buoyX = (i: number) => 486 + i * 100;

export const chestX = (level: LevelConfig, account: string) =>
  level.accounts.length === 1 ? 760 : 604 + level.accounts.indexOf(account) * 312;

export function doorX(i: number, n: number, level: LevelConfig) {
  const max = level.audit ? 1428 : 1552;
  const step = n <= 1 ? 0 : Math.min(76, (max - 1172) / (n - 1));
  return 1172 + i * step;
}

export const doorsBuilt = (built: number) => Array.from({ length: built }, (_, i) => freshAddress(i + 1));

/** Where a withdrawal to `address` lands. */
export function doorAnchor(address: string, level: LevelConfig, built: number) {
  if (address === level.sourceAddress) return YOUR_DOOR;
  if (address === level.audit?.payeeAddress) return PAYEE_DOOR;
  const i = doorsBuilt(built).indexOf(address);
  return { x: doorX(Math.max(0, i), built, level), y: 540 };
}

/** Deterministic pseudo-random numbers for scenery, so it never shifts between renders. */
export function scatter(seed: number, n: number) {
  let s = seed;
  return Array.from({ length: n }, () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  });
}

export type Weather = "clear" | "rain" | "fog" | "snow";
const STORY_WEATHER: Record<string, Weather> = { "glass-wallet": "clear", "timing-trap": "rain", "selective-audit": "fog" };
/** Each night has its own sky. Cosmetic only: his senses work the same in any weather. */
export function weatherOf(levelId: string): Weather {
  if (STORY_WEATHER[levelId]) return STORY_WEATHER[levelId];
  let h = 0;
  for (const c of levelId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (["clear", "rain", "fog", "snow"] as const)[h % 4];
}
