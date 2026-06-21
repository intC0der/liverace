# Server (Phase B / M8 — placeholder)

The .NET + SignalR backend lands here in Phase B. Until then, the game runs
**client-side** in `/renderer` against mock input (game-first development, plan §6).

When built, this becomes authoritative game state pushed to the renderer over SignalR,
plus the Twitch chat reader (M9). Keep the game core in `/renderer/src/core` transport-
agnostic so moving authority here is wiring, not a rewrite.
