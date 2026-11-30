# EC-FIX-IT v2.9.0 — Dynamic Layout (BETA)

- Replaced the Assets tab and its Export/Dynamic Export screens with one Dynamic Layout workflow.
- Check the focused Figma design/preview tab and its visible selection/link information. Direct frame geometry/assets are not extracted from the browser canvas; ZIP import is the working route without Desktop, a companion plugin or an API token.
- Import one layout per ZIP folder. `evergreen/` is the non-holiday default and needs no dates. Every other folder requires one date or an inclusive date range. All-dated projects without evergreen are allowed; they intentionally show no layout outside their scheduled dates.
- Keep portrait and landscape variants together. Orientation names/subfolders take precedence; otherwise image/video dimensions determine orientation. Missing orientations fit the available variant without cropping.
- Choose the actual SIP layout type (concept2) from 21 types: infographic, carousel, grid, stream, rotate, text, card, landing, reviews, beforeafter, pop, video, billboard, localize, receipt, stickynote, notes, checkoutcart, falling, whiteboard and float. `dynamicdate` is not offered as a layout type.
- Apply ready-made product/panel animations per orientation. Includes scrolling carousels, grids, streams, orbit rotation, pop swaps, falling products, floating heroes, sequential reveals and scrollable landing sections. Background roles stay fixed. Localize uses already-localized assets; it does not translate content.
- Edit asset roles, position, size, stacking, opacity, rotation and animation timing. Add a live date label using `{date}` or `{date:long}`. Dates baked into frame images remain baked in.
- Preview the actual generated/compressed SIP before export in a separate sandbox. Test dates, portrait/landscape viewports and simulated MRAID clicks without opening a store. Save/load editable projects with embedded assets.
- Optional export filename. Blank uses `SIP_DynamicLayout_MMDDYYYYHHmm.html` at download time in the browser's local timezone, e.g. `SIP_DynamicLayout_113020261003.html`.
- Export self-contained HTML with embedded assets, viewport and `acs-languages=en`, real MRAID readiness/viewability handling and live injected click-target lookup across the full screen. Compress and run the existing Checker on the actual final HTML. Errors or size above 3.4 Windows MB (3,565,158 bytes) block download. Static-image optimization is optional; exported GIF/video animation is preserved.

## ZIP example

```text
evergreen/portrait.png
evergreen/landscape.png
cyber-monday/portrait.png
cyber-monday/landscape.png
```

You may instead use `evergreen/portrait/` and `evergreen/landscape/` for separate layers. Export whole frames for an exact visual match to Figma. Ordinary asset ZIPs do not contain Figma coordinates; separate layers start full-frame and must be positioned in the editor before export. Product-specific presets need separate product/panel exports; they cannot identify individual products inside a flattened frame.

## Scheduling and preview

Set dates for every non-evergreen layout. Overlapping dates use the first matching layout; priority controls reorder layouts. Test the date in the editor, then select Preview built SIP to run the generated HTML. Exported HTML accepts `?date=YYYY-MM-DD`, otherwise using the device's local calendar. The preview substitutes a simulated MRAID object only inside the sandbox; the downloaded HTML keeps its real `mraid.js` bridge.

The builder emits English date text and declares `en`. Layout-type selection does not translate copy. Save the editable project before closing the panel; the working project is held in memory.

## Validation and limitations

Automated tests cover ZIP paths/folders, evergreen and all-dated projects, inclusive boundaries, orientation selection, all 21 presets, generated HTML and compression checks, video viewability, injected click targets, the 3.4 MB cap, preview isolation/messages, filename defaults/custom names, and the full DOM import/schedule/preview/download workflow. Review, parameters, language metadata and fix-pipeline regression checks are included.

Live browser validation was blocked by the Windows sandbox startup failure. The connected Figma service also reached its plan tool limit, so the linked reference node could not be inspected. The supplied screenshot and HTML guided the workflow; no claim is made that flattened ZIP assets reconstruct editable Figma layers automatically. Verify real devices, asset composition and the target advertising SDK before client submission.

## Slack update

EC-FIX-IT now includes Dynamic Layout (BETA): import Figma layouts as a folder-organized ZIP, use evergreen as the non-holiday default, schedule date/date-range layouts, and keep portrait/landscape versions together. Choose from 21 SIP layout types and apply product-animation presets. Preview the built SIP before exporting, optionally name the file, and export checked/compressed HTML with full-screen MRAID clicks and the 3.4 MB SIP limit enforced.
