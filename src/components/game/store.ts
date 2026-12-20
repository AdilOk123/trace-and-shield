"use client";
import { useSyncExternalStore } from "react";
import { bookCase, NEW_OPERATION, type Archetype, type Case, type OperationState } from "@/lib/cases";
import { EMPTY_DOSSIER, fileRound, type Dossier } from "@/lib/dossier";
import type { EvalResult, Rank, TxStep } from "@/lib/types";

/** Everything the player keeps between visits. Local to this browser only. */
export interface Save {
  best: Record<string, { rank: Rank; kept: number }>; // story levels and daily nights, by level id
  paid: Record<string, number>; // same keys: most coins already paid out
  earned: number;
  spent: number;
  owned: string[]; // safehouse items
  dossier: Dossier;
  jobs: number; // night jobs finished; also the next job's seed
  muted: boolean;
  cases: Partial<Record<Archetype, number>>; // contracts fulfilled per case type; older saves start at none
  op: OperationState; // Operation: Three Bridges, carried between stages
  voice: VoiceSettings; // the handler's narration
  guide: boolean; // the navigator panel is open during play
}

export interface VoiceSettings {
  audio: boolean; // play a line's recording when one exists
  volume: number; // 0..1
  subtitles: boolean;
}

const KEY = "trace-shield-save-v2";
const DEFAULT: Save = { best: {}, paid: {}, earned: 0, spent: 0, owned: [], dossier: EMPTY_DOSSIER, jobs: 0, muted: false, cases: {}, op: NEW_OPERATION, voice: { audio: true, volume: 0.8, subtitles: true }, guide: false };

const listeners = new Set<() => void>();
let cacheRaw: string | null = null;
let cache: Save = DEFAULT;

// Storage can be blocked (privacy settings) or full. Then the save lives in memory for this visit.
let blocked = false;
let memory: string | null = null;
function read(): string | null {
  if (blocked) return memory;
  try {
    return localStorage.getItem(KEY);
  } catch {
    blocked = true;
    return memory;
  }
}
function write(raw: string) {
  memory = raw;
  if (blocked) return;
  try {
    localStorage.setItem(KEY, raw);
  } catch {
    blocked = true;
  }
}

function load(): Save {
  const raw = read();
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;
  try {
    cache = raw ? { ...DEFAULT, ...JSON.parse(raw) } : DEFAULT;
  } catch {
    cache = DEFAULT;
  }
  return cache;
}

export function useSave(): Save {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    load,
    () => DEFAULT,
  );
}

/** The save as it is right now, for event handlers and effects that must not re-run when it changes. */
export const readSave = (): Save => load();

export function updateSave(fn: (s: Save) => Save) {
  write(JSON.stringify(fn(load())));
  listeners.forEach((l) => l());
}

export const balance = (s: Save) => s.earned - s.spent;

const ORDER: Record<Rank, number> = { S: 3, A: 2, B: 1, F: 0 };

export type RoundKind = { kind: "story"; index: number } | { kind: "job"; seed: number } | { kind: "daily"; day: number } | { kind: "case"; contract: Case };

/**
 * Books a finished round and returns the coins paid out.
 * Story levels and the daily night pay only what beats your previous best haul, so replaying
 * pays for improvement. Night jobs and cases pay everything you kept; a case adds its fee when the
 * contract is fulfilled. Every round goes into the Watcher's dossier.
 */
export function settleRound(round: RoundKind, levelId: string, steps: TxStep[], result: EvalResult): number {
  const s = load();
  const kept = result.battle.kept;
  let payout = kept;
  const next: Save = { ...s, dossier: fileRound(s.dossier, steps, result) };
  if (round.kind === "case") {
    const booked = bookCase(s, round.contract, steps, result);
    payout += booked.fee;
    Object.assign(next, booked.ledger);
  } else if (round.kind !== "job") {
    payout = Math.max(0, kept - (s.paid[levelId] ?? 0));
    next.paid = { ...s.paid, [levelId]: Math.max(kept, s.paid[levelId] ?? 0) };
    const old = s.best[levelId];
    const b = result.battle;
    if (!old || ORDER[b.rank] > ORDER[old.rank] || (b.rank === old.rank && kept > old.kept)) {
      next.best = { ...s.best, [levelId]: { rank: b.rank, kept } };
    }
  } else {
    // A lost job stays on the board so it can be retried; a won one is replaced by the next.
    next.jobs = s.jobs + (result.outcome === "victory" ? 1 : 0);
  }
  next.earned = s.earned + payout;
  updateSave(() => next);
  return payout;
}
