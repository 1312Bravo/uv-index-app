const assert = require('node:assert/strict');
const { test } = require('node:test');

const domainBuild = '../node_modules/.cache/uv-scout-domain-tests/domain';
const { getUvForecastAtTime } = require(`${domainBuild}/forecast/getUvForecastAtTime.js`);
const { getOutlookTimeSlots } = require('../node_modules/.cache/uv-scout-domain-tests/features/forecast/getOutlookTimeSlots.js');
const { getHourlyUvGuidance } = require(`${domainBuild}/guidance/getHourlyUvGuidance.js`);
const { getUvScoutInsight } = require(`${domainBuild}/guidance/getUvScoutInsight.js`);
const { getWhoGuidanceTable } = require(`${domainBuild}/guidance/getWhoGuidance.js`);
const { summarizeOutingForecast } = require(`${domainBuild}/outing/calculateOutingForecast.js`);
const { getPlanningTimeSlots } = require(`${domainBuild}/outing/getPlanningTimeSlots.js`);
const { getUvCategory } = require(`${domainBuild}/uv/getUvCategory.js`);
const { getSolarElevation } = require(`${domainBuild}/daylight/getDaylightEvents.js`);

test('solar elevation follows daily solar motion and the seasonal change at a location', () => {
  const equinoxNoon = Date.parse('2026-03-20T12:00:00Z') / 1000;
  const equinoxMidnight = Date.parse('2026-03-20T00:00:00Z') / 1000;
  const summerNoon = Date.parse('2026-06-21T12:00:00Z') / 1000;
  const winterNoon = Date.parse('2026-12-21T12:00:00Z') / 1000;

  assert.ok(getSolarElevation(equinoxNoon, 0, 0) > 85);
  assert.ok(getSolarElevation(equinoxMidnight, 0, 0) < -85);
  assert.ok(getSolarElevation(summerNoon, 46.05, 14.5) > getSolarElevation(winterNoon, 46.05, 14.5));
  assert.throws(() => getSolarElevation(equinoxNoon, 91, 0), RangeError);
});

test('start-time choices skip the current half-hour and roll into tomorrow', () => {
  const now = new Date('2026-10-21T23:30:00Z');
  const slots = getPlanningTimeSlots(now, now, 'UTC');

  assert.equal(slots[0].toISOString(), '2026-10-22T00:00:00.000Z');
  assert.equal(slots.at(-1).toISOString(), '2026-10-22T23:30:00.000Z');
  assert.ok(slots.every((slot) => slot > now));
});

test('end-time choices begin after the outing start and stop at tomorrow in the selected zone', () => {
  const now = new Date('2026-10-21T10:17:00Z');
  const start = new Date('2026-10-21T13:23:00Z');
  const slots = getPlanningTimeSlots(now, start, 'UTC');

  assert.equal(slots[0].toISOString(), '2026-10-21T13:30:00.000Z');
  assert.equal(slots.at(-1).toISOString(), '2026-10-22T23:30:00.000Z');
  assert.ok(slots.every((slot) => slot > start));
});

test('planner time choices follow local half-hours in a quarter-hour-offset zone', () => {
  const now = new Date('2026-10-21T06:17:00Z');
  const slots = getPlanningTimeSlots(now, now, 'Asia/Kathmandu');

  assert.equal(slots[0].toISOString(), '2026-10-21T06:45:00.000Z');
});

test('planner time choices retain both repeated half-hours when clocks move back', () => {
  const now = new Date('2026-10-25T00:10:00Z');
  const slots = getPlanningTimeSlots(now, now, 'Europe/Ljubljana');

  assert.deepEqual(slots.slice(0, 3).map((slot) => slot.toISOString()), [
    '2026-10-25T00:30:00.000Z',
    '2026-10-25T01:00:00.000Z',
    '2026-10-25T01:30:00.000Z',
  ]);
});

test('planner time choices skip nonexistent local times when clocks move forward', () => {
  const now = new Date('2026-03-29T00:10:00Z');
  const slots = getPlanningTimeSlots(now, now, 'Europe/Ljubljana');

  assert.deepEqual(slots.slice(0, 2).map((slot) => slot.toISOString()), [
    '2026-03-29T00:30:00.000Z',
    '2026-03-29T01:00:00.000Z',
  ]);
});

function hour(time, uv, overrides = {}) {
  return {
    time,
    uv,
    temperature: 20,
    cloudCover: 50,
    precipitationProbability: null,
    precipitation: null,
    windSpeed: 5,
    windGust: null,
    period: 'future',
    ...overrides,
  };
}

test('custom-time UV uses the containing preceding-hour mean, including exact boundaries', () => {
  const hours = [
    hour(0, 9, { hourlyUv: 2 }),
    hour(3600, 4, { hourlyUv: 4 }),
  ];

  assert.deepEqual(getUvForecastAtTime(hours, -1800), { uv: 2, periodStart: -3600, periodEnd: 0 });
  assert.deepEqual(getUvForecastAtTime(hours, 0), { uv: 4, periodStart: 0, periodEnd: 3600 });
  assert.deepEqual(getUvForecastAtTime(hours, 1800), { uv: 4, periodStart: 0, periodEnd: 3600 });
  assert.deepEqual(getUvForecastAtTime(hours, 3599), { uv: 4, periodStart: 0, periodEnd: 3600 });
  assert.equal(getUvForecastAtTime(hours, 3600), null);
  assert.match(getHourlyUvGuidance(getUvForecastAtTime(hours, 1800).uv, null).actions.join(' '), /SPF 30\+/);
});

test('custom-time UV leaves missing intervals and forecast edges unavailable', () => {
  assert.equal(getUvForecastAtTime([hour(0, 2)], -3601), null);
  assert.equal(getUvForecastAtTime([hour(0, 2)], 1800), null);
  assert.equal(getUvForecastAtTime([hour(0, 2), hour(7200, 4)], 1800), null);
  assert.deepEqual(getUvForecastAtTime([hour(0, 2), hour(7200, 4)], 3600), {
    uv: 4, periodStart: 3600, periodEnd: 7200,
  });
});

test('custom-time choices require both a covered UV interval and a weather record', () => {
  const hours = [hour(0, 2), hour(3600, 4), hour(7200, 1)];
  assert.deepEqual(getOutlookTimeSlots(hours, 'UTC', 1).map(({ time }) => time), [1800, 3600, 5400]);
  assert.deepEqual(getOutlookTimeSlots([hour(0, 2), hour(7200, 4)], 'UTC', 1), []);
});

test('midnight custom-time UV uses the following local hour and keeps the last covered half-hour', () => {
  const start = Date.parse('2026-11-30T22:00:00Z') / 1000;
  const hours = [hour(start, 2), hour(start + 3600, 4), hour(start + 7200, 6)];
  const midnight = start + 3600; // Midnight in Ljubljana, UTC+1.
  assert.deepEqual(getUvForecastAtTime(hours, midnight), {
    uv: 6, periodStart: midnight, periodEnd: midnight + 3600,
  });
  assert.equal(getOutlookTimeSlots(hours, 'Europe/Ljubljana', start * 1000).at(-1).time, midnight + 1800);
});

function forecast(hours) {
  // Guidance fixtures below describe UV intervals by START time. Convert them
  // into real provider-shaped END timestamps, keeping weather at its own time.
  const weatherAt = new Map(hours.map((entry) => [entry.time, entry]));
  return {
    timezone: 'UTC',
    hours: [
      { ...hours[0], uv: 0, hourlyUv: 0 },
      ...hours.map((entry) => ({
        ...(weatherAt.get(entry.time + 3600) ?? {
          ...entry, cloudCover: null, windSpeed: null,
          precipitation: null, precipitationProbability: null,
        }),
        time: entry.time + 3600,
        uv: entry.uv,
        hourlyUv: entry.uv,
      })),
    ],
    daylight: [],
  };
}

function summarize(hours, start, end) {
  return summarizeOutingForecast(forecast(hours), new Date(start * 1000), new Date(end * 1000));
}

test('provider UV endpoints match the reported 07:52-11:52 outing', () => {
  const hours = [0.4, 0.3, 1.1, 1.9, 2.6, 2.9].map((uv, index) => hour((7 + index) * 3600, uv));
  const result = summarizeOutingForecast({ timezone: 'UTC', hours, daylight: [] },
    new Date((7 * 3600 + 52 * 60) * 1000), new Date((11 * 3600 + 52 * 60) * 1000));
  assert.equal(result.highestUv, 2.9);
  assert.ok(Math.abs(result.averageUv - 2.038333333333333) < 1e-10);
  assert.deepEqual(result.hours.map(({ sourceTime }) => sourceTime / 3600), [8, 9, 10, 11, 12]);
  assert.equal(result.coveredSeconds, 4 * 3600);
  const insight = getUvScoutInsight(result, 'UTC');
  assert.match(insight.takeawayBullets[0], /average 2\.0; highest 2\.9/);
  assert.match(insight.breakdown[1], /Highest UV is 2\.9 for about 52 minutes/);
});

test('UV intervals use original hourly means and respect exact end boundaries', () => {
  const hours = [hour(0, 0), hour(3600, 9, { hourlyUv: 2, temperature: 30 }), hour(7200, 8)];
  const result = summarizeOutingForecast({ timezone: 'UTC', hours, daylight: [] }, new Date(0), new Date(3600 * 1000));
  assert.equal(result.highestUv, 2);
  assert.equal(result.averageUv, 2);
  assert.equal(result.averageTemperature, 20);
  assert.deepEqual(result.hours.map(({ sourceTime }) => sourceTime), [3600]);
  assert.equal(getUvScoutInsight(result, 'UTC').practicalGuidance[0].title, 'Low UV');
});

test('UV coverage ends at the last source endpoint without inventing another hour', () => {
  const hours = [hour(0, 0), hour(3600, 4)];
  const result = summarizeOutingForecast({ timezone: 'UTC', hours, daylight: [] }, new Date(0), new Date(7200 * 1000));
  assert.equal(result.coveredSeconds, 3600);
  assert.deepEqual(result.missingIntervals, [{ start: 3600, end: 7200 }]);
  assert.equal(summarizeOutingForecast({ timezone: 'UTC', hours, daylight: [] },
    new Date(3600 * 1000), new Date(7200 * 1000)), null);
});

test('raw UV endpoints keep gaps and use cloud cover from the same physical interval', () => {
  const hours = [
    hour(0, 0, { cloudCover: 90 }),
    hour(3600, 5, { cloudCover: 20 }),
    hour(7200, 2, { cloudCover: 100 }),
    hour(14400, 8, { cloudCover: 0 }),
  ];
  const result = summarizeOutingForecast({ timezone: 'UTC', hours, daylight: [] }, new Date(0), new Date(14400 * 1000));
  assert.equal(result.coveredSeconds, 3 * 3600);
  assert.deepEqual(result.missingIntervals, [{ start: 7200, end: 10800 }]);
  const insight = getUvScoutInsight(result, 'UTC');
  assert.match(timingLines(insight)[0], /12:00 AM-1:00 AM and 3:00 AM-4:00 AM/);
  assert.match(insight.contextNotes.find(({ title }) => title === 'Cloudy hours').text, /12:00 AM-1:00 AM/);
  assert.doesNotMatch(insight.contextNotes.find(({ title }) => title === 'Cloudy hours').text, /1:00 AM-2:00 AM/);
});

test('a UV mean can cover an outing even when instantaneous weather is unavailable', () => {
  const hours = [hour(3600, 4)];
  const result = summarizeOutingForecast({ timezone: 'UTC', hours, daylight: [] }, new Date(0), new Date(3600 * 1000));
  assert.equal(result.highestUv, 4);
  assert.equal(result.coveredSeconds, 3600);
  assert.equal(result.averageTemperature, null);
  assert.equal(result.lowestTemperature, null);
  assert.equal(result.highestTemperature, null);
  assert.equal(result.averageWindSpeed, null);
});

test('outing preview uses the full hourly bins overlapping the selected time', () => {
  const hours = [hour(8 * 3600, 2), hour(9 * 3600, 4), hour(10 * 3600, 6), hour(11 * 3600, 8), hour(12 * 3600, 10)];
  const selected = summarize(hours, 9 * 3600 + 23 * 60, 10 * 3600 + 13 * 60);
  const endingAtHalfHour = summarize(hours, 9 * 3600 + 23 * 60, 11 * 3600 + 30 * 60);
  const endingAtBoundary = summarize(hours, 9 * 3600 + 23 * 60, 10 * 3600);

  assert.deepEqual(selected.hours.map(({ time, uv }) => [time, uv]), [[9 * 3600, 4], [10 * 3600, 6]]);
  assert.deepEqual(endingAtHalfHour.hours.map(({ time }) => time), [9 * 3600, 10 * 3600, 11 * 3600]);
  assert.deepEqual(endingAtBoundary.hours.map(({ time }) => time), [9 * 3600]);
});

function trendLines(insight) {
  return insight.breakdown;
}

function timingLines(insight) {
  return insight.practicalGuidance
    .filter(({ title }) => title === 'Clothing and shade' || title === 'Strongest hours')
    .flatMap(({ subItems }) => subItems ?? []);
}

function actionText(insight, title) {
  const action = insight.practicalGuidance.find((item) => item.title === title);
  assert.ok(action, `Expected ${title} protection step`);
  return action.text;
}

test('WHO reference returns its three general action bands', () => {
  const table = getWhoGuidanceTable();

  assert.deepEqual(table.bands.map(({ range }) => range), ['0-2', '3-7', '8+']);
  assert.ok(table.bands.every(({ actions }) => actions.length > 0));
  assert.doesNotMatch(table.bands[0].actions.join(' '), /the forecast stays/i);
});

test('UV display category rounds decimal values with .5 upward', () => {
  assert.equal(getUvCategory(2.4).key, 'low');
  assert.equal(getUvCategory(2.5).key, 'moderate');
  assert.equal(getUvCategory(5.5).key, 'high');
});

test('single-hour descriptions match the displayed category while actions use raw UV', () => {
  const belowRoundingBoundary = getHourlyUvGuidance(2.4, 40);
  const atRoundingBoundary = getHourlyUvGuidance(2.5, 40);
  const low = getHourlyUvGuidance(2.9, 40);
  const moderate = getHourlyUvGuidance(3, 40);
  const nearHigh = getHourlyUvGuidance(5.9, 40);
  const high = getHourlyUvGuidance(6, 40);
  const nearVeryHigh = getHourlyUvGuidance(7.9, 40);
  const veryHigh = getHourlyUvGuidance(8, 40);
  const nearExtreme = getHourlyUvGuidance(10.9, 40);
  const extreme = getHourlyUvGuidance(11, 40);

  assert.equal(atRoundingBoundary.category, 'Moderate');
  assert.equal(atRoundingBoundary.meaning, moderate.meaning);
  assert.equal(low.category, 'Moderate');
  assert.equal(low.meaning, moderate.meaning);
  assert.notEqual(low.meaning, belowRoundingBoundary.meaning);
  assert.match(low.actions[0], /no extra sun protection/i);
  assert.match(moderate.actions.join(' '), /SPF 30\+/i);
  assert.equal(nearHigh.meaning, high.meaning);
  assert.equal(nearVeryHigh.meaning, veryHigh.meaning);
  assert.doesNotMatch(nearVeryHigh.actions.join(' '), /limit direct sun/i);
  assert.match(veryHigh.actions.join(' '), /limit direct sun/i);
  assert.equal(nearExtreme.meaning, extreme.meaning);
});

test('single-hour cloud reminder follows the UV and cloud thresholds', () => {
  assert.equal(getHourlyUvGuidance(2, 100).cloudNote, null);
  assert.equal(getHourlyUvGuidance(5, 75).cloudNote, null);
  assert.match(getHourlyUvGuidance(5, 76).cloudNote, /cloud cover/i);
  assert.equal(getHourlyUvGuidance(5, null).cloudNote, null);
});

test('gust averages use preceding-hour maxima and weight only the selected overlap', () => {
  const hours = [
    hour(0, 2, { windGust: 999 }),
    hour(3600, 2, { windGust: 12 }),
    hour(7200, 2, { windGust: 36 }),
    hour(10800, 2, { windGust: 90 }),
  ];
  const result = summarizeOutingForecast({ timezone: 'UTC', hours, daylight: [] },
    new Date(1800 * 1000), new Date(7200 * 1000));
  assert.equal(result.averageHourlyGustPeak, 28);
  assert.equal(result.lowestHourlyGustPeak, 12);
  assert.equal(result.highestHourlyGustPeak, 36);
});

test('gust averages preserve zero and exclude missing or invalid hourly peaks', () => {
  const hours = [
    hour(0, 2), hour(3600, 2, { windGust: 0 }),
    hour(7200, 2, { windGust: null }), hour(10800, 2, { windGust: 20 }),
    hour(14400, 2, { windGust: -1 }), hour(18000, 2, { windGust: undefined }),
  ];
  const result = summarizeOutingForecast({ timezone: 'UTC', hours, daylight: [] },
    new Date(0), new Date(18000 * 1000));
  assert.equal(result.averageHourlyGustPeak, 10);
  assert.equal(result.lowestHourlyGustPeak, 0);
  assert.equal(result.highestHourlyGustPeak, 20);
  const missing = summarize([hour(0, 2)], 0, 3600);
  assert.equal(missing.averageHourlyGustPeak, null);
  assert.equal(missing.lowestHourlyGustPeak, null);
  assert.equal(missing.highestHourlyGustPeak, null);
});

test('outing wind weights partial hours and excludes the end boundary from its range', () => {
  const result = summarize([
    hour(0, 2, { windSpeed: 0 }),
    hour(3600, 2, { windSpeed: 20 }),
    hour(7200, 2, { windSpeed: 100 }),
  ], 1800, 7200);
  assert.equal(result.averageWindSpeed, 20 * 3600 / 5400);
  assert.equal(result.lowestWindSpeed, 0);
  assert.equal(result.highestWindSpeed, 20);
});

test('outing wind excludes missing readings without treating calm wind as missing', () => {
  const result = summarize([
    hour(0, 2, { windSpeed: null }),
    hour(3600, 2, { windSpeed: 0 }),
  ], 0, 7200);
  assert.equal(result.averageWindSpeed, 0);
  assert.equal(result.lowestWindSpeed, 0);
  assert.equal(result.highestWindSpeed, 0);

  const missing = summarize([hour(0, 2, { windSpeed: null })], 0, 3600);
  assert.equal(missing.averageWindSpeed, null);
  assert.equal(missing.lowestWindSpeed, null);
  assert.equal(missing.highestWindSpeed, null);
});

test('outing averages weight partial first and last hours by their overlap', () => {
  const result = summarize([
    hour(0, 2, { temperature: 10 }),
    hour(3600, 6, { temperature: 20 }),
  ], 1800, 5400);

  assert.equal(result.coveredSeconds, 3600);
  assert.equal(result.highestUv, 6);
  assert.equal(result.highestUvTime, 3600);
  assert.equal(result.averageUv, 4);
  assert.equal(result.averageTemperature, 15);

  const insight = getUvScoutInsight(result, 'UTC');
  assert.match(insight.takeawayBullets[0], /highest hourly UV is for 1:00 AM-2:00 AM/i);
  assert.equal(insight.breakdown.length, 3);
  assert.match(trendLines(insight)[0], /starts at 2\.0 and ends at 6\.0/);
  assert.match(trendLines(insight)[0], /average is 4\.0/);
  assert.match(trendLines(insight)[1], /Highest UV is 6\.0 for about 30 minutes/);
  assert.match(trendLines(insight)[1], /1:00 AM-1:30 AM/);
  assert.doesNotMatch(insight.breakdown.join(' '), /Thu|Jan/);
  assert.match(trendLines(insight)[2], /Lowest UV is 2\.0 for about 30 minutes/);
  assert.match(actionText(insight, 'Clothing and shade'), /UV reaches 3 or higher for about 30 minutes/);
  assert.match(timingLines(insight)[0], /1:00 AM-1:30 AM/);
});

test('missing forecast time is disclosed and separates elevated UV periods', () => {
  const result = summarize([hour(0, 4), hour(7200, 4)], 0, 10800);
  const insight = getUvScoutInsight(result, 'UTC');

  assert.equal(result.coveredSeconds, 7200);
  assert.deepEqual(result.missingIntervals, [{ start: 3600, end: 7200 }]);
  assert.match(insight.coverageMessage, /2 hours of the planned 3 hours/);
  assert.match(insight.takeawayBullets[1], /around 12:00 AM to around 1:00 AM.*around 2:00 AM to around 3:00 AM/i);
  assert.match(insight.takeawayBullets[1], /cover exposed skin/i);
  assert.ok(insight.practicalGuidance.every((item) => item.title && item.text));
  assert.match(actionText(insight, 'Clothing and shade'), /2 separate stretches, totaling about 2 hours/);
  assert.match(timingLines(insight)[0], /12:00 AM-1:00 AM and 2:00 AM-3:00 AM/);
});

test('breakdown describes a sustained peak across consecutive forecast hours', () => {
  const insight = getUvScoutInsight(summarize([
    hour(0, 2), hour(3600, 6), hour(7200, 6), hour(10800, 1),
  ], 0, 14400), 'UTC');

  assert.match(trendLines(insight)[0], /starts at 2\.0 and ends at 1\.0/);
  assert.match(trendLines(insight)[0], /average is 3\.8/);
  assert.match(trendLines(insight)[1], /Highest UV is 6\.0 for about 2 hours/);
  assert.match(trendLines(insight)[1], /1:00 AM-3:00 AM/);
  assert.match(trendLines(insight)[2], /Lowest UV is 1\.0 for about 1 hour/);
  assert.match(trendLines(insight)[3], /remaining forecast hours, UV is 2\.0 for about 1 hour/);
  assert.match(actionText(insight, 'Clothing and shade'), /UV reaches 3 or higher for about 2 hours/);
  assert.match(trendLines(insight)[4], /UV stays below 3 for about 2 hours in total/);
  assert.equal(insight.breakdown.length, 5);
});

test('UV trend totals separated minima and a range of intervening values', () => {
  const insight = getUvScoutInsight(summarize([
    hour(0, 1), hour(3600, 2), hour(7200, 3), hour(10800, 5),
    hour(14400, 5), hour(18000, 1),
  ], 0, 21600), 'UTC');

  assert.match(trendLines(insight)[1], /Highest UV is 5\.0 for about 2 hours/);
  assert.match(trendLines(insight)[2], /Lowest UV is 1\.0 for about 2 hours/);
  assert.match(trendLines(insight)[2], /12:00 AM-1:00 AM and 5:00 AM-6:00 AM/);
  assert.match(trendLines(insight)[3], /remaining forecast hours, UV ranges from 2\.0 to 3\.0 for about 2 hours/);
  assert.match(actionText(insight, 'Clothing and shade'), /UV reaches 3 or higher for about 3 hours/);
  assert.match(trendLines(insight)[4], /UV stays below 3 for about 3 hours in total/);
  assert.match(trendLines(insight)[4], /12:00 AM-2:00 AM and 5:00 AM-6:00 AM/);
});

test('opening takeaway includes the low-UV protection outcome and keeps Protection steps', () => {
  const low = getUvScoutInsight(summarize([hour(0, 2)], 0, 3600), 'UTC');
  const high = getUvScoutInsight(summarize([hour(0, 8), hour(3600, 2)], 0, 7200), 'UTC');

  for (const insight of [low, high]) {
    assert.ok(insight.takeawayBullets.length >= 2);
    assert.equal(insight.takeawayBullets.join(' '), insight.takeaway);
    assert.ok(insight.takeawayBullets.every((bullet) => bullet.length > 0));
  }
  assert.equal(low.takeawayBullets.length, 2);
  assert.match(low.takeawayBullets[1], /no extra sun protection/i);
  assert.match(actionText(low, 'Low UV'), /do not need to add sunscreen/i);
  assert.match(low.takeawayBullets[0], /average 2\.0; highest 2\.0/i);
  assert.match(high.takeawayBullets[0], /ranges from 2\.0 to 8\.0 \(average 5\.0\)/i);
  assert.match(high.takeawayBullets[1], /around 12:00 AM to around 1:00 AM.*limit direct sun/i);
  assert.match(high.takeawayBullets[1], /around 1:00 AM to around 2:00 AM.*no extra sun protection/i);
  assert.match(high.takeawayBullets[1], /SPF 30\+/i);
});

test('opening protection changes with the forecast windows without repeating the UV profile', () => {
  const insight = getUvScoutInsight(summarize([
    hour(0, 1), hour(3600, 5), hour(7200, 9), hour(10800, 2),
  ], 0, 14400), 'UTC');
  const protection = insight.takeawayBullets[1];

  assert.match(protection, /12:00 AM to around 1:00 AM.*no extra sun protection/i);
  assert.match(protection, /1:00 AM to around 2:00 AM.*seek shade.*SPF 30\+/i);
  assert.match(protection, /2:00 AM to around 3:00 AM.*prioritize shade.*limit direct sun/i);
  assert.match(protection, /3:00 AM to around 4:00 AM.*no extra sun protection/i);
  assert.doesNotMatch(protection, /average|highest forecast hour/i);
  assert.ok(protection.indexOf('around 12:00 AM') < protection.indexOf('around 1:00 AM to'));
  assert.ok(protection.indexOf('around 1:00 AM to') < protection.indexOf('around 2:00 AM to'));
  assert.ok(protection.indexOf('around 2:00 AM to') < protection.indexOf('around 3:00 AM to'));
});

test('opening protection uses weekday names when its windows cross midnight', () => {
  const insight = getUvScoutInsight(summarize([
    hour(23 * 3600, 5), hour(24 * 3600, 8),
  ], 23 * 3600, 25 * 3600), 'UTC');

  assert.match(insight.takeawayBullets[1], /around Thursday 11:00 PM to around Friday 12:00 AM/i);
  assert.match(insight.takeawayBullets[1], /around Friday 12:00 AM to around 1:00 AM.*limit direct sun/i);
  assert.doesNotMatch(insight.takeawayBullets.join(' '), /Jan|\b1\b,?\s+11:00 PM/i);
  assert.match(timingLines(insight)[0], /Thursday 11:00 PM-Friday 1:00 AM/i);
  assert.match(actionText(insight, 'Sunscreen'), /UV is 3 or higher when this outing starts/i);
});

test('overnight advice identifies the peak and later sunscreen start by weekday', () => {
  const insight = getUvScoutInsight(summarize([
    hour(22 * 3600, 1), hour(23 * 3600, 1),
    hour(24 * 3600, 6), hour(25 * 3600, 6),
  ], 22 * 3600, 26 * 3600), 'UTC');

  assert.match(insight.takeawayBullets[0], /highest hourly UV is for Friday 12:00 AM-1:00 AM/i);
  assert.match(actionText(insight, 'Sunscreen'), /first forecast UV 3\+ period begins at Friday 12:00 AM/i);
  assert.match(insight.breakdown[1], /Friday 12:00 AM-2:00 AM/i);
  assert.match(timingLines(insight)[0], /Friday 12:00 AM-2:00 AM/i);
  assert.doesNotMatch(insight.breakdown.join(' '), /Jan/);
});

test('opening protection rounds start down and end up to local half hours only for display', () => {
  const insight = getUvScoutInsight(summarize([
    hour(3600, 5), hour(7200, 5), hour(10800, 5), hour(14400, 5),
  ], 3600 + 53 * 60, 4 * 3600 + 54 * 60), 'UTC');

  assert.match(insight.takeawayBullets[1], /around 1:30 AM to around 5:00 AM/i);
  assert.match(timingLines(insight)[0], /1:53 AM-4:54 AM/i);
});

test('rounding a single-day outing end to midnight does not add a weekday', () => {
  const insight = getUvScoutInsight(summarize([
    hour(22 * 3600, 5), hour(23 * 3600, 5),
  ], 22 * 3600 + 10 * 60, 23 * 3600 + 40 * 60), 'UTC');

  assert.match(insight.takeawayBullets[1], /around 10:00 PM to around 12:00 AM/i);
  assert.doesNotMatch(insight.takeawayBullets.join(' '), /Thursday|Friday|Jan/);
});

test('opening half-hour rounding follows local time in quarter-hour-offset zones', () => {
  const day = Date.UTC(2026, 9, 15) / 1000;
  const insight = getUvScoutInsight(summarize([
    hour(day, 5),
  ], day + 8 * 60, day + 54 * 60), 'Asia/Kathmandu');

  assert.match(insight.takeawayBullets[1], /around 5:30 AM to around 7:00 AM/i);
});

test('changing low UV still gets a numerical outing description without protection windows', () => {
  const insight = getUvScoutInsight(summarize([
    hour(0, 1), hour(3600, 2), hour(7200, 1),
  ], 0, 10800), 'UTC');

  assert.match(trendLines(insight)[0], /average is 1\.3/);
  assert.match(trendLines(insight)[1], /Highest UV is 2\.0 for about 1 hour/);
  assert.match(trendLines(insight)[1], /1:00 AM-2:00 AM/);
  assert.match(insight.takeaway, /below 3 throughout this outing/);
  assert.deepEqual(timingLines(insight), []);
});

test('precipitation totals include only complete preceding-hour amounts', () => {
  const result = summarize([
    hour(0, 1),
    hour(3600, 2, { precipitation: 0.4, precipitationProbability: 30 }),
    hour(7200, 2, { precipitation: 1.2, precipitationProbability: 70 }),
  ], 0, 7200);

  assert.equal(result.completePrecipitationHours, 2);
  assert.equal(result.partialPrecipitationHours, 0);
  assert.equal(result.expectedPrecipitationMm, 1.6);
  assert.equal(result.peakHourlyPrecipitationProbability, 70);
});

test('outing precipitation marks excluded partial hours', () => {
  const result = summarize([
    hour(0, 1, { precipitation: 0.5 }),
    hour(3600, 2, { precipitation: 1.0 }),
    hour(7200, 2, { precipitation: 2.0 }),
  ], 1800, 9000);

  assert.equal(result.completePrecipitationHours, 1);
  assert.equal(result.partialPrecipitationHours, 2);
  assert.equal(result.expectedPrecipitationMm, 2.0);
});

test('action guidance gives concrete protection steps for moderate and very high UV', () => {
  const moderate = getUvScoutInsight(summarize([hour(0, 5), hour(3600, 5)], 0, 7200), 'UTC');
  const veryHigh = getUvScoutInsight(summarize([hour(0, 8)], 0, 1800), 'UTC');
  const moderateActions = moderate.practicalGuidance.map(({ text }) => text).join(' ');
  const veryHighAction = veryHigh.practicalGuidance.find(({ title }) => title === 'Strongest hours');

  assert.match(moderateActions, /broad-brimmed hat/i);
  assert.match(moderateActions, /broad-spectrum SPF 30\+/i);
  assert.doesNotMatch(moderateActions, /12:00 AM-2:00 AM/i);
  assert.match(timingLines(moderate)[0],
    /12:00 AM-2:00 AM/i);
  assert.match(timingLines(veryHigh)[1],
    /12:00 AM-12:30 AM/i);
  assert.doesNotMatch(veryHighAction.text, /12:00 AM-12:30 AM/i);
  assert.match(veryHighAction.text, /prioritize shade/i);
  assert.match(veryHighAction.text, /UV reaches 8 or higher for about 30 minutes/i);
  assert.match(veryHigh.takeawayBullets[1], /around 12:00 AM to around 12:30 AM/i);
  assert.match(veryHigh.takeaway, /limit direct sun/i);
  assert.deepEqual(moderate.practicalGuidance.map(({ title }) => title), [
    'Sunscreen', 'Clothing and shade', 'Reapply sunscreen',
  ]);
  assert.deepEqual(veryHigh.practicalGuidance.map(({ title }) => title), [
    'Sunscreen', 'Clothing and shade', 'Strongest hours', 'Reapply sunscreen',
  ]);
});

test('very cloudy hours overlapping elevated UV add a targeted cloud-context action only', () => {
  const overlap = getUvScoutInsight(summarize([
    hour(0, 5, { cloudCover: 90 }),
    hour(3600, 5, { cloudCover: 40 }),
    hour(7200, 2, { cloudCover: 100 }),
  ], 0, 10800), 'UTC');
  const cloudAction = overlap.contextNotes.find(({ title }) => title === 'Cloudy hours');

  assert.match(cloudAction.text, /despite heavy cloud cover/i);
  assert.match(cloudAction.text, /12:00 AM-1:00 AM/i);
  assert.equal(cloudAction.text.includes('1:00 AM-2:00 AM'), false);
  assert.match(cloudAction.text, /keep UV protection in place/i);

  const noOverlap = getUvScoutInsight(summarize([
    hour(0, 2, { cloudCover: 100 }),
    hour(3600, 5, { cloudCover: 40 }),
  ], 0, 7200), 'UTC');
  assert.equal(noOverlap.contextNotes.some(({ title }) => title === 'Cloudy hours'), false);
  assert.equal(overlap.practicalGuidance.some(({ title }) => title === 'Cloudy hours'), false);
  assert.equal(overlap.contextNotes.some(({ title }) => title === 'Bright surfaces'), true);
});

test('sunscreen reapplication advice does not depend on cumulative elevated-UV duration', () => {
  const briefHighThenLow = getUvScoutInsight(summarize([
    hour(0, 8), hour(3600, 0), hour(7200, 0), hour(10800, 0), hour(14400, 0),
  ], 0, 18000), 'UTC');
  const lateElevatedHour = getUvScoutInsight(summarize([
    hour(0, 0), hour(3600, 0), hour(7200, 0), hour(10800, 0), hour(14400, 5),
  ], 0, 18000), 'UTC');
  const sustainedModerate = getUvScoutInsight(summarize([
    hour(0, 7), hour(3600, 7), hour(7200, 7), hour(10800, 7),
  ], 0, 14400), 'UTC');
  const briefActions = briefHighThenLow.practicalGuidance;
  const briefSunscreen = briefActions.find(({ title }) => title === 'Sunscreen');
  const lateSunscreen = lateElevatedHour.practicalGuidance.find(({ title }) => title === 'Sunscreen');
  const sustainedSunscreen = sustainedModerate.practicalGuidance
    .find(({ title }) => title === 'Sunscreen');

  const briefReapplication = briefActions.find(({ title }) => title === 'Reapply sunscreen');
  const sustainedReapplication = sustainedModerate.practicalGuidance
    .find(({ title }) => title === 'Reapply sunscreen');

  assert.match(briefReapplication.text, /reapply at least every two hours/i);
  assert.match(briefReapplication.text, /follow the product label/i);
  assert.match(briefReapplication.text, /sooner after swimming, sweating, or towel drying/i);
  assert.match(lateSunscreen.text, /first forecast UV 3\+ period begins at 4:00 AM/i);
  assert.match(lateSunscreen.text, /before then/i);
  assert.doesNotMatch(lateSunscreen.text, /Thursday|Jan/);
  assert.match(briefSunscreen.text, /UV is 3 or higher when this outing starts/i);
  assert.equal(briefSunscreen.text, sustainedSunscreen.text);
  assert.match(sustainedReapplication.text, /reapply at least every two hours/i);
  assert.equal(briefReapplication.text, sustainedReapplication.text);
  assert.equal(sustainedModerate.practicalGuidance.filter(({ title }) => title === 'Sunscreen').length, 1);
  assert.match(briefHighThenLow.takeawayBullets[1], /around 12:00 AM to around 1:00 AM.*limit direct sun/i);
});

test('low UV keeps protection advice in both guidance and steps, while sunscreen starts at raw UV 3', () => {
  const low = getUvScoutInsight(summarize([hour(0, 2)], 0, 1800), 'UTC');
  const briefElevated = getUvScoutInsight(summarize([hour(0, 3)], 0, 1800), 'UTC');
  const elevatedSunscreen = briefElevated.practicalGuidance
    .find(({ title }) => title === 'Sunscreen');

  assert.equal(low.practicalGuidance.length, 1);
  assert.equal(low.contextNotes.length, 0);
  assert.match(low.takeaway, /stays below 3 throughout/i);
  assert.match(low.takeaway, /no extra sun protection/i);
  assert.match(actionText(low, 'Low UV'), /do not need to add sunscreen/i);
  assert.match(trendLines(low)[0], /UV stays at 2\.0/);
  assert.match(trendLines(low)[0], /average is also 2\.0/);
  assert.deepEqual(timingLines(low), []);
  assert.match(elevatedSunscreen.text, /SPF 30\+/i);
  assert.equal(briefElevated.practicalGuidance.some(({ title }) => title === 'Reapply sunscreen'), true);
});

test('protection rules use raw UV 3 and 8 boundaries', () => {
  const adviceAt = (uv) => getUvScoutInsight(summarize([hour(0, uv)], 0, 3600), 'UTC');

  assert.match(adviceAt(2.9).takeaway, /no extra sun protection/i);
  assert.equal(adviceAt(3).practicalGuidance.some(({ title }) => title === 'Sunscreen'), true);
  assert.equal(adviceAt(7.9).practicalGuidance.some(({ title }) => title === 'Strongest hours'), false);
  assert.equal(adviceAt(8).practicalGuidance.some(({ title }) => title === 'Strongest hours'), true);
});

test('UV guidance omits category-rounding explanations', () => {
  for (const uv of [2.4, 2.9, 3, 7.9, 8]) {
    assert.equal('categoryNote' in getHourlyUvGuidance(uv, null), false);
    assert.equal('categoryNote' in getUvScoutInsight(summarize([hour(0, uv)], 0, 3600), 'UTC'), false);
  }
  const adviceAt = (uv) => getUvScoutInsight(summarize([hour(0, uv)], 0, 3600), 'UTC');

  assert.match(adviceAt(2.9).takeaway, /no extra sun protection/i);
  assert.equal(adviceAt(7.9).practicalGuidance.some(({ title }) => title === 'Strongest hours'), false);
});

test('a brief UV 8 window does not describe a mostly low-UV outing as all high UV', () => {
  const result = getUvScoutInsight(summarize([
    hour(0, 8), hour(3600, 0), hour(7200, 0), hour(10800, 0), hour(14400, 0),
  ], 2700, 18000), 'UTC');

  assert.match(result.takeawayBullets[1], /around 12:30 AM to around 1:00 AM.*limit direct sun/i);
  assert.match(result.takeawayBullets[0], /average 0\.5/i);
  assert.equal(result.practicalGuidance.some(({ title }) => title === 'Strongest hours'), true);
  assert.equal(result.practicalGuidance.some(({ title }) => title === 'Lower UV hours'), false);
  assert.match(result.breakdown[2], /Lowest UV is 0\.0 for about 4 hours/i);
  assert.match(result.breakdown[2], /1:00 AM-5:00 AM/i);
  assert.match(result.takeawayBullets[1], /no extra sun protection/i);
  assert.equal(result.practicalGuidance.some(({ title }) => title === 'Sunscreen'), true);
  assert.doesNotMatch(result.takeaway, /5 hours at UV 8\+/i);
  assert.match(actionText(result, 'Clothing and shade'), /UV reaches 3 or higher for about 15 minutes/);
  assert.match(actionText(result, 'Strongest hours'), /UV reaches 8 or higher for about 15 minutes/);
  assert.match(timingLines(result)[1], /12:45 AM-1:00 AM/);
  assert.equal(result.practicalGuidance.some(({ title }) => title === 'Clothing and shade'), true);
  assert.equal(result.practicalGuidance.some(({ title }) => title === 'Strongest hours'), true);
});

test('missing later forecast never turns a known UV 3+ period into a low-UV result', () => {
  const result = getUvScoutInsight(summarize([hour(0, 4)], 0, 10800), 'UTC');

  assert.match(result.coverageMessage, /1 hour of the planned 3 hours/i);
  assert.match(result.takeaway, /1 hour/i);
  assert.match(trendLines(result)[0], /1 hour with forecast data/);
  assert.equal(result.practicalGuidance.some(({ title }) => title === 'Sunscreen'), true);
  assert.doesNotMatch(result.takeaway, /stays below 3/i);
});

test('low UV with incomplete coverage limits its recommendation to known hours', () => {
  const result = getUvScoutInsight(summarize([hour(0, 1)], 0, 7200), 'UTC');

  assert.equal(result.practicalGuidance.length, 1);
  assert.match(actionText(result, 'Low UV'), /during the hours with forecast data/i);
  assert.match(result.takeaway, /1 hour with forecast data/i);
  assert.doesNotMatch(result.takeaway, /throughout/i);
  assert.match(result.coverageMessage, /remaining time has no forecast/i);
  assert.match(trendLines(result)[0], /1 hour with forecast data/);
});

test('separated elevated periods stay distinct and long timing lists stay brief', () => {
  const separated = getUvScoutInsight(summarize([
    hour(0, 4), hour(3600, 1), hour(7200, 4), hour(10800, 1),
    hour(14400, 4), hour(18000, 1), hour(21600, 4),
  ], 0, 25200), 'UTC');
  const protection = separated.practicalGuidance.find(({ title }) => title === 'Clothing and shade');
  const sunscreen = separated.practicalGuidance.find(({ title }) => title === 'Sunscreen');

  assert.match(separated.takeawayBullets[1], /around 12:00 AM to around 1:00 AM.*around 2:00 AM to around 3:00 AM.*around 4:00 AM to around 5:00 AM.*around 6:00 AM to around 7:00 AM/i);
  assert.equal((separated.takeawayBullets[1].match(/cover exposed skin/g) ?? []).length, 1);
  assert.equal((separated.takeawayBullets[1].match(/no extra sun protection/g) ?? []).length, 1);
  assert.match(protection.text, /4 separate stretches, totaling about 4 hours/);
  assert.doesNotMatch(protection.text, /Timing:/i);
  assert.match(timingLines(separated)[0], /and 2 more periods/i);
  assert.match(sunscreen.text, /SPF 30\+/i);
  assert.match(separated.practicalGuidance.find(({ title }) => title === 'Reapply sunscreen').text,
    /reapply at least every two hours/i);
  assert.doesNotMatch(sunscreen.text, /continuous|extended elevated/i);
});

const { getOutingUvBrief } = require(`${domainBuild}/guidance/getOutingUvBrief.js`);

test('Now and Custom briefing retain category meanings and raw protection thresholds', () => {
  const low = getHourlyUvGuidance(2.8, 90);
  assert.equal(low.briefBullets[0].text, low.meaning);
  assert.equal(low.briefBullets.some(({ title }) => title === 'Sunscreen'), false);
  assert.equal(low.briefBullets.some(({ title }) => title === 'Cloudy hours'), false);
  for (const uv of [3, 7.9, 8]) {
    const result = getHourlyUvGuidance(uv, 90);
    const joined = result.briefBullets.map(({ text }) => text).join(' ');
    for (const phrase of ['cover exposed skin', 'broad-brimmed hat', 'UV-protective sunglasses', 'SPF 30+', 'generously', 'uncovered skin', 'before going outside']) {
      assert.ok(joined.toLowerCase().includes(phrase.toLowerCase()), phrase);
    }
    assert.equal(result.briefBullets.filter(({ title }) => title === 'Cloudy hours').length, 1);
    assert.equal(result.briefBullets.some(({ title }) => title === 'Extra care'), uv >= 8);
  }
});

test('Compact outing retains a brief high peak, lower-UV hours, sunscreen qualifiers, and duration', () => {
  const summary = summarize([hour(0, 9), hour(3600, 1), hour(7200, 1), hour(10800, 1)], 0, 14400);
  const full = getUvScoutInsight(summary, 'UTC');
  const brief = getOutingUvBrief(summary, full, 'UTC');
  const opening = brief.takeawayBullets.map(({ text }) => text).join(' ');
  assert.match(opening, /peak category Very high/);
  assert.match(opening, /UV 8\+.*limit direct sun/);
  assert.match(opening, /UV below 3.*most people.*no extra/);
  const highest = brief.breakdown.find(({ title }) => title === 'Highest UV');
  assert.match(highest.text, /9.0.*12:00 AM-1:00 AM.*1 hour/);
  assert.match(brief.breakdown.find(({ title }) => title === 'Lowest UV').text, /3 hours/);
  const sunscreen = brief.practicalGuidance.find(({ title }) => title === 'Sunscreen').text;
  for (const phrase of ['Before the outing', 'broad-spectrum', 'SPF 30+', 'generously', 'uncovered skin']) assert.ok(sunscreen.toLowerCase().includes(phrase.toLowerCase()), phrase);
  const reapply = brief.practicalGuidance.find(({ title }) => title === 'Reapply sunscreen').text;
  for (const phrase of ['If using sunscreen', 'product label', 'at least every 2 hours', 'swimming', 'sweating', 'towel drying']) assert.ok(reapply.includes(phrase));
  assert.equal(brief.contextNotes.length, full.contextNotes.length);
});

test('Compact outing preserves missing coverage, gaps, and weekday timing across midnight', () => {
  const start = Date.parse('2026-01-01T23:00:00Z') / 1000;
  const summary = summarize([hour(start, 9), hour(start + 7200, 9), hour(start + 10800, 1)], start, start + 14400);
  const full = getUvScoutInsight(summary, 'UTC');
  const brief = getOutingUvBrief(summary, full, 'UTC');
  assert.match(brief.coverageMessage, /3 hours of 4 hours.*remaining hours have no forecast/);
  const timing = brief.takeawayBullets.map(({ text }) => text).join(' ');
  assert.match(timing, /Thursday 11:00 PM/);
  assert.match(timing, /Friday/);
  const extra = brief.practicalGuidance.find(({ title }) => title === 'Strongest hours');
  assert.ok(extra.subItems.includes('2 separate periods'));
  assert.match(extra.text, /2 hours/);
  const cloud = brief.contextNotes.find(({ title }) => title === 'Cloudy hours');
  assert.equal(cloud?.text, full.contextNotes.find(({ title }) => title === 'Cloudy hours')?.text);
});
