// Gemini (gemini.google.com) page script for VoiceGrid and Grid 3, 1:1 parity with Muse.
// A cell's command "Gemini/Home/Next_Message" runs GridCommands.Gemini.Home.Next_Message().
// Selectors verified against live signed-in gemini.google.com in VoiceGrid WebView2 on 2026-12-23.
(() => {
  'use strict';
  if (!/(^|\.)(gemini|accounts)\.google\.com$/.test(location.hostname)) return;

  const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none';
  const all = (sel, root = document) => [...root.querySelectorAll(sel)].filter(visible);
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim();
  const clean = (text) => String(text || '').replace(/\s+/g, ' ').trim();
  const textOf = (el) => clean(el.innerText || label(el));
  const firstLine = (el) => clean((el.innerText || label(el)).split('\n')[0]).slice(0, 200);
  const SELECTED = 'grid3-selected';
  const CHAT_MARK = 'grid3-chat';
  const ITEM_MARK = 'grid3-item';
  const OPTION_MARK = 'grid3-option';

  const later = (ms) => new Promise((done) => setTimeout(done, ms));
  async function waitFor(test, ms = 3000) {
    for (const end = Date.now() + ms; Date.now() < end; await later(50)) { const v = test(); if (v) return v; }
    return null;
  }

  // --- Menu-safe headphone speech ---
  // In VoiceGrid, headphone-shim.js returns the string/promise directly without touching the DOM.
  // In Grid 3, templates/headphone.js appends #grid3-headphone to document.body and fires start.click(),
  // which can dismiss Angular CDK overlay menus (Upload & tools, Mode picker) via outside-click detection.
  // When a menu or dialog is open in Grid 3, mount #grid3-headphone inside that overlay so the click stays inside.
  function isGrid3Headphone() {
    return typeof window.grid3HeadphoneSay === 'function'
      && /grid3-headphone/.test(Function.prototype.toString.call(window.grid3HeadphoneSay));
  }

  function headphoneSay(text) {
    const overlay = openMenu() || openDialog();
    if (overlay && isGrid3Headphone()) {
      const old = document.getElementById('grid3-headphone');
      if (old) old.remove();
      const box = document.createElement('div');
      box.id = 'grid3-headphone';
      box.setAttribute('data-grid-chunk', 'true');
      box.style.cssText = 'position:fixed;left:0;bottom:0;width:4px;height:2px;overflow:hidden;opacity:0.01;z-index:2147483647';
      const start = document.createElement('button');
      const speak = document.createElement('button');
      start.textContent = speak.textContent = '.';
      start._grid_getHotSpotAuditoryFeedbackText = () => '';
      speak._grid_getHotSpotAuditoryFeedbackText = () => String(text);
      box.appendChild(start);
      box.appendChild(speak);
      overlay.appendChild(box);
      start.click();
      return '';
    }
    return window.grid3HeadphoneSay ? window.grid3HeadphoneSay(text) : String(text);
  }

  function sayLater(make) {
    let text = null;
    return headphoneSay({ toString: () => (text === null ? (text = String(make())) : text) });
  }

  // --- Clear focus outlines so only one orange selection outline is visible at a time ---
  function clearMarks(except = '') {
    for (const cls of [CHAT_MARK, OPTION_MARK, ITEM_MARK]) {
      if (cls !== except) document.querySelectorAll('.' + cls).forEach((e) => e.classList.remove(cls));
    }
  }

  // --- Messages ---
  const TOOLBAR_LABELS = new Set([
    'Copy prompt', 'Edit', 'Good response', 'Bad response', 'Redo', 'Copy',
    'Show more options', 'More options', 'Reply to message', 'Reply',
    'Listen', 'Share', 'Share & export', 'More', 'Modify response',
    'Open menu for conversation actions.', 'Open menu for conversation actions',
  ]);
  const TOOLBAR_RE = /^(reply( to message)?|more options|show more options|copy( prompt| response)?|edit|good response|bad response|redo|share( & export)?|listen|modify response|open menu for conversation actions\.?)$/i;
  const BLOCK_TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'LI', 'TR', 'BLOCKQUOTE', 'DIV', 'SECTION', 'ARTICLE']);

  function messages() {
    const custom = all('user-query, model-response');
    if (custom.length) return custom;
    const byAttr = all('[data-message-id], [data-turn-role], [data-message-item]');
    if (byAttr.length) return byAttr.filter((e) => !e.parentElement?.closest('[data-message-id], [data-turn-role], [data-message-item]'));
    // Regular Gemini fallback + Gemini Agent chat-bubble UI (each message carries a "More options" / "Reply to message" button).
    const side = sidebarRoot();
    const markers = all('button[aria-label="Copy prompt"], button[aria-label="Good response"], button[aria-label="Reply to message"], button[aria-label="More options"]')
      .filter((b) => (!side || !side.contains(b)) && !b.closest('[role="menu"], [role="dialog"]'));
    const boxes = [];
    for (const btn of markers) {
      let box = btn;
      while (box.parentElement && box.parentElement !== document.body) {
        const count = [...box.parentElement.querySelectorAll('button[aria-label="Copy prompt"], button[aria-label="Good response"], button[aria-label="More options"]')]
          .filter((m) => (!side || !side.contains(m)) && !m.closest('[role="menu"], [role="dialog"]')).length;
        if (count !== 1) break;
        box = box.parentElement;
      }
      if (!boxes.includes(box)) boxes.push(box);
    }
    return boxes;
  }

  function isBlueBubble(el) {
    const bg = getComputedStyle(el).backgroundColor || '';
    const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return false;
    const r = +m[1], g = +m[2], b = +m[3], a = m[4] === undefined ? 1 : +m[4];
    return a > 0.2 && b > r + 40 && b > g + 20;
  }

  function isAssistant(msg) {
    if (!msg) return false;
    if (msg.matches('model-response')) return true;
    if (msg.matches('user-query')) return false;
    const role = (msg.getAttribute('data-turn-role') || msg.getAttribute('data-message-role') || '').toLowerCase();
    if (role === 'model' || role === 'assistant') return true;
    if (role === 'user') return false;
    if (msg.querySelector('button[aria-label="Good response"]')) return true;
    if (msg.querySelector('button[aria-label="Copy prompt"]')) return false;
    // Gemini Agent chat bubbles: the message container is a full-width row, while the user bubble inside
    // is blue and/or right-aligned (flex-end or shifted toward the right edge of the row).
    const rowRect = msg.getBoundingClientRect();
    const nodes = [msg, ...msg.querySelectorAll('div, p, section, article, span')];
    for (const el of nodes) {
      if (!visible(el) || el.closest('button, [role="button"]')) continue;
      if (isBlueBubble(el)) return false;
      const cs = getComputedStyle(el);
      if (cs.justifyContent === 'flex-end' || cs.alignSelf === 'flex-end') return false;
      const r = el.getBoundingClientRect();
      if (rowRect.width > 120 && r.width > 20 && r.width < rowRect.width * 0.85 && clean(el.textContent || '')) {
        if ((r.left - rowRect.left) > (rowRect.right - r.right) + 30) return false;
      }
    }
    return true;
  }

  // Extracts clean, speech-ready text from a message:
  // - Skips UI toolbars, buttons, icons, and collapsed thinking panels.
  // - Summarizes <pre> code blocks as "Code block." instead of reading raw syntax verbatim.
  // - Inserts natural ". " pauses at block boundaries (headings, paragraphs, bullets, table rows).
  function extractSpeechText(msg, maxLen = 4000) {
    if (!msg) return 'No message';
    const parts = [];
    const pushSentence = (s) => {
      const t = clean(s);
      if (!t) return;
      parts.push(/[.!?:;]$/.test(t) ? t : t + '.');
    };

    function walk(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const t = clean(node.textContent);
        if (t) parts.push(t);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node;
      if (!visible(el)) return;
      if (el.matches('button, [role="button"], mat-icon, svg, script, style, model-thoughts')) return;
      if (el.matches('pre, code-block')) {
        const lang = clean(el.querySelector('[class*="lang"], .code-block-decoration span')?.textContent || '');
        pushSentence(lang && lang.length < 20 ? `${lang} code block` : 'Code block');
        return;
      }
      if (el.tagName === 'BR') {
        if (parts.length && !/[.!?:;]$/.test(parts[parts.length - 1])) parts[parts.length - 1] += '.';
        return;
      }
      const before = parts.length;
      for (const child of el.childNodes) walk(child);
      if ((el.tagName === 'TD' || el.tagName === 'TH') && parts.length > before) {
        const last = parts[parts.length - 1];
        if (last && !/[.,!?;:]$/.test(last)) parts[parts.length - 1] = last + ',';
      } else if (BLOCK_TAGS.has(el.tagName) && parts.length > before) {
        const last = parts[parts.length - 1];
        if (last && !/[.!?:;]$/.test(last)) parts[parts.length - 1] = last + '.';
      }
    }

    walk(msg);
    let text = parts.join(' ').replace(/\s+([.,!?;:])/g, '$1').replace(/,\./g, '.').replace(/\.{2,}/g, '.').trim();
    if (!text) {
      if (isAssistant(msg) || msg.querySelector('model-thoughts')) return 'Gemini is still responding';
      text = clean(msg.innerText || '');
    }
    if (!text) return 'No message';
    if (text.length > maxLen) text = text.slice(0, maxLen).replace(/\s+\S*$/, '') + '. Message continues.';
    return text;
  }

  // Concise summary for longer messages (used by Prev/Next msg preview and Summary command):
  // For short messages (<= 45 words), speaks the full message cleanly.
  // For longer messages, speaks sender, approximate word count, structure cues (headings/bullets/code blocks),
  // lead sentence, and up to 3 section headings.
  function summarizeMessage(msg) {
    if (!msg) return 'No message';
    const sender = isAssistant(msg) ? 'Gemini' : 'You';
    const full = extractSpeechText(msg, 8000);
    const words = full.split(/\s+/).filter(Boolean);
    if (words.length <= 45) return `${sender}. ${full}`;

    const headings = all('h1, h2, h3, h4', msg)
      .map((h) => clean(h.textContent))
      .filter((t) => t && t.length < 80);
    const bullets = all('li', msg).length;
    const codeBlocks = all('pre, code-block', msg).filter((e) => !e.parentElement?.closest('pre, code-block')).length;

    const meta = [`about ${Math.round(words.length / 10) * 10} words`];
    if (headings.length) meta.push(`${headings.length} ${headings.length === 1 ? 'section' : 'sections'}`);
    if (bullets >= 2) meta.push(`${bullets} bullet points`);
    if (codeBlocks) meta.push(`${codeBlocks} ${codeBlocks === 1 ? 'code block' : 'code blocks'}`);

    const sentences = full.split(/(?<=[.!?])\s+/).filter(Boolean);
    let lead = sentences.slice(0, 2).join(' ');
    if (lead.length > 220) lead = lead.slice(0, 220).replace(/\s+\S*$/, '').replace(/[.,;:\s]+$/, '') + '.';
    else if (lead && !/[.!?]$/.test(lead)) lead += '.';
    const secText = headings.length ? ` Sections: ${headings.slice(0, 3).join('; ')}.` : '';
    return `${sender}, ${meta.join(', ')}. ${lead}${secText}`;
  }

  function selectedIndex(list) {
    return list.findIndex((m) => m.classList.contains(SELECTED));
  }

  function selectMessage(list, index) {
    list.forEach((m) => m.classList.remove(SELECTED));
    const target = list[Math.max(0, Math.min(index, list.length - 1))];
    if (!target) return null;
    target.classList.add(SELECTED);
    target.scrollIntoView({ block: 'center' });
    return target;
  }

  function currentMessage() {
    const list = messages();
    const i = selectedIndex(list);
    return i >= 0 ? list[i] : selectMessage(list, list.length - 1);
  }

  // --- Prompt, Search, & Sign-in input ---
  function openMenu() { return all('[role="menu"], [role="listbox"], .mat-mdc-menu-panel').pop() || null; }
  function openDialog() { return all('[role="dialog"], [role="alertdialog"]').pop() || null; }

  function messageBox() {
    // If a dialog (such as Search chats) is open, focus its input first so Keyboard/Send targets Search.
    const dlg = openDialog();
    if (dlg) {
      const dlgInput = all('input, textarea, [role="searchbox"], [contenteditable="true"]', dlg)[0];
      if (dlgInput) return dlgInput;
    }
    return all('[contenteditable="true"][aria-label*="prompt" i], [role="textbox"][aria-label*="prompt" i], textarea[aria-label*="prompt" i], [contenteditable="true"][aria-label*="Ask Gemini" i], [role="textbox"][aria-label*="Ask Gemini" i], textarea[aria-label*="Ask Gemini" i], rich-textarea [contenteditable="true"], [contenteditable="true"][role="textbox"]')[0]
      || all('input[type="email"], input[name="identifier"], input[type="password"]')[0]
      || null;
  }

  // --- Sidebar / Left-hand menu & Chats ---
  const chat = { index: -1, name: '' };
  let pendingSidebar = null;

  function sidebarToggleButton() {
    return all('button[aria-label="Close sidebar"], button[aria-label="Open sidebar"], button[aria-label="Main menu"], button[data-test-id="side-nav-menu-button"]')[0]
      || all('button').find((b) => /^(close sidebar|open sidebar|main menu|collapse menu|expand menu)$/i.test(label(b)))
      || null;
  }

  function sidebarRoot() {
    const closeBtn = all('button[aria-label="Close sidebar"]')[0];
    if (closeBtn) {
      let box = closeBtn.parentElement;
      while (box && box.parentElement && box.parentElement !== document.body && box.getBoundingClientRect().width < window.innerWidth * 0.65) {
        if (box.querySelector('button[aria-label="Settings"]') || box.querySelector('a[href*="/app"]')) return box;
        box = box.parentElement;
      }
      return box;
    }
    return all('nav, aside, bard-sidenav, side-navigation-v2').find((el) => el.getBoundingClientRect().width > 120) || null;
  }

  function isSidebarOpen() {
    if (all('button[aria-label="Close sidebar"]').length) return true;
    const root = sidebarRoot();
    return !!root && root.getBoundingClientRect().width > 140;
  }

  function sidebarNavLinks() {
    const root = sidebarRoot();
    if (!root) return [];
    const seen = new Set();
    // Include links, sidebar "... More" button, Filter button, and conversation rows.
    const rows = all('a, button, [role="listitem"], [data-test-id="conversation"]', root)
      .filter((el) => {
        if (seen.has(el) || el.closest('#grid3-headphone')) return false;
        const t = firstLine(el);
        const a = label(el);
        if (!t && !a) return false;
        // Always include the sidebar "... More" and "Filter" buttons so switch users can navigate them.
        if (/^(more|more options)$/i.test(t) || /^(more|more options|filter)$/i.test(a)) {
          if (/^more options for /i.test(a)) return false;
          seen.add(el);
          return true;
        }
        if (el.matches('button') && !el.matches('[role="listitem"], [data-test-id="conversation"]')) return false;
        if (!t || /^(gemini|get app|close sidebar|search chats|toggle|settings)$/i.test(t)) return false;
        if (/^gemini - new chat$/i.test(a) || /^more options for /i.test(a) || /\bget (the gemini )?app\b/i.test(t)) return false;
        seen.add(el);
        return true;
      });
    // A chat can be a list item around its link. Only the link opens the chat, so the item is not a second stop.
    return rows.filter((el) => !rows.some((inner) => inner !== el && el.contains(inner) && firstLine(inner) === firstLine(el)));
  }

  const chatRows = () => sidebarNavLinks();

  async function openSidebar() {
    if (isSidebarOpen()) return chatRows();
    const btn = sidebarToggleButton();
    if (!btn) return [];
    btn.click();
    return (await waitFor(() => isSidebarOpen() && chatRows().length && chatRows(), 2500)) || chatRows();
  }

  async function closeSidebar() {
    if (!isSidebarOpen()) return false;
    const btn = all('button[aria-label="Close sidebar"]')[0] || sidebarToggleButton();
    if (!btn) return false;
    btn.click();
    return true;
  }

  function markChat(rows, index) {
    clearMarks(CHAT_MARK);
    rows.forEach((r) => r.classList.remove(CHAT_MARK));
    chat.index = (index + rows.length) % rows.length;
    const row = rows[chat.index];
    row.classList.add(CHAT_MARK);
    row.scrollIntoView({ block: 'nearest' });
    chat.name = firstLine(row);
  }

  function moveChat(step) {
    focus.kind = 'chat';
    clearMarks(CHAT_MARK);
    const rows = chatRows();
    if (rows.length) {
      const marked = rows.findIndex((r) => r.classList.contains(CHAT_MARK));
      const active = rows.findIndex((r) => r.getAttribute('aria-current') === 'page' || r.classList.contains('selected'));
      const start = marked >= 0 ? marked : Math.max(0, active);
      markChat(rows, marked >= 0 ? start + step : start + (step > 0 ? 1 : -1));
      pendingSidebar = null;
      return;
    }
    chat.name = '';
    pendingSidebar = openSidebar().then((opened) => {
      if (opened.length) markChat(opened, 0);
      return chat.name || 'Menu opening';
    }).finally(() => { pendingSidebar = null; });
  }

  function selectChat() {
    const rows = chatRows();
    const row = rows.find((r) => r.classList.contains(CHAT_MARK));
    if (!rows.length) return 'Menu closed';
    if (!row) return 'Nothing selected. Press Previous or Next chat.';
    rows.forEach((r) => r.classList.remove(CHAT_MARK));
    const name = firstLine(row) || label(row);
    chat.name = '';
    row.click();
    messages().forEach((m) => m.classList.remove(SELECTED));
    if (/^new chat$/i.test(name)) {
      setTimeout(() => { const b = messageBox(); if (b) { b.scrollIntoView({ block: 'center' }); b.focus(); } }, 500);
    } else if (!/^(more|more options|filter)$/i.test(name)) {
      // Opening Agent or an existing chat: move selection to the newest message once it renders.
      setTimeout(() => { const list = messages(); if (list.length) selectMessage(list, list.length - 1); }, 800);
    }
    if (window.innerWidth < 1100 && !/^(more|more options|filter)$/i.test(name)) setTimeout(() => closeSidebar(), 400);
    return `Opened ${name}`;
  }

  // Toggle between Top and Bottom of the sidebar chat list (when open) or chat messages (when closed).
  function chatTopBottom() {
    const rows = chatRows();
    if (isSidebarOpen() && rows.length) {
      focus.kind = 'chat';
      const marked = rows.findIndex((r) => r.classList.contains(CHAT_MARK));
      const goBottom = marked <= 0;
      const idx = goBottom ? rows.length - 1 : 0;
      markChat(rows, idx);
      return goBottom ? `Bottom of menu, ${chat.name}` : `Top of menu, ${chat.name}`;
    }
    const list = messages();
    if (!list.length) return 'No messages';
    const cur = selectedIndex(list);
    const goTop = cur < 0 || cur === list.length - 1;
    selectMessage(list, goTop ? 0 : list.length - 1);
    return goTop ? 'Top of chat' : 'Bottom of chat';
  }

  function toggleChats() {
    if (isSidebarOpen()) {
      closeSidebar();
      return 'Menu closed';
    }
    openSidebar();
    return 'Menu open';
  }

  // --- New Chat, Places, Chat/Task Slider, Plus (+ Upload & tools), Dictate (Record) ---
  const place = { status: '' };

  async function clickSidebarLink(pattern, friendlyName) {
    clearMarks();
    const root = () => sidebarRoot() || document;
    const find = () => all('a, button', root()).find((e) => pattern.test(firstLine(e)) || pattern.test(label(e)));
    let el = find();
    let openedHere = false;
    if (!el && !isSidebarOpen()) {
      await openSidebar();
      openedHere = true;
      el = await waitFor(find, 1500);
    }
    if (!el) {
      place.status = `${friendlyName} not found`;
      return place.status;
    }
    const name = firstLine(el) || label(el) || friendlyName;
    el.click();
    if (/^agent$/i.test(name)) {
      setTimeout(() => { const list = messages(); if (list.length) selectMessage(list, list.length - 1); }, 900);
    } else if (/^new chat$/i.test(name)) {
      setTimeout(() => { const b = messageBox(); if (b) { b.scrollIntoView({ block: 'center' }); b.focus(); } }, 500);
    }
    if ((openedHere || window.innerWidth < 1100) && !/^search/i.test(friendlyName)) {
      setTimeout(() => closeSidebar(), 400);
    }
    place.status = `Opened ${name}`;
    return place.status;
  }

  function runPlace(pattern, friendlyName) {
    place.status = '';
    clickSidebarLink(pattern, friendlyName);
    return sayLater(() => place.status || `Opened ${friendlyName}`);
  }

  function newChat() {
    clearMarks();
    const direct = all('a, button').find((e) => /^new chat$/i.test(firstLine(e)) || /^new chat$/i.test(label(e)) || /^gemini - new chat$/i.test(label(e)));
    if (direct) {
      direct.click();
      if (window.innerWidth < 1100 && isSidebarOpen()) setTimeout(() => closeSidebar(), 400);
      return 'New chat';
    }
    place.status = '';
    clickSidebarLink(/^new chat$/i, 'New chat');
    return sayLater(() => place.status || 'New chat');
  }

  function chatTaskButtons() {
    const chatBtn = all('button, [role="tab"], [role="radio"]').find((e) => /^chat$/i.test(textOf(e)));
    const taskBtn = all('button, [role="tab"], [role="radio"]').find((e) => /^task$/i.test(textOf(e)));
    return { chatBtn, taskBtn };
  }

  function isButtonSelected(el) {
    if (!el) return false;
    return el.getAttribute('aria-pressed') === 'true'
      || el.getAttribute('aria-selected') === 'true'
      || el.getAttribute('aria-checked') === 'true'
      || /\b(selected|active)\b/i.test(el.className || '');
  }

  function toggleChatTask() {
    const { chatBtn, taskBtn } = chatTaskButtons();
    if (chatBtn && taskBtn) {
      if (isButtonSelected(taskBtn)) {
        chatBtn.click();
        return 'Chat mode';
      }
      taskBtn.click();
      return 'Task mode';
    }
    const agent = all('a, button').find((e) => /^agent$/i.test(firstLine(e)));
    if (agent) { agent.click(); return 'Opened Agent'; }
    return 'Chat and Task slider not visible. Open New chat first.';
  }

  function uploadToolsButton() {
    return all('button[aria-label="Upload & tools"], button[aria-label="Open input menu to select upload types"], button[aria-label*="Upload" i], button[aria-label*="tools" i], button[aria-label*="Add files" i]')[0] || null;
  }

  function openUploadTools() {
    const btn = uploadToolsButton();
    if (!btn) return 'Tools button not found';
    const wasOpen = !!openMenu();
    btn.click();
    return wasOpen ? 'Upload and tools closed' : 'Upload and tools open. Press Next item or Next option.';
  }

  function dictateButton() {
    return all('button[aria-label^="Dictate"], button[aria-label*="Microphone" i], button[aria-label*="Use microphone" i], button[aria-label*="Stop dictating" i]')[0] || null;
  }

  function toggleDictate() {
    const btn = dictateButton();
    if (!btn) return 'Record button not found';
    const wasStop = /stop/i.test(label(btn));
    if (wasStop) {
      btn.click();
      return 'Stopped recording';
    }
    // Brief delay before opening mic so headphone cue finishes without bleeding into dictation.
    // Grid 3 speaks "Recording" after its 1s Wait + NextElement, so give it 2.2s there.
    setTimeout(() => btn.click(), isGrid3Headphone() ? 2200 : 1200);
    return 'Recording';
  }

  // --- Controls, Menus, Dialogs, and Items (More Tools) ---
  const CONTROL = 'button, [role="button"], a[href], input[type="radio"], input[type="checkbox"], [role="switch"], [role="checkbox"], ' +
    '[role="radio"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="combobox"]:not(input), select';
  const isDropdown = (el) => el.matches('select, [role="combobox"]:not(input), [aria-haspopup="listbox"]');
  const isToggle = (el) => el.matches('input, [role="switch"], [role="checkbox"], [role="radio"], [role="menuitemcheckbox"], [role="menuitemradio"]');
  const HIDE_APP = /\b(get app|get the gemini app|download app|download the gemini app)\b/i;

  function controlName(el) {
    const aria = clean(el.getAttribute('aria-label') || '');
    if (el.matches('select, [role="combobox"]')) {
      const name = aria || clean(el.labels?.[0]?.childNodes[0]?.textContent), value = clean(el.matches('select') ? el.selectedOptions[0]?.text : el.innerText);
      return [name, value !== name && value, 'dropdown'].filter(Boolean).join(', ');
    }
    const full = textOf(el);
    let text = (full && full.length > aria.length) ? full : (aria || full);
    if (el.matches('input') || !text) {
      const holder = el.labels?.[0] || el.closest('label') || el.parentElement;
      text = aria || clean((holder?.innerText || '').split('\n').slice(0, 2).join('. '));
    }
    const on = el.matches('input') ? el.checked : el.getAttribute('aria-checked');
    if (isToggle(el)) return `${text}, ${on === true || on === 'true' ? 'on' : 'off'}`;
    if (isButtonSelected(el)) return `${text}, selected`;
    return text;
  }

  function controls(root, test = visible) {
    const found = [...root.querySelectorAll(CONTROL)].filter((e) => {
      if (e.closest('#grid3-headphone') || !test(e)) return false;
      const n = controlName(e);
      if (!n || /^close( panel| dialog)?$/i.test(n) || HIDE_APP.test(n)) return false;
      return true;
    });
    return found.filter((e) => !found.some((o) => o !== e && o.contains(e) && controlName(o) === controlName(e)));
  }

  // Presses a control and gives the words to say. A plain select moves to its next entry (Muse does the same);
  // other dropdowns open, and their entries become the options.
  function pressControl(el, name) {
    // A text box on a draft: put the cursor in it. The next Type press keeps it there (Home/Focus_Message_Input).
    if (el.matches('input:not([type="radio"]):not([type="checkbox"]), textarea')) {
      field.chosen = el;
      el.scrollIntoView({ block: 'center' });
      el.focus();
      return `${name}. Press Type to change it.`;
    }
    if (el.matches('select')) {
      const usable = [...el.options].filter((o) => !o.disabled);
      const to = usable[(usable.indexOf(el.selectedOptions[0]) + 1) % usable.length];
      if (!to) return name;
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, to.value);
      for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
      return controlName(el);
    }
    if (isDropdown(el)) {
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      el.click();
      return 'More choices. Press Next option.';
    }
    el.click();
    return isToggle(el) && el.isConnected ? controlName(el) : name;
  }

  // --- Prompts that wait for an answer, such as sending an email (2026-12-30) ---
  // No real Gemini prompt has been seen yet, so a prompt is found by its buttons: one that declines and any other
  // beside it, in a dialog, in the newest message or below it. The words on the other button do not matter ("Place
  // order", "Connect"): a list of them missed 7 of the 16 named prompts (tests/permission-prompts.mjs).
  const NOT_AN_ANSWER = /^(edit|view|view and edit message|show more|show less|copy|more options)$/i;
  const REPLY = /^reply( all| to all| to everyone)?$/i;
  const DECLINE = /^(cancel|don.t (send|allow)|do not (send|allow)|no|no,? thanks|deny|decline|not now|discard|reject|skip|dismiss|block|maybe later)\b/i;
  const NOT_PROMPT = 'button[aria-label="Copy prompt"], button[aria-label="Good response"], button[aria-label="More options"], ' +
    'button[aria-label="Reply to message"], [role="textbox"][aria-label*="prompt" i], [contenteditable="true"][aria-label*="prompt" i], ' +
    '[contenteditable="true"][aria-label*="Ask Gemini" i], textarea[aria-label*="prompt" i], textarea[aria-label*="Ask Gemini" i]';

  const pushes = (root) => all('button, [role="button"]', root).filter((b) => !b.disabled && !isToggle(b) && !isDropdown(b)
    && !b.closest('#grid3-headphone') && !NOT_AN_ANSWER.test(textOf(b)) && !/^close/i.test(label(b)));

  // The smallest box that holds a declining button and another button to answer with, or null.
  function answerRow(no) {
    let box = no.parentElement;
    while (box && box !== document.body && !pushes(box).some((b) => b !== no && !no.contains(b))) box = box.parentElement;
    return box === document.body ? null : box;
  }

  function promptBox() {
    const newest = messages().pop();
    if (!newest) return null;
    const side = sidebarRoot();
    const outside = (box) => !box || box === newest || box.contains(newest) || box.matches('main, body, message-content') || !!box.querySelector(NOT_PROMPT);
    const declines = pushes(document).filter((b) => DECLINE.test(textOf(b)) && !side?.contains(b)
      && (newest.contains(b) || (newest.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)));
    for (const no of declines.reverse()) {
      let box = answerRow(no);
      if (outside(box)) continue;
      // Take in the rest of the prompt, such as its recipients, but not the whole message or its text block.
      while (!outside(box.parentElement)) box = box.parentElement;
      return box;
    }
    return null;
  }

  // Gemini's email draft (read on the signed-in page 2026-12-30): an action-card in the newest message, with no button
  // that declines. Send via Gmail and More send options sit in gem-button, beside Copy. The recipient, subject and
  // message are text boxes. Undo and Redo are disabled until something changes, and are left out while they are.
  const FIELD = 'input:not([type="radio"]):not([type="checkbox"]), textarea';
  const field = { chosen: null };
  function draftCard() {
    const newest = messages().pop();
    return newest ? all('action-card', newest).pop() || null : null;
  }

  function cardEntries(card) {
    const found = [...card.querySelectorAll(`${CONTROL}, ${FIELD}`)].filter((el) => visible(el) && !el.disabled && !el.matches('a[href]'));
    const name = (el) => (el.matches(FIELD) ? [clean(el.getAttribute('aria-label') || el.placeholder), clean(el.value).slice(0, 200) || 'empty', 'text box'].filter(Boolean).join(', ') : controlName(el));
    const answers = found.filter((el) => el.matches('button') && el.closest('gem-button') && !NOT_AN_ANSWER.test(textOf(el)));
    const fields = found.filter((el) => el.matches(FIELD));
    return [...answers, ...fields, ...found.filter((el) => !answers.includes(el) && !fields.includes(el))].map((el) => ({ el, name: name(el) }));
  }

  // The buttons that answer the prompt first, then its other controls. Reply and Reply all count as answers only
  // when nothing else goes ahead.
  function answersFirst(list) {
    const no = list.filter((el) => DECLINE.test(textOf(el)) && el.matches('button, [role="button"]')).pop();
    const row = no && answerRow(no);
    if (!row) return list;
    const beside = pushes(row).filter((el) => list.includes(el));
    const goes = beside.some((el) => el !== no && !REPLY.test(textOf(el)));
    const answers = beside.filter((el) => !goes || !REPLY.test(textOf(el)));
    return [...answers, ...list.filter((el) => !answers.includes(el))];
  }

  const item = { name: '' };

  function items() {
    const menu = openMenu();
    if (menu) return controls(menu);
    const dialog = openDialog();
    if (dialog) return controls(dialog);
    const msg = currentMessage();
    const msgCtls = msg ? controls(msg) : [];
    const pageCtls = controls(document.body).filter((e) => !msgCtls.includes(e));
    return [...msgCtls, ...pageCtls];
  }

  function readable(el) {
    const buttons = el.matches('button') ? [] : [...el.querySelectorAll('button')].map((b) => clean(b.innerText || ''));
    return (el.innerText || label(el)).split('\n').map(clean).filter((line) => line && !buttons.includes(line)).join('. ').slice(0, 1500);
  }

  const outlinedItem = () => items().find((e) => e.classList.contains(ITEM_MARK));
  const itemName = (el) => (el.matches(CONTROL) ? controlName(el) : firstLine(el)) || 'No name';

  function clearItems() {
    document.querySelectorAll('.' + ITEM_MARK).forEach((e) => e.classList.remove(ITEM_MARK));
    item.name = '';
  }

  function moveItem(step) {
    focus.kind = 'item';
    clearMarks(ITEM_MARK);
    const list = items();
    if (!list.length) { item.name = 'No items'; return; }
    const marked = list.findIndex((e) => e.classList.contains(ITEM_MARK));
    const next = marked < 0 ? (step > 0 ? 0 : list.length - 1) : (marked + step + list.length) % list.length;
    list.forEach((e) => e.classList.remove(ITEM_MARK));
    list[next].classList.add(ITEM_MARK);
    list[next].scrollIntoView({ block: 'center' });
    item.name = itemName(list[next]);
  }

  function openItem() {
    const el = items().find((e) => e.classList.contains(ITEM_MARK));
    if (!el) return 'Nothing outlined';
    const name = itemName(el);
    const toggle = isToggle(el);
    clearItems();
    if (isDropdown(el)) return pressControl(el, name);
    if (el.matches('[aria-haspopup], [aria-expanded]')) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    el.click();
    return toggle ? sayLater(() => controlName(el)) : name;
  }

  function closeItem() {
    clearMarks();
    const menu = openMenu();
    if (menu) {
      menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      if (openMenu()) document.querySelector('.cdk-overlay-backdrop.cdk-overlay-backdrop-showing')?.click();
      return 'Closed menu';
    }
    const dialog = openDialog();
    if (dialog) {
      const close = all('button', dialog).find((b) => /^close/i.test(label(b)));
      if (close) { close.click(); return 'Closed dialog'; }
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      return 'Closed dialog';
    }
    if (isSidebarOpen() && window.innerWidth < 1100) {
      closeSidebar();
      return 'Closed menu';
    }
    (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    return 'Closed';
  }

  // --- Sign-in & Options (Up / Down / Select / Read options) ---
  const SIGN_IN = /^(sign ?in|log ?in|next|continue|try another way|use another account)( again| back in)?$/i;
  function signInButtons() {
    const onAccounts = /(^|\.)accounts\.google\.com$/.test(location.hostname);
    const list = all('button, a[href], [role="button"], [role="link"]')
      .filter((e) => SIGN_IN.test(textOf(e)) || /accounts\.google\.com/i.test(e.getAttribute('href') || ''));
    if (onAccounts) {
      // Include saved Google account picker rows so a signed-out switch user can pick their account.
      for (const row of all('[data-identifier], [data-email]')) {
        if (!list.some((o) => o === row || o.contains(row) || row.contains(o))) list.unshift(row);
      }
    }
    return list;
  }
  const isSignIn = (el) => SIGN_IN.test(textOf(el)) || /accounts\.google\.com/i.test(el.getAttribute('href') || '') || el.matches('[data-identifier], [data-email]');
  const SIGN_IN_DELAY = 1500;

  function pressSignIn(el) {
    const text = textOf(el) || 'Sign in';
    setTimeout(() => {
      el.click();
      const box = all('input[type="email"], input[name="identifier"], input[type="password"]')[0];
      if (box) { box.scrollIntoView({ block: 'center' }); box.focus(); }
    }, SIGN_IN_DELAY);
    return `${text}. Open the keyboard if you need to type.`;
  }

  function optionEntries() {
    const menu = openMenu();
    if (menu) return controls(menu).map((el) => ({ el, name: controlName(el), fromMenu: true }));

    const dialog = openDialog();
    if (dialog) return answersFirst(controls(dialog)).map((el) => ({ el, name: controlName(el), fromDialog: true }));

    const onAccounts = /(^|\.)accounts\.google\.com$/.test(location.hostname);
    const signIn = signInButtons();
    if (onAccounts || signIn.some((e) => /^sign ?in$/i.test(textOf(e)))) {
      return signIn.map((el) => ({ el, name: firstLine(el) || textOf(el) || 'Sign in', signIn: true }));
    }

    const list = [];
    const seen = new Set();
    const add = (el, nameOverride) => {
      if (!el || seen.has(el) || el.disabled || el.closest('#grid3-headphone') || !visible(el)) return;
      const name = nameOverride || controlName(el);
      if (!name || HIDE_APP.test(name)) return;
      seen.add(el);
      list.push({ el, name });
    };

    const card = draftCard();
    if (card) cardEntries(card).forEach((c) => add(c.el, c.name));
    const prompt = !card && promptBox();
    if (prompt) answersFirst(controls(prompt).filter((el) => !el.matches('a[href]'))).forEach((el) => add(el));

    const msgs = messages();
    if (msgs.length) {
      const idx = selectedIndex(msgs);
      const order = idx >= 0 && idx < msgs.length - 1 ? [msgs[idx], msgs[msgs.length - 1]] : [msgs[msgs.length - 1]];
      // Navigate ONLY clickable items inside the chat message (links & action buttons, never message toolbars).
      // Check the selected message first; if it has none, fall back to the newest message.
      for (const target of order) {
        for (const b of all('a[href], button, [role="button"], [role="link"]', target)) {
          const lbl = clean(b.getAttribute('aria-label') || '');
          const title = clean(b.getAttribute('title') || '');
          const txt = textOf(b);
          if (TOOLBAR_LABELS.has(lbl) || TOOLBAR_LABELS.has(txt) || TOOLBAR_RE.test(lbl) || TOOLBAR_RE.test(txt)) continue;
          // Skip bare numeric citation/footnote badges like "1", "2", "[1]" so Read options never says "1, 1. 2, 2."
          // Always prefer the fullest visible option text (all lines) over a short aria-label so Read options reads the whole option.
          const bareNum = /^\[?\d+\]?$/;
          const candidates = [txt, lbl, title].filter((s) => s && !bareNum.test(s));
          const best = candidates.sort((a, c) => c.length - a.length)[0] || '';
          if (!best) continue;
          add(b, best);
        }
        if (list.some((o) => target.contains(o.el))) break;
      }
    }

    return list;
  }

  const focus = { kind: '' };
  const option = { name: '' };

  function readOptions() {
    const list = optionEntries();
    if (!list.length) return 'No options';
    return list.map((o, i) => `${i + 1}, ${o.name}.`).join(' ');
  }

  function moveOption(step) {
    focus.kind = 'option';
    clearMarks(OPTION_MARK);
    const list = optionEntries();
    if (!list.length) { option.name = 'No options'; return option.name; }
    const marked = list.findIndex((c) => c.el.classList.contains(OPTION_MARK));
    const next = marked < 0 ? (step > 0 ? 0 : list.length - 1) : (marked + step + list.length) % list.length;
    document.querySelectorAll('.' + OPTION_MARK).forEach((e) => e.classList.remove(OPTION_MARK));
    list[next].el.classList.add(OPTION_MARK);
    list[next].el.scrollIntoView({ block: 'nearest' });
    option.name = list[next].name;
    return option.name;
  }

  function selectOutlined() {
    // Check whichever outline is actually present, prioritizing focus.kind, with safe fallbacks.
    if (focus.kind === 'chat' && chatRows().some((r) => r.classList.contains(CHAT_MARK))) return selectChat();
    if (focus.kind === 'item' && items().some((e) => e.classList.contains(ITEM_MARK))) return openItem();
    const choice = optionEntries().find((c) => c.el.classList.contains(OPTION_MARK));
    if (choice) {
      choice.el.classList.remove(OPTION_MARK);
      if (choice.signIn || isSignIn(choice.el)) return pressSignIn(choice.el);
      if (choice.el === uploadToolsButton()) {
        choice.el.click();
        return 'Upload and tools open. Press Next option.';
      }
      if (choice.el === dictateButton()) return toggleDictate();
      const said = pressControl(choice.el, choice.name);
      return said === choice.name ? `Selected ${choice.name}` : said;
    }
    if (chatRows().some((r) => r.classList.contains(CHAT_MARK))) return selectChat();
    if (items().some((e) => e.classList.contains(ITEM_MARK))) return openItem();
    return 'Nothing selected. Press Previous or Next option.';
  }

  function chooseOption(n) {
    const choice = optionEntries()[n - 1];
    if (!choice) return `No option ${n}`;
    if (choice.signIn || isSignIn(choice.el)) return pressSignIn(choice.el);
    return pressControl(choice.el, choice.name);
  }

  const COMMANDS = {
    'Home/Focus_Message_Input': () => { const b = (field.chosen?.isConnected && field.chosen) || messageBox(); field.chosen = null; if (b) { b.scrollIntoView({ block: 'center' }); b.focus(); } },
    'Home/Previous_Message': () => { const list = messages(); const i = selectedIndex(list); selectMessage(list, i < 0 ? list.length - 1 : i - 1); },
    'Home/Next_Message': () => { const list = messages(); const i = selectedIndex(list); selectMessage(list, i < 0 ? list.length - 1 : i + 1); },
    'Home/Read_Selected_Message': () => extractSpeechText(currentMessage()),
    'Home/Read_Selected_Message_Headphones': () => headphoneSay(extractSpeechText(currentMessage())),
    'Home/Preview_Selected_Message_Headphones': () => headphoneSay(summarizeMessage(currentMessage())),
    'Home/Summary_Selected_Message_Headphones': () => headphoneSay(summarizeMessage(currentMessage())),
    'Home/Center_Current_Message': () => { currentMessage()?.scrollIntoView({ block: 'center' }); },
    'Home/Jump_To_End_Of_Conversation': () => { const list = messages(); selectMessage(list, list.length - 1); },
    'Home/Chat_Top_Bottom_Headphones': () => headphoneSay(chatTopBottom()),
    'Home/Reply_To_Message': () => { messageBox()?.focus(); },
    'Home/Previous_Chat': () => moveChat(-1),
    'Home/Next_Chat': () => moveChat(1),
    'Home/Read_Selected_Chat_Name': () => chat.name,
    'Home/Read_Selected_Chat_Name_Headphones': () => (isGrid3Headphone()
      ? sayLater(() => chat.name || 'Menu opening')
      : (pendingSidebar || headphoneSay(chat.name || 'No chat'))),
    'Chats/Toggle': () => toggleChats(),
    'Chats/Toggle_Headphones': () => headphoneSay(toggleChats()),
    'Chats/Select': () => selectChat(),
    'Panel/Toggle': () => headphoneSay(toggleChatTask()),
    'Mode/Toggle_Task_Headphones': () => headphoneSay(toggleChatTask()),
    'Tools/Open_Headphones': () => headphoneSay(openUploadTools()),
    'Voice/Dictate_Headphones': () => headphoneSay(toggleDictate()),
    'Options/Read': () => readOptions(),
    'Options/Read_Headphones': () => headphoneSay(readOptions()),
    'Options/Up_Headphones': () => headphoneSay(moveOption(-1)),
    'Options/Down_Headphones': () => headphoneSay(moveOption(1)),
    'Options/Option_1': () => chooseOption(1),
    'Options/Option_2': () => chooseOption(2),
    'Options/Option_3': () => chooseOption(3),
    'Home/Select': () => selectOutlined(),
    'Home/Select_Headphones': () => { const r = selectOutlined(); return typeof r === 'string' && r ? headphoneSay(r) : r; },
    'Places/Chat': () => newChat(),
    'Places/New_Chat': () => newChat(),
    'Places/New_Chat_Headphones': () => { const r = newChat(); return typeof r === 'string' && r ? headphoneSay(r) : r; },
    'Places/Agent': () => clickSidebarLink(/^agent$/i, 'Agent'),
    'Places/Agent_Headphones': () => runPlace(/^agent$/i, 'Agent'),
    'Places/Search': () => clickSidebarLink(/^search(\s+chats)?$/i, 'Search'),
    'Places/Search_Headphones': () => runPlace(/^search(\s+chats)?$/i, 'Search'),
    'Places/Library': () => clickSidebarLink(/^library$/i, 'Library'),
    'Places/Library_Headphones': () => runPlace(/^library$/i, 'Library'),
    'Places/Images': () => clickSidebarLink(/^images$/i, 'Images'),
    'Places/Images_Headphones': () => runPlace(/^images$/i, 'Images'),
    'Places/Scheduled': () => clickSidebarLink(/^scheduled\b/i, 'Scheduled'),
    'Places/Scheduled_Headphones': () => runPlace(/^scheduled\b/i, 'Scheduled'),
    'Places/Customize': () => clickSidebarLink(/^(customize|gems)\b/i, 'Customize'),
    'Places/Customize_Headphones': () => runPlace(/^(customize|gems)\b/i, 'Customize'),
    'Places/Settings': () => clickSidebarLink(/^settings\b/i, 'Settings'),
    'Places/Settings_Headphones': () => runPlace(/^settings\b/i, 'Settings'),
    'Items/Previous': () => moveItem(-1),
    'Items/Next': () => moveItem(1),
    'Items/Read': () => item.name || 'Nothing outlined',
    'Items/Read_Headphones': () => headphoneSay(item.name || 'Nothing outlined'),
    'Items/Read_All': () => { const el = outlinedItem(); return el ? readable(el) : 'Nothing outlined'; },
    'Items/Read_All_Headphones': () => { const el = outlinedItem(); return headphoneSay(el ? readable(el) : 'Nothing outlined'); },
    'Items/Open': () => openItem(),
    'Items/Open_Headphones': () => { const r = openItem(); return typeof r === 'string' && r ? headphoneSay(r) : r; },
    'Items/Close': () => closeItem(),
    'Items/Close_Headphones': () => headphoneSay(closeItem()),
    'Search/Leave': () => {
      const d = openDialog();
      if (!d) return;
      const box = all('input, textarea, [role="searchbox"], [contenteditable="true"]', d)[0];
      const val = clean(box ? (box.value ?? box.textContent ?? '') : '');
      if (!val) closeItem();
    },
  };

  const root = (window.GridCommands = window.GridCommands || {});
  for (const [path, run] of Object.entries(COMMANDS)) {
    const parts = ['Gemini', ...path.split('/')];
    let node = root;
    for (const part of parts.slice(0, -1)) node = node[part] = node[part] || {};
    node[parts[parts.length - 1]] = () => { try { return run(); } catch (e) { return 'Gemini command failed'; } };
  }

  if (!window.__grid3GeminiMessageClick) {
    window.__grid3GeminiMessageClick = true;
    document.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      const list = messages();
      const i = list.findIndex((m) => m.contains(e.target));
      if (i < 0) return;
      list.forEach((m) => m.classList.remove(SELECTED));
      list[i].classList.add(SELECTED);
    }, true);
  }

  window.grid3Alert?.watch({
    text: 'New message from Gemini',
    newest: () => {
      const replies = messages().filter((m) => isAssistant(m) && m.querySelector('button[aria-label="Good response"], button[aria-label="Copy"]'));
      return replies.length ? replies[replies.length - 1] : null;
    },
  });

  // Hide "Get app" / download buttons (debounced, textContent only) + crisp orange outlines.
  function hideAppButtons() {
    for (const el of document.querySelectorAll('button, a, [role="button"]')) {
      if (el.style.display === 'none') continue;
      const a = clean(el.getAttribute('aria-label') || '');
      const t = clean(el.textContent || '');
      if (HIDE_APP.test(a) || (t.length > 0 && t.length <= 120 && HIDE_APP.test(t))) {
        el.style.setProperty('display', 'none', 'important');
      }
    }
  }
  hideAppButtons();
  if (!window.__grid3GeminiAppObserver && document.documentElement) {
    let hideTimer = 0;
    window.__grid3GeminiAppObserver = new MutationObserver(() => {
      if (hideTimer) return;
      hideTimer = setTimeout(() => { hideTimer = 0; hideAppButtons(); }, 250);
    });
    window.__grid3GeminiAppObserver.observe(document.documentElement, { childList: true, subtree: true });
  }
  const css = `
    button[aria-label="Get app" i], a[aria-label="Get app" i], [role="button"][aria-label="Get app" i],
    button[aria-label="Get the Gemini app" i], a[aria-label="Get the Gemini app" i],
    button[aria-label="Download app" i], a[aria-label="Download app" i] { display: none !important; }
    .${SELECTED},.${ITEM_MARK},.${OPTION_MARK}{outline:6px solid #ff8c00!important;outline-offset:3px!important;border-radius:12px}
    .${CHAT_MARK}{outline:4px solid #ff8c00!important;outline-offset:-3px!important;border-radius:8px}
  `;
  if (!document.getElementById('grid3-gemini-style')) {
    const addStyle = () => {
      if (document.getElementById('grid3-gemini-style')) return;
      const s = document.createElement('style');
      s.id = 'grid3-gemini-style';
      s.textContent = css;
      document.head.appendChild(s);
    };
    if (document.head) addStyle(); else document.addEventListener('DOMContentLoaded', addStyle);
  }
})();
