import type { TxStep } from "@/lib/types";

export default function DestinationLane({
  balance,
  target,
  transactions,
}: {
  balance: number;
  target: number;
  transactions: TxStep[];
}) {
  const percent = Math.min(100, (balance / target) * 100);
  return (
    <section className="lane destination-lane">
      <div className="lane-heading"><span>03</span><h2>Destination</h2></div>
      <div className="lane-total"><span>Secured</span><strong>{balance.toFixed(0)}</strong></div>
      <div className="destination-meter"><div style={{ width: `${percent}%` }} /></div>
      <div className="lane-target">Target {target}</div>
      <div className="lane-stack">
        {transactions.filter((tx) => tx.kind === "unshield").slice(-4).map((tx) => (
          <div className="tx-chip unshield" key={tx.id}>
            <span>{tx.id}</span><strong>{tx.amount}</strong><small>RELEASED</small>
          </div>
        ))}
      </div>
    </section>
  );
}
