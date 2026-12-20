"use client";
import { useEffect, useMemo, useState } from "react";
import { closeCalls, explainFixes, senseChecks, type Check } from "@/lib/casefile";
import { evaluateRound } from "@/lib/evaluateRound";
import { RISK_DISCLAIMER } from "@/lib/scoring";
import type { Solution } from "@/lib/solver";
import type { EvalResult, LevelConfig, TxStep } from "@/lib/types";
import { buildSteps } from "@/lib/validation";
import City, { SENSE } from "./City";
import { CAM } from "./lines";
import { sfx } from "./sfx";
import { speak, stopVoice } from "@/lib/voice";

interface Props {
  level: LevelConfig;
  steps: TxStep[];
  result: EvalResult;
  ghost: Solution | null;
  onClose: () => void;
  onRetry?: () => void; // absent when reopened from the investigation terminal
}

type Part = "you" | "gap" | "ghost" | "end";

const doorsUsed = (steps: TxStep[]) =>
  Math.max(0, ...steps.map((s) => (s.kind === "unshield" && /^t1-fresh-(\d+)$/.test(s.address) ? Number(s.address.split("-").pop()) : 0)));

const placeOf = (address: string, level: LevelConfig) =>
  address === level.sourceAddress ? "your own door" : address === level.audit?.payeeAddress ? "the supplier" : `door ${address.split("-").pop()}`;

function describe(s: TxStep, level: LevelConfig, ghost: boolean): string {
  const who = ghost ? "The ghost" : "You";
  switch (s.kind) {
    case "shield":
      return `${who} sank ${s.amount}${level.accounts.length > 1 ? ` into the ${s.account} chest` : ""}. Public: a buoy, ${s.amount} in. The Scale tags it; the Lamp switches on for ${level.timingWindow} ticks.`;
    case "unshield":
      return `${who} surfaced ${s.amount} at ${placeOf(s.address, level)}, ${s.tick} ticks into the night. Three senses judge it:`;
    case "wait":
      return `${who} waited ${s.ticks} tick${s.ticks === 1 ? "" : "s"}. The moon moves. The Lamp watches an empty river.`;
    case "disclose":
      return `${who} handed the auditor the ${s.account} key, privately. The Watcher never sees it.`;
  }
}

function Row({ name, c }: { name: string; c: Check }) {
  return (
  <li className={c.fired ? "fired" : "clear"}>
    <b>
      {name} {c.fired ? "saw it" : "found nothing"}
    </b>
    <span>{c.text}</span>
  </li>
);
}

const HOLD: Record<TxStep["kind"], number> = { shield: 2600, unshield: 4600, wait: 1700, disclose: 2300 };

/** How each sense maps onto the real protocol. Plain claims only; each holds for Sapling and Orchard. */
const REAL = [
  {
    name: "The Eye",
    tone: "eye",
    what: "Transparent addresses are public, like Bitcoin addresses.",
    how: "Every payment to a t-address can be linked to every other. A shielded wallet can give each payer a fresh diversified address, and nobody can tell those addresses belong to the same wallet.",
  },
  {
    name: "The Scale",
    tone: "scale",
    what: "Inside the pool, amounts are encrypted. At the edge, they are not.",
    how: "When coins enter or leave the shielded pool, the amount crossing the boundary is public. Don't take out what you put in. Better still, pay shielded to shielded, and no amount ever surfaces.",
  },
  {
    name: "The Lamp",
    tone: "lamp",
    what: "Every transaction sits in a public block with a height and a time.",
    how: "Going in and straight back out lets anyone line the two up. Waiting while other people's transactions pass through the pool makes yours one of many.",
  },
  {
    name: "The Key",
    tone: "key",
    what: "A viewing key shows an account's activity without letting anyone spend it.",
    how: "You can give an auditor the viewing key for one account instead of your whole wallet. They see that account's transactions; the chain and everyone else still see nothing.",
  },
];

export default function CaseFile({ level, steps, result, ghost, onClose, onRetry }: Props) {
  const ghostSteps = useMemo(() => (ghost ? buildSteps(ghost.drafts, level).steps : []), [ghost, level]);
  const ghostBetter = !!ghost && (ghost.result.battle.rank !== result.battle.rank || ghost.result.battle.kept > result.battle.kept);
  const close = useMemo(() => closeCalls(steps, result, level), [steps, result, level]);
  const [part, setPart] = useState<Part>("you");
  const [idx, setIdx] = useState(0);
  const [landed, setLanded] = useState(-1);
  const [paused, setPaused] = useState(false);
  const [report, setReport] = useState<{ narration: string; source: string } | null>(null);
  const [vision, setVision] = useState(false);

  // Hold V to watch the replay through his eye.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "v" || e.repeat) return;
      setVision(true);
      sfx.whoosh();
    };
    const off = (e: KeyboardEvent) => e.key.toLowerCase() === "v" && setVision(false);
    window.addEventListener("keydown", on);
    window.addEventListener("keyup", off);
    return () => {
      window.removeEventListener("keydown", on);
      window.removeEventListener("keyup", off);
    };
  }, []);

  const route = part === "ghost" ? ghostSteps : steps;
  const prefix = route.slice(0, idx);
  const newest = prefix[prefix.length - 1];
  const res = evaluateRound(prefix, level);
  const before = evaluateRound(prefix.slice(0, -1), level);
  const isLanded = landed === idx;
  const transfer = newest && (newest.kind === "shield" || newest.kind === "unshield");
  const checks = newest?.kind === "unshield" && isLanded ? senseChecks(prefix, res, level, newest.id) : null;

  // Coins land, then the senses judge.
  useEffect(() => {
    if (part === "end" || part === "gap" || !newest) return;
    const t = setTimeout(() => {
      setLanded(idx);
      if (newest.kind === "unshield") {
        const c = senseChecks(prefix, evaluateRound(prefix, level), level, newest.id);
        if (c && (c.eye.fired || c.scale.fired || c.lamp.fired)) sfx.thread();
        else sfx.coin();
      }
    }, transfer ? 1450 : 200);
    return () => clearTimeout(t);
    // prefix is derived from idx/part
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, part]);

  // Auto-advance through the steps, then to the ghost, then to the summary.
  useEffect(() => {
    if (paused || part === "end") return;
    const hold = part === "gap" ? 3400 : idx === 0 ? 1000 : HOLD[newest.kind];
    const t = setTimeout(() => {
      if (part === "gap") {
        setPart("ghost");
        setIdx(0);
      } else if (idx < route.length) {
        setIdx(idx + 1);
        sfx.whoosh();
      } else if (part === "you" && ghostBetter) setPart("gap");
      else setPart("end");
    }, hold);
    return () => clearTimeout(t);
  }, [paused, part, idx, route.length, newest, ghostBetter]);

  // The Watcher's report, written from the public evidence (AI when configured, scripted otherwise).
  useEffect(() => {
    let live = true;
    fetch("/api/watcher", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(result) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => live && j && setReport(j))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [result]);

  // Read the Watcher's report aloud on the summary screen.
  useEffect(() => {
    if (part !== "end" || !report) return;
    const text = report.narration.replace(
      /ADDRESS_REUSE|AMOUNT_MATCH|TIMING_WINDOW/g,
      (id) => SENSE[id as keyof typeof SENSE] ?? id,
    );
    const t = setTimeout(() => speak(text, { pitch: 0.7 }), 600);
    return () => {
      clearTimeout(t);
      stopVoice();
    };
  }, [part, report]);

  const fixes = ghost ? explainFixes(level, steps, result, ghost) : [];
  const threads = (r: EvalResult) => r.triggeredRules.reduce((n, x) => n + x.links.length, 0);

  if (part === "end") {
    const g = ghost?.result;
    return (
      <main className="casefile end">
        <div className="cf-card">
          <p className="cf-kicker">Case file · {level.name}</p>
          <h1>{result.outcome === "victory" && !ghostBetter ? "You were the ghost." : "How he did it, and how you beat him next time."}</h1>
          <div className="cf-versus">
            <div className="cf-side you">
              <p className="cf-who">Your route</p>
              <p className="cf-big">
                {result.riskScore}
                <small> / {level.maxRisk} case</small>
              </p>
              <p>{threads(result)} threads · kept {result.battle.kept}</p>
            </div>
            {g && (
              <div className="cf-side ghost">
                <p className="cf-who">Ghost route</p>
                <p className="cf-big">
                  {g.riskScore}
                  <small> / {level.maxRisk} case</small>
                </p>
                <p>
                  {threads(g)} threads · kept {g.battle.kept}
                </p>
              </div>
            )}
          </div>
          {fixes.length > 0 && (
            <section>
              <h2>What the ghost did differently</h2>
              <ul className="cf-fixes">
                {fixes.map((f) => {
                  const [sense, ...rest] = f.split(": ");
                  return (
                    <li key={f}>
                      <b>{sense}</b> {rest.join(": ")}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <section className="cf-real">
            <h2>In real Zcash</h2>
            <div className="cf-real-grid">
              {REAL.map((r) => (
                <div key={r.name} className={`real-card ${r.tone}`}>
                  <p className="real-name">{r.name}</p>
                  <p className="real-what">{r.what}</p>
                  <p>{r.how}</p>
                </div>
              ))}
            </div>
          </section>
          <section className="cf-report">
            <h2>
              The Watcher&apos;s report <span className={`badge ${report?.source === "ai" ? "ai" : ""}`}>{report ? (report.source === "ai" ? "AI" : "scripted") : "…"}</span>
            </h2>
            <p>{report ? report.narration.replace(/ADDRESS_REUSE|AMOUNT_MATCH|TIMING_WINDOW/g, (id) => `${SENSE[id as keyof typeof SENSE]} (${id})`) : "He's writing it up."}</p>
          </section>
          <section className="cf-knew">
            <h2>What he actually knew</h2>
            <div className="cf-cols">
              <div>
                <p className="k public">Public on the chain</p>
                <p>{result.observed.length} transactions at the surface: amounts, ticks, addresses.</p>
              </div>
              <div>
                <p className="k guessed">Guessed by him</p>
                <p>{result.triggeredRules.length ? result.triggeredRules.map((r) => r.reason).join(" ") : "Nothing. No sense fired."}</p>
              </div>
              <div>
                <p className="k private">Never seen by him</p>
                <p>Which chest paid what, and every key you handed over{result.audit ? `: the auditor saw ${result.audit.disclosedTxIds.length} transactions.` : "."}</p>
              </div>
            </div>
            {close.length > 0 && (
              <div className="cf-close">
                <p className="k uncertain">Close calls · not evidence</p>
                <ul>
                  {close.map((c) => (
                    <li key={`${c.txId}-${c.sense}`}>
                      <b>{SENSE[c.sense]}</b> {c.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="disclaimer">{RISK_DISCLAIMER}</p>
          </section>
          <div className="verdict-actions">
            {onRetry && (
              <button className="act act-primary" onClick={onRetry}>
                Try it the ghost&apos;s way
              </button>
            )}
            <button
              className="act"
              onClick={() => {
                setPart("you");
                setIdx(0);
              }}
            >
              Replay the case file
            </button>
            <button className="act" onClick={onClose}>
              Back
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={`casefile part-${part}`}>
      <div className="stage">
        <City
          level={level}
          steps={prefix}
          result={res}
          threads={transfer && !isLanded ? before : res}
          built={doorsUsed(route)}
          flight={transfer ? { key: `${part}-${newest.id}`, kind: newest.kind as "shield" | "unshield", txId: newest.id } : null}
          eye={part === "ghost" && isLanded && newest?.kind === "unshield" ? "closed" : checks && (checks.eye.fired || checks.scale.fired || checks.lamp.fired) ? "alert" : "open"}
          camera={CAM.wide}
          labels
          vision={vision}
        >
          <div className="cf-banner">
            <span className={`cf-tag ${part}`}>{part === "ghost" ? "Ghost route" : "Your route"}</span>
            <span>
              Case {(transfer && !isLanded ? before : res).riskScore} / {level.maxRisk}
            </span>
          </div>
        </City>
        <div className="letterbox top" />
        <div className="letterbox bottom" />
        {part === "gap" ? (
          <div className="caption who-narrator gap">
            <p className="caption-title">
              {result.outcome === "victory" ? "Not bad. Now watch a ghost." : "That's how he caught you. Now watch a ghost."}
            </p>
            <p className="caption-text">Same night, same senses, same coins. Different choices.</p>
          </div>
        ) : (
          <div className="caption who-narrator cf-caption">
            <p className="caption-text">{newest ? describe(newest, level, part === "ghost") : part === "ghost" ? "The ghost steps up to the river." : "Your night, as he saw it."}</p>
            {checks && (
              <ul className="checks">
                <Row name="The Eye" c={checks.eye} />
                <Row name="The Scale" c={checks.scale} />
                <Row name="The Lamp" c={checks.lamp} />
              </ul>
            )}
          </div>
        )}
        <div className="cf-controls">
          <button className="act act-small" onClick={() => setPaused((x) => !x)}>
            {paused ? "Play" : "Pause"}
          </button>
          {part === "you" && ghostBetter && (
            <button
              className="act act-small"
              onClick={() => {
                setPart("ghost");
                setIdx(0);
              }}
            >
              Skip to the ghost
            </button>
          )}
          <button className={`act act-small ${vision ? "vision-on" : ""}`} aria-pressed={vision} onClick={() => setVision((v) => !v)}>
            His view <kbd>V</kbd>
          </button>
          <button className="act act-small" onClick={() => setPart("end")}>
            Summary
          </button>
        </div>
      </div>
    </main>
  );
}
