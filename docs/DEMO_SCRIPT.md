# Trace & Shield: 3-Minute Demo Script

Every number below is real engine output: these are the routes in `src/lib/fixtures.ts`, checked by the tests. If the UI shows something different, the engine is right and the UI has a bug.

## 0:00–0:20 · Hook

"Zcash can hide everything inside the shielded pool. People still get linked, though, by what they do at the edges. Trace & Shield lets you play against a chain analyst, the Watcher, and then switch sides and see exactly how it caught you."

## 0:20–1:05 · Level 1, Glass Wallet: get caught

- Shield **99** from `t1-glass-source`.
- Unshield **98** back to the same address.
- End the round. Risk is **100/100**: Caught.
- Click **See How I Caught You**. Three red lines connect tx-1 and tx-2:
  - **ADDRESS_REUSE +40**: you withdrew to the address that funded the deposit.
  - **AMOUNT_MATCH +35**: 98 is within 1 of 99. Paying the fee didn't hide it.
  - **TIMING_WINDOW +25**: the withdrawal came 1 tick later.
- Play the AI narration. It explains only these three findings.

Say: "This is a heuristic correlation-risk score, not a probability. Each line is a signal the Watcher inferred from public data, not proof."

## 1:05–1:30 · Level 1: retry and win

- Retry, rotate the address, then shield 99 and unshield 98 to `t1-fresh-1`.
- Risk is **60/60**: Victory.
- Point out that Audit Mode still shows the amount and timing lines. "You got away with it, but the Watcher still saw something. Level 2 closes that gap."

## 1:30–2:05 · Level 2, The Timing Trap

- Shield **98**, wait **3**, then unshield **50** and **44** to two fresh addresses. Result: caught by **TIMING_WINDOW** alone, at **25/20**.
- Audit Mode explains it: "4 ticks after deposit (window ≤ 4)". The window is inclusive.
- Retry with wait **4**. Risk is **0**, delivered is **94/90**: Victory.

## 2:05–2:45 · Level 3, Selective Audit

- Naive route: put everything in one account, pay the supplier 40, withdraw 57 for yourself, and disclose that account. Result: **OVER_DISCLOSURE**. The viewing key also showed the auditor your private withdrawal.
- Winning route:
  - Shield 45 into **business** and 53 into **personal**.
  - Pay the supplier 40 from business, and withdraw 49 to a fresh address from personal.
  - Disclose only **business**.
- The audit passes and risk is **25/35**.

Say: "A viewing key shows its whole account to the auditor, privately and off-chain. It proves what that account did. It doesn't prove who you are."

## 2:45–3:00 · Close

- Victory screen: show the ZIP-321 QR.
- "A deterministic forensic engine, three honest privacy lessons, and an AI that narrates only real evidence. Thank you."
