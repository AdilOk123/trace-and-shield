# Trace & Shield: Forensic Engine

The engine is the game's referee. It takes the player's transactions and returns a complete, deterministic `EvalResult`: risk score, triggered rules with evidence, outcome, and audit result. It has no React, no network and no randomness, so it runs and tests without the frontend or the AI.

## Reading order (about 10 minutes)

1. **`src/lib/types.ts`**: what goes in (`StepDraft` → `TxStep`) and what comes out (`EvalResult`). Every other file follows from this one.
2. **`src/lib/rules.ts`**: how the Watcher catches you. Three small pure functions; each returns one `TriggeredRule` or `null`.
3. **`src/lib/validation.ts`**: `simulate` replays steps like a ledger (budget, fees, ticks) and `appendStep` adds a move only if it's legal.
4. **`src/lib/evaluateRound.ts`**: 60 lines that combine the rules, the score and the audit into one result.
5. **`src/lib/levels.ts`**, then **`tests/levels.test.ts`**: each level's numbers, and the proof that each one is winnable.

## How it connects

```
Player clicks ──► appendStep(steps, draft, level) ──► TxStep[]  (validated; engine assigns id, tick, fee)
                                                         │
                                                         ▼
                              evaluateRound(steps, level) ──► EvalResult
                                                         │
                     ┌───────────────────────────────────┼─────────────────────────┐
                     ▼                                   ▼                         ▼
              City + HUD                      Case file (rules, links,      POST /api/watcher
              (state, riskScore, senses)      observed, audit, ghost)       (narrates the evidence)
```

`src/lib/types.ts` is the shared contract and is frozen. Change it only with agreement from all three owners.

## API

| Import | Use |
|---|---|
| `LEVELS`, `freshAddress(n)` from `@/lib/levels` | Level configs. `freshAddress` is address rotation: a local wallet action with no fee and no tick. |
| `appendStep(steps, draft, level)` from `@/lib/validation` | The only way to add a step. Returns `{ ok, steps, state }` or `{ ok: false, error, state }`. |
| `simulate(steps, level).state` from `@/lib/validation` | Live HUD: budget, shielded per account, delivered, tick, ticksLeft, fees. |
| `evaluateRound(steps, level)` from `@/lib/evaluateRound` | Full result. Pure and cheap, so it can run after every step for the live gauge. |
| `RISK_DISCLAIMER` from `@/lib/scoring` | Show it next to the risk gauge. |
| `MOCK_CAUGHT`, `MOCK_VICTORY`, `MOCK_AUDIT_VICTORY`, `ROUTES` from `@/lib/fixtures` | Real engine output, for mocks and the demo. `docs/eval-samples/*.json` are five real results (caught, victory, timing edge, audit pass, over-disclosure), for curl. |

```ts
const [steps, setSteps] = useState<TxStep[]>([]);
const r = appendStep(steps, { kind: "unshield", amount: 50, address: freshAddress(1) }, level);
if (r.ok) setSteps(r.steps); else showError(r.error.message);
const result = evaluateRound(steps, level); // risk gauge, end screen, Audit Mode
// Retry = setSteps([]). Undo = setSteps(steps.slice(0, -1)).
```

## Game model

- **Amounts** are whole game units. Fractional, zero and negative amounts are rejected.
- **Shield** (source → shielded account) and **unshield** (shielded account → destination address) each take 1 tick and cost the level's fee. The fee is paid on top of the amount, from the side that sends.
- **Wait** advances the clock N ticks for free. The clock may never pass `tickLimit`.
- **Disclose** gives the auditor one account's viewing key. It is off-chain: no fee, no tick, and invisible to the Watcher.
- The budget is the source balance that can still be shielded. Withdrawals never refill it.

## Battle result (`result.battle`, from `battleResult` in `scoring.ts`)

The consequences of a round, so the UI never does game math itself. Only your own withdrawals count; payments to the level's payee are the job, not your coins.

| Field | Meaning |
|---|---|
| `flagged` | Your coins in withdrawals named by any triggered rule |
| `clean` | Your withdrawn coins no rule touched |
| `seized`, `seizedTxIds` | Caught (risk > maxRisk): the Watcher freezes every flagged withdrawal. Otherwise 0 |
| `interest` | Victory only: `floor(clean × 10%)`, the reward for staying invisible |
| `kept` | Your withdrawals − seized + interest |
| `rank` | `F` failed · `S` no rule fired · `A` one rule · `B` two or more |

Engine output for the fixture routes: L1 naive F, 98 seized, keep 0 · L1 solution B, keep 98 · L2 naive F, 50 seized, keep 44 · L2 solution S, +9 interest, keep 103 · L3 solution A, keep 49.

## The game layer: ghost, senses, dossier, jobs, case file

Six more pure modules sit on top of the engine. They never score anything themselves: each one calls `appendStep` / `evaluateRound`, so the numbers on screen can't drift from the referee.

| Module | What it does |
|---|---|
| `solver.ts` · `solveLevel(level)` | The **ghost**: the best route for a level. It searches the shield margin, 1–3 private withdrawals split 100 / 56-44 / 40-33-27, and waits of 0..tickLimit, and keeps the best by rank, then risk, then coins kept. Audit levels pay the supplier from one account, move the rest from the other, and disclose only the paying account. Results: L1 **S, keep 106** · L2 **S, keep 103** · L3 **S, keep 57**. |
| `senses.ts` · `watcherSenses(steps, level)` | The Watcher's three rules as things the player can see: **the Eye** (addresses he already links to you), **the Scale** (each deposit's amount ± tolerance) and **the Lamp** (deposits whose timing window is still open, with ticks left). Only public data goes in. |
| `senses.ts` · `previewMove(steps, draft, level)` | Runs a draft move through the real engine and says which rules it would fire. It powers the Scanner gadget. |
| `dossier.ts` · `fileRound`, `adapt` | The Watcher's **file on you**. After each round he records the gap between deposit and withdrawal, how far withdrawals land from deposits, address reuse and how often you're caught. `adapt` widens the timing window to your usual gap, the tolerance to your usual margin, and tightens or loosens the limit. Habits need at least 2 data points (median of the last 3). `noticeHabit` lets him remark in the moment when a clean withdrawal repeats your usual gap or margin. |
| `jobs.ts` · `makeJob(seed, dossier)` | **Night jobs**: endless seeded levels (eight clients, 30% audit jobs). The job is tuned with `adapt`, then proven solvable by `solveLevel`. If the tuned level has no solution, it drops one adaptation at a time and then falls back to the base level, so every job is winnable. Deterministic per seed. |
| `jobs.ts` · `dailyJob(day)`, `dayNumber(now)` | The **daily night**: `makeJob` with a seed from the UTC day number and an empty dossier, so every player gets the same night that day. Day 1 is 2026-12-20 UTC. Best stamps are stored under the level id `daily-N`. |
| `cases.ts` · `makeCase(archetype, seed, dossier, op?)` | The **case board**: eight archetypes that each change the night's real parameters. *Quiet transfer* (basic), *Payroll night* (contract term: at least 3 different doors), *Last train* (tick limit = Lamp + 3), *Supplier audit* (viewing key), *Thin margins* (fees 3–4), *Glass house* (audit under a 20–25 limit), *His job* (the adaptive night job), *Operation: Three Bridges* (3 stages: what you keep funds the next stage, and every thread he pulls raises heat: a wider Lamp and Scale and a lower limit). Contract terms the engine doesn't score (`checkTerms`) are checked against the same steps; `solveLevel(level, accept)` proves every case is winnable *with* its terms before it's offered. Difficulty 1–5 counts how tight the parameters are; fee = 20 + 20 × difficulty. `bookCase` is the pure settlement: the fee is paid only when the night is won and every term is met. |
| `casefile.ts` · `closeCalls` | **Close calls** for the investigation: withdrawals a sense did *not* link but nearly did (an amount just outside the Scale, a gap just past the Lamp). Labelled "not evidence" in the UI. |
| `casefile.ts` · `senseChecks`, `explainFixes` | The **case file** after a round: for each withdrawal, whether the Eye, Scale and Lamp fired and why, and a short list of what the ghost did differently ("The Scale: your 98 weighed like your 99 deposit (±3). The ghost surfaced 55 + 42…"). |
| `navigator.ts` · `navigate(steps, level, aim)` | The optional **navigator**. It reads the move the player is aiming at, names the situation (sink, eye, scale, lamp, pay, keep, key, exposed, finish, time) and returns four hints, from a nudge to the move spelled out, each pointing at a city sense or a control. It also returns what the Watcher has on record (public data only), what the aimed move would do (`previewMove`) and what nobody can see. It never runs the solver. Tests check that every number it says comes from the level, the steps or the engine. |
| `method.ts` · `method(steps, result, level)` | The **investigation method** for a finished night: assets, adversary, observables, hypotheses, test (evidence for and against each, from `senseChecks`), controls (held or failed), verify and residual risk. Items are typed fact, hypothesis, unknown, control or risk, so the UI never shows a guess as proof. |
| `narration.ts` · `cueAfter`, `verdictVoice`, `briefing` | The **handler**: short lines for Night 3, each spoken once, at a discovery or a consequence. Text only, until a person records `docs/NARRATION.md` and lists the ids in `RECORDED`. |

The AI part: the Watcher's report comes from `POST /api/watcher`, which only narrates the engine's evidence. The "AI" opponent is the dossier: it learns your habits from real rounds and retunes the next job against them.

## Forensic rules

The rules read only public chain data: tick, amount and the transparent address of each shield and unshield. They never read the shielded account.

| Rule | Points | Fires when |
|---|---|---|
| `ADDRESS_REUSE` | 40 | A withdrawal pays an address that funded a deposit, or one address receives two or more withdrawals. |
| `AMOUNT_MATCH` | 35 | \|withdrawal − earlier deposit\| ≤ `amountTolerance`. This catches exact and near-exact matches. |
| `TIMING_WINDOW` | 25 | 0 < withdrawal tick − deposit tick ≤ `timingWindow`. The window is inclusive. |

`riskScore = min(100, sum of points)`. A round fails if `riskScore > maxRisk`. Each `TriggeredRule` carries `txIds`, `links` (pairs for correlation lines), `evidence` (one line per finding) and `reason`.

## Levels

| Level | Budget | Target | Max risk | Fee | Ticks | Window | Tolerance | Teaches |
|---|---|---|---|---|---|---|---|---|
| Glass Wallet | 100 | 90 | 60 | 1 | 10 | 3 | ±3 | Rotate to a fresh address. |
| The Timing Trap | 100 | 90 | 20 | 2 | 8 | 4 | ±5 | Wait past the inclusive window and split amounts. Every rule must be clean. |
| Selective Audit | 100 | 40 own + 40 to supplier | 35 | 1 | 10 | 3 | ±3 | Keep the audited payment in its own account, then disclose only that account. |

`tests/levels.test.ts` proves each level has a winning route and that its naive route fails, using `ROUTES` in `fixtures.ts`.

## Privacy model: what stays private, and what we don't claim

**Private:** which shielded account a transaction used, and the link between a deposit and a withdrawal. The Watcher has to infer that link from the transparent edges.
**Public:** each transparent edge's amount, tick and address.
**Disclosed only to the auditor:** the transactions of the account whose viewing key you hand over.

1. **The risk score is not a probability.** It is a heuristic correlation-risk score for teaching. A score of 70 does not mean a 70% chance of identification.
2. **Shielded transactions are not traceable here.** The Watcher only sees the transparent edges: deposits in and withdrawals out. Amount and timing similarities are correlation signals, not proof. `EvalResult` keeps three kinds of data separate:
   - `observed`: public chain data
   - `triggeredRules`: inferred correlations
   - `audit`: data disclosed only to the auditor
3. **Viewing keys are not identity proofs.** In Zcash a viewing key reveals every transaction of its account to whoever holds it. That is why Level 3 requires a separate account to make disclosure selective. The key is shared privately, nothing is published on-chain, and it shows what an account did, not who controls the source address.

**Known simplifications:**
- Amounts are compared one to one, not as sums of several transactions.
- There is a single source address.
- There are no shielded-to-shielded transfers between accounts.

## Tests

```bash
npm i -D vitest @types/node@^22   # one-time; Adil adds "test": "vitest run" to package.json
npm test
```

vitest must be in `devDependencies`, or `next build` fails. `next build` type-checks `tests/*.ts` too, so the build breaks if vitest's types are missing. The `@types/node` bump is needed because create-next-app pins `^20`, and vitest 5 rejects that version as a peer dependency. This setup was verified on Next 16.5: build, lint and all 98 tests pass.

The test files are `tests/rules.test.ts`, `tests/evaluateRound.test.ts`, `tests/levels.test.ts` `tests/ghost.test.ts` (solver, senses, preview, dossier, jobs, case file), and `tests/navigator.test.ts`, `tests/method.test.ts` and `tests/narration.test.ts` for the learning layer. They cover rule boundaries, multiple rules at once, the `maxRisk` threshold, invalid and hand-edited steps, budget exhaustion, a successful audit, over-disclosure and determinism.
