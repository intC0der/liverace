/**
 * Wire the mock input source (typers) into the game core (Race) and play one race out
 * on the virtual clock. This is the M1↔M2 integration the real chat reader will later
 * replace at the input boundary only.
 */
import { Race } from '../core/gameLogic.js';
import { PROFILES, scramble } from '../mock/typers.js';
import { makeRng, gaussian } from './rng.js';
import { Clock } from './simClock.js';
import { pickRaceWords } from '../core/words.js';

/**
 * @param {object} opts
 * @param {{userId:string, profile:string}[]} opts.roster
 * @param {object} opts.track
 * @param {number} [opts.cooldownFloorMs=300]
 * @param {number} [opts.maxMs=120000]
 * @param {number} [opts.seed=1]
 */
export function runRace({ roster, track, cooldownFloorMs = 300, catchupStrength = 0, maxMs = 120000, seed = 1 }) {
  const rng = makeRng(seed);
  const words = pickRaceWords(track, rng);
  const race = new Race({ words, wordsToFinish: track.wordsToFinish, cooldownFloorMs, catchupStrength });
  for (const r of roster) {
    const p = PROFILES[r.profile];
    race.addRacer(r.userId, r.username ?? `${p.name}_${r.userId}`);
  }

  const clock = new Clock();
  race.start(0);

  // Schedule a racer's next "typed message" according to their profile's behavior.
  function scheduleNext(r) {
    const p = PROFILES[r.profile];
    let delay, makeText;

    if (p.guesser) {
      // Blind bot: perfect metronome, random pool word, never reads the screen.
      delay = p.intervalMs;
      makeText = () => track.wordPool[Math.floor(rng() * track.wordPool.length)];
    } else {
      // Human / vision bot: read the current word, type it (sometimes with a typo).
      const word = race.currentWordFor(r.userId);
      if (word == null) return;
      const cps = (p.wpm * 5) / 60;                       // chars per second
      const base = p.reactionMs + (word.length / cps) * 1000;
      delay = Math.max(20, gaussian(rng, base, base * p.jitter));
      const typo = rng() < p.typoRate;
      makeText = () => (typo ? scramble(word, rng) : word);
    }

    clock.schedule(clock.now + delay, () => {
      if (race.finished) return;
      race.handleInput({ userId: r.userId, text: makeText(), timestamp: clock.now });
      if (!race.isFinishedFor(r.userId)) scheduleNext(r);
    });
  }

  for (const r of roster) scheduleNext(r);
  clock.run(maxMs, () => race.finished);

  return {
    winner: race.winner,
    words,
    standings: race.standings(),
    durationMs: race.winnerTime ?? maxMs,
    decided: race.finished,
  };
}
