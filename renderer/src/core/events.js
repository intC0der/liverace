/**
 * The single input event shape the game consumes. The game does not care whether
 * these come from the mock generator (Phase A) or real Twitch chat (Phase B) — see
 * plan §4/§5. `text` is what the viewer typed (the mechanic needs the content, §3).
 *
 * @typedef {Object} InputEvent
 * @property {string} userId     stable per-viewer id
 * @property {string} username   display label (sanitized before render — M6b)
 * @property {string} text       the chat message / word typed
 * @property {number} timestamp  ms; monotonic within a source
 */

/** @returns {InputEvent} */
export function makeInputEvent(userId, username, text, timestamp) {
  return { userId, username, text, timestamp };
}
