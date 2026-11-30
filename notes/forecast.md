# Forecast source

See the [source register](data-sources.md) for provider fields, code paths,
attribution, and limitations.

- Use Open-Meteo for the non-commercial prototype's UV Index and outdoor
  temperature forecast, alongside its existing place search.
- The choice avoids client-side API-key handling; it does not establish that
  Open-Meteo is more accurate than WeatherAPI.
- Show the previous hourly model value, Now, and the available future hours
  through tomorrow in one horizontally scrollable chart. Use narrow, closely
  spaced bins so more hours fit on screen. Start with one hour before Now and
  show all available future hours. The chart crosses local day boundaries and labels
  day changes.
- Request two local forecast days from Open-Meteo and retain all returned hourly
  data from five hours before the current hour through the end of tomorrow for
  outing planning and UV Outlook hour selection. This is UV Scout's near-term product horizon,
  not Open-Meteo's maximum forecast capability. If an outing extends beyond the
  returned hourly coverage, show the forecast end and ask the user to adjust the
  outing rather than silently changing their selection or treating missing hours
  as zero.
- Offer outing durations in 30-minute steps up to the last hourly timestamp in
  the requested two-day forecast, calculated from the selected start time. This
  uses the provider's actual configured forecast window rather than a fixed
  duration cap; a plan that later exceeds coverage remains selected and shows an
  adjustment message.
- Each bin shows cloud cover and temperature above a UV-height bar, with the UV
  value above the bar. The local hour and day label follow the bar; precipitation
  chance and expected amount appear in two compact rows below. Earlier hours are
  model values, not observed personal exposure.
- Show civil dawn, sunrise, sunset, and civil dusk markers on the same horizontal
  timeline above the bars. Draw an upper daytime arc and a reversed, lower
  nighttime arc in neutral grayscale. Show exactly one moving celestial icon at
  the selected timestamp: the sun during daylight or the crescent moon at night.
  The moon is an illustration of nighttime, not a moon-phase or moon-position
  forecast.
- Show the current local weekday, date, and time below the chart so the hourly
  outlook has explicit time context.
- The shared location summary above the Location, UV Outlook, and Plan an Outing
  content also shows the current date and time in the selected location's zone.
  Forecast and outing times use that same provider-resolved zone.
- Plan an Outing also shows a UV-only chart before guidance. It displays each
  hourly forecast bin that overlaps the selected outing, plus the complete bin
  at the next hour boundary when available. Each bin shows its UV value,
  category, bar, and time. This expanded visual range does not change
  overlap-weighted outing calculations. The full weather chart starts one hour
  before the selected outing, continues through the available forecast, and
  marks selected outing hours with a very light grey background.
- Above the UV Outlook chart, show a compact single-hour UV section. It defaults
  to Now and shows the UV estimate, rounded display category, intensity description,
  and short protection actions. The description and actions use the unrounded
  UV value, so values below 3 retain the low-intensity wording even if their
  display category rounds up. Omit the category-rounding note from UV Outlook.
  A Now/Custom time choice appears above the
  reading, with Now selected by default and labeled simply “Now”; exact local
  time remains in the shared location summary. Choosing Custom time reveals one
  compact scrollable list of future half-hour slots, with Today and Tomorrow
  labels inside the list. The selected custom time is centered above the list
  and shows the full local weekday, date, and time. Custom readings use the
  preceding-hour UV mean whose interval contains the selected time, without
  interpolation. Both 12:00 and 12:30 use the 12:00-13:00 mean timestamped 13:00.
  Show that hourly period below the forecast heading. Intervals include their
  start and exclude their end. Choices at or after the final UV endpoint are
  unavailable. The cloud reminder uses cloud cover from the hour
  containing the choice. The chart keeps the original hourly values, highlights
  the UV interval's endpoint bar, and moves the sun or moon icon to the selected time.
  Tapping a UV bar selects the first future half-hour choice in its interval.
  Earlier intervals remain context only. See [the timing review](uv-hourly-timing-review.md).
  The section assumes no outing duration. The service prefers Open-Meteo
  `current` model values in the Now bin and falls back to the current hourly value
  when a current field is unavailable. Label Open-Meteo's `current.time` as the
  latest estimate beside the Now reading, in the selected location's time zone,
  when available. This is the model value's time, not the live clock. Future
  selections use the hourly interval means described above.
  The open outlook refetches at each
  15-minute clock slot; this is a refresh choice, not a claim that the forecast
  is an observation. Cloud cover can add a reminder at elevated UV but does not
  change the UV value or protection band.
- Plan an Outing also refetches at each 15-minute clock slot while it is open.
  Its Now start and end continue to advance with the clock. Each forecast
  attempt times out after 12 seconds, then the app retries once before showing
  a retry control. This refresh and timeout behavior is an app choice.
- Temperature is context only, not part of UV risk or protection calculations.
- Show hourly precipitation probability and expected amount in millimeters below
  the hourly labels in both outlook and outing charts. These remain weather context
  and do not change UV values or protection guidance.
- Open-Meteo's `precipitation_probability` is the chance of more than 0.1 mm in
  the preceding hour; `precipitation` is the preceding-hour total in millimeters
  and may include rain, showers, or snow. Display each value under the hour ending
  at that timestamp, explain the timing briefly, and do not combine hourly
  probabilities into a chance for the entire outing. The Info tab explains both
  fields and clarifies that the outing's peak hourly chance is not an outing-wide
  probability. It also gives a cautious guide to hourly rain amounts without
  applying rain-intensity labels automatically to forecast bins or outing totals.
- Attribute Open-Meteo in the app and revisit licensing before commercial use.
- Forecast values are estimates, not a measurement of a person's UV exposure.
- For category lookup, round the raw UV Index to the nearest whole number:
  fractional parts below .5 round down, and .5 or above round up. Keep the
  forecast value itself unchanged. This is the user's chosen classification
  convention, not a separately verified rounding requirement from a source.
- For a selected outing, include every forecast hour whose one-hour interval
  overlaps the outing. Show peak UV Index and category plus a duration-weighted
  average UV; show average temperature and its minimum–maximum range. Weight each
  hourly value by its overlap with the outing, treating it as representative of
  its one-hour bin. These averages are app-derived summaries, not provider-issued
  period aggregates. Keep protection guidance based on the raw peak; category
  rounding is for display. Also report approximate time in raw-UV bands and
  identify incomplete forecast coverage rather than treating missing time as UV 0.
- Show the outing summary in a compact 2×2 grid: peak and average UV, average and
  range of temperature, duration-weighted average and range of cloud cover, and
  expected precipitation with peak hourly chance. Cloud cover remains separate
  context and never adjusts UV.
- For the outing precipitation total, sum preceding-hour amounts only when the
  full one-hour interval is contained within the selected outing; do not prorate
  partial hours. Show how many complete forecast hours contributed. If no complete
  interval exists, or any complete interval lacks an amount, show the total as
  unavailable rather than treating missing data as zero. Show the maximum
  probability among overlapping preceding-hour intervals separately; do not
  combine hourly probabilities into an outing-wide chance.
- In the outing chart, show the full overlapping outing interval in the same
  dark selected style. Add up to three surrounding hourly bins on each side,
  using the same number of context bins before and after where the available
  forecast permits; render these context values faintly.
- Show the forecast and actionable protection guidance as soon as start and
  end are selected; no shade or activity input is required. When covered
  forecast UV reaches raw UVI 3+, include clothing, eye protection, shade,
  sunscreen application, and conditional general two-hour reapplication
  guidance with earlier reapplication after water/sweat. This is not a personal
  timer or application tracker. Name the local forecast time windows for
  UVI 3–<8 and 8+. If very cloudy hours (76%+ per the
  Info mapping) overlap with UVI 3+, clarify that cloud cover does not replace
  the UVI forecast. Temperature and precipitation remain context, not UV
  modifiers. See the [active UV guidance](active-uv-guidance.md).
