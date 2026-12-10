# EC-FIX-IT v2.9.2 — No automatic click-through check

- Added **No automatic click-through** to the Checker. It follows supported helper functions and aliases to MRAID/browser open calls without executing creative JavaScript.
- Report an error for detected startup, timer, lifecycle/media-event, Promise or synthetic-click paths that can open the destination without a user-tap callback. Supported string-based timer code is parsed statically. Literal unreachable branches are excluded.
- Report document/window-wide tap handling as a review warning, not proof of automatic clicks or fabricated CTR. Unrelated global analytics listeners are not flagged unless their callbacks reach click-through code.
- Review delayed user delegation, guarded callbacks and incomplete parsing as warnings rather than claiming observed automatic clicks. Supported decoded end scenes are inspected as well.
- Newly generated Dynamic Layout SIPs use a dedicated full-screen creative surface instead of document-level click handling. They reject missing/untrusted events and keep live injected MRAID click targets. Existing uploaded HTML is not silently rewritten by this check.
- Existing fix/compress downloads remain blocked by final Checker errors. The new rule does not automatically delete or rewrite arbitrary CTA/timer behavior; inspect flagged source and test it in the target SDK.

## Validation

Tests cover genuine CTA-scoped taps, startup/IIFE calls, timers, string timers, lifecycle/media events, Promise callbacks, synthetic clicks, broad hit areas, delayed user delegation, helper/alias chains, lexical names, comments/strings, dead code and supported decoded HTML. Dynamic Layout presets, trusted/synthetic click behavior, preview isolation, compression, Review, parameters and language metadata regressions pass.

The supplied client example produces a warning for document-wide pointerup/touchend/click listeners, not an automatic-click error. No initialization, timer or synthetic-event click trigger was found in that example. The original file is unchanged. Static paths are not evidence that a click actually occurred or that CTR was fabricated; runtime SDK verification remains necessary.

## Slack update

Added a No automatic click-through rule to EC-FIX-IT. It detects supported automatic click paths and separates them from broad document-wide tap warnings. Newly generated Dynamic Layout SIPs now use a scoped creative tap surface with a trusted-user-event guard. Existing creative files remain unchanged by checking.
