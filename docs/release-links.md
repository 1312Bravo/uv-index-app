# UV Scout release links

Use this page as the central place to find the links shared with testers.

The Daily guidance range subtitle now uses normal, non-italic text. Published
on 4 December 2026 from source commit `538d399`, with web deployment
`xz1gorc5mn` and Android preview update group
`99a4cc0c-154e-44f6-8c24-e5811897114b`, runtime `1.0.0`. After reassigning
the production alias, the public site was verified to serve the new web
bundle with HTTP 200.

UV Outlook and Plan an Outing now share one weather/UV forecast. Background
refreshes keep the last successful snapshot visible and show a retry notice
after failure. Daily UV guidance shows a centered subtitle for the full day
or the rest of today. Published on 4 December 2026 from source commit
`30fd520`, with web deployment `ufjx62ndoz` and Android preview update group
`3c953c9b-a7a3-4b0c-8c4f-5128d06eeb8f`, runtime `1.0.0`. All 87 tests and
TypeScript passed. Live web checks confirmed both subtitles and Tomorrow.

The Plan an Outing heading now uses the same capitalization as Daily UV Summary. UV guidance and location messages use plain punctuation instead of decorative separators. This was published on 4 December 2026 from source commit `e52b9a1`, including the heading fix from `9a6b9aa`. The web deployment is `z8rof4ab9o`. Android preview update group
`3baf65c5-8dbf-4ea8-ac3b-e13e6ca1196f` uses runtime `1.0.0`.

The hourly UV charts now state that each value covers the hour ending at its
label. Screen readers announce that preceding-hour period too. This was
published on 30 November 2026 from source commit `b0f4bf8`. The web deployment
is `z6ogwsg706`. Android preview update group `7aec2446-7cda-4236-86e6-4e0564afd0f8`
uses runtime `1.0.0`.

The Daily UV outlook, full-day charts and summaries, and compact UV guidance
across Now, Custom time, and Plan an Outing were published on 3 December 2026
from source commit `8de5e2d`. The web deployment is `0svbzgethb`. Android
preview update group `d07c7a3f-c595-4465-aec9-3392bbbd42dd` uses runtime
`1.0.0`.

The location time-zone request now uses the shared 12-second timeout and
cancellation, and selected options use a checkmark. These fixes were published
on 4 December 2026 from source commit `7ab2ea6`. The web deployment is
`5cw0zadq0t`. Android preview update group
`66ee518d-9409-4907-8c5c-4092cefdeb92` uses runtime `1.0.0`.

## Web app

- Public production app: <https://uvscout.expo.app>
- Latest deployment: <https://uvscout--xz1gorc5mn.expo.app>
- EAS Hosting deployments: <https://expo.dev/projects/16af89d2-ff27-4f27-9586-517473700c63/hosting/deployments>

The production URL is the stable link to share with anyone. See
[`web-release.md`](web-release.md) for deployment instructions.

The shared daylight trace now follows calculated solar elevation through each
forecast day and location, with a slightly taller track and reference guides.
UV bars are orange in UV Outlook and Plan an Outing. This was published on
30 November 2026 from source commit `2ef2eca`. The web deployment is
`6ti4wilfmk`.

Custom-time UV now shows the original hourly average for the interval containing
the selected time, with its full period and matching chart highlight. Exact-hour
choices start a new interval. This was published on 30 November 2026 from source
commit `7659d0a`. The web deployment is `bn5eqrplly`, and production was checked
to serve the new bundle with HTTP 200. All 56 tests and TypeScript checks passed.

Saved locations are now available in the Location tab and persist in the
current app or browser profile. The web update was published on 21 November
2026 from source commit `857c03f`. The web deployment is `tnra3b6jp7`.

Saved locations now prompt for an editable map-derived name while preserving
the selected coordinates. This web update was published on 23 November 2026
from source commit `a777ee7`. The web deployment is `8b1iz8zn8e`.

Removed the border around the saved-location name field. This web update was
published on 23 November 2026 from source commit `1d2c997`. The web deployment
is `u9n2g1awhj`.

The saved-location name is now underlined, with a short divider and reduced
space before Cancel and Save. This web update was published on 23 November 2026
from source commit `d67efef`. The web deployment is `4ukcgv8i4j`.

The saved-location dialog divider now spans the dialog content width and sits
closer to the name field. This web update was published on 23 November 2026
from source commit `fcce7b2`. The web deployment is `reb87q8llc`.

The saved-location name now uses the full-width divider as its underline,
without a separate text underline. This web update was published on
23 November 2026 from source commit `53ec11a`. The web deployment is
`98akkakqt7`.

Saved locations can now be reordered by long-pressing and dragging on Android,
or dragging with a mouse on the web. The selected row lifts slightly while
moving, and its order persists in the app or browser profile. This update was
published on 29 November 2026 from source commit `41a7cc1`. The web deployment
is `nwl8v215t5`.

While reordering saved locations, pausing over a new position now previews the
drop order after a short delay, before the user releases the row. This web
update was published on 29 November 2026 from source commit `de853c4`. The web
deployment is `xg4uaqcxk4`.

Desktop saved-location dragging no longer displays a pointer-following browser
ghost. The row stays in its list position until a hover pause previews the new
slot. This web update was published on 29 November 2026 from source commit
`4d399e3`. The web deployment is `i4opswvc8x`.

Removed the gray hover highlight from other saved-location rows during desktop
dragging. This web update was published on 29 November 2026 from source commit
`dbed73a`. The web deployment is `g7vzbcl8tg`.

The Plan an Outing AQI range summary is small again, while the audience advice
remains larger. A new small meaning line follows the highest category reached.
This was published on 15 November 2026 from source commit `46ec642`. The web
deployment is `j3pinmq5yg`; the Android
`preview` update group is `94d4ac6a-bc02-4f07-a967-1ac7bb2eea76` with runtime
`1.0.0`.

The Plan an Outing air-quality description now matches the UV Outlook text size.
This was published on 15 November 2026 from source commit `3fee0c2`. The web
deployment is `dw76826lx9`; the Android `preview` update group is
`eb2146c5-f8b1-4389-a15d-cbaa93113fdc` with runtime `1.0.0`.

Air quality in UV Outlook, Plan an Outing, and Info, along with native spelling
for selected location names, was published on 14 November 2026 from source
commit `aef4d0a`. The web deployment is `74q95hxt5x`; the Android update group is
`5403f727-3efa-4f67-a0ec-d0e0afb7b92b` on the `preview` channel with runtime
`1.0.0`.

The light-background app and website icons, splash, and social preview were
published to the website on 13 November 2026 from source commit `6664d14`.
The web deployment is `pij75122ey`.

The UV guidance and forecast interval fixes from commit `12125e8` were
published on 10 November 2026. The web deployment is `w9d0x3gtjs`.

The app page, website shell, and PWA theme now use the neutral off-white
background (`#FAFAF8`), published on 9 November 2026 from source commit
`d19d07e`. The previous website background update from 6 November matched the
then-current app and icon background (`#F5F2EC`).

## Android app

- EAS project builds: <https://expo.dev/accounts/bravogroup/projects/uvscout/builds>
- Latest APK build (version code 4): <https://expo.dev/accounts/bravogroup/projects/uvscout/builds/8ade2912-0fe2-421d-b60a-2c0258cc7c02>
- APK download: <https://expo.dev/artifacts/eas/jZv6HjuB206_cUWAjKFB5-HNcC15xx8DmCxtvDeYygc.apk>
- Light-background icon build (version code 3): <https://expo.dev/accounts/bravogroup/projects/uvscout/builds/0d8ab723-1fed-4f1f-a378-e09dbff59f2a>
- Latest Android update: <https://expo.dev/accounts/bravogroup/projects/uvscout/updates/99a4cc0c-154e-44f6-8c24-e5811897114b>

The 4 December 2026 `preview` OTA update cleans up user-facing UV guidance and location punctuation, and aligns the Plan an Outing heading capitalization. It was published from source commit `e52b9a1` with runtime `1.0.0`. Update group `3baf65c5-8dbf-4ea8-ac3b-e13e6ca1196f` uses channel `preview`.

The 30 November 2026 `preview` OTA update replaces custom-time UV interpolation
with the containing hourly mean and shows its period. It was published from
source commit `7659d0a` with runtime `1.0.0`. Update group
`3ca7f97d-51ec-4cc9-b2ca-5b40dd28c8e5` uses channel `preview`. The existing
version-code-4 APK can receive this update without a new installation.

The 30 November 2026 `preview` OTA update adds the solar-elevation daylight
trace and orange UV bars. It was published from source commit `2ef2eca` with
runtime `1.0.0`. Update group `41c4e290-7af3-4908-816f-ea3ccf64c720` uses
channel `preview`. The existing version-code-4 APK can receive this update
without a new installation.

The 29 November 2026 `preview` OTA update keeps the saved-location row in its
discrete hover-preview position until release. It was published from source
commit `4d399e3` with runtime `1.0.0`. Update group
`e228ae64-eb98-4f0e-a9bc-1417afb8ca33` uses channel `preview`.

The 29 November 2026 `preview` OTA update previews the saved-location drop
position after the user pauses briefly over a new slot. It was published from
source commit `de853c4` with runtime `1.0.0`. Update group
`9cdc32b2-ae8d-44d5-92cd-78d3898cae59` uses channel `preview`.

The 29 November 2026 `preview` OTA update adds persistent saved-location
reordering by long-pressing and dragging. The held row stays at full opacity
before and during its lift. It was published from source commit `41a7cc1` with
runtime `1.0.0`. Update group `afe48bdc-db68-4bc5-8eed-bc77a807f8a4` uses
channel `preview`.

The 23 November 2026 `preview` OTA update uses the full-width dialog divider
as the saved-location name underline, without a separate text underline. It
was published from source commit `53ec11a` with runtime `1.0.0`. Update group
`601afa6d-dba4-4b10-b7a6-dc0aeb701705` uses channel `preview`.

The 23 November 2026 `preview` OTA update makes the saved-location dialog
divider span the content width and moves it closer to the name field. It was
published from source commit `fcce7b2` with runtime `1.0.0`. Update group
`119ecaa8-c673-48f0-a50e-f3fafe24704e` uses channel `preview`.

The 23 November 2026 `preview` OTA update underlines the saved-location name
and adds a short divider while reducing the space before Cancel and Save. It
was published from source commit `d67efef` with runtime `1.0.0`. Update group
`84a6be24-3c46-47fc-a3d6-5304a57c6893` uses channel `preview`.

The 23 November 2026 `preview` OTA update adds the saved-location naming
dialog and custom saved names, keeping coordinates unchanged. It was published
from source commit `a777ee7` with runtime `1.0.0`.

The saved-location name field border was removed on 23 November 2026 from
source commit `1d2c997`. Android update group `ea45170b-b394-4f22-87a6-901e0c96c7e1`
uses channel `preview` and runtime `1.0.0`.

The 21 November 2026 preview APK adds saved locations and includes the native
AsyncStorage dependency. It was built from commit `d407506` as version code 4,
with runtime `1.0.0`. Install this APK over version code 3 to update existing
Android installations.

The completed 13 November 2026 Android APK build includes the light-background native
icon and splash from commit `6664d14`. Its update channel remains `preview`
with runtime `1.0.0`. Existing version-code-2 installations need this new APK
to change the icon and startup screen.

The 10 November 2026 Android OTA update uses channel `preview`, runtime
`1.0.0`, and the same source commit `12125e8` as the web deployment.

The neutral off-white background is live on the website and Android preview.
The web deployment is `60ckl6wm5a`; Android update group
`cd087018-14d6-479f-952d-ab99b77aba55` uses channel `preview`, runtime `1.0.0`.

The forecast-point note now loads on the Location page on 8 November 2026 from
source commit `964a7f5`. It uses coordinates from the existing Open-Meteo
time-zone request, avoiding an extra request. The web deployment is
`8gd503fzkg`; Android update group `30d1f153-8a20-4b87-9c06-76a7fe6cdf20` uses
channel `preview`, runtime `1.0.0`.

The location source links were grouped beneath the forecast-point note on 8
November 2026 from source commit `0e309d3`. The web deployment is `sfi0bb9dy4`;
Android update group `d1b90f61-9e12-44d9-999e-dc05fe7026c5` uses channel
`preview`, runtime `1.0.0`.

The forecast-point note and updated Sources section were published on 7 November
2026 from source commit `a5f11de`. When Open-Meteo returns forecast grid
coordinates and Photon finds a nearby mapped place, the app shows the grid
center's approximate distance from the selected location and that place name.
The note is omitted if the optional place lookup is unavailable. The web
deployment is `0gsv4w2m53`; Android update group `e05ae82f-ac8d-4f49-9c6c-7fd3615f740a`
uses channel `preview`, runtime `1.0.0`.

The outing duration selector was updated on 7 November 2026 from source commit
`7451ee3`. It offers half-hour steps through the available two-day forecast
window.

The latest chart styling update was published 1 November 2026 from source
commit `ff14bf3`. Past chart bars and labels are gray. Current and future bars
use the previous softer shade; the selected outing remains highlighted by its
background. The Android update uses channel `preview`, runtime `1.0.0`.

The website branding was then restored from source commit `240037e`: the
loading logo and PWA icons again use the original solid stone background.
The new Android APK embeds the current UI and restored loading logo, keeping
runtime `1.0.0` and incrementing the Android version code to 2.

Existing APK installations receive these UI changes through Expo Update.
Open the app with an internet connection, allow the update to download, then
fully close and reopen it. Installing the new APK is required to change the
native loading logo; uninstalling the existing app first is unnecessary.
Chrome may retain the previous installed website icon until its manifest
refreshes. Removing and re-adding the website shortcut picks up the current
icon when the old one persists.

The install link is specific to a build; share the newest one with Android users.
See [`mobile-release.md`](mobile-release.md) for install and update details.
