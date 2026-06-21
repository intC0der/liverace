/**
 * Track data (plan §11). Tracks are DATA, not code — adding one is just another entry.
 * Game logic only reads `wordsToFinish` (win detection) and the race word sequence.
 *
 * Bot-resistance note (discovered while building, see plan §3): `wordPool` must be
 * MUCH larger than `wordsToFinish`. The on-screen word is unpredictable from a big
 * pool, so a non-vision bot can't brute-force it through the cooldown floor — it would
 * average ~poolSize/2 guesses per word at one guess per floor window. Keep pools 30+.
 */

const NEON_POOL = [
  'BLAZE', 'NITRO', 'TURBO', 'DRIFT', 'APEX', 'PULSE', 'VOLT', 'LASER', 'CHROME', 'RIVET',
  'FLUX', 'NOVA', 'GLOW', 'SURGE', 'VAPOR', 'RUSH', 'DASH', 'BOLT', 'HYPER', 'NEON',
  'CYBER', 'GRID', 'WIRE', 'SPARK', 'FLARE', 'RACER', 'SHIFT', 'GEAR', 'CLUTCH', 'BOOST',
  'REDLINE', 'TORQUE', 'PISTON', 'SLICK', 'GRIP', 'LAUNCH', 'STAGE', 'SURGE', 'IGNITE', 'AMP',
];

const DESERT_POOL = [
  'DUNE', 'SAND', 'CACTUS', 'MESA', 'CANYON', 'HEAT', 'MIRAGE', 'OASIS', 'DUST', 'RIDGE',
  'GULCH', 'BUTTE', 'SCORCH', 'ARID', 'NOMAD', 'COYOTE', 'SADDLE', 'SPUR', 'GRIT', 'BLAZE',
  'EMBER', 'ROAM', 'TRAIL', 'BRONCO', 'RATTLE', 'VISTA', 'BOULDER', 'CACTI', 'PLATEAU', 'WIND',
];

const SPACE_POOL = [
  'ORBIT', 'NOVA', 'COMET', 'QUASAR', 'NEBULA', 'PULSAR', 'METEOR', 'COSMOS', 'GALAXY', 'PHOTON',
  'WARP', 'THRUST', 'IGNITE', 'BOOSTER', 'STELLAR', 'VOID', 'PLASMA', 'GRAVITY', 'LUNAR', 'SOLAR',
  'ROCKET', 'ASTEROID', 'CRATER', 'BEACON', 'DRIFT', 'VECTOR', 'APOGEE', 'ECLIPSE', 'FUSION', 'ZENITH',
];

export const TRACKS = {
  'neon-sprint': {
    id: 'neon-sprint', name: 'Neon Sprint', theme: 'neon-city',
    background: 'assets/tracks/neon.png', music: 'assets/audio/neon-loop.ogg',
    wordsToFinish: 5, wordPool: NEON_POOL,
  },
  'desert-dash': {
    id: 'desert-dash', name: 'Desert Dash', theme: 'desert',
    background: 'assets/tracks/desert.png', music: 'assets/audio/desert-loop.ogg',
    wordsToFinish: 4, wordPool: DESERT_POOL,
  },
  'deep-space': {
    id: 'deep-space', name: 'Deep Space', theme: 'space',
    background: 'assets/tracks/space.png', music: 'assets/audio/space-loop.ogg',
    wordsToFinish: 8, wordPool: SPACE_POOL,
  },
};

/**
 * Build the shared word sequence for one race: sample `wordsToFinish` distinct words
 * from the track pool, in random order. Everyone races this same list (plan §3).
 * @param {object} track
 * @param {() => number} rng  0..1 random source (seedable for reproducible sims)
 * @returns {string[]}
 */
export function pickRaceWords(track, rng) {
  const pool = [...track.wordPool];
  const out = [];
  for (let i = 0; i < track.wordsToFinish && pool.length; i++) {
    const idx = Math.floor(rng() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out; // already uppercase
}
