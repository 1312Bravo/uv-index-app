import { StyleSheet, Text, View } from 'react-native';

import type { DaylightEvents } from '../../domain/daylight/daylightTypes';
import { getSolarElevation } from '../../domain/daylight/getDaylightEvents';
import type { ForecastHour } from '../../domain/forecast/forecastTypes';
import { uiColors } from '../../ui/visualStyle';

export const DAYLIGHT_TRACK_HEIGHT = 120;

const HORIZON_Y = 72;
const ARC_HEIGHT = 46;
const TRACE_STEP_SECONDS = 900;

type Props = {
  hours: ForecastHour[];
  timezone: string;
  daylight: DaylightEvents[];
  sunTime: number;
  latitude: number;
  longitude: number;
  binWidth: number;
};

function formatEventTime(time: number, timezone: string): string {
  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone,
  }).format(new Date(time * 1000));
}

function createSolarTraceSegments(
  chartStart: number,
  chartEnd: number,
  width: number,
  latitude: number,
  longitude: number,
  xForTime: (time: number) => number,
) {
  const sampleTimes = [chartStart];
  for (let time = chartStart + TRACE_STEP_SECONDS; time < chartEnd; time += TRACE_STEP_SECONDS) {
    sampleTimes.push(time);
  }
  sampleTimes.push(chartEnd);

  const points = sampleTimes.map((time) => {
    const elevation = getSolarElevation(time, latitude, longitude);
    const height = Math.min(90, Math.abs(elevation)) / 90 * ARC_HEIGHT;
    return {
      time,
      x: xForTime(time),
      y: HORIZON_Y + (elevation >= 0 ? -height : height),
    };
  });

  return points.slice(1).map((point, index) => {
    const previous = points[index];
    const dx = point.x - previous.x;
    const dy = point.y - previous.y;
    const length = Math.hypot(dx, dy);
    const midpointElevation = getSolarElevation(
      previous.time + (point.time - previous.time) / 2,
      latitude,
      longitude,
    );
    return {
      key: `solar-trace-${index}`,
      left: (point.x + previous.x) / 2 - length / 2,
      top: (point.y + previous.y) / 2 - 1,
      width: Math.min(length, width),
      angle: `${Math.atan2(dy, dx) * 180 / Math.PI}deg`,
      side: midpointElevation >= 0 ? 'day' as const : 'night' as const,
    };
  }).filter((segment, index) => index % 2 === 0 && segment.width > 0);
}

export function DaylightTrack({ hours, timezone, daylight, sunTime, latitude, longitude, binWidth }: Props) {
  if (hours.length === 0) return null;

  const firstHourTime = hours[0].time;
  const start = firstHourTime - 1800;
  const end = hours[hours.length - 1].time + 1800;
  const width = hours.length * binWidth;
  const xForTime = (time: number) => (time - firstHourTime) / 3600 * binWidth + binWidth / 2;
  const orderedDays = [...daylight].sort((a, b) => a.date.localeCompare(b.date));
  const events = orderedDays.flatMap((day) => ([
    { label: 'Dawn', time: day.civilDawn },
    { label: 'Sunrise', time: day.sunrise },
    { label: 'Sunset', time: day.sunset },
    { label: 'Dusk', time: day.civilDusk },
  ]).filter((event): event is { label: string; time: number } =>
    event.time !== null && event.time >= start && event.time <= end
  )).sort((a, b) => a.time - b.time);
  const traceSegments = createSolarTraceSegments(start, end, width, latitude, longitude, xForTime);
  const sunX = xForTime(sunTime);
  const selectedElevation = getSolarElevation(sunTime, latitude, longitude);
  const selectedHeight = Math.min(90, Math.abs(selectedElevation)) / 90 * ARC_HEIGHT;
  const selectedPosition = { x: sunX, y: HORIZON_Y + (selectedElevation >= 0 ? -selectedHeight : selectedHeight) };

  return (
    <View pointerEvents="none" style={[styles.daylightTrack, { height: DAYLIGHT_TRACK_HEIGHT, width }]}>
      <View style={[styles.scaleLimitLine, { left: 0, top: HORIZON_Y - ARC_HEIGHT, width }]} />
      <View style={[styles.scaleLimitLine, { left: 0, top: HORIZON_Y + ARC_HEIGHT, width }]} />
      <View style={[styles.horizonLine, { left: 0, top: HORIZON_Y, width }]} />
      {traceSegments.map((segment) => (
        <View
          key={segment.key}
          style={[segment.side === 'day' ? styles.dayArcSegment : styles.nightArcSegment, {
            left: segment.left,
            top: segment.top,
            transform: [{ rotate: segment.angle }],
            width: segment.width,
          }]}
        />
      ))}
      {sunX >= 0 && sunX <= width && (
        <View style={[styles.timeMarker, { left: sunX, height: HORIZON_Y - 22 }]} />
      )}
      {events.map((event, index) => {
        const x = xForTime(event.time);
        const labelLeft = Math.min(Math.max(x - 36, 0), Math.max(0, width - 72));
        return (
          <View key={`${event.label}-${event.time}`} style={[styles.eventMarker, { left: x - 1 }]}>
            <View style={styles.eventLine} />
            <View style={styles.eventDot} />
            <Text style={[styles.eventLabel, { left: labelLeft - x, top: index % 2 === 0 ? 0 : 18 }]}>
              {event.label} {formatEventTime(event.time, timezone)}
            </Text>
          </View>
        );
      })}
      {selectedElevation >= 0 && sunX >= 0 && sunX <= width && (
        <View style={[styles.sun, {
          left: Math.min(Math.max(selectedPosition.x - 14, 0), Math.max(0, width - 28)),
          top: selectedPosition.y - 14,
        }]}>
          <View style={[styles.sunRay, styles.sunRayTop]} />
          <View style={[styles.sunRay, styles.sunRayTopRight]} />
          <View style={[styles.sunRay, styles.sunRayRight]} />
          <View style={[styles.sunRay, styles.sunRayBottomRight]} />
          <View style={[styles.sunRay, styles.sunRayBottom]} />
          <View style={[styles.sunRay, styles.sunRayBottomLeft]} />
          <View style={[styles.sunRay, styles.sunRayLeft]} />
          <View style={[styles.sunRay, styles.sunRayTopLeft]} />
          <View style={styles.sunDisk} />
        </View>
      )}
      {selectedElevation < 0 && sunX >= 0 && sunX <= width && (
        <View style={[styles.moon, {
          left: Math.min(Math.max(selectedPosition.x - 14, 0), Math.max(0, width - 28)),
          top: selectedPosition.y - 14,
        }]}>
          <View style={styles.moonDisk} />
          <View style={styles.moonCutout} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  daylightTrack: { position: 'relative' },
  scaleLimitLine: {
    borderStyle: 'dashed', borderTopColor: uiColors.line, borderTopWidth: 1.25,
    opacity: 0.78, position: 'absolute',
  },
  horizonLine: { backgroundColor: uiColors.line, height: 1, position: 'absolute' },
  dayArcSegment: { backgroundColor: uiColors.accent, borderRadius: 2, height: 2, position: 'absolute' },
  nightArcSegment: { backgroundColor: uiColors.bar, borderRadius: 2, height: 2, position: 'absolute' },
  timeMarker: { backgroundColor: uiColors.muted, opacity: 0.3, position: 'absolute', top: 34, width: 1 },
  eventMarker: { bottom: 0, position: 'absolute', top: 0, width: 1 },
  eventLine: {
    backgroundColor: uiColors.muted, height: 20, left: 0, opacity: 0.82,
    position: 'absolute', top: HORIZON_Y - 10, width: 1,
  },
  eventDot: {
    backgroundColor: uiColors.muted,
    borderColor: uiColors.page, borderRadius: 3, borderWidth: 1, height: 6,
    left: -2.5, position: 'absolute', top: HORIZON_Y - 3, width: 6,
  },
  eventLabel: { color: uiColors.secondary, fontSize: 10, position: 'absolute', textAlign: 'center', width: 72 },
  sun: { height: 28, position: 'absolute', width: 28 },
  sunRay: { backgroundColor: uiColors.accent, borderRadius: 1, height: 5, position: 'absolute', width: 2 },
  sunRayTop: { left: 13, top: 0 },
  sunRayTopRight: { left: 20, top: 3, transform: [{ rotate: '45deg' }] },
  sunRayRight: { left: 26, top: 12, transform: [{ rotate: '90deg' }] },
  sunRayBottomRight: { left: 20, top: 20, transform: [{ rotate: '135deg' }] },
  sunRayBottom: { left: 13, top: 23 },
  sunRayBottomLeft: { left: 5, top: 20, transform: [{ rotate: '45deg' }] },
  sunRayLeft: { left: 0, top: 12, transform: [{ rotate: '90deg' }] },
  sunRayTopLeft: { left: 5, top: 3, transform: [{ rotate: '135deg' }] },
  sunDisk: {
    backgroundColor: uiColors.accent, borderColor: uiColors.page, borderRadius: 7, borderWidth: 1,
    height: 14, left: 7, position: 'absolute', top: 7, width: 14,
  },
  moon: { height: 28, position: 'absolute', width: 28 },
  moonDisk: { backgroundColor: uiColors.secondary, borderRadius: 11, height: 22, left: 3, position: 'absolute', top: 3, width: 22 },
  moonCutout: { backgroundColor: uiColors.page, borderRadius: 10, height: 20, left: 11, position: 'absolute', top: 0, width: 20 },
});
