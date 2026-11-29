# EC-FIX-IT v2.7.0 - Dynamic SIP builder

- Dynamic Export is now a working SIP builder using selected assets from Assets > Export, or Figma-exported images/videos/ZIPs imported directly. No Figma Desktop, companion plugin or API token is required.
- Arrange assets and text on a configurable canvas. Drag layers; adjust position, size, rotation, opacity, contain/cover fit and stacking order.
- Add fade, slide, zoom and pulse animations with duration, delay and looping.
- Keep a default layout and duplicate scheduled variants. Set inclusive dates/date ranges; the first matching scheduled layout wins. Preview a date before export.
- Save/load editable JSON projects including assets.
- Generate a standalone SIP HTML with Base64 assets, viewport metadata, acs-languages=en, date query support, responsive canvas scaling and MRAID readiness/viewability handling. Only used assets are embedded.
- A full-screen click surface resolves window.mraid live per click and reads the platform-injected window.clickTag; no destination URL is hardcoded.
- Run the existing Checker on the actual generated HTML before downloading. Checker errors, including the Windows-style 3.4 MB SIP cap, block download. Assets with unsafe/external SVG content are rejected; export those as PNG from Figma.

## Use

Open Assets > Dynamic Export. Use selected files from Export or import Figma exports. Add assets to the layout, edit layers and animations, then duplicate for date-scheduled variants. Use Show scheduled layout to test a date. Click Check & download SIP HTML. Save the editable project before closing the panel.

## Scope

The builder consumes Figma's exported files; it does not reconstruct editable Figma layers or fetch hidden layers. Exported video/GIF assets retain their animation. Scheduled dates use the device's local calendar; ?date=YYYY-MM-DD overrides the preview date. Generated copy is English-only and declares en. Projects support up to 50 layouts, 100 layers per layout and a 24 MB embedded asset library; the final HTML still must meet the 3.4 MB SIP limit. Use smaller Figma exports if needed.

Static checks are not MRAID certification. Validate the HTML on devices and in the target ad container before client submission.

## Validation

Passed schedule boundary/overlap/fallback and leap-date tests, inline-asset and unused-library handling, script injection and SVG-reference validation, video viewability/resume, live click-target lookup, responsive sizing and size-limit checks. Local browser QA exercised asset transfer into the builder, adding layers, copy edits, animation choice, date scheduling, drag placement and HTML download. The downloaded HTML reported 0 Checker errors and 0 warnings. Figma collection and Review/parameter regression checks remain covered separately; live advertising SDK/device validation was not performed.

## Slack update

EC-FIX-IT now builds dynamic SIP HTMLs from Figma exports. Arrange assets/text, add animations, schedule layouts by date or range, preview dates, and save editable projects. HTML exports embed the used assets, include full-screen MRAID click handling, and pass through the Checker with the 3.4 MB SIP limit enforced.
