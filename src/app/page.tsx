"use client";

import { useMemo, useState } from "react";
import GameBoard from "@/components/GameBoard";
import GameHUD from "@/components/GameHUD";
import TransactionLog from "@/components/TransactionLog";
import AuditMode from "@/components/AuditMode";
import VictoryScreen from "@/components/VictoryScreen";
import FailureScreen from "@/components/FailureScreen";
import type { TxStep } from "@/lib/types";
import { appendStep, simulate } from "@/lib/validation";
import { evaluateRound } from "@/lib/evaluateRound";
import { freshAddress, LEVELS } from "@/lib/levels";

export default function Home() {
  const level = LEVELS[0];
  const [steps, setSteps] = useState<TxStep[]>([]);
  const [amount, setAmount] = useState(20);
  const [split, setSplit] = useState(1);
  const [addressIndex, setAddressIndex] = useState(1);
  const [audit, setAudit] = useState(false);
  const [notice, setNotice] = useState("Choose an action to begin.");
  const [started, setStarted] = useState(false);

  const result = useMemo(() => evaluateRound(steps, level), [steps, level]);
  const liveState = useMemo(() => simulate(steps, level).state, [steps, level]);

  function addStep(draft: Parameters<typeof appendStep>[1]) {
    const next = appendStep(steps, draft, level);
    if (next.ok) {
      setSteps(next.steps);
      setNotice(draft.kind === "wait"
        ? `Waited ${"ticks" in draft ? draft.ticks : 0} tick(s).`
        : draft.kind === "unshield"
          ? `Withdrawing ${draft.amount} units to ${draft.address}.`
          : "Move applied.");
    } else {
      setNotice(next.error.message);
    }
  }

  function shield() {
    const parts = Array.from({ length: split }, (_, index) =>
      ({ kind: "shield", amount: Math.floor(amount / split) }) as const,
    );
    let nextSteps = steps;
    for (const draft of parts) {
      const next = appendStep(nextSteps, draft, level);
      if (!next.ok) {
        setNotice(next.error.message);
        break;
      }
      nextSteps = next.steps;
    }
    if (nextSteps !== steps) {
      setSteps(nextSteps);
      setNotice(`Shielded ${split} split payment(s).`);
    }
  }

  function unshield() {
    addStep({ kind: "unshield", amount, address: freshAddress(addressIndex) });
  }

  function wait(ticks: number) {
    addStep({ kind: "wait", ticks });
  }

  function rotate() {
    setAddressIndex((value) => value + 1);
    setNotice(`Destination rotated to ${freshAddress(addressIndex + 1)}.`);
  }

  function retry() {
    setSteps([]);
    setAddressIndex(1);
    setAudit(false);
    setNotice("Round reset. Choose an action to begin.");
  }

  if (!started) {
    return (
      <main className="starter-shell">
        <header className="starter-header">
          <div className="brand">
            <span className="brand-mark">T/S</span>
            <div><strong>Trace <i>&</i> Shield</strong><small>Routing protocol</small></div>
          </div>
          <div className="system-status"><span /> System ready</div>
        </header>

        <section className="starter-grid">
          <div className="starter-copy">
            <div className="eyebrow"><span>01</span> Training corridor</div>
            <h1>Move beyond<br /><em>the obvious trace.</em></h1>
            <p className="starter-lead">
              Route funds through the shielded pool without leaving a correlation the Watcher can resolve.
            </p>

            <div className="mission-card">
              <div className="mission-heading">
                <div>
                  <span>Current level</span>
                  <h2>{level.name}</h2>
                </div>
                <b>1 / 3</b>
              </div>
              <p>{level.briefing}</p>
              <div className="mission-stats">
                <div><span>Budget</span><strong>{level.startingBudget}</strong></div>
                <div><span>Target</span><strong>{level.targetPayout}</strong></div>
                <div><span>Risk limit</span><strong>{level.maxRisk}%</strong></div>
                <div><span>Tick limit</span><strong>{level.tickLimit}</strong></div>
              </div>
            </div>

            <button className="begin-button" onClick={() => setStarted(true)}>
              <span>Begin level</span>
              <b>→</b>
            </button>
          </div>

          <aside className="starter-visual" aria-label="Routing system preview">
            <div className="visual-grid">
              <div className="orbit orbit-outer" />
              <div className="orbit orbit-inner" />
              <div className="source-node"><span>01</span><b>Source</b></div>
              <div className="shield-node"><span>02</span><b>Shield</b></div>
              <div className="destination-node"><span>03</span><b>Destination</b></div>
              <div className="trace-line trace-a" />
              <div className="trace-line trace-b" />
              <div className="node-pulse pulse-a" />
              <div className="node-pulse pulse-b" />
            </div>
            <div className="watcher-card">
              <span className="watcher-icon">!</span>
              <div>
                <small>The Watcher</small>
                <strong>Correlations, not proof</strong>
              </div>
              <p>The risk gauge is a heuristic score based only on public transaction signals.</p>
            </div>
          </aside>
        </section>

        <footer className="starter-footer">
          <span>Trace & Shield protocol</span>
          <div><i /> Forensic simulation</div>
        </footer>
      </main>
    );
  }

  return (
    <main className="game-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">T/S</span>
          <div><strong>Trace <i>&</i> Shield</strong><small>Routing protocol</small></div>
        </div>
        <div className="level-meta"><span>Level 01</span><b>{level.name}</b></div>
        <button className="audit-toggle" onClick={() => setAudit((value) => !value)}>
          {audit ? "Return to player view" : "See How I Caught You"}
        </button>
      </header>

      <section className="objective-bar" aria-label="Round status">
        <div>
          <span>Objective</span>
          <strong>Deliver {level.targetPayout} units</strong>
        </div>
        <div className="objective-progress" aria-label={`${liveState.delivered} of ${level.targetPayout} units delivered`}>
          <div style={{ width: `${Math.min(100, (liveState.delivered / level.targetPayout) * 100)}%` }} />
        </div>
        <p key={notice} role="status" aria-live="polite">{notice}</p>
      </section>

      {liveState.delivered >= level.targetPayout ||
      result.riskScore > level.maxRisk ||
      liveState.ticksLeft <= 0 ||
      result.validationError !== null ? (
        result.outcome === "victory" ? (
          <VictoryScreen onRetry={retry} onAudit={() => setAudit(true)} evidence={result.triggeredRules} result={result} />
        ) : (
          <FailureScreen onRetry={retry} onAudit={() => setAudit(true)} evidence={result.triggeredRules} result={result} />
        )
      ) : (
        <div className="game-layout">
          {audit ? (
            <AuditMode evidence={result.triggeredRules} observed={result.observed} onClose={() => setAudit(false)} />
          ) : (
            <GameHUD
              amount={amount}
              onAmount={setAmount}
              split={split}
              onSplit={setSplit}
              onShield={shield}
              onUnshield={unshield}
              onWait={wait}
              onRotate={rotate}
              budget={liveState.budget}
              pool={Object.values(liveState.shielded).reduce((sum, value) => sum + value, 0)}
              actions={steps.length}
              tick={liveState.tick}
              tickLimit={level.tickLimit}
              risk={result.riskScore}
              riskLimit={level.maxRisk}
              disabled={false}
              destinationAddress={freshAddress(addressIndex)}
            />
          )}
          <div className="board-column">
            <GameBoard
              budget={liveState.budget}
              pool={Object.values(liveState.shielded).reduce((sum, value) => sum + value, 0)}
              destination={liveState.delivered}
              target={level.targetPayout}
              transactions={steps}
              audit={audit}
            />
            <TransactionLog transactions={steps} />
          </div>
        </div>
      )}
    </main>
  );
}
