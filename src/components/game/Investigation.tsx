"use client";
import { useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { closeCalls, explainFixes, senseChecks } from "@/lib/casefile";
import { evaluateRound } from "@/lib/evaluateRound";
import { method, type MethodItem, type Stage, type StageId } from "@/lib/method";
import { debriefVoice, script } from "@/lib/narration";
import { RULE_POINTS } from "@/lib/rules";
import { RISK_DISCLAIMER } from "@/lib/scoring";
import { watcherSenses } from "@/lib/senses";
import type { Solution } from "@/lib/solver";
import type { EvalResult, LevelConfig, RuleId, ShieldStep, TxStep, UnshieldStep } from "@/lib/types";
import { buildSteps } from "@/lib/validation";
import { SENSE } from "./City";
import Narrator from "./Narrator";
import { sfx } from "./sfx";

interface Props {
  level: LevelConfig;
  steps: TxStep[];
  result: EvalResult;
  ghost: Solution | null;
  onClose: () => void;
  onReplay: () => void; // the cinematic replay in the city, ghost included
}

type Move = ShieldStep | UnshieldStep;
type View = "his" | "auditor" | "yours";
type Pick = { kind: "tx"; id: string } | { kind: "link"; rule: RuleId; from: string; to: string };
type Route = "you" | "ghost";

const ORDER: RuleId[] = ["ADDRESS_REUSE", "AMOUNT_MATCH", "TIMING_WINDOW"];
const SHORT: Record<RuleId, string> = { ADDRESS_REUSE: "Eye", AMOUNT_MATCH: "Scale", TIMING_WINDOW: "Lamp" };
// one colour per sense, used for every piece of his evidence on this screen
const HUE: Record<RuleId, string> = { ADDRESS_REUSE: "#ff625b", AMOUNT_MATCH: "#e0b04f", TIMING_WINDOW: "#f3e2a0" };
const TRUTH = "#55c9b5"; // what really happened in the river: only you know it

// the timeline plate, in viewBox units
const VW = 1000;
const X0 = 182;
const X1 = 984;
const AXIS = 24;
const SRC = 76;
const RIV0 = 112;
const RIV1 = 176;
const ROW0 = 222;
const ROWH = 46;

const press = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    fn();
  }
};

/** The investigation terminal: the night as he reconstructs it, tick by tick, from public data only. */
export default function Investigation(p: Props) {
  const [route, setRoute] = useState<Route>("you");
  const ghostSteps = useMemo(() => (p.ghost ? buildSteps(p.ghost.drafts, p.level).steps : null), [p.ghost, p.level]);
  const voice = useMemo(() => debriefVoice(p.level), [p.level]);
  const theGhost = route === "ghost" && p.ghost && ghostSteps;
  return (
    <>
      <Board
        key={route}
        {...p}
        steps={theGhost ? ghostSteps : p.steps}
        result={theGhost ? p.ghost!.result : p.result}
        route={route}
        say={voice && route === "you" ? <Narrator voice={voice} lines={script(p.level).length} placement="file" /> : null}
        onRoute={
          p.ghost
            ? (r) => {
                setRoute(r);
                sfx.click();
              }
            : undefined
        }
      />
    </>
  );
}

function Board({ level, steps, result, ghost, onClose, onReplay, route, onRoute, say }: Props & { route: Route; onRoute?: (r: Route) => void; say: ReactNode }) {
  const T = level.tickLimit;
  const moves = steps.filter((s): s is Move => s.kind === "shield" || s.kind === "unshield");
  const deps = moves.filter((s): s is ShieldStep => s.kind === "shield");
  const wds = moves.filter((s): s is UnshieldStep => s.kind === "unshield");
  const byId = new Map(moves.map((m) => [m.id, m]));

  const [t, setT] = useState(T);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<View>("his");
  const [pick, setPick] = useState<Pick | null>(() => {
    const r = result.triggeredRules[0];
    if (r?.links[0]) return { kind: "link", rule: r.ruleId, from: r.links[0].from, to: r.links[0].to };
    const w = steps.find((s) => s.kind === "unshield");
    return w ? { kind: "tx", id: w.id } : null;
  });

  // his case as it stood at the playhead: the engine re-run on the night so far
  const known = useMemo(() => evaluateRound(steps.filter((s) => s.tick <= t), level), [steps, level, t]);
  const before = useMemo(() => evaluateRound(steps.filter((s) => s.tick < t), level), [steps, level, t]);
  const stages = useMemo(() => method(steps, result, level), [steps, result, level]);
  const [stage, setStage] = useState<StageId | null>(null);
  const [focus, setFocus] = useState<string[]>([]);
  const eyes = useMemo(() => new Set(watcherSenses(steps.filter((s) => s.tick <= t), level).eye), [steps, level, t]);
  const calls = useMemo(() => closeCalls(steps, result, level), [steps, result, level]);
  const lesson = useMemo(() => level.lesson || (ghost ? explainFixes(level, steps, result, ghost)[0] : "") || "", [level, ghost, steps, result]);

  const running = playing && t < T;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setT((x) => Math.min(T, x + 1)), 650);
    return () => window.clearInterval(id);
  }, [running, T]);

  const dests = [...new Set(wds.map((w) => w.address).filter((a) => a !== level.sourceAddress))];
  const rowY = (a: string) => (a === level.sourceAddress ? SRC : ROW0 + dests.indexOf(a) * ROWH);
  const H = ROW0 + Math.max(1, dests.length) * ROWH + 10;
  const colW = (X1 - X0) / (T + 1);
  const xOf = (tick: number) => X0 + colW * (tick + 0.5);
  const at = (m: Move): [number, number] => [xOf(m.tick), m.kind === "shield" ? SRC : rowY(m.address)];
  const seen = (id: string) => view === "yours" || (view === "auditor" && !!result.audit?.disclosedTxIds.includes(id));
  const fired = new Set(known.triggeredRules.map((r) => r.ruleId));
  const linked = new Set(result.triggeredRules.flatMap((r) => r.links.map((l) => l.to)));
  const caught = result.riskScore > result.maxRisk;
  const n = wds.filter((w) => linked.has(w.id)).length;
  const headline = caught
    ? `He tied ${n} of ${wds.length} withdrawal${wds.length === 1 ? "" : "s"} to you.`
    : n
      ? `He saw ${n} of ${wds.length}, and it wasn't enough.`
      : wds.length
        ? "Nothing at the surface ties these coins to you."
        : "Nothing surfaced tonight.";

  // the river's real level, tick by tick (your view only)
  const balance = Array.from({ length: T + 1 }, (_, k) => moves.reduce((b, m) => (m.tick > k ? b : m.kind === "shield" ? b + m.amount : b - m.amount - m.fee), 0));
  const top = Math.max(1, ...balance);
  const levelY = (b: number) => RIV1 - 6 - (b / top) * (RIV1 - RIV0 - 22);
  const riverPath =
    `M${X0} ${RIV1}` +
    balance.map((b, k) => `L${(X0 + colW * k).toFixed(1)} ${levelY(b).toFixed(1)}L${(X0 + colW * (k + 1)).toFixed(1)} ${levelY(b).toFixed(1)}`).join("") +
    `L${X1} ${RIV1}Z`;

  const select = (p: Pick) => {
    setPick(p);
    setStage(null);
    setFocus([]);
    sfx.click();
  };
  const dim = (...ids: string[]) => focus.length > 0 && !ids.some((id) => focus.includes(id));

  // what changed in his case at the playhead: the engine at this tick against the tick before
  const had = new Set(before.triggeredRules.flatMap((r) => r.links.map((l) => `${r.ruleId}:${l.from}:${l.to}`)));
  const news = known.triggeredRules.flatMap((r) =>
    r.links.filter((l) => !had.has(`${r.ruleId}:${l.from}:${l.to}`)).map((l) => ({ r: r.ruleId, l, first: !before.triggeredRules.some((b) => b.ruleId === r.ruleId) })),
  );
  const now = moves.filter((m) => m.tick === t);
  const keys = view !== "his" ? steps.filter((s) => s.kind === "disclose" && s.tick === t) : [];
  const update = news.length
    ? news.map((x) => `his ${SHORT[x.r]} ties ${x.l.to} to ${x.l.from}${x.first ? `, case +${RULE_POINTS[x.r]}` : ", same sense, no new points"}`).join("; ")
    : now.length
      ? `${now.map((m) => `${m.id} ${m.kind === "shield" ? "sinks" : "surfaces"} ${m.amount}`).join(", ")}; nothing he can tie`
      : keys.length
        ? ""
        : "quiet on the surface";
  const keyNote = keys.map((k) => (k.kind === "disclose" ? `the ${k.account} key goes to the auditor, in private` : "")).join("; ");
  const openStage = (s: Stage) => {
    const off = stage === s.id;
    setStage(off ? null : s.id);
    setFocus(off ? [] : [...new Set(s.items.flatMap((i) => i.txIds))]);
    sfx.click();
  };

  // his links at the playhead, bowed so two senses on the same pair don't overlap
  const arcs = known.triggeredRules.flatMap((r) =>
    r.links.map((l) => {
      const a = byId.get(l.from);
      const b = byId.get(l.to);
      if (!a || !b) return null;
      const [ax, ay] = at(a);
      const [bx, by] = at(b);
      const k = ORDER.indexOf(r.ruleId);
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const bow = 26 + k * 20;
      const cx = (ax + bx) / 2 + (dy / len) * bow;
      const cy = (ay + by) / 2 - (dx / len) * bow;
      const on = pick?.kind === "link" && pick.rule === r.ruleId && pick.from === l.from && pick.to === l.to;
      return { r: r.ruleId, l, d: `M${ax} ${ay}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${bx} ${by}`, mx: 0.08 * ax + 0.4 * cx + 0.52 * bx, my: 0.08 * ay + 0.4 * cy + 0.52 * by, on }; // badge at 72% along the arc, clear of the river
    }),
  );

  return (
    <main className="fx">
      <header className="fx-top">
        <button className="act act-small" onClick={onClose}>
          ← Back
        </button>
        <p className="kicker">Investigation terminal · {level.name}{route === "ghost" ? " · the ghost's route" : ""}</p>
        <button className="act act-small" onClick={onReplay}>
          Replay in the city{ghost ? ", then the ghost" : ""}
        </button>
      </header>

      <section className="fx-lede">
        <div>
          <h1>{headline}</h1>
          {route === "ghost" && (
            <p className="fx-ghost-note">
              <b>The ghost.</b> The solver&apos;s best route under tonight&apos;s three rules: lowest case, most kept. One way through, not the only right one.
            </p>
          )}
          {say}
          {result.outcome === "failure" && !caught && (
            <p className="fx-fail">
              <b>The night failed.</b> {result.failureReasons.map((f) => f.message).join(" ")}
            </p>
          )}
        </div>
        <div className="fx-meter" role="img" aria-label={`His case at tick ${t}: ${known.riskScore} of a ${result.maxRisk} limit`}>
          <div className="fx-meter-bar">
            {[...ORDER.filter((r) => fired.has(r)), ...ORDER.filter((r) => !fired.has(r))].map((r) => (
              <span key={r} className={fired.has(r) ? "on" : ""} style={{ width: `${RULE_POINTS[r]}%`, ["--hue" as string]: HUE[r] }}>
                <b>{SHORT[r]}</b> +{RULE_POINTS[r]}
              </span>
            ))}
            <i className="fx-limit" style={{ left: `${result.maxRisk}%` }}>
              <em>limit {result.maxRisk}</em>
            </i>
          </div>
          <p>
            His case at tick <b className="mono">{t}</b>: <b className="mono">{known.riskScore}</b>. {RISK_DISCLAIMER.split(":")[0]}.
          </p>
        </div>
      </section>

      <div className="fx-body">
        <section className="fx-plate" aria-label="Timeline of the night">
          <nav className="fx-method" aria-label="Work the case: the investigation method">
            {stages.map((s, i) => {
              const bad = s.items.some((it) => it.status === "broken" || it.status === "not-supported" || it.kind === "risk");
              return (
                <button key={s.id} className={`fx-step ${stage === s.id ? "on" : ""} ${bad && (s.id === "verify" || s.id === "controls" || s.id === "residual") ? "warn" : ""}`} onClick={() => openStage(s)} aria-pressed={stage === s.id} title={s.question}>
                  <span className="mono">{i + 1}</span>
                  {s.title}
                </button>
              );
            })}
          </nav>
          <div className="fx-tools">
            {onRoute && (
              <div className="fx-views fx-route" role="radiogroup" aria-label="Whose route">
                {(
                  [
                    ["you", "Your night"],
                    ["ghost", "The ghost"],
                  ] as Array<[Route, string]>
                ).map(([r, name]) => (
                  <button key={r} role="radio" aria-checked={route === r} className={route === r ? "on" : ""} onClick={() => route !== r && onRoute(r)}>
                    {name}
                  </button>
                ))}
              </div>
            )}
            <div className="fx-views" role="radiogroup" aria-label="Whose view">
              {(
                [
                  ["his", "His view", "the public surface only"],
                  ...(level.audit ? [["auditor", "Auditor", "what the viewing key opens"]] : []),
                  ["yours", "Your view", "what really happened"],
                ] as Array<[View, string, string]>
              ).map(([v, name, hint]) => (
                <button key={v} role="radio" aria-checked={view === v} className={view === v ? "on" : ""} onClick={() => setView(v)} title={hint}>
                  {name}
                </button>
              ))}
            </div>
            <button
              className="act act-small fx-play"
              onClick={() => {
                if (running) return setPlaying(false);
                if (t >= T) setT(0);
                setPlaying(true);
                sfx.click();
              }}
            >
              {running ? "Pause" : "Play the night"}
            </button>
            <label className="fx-scrub">
              <span className="mono">tick {t}</span>
              <input
                type="range"
                min={0}
                max={T}
                value={t}
                onChange={(e) => {
                  setPlaying(false);
                  setT(Number(e.target.value));
                }}
                aria-label="Scrub the night"
              />
            </label>
          </div>

          <p className="fx-update mono" aria-live="polite" key={t}>
            <b>tick {t}</b> {update}
            {keyNote && <span className="fx-update-key">{update ? " · " : ""}{keyNote}</span>}
          </p>
          <div className="fx-scroll">
          <svg viewBox={`0 0 ${VW} ${H}`} className={`fx-svg view-${view}`}>
            <defs>
              <pattern id="cipher" width={14} height={10} patternUnits="userSpaceOnUse">
                <rect width={6} height={2} y={3} fill="#2c4a66" />
                <rect width={4} height={2} x={8} y={7} fill="#24405a" />
              </pattern>
            </defs>

            {/* ticks */}
            {Array.from({ length: T + 1 }, (_, k) => (
              <g key={k} className="fx-tick" onClick={() => setT(k)}>
                <rect x={X0 + colW * k} y={0} width={colW} height={AXIS + 4} fill="transparent" />
                <line x1={X0 + colW * k} x2={X0 + colW * k} y1={AXIS + 4} y2={H} className="fx-grid" />
                <text x={xOf(k)} y={AXIS - 6} className={`fx-ticknum ${k === t ? "now" : ""}`}>
                  {k}
                </text>
              </g>
            ))}

            {/* the Lamp: how long he watches the surface after each dive */}
            {deps
              .filter((d) => d.tick <= t)
              .map((d, i) => {
                const a = d.tick + 1;
                const b = Math.min(T, d.tick + level.timingWindow);
                if (a > T) return null;
                return (
                  <g key={`lamp-${d.id}`} className="fx-lamp">
                    <rect x={X0 + colW * a} y={RIV1} width={colW * (b - a + 1)} height={H - RIV1} fill={HUE.TIMING_WINDOW} opacity={0.045} />
                    <line x1={X0 + colW * a} x2={X0 + colW * (b + 1)} y1={RIV1 + 3} y2={RIV1 + 3} stroke={HUE.TIMING_WINDOW} strokeOpacity={0.6} strokeWidth={2} />
                    <text x={X0 + colW * a + 4} y={RIV1 + 15 + i * 12} className="fx-lamp-label">
                      Lamp on {d.id} · ticks {a}–{b}
                    </text>
                  </g>
                );
              })}

            {/* lanes */}
            <g className="fx-lane-labels">
              <text x={16} y={SRC - 4} className="fx-addr">
                {level.sourceAddress}
              </text>
              <text x={16} y={SRC + 12} className="fx-role">
                your known address
              </text>
              <text x={16} y={RIV0 + 26} className="fx-addr river">
                The river
              </text>
              <text x={16} y={RIV0 + 42} className="fx-role">
                {view === "his" ? "encrypted to him" : view === "auditor" ? "only what the key opens" : "your shielded coins"}
              </text>
              {dests.map((a, i) => (
                <g key={a}>
                  <text x={16} y={ROW0 + i * ROWH - 4} className="fx-addr">
                    {a}
                  </text>
                  <text x={16} y={ROW0 + i * ROWH + 12} className="fx-role">
                    {a === level.audit?.payeeAddress ? "meant to be seen" : eyes.has(a) ? "known to him now" : "a fresh door"}
                  </text>
                </g>
              ))}
            </g>
            {[SRC, ...dests.map((_, i) => ROW0 + i * ROWH)].map((y, i) => (
              <line key={i} x1={X0} x2={X1} y1={y} y2={y} className="fx-row" />
            ))}
            {[level.sourceAddress, ...dests].map((a) =>
              eyes.has(a) ? (
                <g key={`eye-${a}`} transform={`translate(${X0 - 16} ${rowY(a)})`} className="fx-eye">
                  <path d="M-9 0Q0 -7 9 0Q0 7 -9 0Z" fill="none" stroke={HUE.ADDRESS_REUSE} strokeWidth={1.4} />
                  <circle r={2.4} fill={HUE.ADDRESS_REUSE} />
                </g>
              ) : null,
            )}

            {/* the river: ciphertext to him, the truth to you */}
            <rect x={X0} y={RIV0} width={X1 - X0} height={RIV1 - RIV0} className="fx-river" />
            {view === "his" && <rect x={X0} y={RIV0} width={X1 - X0} height={RIV1 - RIV0} fill="url(#cipher)" opacity={0.55} />}
            {view === "yours" && <path d={riverPath} fill={TRUTH} fillOpacity={0.18} stroke={TRUTH} strokeWidth={1.5} />}

            {/* his links: inferences from public data, drawn across the river they can't see into */}
            {arcs.map((a) =>
              a ? (
                <g
                  key={`${a.r}-${a.l.from}-${a.l.to}`}
                  className={`fx-link ${a.on ? "sel" : ""} ${dim(a.l.from, a.l.to) ? "dim" : ""}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${SENSE[a.r]} linked ${a.l.from} to ${a.l.to}`}
                  onClick={() => select({ kind: "link", rule: a.r, from: a.l.from, to: a.l.to })}
                  onKeyDown={press(() => select({ kind: "link", rule: a.r, from: a.l.from, to: a.l.to }))}
                >
                  <path d={a.d} className="fx-link-hit" />
                  <path d={a.d} fill="none" stroke={HUE[a.r]} strokeWidth={a.on ? 3 : 2} className="fx-link-line" pathLength={1} />
                  <g transform={`translate(${a.mx.toFixed(1)} ${a.my.toFixed(1)})`}>
                    <rect x={-24} y={-9} width={48} height={18} fill="#070b14" stroke={HUE[a.r]} strokeWidth={1} />
                    <text y={4} className="fx-badge" fill={HUE[a.r]}>
                      {SHORT[a.r]}
                    </text>
                  </g>
                </g>
              ) : null,
            )}

            {/* every move: a public record at the surface, and its hidden half in the river */}
            {moves.map((m) => {
              const [x, y] = at(m);
              const open = seen(m.id);
              const over = view === "auditor" && !!result.audit?.overDisclosedTxIds.includes(m.id);
              const sel = pick?.kind === "tx" && pick.id === m.id;
              const call = calls.filter((c) => c.txId === m.id);
              const frozen = t >= T && result.battle.seizedTxIds.includes(m.id);
              return (
                <g key={m.id} className={`fx-move ${sel ? "sel" : ""} ${dim(m.id) ? "dim" : ""}`} role="button" tabIndex={0} aria-label={`${m.id}, ${m.kind === "shield" ? "dive" : "surface"} ${m.amount} at tick ${m.tick}`} onClick={() => select({ kind: "tx", id: m.id })} onKeyDown={press(() => select({ kind: "tx", id: m.id }))}>
                  <line x1={x} x2={x} y1={m.kind === "shield" ? y + 8 : RIV1} y2={m.kind === "shield" ? RIV0 : y - 8} className="fx-stem" />
                  {/* the hidden half */}
                  <g transform={`translate(${x} ${(RIV0 + RIV1) / 2})`}>
                    {open ? (
                      <>
                        <rect x={-22} y={-10} width={44} height={20} className={`fx-sealed open ${over ? "over" : ""}`} />
                        {over && (
                          <text y={-15} className="fx-over">
                            over-disclosed
                          </text>
                        )}
                        <text y={4} className="fx-hidden-amt">
                          {m.kind === "shield" ? "+" : "−"}
                          {m.amount}
                        </text>
                      </>
                    ) : (
                      <>
                        <rect x={-22} y={-10} width={44} height={20} className="fx-sealed" />
                        <text y={4} className="fx-hidden-amt sealed">
                          ▒▒▒
                        </text>
                      </>
                    )}
                  </g>
                  {/* the public half */}
                  {m.kind === "shield" ? <circle cx={x} cy={y} r={8} className="fx-dot dep" /> : <rect x={x - 7} y={y - 7} width={14} height={14} className="fx-dot wd" />}
                  <text x={x + 12} y={y - 9} className="fx-amt">
                    {m.amount}
                    {m.kind === "shield" && <tspan className="fx-tol"> ±{level.amountTolerance}</tspan>}
                  </text>
                  <text x={x + 12} y={y + 15} className="fx-id">
                    {m.id}
                  </text>
                  {call.map((c, i) => (
                    <g key={c.sense}>
                      <circle cx={x} cy={y} r={14 + i * 5} fill="none" stroke={HUE[c.sense]} strokeDasharray="3 3" strokeWidth={1.2} />
                      <text x={x - 12} y={y + 30 + i * 11} className="fx-near" fill={HUE[c.sense]}>
                        near {SHORT[c.sense]}
                      </text>
                    </g>
                  ))}
                  {frozen && (
                    <text x={x} y={y + 4} className="fx-frozen">
                      FROZEN
                    </text>
                  )}
                </g>
              );
            })}

            {/* a viewing key changes hands: the auditor sees it, he never does */}
            {view !== "his" &&
              steps.map((s) =>
                s.kind === "disclose" ? (
                  <g key={s.id} transform={`translate(${xOf(s.tick)} ${RIV0 - 12})`} className="fx-key">
                    <circle cx={-6} r={4} fill="none" />
                    <path d="M-2 0H9M6 0V4M9 0V3" fill="none" />
                    <text x={13} y={4}>
                      key: {s.account} → auditor
                    </text>
                  </g>
                ) : null,
              )}

            {/* what hasn't happened yet at the playhead */}
            {t < T && <rect x={X0 + colW * (t + 1)} y={AXIS + 4} width={X1 - X0 - colW * (t + 1) + 10} height={H - AXIS} className="fx-future" />}
            <line x1={X0 + colW * (t + 1)} x2={X0 + colW * (t + 1)} y1={AXIS - 2} y2={H} className="fx-playhead" />
          </svg>
          </div>

          <ul className="fx-legend">
            <li>
              <i className="lg-dep" /> dive and <i className="lg-wd" /> surface: public records anyone can read
            </li>
            <li>
              <i className="lg-cipher" /> the river: hidden from him
            </li>
            <li>
              <i className="lg-link" /> his link: a guess from public data, not proof
            </li>
            <li>
              <i className="lg-near" /> close call: not evidence
            </li>
            {view === "yours" && (
              <li>
                <i className="lg-truth" /> what really happened: only you know
              </li>
            )}
          </ul>
        </section>

        {stage ? (
          <MethodPanel s={stages.find((s) => s.id === stage)!} focus={focus} onFocus={setFocus} />
        ) : (
          <Detail pick={pick} steps={steps} result={result} level={level} byId={byId} view={view} seen={seen} />
        )}
      </div>

      <dl className="fx-debrief">
        <div>
          <dt>Exposed</dt>
          <dd>
            <b className="mono">{moves.length}</b> public records
          </dd>
        </div>
        <div>
          <dt>He linked</dt>
          <dd>
            <b className="mono">{result.triggeredRules.reduce((a, r) => a + r.links.length, 0)}</b> times, with{" "}
            {result.triggeredRules.length ? result.triggeredRules.map((r) => SHORT[r.ruleId]).join(" + ") : "no sense"}
          </dd>
        </div>
        <div>
          <dt>Protected</dt>
          <dd>
            <b className="mono">{result.battle.clean}</b> surfaced clean
          </dd>
        </div>
        <div>
          <dt>Frozen</dt>
          <dd>
            <b className="mono">{result.battle.seized}</b> seized
          </dd>
        </div>
        <div>
          <dt>Still exposed</dt>
          <dd>
            <b className="mono">{calls.length}</b> close call{calls.length === 1 ? "" : "s"}
          </dd>
        </div>
        {lesson && (
          <div className="fx-lesson">
            <dt>Take away</dt>
            <dd>{lesson}</dd>
          </div>
        )}
      </dl>
    </main>
  );
}

/* ── one step of the method: facts, hypotheses with their evidence, controls, risk ── */

const KIND: Record<MethodItem["kind"], string> = { fact: "On record", hypothesis: "Hypothesis", unknown: "Unknown", control: "Your control", risk: "Risk" };
const STATUS: Record<NonNullable<MethodItem["status"]>, string> = { supported: "supported", "not-supported": "not supported", held: "held", broken: "failed" };

function MethodPanel({ s, focus, onFocus }: { s: Stage; focus: string[]; onFocus: (ids: string[]) => void }) {
  return (
    <aside className="fx-detail fx-stage" aria-live="polite">
      <p className="fx-d-kicker mono">{s.title}</p>
      <h3 className="fx-q">{s.question}</h3>
      <ul className="fx-items">
        {s.items.map((it) => {
          const on = it.txIds.length > 0 && it.txIds.length === focus.length && it.txIds.every((id) => focus.includes(id));
          return (
            <li key={it.text} className={`fx-item k-${it.kind} ${it.status ?? ""} ${on ? "on" : ""}`}>
              <button onClick={() => onFocus(on ? [] : it.txIds)} disabled={!it.txIds.length} title={it.txIds.length ? "Show it on the timeline" : undefined}>
                <span className="fx-item-kind mono">
                  {KIND[it.kind]}
                  {it.status && <em> · {STATUS[it.status]}</em>}
                </span>
                <span className="fx-item-text">{it.text}</span>
              </button>
              {!!it.for?.length && (
                <ul className="fx-ev for">
                  {it.for.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
              {!!it.against?.length && (
                <ul className="fx-ev against">
                  {it.against.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

/* ── the detail panel: one move or one link, measured against his senses ── */

function Detail({ pick, steps, result, level, byId, view, seen }: { pick: Pick | null; steps: TxStep[]; result: EvalResult; level: LevelConfig; byId: Map<string, Move>; view: View; seen: (id: string) => boolean }) {
  if (!pick) return <aside className="fx-detail">Pick a dot or a link on the timeline.</aside>;
  const id = pick.kind === "tx" ? pick.id : pick.to;
  const m = byId.get(id);
  if (!m) return <aside className="fx-detail">Pick a dot or a link on the timeline.</aside>;
  const deps = steps.filter((s): s is ShieldStep => s.kind === "shield" && s.tick < m.tick);
  const nearest = (w: UnshieldStep) => deps.reduce<ShieldStep | null>((b, d) => (!b || Math.abs(w.amount - d.amount) < Math.abs(w.amount - b.amount) ? d : b), null);
  const lastDive = (w: UnshieldStep) => deps.reduce<ShieldStep | null>((b, d) => (!b || w.tick - d.tick < w.tick - b.tick ? d : b), null);
  const checks = m.kind === "unshield" ? senseChecks(steps, result, level, m.id) : null;
  const by = checks ? (Object.keys(checks) as (keyof typeof checks)[]).filter((k) => checks[k].fired).map((k) => ({ eye: "Eye", scale: "Scale", lamp: "Lamp" })[k]) : [];
  const near = m.kind === "unshield" ? nearest(m) : null;
  const dive = m.kind === "unshield" ? lastDive(m) : null;
  const link = pick.kind === "link" ? result.triggeredRules.find((r) => r.ruleId === pick.rule)?.links.find((l) => l.from === pick.from && l.to === pick.to) : undefined;
  const pub = m.kind === "shield" ? `${m.address} → pool · ${m.amount} · tick ${m.tick} · fee ${m.fee}` : `pool → ${m.address} · ${m.amount} · tick ${m.tick} · fee ${m.fee}`;

  return (
    <aside className="fx-detail" aria-live="polite">
      {link && pick.kind === "link" && (
        <div className="fx-claim" style={{ ["--hue" as string]: HUE[pick.rule] }}>
          <p className="fx-claim-head">
            {SENSE[pick.rule]} · <span className="mono">+{RULE_POINTS[pick.rule]}</span>
          </p>
          <p className="fx-claim-path mono">
            {pick.from} → {pick.to}
          </p>
          <p>{link.detail}</p>
        </div>
      )}
      <p className="fx-d-kicker mono">
        {m.id} · {m.kind === "shield" ? "Dive" : "Surface"} · tick {m.tick}
      </p>
      <p className="fx-record mono">
        <span className="pub">PUBLIC</span> {pub}
      </p>
      {checks && m.kind === "unshield" && m.address !== level.audit?.payeeAddress && (
        <p className={`fx-hyp ${by.length ? "sup" : "not"}`}>
          <span className="mono">HYPOTHESIS</span> {m.id} is yours: {by.length ? `supported by his ${by.join(" + ")}` : "nothing on record supports it"}
        </p>
      )}
      <p className="fx-record mono">
        <span className="hid">HIDDEN</span> {seen(m.id) ? `account ${m.account}` : view === "auditor" ? "not under the key" : "▒▒▒▒▒▒ only you know which account"}
      </p>

      {m.kind === "shield" ? (
        <div className="fx-senses">
          <Sense rule="AMOUNT_MATCH" fired={false} state="tags the weight" text={`From now on he weighs every surface against ${m.amount}: anything from ${m.amount - level.amountTolerance} to ${m.amount + level.amountTolerance} matches.`}>
            <ScaleGauge w={null} d={m.amount} tol={level.amountTolerance} />
          </Sense>
          <Sense rule="TIMING_WINDOW" fired={false} state="switches on" text={`His Lamp watches the surface for ${level.timingWindow} ticks after this dive.`}>
            <LampGauge d={m.tick} w={null} win={level.timingWindow} T={level.tickLimit} />
          </Sense>
        </div>
      ) : (
        checks && (
          <div className="fx-senses">
            <Sense rule="ADDRESS_REUSE" fired={checks.eye.fired} text={checks.eye.text} />
            <Sense rule="AMOUNT_MATCH" fired={checks.scale.fired} text={checks.scale.text}>
              {near && <ScaleGauge w={m.amount} d={near.amount} tol={level.amountTolerance} />}
            </Sense>
            <Sense rule="TIMING_WINDOW" fired={checks.lamp.fired} text={checks.lamp.text}>
              {dive && <LampGauge d={dive.tick} w={m.tick} win={level.timingWindow} T={level.tickLimit} />}
            </Sense>
          </div>
        )
      )}
    </aside>
  );
}

function Sense({ rule, fired, text, state, children }: { rule: RuleId; fired: boolean; text: string; state?: string; children?: ReactNode }) {
  return (
    <div className={`fx-sense ${fired ? "fired" : ""}`} style={{ ["--hue" as string]: HUE[rule] }}>
      <p className="fx-sense-head">
        <b>{SENSE[rule]}</b> {state ?? (fired ? "linked it" : "nothing")}
      </p>
      {children}
      <p className="fx-sense-text">{text}</p>
    </div>
  );
}

/** The Scale: a deposit's weight ± tolerance on a number line, and where this withdrawal landed. */
function ScaleGauge({ w, d, tol }: { w: number | null; d: number; tol: number }) {
  const pad = Math.max(6, tol * 3);
  const lo = Math.min(w ?? d, d - tol) - pad;
  const hi = Math.max(w ?? d, d + tol) + pad;
  const X = (v: number) => 10 + ((v - lo) / (hi - lo)) * 280;
  const L = (v: number) => Math.min(262, Math.max(38, X(v))); // labels stay inside the gauge
  const inside = w !== null && Math.abs(w - d) <= tol;
  return (
    <svg viewBox="0 0 300 44" className="fx-gauge" role="img" aria-label={`Deposit ${d} plus or minus ${tol}${w !== null ? `, withdrawal ${w}` : ""}`}>
      <line x1={10} x2={290} y1={22} y2={22} className="fx-gauge-axis" />
      <rect x={X(d - tol)} y={14} width={Math.max(3, X(d + tol) - X(d - tol))} height={16} fill={HUE.AMOUNT_MATCH} opacity={0.32} />
      <line x1={X(d)} x2={X(d)} y1={10} y2={34} stroke={HUE.AMOUNT_MATCH} strokeWidth={1.5} />
      <text x={L(d)} y={8} className="fx-gauge-label">
        {d} ±{tol}
      </text>
      {w !== null && (
        <>
          <path d={`M${X(w)} 30l-5 9h10Z`} fill={inside ? HUE.ADDRESS_REUSE : "#f1e9d9"} />
          <text x={X(w) < 150 ? X(w) + 9 : X(w) - 9} y={40} className="fx-gauge-label" style={{ textAnchor: X(w) < 150 ? "start" : "end" }}>
            surfaced {w}
          </text>
        </>
      )}
    </svg>
  );
}

/** The Lamp: the window after the last dive, on the night's clock, and when this withdrawal surfaced. */
function LampGauge({ d, w, win, T }: { d: number; w: number | null; win: number; T: number }) {
  const X = (k: number) => 10 + (k / (T + 1)) * 280;
  const inside = w !== null && w - d > 0 && w - d <= win;
  return (
    <svg viewBox="0 0 300 44" className="fx-gauge" role="img" aria-label={`Dive at tick ${d}, lamp on until tick ${d + win}${w !== null ? `, surfaced at tick ${w}` : ""}`}>
      {Array.from({ length: T + 2 }, (_, k) => (
        <line key={k} x1={X(k)} x2={X(k)} y1={18} y2={26} className="fx-gauge-axis" />
      ))}
      <line x1={10} x2={290} y1={22} y2={22} className="fx-gauge-axis" />
      <rect x={X(d + 1)} y={14} width={X(Math.min(T + 1, d + win + 1)) - X(d + 1)} height={16} fill={HUE.TIMING_WINDOW} opacity={0.3} />
      <circle cx={X(d + 0.5)} cy={22} r={4} fill="#f1e9d9" />
      <text x={X(d + 0.5)} y={9} className="fx-gauge-label">
        dive {d}
      </text>
      {w !== null && (
        <>
          <rect x={X(w + 0.5) - 4} y={18} width={8} height={8} fill={inside ? HUE.ADDRESS_REUSE : "#f1e9d9"} />
          <text x={X(w + 0.5)} y={42} className="fx-gauge-label">
            surfaced {w}
          </text>
        </>
      )}
    </svg>
  );
}
