"use client";
import type { Preview, ScaleMark } from "@/lib/senses";
import type { GameState, LevelConfig, RuleId } from "@/lib/types";
import { SENSE } from "./City";

interface Props {
  level: LevelConfig;
  state: GameState;
  account: string;
  onAccount: (a: string) => void;
  dive: number;
  setDive: (n: number) => void;
  maxDive: number;
  surface: number;
  setSurface: (n: number) => void;
  maxSurface: number;
  scale: ScaleMark[];
  preview: Preview;
  target: string; // human label of the selected door
  destination: string; // its address, as the public chain will show it
  onDive: () => void;
  onSurface: () => void;
  onBuild: () => void;
  onWait: (t: number) => void;
  onKey: () => void;
  onFinish: () => void;
  locked: boolean;
  foresight: boolean; // the Scanner from the safehouse
}

const SENSES: RuleId[] = ["ADDRESS_REUSE", "AMOUNT_MATCH", "TIMING_WINDOW"];

function Amount({ value, max, set, label, bands }: { value: number; max: number; set: (n: number) => void; label: string; bands?: ScaleMark[] }) {
  const disabled = max < 1;
  return (
    <div className="amount">
      <div className="amount-head">
        <span>{label}</span>
        <input
          type="number"
          aria-label={label}
          min={1}
          max={Math.max(1, max)}
          value={disabled ? 0 : value}
          disabled={disabled}
          onChange={(e) => set(Math.max(1, Math.min(max, Math.floor(Number(e.target.value) || 1))))}
        />
      </div>
      <div className="slider">
        {bands && max > 1 && (
          <div className="bands" aria-hidden>
            {bands.map((b) => {
              const lo = Math.max(1, b.low);
              const hi = Math.min(max, b.high);
              if (hi < lo) return null;
              const left = ((lo - 1) / Math.max(1, max - 1)) * 100;
              const width = Math.max(1.5, ((hi - lo) / Math.max(1, max - 1)) * 100);
              return <span key={b.txId} style={{ left: `${left}%`, width: `${width}%` }} title={`The Scale matches ${b.low}–${b.high} to your ${b.amount} deposit`} />;
            })}
          </div>
        )}
        <input type="range" aria-label={`${label} slider`} min={1} max={Math.max(1, max)} value={disabled ? 1 : value} disabled={disabled} onChange={(e) => set(Number(e.target.value))} />
      </div>
    </div>
  );
}

export default function ActionBar(p: Props) {
  const { level, state } = p;
  const multi = level.accounts.length > 1;
  const canKey = level.availableActions.includes("disclose");
  const met = state.delivered >= level.targetPayout && (!level.audit || state.paidToPayee >= level.audit.requiredAmount);
  return (
    <section className={`actionbar ${p.locked ? "locked" : ""}`} aria-label="Your moves">
      {multi && (
        <div className="group chests" role="radiogroup" aria-label="Chest">
          <span className="group-label">Chest</span>
          {level.accounts.map((a) => (
            <button key={a} role="radio" aria-checked={a === p.account} className={`chip ${a === p.account ? "on" : ""}`} onClick={() => p.onAccount(a)}>
              {a} <small>{state.shielded[a]}</small>
            </button>
          ))}
        </div>
      )}

      <div className="group">
        <Amount label="Sink" value={p.dive} max={p.maxDive} set={p.setDive} />
        <button className="act act-dive" onClick={p.onDive} disabled={p.maxDive < 1}>
          Sink {p.maxDive < 1 ? "" : p.dive} <kbd>S</kbd>
        </button>
        {p.maxDive >= 1 && (
          <p className="exposure" title="What everyone will see on the public chain if you sink now. Which chest it lands in stays hidden.">
            <span>public</span> {level.sourceAddress} → pool · {p.dive} · tick {state.tick} · fee {level.fees.shield}
          </p>
        )}
      </div>

      <div className="group">
        <Amount label="Surface" value={p.surface} max={p.maxSurface} set={p.setSurface} bands={p.scale} />
        <div className="surface-row">
          <button className="act act-surface" onClick={p.onSurface} disabled={p.maxSurface < 1}>
            <span>
              Surface {p.maxSurface < 1 ? "" : p.surface} <small>at {p.target}</small>
            </span>
            <kbd>W</kbd>
          </button>
          <button className="act act-small act-door" onClick={p.onBuild} title="Build a new door the Eye has never seen">
            New door <kbd>R</kbd>
          </button>
        </div>
        <div className="foresight" aria-live="polite">
          {p.maxSurface >= 1 && (
            <p className="exposure" title="What everyone will see on the public chain if you surface now. Which deposit paid for it stays hidden.">
              <span>public</span> pool → {p.destination} · {p.surface} · tick {state.tick} · fee {level.fees.unshield}
            </p>
          )}
          {p.maxSurface < 1 ? (
            <span className="calm">Nothing underwater yet</span>
          ) : !p.foresight ? (
            <span className="calm">Read his senses: red marks on the slider, a lit lamp, an eye over the door</span>
          ) : (
            SENSES.map((r) => (
              <span key={r} className={p.preview.fires.includes(r) ? "fires" : "clear"}>
                {SENSE[r]} {p.preview.fires.includes(r) ? "sees it" : "blind"}
              </span>
            ))
          )}
        </div>
      </div>

      <div className="group">
        <span className="group-label">
          Let the night pass <small>{state.ticksLeft} ticks left</small>
        </span>
        <div className="row">
          <button className="act act-small act-wait" onClick={() => p.onWait(1)} disabled={state.ticksLeft < 1}>
            Wait 1 <kbd>1</kbd>
          </button>
          <button className="act act-small act-wait" onClick={() => p.onWait(3)} disabled={state.ticksLeft < 3}>
            Wait 3 <kbd>3</kbd>
          </button>
        </div>
        {canKey && (
          <button className="act act-small act-key" onClick={p.onKey} disabled={state.disclosedAccounts.includes(p.account)}>
            Give auditor the {p.account} key <kbd>D</kbd>
          </button>
        )}
      </div>

      <button className={`act act-finish ${met ? "ready" : ""}`} onClick={p.onFinish}>
        {met ? "Vanish" : "End the night"} <kbd>Enter</kbd>
      </button>
    </section>
  );
}
