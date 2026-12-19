export type RuleId = "ADDRESS_REUSE" | "AMOUNT_MATCH" | "TIMING_WINDOW";

export interface TriggeredRule {
  ruleId?: RuleId | string;
  id?: string;
  points?: number;
  txIds?: string[];
  evidence?: string[];
  reason?: string;
  label?: string;
  detail?: string;
}

export interface EvalResult {
  outcome?: "victory" | "failure";
  riskScore?: number;
  maxRisk?: number;
  triggeredRules: TriggeredRule[];
  [key: string]: unknown;
}

const TEMPLATES: Record<string, string> = {
  ADDRESS_REUSE: "an address was reused across transparent transactions",
  AMOUNT_MATCH: "a withdrawal amount closely matched an earlier deposit",
  TIMING_WINDOW: "a withdrawal followed a deposit within the timing window",
  address_reuse: "an address was reused across transparent transactions",
  amount_match: "a withdrawal amount closely matched an earlier deposit",
  timing: "a withdrawal followed a deposit within the timing window",
};

function getRuleId(rule: TriggeredRule): string {
  return rule.ruleId ?? rule.id ?? "UNKNOWN_RULE";
}

function describe(rule: TriggeredRule): string {
  const id = getRuleId(rule);
  const firstEvidence = rule.evidence?.[0]?.trim().replace(/\.$/, "");
  if (firstEvidence) return `${id}: ${firstEvidence}`;
  const base =
    TEMPLATES[id] ?? rule.reason?.replace(/\.$/, "") ?? rule.label ?? rule.detail ?? `rule "${id}" triggered`;
  const ids = rule.txIds?.length ? ` (${rule.txIds.join(", ")})` : "";
  return `${id}: ${base}${ids}`;
}

export function fallbackNarration(result: EvalResult): string {
  const rules = Array.isArray(result?.triggeredRules) ? result.triggeredRules : [];
  if (rules.length === 0) {
    return "No correlation rules were triggered, so the Watcher found no public link between your deposits and withdrawals.";
  }

  const hasScore =
    typeof result.riskScore === "number" && typeof result.maxRisk === "number";
  const scoreLabel = hasScore ? ` (${result.riskScore}/${result.maxRisk})` : "";
  const overRisk = hasScore && result.riskScore! > result.maxRisk!;
  const [first, second, third] = rules;

  let text: string;
  if (result.outcome === "victory") {
    text = `Your route stayed within the correlation-risk limit${scoreLabel}, though ${describe(first)}.`;
  } else if (overRisk) {
    text = `Your route exceeded the correlation-risk limit${scoreLabel} after triggering ${describe(first)}.`;
  } else {
    text = `Correlation risk stayed within the limit${scoreLabel}, though ${describe(first)}.`;
  }

  if (second) {
    text += ` Additionally, ${describe(second)}.`;
  } else {
    text += " No other correlation rules fired, and public timing or amount matches are signals rather than proof.";
  }

  if (third) {
    text += ` A further signal came from ${describe(third)}.`;
  }

  return text;
}