const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getDailyUvForecast, getForecastDayRange } = require('../node_modules/.cache/uv-scout-domain-tests/domain/forecast/getDailyUvForecast.js');
const { getDailyUvGroups } = require('../node_modules/.cache/uv-scout-domain-tests/domain/forecast/getDailyUvGroups.js');

function hoursFor(range, uv = 2) {
  return Array.from({ length: (range.end - range.start) / 3600 }, (_, index) => ({
    time: range.start + (index + 1) * 3600, hourlyUv: uv, uv: 99,
  }));
}

test('Daily includes the whole local day, using hourly means and the midnight endpoint', () => {
  const now = Date.parse('2026-11-30T18:15:00Z') / 1000;
  const range = getForecastDayRange(now, 'Europe/Ljubljana', 0);
  const hours = hoursFor(range);
  hours[2].hourlyUv = 5;
  hours[3].hourlyUv = 5;
  const daily = getDailyUvForecast(hours, now, 'Europe/Ljubljana', 0);
  assert.equal(daily.intervals.length, 24);
  assert.equal(daily.peakUv, 5);
  assert.deepEqual(daily.peakWindows, [{ start: range.start + 7200, end: range.start + 14400 }]);
  assert.equal(daily.intervals.at(-1).sourceTime, range.end);
  assert.equal(daily.complete, true);
  assert.equal(daily.coveredSeconds, 86400);
});

test('Daily uses real 23/25-hour DST days and includes the last interval', () => {
  for (const [date, count] of [['2026-03-29', 23], ['2026-10-25', 25]]) {
    const now = Date.parse(`${date}T12:00:00Z`) / 1000;
    const range = getForecastDayRange(now, 'Europe/Ljubljana', 0);
    const daily = getDailyUvForecast(hoursFor(range), now, 'Europe/Ljubljana', 0);
    assert.equal(daily.intervals.length, count);
    assert.equal(daily.coveredSeconds, count * 3600);
    assert.equal(daily.complete, true);
  }
});

test('Daily excludes adjacent days and reports unavailable or missing original UV', () => {
  const now = Date.parse('2026-12-31T23:30:00Z') / 1000;
  const range = getForecastDayRange(now, 'Asia/Kathmandu', 1);
  assert.equal(range.date, '2027-01-02');
  const hours = hoursFor(range);
  hours[4].hourlyUv = undefined;
  hours.push({ time: range.start, hourlyUv: 90 }, { time: range.end + 3600, hourlyUv: 90 });
  const daily = getDailyUvForecast(hours, now, 'Asia/Kathmandu', 1);
  assert.equal(daily.peakUv, 2);
  assert.equal(daily.coveredSeconds, 23 * 3600);
  assert.equal(daily.complete, false);
  assert.equal(getDailyUvForecast([], now, 'UTC', 0).peakUv, null);
});

test('Daily UV groups form four contiguous natural periods from positive daylight UV', () => {
  const now = Date.parse('2026-11-30T00:00:00Z') / 1000;
  const range = getForecastDayRange(now, 'UTC', 0);
  const hours = hoursFor(range, 0);
  // 6 AM–6 PM is daylight. Each rising forecast hour contributes a distinct UV amount.
  for (let hour = 6; hour < 18; hour += 1) hours[hour].hourlyUv = hour - 5;
  const daily = getDailyUvForecast(hours, now, 'UTC', 0);
  const daylight = [{ date: range.date, sunrise: range.start + 6 * 3600, sunset: range.start + 18 * 3600 }];

  const fullDay = getDailyUvGroups(daily, daylight, 'full-day', now);
  assert.equal(fullDay.status, 'available');
  assert.equal(fullDay.daylightHours, 12);
  assert.equal(fullDay.coveredHours, 12);
  assert.deepEqual(fullDay.groups.map(({ label }) => label), ['Low', 'Low–mid', 'Mid–high', 'High']);
  assert.equal(fullDay.groups.length, 4);
  assert.equal(fullDay.groups[0].timeRanges[0].start, range.start + 6 * 3600);
  assert.equal(fullDay.groups.at(-1).timeRanges.at(-1).end, range.start + 18 * 3600);
  for (let index = 0; index < fullDay.groups.length; index += 1) {
    const group = fullDay.groups[index];
    assert.equal(group.timeRanges.length, 1);
    assert.ok(group.minimumUv > 0);
    assert.ok(group.minimumUv <= group.averageUv && group.averageUv <= group.maximumUv);
    if (index > 0) assert.equal(fullDay.groups[index - 1].timeRanges[0].end, group.timeRanges[0].start);
  }

  const remaining = getDailyUvGroups(daily, daylight, 'remaining-day', range.start + 9.5 * 3600);
  assert.equal(remaining.daylightHours, 8.5);
  assert.equal(remaining.coveredHours, 8.5);
  assert.equal(remaining.groups[0].timeRanges[0].start, range.start + 9.5 * 3600);
});

test('Daily UV summary reports no daylight for a nighttime rest-of-day range', () => {
  const now = Date.parse('2026-11-30T20:00:00Z') / 1000;
  const range = getForecastDayRange(now, 'UTC', 0);
  const daily = getDailyUvForecast(hoursFor(range, 2), now, 'UTC', 0);
  const daylight = [{ date: range.date, sunrise: range.start + 6 * 3600, sunset: range.start + 18 * 3600 }];
  const result = getDailyUvGroups(daily, daylight, 'remaining-day', now);
  assert.equal(result.status, 'no-daylight');
  assert.deepEqual(result.groups, []);
});

test('Daily UV groups skip zero UV intervals and report too few positive intervals', () => {
  const now = Date.parse('2026-11-30T00:00:00Z') / 1000;
  const range = getForecastDayRange(now, 'UTC', 0);
  const hours = hoursFor(range, 0);
  for (let hour = 8; hour < 12; hour += 1) hours[hour].hourlyUv = 2;
  const daily = getDailyUvForecast(hours, now, 'UTC', 0);
  const daylight = [{ date: range.date, sunrise: range.start + 6 * 3600, sunset: range.start + 18 * 3600 }];
  const summary = getDailyUvGroups(daily, daylight, 'full-day', now);
  assert.equal(summary.status, 'available');
  assert.deepEqual(summary.groups.map(({ timeRanges }) => timeRanges), [
    [{ start: range.start + 8 * 3600, end: range.start + 9 * 3600 }],
    [{ start: range.start + 9 * 3600, end: range.start + 10 * 3600 }],
    [{ start: range.start + 10 * 3600, end: range.start + 11 * 3600 }],
    [{ start: range.start + 11 * 3600, end: range.start + 12 * 3600 }],
  ]);
  assert.equal(summary.groups.some(({ minimumUv }) => minimumUv === 0), false);

  const shortHours = hoursFor(range, 0);
  shortHours[8].hourlyUv = 1;
  shortHours[9].hourlyUv = 2;
  const shortDaily = getDailyUvForecast(shortHours, now, 'UTC', 0);
  assert.equal(getDailyUvGroups(shortDaily, daylight, 'full-day', now).status, 'insufficient-uv-hours');
});

test('Daily display range includes the starting label without changing interval statistics', () => {
  const now = Date.parse('2026-11-30T00:00:00Z') / 1000;
  const range = getForecastDayRange(now, 'UTC', 0);
  const hours = hoursFor(range, 0);
  [3.8, 2.5, 1.2, 0.3].forEach((uv, index) => { hours[14 + index].hourlyUv = uv; });
  const daily = getDailyUvForecast(hours, now, 'UTC', 0);
  const daylight = [{ date: range.date, sunrise: range.start + 6 * 3600, sunset: range.start + 18 * 3600 }];
  const summary = getDailyUvGroups(daily, daylight, 'full-day', now);
  const group = summary.groups[1];
  assert.equal(group.timeRanges[0].start, range.start + 15 * 3600);
  assert.deepEqual(group.displayRange, { minimum: 2.5, maximum: 3.8 });
  assert.deepEqual(group.uvChange, { start: 3.8, end: 2.5 });
  assert.equal(group.minimumUv, 2.5);
  assert.equal(group.maximumUv, 2.5);
  assert.equal(group.averageUv, 2.5);
  assert.equal(group.coveredHours, 1);
  // Clipping the start inside an hour must not invent a boundary value.
  const clipped = getDailyUvGroups(daily, daylight, 'remaining-day', range.start + 14.5 * 3600);
  assert.deepEqual(clipped.groups[0].displayRange, { minimum: 3.8, maximum: 3.8 });
  assert.deepEqual(clipped.groups[0].uvChange, { start: 3.8, end: 3.8 });
});

const { getDailyUvGuidance } = require('../node_modules/.cache/uv-scout-domain-tests/domain/guidance/getDailyUvGuidance.js');

function guidanceFixture(values, missingHours = []) {
  const now = Date.parse('2026-12-03T00:00:00Z') / 1000;
  const range = getForecastDayRange(now, 'UTC', 0);
  const hours = hoursFor(range, 0);
  values.forEach((uv, index) => { hours[6 + index].hourlyUv = uv; });
  for (const index of missingHours) hours[index].hourlyUv = undefined;
  const daily = getDailyUvForecast(hours, now, 'UTC', 0);
  const events = { date: range.date, sunrise: range.start + 6 * 3600, sunset: range.start + 18 * 3600 };
  return { now, range, daily, events, run: (mode = 'full-day', at = now, zone = 'UTC') =>
    getDailyUvGuidance(daily, events, mode, at, zone) };
}

test('Daily guidance finds daylight options and protection hours independently of display groups', () => {
  const f = guidanceFixture([0.1, 0.6, 1.9, 3.2, 4.2, 4.7, 4.5, 3.8, 2.5, 1.2, 0.3, 0]);
  const result = f.run();
  assert.equal(result.status, 'available');
  assert.equal(result.incomplete, false);
  assert.deepEqual(result.protectionWindows, [{ start: f.range.start + 9 * 3600, end: f.range.start + 14 * 3600 }]);
  assert.equal(result.lowerUvWindows.length, 2);
  assert.ok(result.lowerUvWindows.every(({ start, end }) => start >= f.events.sunrise && end <= f.events.sunset));
  assert.match(result.items.find(({ key }) => key === 'pattern').text, /rises.*falls/);
  assert.match(result.items.find(({ key }) => key === 'sunscreen').text, /SPF 30/);
  assert.equal(result.items.some(({ key }) => key === 'extraProtection'), false);
});

test('Rest-of-day guidance clips current intervals and excludes past peaks and timing suggestions', () => {
  const f = guidanceFixture([1, 2, 4, 8, 9, 10, 4, 2, 1, 0, 0, 0]);
  const now = f.range.start + 13.5 * 3600;
  const result = f.run('remaining-day', now);
  assert.ok(result.lowerUvWindows.every(({ start }) => start >= now));
  assert.ok(result.peakWindows.every(({ start }) => start >= now));
  assert.equal(result.protectionWindows.length, 0);
  assert.equal(result.items.some(({ key }) => key === 'extraProtection'), false);
  assert.match(result.takeaway, /stays below 3/);
});

test('Repeated UV peaks and separated 8+ windows remain separate', () => {
  const f = guidanceFixture([1, 4, 9, 4, 1, 1, 4, 9, 4, 1, 0, 0]);
  const result = f.run();
  assert.equal(result.peakWindows.length, 2);
  assert.equal(result.protectionWindows.length, 2);
  assert.ok(result.items.some(({ key }) => key === 'extraProtection'));
  assert.ok(result.items.some(({ key }) => key === 'reapplication'));
  assert.match(result.items.find(({ key }) => key === 'peak').text, /9.0.*Very high/);
});

test('Missing UV breaks guidance windows and adds incomplete-coverage disclosure', () => {
  const f = guidanceFixture(Array(12).fill(2), [10]);
  const result = f.run();
  assert.equal(result.incomplete, true);
  assert.equal(result.lowerUvWindows.length, 2);
  assert.equal(result.lowerUvWindows[0].end, f.range.start + 10 * 3600);
  assert.equal(result.lowerUvWindows[1].start, f.range.start + 11 * 3600);
  assert.equal(result.protectionWindows.length, 0);
});

test('A high all-day forecast does not invent an unprotected or nighttime option', () => {
  const result = guidanceFixture(Array(12).fill(8)).run();
  assert.equal(result.lowerUvWindows.length, 0);
  assert.match(result.takeaway, /UV stays at 3 or higher/);
  assert.match(result.items.find(({ key }) => key === 'pattern').text, /stays around 8.0/);
  assert.ok(result.items.some(({ key }) => key === 'extraProtection'));
});

test('Raw UV protection thresholds are independent from rounded categories', () => {
  const below = guidanceFixture(Array(12).fill(2.8)).run();
  assert.equal(below.protectionWindows.length, 0);
  assert.match(below.items.find(({ key }) => key === 'peak').text, /Moderate/);
  const threshold = guidanceFixture(Array(12).fill(3)).run();
  assert.equal(threshold.protectionWindows.length, 1);
  assert.match(threshold.items.find(({ key }) => key === 'sunscreen').text, /SPF 30/);
});

test('Daily guidance handles missing daylight, night, and unavailable UV separately', () => {
  const f = guidanceFixture([]);
  assert.equal(getDailyUvGuidance(f.daily, undefined, 'full-day', f.now, 'UTC').status, 'daylight-unavailable');
  assert.equal(f.run('remaining-day', f.events.sunset).status, 'no-daylight');
  assert.equal(getDailyUvGuidance({ ...f.daily, intervals: [] }, f.events, 'full-day', f.now, 'UTC').status, 'no-forecast');
});

test('Guidance works with fewer than four samples and formats windows in the selected timezone', () => {
  const f = guidanceFixture([2, 4], Array.from({ length: 10 }, (_, index) => index + 8));
  const result = f.run('full-day', f.now, 'Asia/Kathmandu');
  assert.equal(result.status, 'available');
  assert.match(result.takeaway, /11:45 AM/);
  assert.match(result.takeaway, /12:45 PM/);
});

test('Lowest daylight options still require protection when all covered UV is 3+', () => {
  const result = guidanceFixture([4, 4, 5, 7, 8, 9, 9, 8, 7, 6, 5, 4]).run();
  assert.equal(result.lowerUvWindows.length, 0);
  assert.match(result.takeaway, /lowest forecast UV is around 4.0/);
  assert.match(result.takeaway, /protection is still needed/);
});

test('Daily and outing use identical protection, extra-care, reapplication, and context wording', () => {
  const { getUvScoutInsight } = require('../node_modules/.cache/uv-scout-domain-tests/domain/guidance/getUvScoutInsight.js');
  const { summarizeOutingForecast } = require('../node_modules/.cache/uv-scout-domain-tests/domain/outing/calculateOutingForecast.js');
  for (const values of [Array(12).fill(2.8), Array(12).fill(3), Array(12).fill(8), [1, 1, 9, 1, 1, 1, 1, 1, 1, 1, 1, 1]]) {
    const f = guidanceFixture(values);
    const hours = f.daily.intervals.map(({ sourceTime, uv }) => ({
      time: sourceTime, hourlyUv: uv, uv, cloudCover: 90, temperature: 20,
      windSpeed: null, windGust: null, precipitation: null, precipitationProbability: null, period: 'future',
    }));
    const forecast = { hours, timezone: 'UTC', daylight: [f.events] };
    const daily = getDailyUvGuidance(f.daily, f.events, 'full-day', f.now, 'UTC', hours);
    const summary = summarizeOutingForecast(forecast, new Date(f.events.sunrise * 1000), new Date(f.events.sunset * 1000));
    const outing = getUvScoutInsight(summary, 'UTC');
    for (const action of outing.practicalGuidance) {
      const matching = daily.items.find(({ title }) => title === action.title);
      assert.ok(matching, `Missing daily action: ${action.title}`);
      if (['Clothing and shade', 'Strongest hours', 'Reapply sunscreen'].includes(action.title)) {
        assert.equal(matching.text, action.text);
        assert.deepEqual(matching.bullets.slice(1), action.subItems ?? []);
      }
    }
    for (const context of outing.contextNotes) {
      assert.equal(daily.items.find(({ title }) => title === context.title)?.text, context.text);
    }
    assert.equal(daily.items.some(({ key }) => key === 'sunscreen'), values.some((uv) => uv >= 3));
    assert.equal(daily.items.some(({ key }) => key === 'extraProtection'), values.some((uv) => uv >= 8));
  }
});

test('Daily cloud reminders join the same forward-hour weather periods as outings', () => {
  const f = guidanceFixture([0, 0, 4, 4, 1, 1, 1, 1, 1, 1, 1, 1]);
  const weather = f.daily.intervals.map(({ sourceTime, uv }) => ({
    time: sourceTime, hourlyUv: uv, uv, cloudCover: sourceTime === f.range.start + 8 * 3600 ? 90 : 0,
  }));
  const result = getDailyUvGuidance(f.daily, f.events, 'full-day', f.now, 'UTC', weather);
  const cloudy = result.items.find(({ title }) => title === 'Cloudy hours');
  assert.ok(cloudy);
  assert.match(cloudy.text, /8:00 AM-9:00 AM/);
  assert.ok(result.items.some(({ title }) => title === 'Bright surfaces'));
  const missingCloud = getDailyUvGuidance(f.daily, f.events, 'full-day', f.now, 'UTC');
  assert.equal(missingCloud.items.some(({ title }) => title === 'Cloudy hours'), false);
});

test('Daily opening includes strength and trend reversals share a turning time without overlap', () => {
  const f = guidanceFixture([0.1, 0.6, 1.9, 3.2, 4.2, 4.7, 4.5, 3.8, 2.5, 1.2, 0.3, 0]);
  const result = f.run();
  assert.match(result.takeaway, /^UV reaches 4.7 \(Moderate\)\./);
  assert.match(result.takeaway, /For lower UV during daylight/);
  const trends = result.items.find(({ key }) => key === 'pattern').bullets;
  assert.equal(trends.length, 2);
  assert.match(trends[0], /rises.*over 7 AM to 12 PM/);
  assert.match(trends[1], /falls.*over 12 PM to 6 PM/);
  const protection = result.items.find(({ key }) => key === 'protection');
  assert.match(protection.bullets[0], /cover exposed skin/);
  assert.doesNotMatch(protection.bullets[0], /for about/);
  assert.equal(protection.bullets.filter((line) => line.startsWith('Timing:')).length, 1);
});

test('Compact Daily bullets retain protection details, times, and category explanations', () => {
  const f = guidanceFixture([0.1, 0.6, 1.9, 3.2, 4.2, 4.7, 4.5, 3.8, 2.5, 1.2, 0.3, 0]);
  const result = f.run();
  assert.equal(result.openingBullets.length, 3);
  assert.match(result.openingBullets[0].text, /4.7.*Moderate/);
  assert.match(result.openingBullets[1].text, /6 AM to 9 AM.*2 PM to 6 PM.*below 3/);
  assert.match(result.openingBullets[2].text, /9 AM to 2 PM.*3\+/);
  const peak = result.items.find(({ key }) => key === 'peak').briefBullets[0];
  assert.match(peak.text, /11 AM to 12 PM.*4.7.*Moderate/);
  assert.match(peak.explanation, /unprotected skin and eyes/);
  const sunscreen = result.items.find(({ key }) => key === 'sunscreen').briefBullets[0].text;
  for (const phrase of ['9 AM', 'broad-spectrum', 'SPF 30+', 'generously', 'uncovered skin']) assert.ok(sunscreen.includes(phrase));
  const clothing = result.items.find(({ key }) => key === 'protection').briefBullets[0].text;
  for (const phrase of ['9 AM to 2 PM', 'cover exposed skin', 'broad-brimmed hat', 'UV-protective sunglasses', 'shade']) assert.ok(clothing.includes(phrase));
  const reapply = result.items.find(({ key }) => key === 'reapplication').briefBullets[0].text;
  for (const phrase of ['product label', 'at least every 2 hours', 'swimming', 'sweating', 'towel drying']) assert.ok(reapply.includes(phrase));
});

test('Compact Daily presentation preserves 8+ care and unavailable-daylight states', () => {
  const f = guidanceFixture(Array(12).fill(8));
  const result = f.run();
  const extra = result.items.find(({ key }) => key === 'extraProtection').briefBullets[0].text;
  assert.match(extra, /6 AM to 6 PM.*8\+/);
  assert.match(extra, /limit direct sun and prioritize shade/);
  assert.match(extra, /other protection steps/);
  const unavailable = f.run('remaining-day', f.events.sunset);
  assert.equal(unavailable.status, 'no-daylight');
  assert.deepEqual(unavailable.openingBullets, []);
  assert.deepEqual(unavailable.items, []);
});
