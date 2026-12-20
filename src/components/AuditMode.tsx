import type { EvalResult } from "@/lib/types";
import { RISK_DISCLAIMER } from "@/lib/scoring";
import { RULE_NAMES } from "./watcherLines";

/** The Watcher's side of the table: what is public, what he inferred, what only the auditor saw. */
export default function AuditMode({ result, onClose }: { result: EvalResult; onClose: () => void }) {
  return (
    <section className="audit" aria-label="How the Watcher sees your route">
      <header className="audit-head">
        <div>
          <p className="control-label">The Watcher&apos;s view</p>
          <h2>How he built the case</h2>
        </div>
        <button className="move move-quiet" onClick={onClose}>
          Back <kbd className="keycap">Esc</kbd>
        </button>
      </header>

      <div className="audit-block">
        <p className="audit-kind kind-public">Public on the chain</p>
        <p className="audit-sub">Every deposit and withdrawal shows its amount, address and time</p>
        <ul className="observed">
          {result.observed.map((o) => (
            <li key={o.txId}>
              <span className="pin-id">{o.txId}</span>
              <span>{o.kind === "shield" ? "in" : "out"}</span>
              <span className="pin-amt">{o.amount}</span>
              <span className="audit-meta">tick {o.tick}</span>
            </li>
          ))}
          {result.observed.length === 0 && <li className="audit-meta">Nothing yet</li>}
        </ul>
      </div>

      <div className="audit-block">
        <p className="audit-kind kind-inferred">Inferred by the Watcher</p>
        <p className="audit-sub">Correlation signals, not proof. The pool itself stays sealed</p>
        {result.triggeredRules.length === 0 && <p className="audit-meta">No threads. He has nothing.</p>}
        {result.triggeredRules.map((rule) => (
          <article className="evidence" key={rule.ruleId}>
            <header>
              <span>{RULE_NAMES[rule.ruleId]}</span>
              <span className="evidence-points">+{rule.points}</span>
            </header>
            <ul>
              {rule.evidence.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      {result.audit && (
        <div className="audit-block">
          <p className="audit-kind kind-disclosed">Shown only to the auditor</p>
          <p className="audit-sub">A viewing key reveals its whole account, privately. It proves what the account did, not who you are</p>
          <p className="audit-meta">
            {result.audit.disclosedAccounts.length
              ? `Key for ${result.audit.disclosedAccounts.join(", ")}: ${result.audit.disclosedTxIds.join(", ") || "no transactions"}`
              : "No viewing key given"}
          </p>
          {result.audit.overDisclosedTxIds.length > 0 && (
            <p className="audit-warn">Also exposed: {result.audit.overDisclosedTxIds.join(", ")}, a private withdrawal</p>
          )}
        </div>
      )}

      <p className="disclaimer">{RISK_DISCLAIMER}</p>
    </section>
  );
}
