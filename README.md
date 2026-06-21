# Chat Racer

A live racing game where livestream chat viewers control cars by typing. See
[`CHAT_RACER_PLAN.md`](./CHAT_RACER_PLAN.md) for the full design.

## Layout

```
/renderer   Phaser/JS game + framework-agnostic game core (runs client-side in Phase A)
  /src
    /core   game logic (transport-agnostic, browser- and Node-safe)
    /mock   mock input source + adversarial typer profiles (M1)
    /sim    headless simulation harness — validates the skill mechanic
/server     .NET + SignalR backend (added in Phase B / M8 — placeholder for now)
```

## What's built so far (M0–M2)

- **M0** — repo scaffold, `.gitignore`, secrets handling (`appsettings.example.json`).
- **M1** — mock input source emitting `{ userId, username, text, timestamp }` events,
  with **adversarial typers** (fast / avg / slow humans, a blind spam-bot, a vision-bot).
- **M2** — the **type-the-word** game core: word matching, anti-spam cooldown floor,
  per-player progress, winner detection, round states.

## Run the simulation

The sim runs thousands of races headlessly and reports the **win distribution** by
typer profile — this is the Phase-A gate from plan §3: it tells us whether the
mechanic is fair (newcomers can win) and bot-resistant (blind spam gets nowhere).

```bash
cd renderer
node src/sim/simulate.js          # default 2000 races per scenario
node src/sim/simulate.js 5000     # more races
```

No dependencies required — pure Node (ESM).
