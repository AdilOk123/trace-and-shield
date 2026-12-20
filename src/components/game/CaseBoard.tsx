"use client";
import { useState } from "react";
import type { Case } from "@/lib/cases";

interface Props {
  cases: Case[];
  done: (c: Case) => number;
  habits: string[]; // what his file says about you, already in his words
  onAccept: (c: Case) => void;
}

const Pips = ({ n }: { n: number }) => (
  <span className="pips" role="img" aria-label={`Difficulty ${n} of 5`}>
    {Array.from({ length: 5 }, (_, i) => (
      <i key={i} className={i < n ? "on" : ""} />
    ))}
  </span>
);

/** Operations HQ: every case the city offers tonight, and the full sheet of the one you're reading. */
export default function CaseBoard({ cases, done, habits, onAccept }: Props) {
  const [pick, setPick] = useState(0);
  const c = cases[Math.min(pick, cases.length - 1)];
  const l = c.level;
  const intel = [...c.intel, ...habits];
  return (
    <div className="board">
      <ol className="board-list" aria-label="Cases">
        {cases.map((x, i) => (
          <li key={x.archetype}>
            <button className={`case-row ${i === pick ? "on" : ""}`} aria-pressed={i === pick} onClick={() => setPick(i)}>
              <span className="mono case-id">{x.id}</span>
              <span className="case-name">
                <b>{x.title}</b>
                <small>
                  {x.client}
                  {x.stage ? ` · stage ${x.stage.n} of ${x.stage.of}` : ""}
                </small>
              </span>
              <Pips n={x.difficulty} />
              <span className="mono case-fee">+{x.fee}</span>
            </button>
          </li>
        ))}
      </ol>

      <article className="sheet" aria-live="polite">
        <header className="sheet-head">
          <p className="mono">
            {c.id} · {done(c)} done
          </p>
          <h3>{c.title}</h3>
          <p className="sheet-client">for {c.client}</p>
        </header>
        <p className="sheet-objective">{c.objective}</p>
        <dl className="sheet-grid">
          <div>
            <dt>Starting coins</dt>
            <dd className="mono">{l.startingBudget}</dd>
          </div>
          <div>
            <dt>Deliver at least</dt>
            <dd className="mono">{l.targetPayout}</dd>
          </div>
          <div>
            <dt>Night</dt>
            <dd className="mono">{l.tickLimit} ticks</dd>
          </div>
          <div>
            <dt>Fee per move</dt>
            <dd className="mono">
              {l.fees.shield} / {l.fees.unshield}
            </dd>
          </div>
        </dl>
        <dl className="sheet-rows">
          <div>
            <dt>Privacy</dt>
            <dd>
              Caught when his case passes <b className="mono">{l.maxRisk}</b>. Lamp <span className="mono">{l.timingWindow}</span> ticks · Scale{" "}
              <span className="mono">±{l.amountTolerance}</span> · the Eye knows <span className="mono">{l.sourceAddress}</span>.
            </dd>
          </div>
          <div>
            <dt>Audit</dt>
            <dd>
              {l.audit ? (
                <>
                  Pay <b className="mono">{l.audit.requiredAmount}</b> to <span className="mono">{l.audit.payeeAddress}</span> and prove it with one viewing key. Only that payment may show.
                </>
              ) : (
                "None. Nobody gets a key."
              )}
            </dd>
          </div>
          {c.terms.doors && (
            <div>
              <dt>Terms</dt>
              <dd>
                At least <b className="mono">{c.terms.doors}</b> different doors. Win with fewer and the client pays no fee.
              </dd>
            </div>
          )}
          <div>
            <dt>Reward</dt>
            <dd>
              Everything you keep, plus a <b className="mono">{c.fee}</b> fee when the contract is met.
            </dd>
          </div>
          <div>
            <dt>Penalty</dt>
            <dd>{c.penalty}</dd>
          </div>
          <div>
            <dt>Intel</dt>
            <dd>{intel.length ? intel.join(" ") : "Nothing new on him tonight."}</dd>
          </div>
        </dl>
        <button className="act act-primary act-hero" onClick={() => onAccept(c)}>
          Accept {c.id} <kbd>Enter</kbd>
        </button>
      </article>
    </div>
  );
}
