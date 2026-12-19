export interface TriggeredRule {
  id: string;
  label?: string;
  detail?: string;
  txIds?: string[];
}
export interface EvalResult {
  triggeredRules: TriggeredRule[];
  [key: string]: unknown;
}

const TEMPLATES: Record<string, string> = {
  amount_match: "the withdrawal amount closely matched the original deposit",
  timing: "the short time between entry and exit linked the two transactions",
  address_reuse: "an address was reused, which tied separate transactions together",
};

function describe(rule: TriggeredRule): string {
  const base =
    TEMPLATES[rule.id] ?? rule.label ?? rule.detail ?? `rule "${rule.id}" was triggered`;
  const ids = rule.txIds?.length ? ` (${rule.txIds.join(", ")})` : "";
  return base + ids;
}

export function fallbackNarration(result: EvalResult): string {
  const rules = Array.isArray(result?.triggeredRules) ? result.triggeredRules : [];
  if (rules.length === 0) {
    return "No correlation rules were triggered, so your route stayed unlinked.";
  }
  const [first, second, third] = rules;
  let text = `Your route was exposed because ${describe(first)}.`;
  if (second) text += ` Additionally, ${describe(second)}.`;
  if (third) text += ` A further signal: ${describe(third)}.`;
  return text;
}