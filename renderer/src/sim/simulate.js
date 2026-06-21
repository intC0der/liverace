/**
 * The Phase-A gate (plan §3). Runs many races and reports the WIN DISTRIBUTION by typer
 * profile, answering the two questions the design left open:
 *   1. Fairness (§10): can slower/newcomer typists win at all, or does the fastest win
 *      EVERY race (= determinism = retention killer)?
 *   2. Bot-resistance (§3): does the blind spam-bot get nowhere? Does a vision-bot win?
 *
 * Usage:  node src/sim/simulate.js [racesPerScenario]
 */
import { runRace } from './runRace.js';
import { TRACKS } from '../core/words.js';
import { PROFILES } from '../mock/typers.js';

const N = Number(process.argv[2] ?? 2000);
const track = TRACKS['neon-sprint'];
const cooldownFloorMs = 300;
const catchupStrength = 4;   // tuned in the catch-up sweep below: fair + bot-resistant

function runScenario(label, roster) {
  const wins = new Map(roster.map((r) => [r.userId, 0]));
  const finishes = new Map(roster.map((r) => [r.userId, 0]));
  let durSum = 0, decided = 0;

  for (let i = 0; i < N; i++) {
    const res = runRace({ roster, track, cooldownFloorMs, catchupStrength, seed: 7000 + i });
    if (res.winner) {
      wins.set(res.winner.userId, wins.get(res.winner.userId) + 1);
      durSum += res.durationMs;
      decided++;
    }
    for (const s of res.standings) {
      if (s.finished) finishes.set(s.userId, finishes.get(s.userId) + 1);
    }
  }

  console.log(`\n${label}`);
  console.log('-'.repeat(label.length));
  console.log(
    `${'profile'.padEnd(12)}${'wins'.padStart(7)}${'win%'.padStart(8)}${'finished%'.padStart(12)}`
  );
  for (const r of roster) {
    const p = PROFILES[r.profile];
    const w = wins.get(r.userId);
    const f = finishes.get(r.userId);
    console.log(
      p.name.padEnd(12) +
      String(w).padStart(7) +
      `${((w / N) * 100).toFixed(1)}%`.padStart(8) +
      `${((f / N) * 100).toFixed(1)}%`.padStart(12)
    );
  }
  const undecided = N - decided;
  console.log(
    `\n  decided ${decided}/${N}` +
    (undecided ? ` (${undecided} hit time limit)` : '') +
    `  ·  avg winning time ${(durSum / Math.max(decided, 1) / 1000).toFixed(1)}s`
  );
}

console.log(`Chat Racer — skill-mechanic simulation`);
console.log(`track: ${track.name} (${track.wordsToFinish} words, pool ${track.wordPool.length})  ·  floor ${cooldownFloorMs}ms  ·  catch-up k=${catchupStrength}  ·  ${N} races/scenario`);

// Scenario 1: a realistic human field + one blind spam-bot.
runScenario('Scenario A — human field + blind spam-bot', [
  { userId: 'u1', profile: 'fast' },
  { userId: 'u2', profile: 'avg' },
  { userId: 'u3', profile: 'avg' },
  { userId: 'u4', profile: 'slow' },
  { userId: 'u5', profile: 'blindBot' },
]);

// Scenario 2: drop in a screen-reading vision bot — does it dominate?
runScenario('Scenario B — human field + VISION bot (reads the screen)', [
  { userId: 'u1', profile: 'fast' },
  { userId: 'u2', profile: 'avg' },
  { userId: 'u3', profile: 'slow' },
  { userId: 'u4', profile: 'visionBot' },
]);

// Floor sweep: does raising the anti-spam floor fix fairness, or just trade speed for luck?
function sweepFloor(roster, floors) {
  console.log('\nCooldown-floor sweep (one of each) — win% by profile');
  const names = roster.map((r) => PROFILES[r.profile].name);
  console.log('floor'.padEnd(8) + names.map((n) => n.padStart(11)).join(''));
  for (const floor of floors) {
    const wins = new Map(roster.map((r) => [r.userId, 0]));
    for (let i = 0; i < N; i++) {
      const res = runRace({ roster, track, cooldownFloorMs: floor, seed: 7000 + i });
      if (res.winner) wins.set(res.winner.userId, wins.get(res.winner.userId) + 1);
    }
    console.log(
      `${floor}ms`.padEnd(8) +
      roster.map((r) => `${((wins.get(r.userId) / N) * 100).toFixed(1)}%`.padStart(11)).join('')
    );
  }
}
sweepFloor(
  [
    { userId: 'u1', profile: 'fast' },
    { userId: 'u2', profile: 'avg' },
    { userId: 'u3', profile: 'slow' },
    { userId: 'u4', profile: 'blindBot' },
  ],
  [300, 600, 900, 1200, 1600]
);

// Catch-up sweep: does rubber-banding decouple winning from raw WPM and let slower
// typists win, without collapsing into luck?
function sweepCatchup(roster, strengths) {
  console.log('\nCatch-up sweep (one of each, floor 300ms) — win% by profile');
  const names = roster.map((r) => PROFILES[r.profile].name);
  console.log('catchup'.padEnd(9) + names.map((n) => n.padStart(11)).join(''));
  for (const k of strengths) {
    const wins = new Map(roster.map((r) => [r.userId, 0]));
    for (let i = 0; i < N; i++) {
      const res = runRace({ roster, track, cooldownFloorMs: 300, catchupStrength: k, seed: 7000 + i });
      if (res.winner) wins.set(res.winner.userId, wins.get(res.winner.userId) + 1);
    }
    console.log(
      `k=${k}`.padEnd(9) +
      roster.map((r) => `${((wins.get(r.userId) / N) * 100).toFixed(1)}%`.padStart(11)).join('')
    );
  }
}
sweepCatchup(
  [
    { userId: 'u1', profile: 'fast' },
    { userId: 'u2', profile: 'avg' },
    { userId: 'u3', profile: 'slow' },
    { userId: 'u4', profile: 'blindBot' },
  ],
  [0, 1, 2, 4, 8]
);

console.log('\nReading the result:');
console.log('  • blindBot finished% ≈ 0  → spam/metronome bots gain no edge (good).');
console.log('  • slow/avg win% > 0        → newcomers can win any race (§10 fairness, good).');
console.log('  • fast win% not ≈ 100      → not deterministic (good).');
console.log('  • visionBot dominates      → expected; in attended Phase 1 the defense is');
console.log('    moderation/bans; longer term, larger/dynamic word pools raise its cost.');
