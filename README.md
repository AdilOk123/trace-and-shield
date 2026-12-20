# Trace & Shield

![The city after dark: lit windows, the river, his tower with its red eye, and the case board at Operations HQ](docs/screens/city-night.jpg)

A stealth game about Zcash's shielded pool. The pool is a river: coins that sink are invisible. The Watcher sits in a tower above the city and sees every move at the surface. Sink your coins, wait, and surface them where he can't tie them back to you.

He has three senses, and all of them are drawn on screen:

- **The Eye**: doors (addresses) he already links to you.
- **The Scale**: every deposit's weight ± tolerance. Surface a similar amount and he matches it.
- **The Lamp**: a searchlight that stays on for a few ticks after each deposit.

If his case passes the limit, you're **caught**: he freezes the linked coins, and **Rewind** (Z) takes you back to just before the move that gave you away. If you stay invisible, you **vanish** and your coins earn a ghost bonus. After each night, the **case file** replays your route, then shows the **ghost** (the solver's best route) playing the same night without leaving a thread.

- **Three story nights**: Glass Wallet, The Timing Trap, Selective Audit (viewing keys).
- **The city**: a hand-built isometric city, drawn in code (no image assets). Seven districts around a river with three bridges (suspension, arch, truss): **Operations HQ** (the case board), the **Investigation terminal** (your last case, re-opened), **the Archive** (his file on you, your record), your **safehouse**, the financial towers, the old quarter and the harbor works. His tower stands on the river; after dark its eye glows and its searchlight sweeps the streets.
- **Day, sundown and night**: each has its own light, not a filter. Day has warm sun, blue water and glass that reflects the sky. Night has violet shadows, amber windows, reflections on the river and rain. Every case happens at a set hour and under a set sky (payroll by day, the last train after dark in the rain), and both the city and the round follow it. A switch in the corner lets you pick the hour yourself.
- **Investigation terminal**: after every night, the night as a timeline you can scrub or play. Your known address is on top, the river in the middle and the doors below. His links arc across the river, one colour per sense, and close calls are dashed and marked as not evidence. Switch between his view (the river is encrypted), the auditor's view (only what the viewing key opens; over-disclosure is marked) and yours (the river's real balance). Click any move or link to measure it against the Eye, the Scale and the Lamp. His case is re-run on the night so far at every tick.
- **Night 3, taught through play**: an optional navigator (N) with four hints, from a nudge to the move spelled out, all grounded in the engine's own preview and never in the ghost's answer. A handler speaks at discoveries and consequences, with subtitles and a synthetic stand-in voice (labelled as such) until a person records [the script](docs/NARRATION.md). The investigation terminal adds the method as a rail: assets, adversary, observables, hypotheses, test, controls, verify, residual risk. It also adds evidence that draws itself as the playhead reaches it, and the ghost's route on the same timeline. See [what is built and what is only designed](docs/INVESTIGATION_DESIGN.md).
- **Case files**: the case you're reading opens as a paper dossier with a rubber stamp for its difficulty, its terms and his intel on you.
- **Case board**: eight kinds of case, each a real change to the rules: payroll across 3 doors, a last train with barely enough night, a supplier audit, thin margins, a glass house that must prove one payment and hide the rest, his own adaptive job, and **Operation: Three Bridges**, three stages where what you keep and what he learns carry over. Every case is proven winnable, terms included, before it's offered. Meet the contract and the client pays a fee on top of what you keep.
- **Before every move**: the action bar shows exactly what the public chain will record (`pool → t1-fresh-2 · 36 · tick 7 · fee 1`) and what stays hidden.
- **Night jobs**: the Watcher keeps a file on your habits and tunes his job against them.
- **Weather**: every night has its own sky. Night 2 is rain with lightning, night 3 is fog, and jobs and daily nights roll their own (snow included). It is cosmetic: his senses work the same in any weather.
- **Daily night**: one seeded night per UTC day, the same for every player. Compare stamps, and keep your streak.
- **His view**: hold **V** at any time to see the city the way an on-chain observer does. The river becomes ciphertext, and every surface move turns into a public record (address, amount, tick).
- **In real Zcash**: the case file maps each sense to the real chain: transparent addresses, the amount crossing the pool boundary, block time, and viewing keys.
- **Safehouse**: spend what you keep on furniture, music, and the Scanner gadget.
- **Share**: save a 1200×630 card of your night, or copy a spoiler-free line for chats: the shape of your route (🌊⏳⏳⏳🚪🚪) without a single amount.
- **Medals**: eleven of them, from *Lesson learned* (get caught once; everybody does) to *Phantom* (rank S on all three nights). They pop on the verdict and fill a case in the safehouse.

| The city by day | Case board and dossier |
|---|---|
| ![The same city in daylight: sun, blue river, rooftops and trees](docs/screens/city-day.jpg) | ![The case board: eight clients, the open file stamped by difficulty](docs/screens/case-select.jpg) |
| **A case after dark, in the rain** | **Investigation terminal** |
| ![Last train: a red thread from your deposit to the door, the Lamp lit](docs/screens/active-case.jpg) | ![The night as a timeline: his Lamp link from the dive to a withdrawal, the river encrypted, a close call marked as not evidence](docs/screens/investigation.png) |
| **What a viewing key opens** | **Work the case** |
| ![Auditor's view: one key opened the whole account, so a private withdrawal is marked over-disclosed](docs/screens/audit-view.png) | ![Work the case: each hypothesis with the evidence for and against it](docs/screens/method.png) |
| **The navigator (N)** | |
| ![The navigator at its fourth hint: the business key would show the auditor the payment and nothing else; the key button is ringed](docs/screens/navigator.png) | |
| **Caught** | **His view (hold V)** |
| ![Caught: three threads tie your withdrawal to your deposit](docs/screens/caught.jpg) | ![His view: the pool is ciphertext, the surface is a public ledger](docs/screens/vision.jpg) |
| **Case file** | **Safehouse** |
| ![Case file: each sense explains what it saw](docs/screens/casefile.jpg) | ![Safehouse: spend what you keep](docs/screens/safehouse.jpg) |
| **Night 2, in the rain** | **Medals on the verdict** |
| ![Night 2: rain, his Lamp counting down, the Scale holding a 98 ±5 weight](docs/screens/rain.jpg) | ![Three medals earned on the last night](docs/screens/medals.jpg) |

<img src="docs/screens/card.png" alt="A shareable night card with an S stamp" width="480">

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # 83 tests
```

Optional env: `OVERPAY_API_KEY` for the AI-written Watcher report (without it, a scripted report is used), and `NEXT_PUBLIC_ZCASH_ADDRESS` for the tip QR.

## Read more

- `docs/ENGINE.md`: the forensic engine, the solver, the senses, the dossier and the jobs.
- `docs/DEMO_SCRIPT.md`: a 3-minute demo with real engine numbers.

The Watcher's case is a heuristic correlation-risk score from public signals, not the probability that anyone is identified.
