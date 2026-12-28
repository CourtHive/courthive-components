/**
 * Schedule Page — the venue's wall clock, `HH:MM` (24h).
 *
 * Scheduled times are venue-local wall-clock strings, so "has this time passed?" has to be asked of the
 * venue's clock, not the viewer's. `timeZone` is an IANA zone (a tournament's `localTimeZone`); without one,
 * or with one the runtime does not know, the viewer's own clock is used.
 */
export function venueClockHHMM(timeZone?: string, now: Date = new Date()): string {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      }).formatToParts(now);
      const hour = parts.find((part) => part.type === 'hour')?.value;
      const minute = parts.find((part) => part.type === 'minute')?.value;
      if (hour && minute) return `${hour}:${minute}`;
    } catch {
      // an unknown zone falls through to the viewer's clock
    }
  }
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
