"use client";
import { useEffect, useState } from "react";
import type { GameState, LevelConfig } from "@/lib/types";

type Props = {
  level: LevelConfig;
  state: GameState;
  account: string;
  onAccount: (a: string) => void;
  toPayee: boolean;
  onToPayee: (v: boolean) => void;
  onShield: (amount: number) => void;
  onWithdraw: (amount: number) => void;
  onWait: (ticks: number) => void;
  onRotate: () => void;
  onDisclose: () => void;
  onFinish: () => void;
};

const Key = ({ k }: { k: string }) => <kbd className="keycap">{k}</kbd>;

export default function Controls(p: Props) {
  const { level, state, account } = p;
  const maxIn = Math.max(0, state.budget - level.fees.shield);
  const maxOut = Math.max(0, (state.shielded[account] ?? 0) - level.fees.unshield);
  const [inAmt, setIn] = useState(maxIn);
  const [outAmt, setOut] = useState(0);
  const canDisclose = level.availableActions.includes("disclose");

  // Keyboard play: S shield, W withdraw, 1 / 3 wait, R new address, Enter finish.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "s") p.onShield(inAmt);
      else if (k === "w") p.onWithdraw(outAmt);
      else if (k === "1") p.onWait(1);
      else if (k === "3") p.onWait(3);
      else if (k === "r" && !p.toPayee) p.onRotate();
      else if (k === "d" && canDisclose) p.onDisclose();
      else if (k === "enter") p.onFinish();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

  return (
    <section className="controls" aria-label="Your moves">
      {level.accounts.length > 1 && (
        <div className="control-group">
          <p className="control-label">Shielded account</p>
          <div className="segmented" role="radiogroup" aria-label="Shielded account">
            {level.accounts.map((a) => (
              <button key={a} role="radio" aria-checked={a === account} className={a === account ? "is-on" : ""} onClick={() => p.onAccount(a)}>
                {a}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="control-group">
        <p className="control-label">Deposit into the pool</p>
        <div className="move-row">
          <input aria-label="Deposit amount" type="number" min={1} value={inAmt} onChange={(e) => setIn(num(e.target.value))} />
          <button className="chip" onClick={() => setIn(maxIn)}>Max {maxIn}</button>
        </div>
        <button className="move move-primary" onClick={() => p.onShield(inAmt)}>
          Shield <Key k="S" />
        </button>
      </div>

      <div className="control-group">
        <p className="control-label">Withdraw from the pool</p>
        {level.audit && (
          <div className="segmented" role="radiogroup" aria-label="Withdraw to">
            <button role="radio" aria-checked={!p.toPayee} className={!p.toPayee ? "is-on" : ""} onClick={() => p.onToPayee(false)}>
              My address
            </button>
            <button role="radio" aria-checked={p.toPayee} className={p.toPayee ? "is-on" : ""} onClick={() => p.onToPayee(true)}>
              Pay supplier
            </button>
          </div>
        )}
        <div className="move-row">
          <input aria-label="Withdraw amount" type="number" min={1} value={outAmt} onChange={(e) => setOut(num(e.target.value))} />
          <button className="chip" onClick={() => setOut(maxOut)}>Max {maxOut}</button>
        </div>
        <button className="move" onClick={() => p.onWithdraw(outAmt)}>
          Withdraw <Key k="W" />
        </button>
        <button className="move move-quiet" onClick={p.onRotate} disabled={p.toPayee}>
          New address <Key k="R" />
        </button>
      </div>

      <div className="control-group">
        <p className="control-label">
          Let time pass <span className="control-meta">{state.ticksLeft} ticks left</span>
        </p>
        <div className="move-pair">
          <button className="move move-quiet" onClick={() => p.onWait(1)}>
            Wait 1 <Key k="1" />
          </button>
          <button className="move move-quiet" onClick={() => p.onWait(3)}>
            Wait 3 <Key k="3" />
          </button>
        </div>
      </div>

      {canDisclose && (
        <div className="control-group">
          <p className="control-label">Auditor</p>
          <button className="move move-quiet" onClick={p.onDisclose}>
            Give {account} viewing key <Key k="D" />
          </button>
        </div>
      )}

      <button className="move move-finish" onClick={p.onFinish}>
        Finish route <Key k="Enter" />
      </button>
    </section>
  );
}
