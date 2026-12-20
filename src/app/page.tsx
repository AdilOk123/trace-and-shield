"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Arena, { type Flight } from "@/components/Arena";
import AuditMode from "@/components/AuditMode";
import CaseBar, { type Hit, type Line } from "@/components/CaseBar";
import Controls from "@/components/Controls";
import ResultScreen from "@/components/ResultScreen";
import TitleScreen from "@/components/TitleScreen";
import { useVault } from "@/components/useVault";
import { IDLE, RULE_NAMES, TAUNTS } from "@/components/watcherLines";
import { evaluateRound } from "@/lib/evaluateRound";
import { freshAddress, LEVELS } from "@/lib/levels";
import { RULE_POINTS } from "@/lib/rules";
import type { EvalResult, StepDraft, TxStep } from "@/lib/types";
import { appendStep } from "@/lib/validation";

type Phase = "title" | "brief" | "play" | "caught" | "result";
const START: Line = { text: IDLE.start, tone: "idle" };
const linkKeys = (r: EvalResult) => new Set(r.triggeredRules.flatMap((x) => x.links.map((l) => `${x.ruleId}:${l.from}:${l.to}`)));

export default function Home() {
  const vault = useVault();
  const [levelIndex, setLevelIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("title");
  const [steps, setSteps] = useState<TxStep[]>([]);
  const [addressIndex, setAddressIndex] = useState(0);
  const [account, setAccount] = useState(LEVELS[0].accounts[0]);
  const [toPayee, setToPayee] = useState(false);
  const [line, setLine] = useState<Line>(START);
  const [hits, setHits] = useState<Hit[]>([]);
  const [flight, setFlight] = useState<Flight>(null);
  const [audit, setAudit] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const arenaRef = useRef<HTMLDivElement>(null);

  const level = LEVELS[levelIndex];
  const result = useMemo(() => evaluateRound(steps, level), [steps, level]);
  const payee = level.audit?.payeeAddress;
  const destination = toPayee && payee ? payee : addressIndex === 0 ? level.sourceAddress : freshAddress(addressIndex);

  function start(i: number) {
    setLevelIndex(i);
    setSteps([]);
    setAddressIndex(0);
    setAccount(LEVELS[i].accounts[0]);
    setToPayee(false);
    setLine(START);
    setHits([]);
    setFlight(null);
    setAudit(false);
    setAttempt((a) => a + 1);
    setPhase("brief");
  }

  function act(draft: StepDraft, idle: string) {
    const r = appendStep(steps, draft, level);
    if (!r.ok) {
      setLine({ text: r.error.message, tone: "error" });
      return;
    }
    const next = evaluateRound(r.steps, level);
    const seen = linkKeys(result);
    const firedBefore = new Set(result.triggeredRules.map((x) => x.ruleId));
    const fresh = next.triggeredRules.filter((x) => x.links.some((l) => !seen.has(`${x.ruleId}:${l.from}:${l.to}`)));
    const last = r.steps[r.steps.length - 1];

    setSteps(r.steps);
    if (last.kind === "shield" || last.kind === "unshield") setFlight({ id: last.id, kind: last.kind });

    if (fresh.length) {
      setHits(fresh.map((x) => ({ key: `${x.ruleId}-${last.id}`, label: RULE_NAMES[x.ruleId], points: firedBefore.has(x.ruleId) ? 0 : RULE_POINTS[x.ruleId] })));
      const link = fresh[0].links.find((l) => !seen.has(`${fresh[0].ruleId}:${l.from}:${l.to}`));
      setLine({ text: TAUNTS[fresh[0].ruleId], tone: "hit", evidence: link?.detail });
      arenaRef.current?.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(5px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }],
        { duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    } else {
      setLine({ text: idle, tone: "idle" });
    }

    if (next.riskScore > level.maxRisk) {
      vault.record(level.id, next.battle);
      setPhase("caught");
    }
  }

  function finish() {
    vault.record(level.id, result.battle);
    setAudit(false);
    setPhase("result");
  }

  // Knockout: let the seizure play out, then show the verdict.
  useEffect(() => {
    if (phase !== "caught") return;
    const t = setTimeout(() => setPhase("result"), 2400);
    return () => clearTimeout(t);
  }, [phase]);

  // Enter starts from the title and the briefing, Esc leaves the Watcher's view.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && audit) setAudit(false);
      if (e.key !== "Enter") return;
      if (phase === "brief") setPhase("play");
      else if (phase === "title") {
        e.preventDefault();
        document.querySelector<HTMLButtonElement>(".move-hero")?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, audit]);

  if (phase === "title") return <TitleScreen best={vault.best} total={vault.total} onPlay={start} />;

  const arena = (
    <Arena
      ref={arenaRef}
      level={level}
      steps={steps}
      result={result}
      destination={destination}
      audit={audit}
      seizing={phase === "caught" || (phase === "result" && result.battle.seized > 0)}
      flight={phase === "play" ? flight : null}
    />
  );

  return (
    <main className={`game phase-${phase}`}>
      <header className="topbar">
        <button className="wordmark wordmark-btn" onClick={() => setPhase("title")}>
          Trace &amp; Shield
        </button>
        <p className="level-pill">
          <span>Level {levelIndex + 1}</span> {level.name}
        </p>
        <div className="topbar-right">
          <span className="vault-chip">
            <span className="coin-dot" aria-hidden /> {vault.total} in your vault
          </span>
          {phase === "play" && (
            <button className="move move-quiet move-small" onClick={() => setAudit((a) => !a)}>
              {audit ? "Back to the game" : "Watcher's view"}
            </button>
          )}
        </div>
      </header>

      {phase === "result" && !audit ? (
        <ResultScreen
          level={level}
          result={result}
          isLast={levelIndex === LEVELS.length - 1}
          vaultTotal={vault.total}
          onRetry={() => start(levelIndex)}
          onNext={() => start(levelIndex + 1)}
          onAudit={() => {
            setHits([]);
            setAudit(true);
          }}
        />
      ) : (
        <>
          <CaseBar risk={result.riskScore} limit={level.maxRisk} hits={hits} line={line} />
          <div className="stage">
            {arena}
            {audit ? (
              <AuditMode result={result} onClose={() => setAudit(false)} />
            ) : (
              <Controls
                key={`${level.id}-${attempt}`}
                level={level}
                state={result.state}
                account={account}
                onAccount={setAccount}
                toPayee={toPayee}
                onToPayee={setToPayee}
                onShield={(amount) => act({ kind: "shield", amount, account }, IDLE.shield)}
                onWithdraw={(amount) => act({ kind: "unshield", amount, address: destination, account }, IDLE.unshield)}
                onWait={(ticks) => act({ kind: "wait", ticks }, IDLE.wait)}
                onRotate={() => {
                  setAddressIndex((i) => i + 1);
                  setLine({ text: IDLE.rotate, tone: "idle" });
                }}
                onDisclose={() => act({ kind: "disclose", account }, IDLE.disclose)}
                onFinish={finish}
              />
            )}
          </div>
        </>
      )}

      {phase === "brief" && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="brief-title">
          <div className="brief">
            <p className="verdict-level">Level {levelIndex + 1}</p>
            <h2 id="brief-title">{level.name}</h2>
            <p className="brief-text">{level.briefing}</p>
            <p className="control-label">The Watcher flags</p>
            <ul className="flags">
              <li>
                <span>Address reuse</span>
                <span>exit to an address already tied to you</span>
                <b>+{RULE_POINTS.ADDRESS_REUSE}</b>
              </li>
              <li>
                <span>Amount match</span>
                <span>exit within ±{level.amountTolerance} of a deposit</span>
                <b>+{RULE_POINTS.AMOUNT_MATCH}</b>
              </li>
              <li>
                <span>Timing window</span>
                <span>exit within {level.timingWindow} ticks of a deposit</span>
                <b>+{RULE_POINTS.TIMING_WINDOW}</b>
              </li>
            </ul>
            <dl className="brief-stats">
              <div><dt>Budget</dt><dd>{level.startingBudget}</dd></div>
              <div><dt>Deliver</dt><dd>{level.targetPayout}</dd></div>
              <div><dt>Caught above</dt><dd>{level.maxRisk}</dd></div>
              <div><dt>Ticks</dt><dd>{level.tickLimit}</dd></div>
              <div><dt>Fee per move</dt><dd>{level.fees.shield}</dd></div>
            </dl>
            <button className="move move-primary move-hero" onClick={() => setPhase("play")} autoFocus>
              Start <kbd className="keycap">Enter</kbd>
            </button>
          </div>
        </div>
      )}

      {phase === "caught" && (
        <div className="ko" role="alert">
          <p className="ko-word">Caught</p>
          <p className="ko-sub">The Watcher is freezing {result.battle.seized} of your coins</p>
        </div>
      )}
    </main>
  );
}
