import type { LevelConfig, StepDraft, TxStep } from "../src/lib/types";
import { buildSteps } from "../src/lib/validation";

/** Builds steps from drafts and fails the test if any draft is invalid. */
export function play(drafts: StepDraft[], level: LevelConfig): TxStep[] {
  const { steps, error } = buildSteps(drafts, level);
  if (error) throw new Error(`draft ${error.index + 1}: ${error.code} ${error.message}`);
  return steps;
}

export const shield = (amount: number, account?: string): StepDraft => ({ kind: "shield", amount, account });
export const unshield = (amount: number, address: string, account?: string): StepDraft => ({ kind: "unshield", amount, address, account });
export const wait = (ticks: number): StepDraft => ({ kind: "wait", ticks });
