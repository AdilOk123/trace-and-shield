"use client";
import { useEffect, useRef, useState, type Ref } from "react";
import type { EvalResult, LevelConfig, ShieldStep, TxStep, UnshieldStep } from "@/lib/types";
import { RULE_NAMES } from "./watcherLines";

type Anchor = { l: number; r: number; y: number };
export type Flight = { id: string; kind: "shield" | "unshield" } | null;

// Stable pseudo-random coin positions in the pool, so coins don't jump between renders.
const SPOTS = Array.from({ length: 16 }, (_, i) => ({ x: 12 + ((i * 37) % 76), y: 18 + ((i * 53) % 64), r: (i * 29) % 40 }));

export default function Arena({
  ref,
  level,
  steps,
  result,
  destination,
  audit,
  seizing,
  flight,
}: {
  ref?: Ref<HTMLDivElement>;
  level: LevelConfig;
  steps: TxStep[];
  result: EvalResult;
  destination: string;
  audit: boolean;
  seizing: boolean;
  flight: Flight;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const [anchors, setAnchors] = useState<Record<string, Anchor>>({});

  // Measure pins after every render; only store when something moved, so this settles.
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const measure = () => {
      const box = board.getBoundingClientRect();
      const next: Record<string, Anchor> = {};
      board.querySelectorAll<HTMLElement>("[data-tx]").forEach((el) => {
        const r = el.getBoundingClientRect();
        next[el.dataset.tx!] = { l: r.left - box.left, r: r.right - box.left, y: r.top - box.top + r.height / 2 };
      });
      setAnchors((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    const raf = requestAnimationFrame(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(board);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  });

  const deposits = steps.filter((s): s is ShieldStep => s.kind === "shield");
  const withdrawals = steps.filter((s): s is UnshieldStep => s.kind === "unshield");
  const payee = level.audit?.payeeAddress;
  const seized = new Set(seizing ? result.battle.seizedTxIds : []);
  const disclosed = new Set(result.state.disclosedAccounts);
  const threads = result.triggeredRules.flatMap((rule) =>
    rule.links.map((l) => ({ ...l, ruleId: rule.ruleId, key: `${rule.ruleId}:${l.from}:${l.to}` })),
  );
  // Two rules can link the same pair: fan them out so each thread and label stays visible.
  const pairIndex = threads.map((t, i) => threads.slice(0, i).filter((u) => u.from === t.from && u.to === t.to).length);

  const addresses = [...new Set([...withdrawals.map((w) => w.address), destination])];
  const multiAccount = level.accounts.length > 1;

  return (
    <div ref={ref} className={`arena ${audit ? "is-audit" : ""}`}>
      <div className="board" ref={boardRef}>
        {/* 01 · Wallet: everything here is public */}
        <section className="zone zone-wallet" aria-label="Your public wallet">
          <header className="zone-head">
            <span className="zone-name">Your wallet</span>
            <span className="tag tag-public">Public</span>
          </header>
          <p className="addr">{level.sourceAddress}</p>
          <p className="figure">
            <span className="coin-dot" aria-hidden />
            {result.state.budget}
          </p>
          <p className="caption">left to move · fee {level.fees.shield} per deposit</p>
          <ol className="pins">
            {deposits.map((d) => (
              <li key={d.id} className="pin pin-deposit" data-tx={d.id}>
                <span className="pin-id">{d.id}</span>
                <span className="pin-amt">{d.amount}</span>
                <span className="pin-meta">
                  tick {d.tick}
                  {audit && multiAccount && <em className="hidden-note"> · {d.account}, hidden</em>}
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* 02 · Shielded pool: the Watcher sees nothing inside */}
        <section className="zone zone-pool" aria-label="Shielded pool">
          <header className="zone-head">
            <span className="zone-name">Shielded pool</span>
            <span className="tag tag-hidden">Hidden</span>
          </header>
          <div className={`basins ${multiAccount ? "two" : ""}`}>
            {level.accounts.map((account) => {
              const balance = result.state.shielded[account] ?? 0;
              const coins = Math.min(SPOTS.length, Math.ceil(balance / 7));
              return (
                <div className="basin" key={account}>
                  <div className="water" aria-hidden>
                    {SPOTS.slice(0, coins).map((s, i) => (
                      <span key={i} className="sunk-coin" style={{ left: `${s.x}%`, top: `${s.y}%`, rotate: `${s.r - 20}deg` }} />
                    ))}
                  </div>
                  <div className="basin-label">
                    {multiAccount && <span className="basin-name">{account}</span>}
                    <span className="basin-figure">{balance}</span>
                    {disclosed.has(account) && <span className="tag tag-key">Key with auditor</span>}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="caption pool-caption">Inside the pool, amounts and links are encrypted</p>
        </section>

        {/* 03 · Destinations: public again */}
        <section className="zone zone-dest" aria-label="Destinations">
          <header className="zone-head">
            <span className="zone-name">Destinations</span>
            <span className="tag tag-public">Public</span>
          </header>
          <p className="figure">
            <span className="coin-dot" aria-hidden />
            {result.state.delivered}
            <span className="figure-of"> / {level.targetPayout}</span>
          </p>
          <div className="meter" aria-hidden>
            <div style={{ transform: `scaleX(${Math.min(1, result.state.delivered / level.targetPayout)})` }} />
          </div>
          <p className="caption">
            {level.audit
              ? `Your coins out. Supplier paid ${result.state.paidToPayee} of ${level.audit.requiredAmount}`
              : "Your coins out of the pool"}
          </p>
          <ul className="addresses">
            {addresses.map((address) => (
              <li key={address} className={`address ${address === destination ? "is-next" : ""}`}>
                <p className="address-name">
                  {address === payee ? "Supplier" : address === level.sourceAddress ? "Your wallet (same address)" : "Your address"}
                  {address === destination && <span className="next-tag">next</span>}
                </p>
                <p className="addr">{address}</p>
                <ol className="pins">
                  {withdrawals
                    .filter((w) => w.address === address)
                    .map((w) => (
                      <li key={w.id} className={`pin pin-withdraw ${seized.has(w.id) ? "is-seized" : ""}`} data-tx={w.id}>
                        <span className="pin-id">{w.id}</span>
                        <span className="pin-amt">{w.amount}</span>
                        <span className="pin-meta">
                          {seized.has(w.id) ? "frozen" : `tick ${w.tick}`}
                          {audit && multiAccount && <em className="hidden-note"> · {w.account}, hidden</em>}
                        </span>
                      </li>
                    ))}
                </ol>
              </li>
            ))}
            {payee && !addresses.includes(payee) && (
              <li className={`address ${payee === destination ? "is-next" : ""}`}>
                <p className="address-name">Supplier</p>
                <p className="addr">{payee}</p>
              </li>
            )}
          </ul>
        </section>

        {/* The Watcher's red threads between pins he has linked */}
        <svg className="threads" aria-hidden>
          {threads.map((t, i) => {
            const a = anchors[t.from];
            const b = anchors[t.to];
            if (!a || !b) return null;
            const fromDeposit = deposits.some((d) => d.id === t.from);
            const x1 = fromDeposit ? a.r : a.l;
            const x2 = b.l;
            const sameSide = Math.abs(x1 - x2) < 40;
            const fan = pairIndex[i] * 56;
            const cx = sameSide ? Math.min(x1, x2) - 64 - fan : (x1 + x2) / 2;
            const cy = sameSide ? (a.y + b.y) / 2 : Math.max(a.y, b.y) + 48 + fan;
            return (
              <g key={t.key} className={`thread thread-${t.ruleId}`}>
                <path d={`M ${x1} ${a.y} Q ${cx} ${cy} ${x2} ${b.y}`} pathLength={1} />
                <circle cx={x1} cy={a.y} r={4} />
                <circle cx={x2} cy={b.y} r={4} />
                {audit && (
                  <text x={(x1 + 2 * cx + x2) / 4} y={(a.y + 2 * cy + b.y) / 4 - 8} textAnchor="middle">
                    {RULE_NAMES[t.ruleId]}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {flight && (
          <div key={flight.id} className={`flight flight-${flight.kind}`} aria-hidden>
            <span className="flying-coin" />
          </div>
        )}
      </div>
    </div>
  );
}
