import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { getDailyUvForecast } from '../../domain/forecast/getDailyUvForecast';
import { uiColors, uiType } from '../../ui/visualStyle';
import { uvChartStyle } from '../../ui/uvChartStyle';

type Props = {
  daily: ReturnType<typeof getDailyUvForecast>;
  dayOffset: 0 | 1;
  timezone: string;
  now: number;
  selectableTimes: Set<number>;
  onSelectHour: (sourceTime: number) => void;
};

export function DailyUvOverview({ daily, dayOffset, timezone, now, selectableTimes, onSelectHour }: Props) {
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= uvChartStyle.desktopBreakpoint;
  const barWidth = isWideWeb ? uvChartStyle.desktopBarWidth : uvChartStyle.phoneBarWidth;
  const [viewportWidth, setViewportWidth] = useState(0);
  const [scrollX, setScrollX] = useState(0);
  const plotScale = Math.max(3, Math.ceil(daily.peakUv ?? 0));
  const rangeStart = daily.start;
  const rangeIntervals = daily.intervals;
  const positiveIndexes = rangeIntervals.flatMap((hour, index) => hour.uv > 0 ? [index] : []);
  let firstVisibleIndex = 0;
  let lastVisibleIndex = rangeIntervals.length - 1;
  if (positiveIndexes.length > 0) {
    firstVisibleIndex = positiveIndexes[0];
    lastVisibleIndex = positiveIndexes.at(-1)!;
    for (let index = firstVisibleIndex - 1; index >= 0; index -= 1) {
      if (rangeIntervals[index].uv === 0) {
        firstVisibleIndex = index;
        break;
      }
    }
    for (let index = lastVisibleIndex + 1; index < rangeIntervals.length; index += 1) {
      if (rangeIntervals[index].uv === 0) {
        lastVisibleIndex = index;
        break;
      }
    }
  }
  const plotHours = rangeIntervals.slice(firstVisibleIndex, lastVisibleIndex + 1);
  const plotStart = plotHours[0]?.start ?? rangeStart;
  const plotEnd = plotHours.at(-1)?.end ?? daily.end;
  const plotWidth = (plotEnd - plotStart) / 3600 * (barWidth + 2);
  const contentWidth = plotWidth + 24;
  const hourWidth = plotWidth / ((plotEnd - plotStart) / 3600);
  const canScroll = viewportWidth > 0 && contentWidth > viewportWidth + 1;
  const thumbWidth = Math.max(24, viewportWidth * viewportWidth / contentWidth);
  const thumbLeft = canScroll
    ? Math.min(1, Math.max(0, scrollX / (contentWidth - viewportWidth))) * (viewportWidth - thumbWidth)
    : 0;
  let rangeCoveredSeconds = 0;
  let coveredEnd = rangeStart;
  for (const hour of daily.intervals) {
    const intervalEnd = Math.min(daily.end, hour.end);
    const intervalStart = Math.max(rangeStart, hour.start, coveredEnd);
    rangeCoveredSeconds += Math.max(0, intervalEnd - intervalStart);
    coveredEnd = Math.max(coveredEnd, intervalEnd);
  }
  const rangeDurationHours = Math.max(0, daily.end - rangeStart) / 3600;
  const rangeIsIncomplete = rangeCoveredSeconds + 1 < daily.end - rangeStart;
  const clock = (time: number) => new Intl.DateTimeFormat('en', {
    hour: 'numeric', minute: '2-digit', hour12: true, timeZone: timezone,
  }).format(new Date(time * 1000));
  const position = (time: number) => (time - plotStart) / (plotEnd - plotStart) * 100;
  const tickFormatter = new Intl.DateTimeFormat('en', {
    hour: 'numeric', hour12: true, timeZone: timezone,
  });
  const timeLabel = (time: number) => tickFormatter.format(new Date(time * 1000));

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Daily UV</Text>

      {daily.peakUv !== null ? (
        <>
          <ScrollView
            horizontal
            style={styles.chartRow}
            contentContainerStyle={styles.chartContent}
            showsHorizontalScrollIndicator={false}
            onScroll={({ nativeEvent }) => setScrollX(nativeEvent.contentOffset.x)}
            scrollEventThrottle={16}
            onLayout={({ nativeEvent }) => setViewportWidth(nativeEvent.layout.width)}
          >
            <View style={[styles.plotColumn, { width: plotWidth }]}>
              <View style={styles.plot}>
                {plotHours.map((hour) => {
                  const selectable = selectableTimes.has(hour.sourceTime);
                  const isPast = dayOffset === 0 && hour.end <= now;
                  const isCurrent = dayOffset === 0 && hour.start <= now && now < hour.end;
                  const height = hour.uv / plotScale * 132;
                  return (
                    <Pressable
                      key={hour.sourceTime}
                      accessibilityRole={selectable ? 'button' : 'text'}
                      accessibilityLabel={`${clock(hour.start)} to ${clock(hour.end)}. Hourly average UV Index ${hour.uv.toFixed(1)}.${isCurrent ? ' Current hour.' : ''}`}
                      accessibilityState={{ selected: isCurrent }}
                      accessibilityHint={selectable ? 'Show this interval in Custom time' : undefined}
                      disabled={!selectable}
                      onPress={() => onSelectHour(hour.sourceTime)}
                      style={[styles.bin, {
                        left: `${position(hour.start)}%`,
                        width: `${position(hour.end) - position(hour.start)}%`,
                      }]}
                    >
                      <Text pointerEvents="none" style={[styles.valueLabel, isPast && styles.pastLabel, { bottom: height + 4 }]}>
                        {hour.uv.toFixed(1)}
                      </Text>
                      <View style={[styles.bar, isPast && styles.pastBar, {
                        height, width: barWidth,
                      }]} />
                      {isCurrent && <View pointerEvents="none" style={[styles.currentHourMark, { width: barWidth }]} />}
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.timeAxis}>
                {plotHours.filter((_, index) => index % 2 === 0).map((hour) => (
                  <Text key={hour.sourceTime} numberOfLines={1} style={[styles.tick, dayOffset === 0 && hour.end <= now && styles.pastLabel, {
                    left: (hour.start - plotStart) / (plotEnd - plotStart) * plotWidth + hourWidth / 2 - 22,
                    width: 44,
                  }]}>{timeLabel(hour.sourceTime)}</Text>
                ))}
              </View>
            </View>
          </ScrollView>
          {canScroll && (
            <View pointerEvents="none" style={styles.scrollTrack}>
              <View style={[styles.scrollThumb, { width: thumbWidth, marginLeft: thumbLeft }]} />
            </View>
          )}
          {rangeIsIncomplete && <Text style={styles.coverage}>
            Forecast available for {(rangeCoveredSeconds / 3600).toFixed(0)} of {rangeDurationHours.toFixed(0)} hours.
          </Text>}
        </>
      ) : <Text style={styles.coverage}>UV forecast unavailable for this day.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { alignSelf: 'center', maxWidth: 600, paddingBottom: 4, width: '100%' },
  heading: { color: uiColors.ink, fontSize: uiType.sectionHeading, fontWeight: '600', textAlign: 'center' },
  chartRow: { marginTop: 24 },
  chartContent: { flexGrow: 1, justifyContent: 'center', paddingBottom: 4, paddingHorizontal: 12 },
  scrollTrack: { backgroundColor: uiColors.line, borderRadius: 2, height: 3, marginTop: 6, overflow: 'hidden' },
  scrollThumb: { backgroundColor: uiColors.bar, borderRadius: 2, height: 3 },
  plotColumn: { paddingTop: 12 },
  plot: { borderBottomColor: uiColors.line, borderBottomWidth: 1, height: 140 },
  bin: { alignItems: 'center', bottom: 0, height: '100%', justifyContent: 'flex-end', position: 'absolute' },
  valueLabel: { color: uiColors.secondary, fontSize: 10, left: 0, position: 'absolute', right: 0, textAlign: 'center' },
  bar: { backgroundColor: uiColors.accent, borderRadius: 2 },
  pastBar: { opacity: 0.4 },
  pastLabel: { color: uiColors.faint },
  currentHourMark: { backgroundColor: uiColors.ink, borderRadius: 1, bottom: -6, height: 2, position: 'absolute' },
  timeAxis: { height: 24, marginTop: 8 },
  tick: { color: uiColors.muted, fontSize: 10, position: 'absolute', textAlign: 'center' },
  coverage: { color: uiColors.muted, fontSize: 12, marginTop: 14, textAlign: 'center' },
});
