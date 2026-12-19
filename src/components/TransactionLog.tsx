import type { TxStep } from "@/lib/types";

export default function TransactionLog({ transactions }: { transactions: TxStep[] }) {
  return (
    <section className="transaction-log">
      <div className="log-heading"><span>Transaction log</span><b>{transactions.length}</b></div>
      <div className="log-list">
        {transactions.length === 0 ? (
          <p>Awaiting first instruction...</p>
        ) : (
          transactions.slice(-7).reverse().map((tx) => (
            <div className="log-row" key={tx.id}>
              <span className={`log-dot ${tx.kind}`} />
              <code>{tx.id}</code>
              <strong>{tx.kind}</strong>
              <span>{tx.kind === "wait" ? `${tx.ticks} ticks` : tx.kind === "disclose" ? tx.account : `${tx.amount} credits`}</span>
              <small>T+{tx.tick}</small>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
