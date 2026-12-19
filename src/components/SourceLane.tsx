import type { TxStep } from "@/lib/types";

export default function SourceLane({ balance, transactions }: { balance: number; transactions: TxStep[] }) {
  return (
    <section className="lane source-lane">
      <div className="lane-heading"><span>01</span><h2>Source</h2></div>
      <div className="lane-total"><span>Available</span><strong>{balance.toFixed(0)}</strong></div>
      <div className="lane-stack">
        {balance > 0 ? (
          <div className="fund-chip"><span>PRIMARY WALLET</span><strong>{balance}</strong></div>
        ) : (
          <div className="lane-empty">Wallet depleted</div>
        )}
      </div>
      <div className="lane-count">{transactions.filter((tx) => tx.kind === "shield").length} outbound</div>
    </section>
  );
}
