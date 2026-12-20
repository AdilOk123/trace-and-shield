import { evaluateRound } from "./evaluateRound";
import { RULE_POINTS } from "./rules";
import { previewMove, watcherSenses } from "./senses";
import type { LevelConfig, RuleId, TxStep, UnshieldStep } from "./types";
import { appendStep, simulate } from "./validation";

/**
 * The navigator: optional, deterministic guidance for the move in front of you.
 * Every number it says comes from the level, the steps so far, or the real engine's preview of
 * the move you are aiming at. It never runs the solver, so it cannot leak the ghost's route.
 */

/** Where a hint points: a part of the city (the round's spotlights) or one of your controls. */
export type Point = "eye" | "scale" | "lamp" | "river" | "you" | "doors" | "chests" | "dive" | "surface" | "door" | "wait" | "key" | "finish";

export type HintLevel = 1 | 2 | 3 | 4;
export const HINT_LABEL: Record<HintLevel, string> = { 1: "Look", 2: "Why", 3: "How", 4: "Spelled out" };

export interface Hint {
  level: HintLevel;
  text: string;
  point: Point | null;
}

export type Situation = "sink" | "eye" | "scale" | "lamp" | "pay" | "keep" | "key" | "exposed" | "finish" | "time";

export interface Guidance {
  situation: Situation;
  hints: Hint[]; // levels 1..4, from a nudge to the move spelled out; the player still makes it
  seen: string[]; // confirmed: what the Watcher holds, from public data only
  possible: string[]; // what the engine says your aimed move would do; nothing has happened yet
  unknown: string[]; // what nobody at the surface can know
}

/** The withdrawal the player is lined up to make: the slider, the chosen door, the chosen chest. */
export interface Aim {
  amount: number;
  address: string;
  account: string;
}

export const SENSE: Record<RuleId, string> = { ADDRESS_REUSE: "Eye", AMOUNT_MATCH: "Scale", TIMING_WINDOW: "Lamp" };
const WORST: RuleId[] = ["ADDRESS_REUSE", "AMOUNT_MATCH", "TIMING_WINDOW"];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function navigate(steps: TxStep[], level: LevelConfig, aim: Aim): Guidance {
  const { state: st } = simulate(steps, level);
  const result = evaluateRound(steps, level);
  const senses = watcherSenses(steps, level);
  const audit = result.audit;
  const payee = level.audit?.payeeAddress;
  const sunk = Object.values(st.shielded).reduce((a, b) => a + b, 0);
  const canSurface = (st.shielded[aim.account] ?? 0) - level.fees.unshield >= 1 && aim.amount >= 1;
  const preview = canSurface ? previewMove(steps, { kind: "unshield", ...aim }, level) : null;
  const fires = preview?.ok ? WORST.filter((r) => preview.fires.includes(r)) : [];
  const owed = audit ? audit.requiredAmount - st.paidToPayee : 0;
  const payerChests = [...new Set(steps.filter((s): s is UnshieldStep => s.kind === "unshield" && s.address === payee).map((s) => s.account))];
  const keyPreview = (account: string) => {
    const r = appendStep(steps, { kind: "disclose", account }, level);
    return r.ok ? evaluateRound(r.steps, level).audit : null;
  };
  const { tickLimit: T, timingWindow: W, amountTolerance: tol, maxRisk: max, targetPayout: target } = level;

  const situation: Situation =
    st.ticksLeft <= 0
      ? "time"
      : audit && audit.overDisclosedTxIds.length
        ? "exposed"
        : sunk === 0 && st.delivered === 0 && st.paidToPayee === 0
          ? "sink"
          : fires.length && (owed > 0 || st.delivered < target) // once nothing more must surface, the aim is not the risk
            ? fires[0] === "ADDRESS_REUSE"
              ? "eye"
              : fires[0] === "AMOUNT_MATCH"
                ? "scale"
                : "lamp"
            : audit && owed > 0
              ? "pay"
              : st.delivered < target
                ? "keep"
                : audit && audit.disclosedAccounts.length === 0
                  ? "key"
                  : "finish";

  const risk = preview?.risk ?? result.riskScore;
  const verdictLine = `His case would read ${risk} of ${max}: ${risk > max ? "past his limit, and he freezes what he can tie" : "under his limit, but the link stays in his file"}.`;
  const h = (a: [string, Point | null], b: [string, Point | null], c: [string, Point | null], d: [string, Point | null]): Hint[] =>
    [a, b, c, d].map(([text, point], i) => ({ level: (i + 1) as HintLevel, text, point }));

  let hints: Hint[];
  switch (situation) {
    case "time":
      hints = h(
        [`The clock has run out: all ${T} ticks are spent.`, "finish"],
        ["No more moves tonight. What he has now is what he keeps.", "finish"],
        ["End the night and read the case file: it shows which move cost you the time.", "finish"],
        ['Press "End the night" (Enter).', "finish"],
      );
      break;
    case "exposed": {
      const over = audit!.overDisclosedTxIds;
      hints = h(
        ["The auditor saw more than the payment.", "key"],
        ["A viewing key can't be taken back. It opened everything in that chest, and the auditor keeps it.", "key"],
        ["Next time, give the supplier's payment a chest of its own, so its key shows nothing else.", "chests"],
        [`${list(over)} went to the auditor along with the payment. Finish the night, or try again with the payment in its own chest.`, "finish"],
      );
      break;
    }
    case "sink":
      hints = h(
        [`All ${st.budget} coins are still at your door, and he knows that door.`, "you"],
        ["Coins in the river are encrypted. He can't follow them underwater: he only sees what sinks and what surfaces.", "river"],
        level.accounts.length > 1
          ? [`You have ${plural(level.accounts.length, "chest")} tonight, and a viewing key opens a whole chest. Decide what each chest is for before you sink.`, "chests"]
          : ["Sink first. Whatever you sink, his Scale weighs.", "dive"],
        audit
          ? [`Put the supplier's ${audit.requiredAmount}, plus the ${level.fees.unshield}-coin fee, in one chest, and keep your own coins in the other. How you split the rest is your call.`, "chests"]
          : [`Sink most of your ${st.budget}. Each dive's weight lands on his Scale, give or take ${tol}.`, "dive"],
      );
      break;
    case "eye":
      hints = h(
        ["Look at the door you're aiming at.", "eye"],
        ["His Eye keeps every door tied to you: your own, and every door you have surfaced at. Use one again and he has you.", "eye"],
        ["A door he has never seen proves nothing to him.", "door"],
        [`${aim.address} is in his Eye. Press "New door" (R) and surface there instead. ${verdictLine}`, "door"],
      );
      break;
    case "scale": {
      const bands = senses.scale.filter((m) => aim.amount >= m.low && aim.amount <= m.high).map((m) => `${m.low}–${m.high} (the ${m.amount} dive, ${m.txId})`);
      hints = h(
        ["Check the weight before you surface.", "scale"],
        [`His Scale remembers what every dive weighed, give or take ${tol}. A matching weight at the surface ties the two together.`, "scale"],
        ["Change the weight, not the door: surface an amount no dive is close to, or split it into parts.", "surface"],
        [`${aim.amount} sits inside ${list(bands)}. Pick a weight outside every red band on the slider. ${verdictLine}`, "surface"],
      );
      break;
    }
    case "lamp": {
      const dark = Math.max(...senses.lamp.map((m) => m.ticksLeft));
      hints = h(
        ["Look at his Lamp before you surface.", "lamp"],
        [`The Lamp ties anything that surfaces within ${W} ticks of a dive to that dive.`, "lamp"],
        [`Time is your counter: each tick you wait shortens the Lamp's watch. You have ${plural(st.ticksLeft, "tick")} left.`, "wait"],
        [`Wait ${plural(dark, "tick")} and the Lamp is dark. Or surface now. ${verdictLine}`, "wait"],
      );
      break;
    }
    case "pay": {
      const inHand = st.shielded[aim.account] ?? 0;
      hints = h(
        [`The supplier is still owed ${owed}.`, "doors"],
        ["The supplier's payment is meant to be seen, by the auditor at least. A viewing key shows the auditor every move in its chest, not just that one.", "chests"],
        ["Pay the supplier from a chest that will carry nothing else you want kept private.", "chests"],
        aim.address === payee
          ? [`Surface ${owed} from the ${aim.account} chest (it holds ${inHand}). After that, let that chest pay no one else.`, "surface"]
          : ["Aim at the supplier's door, choose the chest you'll hand the key to, and surface what they're owed.", "doors"],
      );
      break;
    }
    case "keep": {
      const need = target - st.delivered;
      const tainted = audit && payerChests.includes(aim.account);
      hints = h(
        [`You've kept ${st.delivered} of ${target}.`, "doors"],
        ["What you keep has to surface somewhere he can't tie to you, at a weight and a time he can't match.", "river"],
        audit
          ? ["Take your share from the other chest, the one the auditor never needs to open.", "chests"]
          : ["Surface in pieces, at doors he doesn't know, after the Lamp goes dark.", "surface"],
        sunk === 0
          ? [`Nothing is left in the river. Sink more before you surface the ${need} still to keep.`, "dive"]
          : tainted
            ? [`${need} still to keep, but the ${aim.account} chest paid the supplier: whatever else it pays, the auditor sees when you hand over its key. Switch chests.`, "chests"]
            : [`${need} still to keep. The ${aim.account} chest holds ${st.shielded[aim.account] ?? 0}; surface at a door he hasn't seen.`, "surface"],
      );
      break;
    }
    case "key": {
      const shown = keyPreview(aim.account);
      const over = shown?.overDisclosedTxIds ?? [];
      hints = h(
        ["The auditor still can't see the payment.", "key"],
        ["A viewing key is handed over in private; he never sees it. But it opens the whole chest to the auditor.", "key"],
        ["Hand over the key to the chest that paid the supplier, and check what else that chest did first.", "chests"],
        shown
          ? [`The ${aim.account} key would show the auditor ${list(shown.disclosedTxIds) || "nothing"}${over.length ? `, including ${list(over)}, which they don't need to see` : ", and nothing they don't need"}. Press "Hand over key" (D) when you've decided.`, "key"]
          : [`You've already handed over the ${aim.account} key.`, "key"],
      );
      break;
    }
    case "finish":
      hints = h(
        ["Everything tonight's job asks for is done.", "finish"],
        [`Ending now locks his case at ${result.riskScore} of ${max}.`, "finish"],
        ["Every extra move is one more thing he can weigh.", "finish"],
        ['Press "End the night" (Enter).', "finish"],
      );
      break;
  }

  // Confirmed: the public record and what he has proved with it. No chests, no balances.
  const seen: string[] = [];
  for (const s of steps) {
    if (s.kind === "shield") seen.push(`${s.id}: ${s.amount} sank at tick ${s.tick}.`);
    if (s.kind === "unshield") seen.push(`${s.id}: ${s.amount} surfaced at ${s.address}, tick ${s.tick}.`);
  }
  seen.push(`His Eye knows ${plural(senses.eye.length, "door")}: ${list(senses.eye)}.`);
  for (const r of result.triggeredRules) for (const l of r.links) seen.push(`${SENSE[r.ruleId]} (+${RULE_POINTS[r.ruleId]} once): ${l.detail}`);
  seen.push(`His case: ${result.riskScore} of ${max}.`);

  // Possible: the engine's answer to "what if", for the move you are aiming at. Nothing is decided.
  const possible: string[] = [];
  if (preview?.ok)
    possible.push(
      fires.length
        ? `If you surface ${aim.amount} at ${aim.address} now, his ${list(fires.map((r) => SENSE[r]))} ${fires.length > 1 ? "fire" : "fires"}. ${verdictLine}`
        : `If you surface ${aim.amount} at ${aim.address} now, none of his senses fire.`,
    );
  if (audit && !audit.disclosedAccounts.includes(aim.account)) {
    const k = keyPreview(aim.account);
    if (k) possible.push(`If you hand over the ${aim.account} key, the auditor sees ${plural(k.disclosedTxIds.length, "move")}, ${k.provenAmount} paid to the supplier${k.overDisclosedTxIds.length ? `, and ${plural(k.overDisclosedTxIds.length, "private withdrawal")}` : ""}.`);
  }

  // Unknown: what the river hides from him. True on every night of this game.
  const unknown = ["Which dive paid for which surfacing, unless one of his senses ties them.", "Which chest a coin sits in. The river hides it."];
  if (audit) unknown.push("The viewing key itself: it is handed over in private, never on the public record.");

  return { situation, hints, seen, possible, unknown };
}
