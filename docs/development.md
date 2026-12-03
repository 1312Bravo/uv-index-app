# Preview the app during development

UV Outlook has Now, Custom time, and Daily modes. Daily offers Today and
Tomorrow, with hourly UV bars from the first positive value to the last,
including the nearest zero-UV hour at each end. Tap an available future interval to open
it in Custom time. Past intervals remain visible context. Incomplete forecasts
show their available coverage. Category-rounding explanations are omitted from
all results; categories and protection thresholds retain their calculations.

Daily outlines the orange current hourly bar, with a baseline mark at zero UV.
Each day uses its own vertical scale. The peak summary and daylight description
are removed. The detailed UV & weather chart follows the selected day. See
[Daily view](daily-uv-guidance.md).

Below the Daily plot, zero-UV intervals are skipped and available positive-UV
hours are divided into four consecutive periods. Boundaries minimize the
within-period variation in forecast UV; periods can have different lengths.
Each period shows one local time span and its UV range, with a relative UV-level
label. See [the grouping rules](../notes/daily-uv-summary.md).

This project uses one Expo app for Android and web. The current screen lets you
search for a place or use your device location. After selecting one, it shows
the previous hourly value, Now, and future hours through tomorrow in a
horizontally scrollable UV chart with cloud cover, temperature, precipitation,
and wind context. The UV reading defaults to Now. Choose Custom time to open
one list of future half-hour slots; Today and Tomorrow appear within the list.
The selected choice shows the full local date and time, centered above the list.
Custom-time UV uses the hourly mean covering that time and shows its period.
For example, 12:00 and 12:30 both use the 12:00-13:00 average, timestamped 13:00
by Open-Meteo. The chart highlights that endpoint bar. Available choices stop
before the final UV endpoint. Exact local time remains in the shared
location summary.
The first page keeps this overview focused. Use the **Plan an Outing** tab to
open the planner, which supports Now or a scheduled start, duration presets
including 3 hours, custom minutes, or an explicit end time. Scheduled starts
and end times use matching collapsible lists of future half-hour choices
through tomorrow in the selected location's time zone. Choosing a scheduled
start opens the list immediately. The selected choice stays visible with its
list until the row is tapped again. End-time choices must follow the selected
start. Duration choices behave the same way.

## Android phone with Expo Go

1. Install Expo Go from the Google Play Store.
2. Connect the phone and computer to the same Wi-Fi network.
3. Open PowerShell in this repository and run `pnpm install` if dependencies are
   not installed, then run `pnpm start`.
4. Open Expo Go, select **Scan QR code**, and scan the code in the terminal.
5. Leave the terminal running while previewing. Most source edits refresh on
   the phone automatically.

Tap **Use my location** to grant foreground location access. The app requests
permission only after the tap and does not save the coordinates.

The location map uses Leaflet with OpenStreetMap tiles on phone and web. It
needs internet access to load the map library and visible map tiles; the map
shows OpenStreetMap attribution. The public tile service is best-effort, so a
commercial or high-traffic release will need a suitable tile provider.

You can instead type a city or place. Suggestions appear after three characters
and a short pause; tap one to select it.
Place search and UV/temperature forecasts use Open-Meteo; no API key is needed
for this non-commercial prototype. The app credits GeoNames and Open-Meteo.
Review Open-Meteo's [terms](https://open-meteo.com/en/terms),
[forecast documentation](https://open-meteo.com/en/docs), and
[geocoding documentation](https://open-meteo.com/en/docs/geocoding-api) before
any commercial release.

UV Outlook also shows the current European Air Quality Index between the UV
guidance and Current weather. It comes from Open-Meteo's Air Quality API using
CAMS forecast data, so it is a model estimate rather than a nearby station
reading. Plan an Outing also requests hourly AQI values and summarizes the peak
and time-weighted average over the selected outing window. Each AQI section
shows the returned air-quality forecast point's approximate distance and a
nearby mapped place name directly above its source links. Coordinates appear
when place lookup is unavailable. The category labels,
numeric boundaries, activity advice, and short explanations are editable in
`src/domain/airQuality/europeanAqiCategories.json`; the TypeScript
module beside it validates the table and interprets each value. See
`notes/air-quality.md` and `notes/data-sources.md` before changing the source,
category boundaries, or wording.

In that JSON, `key` is the stable category identifier, `label` is shown in the
app, `minimum` is an AQI point value, and `minimumInclusive` defines how an
exact boundary is assigned. `meaning` is the subtle category explanation shown
beside AQI advice in UV Outlook and below it in smaller text in Info.
`generalAdvice` and `sensitiveAdvice` are EEA-based activity guidance shown in
UV Outlook and Info with inline audience labels and matching text colors. Keep
the six entries ordered
from Good through Extremely poor. A value
of exactly 100 is Very poor; only values above 100 are Extremely poor. Info
shows bands with shared endpoints, such as 0-20 and 20-40. The category for an
exact endpoint follows the `minimumInclusive` thresholds in this table.

Plan an Outing requests hourly AQI separately and calculates the peak,
time-weighted average, and low-to-high hourly range for the selected interval
in `src/domain/airQuality/summarizeOutingAirQuality.ts`. Category comparison
copy is in `src/domain/airQuality/outingAirQualityDescriptions.json`. The
right column keeps the average and peak categories, then shows a short takeaway
and audience advice. `getOutingAirQualityDescription.ts` fills the numeric
takeaway template.
The takeaway uses rounded range endpoints but checks categories with unrounded
values. Audience advice comes from `europeanAqiCategories.json`; when average
and peak advice differ, `differentAdvice` ties the peak advice to the peak AQI.
The summary treats
each hourly sample as representing its timestamped hour and notes incomplete
coverage.

If the phone cannot connect on the same Wi-Fi network, stop the server with
Ctrl+C and run `pnpm start --tunnel`. Tunnel mode can be slower.

## Web browser

With the development server running, press `W` in its terminal. You can also
start only the browser preview with `pnpm web`.

Browser location access requires `localhost` or a secure HTTPS page. If the
permission prompt is denied, allow location access in browser settings and try
the button again.

The QR code is generated each time the development server starts. It is a
temporary connection to the computer running the project, not a published app.

## Domain checks

The outing wind cell shows average wind with the average hourly gust peak in
parentheses at the same size, with smaller labels beneath. Wind and gust
ranges share a smaller line. Gusts use
the provider's preceding-hour maxima;
the gust average weights available hourly peaks by outing overlap. It is
not the single strongest gust. See `notes/wind-gust-summary.md` for the partial
hour and missing-data rules.

Outing UV calculations interpret each provider hourly value as the mean of
the preceding hour. For example, the 12:00 UV reading overlaps an outing
ending at 11:52. The maximum is the highest overlapping hourly mean, and the
average weights each mean by the covered minutes. Partial-hour weighting is
an approximation, not an instantaneous maximum or a minute-resolution forecast.
The compact outing chart consumes the summary's overlapping UV intervals,
keeps source endpoint labels, and uses the same opacity for every bar.
See `notes/uv-hourly-timing-review.md` for details.

Run `pnpm test` to compile and run the dependency-free domain test suite. It
covers the WHO reference table, UV category rounding, outing aggregation,
forecast gaps, precipitation totals, raw UV action boundaries, low-UV advice,
cloud overlap, separated periods, and the sunscreen reminder boundary.
