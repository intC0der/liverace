/**
 * M1 — adversarial typer profiles. The mock input source uses these to model who is
 * actually typing, so Phase A is validated against the ENEMY, not idealized input
 * (plan §3 / M1). Each profile produces realistic timing + error behavior.
 *
 * Humans (fast/avg/slow): read the on-screen word, type it with reaction lag, a
 * length-based typing duration, jitter, and an occasional typo.
 * blindBot: spams random pool words on a perfect metronome WITHOUT reading the screen
 *           — the thing the cooldown + content gate is meant to defeat.
 * visionBot: reads the screen and types perfectly, superhuman speed — models the real
 *            bot threat that motivates moderation/bans in attended Phase 1.
 */
export const PROFILES = {
  fast:      { name: 'FastTyper',  wpm: 105, reactionMs: 280, typoRate: 0.03, jitter: 0.18 },
  avg:       { name: 'AvgTyper',   wpm: 65,  reactionMs: 380, typoRate: 0.05, jitter: 0.22 },
  slow:      { name: 'SlowTyper',  wpm: 38,  reactionMs: 520, typoRate: 0.08, jitter: 0.26 },
  blindBot:  { name: 'BlindBot',   guesser: true, intervalMs: 300 },
  visionBot: { name: 'VisionBot',  wpm: 450, reactionMs: 55,  typoRate: 0.0,  jitter: 0.04 },
};

/** Corrupt one character of a word to simulate a typo (produces a non-matching string). */
export function scramble(word, rng) {
  const chars = word.split('');
  const j = Math.floor(rng() * chars.length);
  let c = String.fromCharCode(65 + Math.floor(rng() * 26));
  if (c === chars[j]) c = c === 'Z' ? 'A' : String.fromCharCode(c.charCodeAt(0) + 1);
  chars[j] = c;
  return chars.join('');
}
