# Gemini (gemini.google.com) page facts

What `sites/gemini/page.js` relies on. Verified on the live signed-in page in VoiceGrid's WebView2 on 2026-12-23
(with no personal chat text recorded). Built for 1:1 operational parity with `Muse.gridset`.

## Page

| Thing | How to find it | Notes |
|---|---|---|
| Prompt box | `[contenteditable="true"][aria-label*="prompt" i]`, fallback Google sign-in `input[type="email"]` / `input[name="identifier"]` | Accessible name: `Enter a prompt for Gemini` |
| Messages | `user-query, model-response`, fallback `[data-message-id], [data-turn-role]` or walking up from `button[aria-label="Copy prompt"]` / `button[aria-label="Good response"]` | User toolbar: `Copy prompt`, `Edit`. Gemini toolbar: `Good response`, `Bad response`, `Redo`, `Copy`, `Show more options` |
| Sidebar toggle | `button[aria-label="Close sidebar"]`, `button[aria-label="Open sidebar"]`, `button[aria-label="Main menu"]` | Docked open when maximized; overlay drawer on narrow widths |
| Sidebar items | Links inside sidebar (`Agent`, `New chat`, `Library`, `Images`, `Scheduled`, `Customize`, `New notebook`, conversation links) | Skips `Gemini - new chat` logo link and per-row `More options for ...` buttons |
| Chat / Task slider | `button` / `[role="tab"]` with text `Chat` and `Task` | Switches between Chat mode and Gemini's Agent Task mode (`Mode/Toggle_Task_Headphones`) |
| Upload & tools (`+`) | `button[aria-label="Upload & tools"]` | Opens menu (`Files`, `Avatar`, `More uploads`, `Search Google`, `Create image`, `Create video`); menu items become the active options/items list |
| Record / Dictate | `button[aria-label^="Dictate"]` | Accessible name: `Dictate (^⇧D)` (`Voice/Dictate_Headphones`) |
| Mode picker | `button[aria-label^="Open mode picker"]` | Accessible name: `Open mode picker, currently ...` |
| Search chats | `button[aria-label="Search chats"]` | Inside sidebar |
| Settings | `button[aria-label="Settings"]` | Bottom of sidebar |
| Get app buttons | `button`/`a` matching `Get app` / `Get the Gemini app` / `Download app` | Hidden by `page.js` (and `hide-popups.js` on load in VoiceGrid) — both top-right and sidebar bottom |
| Signed-out Sign in | `Sign in` / `accounts.google.com` links and buttons | Reached by `Read options`, `Previous option`, `Next option`, `Select`; `Keyboard`/`Type` focuses Google's email input on `accounts.google.com` |

## Prompts that wait for an answer (2026-12-30)

- **Email draft, read on the signed-in page 2026-12-30:** asked to send an email, Gemini shows an `action-card`
  (`gmail-v2`) inside its newest message, not a dialog, with no button that declines: you leave it. Controls: Undo and
  Redo (disabled until a change), Attach files, "remove <address>" per recipient, To recipients, Cc, Bcc, Email subject
  (`input`), Email message (`textarea`), Help me write, and in `gem-button` Copy, Send via Gmail and More send options
  (its menu held Open as draft). `draftCard()` lists Send via Gmail and More send options first, then the text boxes, then
  the rest. Select on a text box puts the cursor in it, and the next Type press keeps it there.
  Pressed in Grid 3 on 2026-12-30: the order, Previous option, and typing in the subject all worked. Select on Copy does
  nothing (2026-12-31: no copied message, clipboard unchanged; likely because browsers refuse a copy started by a script). A draft card times out later ("Action timed out") and then has no controls.
- No other real Gemini prompt has been seen. For those, `promptBox()` finds
  it by its buttons: one that declines (Cancel, Don't send, Not now ...) and any other beside it, together in the newest message or below it. Dialogs were already listed whole.
- Read options, Previous and Next option and Select reach every control in it: buttons (Reply and Edit included, which
  are skipped as toolbar buttons elsewhere), radios, checkboxes and dropdowns. The answer buttons come first, then the
  other controls, then the message's usual options.
- Select turns a radio on and says so, moves a plain dropdown to its next entry, and opens a drawn one.
- Known limit: a prompt whose declining button uses other words, or another language, is not found. Below the message it is then
  reached only with More's Next item.
- Tested on the mock page only (`node tests\test-site-scripts.mjs prompts` runs the 16 named prompts, `gemini-prompts` presses the controls). Untested on a real prompt and in Grid 3.

## Tested on 2026-12-23

- **VoiceGrid live WebView2 (signed in):**
  - `Get app` buttons (top-right and sidebar bottom) hidden cleanly.
  - `Chat / Task` toggled live between Chat ("Where should we start?") and Task ("What can I check off your list?").
  - `Menu / Chats` opened and closed the left sidebar cleanly.
  - `Next chat` opened the sidebar and outlined `Agent` and subsequent items with an unclipped inset orange border.
  - `Next option` outlined visible options cleanly (including mode picker, Upload & tools, Chat/Task, Record).
  - `More` > `Tools (+)` opened the `+` Upload & tools menu; `Next item` outlined `Files`; `Close` dismissed it; `back` returned to Gemini Home.
  - `Keyboard` opened `Gemini keyboard`; `back` returned cleanly.
- **Grid 3 (`grids/Gemini.gridset`):**
  - `tools/build-site.ps1 -Site gemini`: built cleanly (6 grids kept).
  - `tools/check-gridset.ps1`: 6 grids, 0 problems.
  - `tools/evaluate-gridset.ps1`: 0 `fix`, 1 `improve` (Keyboard group 2 has 29 keys, matching Muse), 6 `check`.
  - **Untested in Grid 3:** live cell presses in Grid 3 (needs import of `grids/Gemini.gridset` into Grid Explorer and sign-in in Grid 3's WebView2 profile).
