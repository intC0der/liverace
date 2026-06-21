/**
 * M2 — core game logic. Transport-agnostic and Node/browser-safe (no DOM, no timers):
 * it just consumes InputEvents and exposes state. The renderer (M3) draws this; the
 * server (M8) will own an instance authoritatively. Plan §2 (round loop) and §3 (skill).
 */

export const RoundState = { LOBBY: 'lobby', RACE: 'race', RESULTS: 'results' };

export class Race {
  /**
   * @param {object} opts
   * @param {string[]} opts.words           shared race sequence (uppercase), length = wordsToFinish
   * @param {number}   opts.wordsToFinish   words to cross the line (track length, §11)
   * @param {number}   [opts.cooldownFloorMs=300]  anti-spam floor (§3); applies to EVERY
   *                                          accepted attempt, right or wrong — this is what
   *                                          makes blind brute-forcing the word infeasible.
   */
  /**
   * @param {number} [opts.catchupStrength=0]  rubber-band (§3 fairness). 0 = off (pure
   *   throughput). >0: a correct word advances a trailing car further, scaled by how far
   *   behind the leader it is — keeps races close so slower typists keep a real shot,
   *   without permanent boosts (§10). Tuned empirically in the sim.
   */
  constructor({ words, wordsToFinish, cooldownFloorMs = 300, catchupStrength = 0 }) {
    this.words = words;
    this.wordsToFinish = wordsToFinish;
    this.cooldownFloorMs = cooldownFloorMs;
    this.catchupStrength = catchupStrength;
    this.trackLength = wordsToFinish;   // distance units; base step per word = 1
    this.state = RoundState.LOBBY;
    /** @type {Map<string, any>} */
    this.players = new Map();
    this.startTime = 0;
    this.winnerId = null;
    this.winnerTime = null;
    this.finishOrder = [];
  }

  /** Seat a racer (capped externally at 20 per round, §2). @returns {boolean} seated */
  addRacer(userId, username) {
    if (this.players.has(userId)) return false;
    this.players.set(userId, {
      userId, username,
      progress: 0,          // # correct words (also indexes the next word to type)
      position: 0,          // continuous distance along the track (catch-up scales steps)
      lastAcceptedAt: -Infinity,
      attempts: 0,
      correct: 0,
      finished: false,
      finishTime: null,
    });
    return true;
  }

  start(now = 0) {
    this.state = RoundState.RACE;
    this.startTime = now;
  }

  /** The word this player must type next, or null if they're done / not seated. */
  currentWordFor(userId) {
    const p = this.players.get(userId);
    if (!p || p.finished) return null;
    return this.words[Math.min(p.progress, this.words.length - 1)];
  }

  _leaderPosition() {
    let max = 0;
    for (const p of this.players.values()) if (p.position > max) max = p.position;
    return max;
  }

  isFinishedFor(userId) {
    const p = this.players.get(userId);
    return !p || p.finished;
  }

  get finished() { return this.winnerId !== null; }
  get winner() { return this.winnerId ? this.players.get(this.winnerId) : null; }

  /**
   * Process one input. The skill mechanic lives here (§3):
   *  - reject anything inside the cooldown floor (anti-spam; metronome bots gain nothing)
   *  - an accepted attempt only advances if the text matches the expected word
   *  - wrong attempts still consume the cooldown window → accuracy matters, brute-force dies
   * @param {{userId:string, text:string, timestamp:number}} ev
   * @returns {{accepted?:boolean, advanced?:boolean, finished?:boolean, rejected?:string, reason?:string}}
   */
  handleInput({ userId, text, timestamp }) {
    if (this.state !== RoundState.RACE) return { rejected: 'not-racing' };
    const p = this.players.get(userId);
    if (!p) return { rejected: 'not-seated' };
    if (p.finished) return { rejected: 'already-finished' };
    if (timestamp - p.lastAcceptedAt < this.cooldownFloorMs) return { rejected: 'cooldown' };

    p.lastAcceptedAt = timestamp;
    p.attempts++;

    const expected = this.words[p.progress];
    const got = (text ?? '').trim().toUpperCase();
    if (got !== expected) return { accepted: true, advanced: false, reason: 'wrong-word' };

    p.correct++;
    p.progress++;
    // A correct word advances a base step of 1, boosted if trailing the leader (catch-up).
    const behind = Math.max(0, this._leaderPosition() - p.position);
    const mult = 1 + this.catchupStrength * (behind / this.trackLength);
    p.position += mult;

    if (p.position >= this.trackLength - 1e-9) {
      p.finished = true;
      p.finishTime = timestamp;
      this.finishOrder.push(userId);
      if (this.winnerId === null) {
        this.winnerId = userId;
        this.winnerTime = timestamp;
        this.state = RoundState.RESULTS;
      }
    }
    return { accepted: true, advanced: true, finished: p.finished };
  }

  /** Players ranked: finishers by time, then by progress. Drives the on-screen order. */
  standings() {
    return [...this.players.values()].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.position - a.position;
    });
  }
}
