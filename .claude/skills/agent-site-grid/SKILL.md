---
name: agent-site-grid
description: Build, audit, and validate a new AI-agent or web-app grid set (VoiceGrid-first, dual fresh-subagent switch audits, then Grid 3 port and live validation). Use when adding a new web agent (Gemini, ChatGPT, Claude, Perplexity, etc.) or bringing a web site to 1:1 Muse AAC parity across VoiceGrid and Grid 3. Also use when changing any existing agent grid (Muse, Gemini), to test its permission prompts by name and carry the change to the other agent grids.
---

# Agent & Web-App Grid Workflow (VoiceGrid -> Dual Switch Audit -> Grid 3)

Build and test page scripts natively in **VoiceGrid** first (fast WebView2 iteration, UI Automation, `VOICEGRID_WEB_LOG`, Mulberry icon checks), run **two independent fresh-subagent switch-navigation audits**, then port the exact same `page.js` into **grid3-web-grids** and validate via Playwright CDP + live Grid 3 (`grid3-click.ps1`).

## 1. Set up paired feature worktrees

- **VoiceGrid:** `git worktree add .claude/worktrees/<site>-site -b <site>-site main`
- **grid3-web-grids:** `git worktree add .claude/worktrees/<site> -b feat/<site>-grid dev`
- Keep `sites/<site>/page.js` byte-for-byte identical between both repos.

## 2. Sign-in & live DOM inspection in VoiceGrid

1. Scaffold `sites/<site>/site.json`, `alert.js`, `headphone-shim.js`, `hide-popups.js`, and a minimal `page.js` in the VoiceGrid worktree.
2. Build `VoiceGrid.App.csproj` and launch it on a scratch copy of `profiles/sample` **as a persistent daemon** (`Wait-Process` / `IsDaemon: true`) on the primary monitor so a person can sign in once (agents never enter passwords). Session cookies persist in `%LOCALAPPDATA%\VoiceGrid\webview`.
3. Inspect live signed-in controls via Windows UI Automation (`ControlType.Button`, `Hyperlink`, `Edit`, `TabItem`, `MenuItem`) and screenshots. Record only structural selectors (`aria-label`, `role`, custom element tags, `data-test-id`) — never private chat text.

## 3. Mandatory AAC, Switch-Navigation & Audio Standards

Every new site script (`page.js`), `hide-popups.js`, VoiceGrid boards (`<site>.json`, `<site>-more.json`, `<site>-keyboard.json`), and Grid 3 `site.psd1` must satisfy:

- **Audio feedback on every option/action:**
  - Every navigation, toggle, sidebar, mode, tool, place, and close cell speaks in **headphones** (`"say": "feedback"` in VoiceGrid; `*_Headphones` + `CommandExecution.Wait(1s)` + `WebBrowser.NextElement` in Grid 3).
  - **Only** `Read msg` / `Read msg aloud` speaks on the main speaker (`WebBrowser.SpeakJavascriptFunction` / `"say": "speaker"`).
  - Never wrap an empty string in `headphoneSay()` (`typeof r === 'string' && r ? headphoneSay(r) : r`), or Grid 3's `''` return value will overwrite `#grid3-headphone` with silence.
  - Never return a raw `Promise` from a Grid 3 commandid: detect Grid 3 (`isGrid3Headphone()`) and use `sayLater(...)` in Grid 3 while returning promises/strings in VoiceGrid.
  - Keep synchronous reads (`Items/Read_Headphones`, open-sidebar `Read_Selected_Chat_Name_Headphones`) immediate in VoiceGrid (no unnecessary 1s `sayLater` lag).
- **Menu-safe Grid 3 headphones:**
  - When a menu or dialog (`openMenu() || openDialog()`) is open in Grid 3, mount `#grid3-headphone` inside that overlay so `start.click()` does not trigger outside-click dismissal (e.g. Angular CDK menus).
  - Filter `e.closest('#grid3-headphone')` out of `controls()` and `optionEntries()` so the two invisible `.` buttons never leak into options/items.
- **Clean speech & long-message summaries:**
  - Insert `.` pauses after block elements (`h1-h6`, `p`, `li`, `tr`, `br`), `,` pauses after `td`/`th`, and clean `,.` -> `.`.
  - Summarize `<pre>` / `<code-block>` as `"<lang> code block."` / `"Code block."` (deduplicate nested `<pre>` inside `<code-block>`).
  - For streaming/thinking responses (e.g. `<model-thoughts>` with no reply text yet), speak `"<Site> is still responding"` instead of raw `innerText`.
  - For messages > 45 words, `Preview_Selected_Message_Headphones` (and `Summary_Selected_Message_Headphones`) speaks sender, approximate word count, section/bullet/code-block counts, word-boundary-trimmed lead summary, and up to 3 section headings.
- **Hide download / "Get app" prompts:**
  - Case-insensitive CSS (`[aria-label="Get app" i]`) + debounced (250ms) `MutationObserver` checking `button, a, [role="button"]` with `textContent` (avoid `innerText` reflows during streaming).
- **Switch ergonomics & zero dead ends:**
  - `Rest` on every board/grid; in Grid 3, strip `RequiredFeature=Dwell` from `Rest` so switch-only users can always rest.
  - `Jump.Back` on return cells (`More Tools` `Jump to end`, `Keyboard` `Back`/`Send`).
  - Place `Select` and high-frequency actions (`Record`, `Options`) in ScanBlock 1; remove unused stock cells (such as WhatsApp `Reply` if the site has no per-message reply).
  - Clear competing orange focus outlines (`CHAT_MARK`, `OPTION_MARK`, `ITEM_MARK`) so only one outline is visible at a time; use inset outline (`outline-offset: -3px`) on sidebar rows so `overflow: hidden` never clips it.
  - Delay mic activation on `Record` start (`isGrid3Headphone() ? 2200 : 1200`) so `"Recording"` finishes before the mic opens.
  - Search opens Keyboard automatically (`messageBox()` prioritizes open dialog inputs first; `Keyboard` `Back` runs `Search/Leave`).
  - Signed-out `Sign in` buttons and account-picker rows (`[data-identifier], [data-email]`) are reachable via `Previous/Next option`, `Select`, and `Keyboard`.
  - Every non-letter cell in VoiceGrid sample boards must have a Mulberry `"icon"` (`SymbolTests`).

## 4. Live Validation in VoiceGrid

1. Send a harmless test prompt in a **temporary / new chat** containing special characters, HTML-like text, headings, bullets, and a code block (e.g. `Test <tag> & "quotes" 100%: reply with 1 heading, 2 bullets, and a 2-line python code block.`).
2. Verify `Prev msg`, `Next msg`, `Read in headphones`, `Summary`, and screenshots (`VOICEGRID_WEB_LOG` enabled on scratch state dir `VOICEGRID_STATE_DIR`).
3. Exercise **every** remaining cell live via `tools/live-check.ps1` (`More` places, `Search` -> `back`, `Tools (+)` -> `Next item` -> `Close`, `Chat / Task`, `Menu / Chats`, `Prev/Next chat`, `Prev/Next option`, `Read options`, `Record`, `Rest`).

## 5. Two Independent Fresh-Subagent Switch Audits

1. Invoke **Fresh Subagent Audit #1** (`research` subagent, clean context) to audit `page.js`, `hide-popups.js`, VoiceGrid boards, and `site.psd1` strictly from a switch-scanning + headphone-feedback perspective. Fix every finding.
2. Invoke **Fresh Subagent Audit #2** (a brand-new `research` subagent with no shared memory of Audit #1) to catch subtle regressions and second-order bugs (async promises, double-`headphoneSay`, overlay leaks, scan costs). Fix every finding.

## 6. Port to Grid 3, Automated Tests & Live Grid 3 Check

1. Sync `page.js` and run the deterministic pipeline:
   ```powershell
   pwsh -NoProfile -File tools\sync-and-verify.ps1 -Site <site> -VoiceGridRoot <voicegrid-worktree>
   ```
2. Add a mock page (`tests/<site>-chat-mock.html`) and a CDP `built` commandid suite in `tests/test-site-scripts.mjs` covering every built Grid 3 commandid, overlay menus, toggles, summaries, and `localStorage` reload.
3. Import into running Grid 3 with `tools\import-gridset.ps1 -GridSet grids\<Output> -NoBuild` and validate live cells with `tools\grid3-click.ps1` (read-only / navigation cells only, never Send or account changes).
4. On the test machine, when the new build passes, keep only that copy (operator, 2026-12-31). In Grid Explorer, delete the older copies of the same site and end with the new build under the plain name (`Muse`, `Gemini`). The press tool cannot type a name, so delete the old plain-name copy, import the same build again (it takes the free name), then delete the numbered copies (done 2026-12-31). Grid 3 keeps deleted sets for 30 days (Grid Explorer > Menu > Recover grid sets). Cells in other sets, such as a Muse button, open a set by its exact name. Before you delete, check that an old copy is one of our builds with no edits by a person. If it has edits, keep it and ask. Then press the button that opens the set and check that the new build opens. Never do this on the user's own device.
5. Record verified selectors and test dates in `docs/sites/<site>.md` (no private text).
6. **Always commit, open PRs, and squash-merge** once all tests and checks pass:
   - **VoiceGrid:** push `<site>-site`, open PR into `main`, squash-merge, and update local `main`.
   - **grid3-web-grids:** push `feat/<site>-grid`, open PR into `dev`, squash-merge into `dev`. Then publish by opening a PR from `dev` to `main` (summarizing user changes and what was tested in VoiceGrid & Grid 3), squash-merging into `main`, and merging `origin/main` back into `dev` and pushing `dev`.

## 7. Permission Prompts: Check Every Type by Name (every new agent grid, every agent grid change)

An agent asks before it acts for the user. The user must be able to hear and press everything on that prompt.
`tests/permission-prompts.mjs` holds the named list. Run it on every agent site, not only the one you changed:

```powershell
node tests\test-site-scripts.mjs prompts
```

| Prompt to test | Prompt to test |
|---|---|
| Send an email | Delete something |
| Reply to an email | Share a file |
| Reply all | Post in public |
| Reply all as the main button | Buy or pay |
| Forward an email | Connect an account |
| Send a text or chat message | Use a tool or app |
| Create a calendar event | Control the browser or computer |
| Change a calendar event | Run a scheduled task |

- **What passes:** `Next option` reaches every button, radio, checkbox and dropdown on the prompt, wherever it sits (dialog, inside the newest message, below it). The buttons that answer the prompt come first. `Select` presses the one outlined.
- **Never hide a choice** a non-disabled user has, such as "Always allow", Delete or payment (operator, 2026-12-17).
- **New agent site:** add it to `AGENT_SITES` in that file. The test fails while a messaging site is missing.
- **New kind of prompt:** add it to `PROMPTS` with a name, and to the table above, in the same PR as the fix.
- **Mock is not live.** Only "Send an email" has been read on a real page: Muse (2026-11-12) and Gemini (2026-12-30), whose draft card has no declining button and has text boxes. When a real prompt is on screen, read it with `Read options`, then record its buttons and the date in `docs/sites/<site>.md` and in `seen`. Never press its answer buttons: a person does that.
- **Report by name:** list each prompt with its result per site, as passed on the mock, seen live, seen in Grid 3 or untested.

## 8. Carry a Change to the Other Agent Grids

When you change one agent grid (Muse, Gemini or a later one), check every other folder in `sites/` whose `site.psd1` has `Template = 'messaging'`, in the same task:

1. Try the same fault on the other site's mock page. Write down whether it happens there.
2. If it applies, fix it there too, add the check for both sites, and rebuild both `.gridset` files.
3. If it does not apply, say why in the PR (for example, the site has no such control).
4. Check the VoiceGrid copy of each `page.js` you changed (`sites/<site>/page.js` there). It must match, or the PR says it is still to be ported.
5. The PR and the report name every agent grid with one of: **updated**, **not affected (why)** or **still to do**.

## 9. Reporting Format (End-of-Task & Handoff)

- Label and reference every finding in the summary as **`F1`, `F2`, `F3`, ...** (e.g., `F1: ...`, `F2: ...`).
- At the **bottom** of the message, always include:
  1. **What's expected of you in testing:** concrete manual steps the user needs to run on-device (e.g., importing the `.gridset`, signing in, checking headphone vs. speaker routing).
  2. **Next options (`A`, `B`, `C`, ...):** present all follow-up choices as lettered options (`A.`, `B.`, `C.`) so the user can reply with a single letter.
