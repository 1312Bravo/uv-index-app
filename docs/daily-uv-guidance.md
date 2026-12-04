# Daily UV view

`src/features/forecast/HourlyUvChart.tsx` owns the selected day.
`OutlookTimeSelector.tsx` expands Today/Tomorrow from the Daily tab, like
Custom time. Today is the initial selection. `DailyUvOutlook.tsx` coordinates
the overview and detailed hourly chart for that same date.

`src/domain/forecast/getDailyUvForecast.ts` selects original hourly UV means
overlapping local calendar-day boundaries, including the following midnight
endpoint. It calculates the maximum, its exact interval windows, and coverage.
It excludes missing UV rather than substituting current conditions or zero.
Local days can contain 23 or 25 hours at daylight saving changes.

`DailyUvOverview.tsx` shows each mean over its preceding-hour interval.
Each day uses its own vertical scale: the rounded-up daily peak, at least 3.
The plotted window begins at the nearest zero-UV interval before the first
positive value and ends at the nearest zero-UV interval after the last positive
value. If no interval is positive, all available intervals stay visible.
Bars are full-opacity orange. The current hourly bar keeps its normal color and
height, with a thin dark underline below the baseline. There is no Now label.
Zero values have zero height.
The peak value summary and daylight description are removed. UV values appear
above bars, with source endpoint times below.

Below the plot, `getDailyUvGroups.ts` excludes nighttime using the daylight
sunrise/sunset events and skips zero-UV forecast intervals. It partitions the
remaining hourly means into four consecutive time windows, choosing boundaries
that keep UV values within each window as similar as possible. Each window is
labeled Low, Low–mid, Mid–high, or High based on its average UV relative to the
day's peak; these are relative labels, not the standard UV protection
categories. The 2×2 summary shows one local clock span and its UV range below.
Group settings live in `src/domain/forecast/dailyUvGroups.json`. Today's
summary can use Full day or Rest of today; Rest of today is the default.
Tomorrow always uses Full day. Missing forecast hours are omitted and reported.
Choose Full day or Rest of today under UV Summary. This choice affects only
the summary groups. Both charts show the full selected day, with completed
hours muted. Tomorrow keeps a full-day summary without a range choice.
See [Daily UV summary rules](../notes/daily-uv-summary.md) for the grouping
method and label thresholds.

The shared detailed chart's `useExactHours` option preserves the selected day's
window. Its UV labels use source endpoints: a UV value at noon covers
11 AM to noon. Weather values retain their actual source timestamps. The final
midnight UV endpoint covers the selected day's final hour. Both charts open
Custom time when an available future interval is tapped.

See [forecast notes](../notes/forecast.md) and
[source register](../notes/data-sources.md).

## Practical daily guidance

DailyUvGuidance.tsx appears after the grid and before the detailed weather
chart. It uses getDailyUvGuidance.ts with the original daily intervals and the
selected summary range, rather than deriving advice from display groups.
Messages and narrative cutoffs are editable in dailyUvGuidance.json. Shared
protection advice stays in the existing guidance definitions. Changes to Full
day / Rest of today update both the grid and the guidance. Tomorrow always
uses Full day. Missing coverage is disclosed before any timing suggestion.

The opening suggests lower-UV daylight options, followed by the UV pattern,
peak strength/timing, protection periods, and applicable sunscreen advice.
See [evidence, field units, and rule boundaries](../notes/daily-uv-guidance.md).

Daily guidance uses the outing guidance type scale: 13 px body text with
19 px line height, 14 px headings, and separated bullets for trend segments
and protection actions. The generic bottom forecast note is omitted.

Daily and Plan an Outing share getUvProtectionInsight in getUvScoutInsight.ts.
Edit practical action wording in uvScoutInsight.json and protection rules in
uvScoutRecommendationRules.json. The Daily JSON owns its day-pattern and
activity-timing copy only. Forward-hour cloud data is supplied from the same
forecast used by the detailed chart. Tests compare public outing output with
Daily output to keep shared actions and context consistent.

The briefing renderer now uses openingBullets and each item's briefBullets:
bold title, compact text, and optional explanation. Edit briefLabels and
briefMessages for this wording. Keep qualifiers and conditional advice intact
when shortening messages. The complete narrative/action fields are retained,
and rules remain shared with Plan an Outing.

The Daily guidance heading has a centered, muted 12 px subtitle in normal text:
For the full day or For the rest of today. It follows the same effective range
as the summary and guidance calculations; Tomorrow always uses Full day.
Editable text lives in dailyUvGuidance.json briefLabels (fullDayScope and
remainingDayScope), which are validated with the other guidance labels.
