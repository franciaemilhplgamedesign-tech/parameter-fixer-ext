# EC-FIX-IT v2.6.1 - Browser-only Assets (BETA)

- Removed the companion Figma plugin requirement. No Figma Desktop, plugin installation or API token is needed.
- Assets detects open Figma browser files. Start collecting, then select layers and click Export using Figma's own browser controls.
- Supported native blob exports are collected into the extension. If collection fails, the original browser download is preserved.
- Add files or Figma export ZIPs directly, including drag-and-drop. Stored and deflated ZIPs are unpacked locally.
- Preview images, GIFs and videos; choose which exports to include; always download the result as a ZIP with an assets/ folder. PDF files are retained without an embedded preview.
- Preserve the collection while switching browser tabs to Figma. Other preview tools rebind when you leave Assets.

## How to use

1. Open your Figma file in Chrome/Edge and select a whole frame for one image, or individual layers for separate exports.
2. Add an Export setting in Figma's right sidebar, choosing format and scale.
3. Open EC-FIX-IT > Assets (BETA), choose the Figma file, and click Start collecting.
4. Click Export in Figma. Keep the extension panel open. Select collected assets and click Download ZIP.
5. If the file goes to Downloads instead, use Add exported files / ZIP or drop that download into Assets. This works independently of automatic collection.

## Scope

Figma performs the rendering and determines export formats. The extension does not read the canvas selection directly, enumerate hidden layers, or configure Figma's export settings. For animated output, select the complete frame and use Figma's animation export when available. Exported MP4/WebM/GIF bytes are retained; the extension does not turn a still image into a video. Formats: PNG, JPG, WebP, GIF, SVG, AVIF, MP4, WebM and PDF.

Automatic collection handles standard native Figma blob downloads and lasts up to 15 minutes. Other download mechanisms may require local import. Closing the panel during transfer falls back to a browser download. Assets are held in panel memory; download your ZIP before closing it. Limits: 512 MB per input file, 1 GB / 2,000 assets per collection. ZIP64 and encrypted archives are unsupported.

## Validation

Passed native capture tests for opt-in arming, sequential chunks, byte integrity, failed-transfer download fallback and unrelated-download isolation. Passed stored/deflated ZIP import and asset-folder ZIP round trips, corruption/oversize rejection, panel import/selection/preview controls, interrupted-transfer recovery, side-panel persistence and rebinding. Tests use browser mocks and generated export fixtures. The active browser could be inspected but not controlled by the available UI tool, so live Figma export collection was not verified; direct file/ZIP import remains available.

## Slack update

Assets (BETA) now works without Figma Desktop, a companion plugin, or an API token. Export selected layers using Figma's browser controls, collect the output or add its downloaded ZIP, preview and select assets, then download an assets-folder ZIP. Exported images, GIFs and videos are preserved.
