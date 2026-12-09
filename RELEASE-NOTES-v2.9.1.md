# EC-FIX-IT v2.9.1 — Holiday range detection fix

- Detect annual promo selectors that alias month/day values and return literal holiday keys, including creatives using the preview-date helper.
- Recognize combined AND/OR conditions, such as December 15–25 and December 26–January 1.
- Merge the New Year window into one continuous range instead of separate January/December entries. Preserve inclusive boundaries, first-match priority, preview-year mapping and leap-year dates.
- Continue inspecting code statically. Creative scripts and their preview-date hooks are not executed by the detector; unsupported expressions are rejected.
- The same detector is used for local files and inspected AppLovin iteration/frame sources. Existing date-range deduplication is preserved.

## Validation

All five supplied creatives now return exactly two recurring ranges and retain their date-parameter support. Their original bytes are unchanged. Existing annual-object, boolean, fixed-month, holiday-mode, nested, guarded and tuple/calendar regression tests pass, including merged AppLovin dropdown coverage.

## Slack update

Fixed missed holiday ranges in SIPs that switch promos using month/day conditions. The checker now recognizes December 15–25 and December 26–January 1, with the New Year period shown as one range. Existing calendar detection remains covered by regression tests; no changes to creative files are needed.
