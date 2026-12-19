import { generateText } from "./aiProvider";
import { EvalResult, fallbackNarration } from "./fallbackNarrator";

export interface WatcherResponse {
  narration: string;
  source: "ai" | "fallback";
}

const cache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 100;

function projectPublicSignals(result: EvalResult) {
  return {
    outcome: result.outcome ?? null,
    risk:
      typeof result.riskScore === "number" && typeof result.maxRisk === "number"
        ? `${result.riskScore}/${result.maxRisk}`
        : null,
    rules: result.triggeredRules.map((rule) => ({
      ruleId: rule.ruleId ?? rule.id ?? "UNKNOWN_RULE",
      txIds: Array.isArray(rule.txIds) ? rule.txIds : [],
      evidence: (Array.isArray(rule.evidence) ? rule.evidence : [])
        .slice(0, 2)
        .map((s) => s.replace(/±/g, "+/-").replace(/≤/g, "<=")),
    })),
  };
}

function buildPrompt(publicSignals: ReturnType<typeof projectPublicSignals>): string {
  return [
    "Explain these public blockchain correlation signals in 2-3 plain English sentences. No markdown.",
    "Mention ONLY the listed ruleIds, txIds, and evidence. Do not invent facts or mention audits/viewing keys.",
    "Risk score is heuristic, not a probability; matches are signals, not proof. If risk<=limit, say it stayed within the limit.",
    JSON.stringify(publicSignals),
  ].join("\n");
}

function isValid(text: string): boolean {
  const t = text.trim();
  return t.length >= 30 && t.length <= 700;
}

export async function getNarration(result: EvalResult): Promise<WatcherResponse> {
  const fallback: WatcherResponse = { narration: fallbackNarration(result), source: "fallback" };
  if (!Array.isArray(result?.triggeredRules) || result.triggeredRules.length === 0) {
    return fallback;
  }

  const publicSignals = projectPublicSignals(result);
  const cacheKey = JSON.stringify(publicSignals);
  const cached = cache.get(cacheKey);
  if (cached) return { narration: cached, source: "ai" };

  try {
    const rawTimeout = Number(process.env.AI_TIMEOUT_MS);
    const timeout = Number.isFinite(rawTimeout) && rawTimeout > 0 ? rawTimeout : 15000;
    const text = (await generateText(buildPrompt(publicSignals), timeout))
      .replace(/[*_`#]/g, "")
      .trim();
    if (!isValid(text)) return fallback;
    if (cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }
    cache.set(cacheKey, text);
    return { narration: text, source: "ai" };
  } catch (e) {
    console.error("AI provider error:", e);
    return fallback;
  }
}