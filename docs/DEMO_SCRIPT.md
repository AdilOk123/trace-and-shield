# Trace & Shield: 3-Minute Demo Script

Every number below is real engine output: the routes in `src/lib/fixtures.ts` and the solver's ghost routes, checked by the tests and replayed in the browser. If the UI shows something else, the engine is right and the UI has a bug. Start from a fresh browser profile (or clear `localStorage`) so the purse starts at 0.

Keys during a night: **S** sink, **W** surface, **R** new door, **1 / 3** wait, **D** give the viewing key, **Enter** end the night, **Esc** skip the intro.

## 0:00–0:20 · Hook (hub screen)

"Zcash's shielded pool is a river. Coins that sink are invisible. But you have to come up somewhere, and the Watcher in that tower sees every move at the surface. He has three senses, and you can see them all on screen."

Point at them: **the Eye** (red eyes over doors he already ties to you), **the Scale** (weights hanging from his arm: every deposit ± tolerance), **the Lamp** (a searchlight that stays on for a few ticks after each deposit).

## 0:20–1:00 · Night 1, Glass Wallet: get caught

- Press **Begin the first night**, then **Esc** to skip the cutscene.
- **S**: 99 coins arc into the river and sink into the chest. The Scale now holds a **99 ±3** weight and the Lamp switches on.
- **W**: surface 98 at your own door. Three red threads snap across the city: **+40 The Eye, +35 The Scale, +25 The Lamp**. Case **100 / 60**.
- **Caught.** He pulls the sack up to the tower. Stamp **F**: 98 frozen, you keep **0**.
- (Optional) **Z** rewinds to just before the slip: the 99 is still underwater and the Lamp is still lit. Fix only that move.
- **Enter** opens the **case file**: your route replays, every withdrawal checked against each sense, then the **ghost** replays the same night without leaving a thread.

Say: "This is a heuristic correlation-risk score, not a probability. Each thread is a signal from public data, not proof."

## 1:00–1:30 · Night 1 again: the ghost's way

- **Try it the ghost's way**. Sink 99, then **hold V**: the city turns into his view. The river is scrolling ciphertext and your deposit is a public record card: *tx-1 · tick 0 · t1-glass-source → pool · 99 in*. Say: "This is what a chain explorer sees. Everything at the surface is public; nothing in the pool is."
- Release V. **3** (wait 3; the Lamp goes dark), **R** new door, surface **55**, **R** again, surface **42**. A beat after each one, **Unseen 55 surfaced** pops while his eye searches and finds nothing.
- 55 and 42 are both outside the Scale's 96–102 band, the doors are fresh, and the Lamp is off. Case **0 / 60**.
- **Enter**: the eye closes, **Vanished**. Stamp **S, Ghost**: surfaced 97, ghost bonus **+9**, keep **106**, and those coins land in your purse.
- **Save your card**: a 1200×630 PNG of the night, ready to post.

(Shortcut version: surface 98 to one fresh door → **60 / 60**, exactly at the limit, rank **B**, keep 98.)

## 1:30–2:10 · Night 3, Selective Audit

- Two chests, **personal** and **business**, a supplier to pay 40, and an auditor who wants proof.
- Ghost route: sink **44** into business and **54** into personal, wait 3, pay the supplier 40 from business, surface 30 + 22 from personal to two new doors, then **D**: give the auditor the **business** key only.
- Case **0 / 35**, stamp **S**, keep **57**.

Say: "A viewing key shows its whole account to the auditor, privately and off-chain. It proves what that account did. It doesn't prove who you are."

## 2:10–2:40 · Night jobs: he learns you

- Back on the hub, the **Night jobs** card shows **his file on you**, built from your real rounds: how many ticks you usually wait, how far your amounts land from the deposit.
- "He has tuned tonight's job against you": his Lamp stays lit longer if you always wait 3, and his Scale widens to your usual margin. Every job is proven winnable by the solver before you see it.
- The **Daily** card next to it: one night per UTC day, the same for every player, so friends can compare stamps.

## 2:40–3:00 · Safehouse and close

- **Go home**: coins buy furniture for a dark room: lamps, a cat, a record player that plays music, and the **Scanner**, which shows before you surface exactly which of his senses would fire.
- "A deterministic forensic engine, a Watcher who adapts to your habits, and a case file that shows exactly how the gap was closed. Thank you."
