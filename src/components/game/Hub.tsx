"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ARCHETYPES, boardCase, type Archetype, type Case } from "@/lib/cases";
import { habit } from "@/lib/dossier";
import { dailyJob, dayNumber } from "@/lib/jobs";
import { LEVELS } from "@/lib/levels";
import type { EvalResult, LevelConfig } from "@/lib/types";
import CaseBoard from "./CaseBoard";
import type { Tod } from "./cityKit";
import CityMap, { type District } from "./CityMap";
import { SENSE } from "./City";
import { Icon, type IconName } from "./icons";
import { caseSky } from "./lines";
import { weatherOf } from "./layout";
import { CATALOG } from "./Safehouse";
import { dailyStreak, longestStreak, MEDALS } from "./medals";
import { setMuted, sfx } from "./sfx";
import { balance, updateSave, useSave } from "./store";

const noSubscribe = () => () => {};
const reducedMotion = (cb: () => void) => {
  const m = window.matchMedia("(prefers-reduced-motion: reduce)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
/** The player's own clock picks the light, unless a case says when it happens. */
const clockTod = (h: number): Tod => (h >= 7 && h < 17 ? "day" : h >= 17 && h < 20 ? "dusk" : "night");
// Today's daily number on the client; null while prerendering, where there is no "today".
const useDay = () => useSyncExternalStore(noSubscribe, () => dayNumber(Date.now()), () => null);

export interface LastCase {
  level: LevelConfig;
  result: EvalResult;
  closeCalls: number;
}

interface Props {
  onStory: (index: number) => void;
  onDaily: (day: number) => void;
  onCase: (c: Case) => void;
  onSafehouse: () => void;
  onReport: () => void;
  last: LastCase | null;
}

const TABS: Array<{ id: District; name: string; icon: IconName }> = [
  { id: "river", name: "River", icon: "river" },
  { id: "hq", name: "HQ", icon: "hq" },
  { id: "terminal", name: "Terminal", icon: "terminal" },
  { id: "archive", name: "Archive", icon: "archive" },
  { id: "safehouse", name: "Home", icon: "safehouse" },
];

export default function Hub({ onStory, onDaily, onCase, onSafehouse, onReport, last }: Props) {
  const save = useSave();
  const purse = balance(save);
  const day = useDay();
  const daily = useMemo(() => (day === null ? null : dailyJob(day)), [day]);
  const dailyBest = daily ? save.best[daily.level.id] : undefined;
  const cleared = (i: number) => {
    const b = save.best[LEVELS[i].id];
    return !!b && b.rank !== "F";
  };
  const nextNight = LEVELS.findIndex((_, i) => !cleared(i));
  const boardOpen = cleared(0);
  const { cases: done, op, jobs, dossier: d } = save;
  const cases = useMemo(() => (boardOpen ? ARCHETYPES.map((a) => boardCase(a.id, { cases: done, op, jobs }, d)) : []), [boardOpen, done, op, jobs, d]);
  const gap = habit(d.gaps);
  const margin = habit(d.margins);
  const habits = [
    ...(gap !== null ? [`He expects you ${gap} ticks after the dive.`] : []),
    ...(margin !== null ? [`He knows your amounts land ${margin} off the deposit.`] : []),
  ];

  // the save loads after the first render, so the default district follows it until you pick one
  const [picked, setPicked] = useState<District | null>(null);
  const district = picked ?? (boardOpen ? "hq" : "river");
  const hour = useSyncExternalStore(noSubscribe, () => new Date().getHours(), () => null);
  const motion = useSyncExternalStore(reducedMotion, () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);
  const [todPick, setTodPick] = useState<Tod | null>(null);
  const [focusArch, setFocusArch] = useState<Archetype>("quiet");
  const focus = district === "hq" ? (cases.find((c) => c.archetype === focusArch) ?? cases[0]) : undefined;
  const sky = focus ? caseSky(focus) : null;
  const tod: Tod = todPick ?? sky?.[0] ?? (hour === null ? "night" : clockTod(hour));
  const go = (to: District) => {
    if (to === district) return;
    setPicked(to);
    sfx.click();
  };

  const medals = MEDALS.filter((m) => m.has(save)).length;
  const weather = sky?.[1] ?? weatherOf(day === null ? "hub" : `daily-${day}`);
  const fulfilled = Object.values(done).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <main className={`hub2 weather-${weather}`}>
      <header className="hub-top">
        <p className="brand">
          Trace <span>&amp;</span> Shield
        </p>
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

      <div className="hub-body">
        <div className="map-pane">
          <CityMap selected={district} onSelect={go} locked={boardOpen ? [] : ["hq"]} live={[...(boardOpen ? (["hq"] as District[]) : []), ...(last ? (["terminal"] as District[]) : [])]} tod={tod} weather={weather} motion={motion} />
          <div className="tod-switch" role="radiogroup" aria-label="Time of day">
            {(["day", "dusk", "night"] as const).map((t) => (
              <button key={t} role="radio" aria-checked={tod === t} className={tod === t ? "on" : ""} onClick={() => setTodPick(t)} title={t[0].toUpperCase() + t.slice(1)}>
                <Icon name={t === "day" ? "sun" : t === "dusk" ? "dusk" : "moon"} />
              </button>
            ))}
          </div>
          <div className="map-weather" aria-hidden />
          <p className="map-hint" aria-hidden>
            Somebody is always watching the surface.
          </p>
        </div>

        <aside className="district-panel">
          <nav className="district-tabs" aria-label="Districts">
            {TABS.map((t) => (
              <button key={t.id} className={district === t.id ? "on" : ""} aria-pressed={district === t.id} onClick={() => go(t.id)}>
                <Icon name={t.icon} size={18} />
                <span>{t.name}</span>
              </button>
            ))}
          </nav>

          {district === "river" && (
            <section className="district">
              <p className="kicker">The river</p>
              <h2>Three nights</h2>
              <p className="lede">Sink coins into the shielded pool. Surface them where he can&apos;t tie them back to you.</p>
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
              <button className="act act-primary act-hero" onClick={() => onStory(nextNight === -1 ? 0 : nextNight)}>
                {nextNight === -1 ? "Replay night 1" : nextNight === 0 ? "Begin the first night" : `Night ${nextNight + 1}`} <kbd>Enter</kbd>
              </button>

              <div className="daily-strip">
                <p className="kicker">Daily · same city for everyone</p>
                {boardOpen && daily && day !== null ? (
                  <>
                    <p>
                      <b>Night #{day}</b> · {daily.client} · <span className="mono">{daily.level.startingBudget}</span> coins · caught above{" "}
                      <span className="mono">{daily.level.maxRisk}</span>
                    </p>
                    <p className="note">
                      {dailyBest ? `Your best tonight: ${dailyBest.rank}, kept ${dailyBest.kept}.` : "Everyone gets the same night until midnight UTC."}
                      {dailyStreak(save, day) > 1 && ` ${dailyStreak(save, day)} nights in a row.`}
                    </p>
                    <button className="act" onClick={() => onDaily(day)}>
                      {dailyBest ? "Beat your best" : "Play tonight's night"}
                    </button>
                  </>
                ) : (
                  <p className="note">Survive night 1 to join the daily night.</p>
                )}
              </div>
            </section>
          )}

          {district === "hq" && (
            <section className="district">
              <p className="kicker">Operations HQ · case board</p>
              <h2>{boardOpen ? `${cases.length} clients tonight` : "The board is dark"}</h2>
              {boardOpen ? (
                <CaseBoard
                  cases={cases}
                  pick={focus?.archetype ?? focusArch}
                  onPick={(c) => {
                    setFocusArch(c.archetype);
                    setTodPick(null); // the city follows the file you open
                    sfx.click();
                  }}
                  done={(c) => (c.archetype === "watcher" ? jobs : c.archetype === "operation" ? op.done : (done[c.archetype] ?? 0))} habits={habits} onAccept={onCase} />
              ) : (
                <>
                  <p className="lede">Nobody hires a stranger. Survive night 1 on the river and the city starts offering work.</p>
                  <button className="act act-primary act-hero" onClick={() => go("river")}>
                    Go to the river <kbd>Enter</kbd>
                  </button>
                </>
              )}
            </section>
          )}

          {district === "terminal" && (
            <section className="district">
              <p className="kicker">Investigation terminal</p>
              <h2>{last ? last.level.name : "No case on the terminal"}</h2>
              {last ? (
                <>
                  <dl className="sheet-grid">
                    <div>
                      <dt>Outcome</dt>
                      <dd>{last.result.outcome === "victory" ? `Escaped · ${last.result.battle.rank}` : "Failed"}</dd>
                    </div>
                    <div>
                      <dt>His case</dt>
                      <dd className="mono">
                        {last.result.riskScore} / {last.result.maxRisk}
                      </dd>
                    </div>
                    <div>
                      <dt>Kept</dt>
                      <dd className="mono">{last.result.battle.kept}</dd>
                    </div>
                    <div>
                      <dt>Close calls</dt>
                      <dd className="mono">{last.closeCalls}</dd>
                    </div>
                  </dl>
                  <ul className="threads">
                    {last.result.triggeredRules.length ? (
                      last.result.triggeredRules.map((r) => (
                        <li key={r.ruleId}>
                          <b>{SENSE[r.ruleId]}</b> {r.reason}
                        </li>
                      ))
                    ) : (
                      <li>No sense fired. He has nothing that ties these coins to you.</li>
                    )}
                  </ul>
                  <p className="note">His case is a heuristic score from public signals, not a probability.</p>
                  <button className="act act-primary act-hero" onClick={onReport}>
                    Open the case file <kbd>Enter</kbd>
                  </button>
                </>
              ) : (
                <p className="lede">Finish a night and its file lands here: what he saw, what he guessed, what he never could.</p>
              )}
            </section>
          )}

          {district === "archive" && (
            <section className="district">
              <p className="kicker">The archive</p>
              <h2>His file on you</h2>
              {d.rounds === 0 ? (
                <p className="lede">Empty. For now.</p>
              ) : (
                <ul className="threads">
                  <li>
                    <span className="mono">{d.rounds}</span> nights watched · caught <span className="mono">{d.caught}</span>
                  </li>
                  {gap !== null && <li>You surface {gap} ticks after diving.</li>}
                  {margin !== null && <li>Your amounts land {margin} off the deposit.</li>}
                  {d.reused > 0 && (
                    <li>
                      Went home {d.reused} time{d.reused === 1 ? "" : "s"}.
                    </li>
                  )}
                </ul>
              )}
              <p className="kicker sub">Your record</p>
              <dl className="sheet-grid">
                <div>
                  <dt>Earned</dt>
                  <dd className="mono">{save.earned}</dd>
                </div>
                <div>
                  <dt>Spent</dt>
                  <dd className="mono">{save.spent}</dd>
                </div>
                <div>
                  <dt>Contracts</dt>
                  <dd className="mono">{fulfilled}</dd>
                </div>
                <div>
                  <dt>Operations</dt>
                  <dd className="mono">
                    {op.done} done · {op.burned} burned
                  </dd>
                </div>
                <div>
                  <dt>Medals</dt>
                  <dd className="mono">
                    {medals} / {MEDALS.length}
                  </dd>
                </div>
                <div>
                  <dt>Longest streak</dt>
                  <dd className="mono">{longestStreak(save)}</dd>
                </div>
              </dl>
            </section>
          )}

          {district === "safehouse" && (
            <section className="district">
              <p className="kicker">Your safehouse</p>
              <h2>{save.owned.length === 0 ? "Bare walls, one window" : "It's starting to feel like yours"}</h2>
              <p className="lede">
                {save.owned.length} of {CATALOG.length} things placed. Coins you keep buy furniture, a scanner that reads his senses, and the medals wall.
              </p>
              <button className="act act-primary act-hero" onClick={onSafehouse}>
                Go home <kbd>Enter</kbd>
              </button>
            </section>
          )}
        </aside>
      </div>

      <footer className="hub-foot">
        <span>A game about Zcash&apos;s shielded pool. The Watcher&apos;s case is a heuristic score from public signals, not a probability.</span>
      </footer>
    </main>
  );
}
