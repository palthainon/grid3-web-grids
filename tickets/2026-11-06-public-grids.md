---
id: 2026-11-06-public-grids
title: Public web grid sets for Grid 3 (Muse first) and the template for more sites
status: active
opened: 2026-11-06
closed:
---

## Tracker

```yaml
next: {n: 1, do: "Ask Smartbox support about sharing sets derived from their stock sets (questions in docs/online-grids.md)", owner: maintainer}
work:
  - {n: 1, name: smartbox-permission, state: open, owner: maintainer,
     note: "Built grid sets redistribute stock WhatsApp and YouTube material; NOTICE offers removal. Ask Smartbox before wider sharing or Online Grids"}
  - {n: 2, name: online-grids, state: open, owner: maintainer, needs: [1],
     note: "Publish Muse to Smartbox's Online Grids from Grid Explorer (docs/online-grids.md). Agents never publish"}
  - {n: 3, name: email-alerts, state: open, owner: maintainer,
     note: "Alerts outside a site: have the service email or text the user, which Grid 3 alerts for natively. Untested"}
  - {n: 4, name: more-sites, state: open, owner: maintainer,
     note: "Add sites with the messaging or media template (docs/templates.md)"}
  - {n: 6, name: email-keyboard-check, state: done, date: 2026-11-06, owner: maintainer,
     note: "The email-style keyboard is in use in Grid 3 on the user's device and works for them"}
  - {n: 5, name: library-documents, state: open, owner: maintainer,
     note: "Muse Library documents opened in a viewer that stayed on a spinner in Chrome; reading them is untested"}
  - {n: 7, name: headphone-reading, state: open, owner: maintainer,
     note: "Read long text in the audio feedback voice (headphones) so the room does not hear it. templates/headphone.js passes tests/test-headphone.mjs. Import grids/Headphone Test.gridset and press cells 1-4 to hear which device each uses. Then use it for Muse Read msg"}
  - {n: 8, name: device-volume, state: done, date: 2026-11-12, owner: maintainer,
     note: "Grid 3's device volume cells change only the Windows default device. tools/device-volume.cs steps one named device and logs a status (PR 40, 41, 65). Headphone Test > Volume runs it from ProgramData. Seen in Grid 3 on a test machine: a press starts the exe. docs/headphone-test.md"}
  - {n: 9, name: grid3-click, state: done, date: 2026-11-12, owner: maintainer,
     note: "Agents can press Grid 3 cells on a test machine: tools/install-grid3-click.ps1 (admin, once), tools/grid3-click.ps1, grid3-press skill (PR 58, 61, 63). Refuses web-page points. Never for the user's own device"}
  - {n: 10, name: grid3-run-script, state: done, date: 2026-12-30, owner: maintainer,
     note: "tools/grid3.ps1 opens, imports into, pictures and closes Grid 3 on a test machine without computer use (PR 108). close and picture need the helper installed again"}
```

## Status

- 2026-12-30 (night): Added tools/grid3.ps1. Seen in Grid 3 on a test machine: open (the Users screen included),
  picture and close (exit code 0 in Grid 3's log). Untested: import through it. Agents may now start and close
  Grid 3 on a test machine, never on the user's own device.

- 2026-12-30 (night): Gemini cells pressed in Grid 3 on a test machine: messages, options, Side menu, More, Back and the
  keyboard work. Gemini's real email draft card put Send 7th and its text boxes out of reach; page.js now lists Send first,
  then the text boxes. The "." cell adds a space, which breaks a typed email address,
  so the 1 2 3 page of the Gemini and Muse keyboards has a new "Dot, no space" cell.

- 2026-12-30 (last): Added 16 named permission prompts (tests/permission-prompts.mjs), run on every agent site. They
  showed Gemini missed 7 by their button words; it now finds a prompt by its declining button. The agent-site-grid and
  site-grid skills require these checks, and carrying a change on one agent grid to the others (operator).

- 2026-12-30 (later): Gemini: options reach every control on a prompt that waits for an answer, as on Muse. Tested on
  the mock page only. Pending: a real Gemini prompt and a check in Grid 3.

- 2026-12-30: Muse: Read options, Previous and Next option and Select reach every control on an approval card,
  Reply all in the email preview, radios and dropdowns included. Tested on the mock page. Pending: gridset rebuild, a
  real Reply all request, and a check in Grid 3.

- 2026-12-17: Muse: the block list is gone (operator). Every approval button, More item and Settings control is a
  choice, "Always allow ..." included (PR 88 to 91). Never hide a choice that other users of a site have. Imported
  in Grid 3; the operator reported that it works.

- 2026-11-19: Muse: a mouse click outlines the clicked message, and Read options, Up and Down use the outlined
  message's options first, so Prev and Next msg and Next option no longer stick on a browser preview message.
  "Always allow ..." is no longer an approval choice. Tested on the mock page; gridset rebuild and Grid 3 check pending.

- 2026-11-12: Added tools/device-volume.cs and the Volume page in Headphone Test (item 8), and grid3-click with
  the grid3-press skill so agents can press Grid 3 cells on a test machine (item 9). Grid 3's log path and the
  AppData trap for packaged apps are in docs/grid3-internals.md.

- 2026-11-08 (later): Added the accessibility-review skill (`tools/evaluate-gridset.ps1`, `tests/site-audit.js`,
  a cited checklist). Muse evaluation: `docs/evaluations/2026-11-08-muse.md`, seven ranked improvements, none
  made yet (PR 21, on dev).

- 2026-11-08: A switch user could not leave the Muse keyboard. Jump.To pushes onto Grid 3's history and
  Jump.Back pops it, so the Tools and Punctuation grids' Jump.To back to the keyboard made its Back loop. The
  builder's Imports now take `Return` (PRs 16 and 17, on main). Not yet checked in Grid 3.

- 2026-11-06 (later, 3): A web page can speak through Grid 3's audio feedback voice (docs/grid3-internals.md,
  "Speaking to the headphones"). Built `grids/Headphone Test.gridset` to hear it on a device. Not yet heard in Grid 3.

- 2026-11-06 (later, 2): The email-style keyboard is in use in Grid 3 on the user's device, and the user is happy with it.

- 2026-11-06 (later): The Muse keyboard now follows the user's email keyboard: imported from Smartbox's stock
  Email set (new builder key `Imports`), plus Fix and fast typing on space as on the user's copy, letters in
  scan group 2. Untested in Grid 3: Fix, Del word and the Tools commands typing into a web page.

- 2026-11-06: Repo published from a private working repo with fresh history. Muse grid set tested in Grid 3
  by its user (messages, chats, options, rail pages, feed reading, search, alert). Branches: `dev` for work,
  `main` by PR only.
