/**
 * Discrete-event virtual clock. Lets a race play out in simulated time (not real time),
 * so thousands of races run in milliseconds. Events are (time, fn); we always run the
 * earliest next. O(n) scan per pop is fine for ~20 racers.
 */
export class Clock {
  constructor() {
    this.now = 0;
    this.queue = [];
  }

  schedule(time, fn) {
    this.queue.push({ time, fn });
  }

  /** Run until the queue drains, `maxTime` is exceeded, or `stop()` returns true. */
  run(maxTime, stop) {
    while (this.queue.length) {
      let earliest = 0;
      for (let i = 1; i < this.queue.length; i++) {
        if (this.queue[i].time < this.queue[earliest].time) earliest = i;
      }
      const ev = this.queue.splice(earliest, 1)[0];
      if (ev.time > maxTime) break;
      this.now = ev.time;
      ev.fn();
      if (stop && stop()) break;
    }
  }
}
