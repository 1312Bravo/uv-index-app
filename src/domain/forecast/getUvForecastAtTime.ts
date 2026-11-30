import type { ForecastHour } from './forecastTypes';

export type UvForecastAtTime = {
  uv: number;
  periodStart: number;
  periodEnd: number;
};

// Provider timestamps end the preceding-hour mean. Assign custom times to
// [start, end), so an exact hour selects the interval beginning at that hour.
export function getUvForecastAtTime(hours: ForecastHour[], time: number): UvForecastAtTime | null {
  const hour = hours.find((entry) => time >= entry.time - 3600 && time < entry.time);
  if (!hour) return null;
  return {
    uv: hour.hourlyUv ?? hour.uv,
    periodStart: hour.time - 3600,
    periodEnd: hour.time,
  };
}
