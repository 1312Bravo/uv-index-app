# Daily UV summary rules

Updated 2026-12-03. These rules describe UV Scout's Daily summary below the
hourly UV plot. They are product choices applied to the existing hourly UV
forecast and shared app categories,
not additional forecast data.

## Inputs and range

- Use each Open-Meteo hourly UV mean for the hour it represents, as already
  interpreted by the forecast domain.
- Clip available forecast intervals to sunrise and sunset for the selected
  local date. For Rest of today, also clip the start to the current time.
- Skip intervals whose UV Index is zero. They do not appear in a group or its
  clock range.
- Keep missing intervals missing. Show a coverage note when the available
  daylight forecast does not cover the full selected daylight range.

## Four consecutive UV periods

1. Keep positive-UV intervals in chronological order.
2. Partition them into exactly four non-empty, consecutive groups. Do not split
   an hourly source interval except where the daylight boundary clips it.
3. For each possible partition, calculate each group's duration-weighted mean
   UV and the duration-weighted squared difference of each interval from that
   mean. Choose the partition with the smallest total squared difference.
   This favors groups whose hourly UV values are similar, while allowing the
   periods to have different durations. It neither forces equal time windows
   nor assigns each group the same share of the day's summed UV.
4. If fewer than four positive-UV hourly intervals are available, do not invent
   groups; show the insufficient-data message.
5. Use each group's local time span as its heading. Below it, show maximum
   forecast UV, chronological start-to-end UV values, and the category derived from
   that maximum.

## Displayed UV category

Each group's displayed category is based on its maximum UV, using the shared
getUvCategory function. It uses the app's established category boundaries and
nearest-whole-UV rounding rule, so the category has the same meaning and
boundary behavior as elsewhere in the app. It is not a new forecast value.

Today defaults to Rest of today; Full day includes the whole available
daylight range. Tomorrow always uses its full daylight range. The summary
calculation lives in src/domain/forecast/getDailyUvGroups.ts. The summary
presentation lives in src/features/forecast/DailyUvSummary.tsx: a centered
1×2 solar-event row pairs Dawn with Sunrise and Sunset with Dusk above the
"UV Summary" heading. Each of the 2×2 groups uses its local time span
as the heading, followed by maximum UV, start → end UV, and category.
The Full day / Rest of today choice sits below the UV Summary heading and
affects only its four groups. Both charts always retain the full local day.
Completed hours are muted using the same treatment as the hourly weather
chart. Tomorrow uses a full-day summary without a rest-of-today choice.

Displayed ranges include the source UV value labelled at the group's starting
boundary, when available, plus all hourly means inside the group. Displayed
maximum and category use that same range for consistency. This is a UV Scout
presentation choice: the starting value describes the preceding hour, not an
instantaneous UV measurement. Group partitioning and duration-weighted means
still use only intervals inside each group. Clipped boundaries and missing
values are not interpolated.

The Daily UV chart scrolls horizontally with compact hourly spacing and time
labels such as 2 PM. Vertical scale labels and the subtitle are omitted;
individual hourly UV values remain visible above the bars.
The secondary UV line shows chronological start → end values, not sorted
minimum-to-maximum values. Start uses the source value labelled at the start
boundary when available, otherwise the first included hourly mean. End uses
the last included hourly mean. Both values remain visible when equal. Max UV
and category still use the highest displayed-span value, including any
interior peak. Values describe hourly means, not instantaneous readings.