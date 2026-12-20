"use client";

import { HINT_LABEL, type Guidance, type HintLevel } from "@/lib/navigator";

/**
 * The navigator: optional and silent until asked. One hint at a time, each a step closer to the
 * move, and the move itself is always yours. Below the hints, what is known, split three ways.
 */
export default function Navigator({ g, depth, onDeeper, onClose }: { g: Guidance; depth: HintLevel; onDeeper: () => void; onClose: () => void }) {
  const shown = g.hints.slice(0, depth);
  return (
    <aside className="nav" aria-label="Navigator">
      <header className="nav-head">
        <span className="nav-kicker">Navigator</span>
        <ol className="nav-depth" aria-label={`Hint ${depth} of 4`}>
          {g.hints.map((h) => (
            <li key={h.level} className={h.level <= depth ? "on" : ""}>
              {HINT_LABEL[h.level]}
            </li>
          ))}
        </ol>
        <button className="nav-x" onClick={onClose} aria-label="Close the navigator">
          ×
        </button>
      </header>
      <div className="nav-hints" aria-live="polite">
        {shown.map((h) => (
          <p key={`${g.situation}-${h.level}`} className={`nav-hint ${h.level === depth ? "now" : ""}`}>
            {h.text}
          </p>
        ))}
      </div>
      {depth < 4 && (
        <button className="nav-more" onClick={onDeeper}>
          {depth === 3 ? "Spell it out" : "Another hint"} <kbd>H</kbd>
        </button>
      )}
      <details className="nav-known">
        <summary>What&apos;s known</summary>
        <h4 className="k-fact">He has it on record</h4>
        <ul>
          {g.seen.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        {g.possible.length > 0 && (
          <>
            <h4 className="k-maybe">If you move now</h4>
            <ul>
              {g.possible.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </>
        )}
        <h4 className="k-unknown">Nobody at the surface can see</h4>
        <ul>
          {g.unknown.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </details>
    </aside>
  );
}
