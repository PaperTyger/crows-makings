// The clock of the piece, with no drawing in it. Pitch only moves while nobody
// is looking: away-time is the only time there is.
// Each wait is longer than the last, and the ninth is about the real one.
(function (root) {
  const MIN = 60, HOUR = 3600, DAY = 86400;
  const WAITS = [12, 60, 5 * MIN, 30 * MIN, 3 * HOUR, DAY, 7 * DAY, 30 * DAY, 8 * 365 * DAY];
  const waitFor = n => WAITS[Math.min(n, WAITS.length - 1)];      // n = drops already fallen

  const fresh = now => ({ fallen: 0, hung: 0, lastFall: null, seenAt: now });

  // Someone was away from s.seenAt until now. Returns the new state and how many fell.
  function away(s, now) {
    let left = Math.max(0, (now - s.seenAt) / 1000), clock = s.seenAt;
    let { fallen, hung, lastFall } = s, missed = 0;
    while (left > 0) {
      const need = waitFor(fallen) - hung;
      if (left < need) { hung += left; break; }
      left -= need; clock += need * 1000;
      fallen++; missed++; hung = 0; lastFall = clock;
    }
    return { state: { fallen, hung, lastFall, seenAt: now }, missed };
  }
  const watched = (s, now) => ({ ...s, seenAt: now });            // looking changes nothing else
  const ripeness = s => s.hung / waitFor(s.fallen);               // 0 a stub, 1 gone
  const api = { WAITS, waitFor, fresh, away, watched, ripeness };
  if (typeof module !== 'undefined') module.exports = api; else root.Pitch = api;
})(typeof window !== 'undefined' ? window : globalThis);
