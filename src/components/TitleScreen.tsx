import { LEVELS } from "@/lib/levels";
import type { Best } from "./useVault";
import { RANK_TITLES } from "./watcherLines";

export default function TitleScreen({ best, total, onPlay }: { best: Best; total: number; onPlay: (i: number) => void }) {
  const unlocked = (i: number) => i === 0 || (best[LEVELS[i - 1].id] && best[LEVELS[i - 1].id].rank !== "F");
  const next = LEVELS.findIndex((l, i) => unlocked(i) && (!best[l.id] || best[l.id].rank === "F"));
  const pick = next === -1 ? 0 : next;

  return (
    <main className="title">
      <header className="title-bar">
        <span className="wordmark">Trace &amp; Shield</span>
        <span className="vault-chip">
          <span className="coin-dot" aria-hidden /> {total} in your vault
        </span>
      </header>

      <section className="title-hero">
        <div className="title-copy">
          <h1>Get your coins past the Watcher</h1>
          <p>
            Move money through Zcash&apos;s shielded pool. The Watcher sees every coin that goes in and every coin that comes
            out, and tries to tie them together. Get caught and he freezes your coins. Stay invisible and they earn interest.
          </p>
          <button className="move move-primary move-hero" onClick={() => onPlay(pick)}>
            {best[LEVELS[pick].id] ? "Play" : "Start"} {LEVELS[pick].name} <kbd className="keycap">Enter</kbd>
          </button>
        </div>

        <ol className="levels">
          {LEVELS.map((l, i) => {
            const b = best[l.id];
            const open = unlocked(i);
            return (
              <li key={l.id}>
                <button className="level-card" disabled={!open} onClick={() => onPlay(i)}>
                  <span className="level-num">Level {i + 1}</span>
                  <span className="level-name">{l.name}</span>
                  <span className="level-meta">
                    {!open ? "Locked, beat the level before" : b ? (b.rank === "F" ? "Not beaten yet" : `${RANK_TITLES[b.rank]}, kept ${b.kept}`) : "New"}
                  </span>
                  {b && b.rank !== "F" && <span className={`mini-stamp stamp-${b.rank}`}>{b.rank}</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <footer className="title-foot">
        <span>Ranks: S no threads · A one · B two or more</span>
        <span>The risk score is a game heuristic, not a probability</span>
      </footer>
    </main>
  );
}
