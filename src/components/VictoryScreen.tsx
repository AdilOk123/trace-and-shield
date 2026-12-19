import { useEffect, useState } from "react";
import type { EvalResult, TriggeredRule } from "@/lib/types";
import ZcashQRCode from "@/components/integrations/ZcashQRCode";

export default function VictoryScreen({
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
        if (active) setNarration("The Watcher resolved the available public correlations.");
      });
    return () => {
      active = false;
    };
  }, [result]);

  return (
    <div className="result-screen victory">
      <div className="result-mark">✓</div>
      <span>Route complete</span>
      <h1>Transfer shielded</h1>
      <p>The funds reached the destination before the monitoring system formed a complete trace.</p>
      {narration && <div className="watcher-narration" role="status">{narration}</div>}
      <ZcashQRCode
        label="Trace & Shield"
        message="Support the Trace & Shield developers"
        memo="Trace & Shield game tip"
      />
      <div className="result-actions">
        <button className="action-primary" onClick={onRetry}>Retry</button>
        <button onClick={onAudit} disabled={evidence.length === 0}>Inspect evidence</button>
      </div>
    </div>
  );
}
