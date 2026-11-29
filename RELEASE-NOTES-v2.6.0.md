# EC-FIX-IT v2.6.0 - Assets (BETA)

- Added Assets (BETA) for detecting an open browser Figma file and reading its selected layers through the included companion plugin.
- Choose one combined static image or individual assets, including hidden descendants.
- Export static PNGs at 1x/2x, or animated MP4s using the entire containing top-level frame. Multiple animated selections in the same frame share one export.
- Choose which layers to export, prepare image/video previews, and download the same files in a ZIP with an assets/ folder.
- Added chunked transfers with acknowledgements and explicit failures for interrupted or unsupported exports.

## Setup and beta limitations

Download the companion plugin from Assets (BETA) or the release asset. Follow its README to create a Figma plugin, keeping the Figma-generated ID. Run it in your browser Figma file and keep it open. The extension alone cannot access the canvas selection. No API token or remote service is used.

PNG is used for static output; MP4 uses Figma's native encoder at 30 fps/high quality. Animated descendants always export the complete top-level frame, including static snapshots. Separate animated frames remain separate files in combined mode. GIF image fills are treated as animated content. Hidden layers are listed; the reveal option applies to export copies. Original nodes are not rewritten; temporary copies are removed after export.

Native MP4 availability, plugin access on your Figma plan, and live browser integration still require validation. Automated tests use mocked Figma APIs; no live Figma export was performed for this release. Beta limits: 512 MB per asset, 1 GB per batch.

## Validation

Passed focused tests for hidden selections, full-frame animated/static exports, deduplication, cleanup after errors, safe ZIP naming, sequential chunk acknowledgements and binary integrity. Review collection/order, local filename prompts, sequential uploads and channel parameter regression tests also pass.

## Slack update

EC-FIX-IT now includes Assets (BETA): select layers in Figma, choose combined or individual PNG exports (including hidden layers), export complete animated frames as MP4, preview the output, and download everything as an assets-folder ZIP. One-time companion Figma plugin setup is required. Live Figma compatibility is still being validated.
