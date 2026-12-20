import type { Archetype, Case } from "@/lib/cases";
import type { Adaptation } from "@/lib/dossier";
import type { LevelConfig, Rank, RuleId } from "@/lib/types";
import type { Camera } from "./City";
import type { Tod } from "./cityKit";
import type { Weather } from "./layout";

/** Flavor only. Every number shown comes from the level or the engine, never from here. */

export const CAM: Record<string, Camera> = {
  wide: { x: 800, y: 380, z: 1 },
  you: { x: 230, y: 430, z: 1.9 },
  river: { x: 760, y: 610, z: 1.7 },
  tower: { x: 800, y: 210, z: 1.8 },
  eye: { x: 800, y: 140, z: 2.7 },
  scale: { x: 690, y: 236, z: 2.5 },
  lamp: { x: 820, y: 360, z: 1.6 },
  doors: { x: 1360, y: 470, z: 1.8 },
};

export interface Shot {
  cam: Camera;
  who: "watcher" | "narrator";
  text: string;
  spot?: "eye" | "scale" | "lamp" | "river" | "you" | "doors";
  title?: string;
  vision?: boolean; // show the scene the way the public chain shows it
}

export function storyIntro(index: number, l: LevelConfig): Shot[] {
  if (index === 0)
    return [
      { cam: CAM.wide, who: "narrator", title: "Night 1 · Glass Wallet", text: "A city that never deletes anything." },
      { cam: CAM.you, who: "narrator", spot: "you", text: `This is you. That door is public: everyone knows it's yours. You have ${l.startingBudget} coins to move.` },
      { cam: CAM.river, who: "narrator", spot: "river", text: "The river is Zcash's shielded pool. Coins that sink are encrypted. Underwater, nobody can follow them." },
      { cam: CAM.tower, who: "watcher", text: "Nobody but me. I can't see underwater, but I see the surface. Every coin that goes in. Every coin that comes out." },
      { cam: { x: 800, y: 470, z: 1.15 }, who: "watcher", vision: true, text: "This is your city the way I see it. Every move at the surface is written down in public, forever. The river is noise. Hold V any time and look through my eye." },
      { cam: CAM.eye, who: "watcher", spot: "eye", text: "My Eye remembers every door tied to you. Surface at one of them and I know it's you." },
      { cam: CAM.scale, who: "watcher", spot: "scale", text: `My Scale weighs what sinks. If the same weight surfaces, give or take ${l.amountTolerance}, it's yours.` },
      { cam: CAM.lamp, who: "watcher", spot: "lamp", text: `And after every dive, my Lamp watches the river for ${l.timingWindow} ticks. Nobody else surfaces that fast.` },
      { cam: CAM.doors, who: "narrator", spot: "doors", text: `Surface at least ${l.targetPayout} where he can't tie it to you. If his case passes ${l.maxRisk}, he freezes every coin he linked.` },
    ];
  if (index === 1)
    return [
      { cam: CAM.wide, who: "narrator", title: "Night 2 · The Timing Trap", text: "Rain tonight. He's had a day to think about you." },
      { cam: CAM.tower, who: "watcher", text: "You got lucky last night. Tonight I'm sharper." },
      { cam: CAM.lamp, who: "watcher", spot: "lamp", text: `My Lamp stays on for ${l.timingWindow} ticks now. Count them.` },
      { cam: CAM.scale, who: "watcher", spot: "scale", text: `My Scale reads ±${l.amountTolerance}. Round numbers won't save you.` },
      { cam: CAM.wide, who: "narrator", text: `One thread is enough tonight: he catches you above ${l.maxRisk}. Surface ${l.targetPayout} within ${l.tickLimit} ticks.` },
    ];
  return [
    { cam: CAM.wide, who: "narrator", title: "Night 3 · Selective Audit", text: "Fog on the river. An honest job, for once. Mostly." },
    { cam: CAM.doors, who: "narrator", spot: "doors", text: `The supplier needs ${l.audit?.requiredAmount}, and their auditor wants proof you paid.` },
    { cam: CAM.river, who: "narrator", spot: "river", text: "You have two chests. A viewing key opens one chest to the auditor, privately. It shows everything in that chest." },
    { cam: CAM.tower, who: "watcher", text: "Keys are handed over in private. I never see them. But if the auditor sees too much, your secret is out anyway." },
    { cam: CAM.wide, who: "narrator", text: `Pay the supplier, keep ${l.targetPayout} for yourself, and prove only what you must. He catches you above ${l.maxRisk}.` },
  ];
}

export function dailyIntro(l: LevelConfig, day: number): Shot[] {
  return [
    { cam: CAM.wide, who: "narrator", title: `Daily night #${day}`, text: l.briefing },
    { cam: CAM.tower, who: "watcher", text: "Tonight every one of you gets the same city, the same coins, the same me. Let's see who's best." },
    {
      cam: CAM.wide,
      who: "narrator",
      text: `Lamp ${l.timingWindow} ticks · Scale ±${l.amountTolerance} · caught above ${l.maxRisk} · ${l.tickLimit} ticks of night. Same for everyone, until midnight UTC.`,
    },
  ];
}

export function jobIntro(l: LevelConfig, adaptations: Adaptation[], rounds: number): Shot[] {
  const camFor = (a: Adaptation) => (a.field === "timingWindow" ? CAM.lamp : a.field === "amountTolerance" ? CAM.scale : CAM.tower);
  const spotFor = (a: Adaptation): Shot["spot"] => (a.field === "timingWindow" ? "lamp" : a.field === "amountTolerance" ? "scale" : undefined);
  return [
    { cam: CAM.wide, who: "narrator", title: `Night job · ${l.name}`, text: l.briefing },
    ...(adaptations.length
      ? adaptations.map((a) => ({ cam: camFor(a), who: "watcher" as const, spot: spotFor(a), text: a.line }))
      : [{ cam: CAM.tower, who: "watcher" as const, text: rounds < 2 ? "I don't know you yet. Give me a few nights." : "No habits I can use. Yet." }]),
    {
      cam: CAM.wide,
      who: "narrator",
      text: `Lamp ${l.timingWindow} ticks · Scale ±${l.amountTolerance} · caught above ${l.maxRisk} · ${l.tickLimit} ticks of night.`,
    },
  ];
}

export const TAUNT: Record<RuleId, string> = {
  ADDRESS_REUSE: "That door again. You just introduced yourself.",
  AMOUNT_MATCH: "Same weight out as in. I'd know those coins anywhere.",
  TIMING_WINDOW: "In and out before my lamp went dark. Nobody else was moving.",
};

export const IDLE = {
  start: "Go on. I'm watching the surface.",
  shield: "Gone dark. I'll wait for you to come up.",
  unshield: "Something surfaced. Nothing ties it to you. Yet.",
  wait: "Tick. Tock. I'm patient.",
  build: "A new door. Never seen it before.",
  disclose: "You handed someone a key. I didn't see what it opened.",
  pickWatched: "Go ahead. Knock on that door.",
  pickFresh: "Hm. A stranger's door.",
  rewind: "Back again? Fine. Show me something new.",
};

export const ESCAPE = ["Lost you.", "Where did you go?", "...Nothing. Again."];

export const RANK_TITLE: Record<Rank, string> = { S: "Ghost", A: "Shadow", B: "Survivor", F: "Caught" };

export const PRAISE: Record<Rank, string> = {
  S: "Not a single thread. He's still staring at the river.",
  A: "One loose thread, and he couldn't pull it.",
  B: "He had threads on you and still let you walk.",
  F: "He pulled the threads and your coins came with them.",
};

export const FAIL_TITLE: Record<string, string> = {
  RISK_TOO_HIGH: "Caught",
  OVER_DISCLOSURE: "Leaked",
  AUDIT_NOT_PROVEN: "Unproven",
  PAYOUT_NOT_MET: "Came up short",
  INVALID_STEPS: "Invalid route",
};

export const SENSE_HINT: Record<RuleId, string> = {
  ADDRESS_REUSE: "address reuse",
  AMOUNT_MATCH: "amount match",
  TIMING_WINDOW: "timing",
};

const CASE_THREAT: Record<Archetype, (l: LevelConfig) => string> = {
  quiet: () => "A small sum. Small sums get careless.",
  payroll: () => "Three doors, three chances for you to slip. I only need one.",
  lasttrain: (l) => `The night ends at tick ${l.tickLimit}. My lamp burns for ${l.timingWindow}. Do the arithmetic.`,
  audit: () => "An auditor will get one key. Hand over the wrong one and I read everything in it.",
  thin: (l) => `Every move costs you ${l.fees.unshield}. Spend them all dodging me and you'll come up short.`,
  glass: () => "A payment shown in public, and everything else hidden. Show one coin too many and I have the rest.",
  watcher: () => "I tuned this one myself.",
  operation: () => "Three bridges. Whatever you leave me on the first, I bring to the second.",
};

/** A case from the board: the client's brief, then him, then the terms in plain numbers. */
export function caseIntro(c: Case): Shot[] {
  const l = c.level;
  const terms = [
    `Lamp ${l.timingWindow} ticks · Scale ±${l.amountTolerance} · caught above ${l.maxRisk} · ${l.tickLimit} ticks of night.`,
    ...(c.terms.doors ? [`Contract: at least ${c.terms.doors} different doors. Fewer and the client pays no fee.`] : []),
  ].join(" ");
  return [
    { cam: CAM.wide, who: "narrator", title: `${c.id} · ${c.title}${c.stage ? ` · stage ${c.stage.n} of ${c.stage.of}` : ""}`, text: c.objective },
    ...c.intel.map((text) => ({ cam: CAM.tower, who: c.archetype === "watcher" ? ("watcher" as const) : ("narrator" as const), text })),
    { cam: CAM.eye, who: "watcher", spot: "eye", text: CASE_THREAT[c.archetype](l) },
    { cam: c.terms.doors ? CAM.doors : CAM.wide, who: "narrator", spot: c.terms.doors ? "doors" : undefined, text: terms },
  ];
}

/** When, and under what sky, each case happens: the city shows it while you read the file. Cosmetic only. */
export function caseSky(c: Case): [Tod, Weather] {
  switch (c.archetype) {
    case "payroll":
      return ["day", "clear"];
    case "audit":
      return ["day", "fog"];
    case "thin":
      return ["dusk", "clear"];
    case "glass":
      return ["dusk", "fog"];
    case "lasttrain":
      return ["night", "rain"];
    case "watcher":
      return ["night", "clear"];
    case "operation":
      return [c.stage && c.stage.n > 1 ? "night" : "dusk", "rain"];
    default:
      return [(["day", "dusk", "night"] as const)[c.seed % 3], "clear"];
  }
}
export const TOD_NAME: Record<Tod, string> = { day: "Daylight", dusk: "Sundown", night: "After dark" };
