"use client";

import { useEffect, useState } from "react";
import Hub from "@/components/game/Hub";
import { dailyIntro, jobIntro, storyIntro } from "@/components/game/lines";
import Round from "@/components/game/Round";
import Safehouse from "@/components/game/Safehouse";
import { setMuted } from "@/components/game/sfx";
import { useSave, type RoundKind } from "@/components/game/store";
import { dailyJob, makeJob, type Job } from "@/lib/jobs";
import { LEVELS } from "@/lib/levels";
import { solveLevel } from "@/lib/solver";

type Screen =
  | { name: "hub" }
  | { name: "safehouse" }
  | { name: "round"; round: RoundKind; job: Job | null; attempt: number; skipIntro: boolean };

export default function Home() {
  const save = useSave();
  const [screen, setScreen] = useState<Screen>({ name: "hub" });

  useEffect(() => setMuted(save.muted), [save.muted]);

  const story = (index: number) => setScreen({ name: "round", round: { kind: "story", index }, job: null, attempt: 0, skipIntro: false });
  const takeJob = (job: Job) => setScreen({ name: "round", round: { kind: "job", seed: job.seed }, job, attempt: 0, skipIntro: false });
  const takeDaily = (day: number) => setScreen({ name: "round", round: { kind: "daily", day }, job: dailyJob(day), attempt: 0, skipIntro: false });

  const round = screen.name === "round" ? screen : null;
  const level = round ? (round.job ? round.job.level : LEVELS[(round.round as { index: number }).index]) : null;
  const ghost = round?.job ? round.job.ghost : level ? solveLevel(level) : null; // a few ms

  // Enter on the hub starts the next night.
  useEffect(() => {
    if (screen.name !== "hub") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && document.activeElement?.tagName !== "BUTTON") document.querySelector<HTMLButtonElement>(".act-hero")?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen.name]);

  if (screen.name === "safehouse") return <Safehouse onBack={() => setScreen({ name: "hub" })} />;
  if (!round || !level) return <Hub onStory={story} onJob={takeJob} onDaily={takeDaily} onSafehouse={() => setScreen({ name: "safehouse" })} />;

  const index = round.round.kind === "story" ? round.round.index : -1;
  const intro =
    round.round.kind === "daily"
      ? dailyIntro(level, round.round.day)
      : round.job
        ? jobIntro(level, round.job.adaptations, save.dossier.rounds)
        : storyIntro(index, level);
  const onNext =
    round.round.kind === "daily"
      ? null
      : round.round.kind === "job"
      ? () => takeJob(makeJob(save.jobs + 1, save.dossier))
      : index < LEVELS.length - 1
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
    />
  );
}
