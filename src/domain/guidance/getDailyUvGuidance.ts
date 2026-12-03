import definitions from './dailyUvGuidance.json';
import protectionRules from './uvScoutRecommendationRules.json';
import outingMessages from './uvScoutInsight.json';
import { getHourlyUvGuidance } from './getHourlyUvGuidance';
import { getUvProtectionInsight } from './getUvScoutInsight';
import type { ForecastHour } from '../forecast/forecastTypes';
import { getUvCategory } from '../uv/getUvCategory';
import type { DaylightEvents } from '../daylight/daylightTypes';
import type { DailyUvRange } from '../forecast/getDailyUvGroups';
import type { getDailyUvForecast } from '../forecast/getDailyUvForecast';

type Interval = { start: number; end: number; uv: number };
export type DailyUvWindow = { start: number; end: number };
export type DailyUvBriefBullet = { title: string; text: string; explanation?: string };
export type DailyUvGuidance = {
  status: 'available' | 'no-daylight' | 'no-forecast' | 'daylight-unavailable';
  takeaway: string;
  openingBullets: DailyUvBriefBullet[];
  items: { key: string; title: string; text: string; bullets?: string[]; briefBullets?: DailyUvBriefBullet[] }[];
  lowerUvWindows: DailyUvWindow[];
  protectionWindows: DailyUvWindow[];
  peakWindows: DailyUvWindow[];
  incomplete: boolean;
};

const elevatedUv = protectionRules.uvBands.find(({ key }) => key === '3-to-8')!.minimumUvInclusive;
const extraUv = protectionRules.uvBands.find(({ key }) => key === '8-plus')!.minimumUvInclusive;
if (definitions.schemaVersion !== 1 ||
    !Number.isFinite(definitions.minimumTimingWindowMinutes) || definitions.minimumTimingWindowMinutes <= 0 ||
    !Number.isFinite(definitions.minimumTrendChangeUv) || definitions.minimumTrendChangeUv <= 0 ||
    !Number.isInteger(definitions.maximumTrendSegments) || definitions.maximumTrendSegments < 1 ||
    Object.values(definitions.messages).some((text) => !text.trim()) ||
    Object.values(definitions.briefLabels).some((text) => !text.trim()) ||
    Object.values(definitions.briefMessages).some((text) => !text.trim()) ||
    Object.values(definitions.titles).some((text) => !text.trim()) || elevatedUv !== 3 || extraUv !== 8) {
  throw new Error('Invalid daily UV guidance definitions.');
}

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (!(key in values)) throw new Error(`Missing daily guidance field: ${key}`);
    return String(values[key]);
  });
}

// Merge only touching covered intervals; a data gap always breaks a window.
function windows(intervals: readonly Interval[], matches: (uv: number) => boolean): DailyUvWindow[] {
  const result: DailyUvWindow[] = [];
  for (const hour of intervals) {
    if (!matches(hour.uv)) continue;
    const previous = result.at(-1);
    if (previous && Math.abs(previous.end - hour.start) < 1) previous.end = hour.end;
    else result.push({ start: hour.start, end: hour.end });
  }
  return result;
}

function pattern(intervals: readonly Interval[], periods: (windows: DailyUvWindow[]) => string) {
  type Trend = Interval & { endUv: number; direction: number };
  const trends: Trend[] = [];
  const rounded = (uv: number) => Number(uv.toFixed(1));
  for (let index = 1; index < intervals.length; index += 1) {
    const before = intervals[index - 1];
    const hour = intervals[index];
    if (Math.abs(before.end - hour.start) >= 1) continue;
    const difference = rounded(hour.uv) - rounded(before.uv);
    if (Math.abs(difference) + 1e-6 < definitions.minimumTrendChangeUv) continue;
    const direction = Math.sign(difference);
    const previous = trends.at(-1);
    if (previous && previous.direction === direction && previous.end >= before.start) {
      previous.end = hour.end;
      previous.endUv = hour.uv;
    // Trend times follow the mean's label endpoints. Adjacent runs share the
    // turning endpoint rather than both claiming the whole peak interval.
    } else trends.push({ start: before.end, end: hour.end, uv: before.uv, endUv: hour.uv, direction });
  }
  const minimumUv = Math.min(...intervals.map(({ uv }) => uv));
  const peakUv = Math.max(...intervals.map(({ uv }) => uv));
  const one = (text: string, title: string, briefText: string) => ({
    lines: [text], brief: [{ title, text: briefText }],
  });
  if (rounded(minimumUv) === rounded(peakUv)) return one(
    fill(definitions.messages.steady, { uv: peakUv.toFixed(1) }), definitions.briefLabels.steady,
    fill(definitions.briefMessages.steady, { uv: peakUv.toFixed(1) }),
  );
  if (trends.length > definitions.maximumTrendSegments) return one(
    fill(definitions.messages.variable, { minimumUv: minimumUv.toFixed(1), peakUv: peakUv.toFixed(1) }),
    definitions.briefLabels.variable,
    fill(definitions.briefMessages.variable, { minimumUv: minimumUv.toFixed(1), peakUv: peakUv.toFixed(1) }),
  );
  if (!trends.length) {
    const values = { startUv: intervals[0].uv.toFixed(1), endUv: intervals.at(-1)!.uv.toFixed(1) };
    return one(fill(definitions.messages.flatChanges, values), definitions.briefLabels.variable,
      fill(definitions.briefMessages.smallChanges, values));
  }
  const values = (trend: Trend) => ({
    startUv: trend.uv.toFixed(1), endUv: trend.endUv.toFixed(1), periods: periods([trend]),
  });
  return {
    lines: trends.map((trend) => fill(trend.direction > 0 ? definitions.messages.rising : definitions.messages.falling, values(trend)) + '.'),
    brief: trends.map((trend) => ({
      title: trend.direction > 0 ? definitions.briefLabels.rise : definitions.briefLabels.decline,
      text: fill(definitions.briefMessages.change, values(trend)),
    })),
  };
}
// Independent of the four display groups; use original means within daylight.
export function getDailyUvGuidance(
  daily: ReturnType<typeof getDailyUvForecast>, daylight: DaylightEvents | undefined,
  range: DailyUvRange, now: number, timezone: string, forecastHours: readonly ForecastHour[] = [],
): DailyUvGuidance {
  const unavailable = (status: DailyUvGuidance['status'], takeaway: string): DailyUvGuidance => ({
    status, takeaway, openingBullets: [], items: [], lowerUvWindows: [], protectionWindows: [], peakWindows: [], incomplete: false,
  });
  if (daylight?.sunrise == null || daylight.sunset == null) {
    return unavailable('daylight-unavailable', definitions.messages.daylightUnavailable);
  }
  const start = Math.max(daily.start, daylight.sunrise, range === 'remaining-day' ? now : daily.start);
  const end = Math.min(daily.end, daylight.sunset);
  if (start >= end) return unavailable('no-daylight', definitions.messages.noDaylight);
  const intervals = daily.intervals.flatMap((hour) => {
    const clippedStart = Math.max(start, hour.start);
    const clippedEnd = Math.min(end, hour.end);
    return clippedStart < clippedEnd && Number.isFinite(hour.uv) && hour.uv >= 0
      ? [{ start: clippedStart, end: clippedEnd, uv: hour.uv }] : [];
  });
  if (!intervals.length) return unavailable('no-forecast', definitions.messages.noForecast);
  const clock = (time: number) => new Intl.DateTimeFormat('en', {
    hour: 'numeric', minute: '2-digit', hour12: true, timeZone: timezone,
  }).format(new Date(time * 1000)).replace(':00', '');
  const periods = (list: DailyUvWindow[]) => list.map(({ start: from, end: to }) => `${clock(from)} to ${clock(to)}`).join(', ');
  const peakUv = Math.max(...intervals.map(({ uv }) => uv));
  const minimumUv = Math.min(...intervals.map(({ uv }) => uv));
  const protectionWindows = windows(intervals, (uv) => uv >= elevatedUv);
  const peakWindows = windows(intervals, (uv) => uv === peakUv);
  const lowerUvWindows = windows(intervals, (uv) => uv < elevatedUv)
    .filter(({ start: from, end: to }) => to - from >= definitions.minimumTimingWindowMinutes * 60);
  const lowestWindows = windows(intervals, (uv) => uv === minimumUv)
    .filter(({ start: from, end: to }) => to - from >= definitions.minimumTimingWindowMinutes * 60);
  const timingSuggestion = !protectionWindows.length
    ? fill(definitions.messages.allLow, { threshold: elevatedUv })
    : lowerUvWindows.length
      ? fill(definitions.messages.lowerWindows, { periods: periods(lowerUvWindows), threshold: elevatedUv })
      : minimumUv >= elevatedUv && minimumUv < peakUv && lowestWindows.length
        ? fill(definitions.messages.lowestWindows, { periods: periods(lowestWindows), uv: minimumUv.toFixed(1) })
        : fill(minimumUv >= elevatedUv ? definitions.messages.noLowerWindow : definitions.messages.noUsefulWindow, {
          threshold: elevatedUv, minutes: definitions.minimumTimingWindowMinutes,
        });
  const takeaway = fill(definitions.messages.strength, {
    peakUv: peakUv.toFixed(1), category: getUvCategory(peakUv).label,
  }) + ' ' + timingSuggestion;
  const openingBullets: DailyUvBriefBullet[] = [{ title: definitions.briefLabels.peak,
    text: fill(definitions.briefMessages.peak, { peakUv: peakUv.toFixed(1), category: getUvCategory(peakUv).label }),
  }];
  const timing = !protectionWindows.length
    ? { title: definitions.briefLabels.flexible, text: fill(definitions.briefMessages.flexible, { threshold: elevatedUv }) }
    : lowerUvWindows.length
      ? { title: definitions.briefLabels.lower, text: fill(definitions.briefMessages.lower, { periods: periods(lowerUvWindows), threshold: elevatedUv }) }
      : minimumUv >= elevatedUv && minimumUv < peakUv && lowestWindows.length
        ? { title: definitions.briefLabels.lowest, text: fill(definitions.briefMessages.lowest, { periods: periods(lowestWindows), uv: minimumUv.toFixed(1) }) }
        : { title: definitions.briefLabels.flexible, text: fill(minimumUv >= elevatedUv ? definitions.briefMessages.noLower : definitions.briefMessages.noUseful,
          { threshold: elevatedUv, minutes: definitions.minimumTimingWindowMinutes }) };
  openingBullets.push(timing);
  if (protectionWindows.length) openingBullets.push({ title: definitions.briefLabels.protection,
    text: fill(definitions.briefMessages.protection, { periods: periods(protectionWindows), threshold: elevatedUv }),
  });
  const item = (key: keyof typeof definitions.titles, text: string, bullets?: string[]) => ({
    key, title: definitions.titles[key], text, bullets,
  });
  const trend = pattern(intervals, periods);
  const trendBullets = trend.lines;
  const items: DailyUvGuidance['items'] = [
    { ...item('pattern', trendBullets.join(' '), trendBullets), briefBullets: trend.brief },
    { ...item('peak', fill(definitions.messages.peak, {
      peakUv: peakUv.toFixed(1), category: getUvCategory(peakUv).label,
      periods: periods(peakWindows), meaning: getHourlyUvGuidance(peakUv, null).meaning,
    })), briefBullets: [{ title: definitions.briefLabels.peakPeriod,
      text: fill(definitions.briefMessages.peakPeriod, {
        periods: periods(peakWindows), peakUv: peakUv.toFixed(1), category: getUvCategory(peakUv).label,
      }), explanation: getHourlyUvGuidance(peakUv, null).meaning,
    }] },
  ];
  let coveredEnd = start;
  let covered = 0;
  for (const hour of intervals) {
    covered += Math.max(0, hour.end - Math.max(hour.start, coveredEnd));
    coveredEnd = Math.max(coveredEnd, hour.end);
  }
  const weatherAt = new Map(forecastHours.map((hour) => [hour.time, hour]));
  const protection = getUvProtectionInsight({
    startSeconds: start, endSeconds: end, requestedSeconds: end - start,
    coveredSeconds: covered, highestUv: peakUv,
    hours: daily.intervals.filter((hour) => hour.end > start && hour.start < end).map((hour) => ({
      time: hour.sourceTime - 3600, sourceTime: hour.sourceTime, uv: hour.uv,
      // Same forward-hour cloud join as outingUvIntervals, without changing UV.
      cloudCover: weatherAt.get(hour.sourceTime - 3600)?.cloudCover ?? null,
    })),
  }, timezone);
  for (const action of protection.practicalGuidance) {
    const titleKey = (Object.keys(outingMessages.bulletTitles) as Array<keyof typeof outingMessages.bulletTitles>)
      .find((key) => outingMessages.bulletTitles[key] === action.title)!;
    const key = titleKey === 'reapplySunscreen' ? 'reapplication'
      : titleKey === 'lowProtection' ? 'protection' : titleKey;
    // Daily describes a daylight range, rather than a specific planned outing.
    const text = titleKey === 'lowProtection'
      ? outingMessages.takeawayMessages[protection.coverageComplete ? 'lowComplete' : 'lowPartial'][1]
      : titleKey === 'sunscreen'
        ? fill(outingMessages.actionMessages.sunscreenLater, { start: clock(protectionWindows[0].start) })
        : action.text;
    // Keep shared actions and their timing, omitting the repeated exposure
    // duration sentence from the compact Daily display.
    const displayText = titleKey === 'protection' ? outingMessages.actionMessages.protection
      : titleKey === 'extraProtection' ? outingMessages.actionMessages.extraProtection : text;
    const briefText = titleKey === 'sunscreen'
      ? fill(definitions.briefMessages.sunscreen, { start: clock(protectionWindows[0].start) })
      : titleKey === 'protection'
        ? fill(definitions.briefMessages.clothing, { periods: periods(protectionWindows) })
        : titleKey === 'extraProtection'
          ? fill(definitions.briefMessages.extra, { periods: periods(windows(intervals, (uv) => uv >= extraUv)), threshold: extraUv })
          : titleKey === 'reapplySunscreen' ? definitions.briefMessages.reapply : text;
    items.push({ key, title: action.title, text, bullets: [displayText, ...(action.subItems ?? [])],
      briefBullets: [{ title: action.title, text: briefText }],
    });
  }
  for (const context of protection.contextNotes) {
    items.push({ key: `context-${context.title}`, title: context.title, text: context.text, bullets: [context.text], briefBullets: [{ title: context.title, text: context.text }] });
  }
  return { status: 'available', takeaway, openingBullets, items, lowerUvWindows, protectionWindows, peakWindows,
    incomplete: !protection.coverageComplete };
}
