import { StyleSheet, Text, View } from 'react-native';

import type { DailyUvRange } from '../../domain/forecast/getDailyUvGroups';
import type { DailyUvGuidance as Guidance } from '../../domain/guidance/getDailyUvGuidance';
import definitions from '../../domain/guidance/dailyUvGuidance.json';
import { uiColors } from '../../ui/visualStyle';

type Item = Guidance['items'][number];

function Bullet({ text, title, details = [] }: { text: string; title?: string; details?: string[] }) {
  return (
    <View style={styles.row}>
      <Text style={styles.marker}>-</Text>
      <View style={styles.content}>
        <Text style={styles.text}>{title && <Text style={styles.title}>{title}: </Text>}{text}</Text>
        {details.map((line, index) => <Text key={index} style={styles.detail}>{line}</Text>)}
      </View>
    </View>
  );
}

function GuidanceItem({ item }: { item: Item }) {
  const lines = item.bullets ?? [item.text];
  const entries = item.briefBullets ?? [{ title: item.title, text: lines[0], explanation: lines.slice(1).join(' ') }];
  return <>{entries.map(({ title, text, explanation }, index) => (
    <Bullet key={index} title={title} text={text} details={explanation ? [explanation] : []} />
  ))}</>;
}

export function DailyUvGuidance({ guidance, range }: { guidance: Guidance; range: DailyUvRange }) {
  const available = guidance.status === 'available';
  const breakdown = guidance.items.filter(({ key }) => key === 'pattern' || key === 'peak');
  const protection = guidance.items.filter(({ key }) => key !== 'pattern' && key !== 'peak');

  return (
    <View style={styles.section}>
      <Text style={styles.heading}><Text style={styles.accent}>UV</Text> guidance</Text>
      <Text style={styles.scope}>
        {range === 'remaining-day' ? definitions.briefLabels.remainingDayScope : definitions.briefLabels.fullDayScope}
      </Text>
      {guidance.incomplete && <Text style={styles.note}>{definitions.messages.partial}</Text>}
      {available ? guidance.openingBullets.map(({ title, text, explanation }, index) => (
        <Bullet key={index} title={title} text={text} details={explanation ? [explanation] : []} />
      )) : <Text style={styles.unavailable}>{guidance.takeaway}</Text>}
      {available && (
        <>
          <Text style={styles.subheading}><Text style={styles.accent}>UV</Text> breakdown</Text>
          {breakdown.map((item) => <GuidanceItem key={item.key} item={item} />)}
          <Text style={styles.subheading}>Protection steps</Text>
          {protection.map((item) => <GuidanceItem key={item.key} item={item} />)}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { alignSelf: 'center', borderTopColor: uiColors.line, borderTopWidth: 1, marginTop: 22, maxWidth: 600, paddingTop: 18, width: '100%' },
  heading: { color: uiColors.ink, fontSize: 14, fontWeight: '600', marginBottom: 3, textAlign: 'center' },
  scope: { color: uiColors.muted, fontSize: 12, fontStyle: 'italic', lineHeight: 17, marginBottom: 10, textAlign: 'center' },
  subheading: { color: uiColors.ink, fontSize: 14, fontWeight: '600', lineHeight: 19, marginBottom: 2, marginTop: 20, textAlign: 'center' },
  accent: { color: uiColors.accent },
  unavailable: { color: uiColors.muted, fontSize: 12, marginTop: 18, textAlign: 'center' },
  row: { alignItems: 'flex-start', flexDirection: 'row', marginTop: 5 },
  content: { flex: 1 },
  marker: { color: uiColors.secondary, fontSize: 13, lineHeight: 19, marginRight: 8, width: 10 },
  text: { color: uiColors.body, fontSize: 13, lineHeight: 19 },
  title: { color: uiColors.body, fontWeight: '600' },
  detail: { color: uiColors.secondary, fontSize: 13, lineHeight: 19, marginTop: 4 },
  note: { color: uiColors.muted, fontSize: 13, lineHeight: 19, marginBottom: 12 },
});
