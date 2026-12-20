"use client";
import { useEffect } from "react";
import { RULE_POINTS } from "@/lib/rules";
import { speak } from "@/lib/voice";
import type { TermCheck } from "@/lib/cases";
import type { EvalResult, LevelConfig, RuleId } from "@/lib/types";
import { SENSE } from "./City";
import { pct } from "./layout";

export interface Line {
  text: string;
  tone: "idle" | "hit" | "error" | "calm";
  key: number;
}
export interface Hit {
  key: string;
  rule: RuleId | "CLEAN"; // CLEAN: coins surfaced and no sense fired
  points: number; // case points for a sense; the amount surfaced for CLEAN
}

const ORDER: RuleId[] = ["ADDRESS_REUSE", "AMOUNT_MATCH", "TIMING_WINDOW"];

export default function Hud({ level, result, line, hits, terms = [] }: { level: LevelConfig; result: EvalResult; line: Line | null; hits: Hit[]; terms?: TermCheck[] }) {
  const risk = result.riskScore;
  const fired = new Set(result.triggeredRules.map((r) => r.ruleId));
  const ratio = risk / level.maxRisk;
  const s = result.state;
  // The Watcher taunts aloud when a sense fires (idle chatter stays silent).
  useEffect(() => {
    if (line && line.tone === "hit") speak(line.text, { pitch: 0.7 });
  }, [line]);
  return (
    <>
      <div className={`case-panel ${ratio > 1 ? "over" : ratio >= 0.66 ? "close" : ""}`}>
        <div className="case-head">
          <span>His case against you</span>
          <span className="case-num">
            <b>{risk}</b> / {level.maxRisk}
          </span>
        </div>
        <div className="case-track" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={risk} aria-label="The Watcher's case">
          <div className="case-fill" style={{ transform: `scaleX(${Math.min(1, risk / 100)})` }} />
          <div className="case-limit" style={{ left: `${level.maxRisk}%` }} />
        </div>
        <div className="sense-pips">
          {ORDER.map((r) => (
            <span key={r} className={`pip ${fired.has(r) ? "on" : ""}`}>
              {SENSE[r]} <b>+{RULE_POINTS[r]}</b>
            </span>
          ))}
        </div>
      </div>

      <div className="stats-panel">
        <div>
          <span>Clock</span>
          <b>
            {s.tick}/{level.tickLimit}
          </b>
        </div>
        <div>
          <span>Surfaced</span>
          <b className={s.delivered >= level.targetPayout ? "met" : ""}>
            {s.delivered}/{level.targetPayout}
          </b>
        </div>
        {level.audit && (
          <div>
            <span>Supplier</span>
            <b className={s.paidToPayee >= level.audit.requiredAmount ? "met" : ""}>
              {s.paidToPayee}/{level.audit.requiredAmount}
            </b>
          </div>
        )}
        {terms.map((t) => (
          <div key={t.name} title={t.label}>
            <span>{t.name}</span>
            <b className={t.met ? "met" : ""}>{t.value}</b>
          </div>
        ))}
      </div>

      {line && (
        <div className={`speech tone-${line.tone}`} style={pct(892, 66)} key={line.key} role="status" aria-live="polite">
          {line.text}
        </div>
      )}

      <div className="hits" aria-hidden>
        {hits.map((h, i) => (
          h.rule === "CLEAN" ? (
            <div key={h.key} className="hit clean">
              <b>Unseen</b> {h.points} surfaced
            </div>
          ) : (
            <div key={h.key} className="hit" style={{ animationDelay: `${i * 160}ms` }}>
              <b>{h.points ? `+${h.points}` : "Again"}</b> {SENSE[h.rule]}
            </div>
          )
        ))}
      </div>
      {ratio >= 0.66 && <div className={`vignette ${ratio > 1 ? "over" : ""}`} />}
    </>
  );
}
