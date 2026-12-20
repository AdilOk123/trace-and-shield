"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { habit } from "@/lib/dossier";
import { evaluateRound } from "@/lib/evaluateRound";
import { dailyJob, dayNumber, makeJob, type Job } from "@/lib/jobs";
import { LEVELS } from "@/lib/levels";
import { buildSteps } from "@/lib/validation";
import City from "./City";
import { EYE, H as SCENE_H, W as SCENE_W } from "./layout";
import { CATALOG } from "./Safehouse";
import { dailyStreak, MEDALS } from "./medals";
import { setMuted, sfx } from "./sfx";
import { balance, updateSave, useSave } from "./store";

const BACKDROP_LEVEL = LEVELS[0];
const BACKDROP_STEPS = buildSteps([{ kind: "shield", amount: 60 }], BACKDROP_LEVEL).steps;
const BACKDROP_RESULT = evaluateRound(BACKDROP_STEPS, BACKDROP_LEVEL);
const HUB_CAM = { x: 800, y: 330, z: 1.08 };
let coldOpenDone = false;
const noSubscribe = () => () => {};
// Today's daily number on the client; null while prerendering, where there is no "today".
const useDay = () => useSyncExternalStore(noSubscribe, () => dayNumber(Date.now()), () => null); // the cold open plays once per page load, not on every return to the hub

interface Props {
  onStory: (index: number) => void;
  onJob: (job: Job) => void;
  onDaily: (day: number) => void;
  onSafehouse: () => void;
}

export default function Hub({ onStory, onJob, onDaily, onSafehouse }: Props) {
  const save = useSave();
  const purse = balance(save);
  const job = useMemo(() => makeJob(save.jobs + 1, save.dossier), [save.jobs, save.dossier]);
  const day = useDay();
  const daily = useMemo(() => (day === null ? null : dailyJob(day)), [day]);
  const dailyBest = daily ? save.best[daily.level.id] : undefined;
  const cleared = (i: number) => {
    const b = save.best[LEVELS[i].id];
    return !!b && b.rank !== "F";
  };
  const nextNight = LEVELS.findIndex((_, i) => !cleared(i));
  const jobsOpen = cleared(0);
  const d = save.dossier;
  const gap = habit(d.gaps);
  const margin = habit(d.margins);

  const [cold] = useState(() => !coldOpenDone);
  const [awake, setAwake] = useState(!cold);
  useEffect(() => {
    coldOpenDone = true;
    if (awake) return;
    const t = setTimeout(() => setAwake(true), 1300);
    return () => clearTimeout(t);
  }, [awake]);

  // His eye follows your cursor. CSS variables, so the city never re-renders on mouse moves.
  const cityRef = useRef<HTMLDivElement>(null);
  const onMove = (e: React.PointerEvent) => {
    const el = cityRef.current;
    const svg = el?.querySelector("svg");
    if (!el || !svg) return;
    const r = svg.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * SCENE_W;
    const sy = ((e.clientY - r.top) / r.height) * SCENE_H;
    const x = (sx - (SCENE_W / 2 - HUB_CAM.x * HUB_CAM.z)) / HUB_CAM.z;
    const y = (sy - (SCENE_H / 2 - HUB_CAM.y * HUB_CAM.z)) / HUB_CAM.z;
    el.style.setProperty("--gx", `${Math.max(-13, Math.min(13, (x - EYE.x) / 40))}px`);
    el.style.setProperty("--gy", `${Math.max(-4, Math.min(8, (y - EYE.y) / 45))}px`);
  };

  const medals = MEDALS.filter((m) => m.has(save)).length;
  return (
    <main className={`hub ${cold ? "cold" : ""}`} onPointerMove={onMove}>
      <div className="hub-city" aria-hidden ref={cityRef}>
        <City level={BACKDROP_LEVEL} steps={BACKDROP_STEPS} result={BACKDROP_RESULT} built={2} quiet camera={HUB_CAM} eye={awake ? "open" : "closed"} gaze />
      </div>
      {cold && (
        <p className="cold-whisper" aria-hidden>
          Somebody is always watching the surface.
        </p>
      )}
      <div className="hub-shade" />

      <header className="hub-top">
        <button className="medal-chip" onClick={onSafehouse} aria-label={`${medals} of ${MEDALS.length} medals. Open your safehouse`}>
          <span className="medal-coin" aria-hidden>
            {medals}
          </span>
          of {MEDALS.length} medals
        </button>
        <span className="purse">
          <span className="coin-dot" aria-hidden /> {purse}
        </span>
        <button
          className="act act-small"
          onClick={() => {
            const m = !save.muted;
            setMuted(m);
            updateSave((s) => ({ ...s, muted: m }));
            if (!m) sfx.coin();
          }}
          aria-pressed={!save.muted}
        >
          Sound {save.muted ? "off" : "on"}
        </button>
      </header>

      <section className="hub-hero">
        <h1>
          Trace <span>&amp;</span> Shield
        </h1>
        <p>
          Sink your coins into the river. Surface them where he can&apos;t see. Every move you make at the surface, the Watcher remembers.
        </p>
        <button className="act act-primary act-hero" onClick={() => onStory(nextNight === -1 ? 0 : nextNight)} autoFocus>
          {nextNight === -1 ? "Replay night 1" : nextNight === 0 ? "Begin the first night" : `Night ${nextNight + 1}`} <kbd>Enter</kbd>
        </button>
      </section>

      <section className="hub-cards">
        <article className="card">
          <p className="card-kicker">Story</p>
          <h2>Three nights</h2>
          <ol className="nights">
            {LEVELS.map((l, i) => {
              const b = save.best[l.id];
              const open = i === 0 || cleared(i - 1);
              return (
                <li key={l.id}>
                  <button className="night" disabled={!open} onClick={() => onStory(i)}>
                    <span className={`mini-stamp ${b ? `stamp-${b.rank}` : ""}`}>{b ? b.rank : i + 1}</span>
                    <span>
                      <b>{l.name}</b>
                      <small>{!open ? "Locked" : b ? `Best haul ${b.kept}` : "Not played"}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </article>

        <article className={`card ${jobsOpen ? "" : "locked"}`}>
          <p className="card-kicker">Endless · he learns you</p>
          <h2>Night jobs</h2>
          {jobsOpen ? (
            <>
              <p className="job-client">
                Next: <b>{job.client}</b> · {job.level.startingBudget} coins · caught above {job.level.maxRisk}
              </p>
              <div className="dossier">
                <p className="dossier-head">His file on you</p>
                {d.rounds === 0 ? (
                  <p>Empty. For now.</p>
                ) : (
                  <ul>
                    <li>
                      {d.rounds} nights watched · caught {d.caught}
                    </li>
                    {gap !== null && <li>You surface {gap} ticks after diving</li>}
                    {margin !== null && <li>Your amounts land {margin} off the deposit</li>}
                    {d.reused > 0 && <li>Went home {d.reused} time{d.reused === 1 ? "" : "s"}</li>}
                  </ul>
                )}
                {job.adaptations.length > 0 && <p className="dossier-warn">He has tuned tonight&apos;s job against you.</p>}
              </div>
              <button className="act act-primary" onClick={() => onJob(job)}>
                Take the job
              </button>
            </>
          ) : (
            <p className="card-note">Survive night 1 and the city starts offering work.</p>
          )}
        </article>

        <article className={`card daily ${jobsOpen ? "" : "locked"}`}>
          <p className="card-kicker">Daily · same city for everyone</p>
          <h2>Night #{day ?? "…"}</h2>
          {jobsOpen && daily && day !== null ? (
            <>
              <p className="job-client">
                <b>{daily.client}</b> · {daily.level.startingBudget} coins · caught above {daily.level.maxRisk}
              </p>
              <p className="card-note">
                {dailyBest ? (
                  <>
                    Your best tonight: <span className={`mini-stamp inline stamp-${dailyBest.rank}`}>{dailyBest.rank}</span> kept {dailyBest.kept}
                  </>
                ) : (
                  "Everyone gets the same night until midnight UTC. Post your card."
                )}
              </p>
              {dailyStreak(save, day) > 1 && <p className="card-note streak">{dailyStreak(save, day)} nights in a row. Don&apos;t break it.</p>}
              <button className="act act-primary" onClick={() => onDaily(day)}>
                {dailyBest ? "Beat your best" : "Play tonight's night"}
              </button>
            </>
          ) : (
            <p className="card-note">Survive night 1 to join the daily night.</p>
          )}
        </article>

        <article className="card">
          <p className="card-kicker">Spend it</p>
          <h2>Your safehouse</h2>
          <p className="card-note">
            {save.owned.length} of {CATALOG.length} things placed. {save.owned.length === 0 ? "Bare walls, one window, and he's in it." : "It's starting to feel like yours."}
          </p>
          <button className="act" onClick={onSafehouse}>
            Go home
          </button>
        </article>
      </section>

      <footer className="hub-foot">
        <span>A game about Zcash&apos;s shielded pool. The Watcher&apos;s case is a heuristic score from public signals, not a probability.</span>
      </footer>
    </main>
  );
}
