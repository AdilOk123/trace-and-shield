import type { TxStep } from "@/lib/types";

export default function TransitLane({
  balance,
  transactions,
  audit,
}: {
  balance: number;
  transactions: TxStep[];
  audit: boolean;
}) {
  return (
    <section className="lane transit-lane">
      <div className="lane-heading"><span>02</span><h2>Transit</h2></div>
      <div className="lane-total"><span>Pool</span><strong>{balance.toFixed(0)}</strong></div>
      <div className="lane-stack">
        {transactions.slice(-5).map((tx) => (
          <div className={`tx-chip ${tx.kind} ${audit ? "audit-chip" : ""}`} key={tx.id}>
            <span>{tx.id}</span>
            <strong>{tx.kind === "wait" ? tx.ticks : tx.kind === "disclose" ? "KEY" : tx.amount}</strong>
            <small>{tx.kind.toUpperCase()}</small>
          </div>
        ))}
        {balance === 0 && <div className="lane-empty">No active shield</div>}
      </div>
    </section>
  );
}
