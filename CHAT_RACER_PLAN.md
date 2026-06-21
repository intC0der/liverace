# Chat Racer — Build Plan (MVP)

A live racing game where viewers in a livestream chat control cars by typing.
Platform-agnostic chat input. **Phase 1: Twitch, attended (you host the stream).**
Eventual goal: host-less 24/7 on YouTube for discovery/scale — a later phase, not MVP.

---

## 1. Concept

- **Genre:** Straight-line drag race (MVP — turns come later). Multiple tracks
  available from the start for variety (see §11).
- **Control style:** Free-for-all, **capped at 20 racers per round (for now)**. First
  20 to type join; the rest queue FIFO for the next round (see §3 knobs).
- **Input:** Type the **word shown on screen** to advance your car (see §3). Later,
  the words become **gear shifts** for a deeper skill layer.
- **Win condition:** First car across the finish line wins the round.
- **Skill, not luck:** Advancing requires reading + typing the right word, so accuracy
  and throughput beat raw spam. Blind macros/bots gain no edge — they must read the
  screen to do anything.

---

## 2. Round Structure

Continuous loop (no host needed to drive it):

1. **Lobby (~20–30s):** seat racers up to the **20 cap**:
   - **Queued players first** — those waiting from last round get priority, in FIFO
     order. ⚠️ **Queue = priority, not a reserved seat:** a queued player claims their
     slot by **typing during the lobby** ("you're up — type to race!"). Don't type,
     you're skipped and the next in line is pulled. This drops viewers who've left the
     stream so seated lanes are always live (no dead cars sitting at the start line).
   - **Then new typers** — anyone who types claims a remaining slot (username = label).
   - Overflow beyond 20 joins the **queue** for next round; the "Up next" list shows
     who's waiting (see §6 M6c).
   - Chat also **votes on the next track** ("type 1/2/3") during the lobby — see §11.
     A join message can double as a vote.
2. **Race (~30s):** track is live; **type the word on screen to advance** (§3). Short
   rounds = high churn = the queue moves fast = more viewers get a turn per hour.
3. **Win + reset:** announce winner, brief results beat, then reopen the lobby and
   loop. Queued players roll into the next round automatically.

Short rounds = high churn = many viewers get a turn per hour. Good for 24/7.

---

## 3. Skill Mechanic (the core loop)

### Why not "type fast on a cooldown"
A fixed distance per message gated by a fixed cooldown makes the optimal play a
**flat metronome** at exactly the cooldown interval. That's bot-bait: a macro hits
the interval perfectly, a human can't, so the mechanic *rewards* machines and decays
to luck (everyone bunches at the cap, network jitter picks the winner). Capping spam
is not the same as rewarding skill. So the binding constraint can't be "type faster
on a timer."

### Core: type the word to advance (build this first)
Your car advances when you correctly **type the word shown on screen**. The skill is
reading + typing throughput — a proven, watchable, skill-based format (think
TypeRacer as a drag race).
- **Bot-resistant by construction:** blind spam = zero progress; any bot needs vision
  + reading latency, where humans are at least in the game. The cooldown floor applies
  to **every attempt, right or wrong**, so guessing the word can't be brute-forced —
  with a large word pool (§11) a guesser averages ~poolSize/2 tries per word.
- **Latency-tolerant:** needs no sub-second precision; survives chat→screen lag.
- **Word delivery — shared list, independent progress:** everyone sees the same short
  list of race words (spectacle: "race words: THUNDER, BLAZE, NITRO…") but each player
  advances through them at their own pace.

The **cooldown survives only as an anti-spam floor** (~250–400ms), not as the
mechanic — it stops inhuman WPM running away, nothing more.

### ⚠️ Validated finding: the bare core is too deterministic — add catch-up
The headless sim (`/renderer/src/sim`) measured this and it failed §10: on raw
throughput the **fastest typist wins ~99% of races and a slow/newcomer typist wins 0%.**
Sweeping the cooldown floor does **not** fix it — raising the floor only converts
fast-vs-avg into a coin flip (skill → luck) and never gives the slowest a real shot.
**Fix: a bounded in-race catch-up (rubber-band).** A correct word advances a trailing
car *further*, scaled by how far behind the leader it is — no permanent boost, so §10
is preserved. Tuned in the sim (`catchupStrength`):
| catch-up k | Fast | Avg | Slow | blind bot |
|---|---|---|---|---|
| 0 (raw) | 99% | ~0% | **0%** | 0% |
| **4 (chosen)** | **~50%** | **~48%** | **~3–10%** | <1% |
| 8 (too much) | 18% | 28% | **48%** | **6%** |
- **k≈4** keeps skill ordering (Fast > Avg > Slow) *and* lets anyone win any race.
- **Catch-up must be bounded:** too much (k≈8) inverts skill *and* lets the spam-bot
  ride boosts to wins — fairness and bot-resistance pull against each other.
- Side effect: catch-up also drags a screen-reading vision-bot down from 100% → ~57%.

### Phase 2 layer: gear shifting (themed depth, add after the core is fun)
Skin the typing core onto a drag-race **gearbox** for a higher skill ceiling. This
re-introduces *timing* — but the good kind, and it does **not** reopen the bot hole:
the target is **state-dependent** (your car's rising RPM, different every run) **and
every shift requires typing the correct gear word**, so a fixed-interval bot just
bogs and over-revs.
- You type the **current gear word** (e.g. `2ND`) to build RPM (keeps input volume
  high — the masher cadence stays).
- A tach shows RPM climbing. When it enters the **green shift window**, the **next
  gear word** lights up.
- Switch to the new word **while green = perfect shift** (speed boost). Too early =
  **bog** (weak). Past redline on the old word = **over-rev** (stall, wasted inputs).
- Five gears → five words → finish. Skill = chaining clean shifts, faster than rivals.
- **Fairness (per §10):** keep the green window **wide** (low floor, decent shift
  still progresses you) and the perfect-shift boost **small**, so a sharp newcomer
  still wins. Window only narrows as a *cosmetic* prestige thing, never pay/level.

### Tunable knobs
| Knob | Starting value | Notes |
|---|---|---|
| Cooldown floor | 300ms | Anti-spam only; applies to every attempt (kills brute-force) |
| Catch-up strength `k` | 4 | Rubber-band for fairness (§10); bounded — too high helps bots |
| Word length / difficulty | short, common (3–6) | Low skill floor, compressed ceiling |
| Words to finish | per-track (~4–12) | Set per track via `wordsToFinish` (§11); main pacing dial |
| Perfect-shift boost (Phase 2) | small | Big enough to feel, small enough newcomers win |
| Shift window width (Phase 2) | wide | Generous early; narrows only cosmetically |
| Max racers per round | 20 (for now) | First 20 to type join; rest queue FIFO for next round |

### Validating it (Phase A gate)
The mock input generator **must include adversarial typers** — a perfect-timing "bot,"
a fast typist, an average typist — so Phase A proves the mechanic actually holds.
A mock that emits only idealized input will feel great and hide every real failure.

---

## 4. Architecture (platform-agnostic)

Four modules. The **Input Source** is swappable — a mock generator during
game-first development, then real platform chat (YouTube first). Everything
downstream is identical regardless of source.

```
[Input Source]  --events-->  [Game Logic]  --SignalR-->  [Renderer]
 mock | YouTube | Twitch       (authoritative)            (Phaser, in OBS)
```

1. **Input Source** — emits `{ userId, username, text, timestamp }` events. Implementations:
   **mock** (fake viewers, built first) and **chat reader** (YouTube/Twitch, added later).
   Interchangeable — the game can't tell them apart.
2. **Game Logic** — tracks racer positions, applies cooldown, detects winner,
   manages round state (lobby → race → results). Authoritative on the server.
3. **Transport** — SignalR pushes live game state to the renderer in real time.
4. **Renderer** — Phaser app showing the track + cars. Drops into OBS as a
   **Browser Source** for streaming.

### Platform strategy (phased)
- **Phase 1 — Twitch, attended (build + launch here):** sub-second IRC chat = a real
  real-time feel, which a reflex-timing game needs. Anonymous read access to a
  channel's chat is trivial — no OAuth, no polling quota. You host and moderate live,
  so there's no unattended-bot ToS risk and you are the crash / empty-chat /
  moderation backstop. ⚠️ **Twitch discovery is weak** — new/small channels are hard
  to find, so don't expect organic growth here. This phase proves the game with an
  audience *you bring*, not one the platform sends.
- **Phase 2 — YouTube, for discovery + 24/7 (later):** stronger algorithmic reach and
  better tolerance for always-on unattended streams — this is the growth play, not
  the build platform. Costs: Live Chat API is **poll-based** (multi-second batches, so
  the real-time feel degrades) and **quota-capped** (verify 24/7 polling fits before
  committing). Only the Chat Reader changes.
- **Architecture supports the swap:** Twitch→YouTube is a Chat Reader swap, not a
  rewrite. ⚠️ But **latency differs** — tune feel on Twitch's sub-second input and
  YouTube's ~5s batches won't transfer. Decide whether YouTube is "real-time too"
  (tune for its worst case) or a separate slower mode.
- ⚠️ **Verify before going unattended/monetized 24/7:** platform policy on automated /
  unattended streams. Deferred — not relevant while you host attended on Twitch.

---

## 5. Tech Stack

**Fixed constraint:** the renderer runs in a browser (it's an OBS Browser Source),
so the on-screen game is a web app regardless of backend.

- **Renderer / game:** **Phaser** (2D game framework). Scenes map to lobby → race →
  results; built-in tweening makes smooth car movement easy (input sets a target
  position, Phaser animates the glide). PixiJS is the lighter fallback.
- **Backend / real-time:** **.NET + SignalR** (leverages existing experience;
  SignalR is purpose-built for pushing live game state to the renderer).
  *Alternative:* Node.js + websockets, whose edge is more mature JS chat libs.
- **Persistence:** **SQL Server + EF Core** for leaderboards / XP / levels.
  (SQLite is the simpler option for a single 24/7 process if ever desired.)
- **Chat Reader:** **Twitch first** — TwitchLib for .NET (anonymous read needs no
  OAuth and has no polling quota). YouTube Live Chat API later for the discovery /
  24-7 phase (Google API client works in .NET; mind the polling quota).

**Input abstraction (key design point):** all input is an abstract event
`{ userId, username, text, timestamp }`. The game consumes these events and does not care
whether they come from a **mock generator** or **real chat** — they're
interchangeable input sources. This is what makes game-first development possible.

Keep game state authoritative on the server so the renderer just draws state.

---

## 6. Build Order (game-first, chat-last)

**Phase 0 — Project setup (do first):**
- [ ] **M0 — Repo & structure:**
      - Create a new project directory on the PC.
      - Initialize a **git repository** (`git init`) to track everything from the start.
      - Add a `.gitignore` (Node modules, .NET `bin/obj`, build artifacts, secrets).
      - **Secrets handling from day one:** API keys/tokens live in environment
        variables or a git-ignored config (e.g. `appsettings.Local.json` / `.env`).
        Never commit a key. Commit a `.example` config with blank values instead.
      - Make the first commit (the plan file + empty structure).
      - Optional: push to a remote (GitHub/GitLab) for backup.
      - Suggested layout: `/renderer` (Phaser/JS) and `/server` (.NET) as separate
        folders in the one repo.

**Phase A — Build & polish the game with FAKE input (no server, no chat):**
- [ ] **M1 — Mock input source:** fake "viewers" (auto-bots + manual trigger
      buttons) emitting `{ userId, username, text, timestamp }` events. Include
      **adversarial typers** (perfect-timing bot, fast typist, average) so the skill
      mechanic is validated against the enemy, not idealized input — see §3.
- [ ] **M2 — Core game logic:** type-the-word matching → advance, positions, cooldown
      floor, winner detection, round states (lobby → race → results). Runs
      client-side for now.
- [ ] **M3 — Renderer:** Phaser track + cars + labels; smooth movement via tweens.
- [ ] **M4 — Tracks:** data-driven short (one-screen) tracks; theme + length
      variety; track-vote handling (fed by mock input).
- [ ] **M5 — Tune feel:** balance word length/count, cooldown floor, and track length
      for fun ~30s pacing (see §3 knobs). Gear-shift layer is tuned later.
- [ ] **M6 — UI/polish:** lobby/race/win UI, leaderboard, cosmetic levels,
      overflow queue, max-lane cap.
- [ ] **M6b — Username moderation:** sanitize names before they render as car
      labels — blocklist (slurs/offensive), length cap, fallback to "Racer###" if
      a name fails. Required before any public stream. (Testable now with mock names.)
- [ ] **M6c — Onboarding + queue status:** persistent on-screen overlay like "Type
      anything to join the race!" so new viewers know how to play (drives retention).
      When a round is full (20 racers), surface the **queue** so waiting viewers feel
      *about to play*, not ignored. ⚠️ The OBS render is **one shared video feed** —
      you can't privately tell each viewer "*you're* 4th." So:
      - **Default (stream-safe): an on-screen "Up next" list** — show the next ~5–10
        queued names + "~25s to next race." Everyone sees it and finds their own name.
        No chat write access, no personalization needed. Needs the FIFO queue (§3) to
        expose order + an ETA from the round timer.
      - **Optional (personalized): a chat-bot reply** — "@user you're 4th in line."
        Requires a **bot account with chat write** (OAuth), not the anonymous read of
        the Phase-1 reader, and adds chat noise. Defer unless wanted.
- [ ] **M6d — Audio:** royalty-free / stream-safe background music + SFX (engine
      revs, horns, finish-line fanfare, countdown). Keep all audio license-clear
      to avoid DMCA issues on a recorded/24-7 stream.
- [ ] **M7 — OBS test:** load renderer as Browser Source, confirm it looks good
      on stream — all still driven by mock input.

  ✅ Gate: the game must look good and feel fun on fake input before Phase B.

**Phase B — Swap fake input for real chat:**
- [ ] **M8 — Backend + SignalR:** stand up server, move game state authoritative,
      push to renderer over SignalR.
- [ ] **M9 — Twitch chat reader:** real IRC chat events (TwitchLib, anonymous read)
      → same event shape → replaces the mock source. Game logic unchanged.
      (YouTube reader is added later, in the discovery phase.)
- [ ] **M10 — Persistence:** SQL Server + EF Core for leaderboards / XP / levels.
- [ ] **M11 — Go live on Twitch (attended):** host it yourself, bring your own
      audience (Twitch discovery is weak), and monitor closely until everything works
      100%. **This is the launch.**

**Phase C — Scale & discovery (post-MVP, later):**
- [ ] **M12 — Reliability hardening:** auto-restart on crash, logging, graceful
      mid-race crash handling — prerequisites for running unattended.
- [ ] **M13 — YouTube chat reader + 24/7:** add the YouTube reader (mind polling
      quota & latency), verify platform policy on unattended/monetized streams, then
      move to host-less 24/7 for discovery. Only after Twitch attended is proven stable.

---

## 7. Operational & Safety Notes

- **Username moderation (required):** names render on screen — sanitize before
  display. See M6b. Non-negotiable for a public stream.
- **Secrets:** env vars / git-ignored config only; never commit keys. See M0.
- **Audio licensing:** royalty-free / stream-safe only, to avoid DMCA. See M6d.
- **Hosting:** Twitch attended first (you monitor + moderate live). Unattended 24/7
  is Phase C, only once proven 100% stable.
- **Reliability:** auto-restart on crash, logging, graceful mid-race crash handling.
  Deferred to Phase C (M12) — not needed while you're attending the stream.
- **Chat transport quotas:** Twitch IRC has **no polling quota** (anonymous read),
  so this is a non-issue for Phase 1. It returns only with the **YouTube** reader
  (Phase C / M13): confirm current Live Chat API quota & polling strategy before 24/7.
- **Idle/empty-chat behavior:** with zero viewers, show demo bots racing or an
  attract screen so the stream never looks dead.
- **Latency:** inherent chat→screen delay exists; design feel around it.
- **Operating cost:** machine + server running 24/7 isn't free — review later.

---

## 8. Open Decisions (later)

- Add cornering/track variety (skill ceiling) after straight race is solid.
- "boost" keyword with longer cooldown for a strategic layer.
- Persistence: leaderboards / recurring usernames across rounds.
- Monetization (only after confirming platform policy).

---

## 9. Competition & Retention

The point: give viewers reasons to come back on **multiple time scales** so there's
always something to chase on a 24/7 stream.

### Core (build first)
- **Persistent identity + leaderboards.** Username carries stats across rounds:
  wins, win rate, races entered, best times. On-screen **All-Time + Today** boards.
  This is the single biggest retention driver — turns chaos into a ladder.
- **Weekly/monthly seasons.** Leaderboard resets each season so newcomers always
  have a real shot and veterans can't sit on an unbeatable lead. A deadline
  ("Season ends Sunday") pulls people back. Crown a champion each season.

### Layer in later
- **Tiered ranks** (Bronze → Silver → Gold) based on performance; rank shown next
  to the car. Climbing feels good even when you're not #1.
- **Streaks & dailies** — "win 3 in a row," "first win of the day = bonus,"
  "race once a day for 7 days." Streaks are sticky; people return to protect them.
- **Scheduled events** — a daily "Tournament Hour" bracket of the day's top racers.
  Appointment viewing gives a reason to show up *at a time*, not just whenever.

---

## 10. Levels & Perks (cosmetics-first)

⚠️ **Core rule: any newcomer must still be able to win any given race.**
Permanent stat boosts for high levels = veterans always win = newcomers never
return. That kills the retention goal. So perks reward *without* breaking fairness.

**Decision: launch with cosmetic-only perks.** All progression risk-free for
balance; tactical/structural perks are deferred until races feel right.

### Phase 1 — Cosmetic perks (build this)
Unlocked by level, pure status, zero balance impact, all visible to chat:
- Car colors / skins
- Flame or particle trails
- Crown / badge / emote on the username label
- Animated finish-line effects
- Level number shown next to the car

This alone is a strong motivator — the whole chat sees your level and cosmetics,
so grinding levels has visible payoff without touching race fairness.

### Phase 2 — Opt-in tactical perks (later, optional)
A boost the player *chooses* to use — e.g. once-per-race nitro that needs good
timing, or a strong boost with a tradeoff (bigger push, longer post-cooldown).
Skill still decides the winner; higher level might grant a *slightly* better boost
or one extra charge — small enough a sharp newcomer can still win.

### Phase 3 — Structural tiers (later, optional)
Rank brackets (Bronze/Silver/Gold) so beginners mostly race beginners. Leveling
moves you *up* into tougher competition instead of stomping the low end.

### XP sources (suggested)
Racing at all (small), finishing (small), winning (large), daily first race (bonus),
streaks (bonus). XP → levels → cosmetic unlocks.

---

## 11. Tracks & Camera

### Multiple tracks (anti-staleness)
Variety is a retention lever — keeps the stream from going stale. Tracks vary by:
- **Length = words to finish.** With the type-the-word core (§3), track length is
  really "how many correct words to cross the line." A short sprint ≈ 4–5 words
  (~20s); a longer grind ≈ 10–12 words (~60–90s). Length is the main pacing dial.
- **Theme** — neon city, desert, space, etc. (mostly cosmetic, keeps screen fresh).
  Theme can also flavor the **word pool** (space track → "ORBIT, NOVA, COMET").
- **Layout** — only once turns are added later; straight-race MVP uses length + theme.

### Track definition format (the M4 artifact)
Tracks are **data, not code** — one file per track so adding one is cheap. Shape:
```json
{
  "id": "neon-sprint",
  "name": "Neon Sprint",
  "theme": "neon-city",
  "background": "assets/tracks/neon.png",
  "music": "assets/audio/neon-loop.ogg",
  "wordsToFinish": 5,
  "wordPool": ["BLAZE", "NITRO", "TURBO", "DRIFT", "APEX"],
  "wordLength": [3, 6]
}
```
- Game logic stays **track-agnostic**: it only reads `wordsToFinish` for win detection
  and pulls from `wordPool`. The renderer reads `theme/background/music` to draw it.
- `wordPool` per track keeps the shared race-word list (§3) on-theme and fresh.

### Track selection = an engagement beat
- **Default: chat votes** during the lobby ("type 1, 2, or 3 for next track"). Makes
  track choice a reason to be present *between* races, adds ownership. A lobby join
  message can double as a vote (§2).
- **Resolution:** most votes wins; **tie → random among the tied** (keeps it fresh).
  One vote per user per lobby (later votes overwrite, not stack).
- **Fallback: auto-rotation** through the track list if a vote is ever too slow or
  turnout is near-zero (e.g. quiet hours) — the stream never stalls waiting on a vote.

### Camera — "whole race always on screen"
Tension: in a free-for-all, cars spread out, so a follow-cam must pick what to
follow — leader vs pack — and the other end goes off-screen.

**Phase 1 (build this): one-screen tracks.**
Keep tracks short enough to fit the whole length on screen. No camera movement,
every car visible the entire race. Zero camera tech; variety comes from theme +
small length tweaks. "Whole race on screen" is true for free from day one.

**Phase 2 (polish, later): dynamic rubber-band camera.**
View auto-zooms/pans to frame *all* active cars at once — zoomed out when the
field is spread, zoomed in for a tight finish. Gives the cinematic always-following
feel and unlocks longer, more dramatic tracks. Added after the basics are solid.

### Build-order impact
- Ship the **track definition format** above (one data file per track) so adding
  tracks is cheap — this is the M4 deliverable.
- Renderer reads the active track + draws it; game logic stays track-agnostic (just
  uses `wordsToFinish` for win detection).
- **Rendering the shared word list (avoids 20 cars of clutter):** show the race's
  word list **once, prominently** (it's the same list for everyone — §3). A car's
  **position = how many words it has completed**, so you don't need to label each of
  20 cars with its current word. Read the list, type your next word, watch your car
  move. Clean at 20 cars, and the list itself becomes a focal point on screen.

---

*MVP goal: ship the straight drag race, prove the chat-to-game pipeline, then iterate.
Start with multiple one-screen tracks (theme + length variety) and chat track-voting;
add leaderboards + seasons early (cheap, huge retention); layer cosmetic levels on
top once people are showing up. Rubber-band camera, tactical/structural perks, and
turns all come after that.*
