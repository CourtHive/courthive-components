/**
 * Schedule Page — the venue's wall clock, `HH:MM` (24h).
 *
 * Scheduled times are venue-local wall-clock strings, so "has this time passed?" has to be asked of the
 * venue's clock, not the viewer's. `timeZone` is an IANA zone (a tournament's `localTimeZone`); without one,
 * or with one the runtime does not know, the viewer's own clock is used.
 */
export declare function venueClockHHMM(timeZone?: string, now?: Date): string;
