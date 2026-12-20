"use client";

import { useEffect, useState } from "react";
import CaseFile from "@/components/game/CaseFile";
import Investigation from "@/components/game/Investigation";
import Hub from "@/components/game/Hub";
import { caseIntro, dailyIntro, storyIntro } from "@/components/game/lines";
import Round from "@/components/game/Round";
import Safehouse from "@/components/game/Safehouse";
import { setMuted } from "@/components/game/sfx";
import { useSave, type RoundKind } from "@/components/game/store";
import { closeCalls } from "@/lib/casefile";
import { boardCase, type Case } from "@/lib/cases";
import { dailyJob, type Job } from "@/lib/jobs";
import { LEVELS } from "@/lib/levels";
import { solveLevel, type Solution } from "@/lib/solver";
import type { EvalResult, LevelConfig, TxStep } from "@/lib/types";

type Screen =
  | { name: "hub" }
  | { name: "safehouse" }
  | { name: "report"; replay?: boolean }
  | { name: "round"; round: RoundKind; job: Job | null; attempt: number; skipIntro: boolean };

/** The last finished night, for the investigation terminal. This visit only. */
interface Report {
  level: LevelConfig;
  steps: TxStep[];
  result: EvalResult;
  ghost: Solution | null;
}

export default function Home() {
  const save = useSave();
  const [screen, setScreen] = useState<Screen>({ name: "hub" });
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => setMuted(save.muted), [save.muted]);

  const story = (index: number) => setScreen({ name: "round", round: { kind: "story", index }, job: null, attempt: 0, skipIntro: false });
  const takeCase = (contract: Case) => setScreen({ name: "round", round: { kind: "case", contract }, job: null, attempt: 0, skipIntro: false });
  const takeDaily = (day: number) => setScreen({ name: "round", round: { kind: "daily", day }, job: dailyJob(day), attempt: 0, skipIntro: false });

  const round = screen.name === "round" ? screen : null;
  const contract = round?.round.kind === "case" ? round.round.contract : null;
  const level = round ? (contract ? contract.level : round.job ? round.job.level : LEVELS[(round.round as { index: number }).index]) : null;
  const ghost = contract ? contract.ghost : round?.job ? round.job.ghost : level ? solveLevel(level) : null; // a few ms

  // Enter on the hub presses the open district's main button.
  useEffect(() => {
    if (screen.name !== "hub") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && document.activeElement?.tagName !== "BUTTON") document.querySelector<HTMLButtonElement>(".act-hero")?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen.name]);

  const hub = () => setScreen({ name: "hub" });
  if (screen.name === "safehouse") return <Safehouse onBack={hub} />;
  if (screen.name === "report" && report)
    return screen.replay ? (
      <CaseFile {...report} onClose={() => setScreen({ name: "report" })} />
    ) : (
      <Investigation {...report} onClose={hub} onReplay={() => setScreen({ name: "report", replay: true })} />
    );
  if (!round || !level)
    return (
      <Hub
        onStory={story}
        onDaily={takeDaily}
        onCase={takeCase}
        onSafehouse={() => setScreen({ name: "safehouse" })}
        onReport={() => setScreen({ name: "report" })}
        last={report && { level: report.level, result: report.result, closeCalls: closeCalls(report.steps, report.result, report.level).length }}
      />
    );

  const index = round.round.kind === "story" ? round.round.index : -1;
  const intro = contract ? caseIntro(contract) : round.round.kind === "daily" ? dailyIntro(level, round.round.day) : storyIntro(index, level);
  // after a case settles the save has moved on, so the board's next case is the next contract (or bridge)
  const onNext = contract
    ? () => takeCase(boardCase(contract.archetype, save, save.dossier))
    : round.round.kind === "story" && index < LEVELS.length - 1
      ? () => story(index + 1)
      : null;

  return (
    <Round
      key={`${level.id}-${round.attempt}`}
      round={round.round}
      level={level}
      intro={intro}
      ghost={ghost}
      skipIntro={round.skipIntro}
      onExit={(to) => setScreen(to === "hub" ? { name: "hub" } : { name: "safehouse" })}
      onNext={onNext}
      onRetry={() => setScreen({ ...round, attempt: round.attempt + 1, skipIntro: true })}
      onSettled={(steps, result) => setReport({ level, steps, result, ghost })}
    />
  );
}
