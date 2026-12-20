"use client";
import { useEffect, useState } from "react";
import type { EvalResult, LevelConfig } from "@/lib/types";
import ZcashQRCode from "@/components/integrations/ZcashQRCode";
import { useTween } from "./useTween";
import { FAIL_TITLES, RANK_TITLES } from "./watcherLines";

function praise(r: EvalResult): string {
  const b = r.battle;
  const threads = r.triggeredRules.length;
  if (r.outcome === "failure") {
    const code = r.failureReasons[0]?.code;
    if (code === "RISK_TOO_HIGH") return `The Watcher linked your route and froze ${b.seized} of your coins.`;
    if (code === "OVER_DISCLOSURE") return "The Watcher never caught you. Your own viewing key told the auditor too much.";
    if (code === "AUDIT_NOT_PROVEN") return "You slipped past the Watcher, but the auditor never saw proof of the payment.";
    return "You stayed hidden, but the coins never arrived.";
  }
  if (b.rank === "S") return "Not a single thread. The Watcher has nothing on you.";
  if (b.rank === "A") return "One loose thread. You walked, but he knows your face now.";
  return `You got through with ${threads} threads on you. He will be back.`;
}

export default function ResultScreen({
  level,
  result,
  isLast,
  vaultTotal,
  onRetry,
  onNext,
  onAudit,
}: {
  level: LevelConfig;
  result: EvalResult;
  isLast: boolean;
  vaultTotal: number;
  onRetry: () => void;
  onNext: () => void;
  onAudit: () => void;
}) {
  const b = result.battle;
  const win = result.outcome === "victory";
  const title = win ? RANK_TITLES[b.rank as "S" | "A" | "B"] : FAIL_TITLES[result.failureReasons[0]?.code ?? ""] ?? "Failed";
  const kept = useTween(b.kept, 1100, 500);
  const [report, setReport] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/watcher", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(result) })
      .then((r) => r.json())
      .then((d: { narration?: string }) => live && setReport(d.narration ?? null))
      .catch(() => live && setReport(null));
    return () => {
      live = false;
    };
  }, [result]);

  return (
    <div className={`verdict ${win ? "is-win" : "is-loss"}`}>
      <div className="verdict-main">
        <div className={`stamp stamp-${b.rank}`} aria-label={`Rank ${b.rank}`}>
          <span className="stamp-rank">{b.rank}</span>
          <span className="stamp-title">{title}</span>
        </div>

        <div className="verdict-copy">
          <p className="verdict-level">{level.name}</p>
          <h1>{praise(result)}</h1>
          {!win && (
            <ul className="reasons">
              {result.failureReasons.map((f) => (
                <li key={f.code}>{f.message}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <dl className="ledger">
        <div>
          <dt>Delivered</dt>
          <dd>{result.state.delivered}</dd>
        </div>
        {b.seized > 0 && (
          <div className="ledger-loss">
            <dt>Seized by the Watcher</dt>
            <dd>−{b.seized}</dd>
          </div>
        )}
        {win && b.flagged > 0 && (
          <div>
            <dt>Flagged, no interest</dt>
            <dd>{b.flagged}</dd>
          </div>
        )}
        {b.interest > 0 && (
          <div className="ledger-gain">
            <dt>Privacy interest, 10% on clean coins</dt>
            <dd>+{b.interest}</dd>
          </div>
        )}
        <div className="ledger-total">
          <dt>You keep</dt>
          <dd>{kept}</dd>
        </div>
        <div className="ledger-vault">
          <dt>Vault, best of every level</dt>
          <dd>{vaultTotal}</dd>
        </div>
      </dl>

      <blockquote className="report">
        <p className="report-who">The Watcher&apos;s report</p>
        <p>{report ?? "Writing up the case…"}</p>
      </blockquote>

      <div className="verdict-actions">
        {win && !isLast ? (
          <button className="move move-primary" onClick={onNext}>
            Next level
          </button>
        ) : (
          <button className="move move-primary" onClick={onRetry}>
            {win ? "Play again" : "Try again"}
          </button>
        )}
        <button className="move" onClick={onAudit}>
          {win ? "See what the Watcher saw" : "See how I was caught"}
        </button>
        {win && !isLast && (
          <button className="move move-quiet" onClick={onRetry}>
            Replay for a better rank
          </button>
        )}
      </div>

      {win && isLast && process.env.NEXT_PUBLIC_ZCASH_ADDRESS && (
        <div className="tip">
          <p>Campaign complete. If it taught you something, tip the team in ZEC.</p>
          <ZcashQRCode label="Trace & Shield" message="Thanks for playing Trace & Shield" memo="Trace & Shield tip" />
        </div>
      )}
    </div>
  );
}
