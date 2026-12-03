# Daily UV guidance

Implemented and evidence checked 2026-12-03. This section appears below the
UV Summary grid. It analyzes the original hourly forecast independently of
the four display groups. The Full day / Rest of today choice controls both
the grid and this guidance. Both plots continue to show the full date.

## Evidence and scope

- WHO, Radiation: The ultraviolet (UV) index:
  https://www.who.int/news-room/questions-and-answers/item/radiation-the-ultraviolet-(uv)-index
  Supports using UVI to plan protection, protection at 3+, and extra care at
  8+. This reuses the app's established raw bands, not rounded categories.
- WHO, Radiation: Protecting against skin cancer, 16 July 2024:
  https://www.who.int/news-room/questions-and-answers/item/radiation-protecting-against-skin-cancer
  Supports the association between stronger UV and greater potential for
  skin/eye harm, shade and clothing/eyewear, broad-spectrum SPF 30+ on uncovered
  skin, and reapplication every two hours and after sweating or swimming.

The app reuses getUvProtectionInsight from getUvScoutInsight.ts and the shared rule table for
protection actions, thresholds, coverage tolerance, and conditional context. Category meanings still come from getHourlyUvGuidance. Reapplication text
comes from uvScoutInsight.json. No cloud/shade multiplier, personal burn time,
safe outing duration, or individualized danger score is calculated. No new
provider is introduced. Existing Open-Meteo attribution remains below the
forecast, and the health-source links remain in Info.

## UV Scout product choices

- Use only original valid hourly means clipped to the selected local date's
  sunrise/sunset. Rest of today also clips the start to now. Nighttime is not
  suggested as a daylight activity option. Missing or polar sunrise/sunset
  data gives an explicit unavailable result, not an inferred sunrise.
- Suggest covered UV-below-3 daylight windows lasting at least 30 minutes.
  This is a usefulness filter, not a medically safe duration or exposure limit.
- When all available daylight UV is at least 3, identify the exact lowest-UV
  windows if they last 30 minutes and are lower than the peak. Keep protection
  advice explicit. A flat elevated forecast does not invent a better window.
- Merge windows only when covered intervals touch. Missing samples split
  windows and cause a visible coverage note. Never fill gaps with zero.
- Describe increasing/decreasing sequences of adjacent hourly means. Changes
  smaller than 0.2 UVI per step are omitted as minor. Equal displayed values
  are described as steady. More than four trend runs use a short variable-UV
  description. These presentation cutoffs are editable product choices.
- Include every exact peak window, preserving separated repeated peaks, and
  all raw 3+ and 8+ protection windows. Do not apply a generic midday time.
- The current hour uses the containing hourly mean, clipped to now for timing.
  These are model interval means, not observations at the boundary instants.
- Full-day mode can describe past windows. Rest-of-today mode never recommends
  elapsed windows. Times use the location's timezone, including DST and zones
  whose UTC offset includes 15 or 30 minutes.
- Timing compares UV only, not temperature, rain, wind, route, or preferences.

## Editing and boundaries

getDailyUvGuidance.ts returns a status, opening takeaway, structured items,
lower-UV/protection/peak windows (Unix seconds), and a coverage flag. It never
imports a UI or service. The UI lives in DailyUvGuidance.tsx.

dailyUvGuidance.json contains schemaVersion, minimumTimingWindowMinutes
(minutes), minimumTrendChangeUv (UVI), maximumTrendSegments (positive integer),
titles, and message templates. Templates use named braces validated during
rendering. Definition fields are validated before use. Protection boundaries
remain in the shared rule table: below 3, 3 inclusive to below 8, 8 inclusive
and above. Numerical categories use the existing shared rounding convention.

Tests cover daylight-only timing, current-hour clipping, repeated peaks,
missing UV, constant high UV, raw threshold boundaries, unavailable daylight,
small sample counts, local timezone formatting, and elevated lower-UV choices.

## Shared-guidance audit (2026-12-03)

Daily now calls the same getUvProtectionInsight action engine used by Plan an
Outing. The extracted UV-only profile contains original interval start/source
end times, raw UV, forward-hour cloud cover, requested/covered duration, and
peak UV. It adds no made-up weather. Shared action text, time windows,
coverage rules, 3/8 boundaries, reapplication, cloudy-hour reminders, and
conditional reflective-surface reminders are used directly.

Daily uses the shared low-UV takeaway wording instead of the outing-specific
"for this outing" sentence. Its sunscreen sentence uses the shared first-UV-3+
message with the local start time. Daily-only narrative JSON contains trend,
peak, daylight-window, and unavailable messages; duplicate protection action
messages were removed. The 30-minute option filter and small-change narrative
cutoffs remain presentation rules, not protection thresholds.

Parity tests compare Daily actions/context with the public outing engine for
2.8, 3, 8, and a brief UV-9 peak. A cloud-join test checks the actual interval,
and missing cloud data does not generate a cloudy-hours reminder. Existing
outing tests continue to pass after extraction of the shared action engine.
## Narrative refinement

The opening now states the selected range's highest forecast UV/category
before its daylight timing suggestion. Trend runs use the preceding mean's
ending label as the starting point, so rising and falling runs meet at the
turning label instead of overlapping the whole peak interval. Their language
explicitly refers to hourly UV. Ending times remain clipped to the selected
daylight range. This describes changes between model means, not an
interpolated instantaneous UV curve.

Daily keeps three presentation sections: UV guidance, UV breakdown, and
Protection steps. Compact clothing/shade and extra-care bullets use the
shared action sentence plus one shared Timing detail. The full shared-engine
exposure text remains in the structured result, so the shorter display does
not change thresholds, coverage, or the underlying action rules.

## Compact briefing presentation

Daily keeps UV guidance, UV breakdown, and Protection steps. The opening is
split into labeled bullets for peak, daylight options, and protection times.
Trend bullets put times and start/end values first; the peak retains its
category meaning as a short explanation. Protection bullets keep every action
qualifier (broad spectrum, SPF 30+, generous application on uncovered skin,
hat/eyewear/clothing/shade, label instructions, at-least-two-hour reapplication,
and swimming/sweating/towel-drying conditions). Conditional cloud/surface notes
remain intact. The centered no-daylight note is unchanged.

briefLabels and briefMessages in dailyUvGuidance.json control compact copy.
Structured openingBullets and per-item briefBullets separate labels, facts,
and optional explanations. Full narrative/action text remains in the domain
result, and all eligibility, timing, coverage, and protection decisions still
come from the same existing engines. This is a presentation change, not a
new UV or medical rule. Arrows are retained where requested to show UV change.

The briefing style now also applies to Now, Custom time, and Plan an Outing.
Current/outing copy lives in uvGuidanceBrief.json, with instructions in
[compact guidance editing](../docs/uv-guidance-brief.md). Original rules and
full-text fields are retained; structured breakdown facts feed both full and
compact outing messages. This adds no personal-risk calculation or source.
