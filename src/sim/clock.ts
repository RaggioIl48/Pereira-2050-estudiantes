import { TICKS_PER_MINUTE } from "./constants";

/** Tick 0 is day 1 at 06:00; the day changes at midnight. */
export function getClock(tick: number): { day: number; hour: number; minute: number; minuteOfDay: number } {
  const minutes = Math.floor(tick / TICKS_PER_MINUTE) + 6 * 60;
  const minuteOfDay = minutes % 1440;
  return { day: Math.floor(minutes / 1440) + 1, hour: Math.floor(minuteOfDay / 60), minute: minuteOfDay % 60, minuteOfDay };
}
