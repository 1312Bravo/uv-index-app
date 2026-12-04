const assert = require('node:assert/strict');
const test = require('node:test');
const Module = require('node:module');
const React = require('react');
const { act, create } = require('react-test-renderer');
const service = require('../node_modules/.cache/uv-scout-domain-tests/services/forecast/getHourlyForecast.js');

// Only the native lifecycle adapter is mocked; React runs the real hook effects.
let foreground;
const originalLoad = Module._load;
Module._load = function (id, ...args) {
  if (id === 'react-native') return { AppState: { addEventListener: (_event, listener) => {
    foreground = listener;
    return { remove() { foreground = undefined; } };
  } } };
  return originalLoad.call(this, id, ...args);
};
const { useHourlyForecast } = require('../node_modules/.cache/uv-scout-domain-tests/features/forecast/useHourlyForecast.js');
Module._load = originalLoad;
global.IS_REACT_ACT_ENVIRONMENT = true;
global.__DEV__ = false;

const start = Date.UTC(2026, 11, 4, 10);
function snapshot(uv = 4) {
  const hour = start / 1000;
  return {
    timezone: 'UTC', forecastPoint: null, currentConditionsTime: hour,
    currentWindGust: null, currentPrecipitation: null,
    currentPrecipitationInterval: null, currentPrecipitationTime: null, daylight: [],
    hours: [0, 1, 2].map((offset) => ({
      time: hour + offset * 3600, uv, hourlyUv: uv, temperature: 20,
      cloudCover: 10, precipitationProbability: 0, precipitation: 0,
      windSpeed: 10, windGust: 15, period: offset ? 'future' : 'now',
    })),
  };
}

async function setup(t, latitude = 46, longitude = 14) {
  t.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'], now: start });
  const pending = [];
  const originalRequest = service.getHourlyForecast;
  service.getHourlyForecast = (lat, lon, signal) => new Promise((resolve, reject) => {
    pending.push({ lat, lon, signal, resolve, reject });
  });
  let result;
  function Owner(props) {
    result = useHourlyForecast(props.latitude, props.longitude);
    return null;
  }
  let root;
  await act(async () => { root = create(React.createElement(Owner, { latitude, longitude })); });
  t.after(async () => {
    await act(async () => root.unmount());
    service.getHourlyForecast = originalRequest;
    t.mock.timers.reset();
  });
  return {
    pending,
    get state() { return result; },
    async tick(ms) { await act(async () => t.mock.timers.tick(ms)); },
    async select(lat, lon) { await act(async () => root.update(React.createElement(Owner, { latitude: lat, longitude: lon }))); },
    async resolve(index, data = snapshot()) { await act(async () => pending[index].resolve(data)); },
    async reject(index) { await act(async () => pending[index].reject(new Error('Offline'))); },
    async retry() { await act(async () => result.retry()); },
  };
}

test('one forecast owner retains its snapshot through refresh and replaces it on success', async (t) => {
  const app = await setup(t);
  assert.equal(app.pending.length, 1);
  assert.equal(app.state.loading, true);
  await app.resolve(0);
  const original = app.state.forecast;
  await app.tick(15 * 60_000);
  assert.equal(app.pending.length, 2);
  assert.equal(app.state.forecast, original);
  assert.equal(app.state.loading, true);
  await app.resolve(1, snapshot(5));
  assert.equal(app.state.forecast.hours[0].uv, 5);
  assert.equal(app.state.loading, false);
});

test('failed refresh retains data, reports the failure, and recovers on retry', async (t) => {
  const app = await setup(t);
  await app.resolve(0);
  const original = app.state.forecast;
  await app.tick(15 * 60_000);
  await app.reject(1);
  await app.tick(700);
  await app.reject(2);
  assert.equal(app.state.forecast, original);
  assert.match(app.state.error, /Showing the last loaded forecast/);
  assert.equal(app.state.loading, false);
  await app.retry();
  assert.equal(app.state.forecast, original);
  assert.equal(app.state.error, null);
  await app.resolve(3, snapshot(6));
  assert.equal(app.state.forecast.hours[0].uv, 6);
});

test('location switches hide old values and ignore late responses from the previous location', async (t) => {
  const app = await setup(t);
  await app.resolve(0);
  await app.tick(15 * 60_000);
  await app.select(28, -13);
  assert.equal(app.pending[1].signal.aborted, true);
  assert.equal(app.state.forecast, null);
  assert.equal(app.state.loading, true);
  await app.resolve(1, snapshot(9));
  assert.equal(app.state.forecast, null);
  await app.resolve(2, snapshot(2));
  assert.equal(app.state.forecast.hours[0].uv, 2);
  await app.select(undefined, undefined);
  assert.equal(app.state.forecast, null);
  assert.equal(app.state.error, null);
  assert.equal(app.state.loading, false);
  assert.equal(app.pending.length, 3);
});

test('initial failures offer retry without claiming a retained forecast', async (t) => {
  const app = await setup(t);
  await app.reject(0);
  await app.tick(700);
  await app.reject(1);
  assert.equal(app.state.forecast, null);
  assert.match(app.state.error, /Could not load/);
  assert.doesNotMatch(app.state.error, /last loaded/);
  assert.equal(app.state.loading, false);
});

test('retained hourly highlights and foreground refresh follow the current clock', async (t) => {
  const app = await setup(t);
  await app.resolve(0);
  await app.tick(60 * 60_000);
  assert.equal(app.state.forecast.hours[0].period, 'past');
  assert.equal(app.state.forecast.hours[1].period, 'now');
  assert.equal(app.pending.length, 2);
  // Simulate time passing while interval callbacks are suspended in the background.
  t.mock.timers.setTime(start + 2 * 60 * 60_000);
  await act(async () => foreground('active'));
  assert.equal(app.state.forecast.hours[2].period, 'now');
  assert.equal(app.pending.length, 3);
  assert.equal(app.pending[1].signal.aborted, true);
});
