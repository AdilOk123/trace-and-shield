"use client";
import { useMemo, useSyncExternalStore } from "react";
import type { BattleResult, Rank } from "@/lib/types";

export type Best = Record<string, { rank: Rank; kept: number }>;

const KEY = "trace-shield-vault-v1";
const ORDER: Record<Rank, number> = { S: 3, A: 2, B: 1, F: 0 };
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const read = () => localStorage.getItem(KEY) ?? "{}";

/** Best result per level, kept in localStorage so the campaign survives a reload. */
export function useVault() {
  const raw = useSyncExternalStore(subscribe, read, () => "{}");
  const best: Best = useMemo(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, [raw]);

  function record(levelId: string, battle: BattleResult) {
    const old = best[levelId];
    const better = !old || ORDER[battle.rank] > ORDER[old.rank] || (battle.rank === old.rank && battle.kept > old.kept);
    if (!better) return;
    localStorage.setItem(KEY, JSON.stringify({ ...best, [levelId]: { rank: battle.rank, kept: battle.kept } }));
    listeners.forEach((l) => l());
  }

  const total = Object.values(best).reduce((sum, b) => sum + b.kept, 0);
  return { best, record, total };
}
