"use client";
import { useMemo } from "react";
import { habit } from "@/lib/dossier";
import { evaluateRound } from "@/lib/evaluateRound";
import { makeJob, type Job } from "@/lib/jobs";
import { LEVELS } from "@/lib/levels";
import { buildSteps } from "@/lib/validation";
import City from "./City";
import { CATALOG } from "./Safehouse";
import { setMuted, sfx } from "./sfx";
import { balance, updateSave, useSave } from "./store";

const BACKDROP_LEVEL = LEVELS[0];
const BACKDROP_STEPS = buildSteps([{ kind: "shield", amount: 60 }], BACKDROP_LEVEL).steps;
const BACKDROP_RESULT = evaluateRound(BACKDROP_STEPS, BACKDROP_LEVEL);

interface Props {
  onStory: (index: number) => void;
  onJob: (job: Job) => void;
  onSafehouse: () => void;
}

export default function Hub({ onStory, onJob, onSafehouse }: Props) {
  const save = useSave();
  const purse = balance(save);
  const job = useMemo(() => makeJob(save.jobs + 1, save.dossier), [save.jobs, save.dossier]);
  const cleared = (i: number) => {
    const b = save.best[LEVELS[i].id];
    return !!b && b.rank !== "F";
  };
  const nextNight = LEVELS.findIndex((_, i) => !cleared(i));
  const jobsOpen = cleared(0);
  const d = save.dossier;
  const gap = habit(d.gaps);
  const margin = habit(d.margins);

  return (
    <main className="hub">
      <div className="hub-city" aria-hidden>
        <City level={BACKDROP_LEVEL} steps={BACKDROP_STEPS} result={BACKDROP_RESULT} built={2} quiet camera={{ x: 800, y: 330, z: 1.08 }} />
      </div>
      <div className="hub-shade" />

      <header className="hub-top">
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
