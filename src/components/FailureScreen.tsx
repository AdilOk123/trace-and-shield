import { useEffect, useState } from "react";
import type { EvalResult, TriggeredRule } from "@/lib/types";

export default function FailureScreen({
  onRetry,
  onAudit,
  evidence,
  result,
}: {
  onRetry: () => void;
  onAudit: () => void;
  evidence: TriggeredRule[];
  result: EvalResult;
}) {
  const [narration, setNarration] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/watcher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(result),
    })
      .then((response) => response.json())
      .then((data: { narration?: string }) => {
        if (active && typeof data.narration === "string") setNarration(data.narration);
      })
      .catch(() => {
        if (active) setNarration("The Watcher could not complete the live explanation.");
      });
    return () => {
      active = false;
    };
  }, [result]);

  return (
    <div className="result-screen failure">
      <div className="result-mark">!</div>
      <span>Trace completed</span>
      <h1>Route exposed</h1>
      <p>The monitor resolved a correlation before the transfer reached the destination.</p>
      {narration && <div className="watcher-narration" role="status">{narration}</div>}
      <div className="result-actions">
        <button className="action-primary" onClick={onRetry}>Retry</button>
        <button onClick={onAudit} disabled={evidence.length === 0}>See How I Caught You</button>
      </div>
    </div>
  );
}
