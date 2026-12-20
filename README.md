# Trace & Shield

A stealth game about Zcash's shielded pool. The pool is a river: coins that sink are invisible. The Watcher sits in a tower above the city and sees every move at the surface. Sink your coins, wait, and surface them where he can't tie them back to you.

He has three senses, and all of them are drawn on screen:

- **The Eye**: doors (addresses) he already links to you.
- **The Scale**: every deposit's weight ± tolerance. Surface a similar amount and he matches it.
- **The Lamp**: a searchlight that stays on for a few ticks after each deposit.

If his case passes the limit, you're **caught**: he freezes the linked coins. If you stay invisible, you **vanish** and your coins earn a ghost bonus. After each night, the **case file** replays your route, then shows the **ghost** (the solver's best route) playing the same night without leaving a thread.

- **Three story nights**: Glass Wallet, The Timing Trap, Selective Audit (viewing keys).
- **Night jobs**: endless, seeded jobs. The Watcher keeps a file on your habits and tunes each job against them; every job is proven winnable before you see it.
- **Safehouse**: spend what you keep on furniture, music, and the Scanner gadget.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # 63 engine tests
```

Optional env: `OVERPAY_API_KEY` for the AI-written Watcher report (without it, a scripted report is used), and `NEXT_PUBLIC_ZCASH_ADDRESS` for the tip QR.

## Read more

- `docs/ENGINE.md`: the forensic engine, the solver, the senses, the dossier and the jobs.
- `docs/DEMO_SCRIPT.md`: a 3-minute demo with real engine numbers.

The Watcher's case is a heuristic correlation-risk score from public signals, not the probability that anyone is identified.
