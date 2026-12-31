// Tests each site's page.js the way Grid 3 runs it: injected before the page loads (as
// AddScriptToExecuteOnDocumentCreated does), then called as GridCommands.<commandid with / as .>().
// Muse runs against tests\muse-chat-mock.html served as muse.ai. YouTube Test runs against live youtube.com.
// Setup once: cd tests; npm install. Run: node tests\test-site-scripts.mjs [muse|gemini|gemini-prompts|prompts|youtube]
import { chromium } from 'playwright-core';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PROMPTS, AGENT_SITES } from './permission-prompts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const sites = resolve(here, '..', 'sites');
const only = process.argv[2];
// A site's script as the builder joins it: the templates its site.psd1 lists under Include, then page.js.
const siteScript = (site) => {
  const config = readFileSync(join(sites, site, 'site.psd1'), 'utf8');
  const include = [...(config.match(/Include\s*=\s*@\(([^)]*)\)/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
  return [...include.map((f) => readFileSync(resolve(here, '..', 'templates', f), 'utf8')), readFileSync(join(sites, site, 'page.js'), 'utf8')].join('\n');
};
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); };

// Grid 3's conversion (AccessibleAppsCommandConversionHelper): spaces and hyphens to _, / to ., then ().
const grid3 = (page, commandid) => page.evaluate(`GridCommands.${commandid.replace(/ /g, '_').replace(/-/g, '_').replace(/\//g, '.')}()`);

// The built set's own commandids, run as Grid 3 runs them: CoreWebView2.ExecuteScriptAsync (CDP Runtime.evaluate)
// of the converted string, with no page script injected (Grid 3 3.0.93 never loads code.js).
function builtCommandIds(gridset) {
  const dir = mkdtempSync(join(tmpdir(), 'gridset-'));
  try {
    execFileSync(join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', resolve(here, '..', 'grids', gridset), '-C', dir]);
    const ids = {};
    for (const grid of readdirSync(join(dir, 'Grids'))) {
      const xml = readFileSync(join(dir, 'Grids', grid, 'grid.xml'), 'utf8');
      for (const m of xml.matchAll(/<Parameter Key="commandid">([^<]+)<\/Parameter>/g)) {
        const id = m[1].replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
        ids[id.slice(id.lastIndexOf(';') + 1).split('.').slice(2).join('/')] = id;
      }
    }
    return ids;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const runBuilt = async (page, id) => {
  const cdp = await page.context().newCDPSession(page);
  const script = `GridCommands.${id.replace(/ /g, '_').replace(/-/g, '_').replace(/\//g, '.')}()`;
  const r = await cdp.send('Runtime.evaluate', { expression: script, returnByValue: true });
  await cdp.detach();
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  if (!only || only === 'muse') {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.addInitScript(siteScript('muse'));
    await context.route('https://muse.ai/**', (r) => r.fulfill({ contentType: 'text/html', body: readFileSync(join(here, 'muse-chat-mock.html'), 'utf8') }));
    const page = await context.newPage();
    await page.goto('https://muse.ai/');
    console.log('-- Muse (mock page)');
    check('GridCommands.Muse registered', await page.evaluate(() => typeof GridCommands?.Muse?.Home?.Next_Message === 'function'));
    check('Get the Muse app hidden', !(await page.locator('#getApp').isVisible()));
    check('Read_Selected_Message reads the newest message first', (await grid3(page, 'Muse/Home/Read_Selected_Message')).startsWith('Muse: answer 12'));
    await grid3(page, 'Muse/Home/Previous_Message');
    check('Previous_Message moves up one', (await grid3(page, 'Muse/Home/Read_Selected_Message')) === 'You: question 11');
    await grid3(page, 'Muse/Home/Next_Message');
    const heard = () => page.evaluate(() => { const b = document.querySelectorAll('#grid3-headphone button'); return b.length ? b[b.length - 1]._grid_getHotSpotAuditoryFeedbackText() : ''; });
    await grid3(page, 'Muse/Home/Previous_Message');
    await grid3(page, 'Muse/Home/Preview_Selected_Message_Headphones');
    check('Prev msg preview says sender, time and the start', (await heard()) === 'You, 8:11 AM. question 11', await heard());
    for (let i = 0; i < 10; i++) await grid3(page, 'Muse/Home/Previous_Message');
    await grid3(page, 'Muse/Home/Preview_Selected_Message_Headphones');
    check('Prev msg preview uses an older day marker', (await heard()) === 'You, Nov 11, 7:41 PM. question 1', await heard());
    await grid3(page, 'Muse/Home/Jump_To_End_Of_Conversation');
    await grid3(page, 'Muse/Home/Preview_Selected_Message_Headphones');
    check('Next msg preview of a Muse reply', (await heard()).startsWith('Muse, 8:11 AM. answer 12'), await heard());
    check('Next_Message moves down one', (await grid3(page, 'Muse/Home/Read_Selected_Message')).startsWith('Muse: answer 12'));
    check('selected message is outlined', await page.evaluate(() => document.querySelectorAll('.grid3-selected').length === 1));
    await grid3(page, 'Muse/Home/Previous_Message');
    await grid3(page, 'Muse/Home/Reply_To_Message');
    check('Reply_To_Message presses that message\'s Reply', JSON.stringify(await page.evaluate(() => window.replied)) === '[11]');
    await grid3(page, 'Muse/Home/Jump_To_End_Of_Conversation');
    check('Jump_To_End selects the newest message', (await grid3(page, 'Muse/Home/Read_Selected_Message')).startsWith('Muse: answer 12'));
    await grid3(page, 'Muse/Home/Focus_Message_Input');
    check('Focus_Message_Input focuses the Message box', await page.evaluate(() => document.activeElement?.id === 'box'));
    // Docked panel ("Keep chat panel visible" on): Prev and Next chat only move the outline.
    const rowCount = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="hatch-thread-row"]')].filter((e) => e.getClientRects().length).length);
    const marked = () => page.evaluate(() => [...document.querySelectorAll('.grid3-chat')].map((e) => e.firstChild.textContent));
    await grid3(page, 'Muse/Home/Next_Chat');
    check('Next_Chat outlines the chat after the current one', JSON.stringify(await marked()) === '["Weekly briefing"]' && (await grid3(page, 'Muse/Home/Read_Selected_Chat_Name')) === 'Weekly briefing');
    await grid3(page, 'Muse/Home/Next_Chat');
    await grid3(page, 'Muse/Home/Read_Selected_Chat_Name_Headphones');
    check('Prev and Next chat say the chat in the headphones', await page.evaluate(() => { const b = document.querySelectorAll('#grid3-headphone button'); return b[b.length - 1]._grid_getHotSpotAuditoryFeedbackText(); }) === 'Sports roundup');
    check('Read chat names the outlined chat (first line only)', (await grid3(page, 'Muse/Home/Read_Selected_Chat_Name')) === 'Sports roundup');
    await grid3(page, 'Muse/Home/Previous_Chat');
    check('Previous_Chat moves the outline back and opens nothing', JSON.stringify(await marked()) === '["Weekly briefing"]' && JSON.stringify(await page.evaluate(() => window.opened)) === '[]');
    check('Chats/Select opens the outlined chat and says it', (await grid3(page, 'Muse/Chats/Select')) === 'Weekly briefing' && JSON.stringify(await page.evaluate(() => window.opened)) === '["Weekly briefing"]');
    await page.waitForTimeout(1500);
    check('Chats/Select closes a docked panel (turns Keep chat panel visible off)', (await rowCount()) === 0 && await page.locator('#trigger').isVisible() && await page.locator('#cover').count() === 0);
    await grid3(page, 'Muse/Chats/Toggle');
    await page.waitForTimeout(600);
    check('Chats/Toggle opens the panel', (await rowCount()) === 3);
    const panelItems = [];
    for (let i = 0; i < 4; i++) { await grid3(page, 'Muse/Items/Next'); panelItems.push(await grid3(page, 'Muse/Items/Read')); }
    check('chat panel: items are its controls, with the hidden More thread actions', JSON.stringify(panelItems) === JSON.stringify(['Side chat options', 'Main chat', 'More thread actions, Main chat', 'Weekly briefing']), JSON.stringify(panelItems));
    await grid3(page, 'Muse/Items/Previous');
    await grid3(page, 'Muse/Items/Open');
    check('chat panel: Open item presses the hidden More thread actions', JSON.stringify(await page.evaluate(() => window.threadActions)) === '["Main chat"]');
    await grid3(page, 'Muse/Chats/Toggle');
    await page.waitForTimeout(300);
    check('Chats/Toggle closes it again', (await rowCount()) === 0);
    // New side chat: Prev and Next chat reach the "New side chat" button; Select chat presses it. In the new
    // chat there is no Chats button, so Chats goes back to Main chat first and then opens the panel.
    await grid3(page, 'Muse/Chats/Toggle');
    await page.waitForTimeout(600);
    await grid3(page, 'Muse/Home/Previous_Chat');
    await grid3(page, 'Muse/Home/Previous_Chat');
    check('Previous_Chat past Main chat wraps to New side chat', (await grid3(page, 'Muse/Home/Read_Selected_Chat_Name')) === 'New side chat');
    check('Chats/Select presses New side chat and says it', (await grid3(page, 'Muse/Chats/Select')) === 'New side chat' && (await page.evaluate(() => window.opened.at(-1))) === 'New side chat');
    await page.waitForTimeout(600);
    check('the new side chat has no Chats button', !(await page.locator('#trigger').isVisible()) && await page.locator('#backMain').isVisible());
    await grid3(page, 'Muse/Chats/Toggle');
    await page.waitForTimeout(800);
    check('Chats/Toggle in a new side chat goes back to Main chat and opens the panel', (await rowCount()) === 3 && await page.locator('[data-testid="hatch-thread-row"][aria-current="page"]').textContent() === 'Main chat');
    await grid3(page, 'Muse/Chats/Toggle');
    await page.waitForTimeout(300);
    await grid3(page, 'Muse/Options/Read_Headphones');
    check('Read options in the headphones gives the same text to the hotspot', await page.evaluate(() => { const b = document.querySelectorAll('#grid3-headphone button'); return b[b.length - 1]._grid_getHotSpotAuditoryFeedbackText(); }) === '1, Tell me more. 2, Give me a summary. 3, Start over.');
    check('Options/Read lists the newest message options', (await grid3(page, 'Muse/Options/Read')) === '1, Tell me more. 2, Give me a summary. 3, Start over.');
    check('Option_2 presses the second option and says it', (await grid3(page, 'Muse/Options/Option_2')) === 'Give me a summary' && JSON.stringify(await page.evaluate(() => window.chosen)) === '["Give me a summary"]');
    // Approvals: one Read options press opens Review and says the request; Up, Down and Select pick a button.
    const decisions = () => page.evaluate(() => window.decisions.splice(0));
    const heardNow = () => page.evaluate(() => { const b = document.querySelectorAll('#grid3-headphone button'); return b.length ? b[b.length - 1]._grid_getHotSpotAuditoryFeedbackText() : ''; });
    const email = { primary: 'Send', more: ['Always allow for this recipient'], deny: ["Don't send"], title: 'Send this email in Gmail' };
    await page.evaluate((o) => window.addSummary(o), email);
    await grid3(page, 'Muse/Options/Read_Headphones');
    await page.waitForTimeout(600); // Grid 3 asks for the text at NextElement, after the cell's wait
    const one = await heardNow();
    check('one Read options press opens Review and says the request and its buttons', one === "Send this email in Gmail. Send email to Pat. Subject: Lunch. See you at noon. 1, Send. 2, More choices. 3, Don't send.", one);
    const say = async (id) => { await grid3(page, id); return heardNow(); };
    check('Down outlines the first button and says it', (await say('Muse/Options/Down_Headphones')) === 'Send' && await page.locator('.grid3-option').textContent() === 'Send');
    check('Down again moves to More choices, Up goes back', (await say('Muse/Options/Down_Headphones')) === 'More choices' && (await say('Muse/Options/Up_Headphones')) === 'Send');
    await say('Muse/Options/Down_Headphones');
    check('Select on More choices opens the menu', (await grid3(page, 'Muse/Home/Select')) === 'More choices. Press Down.');
    await page.waitForTimeout(300);
    const menuSaid = [await say('Muse/Options/Down_Headphones'), await say('Muse/Options/Down_Headphones'), await say('Muse/Options/Down_Headphones')];
    // "Always allow for this recipient" is a choice again (operator, 2026-12-17; blocked 2026-11-19 to 2026-12-17).
    check('with the menu open, Down walks Send, Always allow for this recipient and Don\'t send', JSON.stringify(menuSaid) === JSON.stringify(['Send', 'Always allow for this recipient', "Don't send"]), JSON.stringify(menuSaid));
    check('Select presses Don\'t send', (await grid3(page, 'Muse/Home/Select')) === "Don't send" && JSON.stringify(await decisions()) === '["Don\'t send"]');
    await page.evaluate(() => document.querySelectorAll('[role="menu"]').forEach((m) => m.remove()));
    await page.evaluate((o) => window.addSummary(o), email);
    await grid3(page, 'Muse/Options/Down_Headphones');
    await page.waitForTimeout(600);
    check('Down with only the short card opens Review and says the first button', (await heardNow()) === 'Send');
    check('Select presses Send', (await grid3(page, 'Muse/Home/Select')) === 'Send' && JSON.stringify(await decisions()) === '["Send"]');
    await page.evaluate((o) => window.addApproval(o), { primary: 'Send', deny: ["Don't send"] });
    await page.waitForTimeout(2000);
    check('a new approval card chimes and shows the banner', (await page.locator('#grid3-banner').textContent()) === 'Muse needs your approval');
    await grid3(page, 'Muse/Options/Option_2');
    await decisions();
    // Reply all (operator, 2026-12-30): reachable as a main button, or as a button, radio or dropdown in the email
    // preview. Send stays choice 1, links in the email's text stay out. Where Muse draws it is not seen yet.
    const replyAll = async (name, preview, want, primary = 'Send') => {
      await page.evaluate((o) => window.addApproval(o), { primary, deny: ["Don't send"], preview: `<a href="#x">a link</a>${preview}` });
      const said = [];
      for (let i = 0; i < want.length; i++) said.push(await say('Muse/Options/Down_Headphones'));
      check(`Reply all as ${name}: Down reaches every choice, Send first, no link`, JSON.stringify(said) === JSON.stringify(want), JSON.stringify(said));
    };
    const noCard = () => page.evaluate(() => document.querySelectorAll('[data-testid="hatch-inline-approval-card"], [role="listbox"]').forEach((e) => e.remove()));
    await replyAll('a main button', '', ['Reply all', "Don't send"], 'Reply all');
    await say('Muse/Options/Up_Headphones');
    check('Select presses the main Reply all button', (await grid3(page, 'Muse/Home/Select')) === 'Reply all' && JSON.stringify(await decisions()) === '["Reply all"]');
    await replyAll('a preview button', `<button onclick="window.decisions.push('preview')">Reply all</button><button>View and edit message</button>`, ['Send', "Don't send", 'Reply all', 'View and edit message']);
    await say('Muse/Options/Up_Headphones');
    check('Select presses the preview Reply all button and sends nothing', (await grid3(page, 'Muse/Home/Select')) === 'Reply all' && JSON.stringify(await decisions()) === '["preview"]');
    await noCard();
    await replyAll('a radio', '<label><input type="radio" name="to" checked>Reply</label><label><input type="radio" name="to">Reply all</label>', ['Send', "Don't send", 'Reply, on', 'Reply all, off']);
    check('Select turns the Reply all radio on and says so', (await grid3(page, 'Muse/Home/Select')) === 'Reply all, on' && await page.evaluate(() => document.querySelectorAll('[name="to"]')[1].checked));
    await noCard();
    await replyAll('a plain dropdown', '<select aria-label="Recipients" onchange="window.decisions.push(this.value)"><option>Reply</option><option>Reply all</option></select>', ['Send', "Don't send", 'Recipients, Reply, dropdown']);
    check('Select moves the dropdown to Reply all and Muse hears the change', (await grid3(page, 'Muse/Home/Select')) === 'Recipients, Reply all, dropdown' && JSON.stringify(await decisions()) === '["Reply all"]');
    await noCard();
    await replyAll('a drawn dropdown', '<div id="combo" role="combobox" tabindex="0" aria-label="Recipients" aria-expanded="false">Reply</div>', ['Send', "Don't send", 'Recipients, Reply, dropdown']);
    await page.evaluate(() => { const c = document.getElementById('combo'); c.onclick = () => {
      c.setAttribute('aria-expanded', 'true');
      const box = document.createElement('div'); box.setAttribute('role', 'listbox');
      for (const t of ['Reply', 'Reply all']) { const o = document.createElement('div'); o.setAttribute('role', 'option'); o.textContent = t;
        o.onclick = () => { c.textContent = t; c.setAttribute('aria-expanded', 'false'); box.remove(); }; box.append(o); }
      document.body.append(box); }; });
    check('Select opens the drawn dropdown', (await grid3(page, 'Muse/Home/Select')) === 'More choices. Press Down.');
    await say('Muse/Options/Up_Headphones');
    check('its entries can be picked, Reply all included', (await grid3(page, 'Muse/Home/Select')) === 'Reply all' && await page.locator('#combo').textContent() === 'Reply all');
    await noCard();
    await decisions();
    // Message options: Up from nothing outlines the last option; Select presses it.
    check('Up outlines the last message option', (await say('Muse/Options/Up_Headphones')) === 'Start over');
    await say('Muse/Options/Up_Headphones');
    check('Select in the headphones presses the option and says it there', (await say('Muse/Home/Select_Headphones')) === 'Give me a summary');
    await say('Muse/Options/Up_Headphones');
    check('Select presses the outlined message option', (await grid3(page, 'Muse/Home/Select')) === 'Start over' && (await page.evaluate(() => window.chosen.at(-1))) === 'Start over');
    check('with no approval, the options are the message options again', (await grid3(page, 'Muse/Options/Read')).startsWith('1, Tell me more.'));
    await grid3(page, 'Muse/Panel/Toggle');
    check('Panel/Toggle opens the avatar panel', await page.locator('#panel').count() === 1);
    await grid3(page, 'Muse/Chats/Toggle');
    await page.waitForTimeout(400); // the unpinned panel draws its rows 200 ms after the click
    const rowsBefore = await rowCount();
    const before = await grid3(page, 'Muse/Home/Read_Selected_Message');
    await grid3(page, 'Muse/Home/Read_Selected_Message_Headphones');
    check('Read in headphones gives the selected message to two new hotspot buttons',
      await page.evaluate(() => { const b = document.querySelectorAll('#grid3-headphone button'); return b.length === 2 && b[1]._grid_getHotSpotAuditoryFeedbackText(); }) === before, before);
    const after = { selection: (await grid3(page, 'Muse/Home/Read_Selected_Message')) === before, avatarPanel: await page.locator('#panel').count(), chatRows: await rowCount() };
    check('Read in headphones keeps the selection, the avatar panel and the chat panel open',
      rowsBefore === 3 && after.selection && after.avatarPanel === 1 && after.chatRows === 3, JSON.stringify({ rowsBefore, ...after }));
    await grid3(page, 'Muse/Chats/Toggle');
    await grid3(page, 'Muse/Panel/Toggle');
    check('Panel/Toggle closes it', await page.locator('#panel').count() === 0);

    // Muse's message items (read on the signed-in page 2026-11-16): each message has data-message-item and
    // data-message-role, and the toolbar (Reply, React, Share) shows on one message only.
    const items = await context.newPage();
    await items.goto('https://muse.ai/');
    await items.evaluate(() => {
      const msgs = [...document.querySelectorAll('#log .msg')];
      msgs.forEach((m, i) => {
        m.setAttribute('data-message-item', '');
        m.setAttribute('data-message-role', m.querySelector('[data-hatch-assistant-message-body]') ? 'assistant' : 'user');
        if (i < msgs.length - 1) m.querySelectorAll('button[aria-label]').forEach((b) => b.remove());
      });
      const share = document.createElement('button'); share.setAttribute('aria-label', 'Share'); share.textContent = 'Share';
      msgs[msgs.length - 1].appendChild(share);
    });
    await grid3(items, 'Muse/Home/Read_Selected_Message');
    await grid3(items, 'Muse/Home/Previous_Message');
    await grid3(items, 'Muse/Home/Previous_Message');
    check('message items: Prev msg moves with one Reply button on the page', (await grid3(items, 'Muse/Home/Read_Selected_Message')) === 'Muse: answer 10');
    await grid3(items, 'Muse/Home/Next_Message');
    check('message items: Next msg moves back down', (await grid3(items, 'Muse/Home/Read_Selected_Message')) === 'You: question 11');
    await grid3(items, 'Muse/Home/Preview_Selected_Message_Headphones');
    const itemHeard = await items.evaluate(() => { const b = document.querySelectorAll('#grid3-headphone button'); return b[b.length - 1]._grid_getHotSpotAuditoryFeedbackText(); });
    check('message items: the preview names the sender from data-message-role', itemHeard.startsWith('You, 8:11 AM. question 11'), itemHeard);
    check('message items: Share is not an option', (await grid3(items, 'Muse/Options/Read')) === '1, Tell me more. 2, Give me a summary. 3, Start over.');
    // A message in the middle with its own button, like Muse's browser preview message (operator, 2026-11-19:
    // Prev and Next msg and Next option kept going back to it). A mouse click outlines the clicked message, Prev
    // and Next msg go on from it, and the options are the outlined message's own.
    const preview = await items.evaluate(() => {
      const msgs = [...document.querySelectorAll('#log .msg')];
      const m = msgs.filter((x) => x.getAttribute('data-message-role') === 'assistant').at(-3);
      const b = document.createElement('button'); b.setAttribute('aria-label', 'Open browser preview'); b.textContent = 'Open browser preview';
      m.appendChild(b);
      m.id = 'preview-msg';
      return msgs.indexOf(m);
    });
    const readSel = () => grid3(items, 'Muse/Home/Read_Selected_Message');
    const msgText = (i) => items.evaluate((n) => document.querySelectorAll('#log .msg')[n].innerText.replace(/\s+/g, ' ').trim(), preview + i);
    await items.click('#preview-msg', { position: { x: 5, y: 5 } });
    check('a mouse click outlines the clicked message', (await readSel()) === await msgText(0), await readSel());
    check('Options/Read gives the outlined message\'s own options', (await grid3(items, 'Muse/Options/Read')) === '1, Open browser preview.');
    await grid3(items, 'Muse/Home/Previous_Message');
    check('Prev msg goes on from the clicked message', (await readSel()) === await msgText(-1));
    await grid3(items, 'Muse/Home/Next_Message');
    await grid3(items, 'Muse/Home/Next_Message');
    check('Next msg moves past the browser preview message', (await readSel()) === await msgText(1));
    check('Next option leaves it: a message with no options gives the newest message\'s options', (await grid3(items, 'Muse/Options/Read')) === '1, Tell me more. 2, Give me a summary. 3, Start over.');
    await items.click('#preview-msg', { position: { x: 5, y: 5 } });
    await items.click('#log .msg:last-child', { position: { x: 5, y: 5 } });
    check('a click on another message moves the outline away from it', (await items.locator('.grid3-selected').count()) === 1 && (await items.locator('#preview-msg.grid3-selected').count()) === 0);
    await context.close();

    // Signed out: after a few weeks Muse ends the session and shows a page with a Log in button and no chat
    // (reported 2026-12-06). Up, Down, Select, Read options and Option 1 reach that button, and only it.
    const out = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await out.addInitScript(siteScript('muse'));
    await out.route('https://muse.ai/**', (r) => r.fulfill({ contentType: 'text/html', body: readFileSync(join(here, 'muse-signed-out-mock.html'), 'utf8') }));
    const so = await out.newPage();
    await so.goto('https://muse.ai/');
    // Headphone commands give their text to the hotspot (templates/headphone.js); the others return it.
    const soSay = async (id) => { const r = await grid3(so, id); return /_Headphones$/.test(id)
      ? so.evaluate(() => { const b = document.querySelectorAll('#grid3-headphone button'); return b.length ? b[b.length - 1]._grid_getHotSpotAuditoryFeedbackText() : ''; }) : String(r); };
    check('signed out: Down outlines Log in', (await soSay('Muse/Options/Down_Headphones')) === 'Log in' && (await so.locator('#login.grid3-option').count()) === 1);
    check('signed out: Up stays on Log in, the only option', (await soSay('Muse/Options/Up_Headphones')) === 'Log in' && (await so.locator('.grid3-option').count()) === 1);
    // Select and Option 1 press Log in only after the cell's NextElement (1 s), then focus the email box.
    const LOGIN_SAY = 'Log in. Open the keyboard, write the mobile number or email, then send it.';
    const pressed = () => so.evaluate(() => JSON.stringify(window.pressed));
    check('signed out: Select says how to log in', (await soSay('Muse/Home/Select_Headphones')) === LOGIN_SAY);
    check('signed out: Select waits for NextElement before it presses Log in', (await pressed()) === '[]');
    await so.waitForTimeout(1700);
    check('signed out: Select then presses Log in and focuses the email box', (await pressed()) === '["login"]'
      && (await so.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Mobile number or email');
    await so.evaluate(() => document.activeElement.blur());
    await grid3(so, 'Muse/Home/Focus_Message_Input');
    check('signed out: Type focuses the email box', (await so.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Mobile number or email');
    check('signed out: Read options lists only Log in', (await soSay('Muse/Options/Read')) === '1, Log in.');
    check('signed out: Option 1 says how to log in', (await soSay('Muse/Options/Option_1')) === LOGIN_SAY);
    await so.waitForTimeout(1700);
    check('signed out: Option 1 then presses Log in', (await pressed()) === '["login","login"]');
    // A plain timed-out screen with only a Log in button (as reported; its exact markup not seen yet).
    await so.evaluate(() => { document.querySelector('main').innerHTML = '<p>Your session has ended.</p><button id="login" type="button">Log in</button>'; });
    check('timed-out screen: Down outlines its Log in button', (await soSay('Muse/Options/Down_Headphones')) === 'Log in');
    check('timed-out screen: Select says Log in (no email box)', (await soSay('Muse/Home/Select_Headphones')) === 'Log in');
    await so.waitForTimeout(1700);
    await out.close();
  }

  if (!only || only === 'built') {
    const built = builtCommandIds('Muse.gridset');
    // Cells now say their result in the headphones, so the tests read the plain functions (Items/Read and such)
    // through the same built call: the cell's prefix with the other function's name.
    const ids = new Proxy(built, { get: (t, k) => t[k] ?? (typeof k === 'string' && k.includes('/') ? t['Items/Next'].replace(/Items\.Next$/, k.replace('/', '.')) : undefined) });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.route('https://muse.ai/**', (r) => r.fulfill({ contentType: 'text/html', body: readFileSync(join(here, 'muse-chat-mock.html'), 'utf8') }));
    const page = await context.newPage();
    await page.goto('https://muse.ai/');
    console.log('-- Muse.gridset commandids (mock page, no page script injected)');
    check('built set carries every Muse command', ['Home/Read_Selected_Message', 'Home/Previous_Message', 'Home/Next_Message', 'Home/Next_Chat', 'Home/Focus_Message_Input', 'Home/Select_Headphones', 'Chats/Toggle', 'Panel/Toggle'].every((k) => built[k]), Object.keys(built).join(', '));
    check('commandids hold no space, hyphen or slash', Object.values(ids).every((id) => !/[ \-\/]/.test(id)));
    check('GridCommands absent before the first press', await page.evaluate(() => typeof window.GridCommands === 'undefined'));
    check('cell commandids are short calls; one loader per grid holds the script', Object.entries(ids).every(([k, id]) => k === 'Load' || id.length < 300) && ids['Load']?.length > 3000, `longest call ${Math.max(...Object.entries(ids).filter(([k]) => k !== 'Load').map(([, id]) => id.length))} chars`);
    await runBuilt(page, ids['Load']);
    await runBuilt(page, ids['Load']);
    check('Read msg speaks the newest message', (await runBuilt(page, ids['Home/Read_Selected_Message'])).startsWith('Muse: answer 12'));
    await runBuilt(page, ids['Home/Previous_Message']);
    await runBuilt(page, ids['Home/Previous_Message']);
    check('Prev msg twice keeps its place between presses', (await runBuilt(page, ids['Home/Read_Selected_Message'])) === 'Muse: answer 10');
    check('page script ran once (one style tag)', await page.evaluate(() => [...document.querySelectorAll('style')].filter((s) => s.textContent.includes('grid3-selected')).length === 1));
    // New-message alert: a chime and a small banner for a new Muse reply only.
    const alerts = () => page.evaluate(() => window.__grid3_alerts || 0);
    await page.waitForTimeout(1800);
    check('alert: no alert for the messages already there', (await alerts()) === 0);
    await page.evaluate(() => window.addMessage('You: are you there?'));
    await page.waitForTimeout(1800);
    check('alert: The user’s own message does not alert', (await alerts()) === 0);
    await page.evaluate(() => window.addMessage('Muse: yes, here.'));
    await page.waitForTimeout(1800);
    check('alert: a new Muse reply chimes and shows the banner', (await alerts()) === 1 && await page.locator('#grid3-banner').isVisible() && (await page.locator('#grid3-banner').textContent()) === 'New message from Muse');
    await page.waitForTimeout(1800);
    check('alert: one reply alerts once', (await alerts()) === 1);
    await runBuilt(page, ids['Home/Focus_Message_Input']);
    check('Type focuses the Message box', await page.evaluate(() => document.activeElement?.id === 'box'));
    // "Keep chat panel visible" off: the panel opens behind the Chats button, late, and covers the messages.
    await page.goto('https://muse.ai/?unpinned');
    await runBuilt(page, ids['Load']);
    const rows = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="hatch-thread-row"]')].filter((e) => e.getClientRects().length).length);
    await runBuilt(page, ids['Home/Next_Chat']);
    const first = await runBuilt(page, ids['Home/Read_Selected_Chat_Name']);
    await page.waitForTimeout(800);
    check('unpinned: first Next chat opens the panel and outlines the current chat', (await rows()) === 3 && (await runBuilt(page, ids['Home/Read_Selected_Chat_Name'])) === 'Main chat', `first Read chat said "${first}"`);
    await runBuilt(page, ids['Home/Next_Chat']);
    check('unpinned: Next chat names the next chat at once', (await runBuilt(page, ids['Home/Read_Selected_Chat_Name'])) === 'Weekly briefing');
    check('unpinned: Select chat says it', (await runBuilt(page, ids['Home/Select'])) === 'Weekly briefing');
    await page.waitForTimeout(1000);
    check('unpinned: Select chat opens it, closes the panel and uncovers the messages', JSON.stringify(await page.evaluate(() => window.opened)) === '["Weekly briefing"]' && (await rows()) === 0 && await page.locator('#cover').count() === 0);
    await runBuilt(page, ids['Chats/Toggle']);
    await page.waitForTimeout(600);
    const openRows = await rows();
    await runBuilt(page, ids['Chats/Toggle']);
    await page.waitForTimeout(300);
    check('unpinned: Chats opens and closes the panel', openRows === 3 && (await rows()) === 0);
    await runBuilt(page, ids['Options/Down_Headphones']);
    check('Down then Select presses the first option', (await runBuilt(page, ids['Home/Select'])) === 'Tell me more');
    // Rail pages and their items (More Tools grid).
    const clicked = () => page.evaluate(() => window.clicked);
    const step = async (id) => { await runBuilt(page, ids[id]); return runBuilt(page, ids['Items/Read']); };
    await runBuilt(page, ids['Places/Feed']);
    check('Feed: Next item reads the first card, again the second', (await step('Items/Next')) === 'Team news' && (await step('Items/Next')) === 'Box office figures');
    check('Feed: Read item says the whole card without its buttons', (await runBuilt(page, ids['Items/Read_All'])) === 'Box office figures. 3m ago. Summary of Box office figures.');
    check('Feed: Open item presses the card\'s Discuss button', (await runBuilt(page, ids['Items/Open'])) === 'Box office figures' && JSON.stringify(await clicked()) === '["Discuss"]');
    await runBuilt(page, ids['Places/Ideas']);
    check('Ideas: Prev item from nothing outlines the last idea', (await step('Items/Previous')) === 'I can plan your evening');
    await runBuilt(page, ids['Places/Goals']);
    check('Goals: items are goal titles, never the Mark checkbox', (await step('Items/Next')) === 'Weekly check-in' && (await step('Items/Next')) === 'Feature tour' && (await step('Items/Next')) === 'Weekly check-in');
    await runBuilt(page, ids['Items/Open']);
    check('Goals: Open item opens Goal details, and its blocks become the items', (await step('Items/Next')) === 'Goal details' && (await step('Items/Next')) === 'Weekly check-in' && (await step('Items/Next')) === 'The user said yes to Weekly check-in.');
    await step('Items/Next'); await step('Items/Next'); await step('Items/Next');
    check('Goals: Read item says a whole activity entry', (await runBuilt(page, ids['Items/Read_All'])) === 'Reminder set. Reminder set for Saturday.');
    await runBuilt(page, ids['Items/Close']);
    check('Goals: Close shuts Goal details', await page.locator('[role="dialog"]').count() === 0);
    await runBuilt(page, ids['Places/Library']);
    check('Library: items are the section links then the cards', (await step('Items/Next')) === 'Spaces' && (await step('Items/Next')) === 'Documents' && (await step('Items/Next')) === 'Card one');
    const before = (await clicked()).length;
    await runBuilt(page, ids['Items/Open']);
    check('Library: Open item presses the card unlabelled button', JSON.stringify((await clicked()).slice(before)) === '[""]');
    await runBuilt(page, ids['Places/Search']);
    check('Search: opens the dialog with the box focused', await page.evaluate(() => document.activeElement?.dataset.testid === 'command-palette-search-input'));
    check('Search: items are the results', (await step('Items/Next')) === 'Main chat' && (await step('Items/Next')) === 'WhatsApp');
    await page.fill('[data-testid="command-palette-search-input"]', 'Team');
    await runBuilt(page, ids['Search/Leave']);
    check('Search: keyboard Back keeps a typed search open', await page.locator('[data-testid="hatch-quick-search-frame"]').count() === 1);
    await runBuilt(page, ids['Items/Close']);
    check('Search: Close shuts the dialog', await page.locator('[data-testid="hatch-quick-search-frame"]').count() === 0);
    await runBuilt(page, ids['Places/Search']);
    await page.fill('[data-testid="command-palette-search-input"]', '');
    await runBuilt(page, ids['Search/Leave']);
    check('Search: keyboard Back closes an empty search', await page.locator('[data-testid="hatch-quick-search-frame"]').count() === 0);
    await runBuilt(page, ids['Places/Settings']);
    await page.waitForTimeout(400);
    const walk = async (n) => { const said = []; for (let i = 0; i < n; i++) said.push(await step('Items/Next')); return said; };
    const settingsSaid = await walk(11);
    check('Settings: items are the sections and every control in the section, Log out, resets and Allow too, never Close',
      JSON.stringify(settingsSaid) === JSON.stringify(['General', 'Connectors', 'Log out', 'Light', 'Dark, selected', 'Always ask, on', 'Ask for some actions, off', 'Reset Muse', 'Allow', 'Reset to defaults', 'General']), JSON.stringify(settingsSaid));
    await walk(6);
    check('Settings: Open item on a choice turns it on and says so', (await runBuilt(page, ids['Items/Open'])) === 'Ask for some actions, on');
    await runBuilt(page, ids['Items/Close']);
    check('Settings: Close shuts the dialog', await page.locator('[role="dialog"]').count() === 0 && !(await clicked()).includes('Log out'));
    await runBuilt(page, ids['Places/Chat']);
    check('Chat: back to the chat', await page.evaluate(() => location.pathname === '/' && !document.querySelector('main').hidden));
    // Chat page: the newest message's controls (options, Reply, React), then the page's own controls.
    const chatSaid = await walk(6);
    check('Chat: items are the message controls, then the page controls', JSON.stringify(chatSaid) === JSON.stringify(['Tell me more', 'Give me a summary', 'Start over', 'Reply', 'React', 'Settings']), JSON.stringify(chatSaid));
    await runBuilt(page, ids['Items/Open']);
    await page.waitForTimeout(300);
    check('Chat: Open item on the Settings menu button opens the menu, and its entries become the items', (await step('Items/Next')) === 'Keyboard shortcuts');
    await runBuilt(page, ids['Items/Close']);
    check('Chat: Close shuts the menu', await page.locator('[role="menu"]').count() === 0);
    await runBuilt(page, ids['Panel/Toggle']);
    const panelSaid = await walk(3);
    check('Muse panel: items are its tabs and entries, not Close panel', JSON.stringify(panelSaid) === JSON.stringify(['Activity, selected', 'Approvals', 'Send this email in Gmail']), JSON.stringify(panelSaid));
    await runBuilt(page, ids['Panel/Toggle']);
    await page.reload();
    check('after a page load, a cell loads the script from localStorage without the loader', (await runBuilt(page, ids['Home/Read_Selected_Message'])).startsWith('Muse: answer 12'));
    await page.reload();
    await runBuilt(page, ids['Load']);
    check('Read msg works again after a page load', (await runBuilt(page, ids['Home/Read_Selected_Message'])).startsWith('Muse: answer 12'));
    await context.close();
  }

  // Every named permission prompt on every agent site (tests/permission-prompts.mjs).
  if (!only || only === 'prompts') {
    console.log('-- Permission prompts by name (mock pages)');
    const agents = readdirSync(sites).filter((s) => /Template\s*=\s*'messaging'/.test(readFileSync(join(sites, s, 'site.psd1'), 'utf8')));
    check('every agent site is tested against the named prompts', agents.length > 0 && agents.every((s) => AGENT_SITES[s]), agents.join(', '));
    for (const [site, agent] of Object.entries(AGENT_SITES)) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      await context.addInitScript(siteScript(site));
      await context.route(`${new URL(agent.url).origin}/**`, (r) => r.fulfill({ contentType: 'text/html', body: readFileSync(join(here, agent.mock), 'utf8') }));
      for (const prompt of PROMPTS) {
        for (const place of agent.places) {
          const page = await context.newPage();
          await page.goto(agent.url);
          await agent.show(page, prompt, place);
          const want = [...prompt.go, prompt.no, ...(prompt.extra?.names || [])];
          const said = [];
          for (let i = 0; i < want.length; i++) {
            await grid3(page, `${agent.script}/Options/Down_Headphones`);
            said.push(await page.evaluate(() => [...document.querySelectorAll('#grid3-headphone button')].pop()?._grid_getHotSpotAuditoryFeedbackText()));
          }
          check(`${agent.script} prompt "${prompt.name}" (${place}): Next option reaches every choice, answers first`, JSON.stringify(said) === JSON.stringify(want), JSON.stringify(said));
          await page.close();
        }
      }
      await context.close();
    }
  }

  // Prompts that wait for an answer (2026-12-30), each control in each place. No real Gemini prompt seen yet.
  if (!only || only === 'gemini' || only === 'gemini-prompts') {
    const context = await browser.newContext({ viewport: { width: 1000, height: 800 } });
    await context.addInitScript(siteScript('gemini'));
    await context.route('https://gemini.google.com/**', (r) => r.fulfill({ contentType: 'text/html', body: readFileSync(join(here, 'gemini-chat-mock.html'), 'utf8') }));
    console.log('-- Gemini prompts (mock page)');
    const answers = '<button>Send</button><button>Cancel</button>';
    const card = `<div>To: Pat. Cc: Sam. <a href="#x">a link</a></div><div><button>Reply all</button><button>Reply</button><button>Edit</button>
      <label><input type="radio" name="to">To everyone</label><select aria-label="Recipients"><option>Reply</option><option>Reply all</option></select>
      <div id="combo" role="combobox" tabindex="0" aria-label="Who gets it" aria-expanded="false">Sender only</div></div><div>${answers}</div>`;
    const open = async (where, html) => {
      const page = await context.newPage();
      await page.goto('https://gemini.google.com/app');
      await page.evaluate(([w, h]) => {
        const d = document.createElement('div'); d.id = 'prompt'; d.innerHTML = h;
        const m = document.getElementById('m2');
        if (w === 'dialog') { d.setAttribute('role', 'dialog'); document.body.append(d); } else if (w === 'message') m.append(d); else m.after(d);
        window.pressed = [];
        d.querySelectorAll('button').forEach((b) => { b.onclick = () => window.pressed.push(b.textContent); });
        const c = d.querySelector('#combo');
        if (c) c.onclick = () => {
          c.setAttribute('aria-expanded', 'true');
          const box = document.createElement('div'); box.setAttribute('role', 'listbox');
          for (const t of ['Sender only', 'Everyone']) { const o = document.createElement('div'); o.setAttribute('role', 'option'); o.textContent = t;
            o.onclick = () => { c.textContent = t; box.remove(); }; box.append(o); }
          document.body.append(box);
        };
      }, [where, html]);
      return page;
    };
    const down = async (page, n) => { for (let i = 0; i < n; i++) await grid3(page, 'Gemini/Options/Down_Headphones'); };
    const want = '1, Send. 2, Cancel. 3, Reply all. 4, Reply. 5, Edit. 6, To everyone, off. 7, Recipients, Reply, dropdown. 8, Who gets it, Sender only, dropdown.';
    // A dialog lists its links too, as it did before.
    const wantDialog = '1, Send. 2, Cancel. 3, a link. 4, Reply all. 5, Reply. 6, Edit. 7, To everyone, off. 8, Recipients, Reply, dropdown. 9, Who gets it, Sender only, dropdown.';
    for (const where of ['dialog', 'message', 'below']) {
      let page = await open(where, card);
      const said = await grid3(page, 'Gemini/Options/Read');
      check(`Gemini prompt (${where}): every control is a choice, answers first`, said.startsWith(where === 'dialog' ? wantDialog : want), said);
      await down(page, where === 'dialog' ? 4 : 3);
      check(`Gemini prompt (${where}): Select presses Reply all and nothing else`, (await grid3(page, 'Gemini/Home/Select')) === 'Selected Reply all' && JSON.stringify(await page.evaluate(() => window.pressed)) === '["Reply all"]');
      await page.close();
      page = await open(where, `<label><input type="radio" name="to">Reply all</label>${answers}`);
      await down(page, 3);
      check(`Gemini prompt (${where}): Select turns a Reply all radio on`, (await grid3(page, 'Gemini/Home/Select')) === 'Reply all, on');
      await page.close();
      page = await open(where, `<select aria-label="Recipients"><option>Reply</option><option>Reply all</option></select>${answers}`);
      await down(page, 3);
      check(`Gemini prompt (${where}): Select moves a dropdown to Reply all`, (await grid3(page, 'Gemini/Home/Select')) === 'Recipients, Reply all, dropdown');
      await page.close();
      page = await open(where, `<div id="combo" role="combobox" tabindex="0" aria-label="Who gets it" aria-expanded="false">Sender only</div>${answers}`);
      await down(page, 3);
      const opened = await grid3(page, 'Gemini/Home/Select');
      await down(page, 2);
      check(`Gemini prompt (${where}): Select opens a drawn dropdown and picks from it`, opened === 'More choices. Press Next option.' && (await grid3(page, 'Gemini/Home/Select')) === 'Selected Everyone' && (await page.locator('#combo').textContent()) === 'Everyone', opened);
      await page.close();
    }
    let page = await open('message', card);
    check('Gemini prompt: the message options still follow it', (await grid3(page, 'Gemini/Options/Read')).includes('Google Weather') && (await grid3(page, 'Gemini/Options/Read')).includes('complete timecards'));
    await page.close();
    // The real email draft card (Gemini, 2026-12-30): no declining button, so it is found by its action-card.
    page = await open('below', '');
    await page.evaluate(() => window.addDraft());
    const draft = await grid3(page, 'Gemini/Options/Read');
    check('Gemini email draft: Send first, then the text boxes, then every other control that works', draft.startsWith('1, Send via Gmail. 2, More send options. 3, To recipients, empty, text box. 4, Email subject, Lunch, text box. '
      + '5, Email message, See you at noon., text box. 6, Attach files. 7, remove pat@example.com. 8, Cc. 9, Bcc. 10, Help me write. 11, Copy. 12, Google Weather.') && !/Undo|Redo/.test(draft), draft);
    await down(page, 4);
    const onField = await grid3(page, 'Gemini/Home/Select');
    const active = () => page.evaluate(() => document.activeElement.getAttribute('aria-label'));
    check('Gemini email draft: Select puts the cursor in the subject and sends nothing', onField === 'Email subject, Lunch, text box. Press Type to change it.' && (await active()) === 'Email subject' && await page.evaluate(() => window.pressed.length) === 0, onField);
    await grid3(page, 'Gemini/Home/Focus_Message_Input');
    const kept = await active();
    await grid3(page, 'Gemini/Home/Focus_Message_Input');
    check('Gemini email draft: Type keeps the chosen text box once, then goes back to the chat box', kept === 'Email subject' && (await active()) === 'Enter a prompt for Gemini', `${kept}, ${await active()}`);
    await page.close();
    page = await open('below', '<button>Reply all</button><button>Cancel</button>');
    check('Gemini prompt: Reply all is the answer when nothing else goes ahead', (await grid3(page, 'Gemini/Options/Read')).startsWith('1, Reply all. 2, Cancel.'));
    await page.close();
    page = await open('below', '');
    const plain = await grid3(page, 'Gemini/Options/Read');
    check('Gemini with no prompt: options are the message options, no toolbar buttons', plain === '1, Google Weather. 2, Option A Set an 11:00 AM reminder to complete timecards.', plain);
    await grid3(page, 'Gemini/Chats/Toggle');
    const stops = [];
    for (let i = 0; i < 9; i++) { await grid3(page, 'Gemini/Home/Next_Chat'); stops.push(await page.evaluate(() => document.querySelector('.grid3-chat')?.id)); }
    check('Gemini chat list: a chat inside a list item is one stop, on its link', stops.filter((s) => s === 'chat1').length === 1 && stops.every(Boolean), stops.join(' '));
    await context.close();
  }

  if (!only || only === 'gemini' || only === 'gemini-built') {
    const context = await browser.newContext({ viewport: { width: 1000, height: 800 } });
    await context.route('https://gemini.google.com/**', (r) => r.fulfill({ contentType: 'text/html', body: readFileSync(join(here, 'gemini-chat-mock.html'), 'utf8') }));
    const page = await context.newPage();
    await page.goto('https://gemini.google.com/app');
    const ids = builtCommandIds('Gemini.gridset');
    const heard = () => page.evaluate(() => { const b = document.querySelectorAll('#grid3-headphone button'); return b.length ? b[b.length - 1]._grid_getHotSpotAuditoryFeedbackText() : ''; });
    console.log('-- Gemini.gridset commandids (mock page, no page script injected)');
    check('Gemini built set carries Load and Gemini commands', !!ids['Load'] && !!ids['Home/Read_Selected_Message'] && !!ids['Mode/Toggle_Task_Headphones'] && !!ids['Tools/Open_Headphones'] && !!ids['Voice/Dictate_Headphones']);
    check('Gemini commandids hold no space, hyphen or slash', Object.values(ids).every((id) => !/[ \-/]/.test(id)));
    await runBuilt(page, ids['Load']);
    check('Gemini Get app buttons hidden (top and sidebar)', !(await page.locator('#getAppTop').isVisible()) && !(await page.locator('#getAppSide').isVisible()));
    const read = await runBuilt(page, ids['Home/Read_Selected_Message']);
    check('Read msg preserves block pauses, table commas, and summarizes code block',
      read.includes('Overview.') && read.includes('Medication, Dose.') && read.includes('Python code block.') && !read.includes('print("hello")'), read);
    await runBuilt(page, ids['Home/Preview_Selected_Message_Headphones']);
    const sum = await heard();
    check('Long message preview summarizes word count, sections, bullets, and 1 code block (not double-counted)',
      sum.startsWith('Gemini, about ') && sum.includes('2 sections') && sum.includes('2 bullet points') && sum.includes('1 code block') && sum.includes('Sections: Overview; Steps.'), sum);
    await runBuilt(page, ids['Home/Previous_Message']);
    const userRead = await runBuilt(page, ids['Home/Read_Selected_Message']);
    check('User message preserves <tag>, &, quotes, 100%', userRead.includes('<tag>') && userRead.includes('&') && userRead.includes('"quotes"') && userRead.includes('100%'), userRead);
    // Sidebar closed -> Next chat opens sidebar and Grid 3 sayLater reads first item ("Agent")
    await runBuilt(page, ids['Home/Next_Chat']);
    await runBuilt(page, ids['Home/Read_Selected_Chat_Name_Headphones']);
    await page.waitForTimeout(300);
    check('Closed sidebar: Next chat + Read_Selected_Chat_Name_Headphones announces Agent', (await heard()) === 'Agent', await heard());
    // Walk sidebar to verify ... More and Filter are NOT skipped
    const sideNames = [await heard()];
    for (let i = 0; i < 8; i++) {
      await runBuilt(page, ids['Home/Next_Chat']);
      await runBuilt(page, ids['Home/Read_Selected_Chat_Name_Headphones']);
      await page.waitForTimeout(50);
      sideNames.push(await heard());
    }
    check('Sidebar Next chat stops on More and Filter', sideNames.includes('More') && sideNames.includes('Filter'), JSON.stringify(sideNames));
    // Top / Bottom jumps to bottom and top of sidebar menu
    await runBuilt(page, ids['Home/Chat_Top_Bottom_Headphones']);
    const tb1 = await heard();
    await runBuilt(page, ids['Home/Chat_Top_Bottom_Headphones']);
    const tb2 = await heard();
    check('Top / Bottom jumps between top and bottom of chat menu', tb1.includes('Top of menu') && tb2.includes('Bottom of menu'), `${tb1} | ${tb2}`);
    // Read options ONLY navigates clickable items inside the chat, skips bare 1/2 citations, and reads FULL multi-line option text (not truncated short aria-label)
    await runBuilt(page, ids['Options/Read_Headphones']);
    const chatOpts = await heard();
    check('Read options reads full option text (no short aria-label truncation, no Reply/More or 1/2 citations)',
      chatOpts === '1, Google Weather. 2, Option A Set an 11:00 AM reminder to complete timecards.', chatOpts);
    // Agent full-width row with right-aligned blue user bubble says "You.", not "Gemini."
    await page.evaluate(() => {
      document.querySelectorAll('user-query, model-response').forEach((e) => e.style.display = 'none');
      const row = document.createElement('div');
      row.id = 'agentUserRow';
      row.style.cssText = 'display:flex;justify-content:flex-end;width:100%';
      row.innerHTML = '<div style="background:rgb(30,90,220);padding:8px;width:200px">Hello agent from user</div><button aria-label="More options">...</button>';
      document.querySelector('main').appendChild(row);
    });
    await runBuilt(page, ids['Home/Jump_To_End_Of_Conversation']);
    await runBuilt(page, ids['Home/Preview_Selected_Message_Headphones']);
    const agentUserPrev = await heard();
    check('Agent blue/right-aligned user bubble previews as You, not Gemini', agentUserPrev.startsWith('You.'), agentUserPrev);
    await page.evaluate(() => {
      document.getElementById('agentUserRow')?.remove();
      document.querySelectorAll('user-query, model-response').forEach((e) => e.style.display = '');
    });
    await runBuilt(page, ids['Home/Next_Chat']); // wrap back to Agent
    await runBuilt(page, ids['Home/Select_Headphones']);
    check('Select on outlined sidebar item clicks Agent and announces it', (await heard()) === 'Opened Agent', await heard());
    await page.waitForTimeout(900);
    check('Selecting Agent auto-selects newest message', await page.evaluate(() => document.querySelectorAll('.grid3-selected').length === 1));
    // Chat / Task slider
    await runBuilt(page, ids['Mode/Toggle_Task_Headphones']);
    check('Chat / Task switches to Task mode', (await heard()) === 'Task mode', await heard());
    await runBuilt(page, ids['Mode/Toggle_Task_Headphones']);
    check('Chat / Task switches back to Chat mode', (await heard()) === 'Chat mode', await heard());
    // Upload & tools (+) menu stays OPEN when Grid 3 headphoneSay clicks inside overlay, and #grid3-headphone buttons do not leak!
    await runBuilt(page, ids['Tools/Open_Headphones']);
    check('Tools (+) opens Upload & tools menu and stays open after headphoneSay click',
      await page.locator('[role="menu"]').isVisible() && (await heard()).includes('Upload and tools open'), await heard());
    await runBuilt(page, ids['Options/Read_Headphones']);
    const menuOpts = await heard();
    check('Open menu options list Files and Create image without leaking #grid3-headphone dots',
      menuOpts === '1, Files. 2, Create image.' && await page.locator('[role="menu"]').isVisible(), menuOpts);
    await runBuilt(page, ids['Items/Close_Headphones']);
    check('Close dismisses CDK menu and speaks Closed menu', (await page.locator('[role="menu"]').count()) === 0 && (await heard()) === 'Closed menu', await heard());
    // Settings toggle via Open_Headphones (no double-headphoneSay empty overwrite!)
    await runBuilt(page, ids['Places/Settings_Headphones']);
    await page.waitForTimeout(300);
    check('Places/Settings opens Settings dialog and speaks feedback', await page.locator('#settingsDlg').isVisible() && (await heard()) === 'Opened Settings', await heard());
    await runBuilt(page, ids['Items/Next']);
    await runBuilt(page, ids['Items/Open_Headphones']);
    await page.waitForTimeout(100);
    check('Items/Open_Headphones on toggle speaks updated state (no double-headphoneSay silence)', (await heard()) === 'Dark theme, on', await heard());
    await runBuilt(page, ids['Items/Close_Headphones']);
    check('Close dismisses Settings dialog', (await page.locator('#settingsDlg').count()) === 0);
    // Search -> Focus targets search input -> Search/Leave closes empty search
    await runBuilt(page, ids['Places/Search_Headphones']);
    await page.waitForTimeout(300);
    await runBuilt(page, ids['Home/Focus_Message_Input']);
    check('Focus_Message_Input focuses Search box while Search dialog is open', await page.evaluate(() => document.activeElement?.id === 'searchInput'));
    await runBuilt(page, ids['Search/Leave']);
    check('Search/Leave closes empty Search dialog', (await page.locator('#searchDlg').count()) === 0);
    // Streaming <model-thoughts> fallback
    await page.evaluate(() => { const r = document.createElement('model-response'); r.innerHTML = '<model-thoughts>Thinking...</model-thoughts>'; document.querySelector('main').appendChild(r); });
    await runBuilt(page, ids['Home/Jump_To_End_Of_Conversation']);
    check('Streaming model-thoughts says Gemini is still responding', (await runBuilt(page, ids['Home/Read_Selected_Message'])) === 'Gemini is still responding');
    // Reload persistence via localStorage
    await page.reload();
    check('After reload, built Gemini command reloads from localStorage without loader', (await runBuilt(page, ids['Home/Read_Selected_Message'])).includes('Overview.'));
    await context.close();
  }

  if (!only || only === 'youtube') {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.addInitScript(siteScript('youtube-test'));
    const page = await context.newPage();
    console.log('-- YouTube Test (live youtube.com, signed out)');
    await page.goto('https://www.youtube.com/results?search_query=nature+documentary', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('ytd-video-renderer a#video-title', { timeout: 20000 });
    check('GridCommands.YouTubeTest registered', await page.evaluate(() => typeof GridCommands?.YouTubeTest?.Home?.Right === 'function'));
    await grid3(page, 'YouTubeTest/Search/PageSetUp');
    const first = await grid3(page, 'YouTubeTest/Generic/Read');
    check('PageSetUp selects the first result and Read speaks its title', first.length > 3, first.slice(0, 60));
    await grid3(page, 'YouTubeTest/Search/Down');
    const second = await grid3(page, 'YouTubeTest/Generic/Read');
    check('Search/Down moves to the next result', second !== first, second.slice(0, 60));
    await grid3(page, 'YouTubeTest/Search/Up');
    check('Search/Up moves back', (await grid3(page, 'YouTubeTest/Generic/Read')) === first);
    await grid3(page, 'YouTubeTest/Generic/Search');
    check('Generic/Search focuses the search box', await page.evaluate(() => document.activeElement?.name === 'search_query'));
    await grid3(page, 'YouTubeTest/Generic/Select');
    await page.waitForURL(/\/watch\?/, { timeout: 20000 });
    check('Generic/Select opens the video', page.url().includes('/watch?'), page.url().slice(0, 60));
    await page.waitForSelector('video', { timeout: 20000 });
    await page.waitForTimeout(3000);
    await grid3(page, 'YouTubeTest/Player/CloseAdsBanners');
    const before = await page.evaluate(() => document.querySelector('video').paused);
    await grid3(page, 'YouTubeTest/Player/PlayPause');
    await page.waitForTimeout(1500);
    const after = await page.evaluate(() => document.querySelector('video').paused);
    check('Player/PlayPause toggles the video', before !== after, `paused ${before} -> ${after}`);
    const autoplayBefore = await page.evaluate(() => document.querySelector('.ytp-autonav-toggle-button')?.getAttribute('aria-checked'));
    await grid3(page, 'YouTubeTest/Player/DisableAutoplay');
    // Live YouTube redraws the toggle late; wait up to 3 s (failed 1 in 2 runs at a fixed 800 ms on 2026-11-06).
    await page.waitForFunction(() => document.querySelector('.ytp-autonav-toggle-button')?.getAttribute('aria-checked') !== 'true', null, { timeout: 3000 }).catch(() => {});
    const autoplayAfter = await page.evaluate(() => document.querySelector('.ytp-autonav-toggle-button')?.getAttribute('aria-checked'));
    check('Player/DisableAutoplay turns autoplay off', autoplayAfter !== 'true', `${autoplayBefore} -> ${autoplayAfter}`);
    await context.close();
  }
} finally {
  await browser.close();
}
const failed = results.filter((ok) => !ok).length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
