import type { ObservedTx, TriggeredRule } from "@/lib/types";

const TITLES: Record<string, string> = {
  ADDRESS_REUSE: "Address reuse",
  AMOUNT_MATCH: "Amount matching",
  TIMING_WINDOW: "Timing window",
};

export default function AuditMode({
  evidence,
  observed,
  onClose,
}: {
  evidence: TriggeredRule[];
  observed: ObservedTx[];
  onClose: () => void;
}) {
  return (
    <aside className="audit-panel">
      <div className="audit-heading">
        <div><span>Forensic output</span><h2>Evidence captured</h2></div>
        <button onClick={onClose}>Close</button>
      </div>
      {evidence.length === 0 ? (
        <p className="no-evidence">No forensic evidence has been resolved.</p>
      ) : (
        evidence.map((item, index) => (
          <article className="evidence-card high" key={`${item.ruleId}-${index}`}>
            <div className="evidence-title">
              <span>{String(index + 1).padStart(2, "0")}</span>
              <h3>{TITLES[item.ruleId] ?? item.ruleId}</h3>
            </div>
            <p>{item.reason}</p>
            <div className="evidence-ids">
              {item.txIds.map((id) => (
                <code className={observed.some((tx) => tx.txId === id) ? "implicated" : ""} key={id}>{id}</code>
              ))}
            </div>
          </article>
        ))
      )}
    </aside>
  );
}
