import { evaluateRound } from "./evaluateRound";
import type { EvalResult, LevelConfig, TxStep } from "./types";

/**
 * The handler: the one human voice on your side. Short lines at the moments that matter
 * (the briefing, a first discovery, a consequence, the debrief), never a running commentary.
 * Text is the source of truth; a line plays audio only if a human recording of it exists.
 */

export type Speaker = "handler" | "watcher";
export interface Voice {
  id: string; // also the recording's file name: public/narration/{id}.mp3
  who: Speaker;
  text: string;
  direction: string; // for the voice actor
}

export const NARRATOR = {
  label: "Handler",
  bio: "Your handler. Calm, dry, on your side. Speaks to you, never to him, and never says more than the moment needs.",
};

/** Lines a person has recorded, as public/narration/{id}.mp3. A human take always wins over a synthetic one. */
export const RECORDED: ReadonlySet<string> = new Set<string>();

/**
 * Stand-in audio until a person records: the handler's lines rendered offline by the Windows
 * built-in voice (Zira), as public/narration/synthetic/{id}.wav. Labelled synthetic in the game.
 * The Watcher has no voice; he only ever speaks in text.
 */
export const SYNTHETIC: ReadonlySet<string> = new Set(["n3-brief-1","n3-brief-2","n3-brief-3","n3-brief-5","n3-caught","n3-debrief","n3-escaped","n3-first-link","n3-first-sink","n3-key-clean","n3-key-over","n3-paid","n3-short"]);

export function audioOf(id: string): { src: string; human: boolean } | null {
  if (RECORDED.has(id)) return { src: `/narration/${id}.mp3`, human: true };
  if (SYNTHETIC.has(id)) return { src: `/narration/synthetic/${id}.wav`, human: false };
  return null;
}

const NIGHT = "selective-audit"; // the one case narrated end to end

export function briefing(level: LevelConfig): Voice[] {
  if (level.id !== NIGHT) return [];
  return [
    { id: "n3-brief-1", who: "handler", text: "Fog on the river. An honest job, for once. Mostly.", direction: "Low, unhurried. A small smile on 'mostly'." },
    { id: "n3-brief-2", who: "handler", text: `The supplier needs ${level.audit?.requiredAmount}, and their auditor wants proof you paid.`, direction: "Matter of fact. This is the job." },
    { id: "n3-brief-3", who: "handler", text: "You have two chests. A viewing key opens one chest to the auditor, privately. It shows everything in that chest.", direction: "Slower. Lean on 'everything'. This is the trap." },
    { id: "n3-brief-4", who: "watcher", text: "Keys are handed over in private. I never see them. But if the auditor sees too much, your secret is out anyway.", direction: "The Watcher. Patient, pleased with himself." },
    { id: "n3-brief-5", who: "handler", text: `Pay the supplier, keep ${level.targetPayout} for yourself, and prove only what you must. He catches you above ${level.maxRisk}.`, direction: "Brisk. Send them out the door." },
  ];
}

const MOMENTS = (level: LevelConfig) => ({
  sink: { id: "n3-first-sink", who: "handler", text: "He saw that sink. He didn't see which chest it went into. Only you know that.", direction: "Quiet, almost conspiratorial." },
  link: { id: "n3-first-link", who: "handler", text: `That's a thread. One isn't a case yet, but he only needs to pass ${level.maxRisk}.`, direction: "Steady. Concern, not panic." },
  paid: { id: "n3-paid", who: "handler", text: "The supplier's paid. That one was meant to be seen. Now let that chest pay no one else.", direction: "Approving, then a warning." },
  clean: { id: "n3-key-clean", who: "handler", text: "Clean key. The auditor sees the payment, and nothing else of yours.", direction: "Satisfied. Short." },
  over: { id: "n3-key-over", who: "handler", text: "That key opened more than the payment. The auditor has seen it now, and you can't take it back.", direction: "Flat. A consequence, not a scolding." },
  caught: { id: "n3-caught", who: "handler", text: "He froze what he could tie to you. Open the case file and find the thread that did it.", direction: "Tired, practical. Already planning the next try." },
  escaped: { id: "n3-escaped", who: "handler", text: "Paid, proven, and gone. The case file shows what he had, and what he never got.", direction: "Warm. Earned praise." },
  short: { id: "n3-short", who: "handler", text: "You got out, but the job isn't done. The case file shows where it came apart.", direction: "Even. No blame." },
  debrief: { id: "n3-debrief", who: "handler", text: "This is the night from his side. Red is what he can prove. Everything else, he can't tie to you.", direction: "Teacherly but brief. Let the screen do the work." },
}) satisfies Record<string, Voice>;

/** Every handler line for the narrated night, in recording order. */
export function script(level: LevelConfig): Voice[] {
  return level.id === NIGHT ? [...briefing(level), ...Object.values(MOMENTS(level))] : [];
}

/** The line a move earns, if any: each moment is spoken once a night, and a consequence beats a discovery. */
export function cueAfter(prev: TxStep[], next: TxStep[], level: LevelConfig, heard: readonly string[]): Voice | null {
  if (level.id !== NIGHT || next.length <= prev.length) return null;
  const m = MOMENTS(level);
  const last = next[next.length - 1];
  const before = evaluateRound(prev, level);
  const after = evaluateRound(next, level);
  const fresh = (v: Voice) => (heard.includes(v.id) ? null : v);
  if (last.kind === "disclose") {
    if (after.audit?.overDisclosedTxIds.length) return fresh(m.over);
    if (after.audit && after.audit.provenAmount >= after.audit.requiredAmount) return fresh(m.clean);
    return null;
  }
  const links = (r: EvalResult) => r.triggeredRules.reduce((n, t) => n + t.links.length, 0);
  if (links(after) > links(before) && !heard.includes(m.link.id)) return m.link;
  if (last.kind === "unshield" && level.audit && after.state.paidToPayee >= level.audit.requiredAmount && before.state.paidToPayee < level.audit.requiredAmount) return fresh(m.paid);
  if (last.kind === "shield" && !prev.some((s) => s.kind === "shield")) return fresh(m.sink);
  return null;
}

/** The handler's word on how the night ended. */
export function verdictVoice(result: EvalResult, level: LevelConfig): Voice | null {
  if (level.id !== NIGHT) return null;
  const m = MOMENTS(level);
  if (result.riskScore > level.maxRisk) return m.caught;
  return result.outcome === "victory" ? m.escaped : m.short;
}

export function debriefVoice(level: LevelConfig): Voice | null {
  return level.id === NIGHT ? MOMENTS(level).debrief : null;
}
