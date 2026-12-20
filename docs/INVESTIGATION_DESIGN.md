# Learning through investigation: what's built, and what's only designed

The goal is one complete case, Night 3 "Selective Audit", taught through play rather than through text. This note lists what works in the game today, what is designed but not built, and why.

## Why Night 3

It is the only night with two observers who see different things: the Watcher reads the public record, and the auditor reads whatever a viewing key opens. That makes Zcash's selective disclosure a decision the player has to make, with a visible consequence, rather than a definition. Its numbers are fixed, and the engine already has a naive route and a solution for it (`fixtures.ts`), so every claim on screen can be tested.

## What the engine already gave us

| Need | Existing engine output |
|---|---|
| What the adversary can see before a move | `watcherSenses`: the Eye's doors, the Scale's bands, the Lamp's open windows |
| What a move would do | `previewMove`, which runs the real rules on a draft move |
| Why a withdrawal was or wasn't linked | `senseChecks`, `closeCalls` |
| What the auditor sees | `result.audit`: `disclosedTxIds`, `overDisclosedTxIds`, `provenAmount` |
| A strong comparison route | `solveLevel`, the ghost |

Everything below is built on these outputs. Nothing new was added to `types.ts`.

## Built and playable

- **Navigator** (`src/lib/navigator.ts`, `Navigator.tsx`). Toggle it with N, and press H for the next hint. It's off by default.
  - It works out the situation from the engine and the move you're lined up to make.
  - There are four hint levels: Look, Why, How, Spelled out. Even the last one leaves the move to the player.
  - Each hint points somewhere: a city sense lights up, or a control gets a ring around it.
  - "What's known" sorts information into three groups, each with its own mark:
    - What he has on record (public data only).
    - What your aimed move would do.
    - What nobody can see.
  - Tests check that:
    - It never invents a number.
    - The Watcher's column never names a chest.
    - It never imports the solver.
- **Handler narration** (`src/lib/narration.ts`, `Narrator.tsx`, `docs/NARRATION.md`).
  - Night 3's briefing comes from the recording script.
  - Moment lines play at a first discovery, a first link, a clean or over-disclosing key, and the verdict, plus a debrief line. Each line is spoken once.
  - A line arrives after the Watcher's taunt, never over it.
  - Controls: subtitles, replay, fold away, voice on or off, and volume.
  - **The audio is a synthetic stand-in**: Windows' built-in voice, rendered offline, for the handler's 13 lines. The voice settings label it as synthetic, and the Watcher stays text-only. A human take dropped into `public/narration/` replaces it line by line. Tests fail if a listed take is missing, or if a synthetic take is given to anyone but the handler.
- **Investigation method** (`src/lib/method.ts`, the rail in `Investigation.tsx`). Eight steps, each built from this night's data:
  - Assets, adversary and observables.
  - Hypotheses: one per withdrawal he could pin on you, plus "the auditor learns only the payment".
  - Test: the evidence for and against each hypothesis.
  - Controls: held or failed.
  - Verify, and residual risk.
  - Choosing a step highlights its transactions on the timeline, and choosing an item focuses on that item.
- **Animations tied to engine events**:
  - His links draw themselves when the playhead reaches the move that created them.
  - A caption under the timeline reports each tick's change ("his Lamp ties tx-3 to tx-1, case +25").
  - Hidden amounts unseal in the auditor's and your view.
  - The navigator's pointer rings a control when a hint points at it.
  - All of it falls back to instant under reduced motion.
- **Ghost comparison**. "Your night / The ghost" replays the solver's route on the same timeline. It's labelled as one route under tonight's rules, not the only right one.
- **Visual debrief**. The method rail plus the existing timeline, the three views and the debrief strip cover:
  - What happened, what was exposed, and what he linked.
  - What you protected and what was frozen.
  - The close calls, and one transferable lesson.

## Designed, not built

| Idea | Why it isn't built | What it would need |
|---|---|---|
| **Difficulty tiers** (Foundation, Intermediate, Advanced, Expert) that change the reasoning, not just the numbers | Only one case was finished properly. The existing progression maps onto the tiers loosely: Night 1 has one sense at a time and one chest; Night 2 combines the senses; Night 3 adds two observers with conflicting needs; Operation: Three Bridges is multi-stage with a Watcher that adapts through `dossier.adapt`. But no case has tiered variants. | Per-tier `LevelConfig` variants and navigator wording for each tier. Engine-side, Expert would need the decoy traffic below. |
| **Decoy traffic and competing explanations** (other people's withdrawals at the surface, so a link means "someone, maybe you") | The engine's public record contains only the player's moves. Faking strangers in the UI would put evidence on screen that the engine never produced. | Other parties' `ObservedTx` in the evaluation, and rules that score candidate owners. That's a change to `types.ts`, which needs all three of us to agree. |
| **Conflicting evidence** (two senses pointing at different owners) | Same reason: every link the engine makes points at the player. | The same candidate-owner model. |
| **Recorded human voice** | Nobody has recorded it yet; a synthetic stand-in plays in the meantime. | One afternoon with a microphone and `docs/NARRATION.md`. |

## How to check it yourself

- **As a beginner:** open Night 3, press N, and follow the hints. The navigator walks you from "sink" to a clean key without ever naming the ghost's amounts. We tested this by playing the solution route through the UI on desktop and on a 390 px phone.
- **As an experienced player:** leave the navigator closed. Nothing changes except the handler's subtitles, and you can fold those away.
