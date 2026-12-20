# Trace & Shield: 3-Minute Demo Script

Every number below is real engine output: these are the routes in `src/lib/fixtures.ts`, checked by the tests. If the UI shows something different, the engine is right and the UI has a bug. Clear the vault first (fresh browser profile, or clear `localStorage`) so it starts at 0.

Keys during play: **S** shield, **W** withdraw, **R** new address, **1 / 3** wait, **D** give viewing key, **Enter** finish.

## 0:00–0:20 · Hook

"Zcash can hide everything inside the shielded pool. People still get linked, though, by what they do at the edges. Trace & Shield is a duel: you move coins through the pool, the Watcher tries to tie them back to you. Get caught and he freezes your coins. Stay invisible and they earn interest."

## 0:20–1:00 · Level 1, Glass Wallet: get caught

- Start. The briefing lists what the Watcher flags and his limit: caught above **60**.
- **Max 99**, Shield. The coin sinks into the pool and the Watcher loses sight of it.
- **Max 98**, Withdraw, back to the same address. Three red threads snap between tx-1 and tx-2: **+40 Address reuse, +35 Amount match, +25 Timing window**. Case **100 / 60**.
- **Caught.** "The Watcher is freezing 98 of your coins." Verdict: rank **F**, seized **−98**, you keep **0**.
- **See how I was caught**: every thread with its evidence, split into what is public, what he inferred, and what only an auditor sees.

Say: "This is a heuristic correlation-risk score, not a probability. Each thread is a signal from public data, not proof."

## 1:00–1:25 · Level 1: retry and win

- Try again. Shield 99, press **R** for a new address, withdraw 98 to `t1-fresh-1`.
- Amount and timing still fire: **60 / 60**, exactly at the limit. Finish: rank **B, Survivor**. You keep **98**, but flagged coins earn no interest. "He'll be back."

## 1:25–2:00 · Level 2, The Timing Trap: the clean win

- Limit **20**, so one signal is enough to lose.
- Shield 98, wait **3**, split 50 + 44 to two fresh addresses: **Timing window +25**, caught at the inclusive edge, 50 seized.
- Retry with wait **4** (Wait 3 + Wait 1). No thread at all. Rank **S, Ghost**: delivered 94, privacy interest **+9**, you keep **103**.

## 2:00–2:45 · Level 3, Selective Audit

- Two accounts, a supplier to pay 40, and an auditor who needs proof of it.
- Naive: one account for everything, then hand over its viewing key. **Leaked**: the key also showed your private withdrawal.
- Winning route:
  - Shield 45 into **business** and 53 into **personal**.
  - Pay supplier 40 from business, withdraw 49 from personal to a new address.
  - **Give business viewing key** only. "They can read that account now. I still can't."
- Case **25 / 35**. Rank **A, Shadow**, you keep **49**. Vault total **250**.

Say: "A viewing key shows its whole account to the auditor, privately and off-chain. It proves what that account did. It doesn't prove who you are."

## 2:45–3:00 · Close

- The title screen now shows the vault and a rank stamp on every level. If `NEXT_PUBLIC_ZCASH_ADDRESS` is set, the final verdict shows the ZIP-321 tip QR.
- "A deterministic forensic engine, consequences you can feel, and an AI that narrates only real evidence. Thank you."
