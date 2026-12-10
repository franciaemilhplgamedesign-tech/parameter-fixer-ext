# EC-FIX-IT extension

Local Chrome/Edge tools for SIP/MIP parameters, HTML fixes, source checks, compression and screenshot review. No hosted dashboard.

## Automatic Windows updates — v2.2.1

Download EC-FIX-IT-Windows-Updater.zip from the [latest release](https://github.com/franciaemilhplgamedesign-tech/parameter-fixer-ext/releases/latest). Extract it and run Install-Updater.cmd. Select the EXISTING unpacked EC-FIX-IT folder and paste its ID from your browser extensions page. Setup installs the latest release into that same folder. Click Reload once, then reopen EC-FIX-IT and confirm Windows updater connected.

After setup, startup/six-hour checks install future releases automatically when EC-FIX-IT tools are closed, then reload. The Updates panel has an opt-out checkbox and an immediate install button. No manual ZIP extraction/reinstallation is needed for later updates. Existing extension ID and Review data are preserved. Windows 10/11, .NET Framework 4.5+ and Chrome/Chromium 119+ are required. See [setup, recovery and unregister instructions](windows-updater/README.md).

New users can first Load unpacked from the extension ZIP, then set up the helper. Without the helper, replace files manually in the same folder and click Reload. Enable Allow access to file URLs for local HTML previews.

## One outer date/language pair — v2.3.0

AppLovin links now use `...Preview/?h=first.html&h2=second.html&date=2026-12-01&language=de`. The fixer embeds same-origin parent inheritance; the extension supplies the adapter early in accessible AppLovin/local frames. Cross-origin hosts must forward parameters themselves. Direct HTML and localhost retain `?date=...&language=...`. See the latest notes for scope and examples.

## Preview overrides — v2.5.0

Parameters retains URL parameter mode and adds preview clock/language overrides. Both toggles start enabled. Turn off Add date and language parameters to URL to preview unsupported files without URL readers. Apply reloads the linked preview; auto-refresh and holiday navigation use the same selections. Existing translations are required for language switching. Original HTML is not modified.

## Tools

- Parameters: date/language testing across AppLovin iterations, local HTML and localhost, detected holiday ranges, Previous/Next and auto-refresh.
- Parameter Fixer: supported date/language patches for current/bulk HTML.
- Checker: MRAID/source/network/WebGL/end-scene checks, selected MIP 5 MB / SIP 3.4 MB caps, proposed fixes and compression.
- Review: screenshots with optional HTML added with Add HTML, max 20 files total; optional remembered task name and additional notes, export or upload in capture order (HTML last), with a task-aware grammar/filename prompt or grammar-only prompt when no HTML is selected, for manual sending. Successful transfer closes its extra popup.

Static checks are review aids, not certification. Test fixed creatives in the target container. Live ChatGPT behavior depends on its current controls and needs browser validation.

## Releases

Run scripts/build-release.ps1 on Windows to compile the helper and generate the extension ZIP, setup ZIP and SHA-256 assets. Upload to a draft GitHub release first; publish only when all assets exist. The native updater requires EC-FIX-IT-extension-vVERSION.zip plus .zip.sha256 for every future release. Checksum verification uses the trusted repository release; code-signing is not provided.

[Latest release notes](RELEASE-NOTES-v2.9.2.md)

Created By: Emil Son Francia | October 2026

The toolbar icon opens a persistent browser side panel. It stays open while you interact with the preview, follows tab changes in its own browser window, and retains the optional detached window. Close the side panel when allowing an automatic update to install.

Screenshot capture requests optional browser capture access on its first click. This is needed when a persistent side panel or detached window no longer has temporary activeTab access. Grant the browser prompt once; local files also require Allow access to file URLs.

Fix all & compress HTML combines MRAID fixes, reserved click-name cleanup, supported Base64 asset/end-scene packaging, optional safeguards, compression and final checks. Errors or unresolved fixes block the download.

Add HTML is a file icon beside Review selection controls. It collects the linked local HTML only on click; opening tools and capturing screenshots do not add files automatically.

## Dynamic Layout (BETA) — v2.9.0

Import Figma-exported layouts as a ZIP with one folder per layout. `evergreen/` is the default; other folders require a date/date range. Portrait and landscape variants stay together. Choose among 21 actual SIP layout types, apply product/panel animation presets, preview the generated SIP, optionally set its filename and export checked/compressed HTML within the 3.4 MB SIP limit. No Figma Desktop, companion plugin or token is needed for ZIP import.

Whole-frame exports preserve the design. Separate assets need editor placement because ZIPs do not contain Figma coordinates. Product presets require separate product/panel assets. Save editable projects before closing the panel. Preview uses a simulated MRAID object; downloaded HTML uses the real bridge. See [latest release notes](https://github.com/franciaemilhplgamedesign-tech/parameter-fixer-ext/releases/tag/v2.9.0) for format, scheduling, presets and validation limits.

## Holiday detection — v2.9.1

Recognizes literal-return month/day promo selectors, including preview-date hooks and New Year windows. December 26–January 1 appears as one recurring range. See [release notes](RELEASE-NOTES-v2.9.2.md).

## No automatic click-through — v2.9.2

The Checker detects supported automatic CTA paths and separately warns about broad document/window tap listeners. A global tap listener alone is not evidence of fabricated clicks. New Dynamic Layout exports require a trusted click on their dedicated creative surface. See [release notes](RELEASE-NOTES-v2.9.2.md).
