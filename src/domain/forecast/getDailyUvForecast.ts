import { getLocalDateKey } from '../daylight/getDaylightEvents';
import { createDateInTimeZone } from '../time/zonedDateTime';
import type { ForecastHour } from './forecastTypes';

export type DailyUvHour = { start: number; end: number; sourceTime: number; uv: number };

// Resolve calendar midnights in the selected zone, including 23/25-hour DST days.
export function getForecastDayRange(now: number, timezone: string, offset: number) {
  if (!Number.isFinite(now) || !Number.isInteger(offset)) throw new RangeError('Invalid forecast day selection.');
  const today = getLocalDateKey(now, timezone);
  const [year, month, day] = today.split('-').map(Number);
  const midnight = (dayOffset: number) => {
    const calendar = new Date(Date.UTC(year, month - 1, day + dayOffset));
    return createDateInTimeZone({
      year: calendar.getUTCFullYear(), month: calendar.getUTCMonth() + 1,
      day: calendar.getUTCDate(), hour: 0, minute: 0,
    }, timezone).getTime() / 1000;
  };
  const start = midnight(offset);
  return { start, end: midnight(offset + 1), date: getLocalDateKey(start, timezone) };
}

export function getDailyUvForecast(
  hours: readonly ForecastHour[], now: number, timezone: string, offset: 0 | 1,
) {
  const range = getForecastDayRange(now, timezone, offset);
  const intervals: DailyUvHour[] = hours.flatMap((hour) => {
    const uv = hour.hourlyUv;
    if (!Number.isFinite(hour.time) || uv === undefined || !Number.isFinite(uv) || uv < 0 ||
        hour.time <= range.start || hour.time - 3600 >= range.end) return [];
    return [{ start: Math.max(range.start, hour.time - 3600), end: Math.min(range.end, hour.time), sourceTime: hour.time, uv }];
  }).sort((left, right) => left.start - right.start);
  const peakUv = intervals.length ? Math.max(...intervals.map(({ uv }) => uv)) : null;
  // Count coverage as a union so duplicate/overlapping source records cannot overstate it.
  let coveredSeconds = 0;
  let coveredEnd = range.start;
  for (const interval of intervals) {
    coveredSeconds += Math.max(0, interval.end - Math.max(interval.start, coveredEnd));
    coveredEnd = Math.max(coveredEnd, interval.end);
  }
  const peakHours = intervals.filter(({ uv }) => uv === peakUv);
  const peakWindows: { start: number; end: number }[] = [];
  for (const hour of peakHours) {
    const previous = peakWindows.at(-1);
    if (previous && hour.start <= previous.end) previous.end = Math.max(previous.end, hour.end);
    else peakWindows.push({ start: hour.start, end: hour.end });
  }
  return { ...range, intervals, peakUv,
    peakWindows, coveredSeconds,
    complete: coveredSeconds === range.end - range.start,
  };
}
