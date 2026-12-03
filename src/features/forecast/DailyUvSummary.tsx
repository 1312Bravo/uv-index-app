import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DailyUvGroupsSummary as UvSummary } from '../../domain/forecast/getDailyUvGroups';
import type { DaylightEvents } from '../../domain/daylight/daylightTypes';
import { getUvCategory } from '../../domain/uv/getUvCategory';
import { uiColors } from '../../ui/visualStyle';
import type { DailyUvRange } from '../../domain/forecast/getDailyUvGroups';

export function DailyUvSummary({ summary, timezone, daylightEvents, range, onSelectRange }: {
  summary: UvSummary;
  timezone: string;
  daylightEvents?: DaylightEvents;
  range: DailyUvRange;
  onSelectRange?: (range: DailyUvRange) => void;
}) {
  const clock = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: timezone,
  });
  const clockTime = (time: number | null | undefined) => time == null
    ? '—'
    : clock.format(new Date(time * 1000));
  const solarRow = daylightEvents ? (
    <View style={styles.solarGrid}>
      <View style={styles.row}>
        <View style={styles.solarCell}>
          <Text style={styles.solarLabel}>Dawn | Sunrise</Text>
          <Text style={styles.solarTime}>
            {clockTime(daylightEvents.civilDawn)} | {clockTime(daylightEvents.sunrise)}
          </Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.solarCell}>
          <Text style={styles.solarLabel}>Sunset | Dusk</Text>
          <Text style={styles.solarTime}>
            {clockTime(daylightEvents.sunset)} | {clockTime(daylightEvents.civilDusk)}
          </Text>
        </View>
      </View>
    </View>
  ) : null;

  const summaryHeader = (
    <>
      <Text style={styles.heading}><Text style={styles.accent}>UV</Text> Summary</Text>
      {onSelectRange && (
        <View style={styles.rangeChoices}>
          {([
            ['full-day', 'Full day'],
            ['remaining-day', 'Rest of today'],
          ] as const).map(([choice, label]) => (
            <Pressable
              key={choice}
              accessibilityRole="button"
              accessibilityState={{ selected: range === choice }}
              onPress={() => onSelectRange(choice)}
              style={[styles.rangeChoice, range === choice && styles.selectedRangeChoice]}
            >
              <Text style={[styles.rangeText, range === choice && styles.selectedRangeText]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </>
  );

  if (summary.status !== 'available') {
    const message = summary.status === 'daylight-unavailable'
      ? 'Daytime UV summary unavailable.'
      : summary.status === 'no-daylight'
        ? 'No daylight remains in this range.'
        : summary.status === 'insufficient-uv-hours'
          ? 'Not enough positive-UV hours to form four groups.'
          : 'No positive UV forecast in daylight hours.';
    return <View style={styles.section}>{solarRow}{summaryHeader}<Text style={styles.unavailable}>{message}</Text></View>;
  }

  const timeRanges = (ranges: UvSummary['groups'][number]['timeRanges']) => ranges
    .map(({ start, end }) => `${clock.format(new Date(start * 1000))}–${clock.format(new Date(end * 1000))}`)
    .join(' · ');
  const coverageIsIncomplete = summary.coveredHours + 1 / 60 < summary.daylightHours;

  return (
    <View style={styles.section}>
      {solarRow}
      {summaryHeader}
      <View style={styles.grid}>
        {[0, 2].map((rowStart) => (
          <View key={rowStart}>
            {rowStart > 0 && <View style={styles.horizontalDivider} />}
            <View style={styles.row}>
              {summary.groups.slice(rowStart, rowStart + 2).map((group, index) => (
                <View key={group.key} style={styles.groupColumn}>
                  {index > 0 && <View style={styles.columnDivider} />}
                  <View style={styles.metric}>
                    <Text style={styles.timeRange}>{timeRanges(group.timeRanges)}</Text>
                    <Text style={styles.maximum}>
                      <Text style={styles.maximumLabel}>Max UV </Text>{group.displayRange.maximum.toFixed(1)}
                    </Text>
                    <View style={styles.changeRow}>
                      <Text style={styles.changeLabel}>UV</Text>
                      <Text style={styles.changeValue}>{group.uvChange.start.toFixed(1)}</Text>
                      <Text style={styles.changeArrow}>→</Text>
                      <Text style={styles.changeValue}>{group.uvChange.end.toFixed(1)}</Text>
                    </View>
                    <Text style={styles.category}>{getUvCategory(group.displayRange.maximum).label}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
      {coverageIsIncomplete && <Text style={styles.coverage}>Based on covered daylight forecast hours.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  accent: { color: uiColors.accent },
  section: { alignSelf: 'center', maxWidth: 500, width: '100%' },
  heading: { color: uiColors.ink, fontSize: 14, fontWeight: '600', marginTop: 24, textAlign: 'center' },
  solarGrid: { alignSelf: 'center', marginTop: 4, maxWidth: 500, width: '100%' },
  rangeChoices: { alignSelf: 'center', flexDirection: 'row', gap: 18, marginTop: 12 },
  rangeChoice: { borderBottomColor: 'transparent', borderBottomWidth: 1, paddingBottom: 4, paddingTop: 4 },
  selectedRangeChoice: { borderBottomColor: uiColors.accent },
  rangeText: { color: uiColors.muted, fontSize: 12 },
  selectedRangeText: { color: uiColors.ink },
  grid: { alignSelf: 'center', marginTop: 12, maxWidth: 500, width: '100%' },
  row: { alignItems: 'stretch', flexDirection: 'row' },
  solarCell: { alignItems: 'center', flex: 1, justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 8 },
  solarLabel: { color: uiColors.muted, fontSize: 10, marginBottom: 4, textAlign: 'center' },
  solarTime: { color: uiColors.secondary, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  groupColumn: { flex: 1, position: 'relative' },
  columnDivider: { backgroundColor: uiColors.line, bottom: 24, left: 0, position: 'absolute', top: 24, width: 1 },
  metric: { alignItems: 'center', flex: 1, justifyContent: 'flex-start', paddingHorizontal: 12, paddingVertical: 18 },
  divider: { alignSelf: 'stretch', backgroundColor: uiColors.line, marginHorizontal: 4, marginVertical: 4, width: 1 },
  horizontalDivider: { alignSelf: 'center', backgroundColor: uiColors.line, height: 1, marginVertical: 4, width: '84%' },
  timeRange: { color: uiColors.ink, fontSize: 13, fontWeight: '600', lineHeight: 18, textAlign: 'center' },
  maximumLabel: { color: uiColors.secondary, fontSize: 12, fontWeight: '400' },
  maximum: { color: uiColors.ink, fontSize: 20, fontWeight: '500', lineHeight: 26, marginTop: 10, textAlign: 'center' },
  changeRow: { alignItems: 'center', flexDirection: 'row', gap: 4, justifyContent: 'center', marginTop: 3 },
  changeLabel: { color: uiColors.secondary, fontSize: 12, lineHeight: 18 },
  changeValue: { color: uiColors.ink, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  changeArrow: { color: uiColors.ink, fontSize: 13, lineHeight: 18, transform: [{ translateY: -1.5 }] },
  category: { color: uiColors.muted, fontSize: 11, lineHeight: 15, marginTop: 5, textAlign: 'center' },
  unavailable: { color: uiColors.muted, fontSize: 12, marginTop: 18, textAlign: 'center' },
  coverage: { color: uiColors.muted, fontSize: 10, marginTop: 4, textAlign: 'center' },
});
