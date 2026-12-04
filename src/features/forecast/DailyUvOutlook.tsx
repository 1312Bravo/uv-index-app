import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { HourlyForecast } from '../../domain/forecast/forecastTypes';
import { getDailyUvForecast } from '../../domain/forecast/getDailyUvForecast';
import { getDailyUvGroups } from '../../domain/forecast/getDailyUvGroups';
import { uiColors, uiType } from '../../ui/visualStyle';
import type { DailySummaryRange } from './OutlookTimeSelector';
import { DailyUvOverview } from './DailyUvOverview';
import { DailyUvSummary } from './DailyUvSummary';
import { DailyUvGuidance } from './DailyUvGuidance';
import { getDailyUvGuidance } from '../../domain/guidance/getDailyUvGuidance';
import { HourlyUvBarChart } from './HourlyUvBarChart';

type Props = {
  forecast: HourlyForecast;
  dayOffset: 0 | 1;
  summaryRange: DailySummaryRange;
  onSelectSummaryRange: (range: DailySummaryRange) => void;
  latitude: number;
  longitude: number;
  now: number;
  selectableTimes: Set<number>;
  onSelectHour: (sourceTime: number) => void;
};

export function DailyUvOutlook({ forecast, dayOffset, summaryRange, onSelectSummaryRange, latitude, longitude, now, selectableTimes, onSelectHour }: Props) {
  const effectiveRange = dayOffset === 0 ? summaryRange : 'full-day';
  const daily = getDailyUvForecast(forecast.hours, now, forecast.timezone, dayOffset);
  const daylightEvents = forecast.daylight.find(({ date }) => date === daily.date);
  const uvGroupsSummary = getDailyUvGroups(
    daily, forecast.daylight, effectiveRange, now,
  );
  const guidance = getDailyUvGuidance(
    daily, daylightEvents, effectiveRange, now, forecast.timezone, forecast.hours,
  );
  // UV labels are interval endpoints, so include the following midnight sample
  // and exclude the preceding day's UV mean at the starting midnight.
  const dayHours = useMemo(() => forecast.hours.filter(({ time }) => time > daily.start && time <= daily.end),
    [forecast.hours, daily.start, daily.end]);
  const currentHour = dayHours.find(({ time }) => time - 3600 <= now && now < time);
  const scrollTarget = useMemo(() => dayOffset === 0 && currentHour ? { time: currentHour.time } : undefined,
    [dayOffset, currentHour?.time]);

  return (
    <>
      <DailyUvOverview
        daily={daily}
        dayOffset={dayOffset}
        timezone={forecast.timezone}
        now={now}
        selectableTimes={selectableTimes}
        onSelectHour={onSelectHour}
      />
      <DailyUvSummary
        summary={uvGroupsSummary}
        timezone={forecast.timezone}
        daylightEvents={daylightEvents}
        range={effectiveRange}
        onSelectRange={dayOffset === 0 ? onSelectSummaryRange : undefined}
      />
      <DailyUvGuidance guidance={guidance} range={effectiveRange} />
      <View style={styles.chartSection}>
        <Text style={styles.heading}><Text style={styles.accent}>UV</Text> &amp; weather by hour</Text>
        <Text style={styles.date}>{new Intl.DateTimeFormat('en', {
          weekday: 'long', month: 'short', day: 'numeric', timeZone: forecast.timezone,
        }).format(new Date(daily.start * 1000))}</Text>
        <HourlyUvBarChart
          key={daily.date}
          latitude={latitude}
          longitude={longitude}
          hours={dayHours}
          timezone={forecast.timezone}
          daylight={forecast.daylight}
          sunTime={now}
          currentTime={now * 1000}
          useExactHours
          useHourlyForecast
          scrollTarget={scrollTarget}
          selectedHourTime={dayOffset === 0 ? currentHour?.time : undefined}
          selectableHourTimes={selectableTimes}
          onSelectHour={onSelectHour}
          selectionHint="Show this interval in Custom time"
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  chartSection: { borderTopColor: uiColors.line, borderTopWidth: 1, marginTop: 26, paddingTop: 22 },
  heading: { color: uiColors.ink, fontSize: uiType.sectionHeading, fontWeight: '600', textAlign: 'center' },
  accent: { color: uiColors.accent },
  date: { color: uiColors.muted, fontSize: 12, marginBottom: 8, marginTop: 8, textAlign: 'center' },
});
