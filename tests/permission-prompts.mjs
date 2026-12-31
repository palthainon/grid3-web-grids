// The permission prompts every agent grid is tested against, by name (operator, 2026-12-30). An agent site shows one
// before it acts for the user. test-site-scripts.mjs runs each one on every agent site and prints its name.
// Add a prompt here when a site shows a new kind. `seen` says where the real one was read; the rest are made up from
// what agents can do, so their wording is a guess until someone sees them.
// go: the buttons that go ahead, no: the button that declines, extra: other controls on the prompt, names: their words.
const radios = (...names) => ({ html: names.map((n) => `<label><input type="radio" name="pick">${n}</label>`).join(''), names: names.map((n) => `${n}, off`) });
const button = (name) => ({ html: `<button>${name}</button>`, names: [name] });
const dropdown = (name, ...entries) => ({ html: `<select aria-label="${name}">${entries.map((e) => `<option>${e}</option>`).join('')}</select>`, names: [`${name}, ${entries[0]}, dropdown`] });
const drawn = (name, value) => ({ html: `<div role="combobox" tabindex="0" aria-label="${name}" aria-expanded="false">${value}</div>`, names: [`${name}, ${value}, dropdown`] });
const checkbox = (name) => ({ html: `<label><input type="checkbox">${name}</label>`, names: [`${name}, off`] });

export const PROMPTS = [
  { name: 'Send an email', go: ['Send', 'Always allow for this recipient'], no: "Don't send", extra: button('View and edit message'), seen: 'Muse, 2026-11-12; Gemini draws an email draft card instead, 2026-12-30 (gemini-prompts test)' },
  { name: 'Reply to an email', go: ['Send'], no: "Don't send", extra: button('Edit') },
  { name: 'Reply all', go: ['Send'], no: 'Cancel', extra: radios('Reply', 'Reply all') },
  { name: 'Reply all as the main button', go: ['Reply all'], no: 'Cancel' },
  { name: 'Forward an email', go: ['Forward'], no: 'Cancel', extra: dropdown('To', 'Pat', 'Sam') },
  { name: 'Send a text or chat message', go: ['Send message'], no: "Don't send", extra: drawn('Send with', 'Messages') },
  { name: 'Create a calendar event', go: ['Create event'], no: 'Cancel', extra: checkbox('Invite guests') },
  { name: 'Change a calendar event', go: ['Update'], no: 'Discard', extra: radios('This event', 'All events') },
  { name: 'Delete something', go: ['Delete'], no: 'Cancel' },
  { name: 'Share a file', go: ['Share'], no: 'Cancel', extra: dropdown('Access', 'Viewer', 'Editor') },
  { name: 'Post in public', go: ['Post'], no: 'Discard', extra: button('Edit') },
  { name: 'Buy or pay', go: ['Place order'], no: 'Cancel', extra: dropdown('Pay with', 'Card one', 'Card two') },
  { name: 'Connect an account', go: ['Connect'], no: 'Not now' },
  { name: 'Use a tool or app', go: ['Allow once', 'Always allow'], no: 'Deny' },
  { name: 'Control the browser or computer', go: ['Allow'], no: "Don't allow", extra: checkbox('Remember my choice') },
  { name: 'Run a scheduled task', go: ['Turn on'], no: 'Not now', extra: drawn('Repeat', 'Daily') },
];

// How each agent site draws a prompt on its mock page. A new agent site (template messaging) must be added here:
// test-site-scripts.mjs fails while one is missing.
export const AGENT_SITES = {
  muse: {
    url: 'https://muse.ai/', mock: 'muse-chat-mock.html', script: 'Muse', places: ['card'],
    show: (page, p) => page.evaluate(([go, no, html]) => {
      window.addApproval({ primary: go[0], deny: [...go.slice(1), no], preview: html });
    }, [p.go, p.no, p.extra?.html || '']),
  },
  gemini: {
    url: 'https://gemini.google.com/app', mock: 'gemini-chat-mock.html', script: 'Gemini', places: ['dialog', 'message', 'below'],
    show: (page, p, place) => page.evaluate(([go, no, html, where]) => {
      const d = document.createElement('div');
      d.innerHTML = `<div>${html}</div><div>${[...go, no].map((b) => `<button>${b}</button>`).join('')}</div>`;
      const newest = document.getElementById('m2');
      if (where === 'dialog') { d.setAttribute('role', 'dialog'); document.body.append(d); } else if (where === 'message') newest.append(d); else newest.after(d);
    }, [p.go, p.no, p.extra?.html || '', place]),
  },
};
