import { uvBriefText as copy, fillUvBrief as fill } from './uvBriefText';
import rules from './uvScoutRecommendationRules.json';
import messages from './uvScoutInsight.json';
import { describePeriods, formatDuration, formatRecommendationTime, getApproximateTakeawayTimes, getUvBreakdownFacts, getUvPeriods, type UvScoutInsight } from './getUvScoutInsight';
import type { UvBriefBullet } from './uvGuidanceBriefTypes';
import type { OutingForecastSummary } from '../outing/calculateOutingForecast';

type BandKey = keyof typeof copy.timing;

// Presentation only: all intervals, triggers, and actions come from outing rules.
export function getOutingUvBrief(summary: OutingForecastSummary, insight: UvScoutInsight, timezone: string) {
  const elevated = rules.uvBands[1].minimumUvInclusive;
  const extra = rules.uvBands[2].minimumUvInclusive;
  const elevatedPeriods = getUvPeriods(summary, (hour) => hour.uv >= elevated);
  const extraPeriods = getUvPeriods(summary, (hour) => hour.uv >= extra);
  const periods = (list: typeof elevatedPeriods) => describePeriods(list, summary, timezone);
  const duration = (list: typeof elevatedPeriods) => formatDuration(list.reduce((sum, p) => sum + p.end - p.start, 0));
  const complete = summary.coveredSeconds >= summary.requestedSeconds - rules.guidanceTriggers.coverageToleranceSeconds;
  const clock = (time: number) => formatRecommendationTime(time, summary, timezone);
  const profile: UvBriefBullet = { title: copy.labels.profile, text: fill(copy.opening.profile, {
    minimumUv: Math.min(...summary.hours.map(({ uv }) => uv)).toFixed(1), peakUv: summary.highestUv.toFixed(1),
    averageUv: summary.averageUv.toFixed(1), category: summary.highestCategory.label,
  }) };
  const takeawayBullets = [profile];
  if (!elevatedPeriods.length) takeawayBullets.push({ title: messages.bulletTitles.lowProtection,
    text: fill(complete ? copy.opening.lowComplete : copy.opening.lowPartial, { duration: formatDuration(summary.coveredSeconds) }),
  });
  else {
    const bandWindows = rules.uvBands.flatMap((band) => getUvPeriods(summary, ({ uv }) =>
      uv >= band.minimumUvInclusive && (band.maximumUvExclusive === null || uv < band.maximumUvExclusive),
    ).map((period) => ({ ...period, key: band.key as BandKey }))).sort((a, b) => a.start - b.start);
    if (bandWindows.length < rules.takeawayPresentation.compactWhenWindowCountAtLeast) {
      takeawayBullets.push(...bandWindows.map(({ key, start, end }) => ({ title: copy.labels.timing,
        text: fill(copy.timing[key], getApproximateTakeawayTimes({ start, end }, summary, timezone)),
      })));
    } else {
      for (const key of [...new Set(bandWindows.map((window) => window.key))]) {
        const times = bandWindows.filter((window) => window.key === key).map((window) => {
          const time = getApproximateTakeawayTimes(window, summary, timezone);
          return `around ${time.start} to around ${time.end}`;
        });
        takeawayBullets.push({ title: copy.labels.timing, text: fill(copy.groupedTiming[key], { periods: times.join(', ') }) });
      }
    }
  }
  const breakdown = getUvBreakdownFacts(summary, timezone).map(({ key, values }) => ({
    title: copy.breakdown[key].title, text: fill(copy.breakdown[key].text, values),
  }));
  const practicalGuidance: UvBriefBullet[] = insight.practicalGuidance.map((item) => {
    const key = (Object.keys(messages.bulletTitles) as Array<keyof typeof messages.bulletTitles>)
      .find((key) => messages.bulletTitles[key] === item.title);
    if (key === 'sunscreen') return { title: item.title, text: fill(
      elevatedPeriods[0].start <= summary.startSeconds ? copy.protection.sunscreenAtStart : copy.protection.sunscreenLater,
      { start: clock(elevatedPeriods[0].start), action: copy.actions.sunscreen },
    ) };
    if (key === 'protection' || key === 'extraProtection') {
      const times = key === 'protection' ? elevatedPeriods : extraPeriods;
      return { title: item.title, text: fill(key === 'protection' ? copy.protection.elevated : copy.protection.extra,
        { periods: periods(times), duration: duration(times) }),
        subItems: [
          ...(times.length > 1 ? [`${times.length} separate periods`] : []),
          key === 'protection' ? copy.actions.clothing : copy.actions.extra,
        ],
      };
    }
    if (key === 'reapplySunscreen') return { title: item.title, text: copy.actions.reapply };
    return item;
  });
  const coverageMessage = complete ? null : fill(copy.opening.coverage, {
    coveredDuration: formatDuration(summary.coveredSeconds), plannedDuration: formatDuration(summary.requestedSeconds),
  });
  return { takeawayBullets, breakdown, practicalGuidance, contextNotes: insight.contextNotes, coverageMessage };
}
