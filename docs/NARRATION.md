# Narration: recording script for Night 3, "Selective Audit"

**Current audio: a synthetic stand-in.** The handler's 13 lines play a voice rendered offline by the speech engine built into Windows (Zira), stored as `public/narration/synthetic/<id>.wav`. The game's voice settings say plainly that these are synthetic, and we never present them as a person. The Watcher's line has no audio: he only ever speaks in text. A human recording of a line always replaces the synthetic one.

## Voices

| Voice | Who | Direction |
|---|---|---|
| **Handler** | Your handler: calm, dry, on your side. | Speaks to the player, never to the Watcher. Close-mic'd, low, unhurried. Think of a late-night radio host who has done this a hundred times. |
| **The Watcher** | The adversary. | Appears in the briefing only. Patient and pleased with himself. Never shouts. |

One person per voice for the whole game, so the player learns to trust one of them and distrust the other.

## How to deliver a recording

1. Record each line below as its own file, named by its id: `public/narration/<id>.mp3`. Use mono, 44.1 kHz, about −16 LUFS, with 150 ms of silence at each end.
2. Add the id to `RECORDED` in `src/lib/narration.ts`. The human take then replaces the synthetic one.
3. Run `npm test`. The narration test fails if `RECORDED` names a file that doesn't exist.

The game then plays the file whenever the line appears. The player can mute it, change the volume, turn subtitles off and replay the line. Audio never blocks play, and the subtitle stays the source of truth.

## Lines

Durations assume roughly 2.6 words a second.

### Briefing (the intro, before the night starts)

| id | Voice | Line | ≈ s | Direction |
|---|---|---|---|---|
| n3-brief-1 | Handler | Fog on the river. An honest job, for once. Mostly. | 4 | Low, unhurried. A small smile on "mostly". |
| n3-brief-2 | Handler | The supplier needs 40, and their auditor wants proof you paid. | 4 | Matter of fact. This is the job. |
| n3-brief-3 | Handler | You have two chests. A viewing key opens one chest to the auditor, privately. It shows everything in that chest. | 7 | Slower. Lean on "everything". This is the trap. |
| n3-brief-4 | Watcher | Keys are handed over in private. I never see them. But if the auditor sees too much, your secret is out anyway. | 7 | Patient, pleased with himself. |
| n3-brief-5 | Handler | Pay the supplier, keep 40 for yourself, and prove only what you must. He catches you above 35. | 6 | Brisk. Send them out the door. |

### Moments (during the night; each is spoken at most once)

| id | When | Line | ≈ s | Direction |
|---|---|---|---|---|
| n3-first-sink | First coins sink | He saw that sink. He didn't see which chest it went into. Only you know that. | 5 | Quiet, almost conspiratorial. |
| n3-first-link | The Watcher's first link | That's a thread. One isn't a case yet, but he only needs to pass 35. | 5 | Steady. Concern, not panic. |
| n3-paid | Supplier paid in full, with no new link | The supplier's paid. That one was meant to be seen. Now let that chest pay no one else. | 6 | Approving, then a warning. |
| n3-key-clean | Key shows the payment and nothing else | Clean key. The auditor sees the payment, and nothing else of yours. | 4 | Satisfied. Short. |
| n3-key-over | Key exposes a private withdrawal | That key opened more than the payment. The auditor has seen it now, and you can't take it back. | 6 | Flat. A consequence, not a scolding. |

### Verdict and debrief

| id | When | Line | ≈ s | Direction |
|---|---|---|---|---|
| n3-caught | His case passed 35 | He froze what he could tie to you. Open the case file and find the thread that did it. | 6 | Tired, practical. Already planning the next try. |
| n3-escaped | Victory | Paid, proven, and gone. The case file shows what he had, and what he never got. | 6 | Warm. Earned praise. |
| n3-short | Not caught, but the job failed | You got out, but the job isn't done. The case file shows where it came apart. | 5 | Even. No blame. |
| n3-debrief | The case file opens | This is the night from his side. Red is what he can prove. Everything else, he can't tie to you. | 6 | Teacherly but brief. Let the screen do the work. |

The full script runs about 77 seconds, and a single playthrough hears about 40 of them. The handler stays quiet while the Watcher is speaking: moment lines arrive after his taunt has landed, never on top of it.
