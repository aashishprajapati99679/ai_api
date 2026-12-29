/** Weekday ("Mon"), clock time ("14:30") and date of an instant, as seen in a time zone. */
export function inTimeZone(date: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
    }).formatToParts(date).map((part) => [part.type, part.value]),
  );
  return { day: parts.weekday, time: `${parts.hour}:${parts.minute}`, date: `${parts.year}-${parts.month}-${parts.day}` };
}

export const INTERVIEW_MINUTES = 60;

/** Why this interviewer cannot take an interview starting at `start`, or null when they can. */
export function unavailableReason(
  interviewer: { availableDays: string[]; timeSlots: string[]; maxPerDay: number; timeZone: string },
  booked: Date[],
  start: Date,
): string | null {
  const { availableDays, timeSlots, maxPerDay, timeZone } = interviewer;
  const at = inTimeZone(start, timeZone);
  if (!availableDays.includes(at.day)) return `is not available on ${at.day}`;
  if (!timeSlots.some((slot) => at.time >= slot.slice(0, 5) && at.time < slot.slice(6))) {
    return `is not available at ${at.time} (${timeZone})`;
  }
  if (booked.some((other) => Math.abs(other.getTime() - start.getTime()) < INTERVIEW_MINUTES * 60_000)) {
    return 'already has an interview at that time';
  }
  if (booked.filter((other) => inTimeZone(other, timeZone).date === at.date).length >= maxPerDay) {
    return `already has ${maxPerDay} interviews that day`;
  }
  return null;
}
