"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { checkTerms, fulfilled } from "@/lib/cases";
import { EMPTY_DOSSIER, fileRound, noticeHabit } from "@/lib/dossier";
import { evaluateRound } from "@/lib/evaluateRound";
import { freshAddress } from "@/lib/levels";
import { cueAfter, script, verdictVoice, type Voice } from "@/lib/narration";
import { navigate, type HintLevel, type Point, type Situation } from "@/lib/navigator";
import { RULE_POINTS } from "@/lib/rules";
import { previewMove, watcherSenses } from "@/lib/senses";
import type { Solution } from "@/lib/solver";
import type { EvalResult, LevelConfig, StepDraft, TxStep } from "@/lib/types";
import { appendStep } from "@/lib/validation";
import ActionBar from "./ActionBar";
import CaseFile from "./CaseFile";
import Investigation from "./Investigation";
import Narrator, { hush, speak } from "./Narrator";
import Navigator from "./Navigator";
import City, { type Flight, type Warn } from "./City";
import Hud, { type Hit, type Line } from "./Hud";
import { earnedIds, MEDALS } from "./medals";
import { CAM, caseSky, ESCAPE, IDLE, TAUNT, type Shot } from "./lines";
import { weatherOf } from "./layout";
import { sfx, startDrone, stopDrone } from "./sfx";
import { resultLine } from "./shareCard";
import { balance, settleRound, updateSave, useSave, type RoundKind } from "./store";
import Verdict from "./Verdict";

type Phase = "intro" | "play" | "caught" | "escape" | "verdict" | "casefile" | "replay";

interface Props {
  round: RoundKind;
  level: LevelConfig;
  intro: Shot[];
  ghost: Solution | null;
  skipIntro: boolean;
  onExit: (to: "hub" | "safehouse") => void;
  onNext: (() => void) | null;
  onRetry: () => void;
  onSettled?: (steps: TxStep[], result: EvalResult) => void; // for the investigation terminal
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const linkKeys = (r: EvalResult) => new Set(r.triggeredRules.flatMap((x) => x.links.map((l) => `${x.ruleId}:${l.from}:${l.to}`)));

/** Typewriter caption for cutscenes. Advances itself after the line has had time to be read. */
function Caption({ shot, onNext, last }: { shot: Shot; onNext: () => void; last: boolean }) {
  const [shown, setShown] = useState(0);
  const next = useRef(onNext);
  useEffect(() => {
    next.current = onNext;
  });
  // A voiced line advances when the voice ends; a silent one after it has had time to be read.
  useEffect(() => {
    const id = setInterval(() => setShown((n) => (n >= shot.text.length ? n : n + 2)), 22);
    let auto = 0;
    const advance = (ms: number) => {
      clearTimeout(auto);
      auto = window.setTimeout(() => next.current(), ms);
    };
    const read = shot.text.length * 24 + 3200;
    const a = shot.voice ? speak(shot.voice) : null;
    if (a) {
      a.addEventListener("ended", () => advance(700));
      a.addEventListener("error", () => advance(read));
    } else advance(read);
    return () => {
      clearInterval(id);
      clearTimeout(auto);
      hush();
    };
  }, [shot]);
  return (
    <div className={`caption who-${shot.who}`} onClick={onNext}>
      {shot.title && <p className="caption-title">{shot.title}</p>}
      {shot.who === "watcher" ? <p className="caption-who">The Watcher</p> : !shot.title && shot.voice && <p className="caption-who handler">Handler</p>}
      <p className="caption-text">
        {shot.text.slice(0, shown)}
        <span className="caret" />
      </p>
      <p className="caption-hint">{last ? "Click or press Enter to begin" : "Click or press Enter"}</p>
    </div>
  );
}

/** What this night added to his file, in his words. The next job is tuned against it. */
function filedLines(steps: TxStep[], result: EvalResult): string[] {
  const f = fileRound(EMPTY_DOSSIER, steps, result);
  return [
    ...(f.gaps.length ? [`you surfaced ${f.gaps[0]} ${f.gaps[0] === 1 ? "tick" : "ticks"} after the dive`] : []),
    ...(f.margins.length ? [`${f.margins[0]} off the deposit`] : []),
    ...(f.reused ? ["you went to a door he knows"] : []),
  ];
}

export default function Round({ round, level, intro, ghost, skipIntro, onExit, onNext, onRetry, onSettled }: Props) {
  const save = useSave();
  const [phase, setPhase] = useState<Phase>(skipIntro ? "play" : "intro");
  const [shot, setShot] = useState(0);
  const [steps, setSteps] = useState<TxStep[]>([]);
  const [shown, setShown] = useState<EvalResult | null>(null); // threads lag until the coins land
  const [built, setBuilt] = useState(0);
  const [destination, setDestination] = useState(level.sourceAddress);
  const [account, setAccount] = useState(level.accounts[0]);
  const [dive, setDive] = useState<number | null>(null);
  const [surface, setSurface] = useState<number | null>(null);
  const [flight, setFlight] = useState<Flight>(null);
  const [line, setLine] = useState<Line>({ text: IDLE.start, tone: "idle", key: 0 });
  const [hits, setHits] = useState<Hit[]>([]);
  const [seizing, setSeizing] = useState<string[]>([]);
  const [eye, setEye] = useState<"open" | "alert" | "closed" | "search">("open");
  const [busy, setBusy] = useState(false);
  const [payout, setPayout] = useState(0);
  const [bestBefore, setBestBefore] = useState<number | undefined>(undefined);
  const [medalsBefore, setMedalsBefore] = useState<string[] | null>(null);
  const [vision, setVision] = useState(false); // hold V: see the night the way the public chain shows it
  const [rewinding, setRewinding] = useState(false);
  const cityRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const lineKey = useRef(1);
  const [voice, setVoice] = useState<{ v: Voice; n: number } | null>(null); // the handler's latest line
  const heard = useRef<string[]>([]);
  const [depth, setDepth] = useState<{ sit: Situation; n: HintLevel }>({ sit: "sink", n: 1 });
  const voiceLines = script(level).length;

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const result = useMemo(() => evaluateRound(steps, level), [steps, level]);
  const contract = round.kind === "case" ? round.contract : null;
  const terms = contract ? checkTerms(contract.terms, steps, level) : [];
  const [tod, weather] = contract ? caseSky(contract) : (["night", weatherOf(level.id)] as const);
  const rainy = weather === "rain";
  // the move that gave you away: the earliest step any thread points at
  const slip = useMemo(() => {
    const hit = new Set(result.triggeredRules.flatMap((r) => r.links.map((l) => l.to)));
    return steps.findIndex((s) => hit.has(s.id));
  }, [result, steps]);
  const st = result.state;
  const maxDive = st.budget - level.fees.shield;
  const maxSurface = (st.shielded[account] ?? 0) - level.fees.unshield;
  const diveAmt = clamp(dive ?? maxDive, 1, Math.max(1, maxDive));
  const surfAmt = clamp(surface ?? maxSurface, 1, Math.max(1, maxSurface));
  const senses = watcherSenses(steps, level);
  const preview = previewMove(steps, { kind: "unshield", amount: surfAmt, address: destination, account }, level);
  const scanner = save.owned.includes("scanner");
  const warn: Warn | null =
    scanner && phase === "play" && maxSurface >= 1
      ? {
          eye: preview.fires.includes("ADDRESS_REUSE"),
          scaleTx: preview.fires.includes("AMOUNT_MATCH") ? senses.scale.filter((m) => surfAmt >= m.low && surfAmt <= m.high).map((m) => m.txId) : [],
          lamp: preview.fires.includes("TIMING_WINDOW"),
        }
      : null;

  const say = (text: string, tone: Line["tone"] = "idle") => setLine({ text, tone, key: lineKey.current++ });
  const narrate = (v: Voice | null) => v && setVoice({ v, n: lineKey.current++ });

  // The navigator reads the move you are lined up to make. Closed, it costs nothing and says nothing.
  const guide = save.guide && phase === "play" ? navigate(steps, level, { amount: surfAmt, address: destination, account }) : null;
  const hintDepth: HintLevel = guide && depth.sit === guide.situation ? depth.n : 1;
  const point: Point | null = guide?.hints[hintDepth - 1].point ?? null;
  const deeper = () => guide && setDepth({ sit: guide.situation, n: Math.min(4, hintDepth + 1) as HintLevel });
  const toggleGuide = () => {
    updateSave((s) => ({ ...s, guide: !s.guide }));
    sfx.click();
  };

  const shake = () =>
    cityRef.current?.animate(
      [{ transform: "translate(0,0)" }, { transform: "translate(-9px,4px)" }, { transform: "translate(8px,-3px)" }, { transform: "translate(-5px,2px)" }, { transform: "translate(0,0)" }],
      { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );

  function settle(s: TxStep[], r: EvalResult) {
    if (round.kind === "story" || round.kind === "daily") setBestBefore(save.paid[level.id] ?? 0);
    setMedalsBefore(earnedIds(save));
    setPayout(settleRound(round, level.id, s, r));
    onSettled?.(s, r);
  }

  function act(draft: StepDraft, idle: string) {
    if (phase !== "play" || busy) return;
    const r = appendStep(steps, draft, level);
    if (!r.ok) {
      say(r.error.message, "error");
      sfx.click();
      return;
    }
    const next = evaluateRound(r.steps, level);
    const last = r.steps[r.steps.length - 1];
    const seen = linkKeys(result);
    const firedBefore = new Set(result.triggeredRules.map((x) => x.ruleId));
    const fresh = next.triggeredRules.filter((x) => x.links.some((l) => !seen.has(`${x.ruleId}:${l.from}:${l.to}`)));
    const transfer = last.kind === "shield" || last.kind === "unshield";
    const cue = next.riskScore > level.maxRisk ? null : cueAfter(steps, r.steps, level, heard.current);
    if (cue) {
      heard.current.push(cue.id);
      later(() => narrate(cue), fresh.length ? 3000 : transfer ? 1600 : 500); // after his taunt has landed, never over it
    }
    setSteps(r.steps);
    if (!transfer) setShown(next);

    if (last.kind === "shield") {
      setFlight({ key: last.id, kind: "shield", txId: last.id });
      sfx.toss();
      later(() => sfx.splash(), 1000);
      later(() => setShown(next), 1300);
    }
    if (last.kind === "unshield") {
      setFlight({ key: last.id, kind: "unshield", txId: last.id });
      later(() => sfx.surface(), 380);
      later(() => sfx.door(), 1450);
      later(() => setShown(next), 1450);
    }
    if (last.kind === "wait") sfx.tick();
    if (last.kind === "disclose") sfx.key();

    if (transfer) {
      setBusy(true);
      later(() => setBusy(false), 1250);
    }

    if (fresh.length) {
      later(() => {
        setHits(fresh.map((x) => ({ key: `${x.ruleId}-${last.id}`, rule: x.ruleId, points: firedBefore.has(x.ruleId) ? 0 : RULE_POINTS[x.ruleId] })));
        sfx.thread();
        sfx.hit();
        shake();
        setEye("alert");
        say(TAUNT[fresh[0].ruleId], "hit");
      }, 1500);
      later(() => setEye("open"), 2600);
    } else {
      say(noticeHabit(save.dossier, r.steps) ?? idle, last.kind === "unshield" ? "calm" : "idle");
      if (last.kind === "unshield" && next.riskScore <= level.maxRisk) {
        // a clean surface: reward it, and let him look for you in the wrong places
        later(() => {
          setHits([{ key: `clean-${last.id}`, rule: "CLEAN", points: last.amount }]);
          setEye("search");
          sfx.coin();
        }, 1500);
        later(() => setEye("open"), 2700);
      }
    }

    if (next.riskScore > level.maxRisk) {
      later(() => {
        settle(r.steps, next);
        setPhase("caught");
        setEye("alert");
        setSeizing(next.battle.seizedTxIds);
        sfx.alarm();
        stopDrone();
        say("Got you.", "hit");
      }, 2100);
      later(() => sfx.seize(), 2800);
      later(() => setPhase("verdict"), 5200);
      later(() => narrate(verdictVoice(next, level)), 5600);
    }
  }

  function finish() {
    if (phase !== "play" || busy) return;
    settle(steps, result);
    stopDrone();
    later(() => narrate(verdictVoice(result, level)), result.outcome === "victory" ? 2700 : 400);
    if (result.outcome === "victory") {
      setPhase("escape");
      setEye("closed");
      say(ESCAPE[steps.length % ESCAPE.length], "calm");
      sfx.win();
      later(() => setPhase("verdict"), 2300);
    } else {
      sfx.lost();
      setPhase("verdict");
    }
  }

  /** Back to just before the slip, with everything earlier kept. A new attempt, booked like any other. */
  function rewind() {
    if (slip < 0) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setSteps(steps.slice(0, slip));
    setShown(null);
    setHits([]);
    setSeizing([]);
    setFlight(null);
    setBusy(false);
    setSurface(null);
    setEye("open");
    setPhase("play");
    setRewinding(true);
    later(() => setRewinding(false), 900);
    startDrone(rainy);
    sfx.whoosh();
    say(IDLE.rewind);
  }

  function build() {
    if (phase !== "play") return;
    const n = built + 1;
    setBuilt(n);
    setDestination(freshAddress(n));
    sfx.door();
    say(IDLE.build);
  }

  function pickDoor(address: string) {
    if (phase !== "play") return;
    setDestination(address);
    sfx.door();
    say(senses.eye.includes(address) ? IDLE.pickWatched : IDLE.pickFresh);
  }

  const nextShot = () => {
    sfx.whoosh();
    if (shot + 1 >= intro.length) {
      setPhase("play");
      startDrone(rainy);
    } else setShot(shot + 1);
  };

  // Night drone stops when the round goes away.
  useEffect(() => () => stopDrone(), []);
  useEffect(() => {
    if (skipIntro) startDrone(rainy);
  }, [skipIntro, rainy]);

  // Heartbeat when his case gets close.
  const danger = result.riskScore / level.maxRisk;
  useEffect(() => {
    if (phase !== "play" || danger < 0.66 || danger > 1) return;
    const id = setInterval(() => sfx.heartbeat(), 1500);
    return () => clearInterval(id);
  }, [phase, danger]);

  const verdictActions = (() => {
    const win = result.outcome === "victory";
    const caseFile = { label: win ? "Case file: watch the ghost" : "Open the case file", onClick: () => setPhase("casefile") };
    const retry = { label: win ? "Replay for a better rank" : "Try again", onClick: onRetry, key: win ? undefined : "R" };
    const hub = { label: "Back to the city", onClick: () => onExit("hub") };
    const safe = { label: "Spend it in your safehouse", onClick: () => onExit("safehouse") };
    const back = { label: "Rewind to before the slip", onClick: rewind, key: "Z" };
    if (!win) return [{ ...caseFile, primary: true, key: "Enter" }, ...(slip >= 0 ? [back] : []), retry, hub];
    const nextLabel = round.kind === "job" ? "Next job" : contract?.stage ? (contract.stage.n < contract.stage.of ? "Cross the next bridge" : "Start a new operation") : contract ? (fulfilled(contract, steps, result) ? "Next case" : "Take the contract again") : "Next night";
    if (onNext) return [{ label: nextLabel, onClick: onNext, primary: true, key: "Enter" }, caseFile, safe, ...(round.kind === "story" && result.battle.rank !== "S" ? [retry] : [])];
    return [{ ...safe, primary: true, key: "Enter" }, caseFile, ...(result.battle.rank !== "S" ? [retry] : []), hub];
  })();

  // Keyboard: the same moves as the buttons.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type === "number") return;
      if (phase === "intro") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          nextShot();
        }
        if (e.key === "Escape") {
          setPhase("play");
          startDrone(rainy);
        }
        return;
      }
      if (phase === "verdict") {
        if (e.key === "Enter") verdictActions.find((a) => "primary" in a && a.primary)?.onClick();
        if (e.key.toLowerCase() === "r" && result.outcome !== "victory") onRetry();
        if (e.key.toLowerCase() === "z" && result.outcome !== "victory") rewind();
        return;
      }
      if (phase !== "play") return;
      const k = e.key.toLowerCase();
      if (k === "v") {
        if (!e.repeat && !vision) {
          setVision(true);
          sfx.whoosh();
        }
      } else if (k === "s") act({ kind: "shield", amount: diveAmt, account }, IDLE.shield);
      else if (k === "w") act({ kind: "unshield", amount: surfAmt, address: destination, account }, IDLE.unshield);
      else if (k === "r") build();
      else if (k === "1") act({ kind: "wait", ticks: 1 }, IDLE.wait);
      else if (k === "3") act({ kind: "wait", ticks: 3 }, IDLE.wait);
      else if (k === "d" && level.availableActions.includes("disclose")) act({ kind: "disclose", account }, IDLE.disclose);
      else if (e.key === "Enter") finish();
      else if (k === "n") toggleGuide();
      else if (k === "h" && guide) deeper();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => {
    const off = (e: KeyboardEvent) => e.key.toLowerCase() === "v" && setVision(false);
    const blur = () => setVision(false);
    window.addEventListener("keyup", off);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keyup", off);
      window.removeEventListener("blur", blur);
    };
  }, []);

  if (phase === "casefile") {
    return <Investigation level={level} steps={steps} result={result} ghost={ghost} onClose={() => setPhase("verdict")} onReplay={() => setPhase("replay")} />;
  }
  if (phase === "replay") {
    return <CaseFile level={level} steps={steps} result={result} ghost={ghost} onClose={() => setPhase("casefile")} onRetry={onRetry} />;
  }

  const target =
    destination === level.sourceAddress ? "your own door" : destination === level.audit?.payeeAddress ? "the supplier" : `door ${destination.split("-").pop()}`;
  const current = phase === "intro" ? intro[shot] : null;
  const seeing = (phase === "play" && vision) || !!current?.vision;

  return (
    <main className={`round phase-${phase}`} data-point={point ?? undefined}>
      <div className={`stage ${rewinding ? "rewinding" : ""}`} ref={cityRef}>
        {rewinding && (
          <p className="rewind-fx" aria-live="polite">
            <span aria-hidden>◀◀</span> Rewind
          </p>
        )}
        <City
          level={level}
          steps={steps}
          result={result}
          threads={shown ?? result}
          built={built}
          destination={phase === "play" ? destination : null}
          account={account}
          flight={flight}
          seizing={seizing}
          eye={eye}
          warn={warn}
          camera={current?.cam ?? (phase === "caught" ? { x: 980, y: 380, z: 1.12 } : CAM.wide)}
          spotlight={current?.spot ?? (point === "chests" ? "river" : point === "eye" || point === "scale" || point === "lamp" || point === "river" || point === "you" || point === "doors" ? point : null)}
          vision={seeing}
          tod={tod}
          weather={weather}
          quiet={phase === "intro"}
          onDoor={phase === "play" ? pickDoor : undefined}
          onChest={phase === "play" && level.accounts.length > 1 ? (a) => setAccount(a) : undefined}
          onBuild={phase === "play" ? build : undefined}
        >
          {phase !== "intro" && <Hud level={level} result={shown ?? result} line={line} hits={hits} terms={terms} />}
          {phase === "caught" && (
            <div className="ko" role="alert">
              <p className="ko-word">Caught</p>
              <p className="ko-sub">He&apos;s freezing {result.battle.seized} of your coins</p>
            </div>
          )}
          {phase === "escape" && (
            <div className="escape" role="status">
              <p>Vanished</p>
              {round.kind === "story" && !onNext && <p className="escape-sub">Three nights. He never caught up. The city has work for you now.</p>}
            </div>
          )}
        </City>
        {phase === "intro" && current && (
          <>
            <div className="letterbox top" />
            <div className="letterbox bottom" />
            <Caption key={shot} shot={current} onNext={nextShot} last={shot === intro.length - 1} />
            <button
              className="skip"
              onClick={() => {
                setPhase("play");
                startDrone(rainy);
              }}
            >
              Skip <kbd>Esc</kbd>
            </button>
          </>
        )}
        <button className="menu-btn" onClick={() => onExit("hub")} aria-label="Back to the city">
          ← City
        </button>
        {phase === "play" && (
          <button className={`vision-btn ${vision ? "on" : ""}`} aria-pressed={vision} onClick={() => setVision((v) => !v)}>
            His view <kbd>V</kbd>
          </button>
        )}
        {phase === "play" && (
          <button className={`guide-btn ${save.guide ? "on" : ""}`} aria-pressed={save.guide} onClick={toggleGuide}>
            Navigator <kbd>N</kbd>
          </button>
        )}
      </div>

      {guide && <Navigator g={guide} depth={hintDepth} onDeeper={deeper} onClose={toggleGuide} />}
      {voice && phase !== "intro" && <Narrator key={voice.n} voice={voice.v} lines={voiceLines} />}
      <ActionBar
        level={level}
        state={st}
        account={account}
        onAccount={(a) => {
          setAccount(a);
          sfx.click();
        }}
        dive={diveAmt}
        setDive={setDive}
        maxDive={maxDive}
        surface={surfAmt}
        setSurface={setSurface}
        maxSurface={maxSurface}
        scale={senses.scale}
        preview={preview}
        target={target}
        destination={destination}
        onDive={() => act({ kind: "shield", amount: diveAmt, account }, IDLE.shield)}
        onSurface={() => act({ kind: "unshield", amount: surfAmt, address: destination, account }, IDLE.unshield)}
        onBuild={build}
        onWait={(t) => act({ kind: "wait", ticks: t }, IDLE.wait)}
        onKey={() => act({ kind: "disclose", account }, IDLE.disclose)}
        onFinish={finish}
        locked={phase !== "play" || busy}
        foresight={scanner}
      />

      {phase === "verdict" && (
        <Verdict
          level={level}
          result={result}
          payout={payout}
          storyBest={round.kind === "story" || round.kind === "daily" ? bestBefore : undefined}
          wallet={balance(save)}
          share={resultLine(level.name, steps, result)}
          filed={filedLines(steps, result)}
          medals={medalsBefore ? MEDALS.filter((m) => m.has(save) && !medalsBefore.includes(m.id)) : []}
          actions={verdictActions}
          tip={round.kind === "story" && !onNext && result.outcome === "victory"}
          contract={contract ? { client: contract.client, fee: contract.fee, fulfilled: fulfilled(contract, steps, result), terms } : undefined}
        />
      )}
    </main>
  );
}
