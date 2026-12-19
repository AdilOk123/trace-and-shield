import { generateText } from "./aiProvider";
import { EvalResult, fallbackNarration } from "./fallbackNarrator";

export interface WatcherResponse {
  narration: string;
  source: "ai" | "fallback";
}

const cache = new Map<string, string>();

function buildPrompt(result: EvalResult): string {
  const rules = JSON.stringify(result.triggeredRules);
  return [
    "You are a blockchain forensic analyst explaining to a player why their private transaction route was traced.",
    "Write exactly 2 or 3 plain sentences in English. No markdown, no lists.",
    "Explain ONLY the triggered rules below. Do not invent any evidence, numbers, addresses or rules that are not listed.",
    `Triggered rules (JSON): ${rules}`,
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

  const cacheKey = JSON.stringify(result.triggeredRules);
  const cached = cache.get(cacheKey);
  if (cached) return { narration: cached, source: "ai" };

  try {
    const rawTimeout = Number(process.env.AI_TIMEOUT_MS);
    const timeout = Number.isFinite(rawTimeout) && rawTimeout > 0 ? rawTimeout : 8000;
    const text = (await generateText(buildPrompt(result), timeout)).replace(/[*_`#]/g, "").trim();
    if (!isValid(text)) return fallback;
    cache.set(cacheKey, text);
    return { narration: text, source: "ai" };
    } catch (e) {
    console.error("AI provider error:", e);
    return fallback;
  }
}