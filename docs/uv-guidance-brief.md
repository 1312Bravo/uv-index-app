# Compact UV guidance wording

Current UV, Custom time, Daily, and Plan an Outing use bold labels followed by
compact facts/actions. Keep explanations, time windows, duration, coverage,
and conditional protection qualifiers when shortening copy. Text uses the
existing 13 px body/19 px line-height scale and 14 px section headings.

## Editable wording

- uvGuidanceBrief.json owns Now/Custom/Outing labels, compact messages,
  band-specific timing text, and breakdown templates.
- uvBriefText.ts validates non-empty definitions and named template fields.
- getHourlyUvGuidance returns briefBullets alongside its original meaning,
  actions, and cloudNote. Its existing raw-band choice controls both outputs.
- getOutingUvBrief formats the existing summary and getUvScoutInsight result.
  It uses shared UV periods, durations, weekday formatting, and half-hour
  opening-time approximation. All precise detailed times remain available.
- getUvBreakdownFacts supplies identical profile facts to the original full
  wording and the new outing briefing. Do not parse rendered sentences.
- Daily uses its existing dailyUvGuidance.json briefLabels/briefMessages for
  day-specific narratives and daylight suggestions.

UV/time thresholds stay in uvScoutRecommendationRules.json. Copy edits must
preserve most-people qualifiers, raw 3/8 boundaries, broad-spectrum SPF 30+,
generous application to uncovered skin, protection before going outside or
before the relevant UV period, clothing/hat/eye protection/shade, and the
product-label/at-least-two-hours/swimming/sweating/towel-drying conditions.
Keep 8+ extra care and cloud/reflective-surface reminders when triggered.

Briefing changes are presentation only. The original domain result remains
available and existing rule tests still run. Added compact-copy tests cover
boundaries, high peaks within low-average outings, original mean/time facts,
partial coverage, separated periods, and weekday changes across midnight.
