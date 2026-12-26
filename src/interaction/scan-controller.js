// Runs one scan beam sweep after a query commits or on request (LOG-SCENE-005).
// Reduced motion skips the sweep and marks the found clusters in one step.

import {
  findHollowClusters, NO_SCAN, scanReadoutOf,
} from '../discovery/hollow-clusters.js';
import {
  beamCrosses, pulseAmountAt, sweepAngleAt, SWEEP_SECONDS, SWEEP_START_ANGLE,
} from '../scene/scan-sweep.js';

export class ScanController {
  #books;
  #beam;
  #isMotionReduced;
  #getQueryIds;
  #getCampRadius;
  #onReadout;
  #pending = false;
  #sweep;
  #holdReduced = false;

  constructor({
    books, beam, isMotionReduced, getQueryIds, getCampRadius, onReadout,
  }) {
    this.#books = books;
    this.#beam = beam;
    this.#isMotionReduced = isMotionReduced;
    this.#getQueryIds = getQueryIds;
    this.#getCampRadius = getCampRadius;
    this.#onReadout = onReadout ?? (() => {});
    this.#onReadout(NO_SCAN);
  }

  get isScanning() {
    return Boolean(this.#sweep) || this.#holdReduced;
  }

  // Arms a scan. The sweep starts now if the stacks are still, otherwise
  // after the current layout move settles.
  request({ waitingForSettle = false } = {}) {
    this.#cancelMotion();
    this.#pending = true;
    if (!waitingForSettle) this.startIfReady({ isMoving: false });
  }

  startIfReady({ isMoving }) {
    if (!this.#pending || isMoving) return;
    this.#pending = false;
    this.#begin();
  }

  cancel() {
    this.#pending = false;
    this.#cancelMotion();
    this.#onReadout(NO_SCAN);
  }

  update(seconds) {
    if (this.#holdReduced) return;
    const sweep = this.#sweep;
    if (!sweep) return;
    sweep.elapsed += seconds;
    if (this.#isMotionReduced()) {
      this.#finishReduced(sweep.clusters);
      return;
    }
    const previous = sweep.angle;
    sweep.angle = sweepAngleAt(sweep.elapsed);
    this.#beam.showSweep(sweep.angle);
    for (const cluster of sweep.clusters) {
      if (!sweep.pulsed.has(cluster.bayId) && beamCrosses(previous, sweep.angle, cluster.angle)) {
        sweep.pulsed.add(cluster.bayId);
        sweep.pulses.set(cluster.bayId, 0);
      }
    }
    this.#advancePulses(sweep, seconds);
    if (sweep.elapsed >= SWEEP_SECONDS && sweep.pulses.size === 0) this.#finishSweep(sweep);
  }

  #begin() {
    const clusters = findHollowClusters(this.#books, { queryIds: this.#getQueryIds() });
    this.#beam.setCampRadius(this.#getCampRadius());
    this.#onReadout(scanReadoutOf(clusters));
    if (this.#isMotionReduced()) {
      this.#finishReduced(clusters);
      return;
    }
    this.#sweep = {
      elapsed: 0,
      angle: SWEEP_START_ANGLE,
      clusters,
      pulsed: new Set(),
      pulses: new Map(),
    };
    this.#beam.showSweep(SWEEP_START_ANGLE);
    for (const cluster of clusters) {
      if (Math.abs(cluster.angle - SWEEP_START_ANGLE) < 1e-6) {
        this.#sweep.pulsed.add(cluster.bayId);
        this.#sweep.pulses.set(cluster.bayId, 0);
      }
    }
  }

  #advancePulses(sweep, seconds) {
    const liveIds = [];
    let strongest = 0;
    for (const [bayId, elapsed] of sweep.pulses) {
      const next = elapsed + seconds;
      const amount = pulseAmountAt(next);
      if (amount <= 0) {
        sweep.pulses.delete(bayId);
        continue;
      }
      sweep.pulses.set(bayId, next);
      const cluster = sweep.clusters.find((entry) => entry.bayId === bayId);
      if (cluster) liveIds.push(...cluster.bookIds);
      strongest = Math.max(strongest, amount);
    }
    if (liveIds.length) this.#beam.showPulses(liveIds, strongest);
    else this.#beam.hidePulses();
  }

  #finishReduced(clusters) {
    this.#sweep = undefined;
    this.#beam.hideSweep();
    const bookIds = clusters.flatMap((cluster) => cluster.bookIds);
    if (bookIds.length) {
      this.#holdReduced = true;
      this.#beam.showPulses(bookIds, 1, { reducedMotion: true });
    } else {
      this.#holdReduced = false;
      this.#beam.hide();
    }
  }

  #finishSweep(sweep) {
    this.#sweep = undefined;
    this.#beam.hideSweep();
    this.#beam.hidePulses();
    if (!sweep.clusters.length) this.#beam.hide();
  }

  #cancelMotion() {
    this.#sweep = undefined;
    this.#holdReduced = false;
    this.#beam.hide();
  }
}
