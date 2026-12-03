import definitions from './dailyUvGroups.json';
import type { getDailyUvForecast } from './getDailyUvForecast';
import type { DaylightEvents } from '../daylight/daylightTypes';

type DailyUvForecast = ReturnType<typeof getDailyUvForecast>;
export type DailyUvRange = 'full-day' | 'remaining-day';

export type DailyUvGroup = {
  key: string;
  label: string;
  coveredHours: number;
  averageUv: number;
  minimumUv: number;
  maximumUv: number;
  timeRanges: { start: number; end: number }[];
  displayRange: { minimum: number; maximum: number };
  uvChange: { start: number; end: number };
};

export type DailyUvGroupsSummary = {
  groups: DailyUvGroup[];
  coveredHours: number;
  daylightHours: number;
  status: 'available' | 'no-daylight' | 'no-positive-uv' | 'daylight-unavailable' | 'insufficient-uv-hours';
};

if (definitions.schemaVersion !== 1 || definitions.groupCount !== 4 ||
    definitions.intensityBands.length !== definitions.groupCount ||
    definitions.intensityBands.at(-1)?.maximumPeakShare !== 1 ||
    definitions.intensityBands.some((band, index) => !band.key.trim() || !band.label.trim() ||
      !Number.isFinite(band.maximumPeakShare) || band.maximumPeakShare <= 0 || band.maximumPeakShare > 1 ||
      (index > 0 && band.maximumPeakShare <= definitions.intensityBands[index - 1].maximumPeakShare))) {
  throw new Error('Invalid daily UV group definitions.');
}

type Interval = { uv: number; durationHours: number; start: number; end: number };

export function getDailyUvGroups(
  daily: DailyUvForecast,
  daylight: readonly DaylightEvents[],
  range: DailyUvRange,
  now: number,
): DailyUvGroupsSummary {
  const events = daylight.find(({ date }) => date === daily.date);
  if (events?.sunrise == null || events.sunset == null) {
    return { groups: [], coveredHours: 0, daylightHours: 0, status: 'daylight-unavailable' };
  }

  const start = Math.max(daily.start, events.sunrise, range === 'remaining-day' ? now : daily.start);
  const end = Math.min(daily.end, events.sunset);
  if (start >= end) return { groups: [], coveredHours: 0, daylightHours: 0, status: 'no-daylight' };

  const daylightIntervals: Interval[] = daily.intervals.flatMap((hour) => {
    const intervalStart = Math.max(start, hour.start);
    const intervalEnd = Math.min(end, hour.end);
    if (intervalStart >= intervalEnd) return [];
    return [{ uv: hour.uv, durationHours: (intervalEnd - intervalStart) / 3600,
      start: intervalStart, end: intervalEnd }];
  });
  const coveredHours = daylightIntervals.reduce((sum, interval) => sum + interval.durationHours, 0);
  const positiveIntervals = daylightIntervals.filter(({ uv }) => uv > 0);
  if (positiveIntervals.length === 0) {
    return { groups: [], coveredHours, daylightHours: (end - start) / 3600, status: 'no-positive-uv' };
  }
  if (positiveIntervals.length < definitions.groupCount) {
    return { groups: [], coveredHours, daylightHours: (end - start) / 3600, status: 'insufficient-uv-hours' };
  }

  const boundaries = findNaturalGroupBoundaries(positiveIntervals, definitions.groupCount);
  const peakUv = Math.max(...positiveIntervals.map(({ uv }) => uv));
  const groups = boundaries.map(([from, to], index) => {
    const groupIntervals = positiveIntervals.slice(from, to);
    const groupHours = groupIntervals.reduce((sum, interval) => sum + interval.durationHours, 0);
    const uvHours = groupIntervals.reduce((sum, interval) => sum + interval.uv * interval.durationHours, 0);
    const averageUv = uvHours / groupHours;
    const peakShare = averageUv / peakUv;
    const intensity = definitions.intensityBands.find((band) => peakShare <= band.maximumPeakShare) ??
      definitions.intensityBands.at(-1)!;
    // Include the label at the starting boundary in the displayed span.
    // Grouping and duration-weighted statistics still use only in-group hours.
    const boundaryUv = daily.intervals.find((hour) => hour.end === groupIntervals[0].start)?.uv;
    const displayValues = groupIntervals.map(({ uv }) => uv);
    if (boundaryUv !== undefined) displayValues.push(boundaryUv);
    return {
      key: `uv-group-${index + 1}`,
      label: intensity.label,
      coveredHours: groupHours,
      averageUv,
      displayRange: { minimum: Math.min(...displayValues), maximum: Math.max(...displayValues) },
      uvChange: { start: boundaryUv ?? groupIntervals[0].uv, end: groupIntervals.at(-1)!.uv },
      minimumUv: Math.min(...groupIntervals.map(({ uv }) => uv)),
      maximumUv: Math.max(...groupIntervals.map(({ uv }) => uv)),
      timeRanges: mergeTimeRanges(groupIntervals.map(({ start, end }) => ({ start, end }))),
    };
  });

  return { groups, coveredHours, daylightHours: (end - start) / 3600, status: 'available' };
}

function findNaturalGroupBoundaries(intervals: readonly Interval[], groupCount: number) {
  const count = intervals.length;
  const weight = [0];
  const weightedUv = [0];
  const weightedUvSquared = [0];
  for (const interval of intervals) {
    weight.push(weight.at(-1)! + interval.durationHours);
    weightedUv.push(weightedUv.at(-1)! + interval.durationHours * interval.uv);
    weightedUvSquared.push(weightedUvSquared.at(-1)! + interval.durationHours * interval.uv ** 2);
  }

  const segmentCost = (from: number, to: number) => {
    const hours = weight[to] - weight[from];
    const sum = weightedUv[to] - weightedUv[from];
    const sumSquared = weightedUvSquared[to] - weightedUvSquared[from];
    return Math.max(0, sumSquared - sum ** 2 / hours);
  };

  const costs = Array.from({ length: groupCount + 1 }, () => Array(count + 1).fill(Infinity));
  const previous = Array.from({ length: groupCount + 1 }, () => Array(count + 1).fill(-1));
  costs[0][0] = 0;
  for (let groups = 1; groups <= groupCount; groups += 1) {
    for (let to = groups; to <= count - (groupCount - groups); to += 1) {
      for (let from = groups - 1; from < to; from += 1) {
        const cost = costs[groups - 1][from] + segmentCost(from, to);
        if (cost < costs[groups][to]) {
          costs[groups][to] = cost;
          previous[groups][to] = from;
        }
      }
    }
  }

  const boundaries: [number, number][] = [];
  let to = count;
  for (let groups = groupCount; groups > 0; groups -= 1) {
    const from = previous[groups][to];
    boundaries.unshift([from, to]);
    to = from;
  }
  return boundaries;
}

function mergeTimeRanges(ranges: { start: number; end: number }[]) {
  const merged: { start: number; end: number }[] = [];
  for (const range of ranges) {
    const previous = merged.at(-1);
    if (previous && range.start <= previous.end + 1e-6) previous.end = Math.max(previous.end, range.end);
    else merged.push({ ...range });
  }
  return merged;
}
