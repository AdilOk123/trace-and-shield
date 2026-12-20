import { MAX_RISK } from "@/lib/scoring";

export type Hit = { key: string; label: string; points: number };
export type Line = { text: string; tone: "idle" | "hit" | "error"; evidence?: string };

export default function CaseBar({ risk, limit, hits, line }: { risk: number; limit: number; hits: Hit[]; line: Line }) {
  const over = risk > limit;
  return (
    <section className={`casebar ${over ? "is-over" : risk > 0 ? "is-hot" : ""}`} aria-label="The Watcher">
      <div className="watcher">
        <span className="watcher-eye" aria-hidden />
        <div>
          <p className="watcher-name">The Watcher</p>
          <p className="watcher-role">Chain analyst</p>
        </div>
      </div>

      <div className="case">
        <div className="case-head">
          <span>Case against you</span>
          <span className="case-figure">
            <b>{risk}</b> / {limit} to catch you
          </span>
        </div>
        <div className="case-track" role="meter" aria-valuemin={0} aria-valuemax={MAX_RISK} aria-valuenow={risk} aria-label="Case strength">
          <div className="case-fill" style={{ transform: `scaleX(${risk / MAX_RISK})` }} />
          <div className="case-limit" style={{ left: `${(limit / MAX_RISK) * 100}%` }} />
        </div>
        <p className="case-note">Heuristic score from public signals, not a probability</p>
        <div className="hits" aria-live="polite">
          {hits.map((h) => (
            <span key={h.key} className="hit">
              {h.points > 0 ? `+${h.points} ` : ""}
              {h.label}
            </span>
          ))}
        </div>
      </div>

      <div className={`speech speech-${line.tone}`} role="status" aria-live="polite" key={line.text}>
        <p>{line.text}</p>
        {line.evidence && <p className="speech-evidence">{line.evidence}</p>}
      </div>
    </section>
  );
}
