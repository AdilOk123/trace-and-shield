import type { LevelConfig } from "./types";

/** Address rotation is a local wallet action (no fee, no tick): it just picks a new destination. */
export const freshAddress = (n: number) => `t1-fresh-${n}`;

// Each level is proven solvable (and its naive route proven to fail) in tests/levels.test.ts.
export const LEVELS: LevelConfig[] = [
  {
    id: "glass-wallet",
    name: "Glass Wallet",
    briefing:
      "Your wallet t1-glass-source is public. Move at least 90 units through the shielded pool to a destination the Watcher cannot tie back to you.",
    lesson:
      "The shielded pool hides the link, but withdrawing to an address you already used puts it right back. Rotate to a fresh address.",
    sourceAddress: "t1-glass-source",
    startingBudget: 100,
    targetPayout: 90,
    maxRisk: 60,
    fees: { shield: 1, unshield: 1 },
    tickLimit: 10,
    timingWindow: 3,
    amountTolerance: 3,
    accounts: ["main"],
    availableActions: ["shield", "unshield", "wait"],
    audit: null,
  },
  {
    id: "timing-trap",
    name: "The Timing Trap",
    briefing:
      "The Watcher now flags any withdrawal within 4 ticks of a deposit, and matching amounts. Deliver at least 90 units with risk 20 or lower, within 8 ticks.",
    lesson:
      "Fresh addresses are not enough. The window is inclusive: wait it out, and split amounts so no withdrawal mirrors a deposit. Each split costs a fee.",
    sourceAddress: "t1-timing-source",
    startingBudget: 100,
    targetPayout: 90,
    maxRisk: 20,
    fees: { shield: 2, unshield: 2 },
    tickLimit: 8,
    timingWindow: 4,
    amountTolerance: 5,
    accounts: ["main"],
    availableActions: ["shield", "unshield", "wait"],
    audit: null,
  },
  {
    id: "selective-audit",
    name: "Selective Audit",
    briefing:
      "Pay the supplier t1-supplier at least 40 and prove it to an auditor with a viewing key. Also move at least 40 to your own fresh address, and keep that private from the auditor.",
    lesson:
      "A viewing key shows the auditor every transaction in its account. Disclosure is only selective if the audited payment lives in its own account. It is shared privately and proves what the account did, not who you are.",
    sourceAddress: "t1-audit-source",
    startingBudget: 100,
    targetPayout: 40,
    maxRisk: 35,
    fees: { shield: 1, unshield: 1 },
    tickLimit: 10,
    timingWindow: 3,
    amountTolerance: 3,
    accounts: ["personal", "business"],
    availableActions: ["shield", "unshield", "wait", "disclose"],
    audit: { payeeAddress: "t1-supplier", requiredAmount: 40 },
  },
];
