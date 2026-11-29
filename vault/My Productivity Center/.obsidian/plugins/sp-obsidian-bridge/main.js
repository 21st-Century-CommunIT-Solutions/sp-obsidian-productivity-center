/*
 * SP+Obsidian Bridge — connects this Obsidian vault to the Super Productivity desktop app.
 * Part of the SP+Obsidian Productivity Center by 21st Century CommunIT Solutions (MIT licence).
 * Based on SP Bridge 1.3.2, written for the 21CCS Command Center. Plain JavaScript, no build step.
 *
 * What it does
 *   1. Sends checkbox lines from a project/client note to Super Productivity (SP),
 *      already filed under the right SP project (= client) and SP tag (= project).
 *      It writes the same hidden marker FlowTask uses (%%sp-id:ID%%), so FlowTask
 *      keeps the checkbox and the SP task in sync afterwards.
 *   2. Starts / stops SP time tracking from Obsidian with one hotkey.
 *   3. Writes an automatic "Work Log" of everything you tracked or finished in SP
 *      into each day's daily note (and the total into the note's properties).
 *   4. Adds timestamped entries to a note's "Ops Log" section.
 *   5. Shows the task SP is currently tracking in Obsidian's status bar.
 *   6. Runs a setup check that lists anything missing on either side.
 *
 * It talks to SP only through SP's official Local REST API on 127.0.0.1:3876,
 * using Obsidian's requestUrl() (SP rejects browser fetch() calls that carry an
 * Origin header, so fetch() cannot be used from inside Obsidian).
 */
'use strict';

const obsidian = require('obsidian');
const {
  Plugin, PluginSettingTab, Setting, Notice, requestUrl, FuzzySuggestModal,
  MarkdownView, TFile, Menu, normalizePath,
} = obsidian;
const moment = obsidian.moment || window.moment;

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const DEFAULT_SETTINGS = {
  baseUrl: 'http://127.0.0.1:3876',
  token: '',
  useFlowTaskToken: true,
  followDailyNotesSettings: true,
  dailyFolder: '30 Daily',
  dailyFormat: 'YYYY-MM-DD',
  dailyTemplate: '90 System/Templates/Daily.md',
  autoLog: true,
  logIntervalMinutes: 15,
  backfillDays: 3,
  createDailyIfMissing: true,
  statusBar: true,
  statusPollSeconds: 20,
  linkBackFlowTaskNotes: true,
  opsLogHeading: 'Ops Log',
  workLogHeading: '⏱ Work Log',
  timestampFormat: 'YYYY-MM-DD HH:mm:ss',
  importTag: 'sp',
  exchangeEnabled: true,
  exchangeFolder: '90 System/Exchange',
  exchangePollSeconds: 15,
  sessionsFolder: '70 Sessions',
  sessionTaskPrefix: '🤖 Claude session — ',
  briefsEnabled: true,
  briefsFolder: '90 System/Briefs',
};

const FLOWTASK_ID = 'flowtask-super-productivity';
const VAULT_TIME_NOTE = 'This Super Productivity version cannot log time on a specific day, so SP+Obsidian Bridge raised the task\'s total time in SP and keeps the per-day minutes itself (they appear in the Work Log on the right days).';
const BLOCK_BEGIN = '%% sp-obsidian-bridge:begin (generated from Super Productivity, replaced on every refresh) %%';
const BLOCK_END = '%% sp-obsidian-bridge:end %%';
const BLOCK_BEGIN_RE = /^%%\s*sp-obsidian-bridge:begin.*%%\s*$/;
const BLOCK_END_RE = /^%%\s*sp-obsidian-bridge:end\s*%%\s*$/;
const MARKER_RE = /(?:<!--\s*sp-id:|%%\s*sp-id:)([\w-]+)(?:\s*-->|%%)/i;
const CHECKBOX_RE = /^(\s*)([-*+])\s+\[([^\]])\]\s+(.*)$/;
const DUE_RE = /(?:\u{1F4C5}|\u{1F4C6}|\u{23F3})\s*(\d{4}-\d{2}-\d{2})/u;

/* ------------------------------------------------------------------ */
/* Pure helpers (no Obsidian objects) — unit-tested outside Obsidian   */
/* ------------------------------------------------------------------ */

function lower(s) { return String(s == null ? '' : s).trim().toLowerCase(); }

function fmtMinutes(min) {
  const m = Math.round(min);
  if (m < 60) return m + 'm';
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? h + 'h ' + r + 'm' : h + 'h';
}

/** Parse a checkbox line. Returns null when the line is not a checkbox. */
function parseCheckbox(line) {
  const m = String(line).match(CHECKBOX_RE);
  if (!m) return null;
  const marker = line.match(MARKER_RE);
  return {
    indent: m[1].replace(/\t/g, '    ').length,
    bullet: m[2],
    status: m[3],
    checked: m[3] !== ' ',
    text: m[4],
    spId: marker ? marker[1] : null,
  };
}

/**
 * Turn the text of a checkbox into a clean SP task title.
 * Removes markers, Tasks-plugin emoji fields, inline fields, #tags and
 * FlowTask's +Project / %tag tokens; keeps link text readable.
 */
function cleanTitle(text) {
  let t = String(text);
  t = t.replace(/%%[^%]*%%/g, ' ');                       // hidden comments / markers
  t = t.replace(/<!--.*?-->/g, ' ');
  t = t.replace(/[\u{1F4C5}\u{1F4C6}\u{23F3}\u{1F6EB}\u{2795}\u{2705}\u{274C}]️?\s*\d{4}-\d{2}-\d{2}/gu, ' ');
  t = t.replace(/[\u{1F53A}\u{23EB}\u{1F53C}\u{1F53D}\u{23EC}]️?/gu, ' '); // Tasks priority emoji
  t = t.replace(/\u{1F501}️?[^\u{1F4C5}\u{23F3}#%]*/gu, ' ');              // Tasks recurrence text
  t = t.replace(/[\[(][\w-]+::[^\])]*[\])]/g, ' ');       // Dataview inline fields
  t = t.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2');    // [[target|alias]] -> alias
  t = t.replace(/\[\[([^\]]+)\]\]/g, '$1');               // [[target]] -> target
  t = t.replace(/(^|\s)[+%][^\s+%#@]+/g, ' ');            // FlowTask +Project / %tag tokens
  t = t.replace(/(^|\s)#[^\s#]+/g, (all, sp) => sp + ' '); // remove #tags (#sp etc. are Obsidian-side tags)
  return t.replace(/\s{2,}/g, ' ').trim();
}

/** true when version a >= b (dotted numbers, e.g. 1.1.1). */
function versionAtLeast(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; }
  return true;
}

/** YAML-quoted string. */
function yq(v) { return JSON.stringify(String(v == null ? '' : v)); }

/** "2026-10-21=82, 2026-10-22=38" <-> { '2026-10-21': 82, ... } */
function parseDayMinutes(v) {
  const out = {};
  for (const [, d, n] of String(v || '').matchAll(/(\d{4}-\d{2}-\d{2})\s*[=:]\s*(\d+)/g)) out[d] = Number(n);
  return out;
}
function formatDayMinutes(o) { return Object.keys(o).sort().map((d) => d + '=' + o[d]).join(', '); }

/** Text as Markdown quote lines. */
function quoteLines(text) { return String(text || '').split(/\r?\n/).map((l) => (l ? '> ' + l : '>')); }
/** Short stable fingerprint of a string (FNV-1a, 32-bit, base36). */
function strHash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }

/** Index range [start, end) of a "## <name>" section body (heading matched with or without a leading emoji). */
function sectionRange(lines, name) {
  const want = lower(name);
  const start = lines.findIndex((l) => /^##\s/.test(l) && lower(l.replace(/^##\s+/, '').replace(/^[^\w(]+/u, '')) === want);
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) if (/^#{1,2}\s/.test(lines[i])) { end = i; break; }
  return [start, end];
}

/** Append lines at the end of a section (skipping lines already there unless allowDup); creates the section if missing. */
function appendToSection(content, name, add, allowDup) {
  if (!add || !add.length) return content;
  const lines = content.split('\n');
  const r = sectionRange(lines, name);
  if (!r) return content.replace(/\s*$/, '') + '\n\n## ' + name + '\n' + add.join('\n') + '\n';
  let end = r[1];
  while (end - 1 > r[0] && lines[end - 1].trim() === '') end--;
  const have = new Set(lines.slice(r[0] + 1, end).map((l) => l.trim()));
  const fresh = allowDup ? add : add.filter((l) => !l.trim() || !have.has(l.trim()));
  if (!fresh.some((l) => l.trim())) return content;
  lines.splice(end, 0, ...fresh);
  return lines.join('\n');
}

/** Replace lines matching any pattern inside a section with the given lines (inserted at the first match, or the section top). */
function replaceLines(content, name, patterns, repl) {
  const lines = content.split('\n');
  const r = sectionRange(lines, name);
  if (!r) return content;
  let at = -1;
  for (let i = r[1] - 1; i > r[0]; i--) if (patterns.some((re) => re.test(lines[i]))) { lines.splice(i, 1); at = i; }
  lines.splice(at < 0 ? r[0] + 1 : at, 0, ...repl);
  return lines.join('\n');
}

/** Append lines to the end of the callout that starts with the given marker. */
function appendToCallout(content, marker, add) {
  const lines = content.split('\n');
  const i = lines.findIndex((l) => l.startsWith('> ' + marker));
  if (i < 0) return content;
  let j = i + 1;
  while (j < lines.length && lines[j].startsWith('>')) j++;
  lines.splice(j, 0, ...add);
  return lines.join('\n');
}

/** Local calendar day (YYYY-MM-DD) for a JS timestamp. */
function dayOf(ts) { return moment(ts).format('YYYY-MM-DD'); }

/**
 * Build the work-log entries for one day from SP data.
 * index = { clientsBySpProject: Map(lower title -> {path, name}), projectsBySpTag: Map(lower tag -> {path, name, clientPath, clientName}) }
 */
function buildWorkEntries(day, tasks, spProjects, spTags, index) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const projTitle = new Map(spProjects.map((p) => [p.id, p.title || p.name || p.id]));
  const tagTitle = new Map(spTags.map((t) => [t.id, t.title || t.name || t.id]));
  const entries = [];
  for (const t of tasks) {
    if (t.subTaskIds && t.subTaskIds.length) continue;          // parents = sum of children; count leaves only
    const ms = (t.timeSpentOnDay && t.timeSpentOnDay[day]) || 0;
    const doneToday = !!t.isDone && t.doneOn && dayOf(t.doneOn) === day;
    if (ms <= 0 && !doneToday) continue;
    const parent = t.parentId ? byId.get(t.parentId) : null;
    const tagIds = [].concat((parent && parent.tagIds) || [], t.tagIds || []);
    const tagNames = tagIds.map((id) => tagTitle.get(id)).filter(Boolean)
      .filter((n) => lower(n) !== 'today');
    const spProject = projTitle.get(t.projectId || (parent && parent.projectId)) || '';
    let project = null;
    for (const n of tagNames) { if (index.projectsBySpTag.has(lower(n))) { project = index.projectsBySpTag.get(lower(n)); break; } }
    let client = index.clientsBySpProject.get(lower(spProject)) || null;
    if (!client && project && project.clientPath) client = { path: project.clientPath, name: project.clientName };
    entries.push({
      id: t.id,
      title: (parent ? parent.title + ' › ' : '') + t.title,
      minutes: Math.round(ms / 60000),
      done: doneToday,
      spProject,
      spTag: tagNames[0] || '',
      client,
      project,
    });
  }
  entries.sort((a, b) =>
    lower(a.client ? a.client.name : a.spProject).localeCompare(lower(b.client ? b.client.name : b.spProject)) ||
    lower(a.project ? a.project.name : a.spTag).localeCompare(lower(b.project ? b.project.name : b.spTag)) ||
    b.minutes - a.minutes);
  return entries;
}

function safeText(s) {
  return String(s).replace(/::/g, ':').replace(/\[\[/g, '[').replace(/\]\]/g, ']').replace(/\r?\n/g, ' ').trim();
}

/** Link by note name (not folder path) so it keeps working if the note is moved; names are unique in this vault. */
function linkTo(path, name) {
  const target = String(path).split('/').pop().replace(/\.md$/i, '');
  const display = String(name).replace(/[|\]]/g, '');
  return display && display !== target ? '[[' + target + '|' + display + ']]' : '[[' + target + ']]';
}

/** Render the generated block (without BEGIN/END lines). */
function renderWorkLog(entries, updatedAt) {
  const total = entries.reduce((s, e) => s + e.minutes, 0);
  const done = entries.filter((e) => e.done).length;
  const lines = [];
  lines.push('> [!summary] ' + fmtMinutes(total) + ' tracked · ' + entries.length + ' task' + (entries.length === 1 ? '' : 's') +
    ' · ' + done + ' completed · updated ' + updatedAt);
  lines.push('');
  if (!entries.length) {
    lines.push('- Nothing tracked in Super Productivity yet today.');
    return { text: lines.join('\n'), total };
  }
  for (const e of entries) {
    const parts = [];
    if (e.client) parts.push('(client:: ' + linkTo(e.client.path, e.client.name) + ')');
    else if (e.spProject) parts.push('(sp_project:: ' + safeText(e.spProject) + ')');
    if (e.project) parts.push('(project:: ' + linkTo(e.project.path, e.project.name) + ')');
    else if (e.spTag) parts.push('(sp_tag:: ' + safeText(e.spTag) + ')');
    parts.push('(minutes:: ' + e.minutes + ') min');
    parts.push(safeText(e.title) + (e.done ? ' ✅' : ''));
    lines.push('- ' + parts.join(' · '));
  }
  return { text: lines.join('\n'), total };
}

/** Insert or replace the generated block inside note text. */
function upsertBlock(content, blockText, heading) {
  const lines = content.split('\n');
  const b = lines.findIndex((l) => BLOCK_BEGIN_RE.test(l));
  const e = b >= 0 ? lines.findIndex((l, i) => i > b && BLOCK_END_RE.test(l)) : -1;
  const block = [BLOCK_BEGIN, blockText, BLOCK_END];
  if (b >= 0 && e > b) {
    lines.splice(b, e - b + 1, ...block);
    return lines.join('\n');
  }
  const h = lines.findIndex((l) => /^#{1,6}\s/.test(l) && l.replace(/^#{1,6}\s+/, '').trim() === heading.trim());
  if (h >= 0) {
    lines.splice(h + 1, 0, ...block);
    return lines.join('\n');
  }
  const tail = content.endsWith('\n') ? '' : '\n';
  return content + tail + '\n## ' + heading + '\n' + block.join('\n') + '\n';
}

/** Where to insert an Ops Log entry: returns line index to insert at, or -1 if no heading. */
function opsLogInsertIndex(lines, headingText) {
  const want = lower(headingText);
  let h = -1, level = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s+(.*)$/);
    if (m && lower(m[2]).includes(want)) { h = i; level = m[1].length; break; }
  }
  if (h < 0) return -1;
  let end = lines.length;
  for (let i = h + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s+/);
    if (m && m[1].length <= level) { end = i; break; }
  }
  // step back over trailing blank lines so the entry sits right after the last entry
  while (end - 1 > h && lines[end - 1].trim() === '') end--;
  return end;
}

/* ------------------------------------------------------------------ */
/* SP Local REST API client                                            */
/* ------------------------------------------------------------------ */

class SpError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

class SpApi {
  constructor(plugin) { this.plugin = plugin; }

  token() {
    const s = this.plugin.settings;
    if (s.useFlowTaskToken) {
      const ft = this.plugin.app.plugins && this.plugin.app.plugins.plugins && this.plugin.app.plugins.plugins[FLOWTASK_ID];
      const t = ft && ft.settings && ft.settings.accessToken;
      if (t) return String(t).trim();
    }
    return String(s.token || '').trim();
  }

  async call(method, path, body) {
    const base = String(this.plugin.settings.baseUrl || DEFAULT_SETTINGS.baseUrl).replace(/\/+$/, '');
    const headers = { Accept: 'application/json' };
    const tok = this.token();
    if (tok) headers.Authorization = 'Bearer ' + tok;
    const opts = { url: base + path, method, headers, throw: false };
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    let res;
    try {
      res = await requestUrl(opts);
    } catch (err) {
      throw new SpError('OFFLINE', 'Super Productivity is not reachable at ' + base +
        '. Is the desktop app running with "Enable local REST API" switched on?');
    }
    let json = null;
    try { json = res.json; } catch (e) { json = null; }
    if (res.status === 401) {
      throw new SpError('UNAUTHORIZED', 'Super Productivity rejected the access token. Copy it again from SP → Settings → General → Misc Settings → Access Token.');
    }
    if (res.status >= 400 || !json || json.ok === false) {
      const msg = (json && json.error && json.error.message) || ('HTTP ' + res.status);
      throw new SpError((json && json.error && json.error.code) || ('HTTP_' + res.status), 'Super Productivity: ' + msg);
    }
    return json.data;
  }

  health() { return this.call('GET', '/health'); }
  current() { return this.call('GET', '/task-control/current'); }
  start(id) { return this.call('POST', '/tasks/' + encodeURIComponent(id) + '/start'); }
  stop() { return this.call('POST', '/task-control/stop'); }
  projects() { return this.call('GET', '/projects'); }
  tags() { return this.call('GET', '/tags'); }
  create(body) { return this.call('POST', '/tasks', body); }
  patch(id, body) { return this.call('PATCH', '/tasks/' + encodeURIComponent(id), body); }
  tasks(params) {
    const q = Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(String(v))).join('&');
    return this.call('GET', '/tasks' + (q ? '?' + q : '')).then((list) => this.plugin.overlayTime(list));
  }
}

/* ------------------------------------------------------------------ */
/* Pickers                                                             */
/* ------------------------------------------------------------------ */

class TaskPicker extends FuzzySuggestModal {
  constructor(app, items, onPick, placeholder) {
    super(app);
    this.items = items; this.onPick = onPick;
    this.setPlaceholder(placeholder || 'Pick a Super Productivity task to start tracking');
  }
  getItems() { return this.items; }
  getItemText(item) { return item.label; }
  onChooseItem(item) { this.onPick(item); }
}

/* ------------------------------------------------------------------ */
/* The plugin                                                          */
/* ------------------------------------------------------------------ */

class SpBridgePlugin extends Plugin {
  async onload() {
    await this.loadSettings();
    this.api = new SpApi(this);
    this.lastLogRun = 0;

    this.addCommand({ id: 'send-lines', name: 'Send checkbox line(s) to Super Productivity', editorCallback: (ed, view) => this.sendLines(ed, view) });
    this.addCommand({ id: 'start-tracking', name: 'Start tracking (this line, or pick a task for this note)', callback: () => this.startTracking() });
    this.addCommand({ id: 'stop-tracking', name: 'Stop tracking', callback: () => this.stopTracking() });
    this.addCommand({ id: 'refresh-work-log', name: "Update today's Work Log now", callback: () => this.refreshWorkLog({ days: 1, interactive: true }) });
    this.addCommand({ id: 'refresh-work-log-week', name: 'Rebuild Work Logs for the last 7 days', callback: () => this.refreshWorkLog({ days: 7, interactive: true }) });
    this.addCommand({ id: 'ops-log-entry', name: 'Add timestamped Ops Log entry', editorCallback: (ed, view) => this.addOpsLogEntry(ed, view) });
    this.addCommand({ id: 'setup-check', name: 'Run setup check', callback: () => this.setupCheck() });
    this.addCommand({ id: 'refresh-briefs', name: 'Refresh project briefs & weekly digest', callback: () => this.writeBriefs({ interactive: true }).catch((e) => this.report(e)) });
    this.addCommand({ id: 'claude-exchange-now', name: 'Claude exchange: process requests & refresh registry now', callback: async () => { await this.processCommands(); await this.writeRegistry(); new Notice('SP+Obsidian Bridge: Claude exchange refreshed.'); } });
    if (this.settings.exchangeEnabled) {
      this.registerInterval(window.setInterval(() => this.processCommands(), Math.max(5, this.settings.exchangePollSeconds) * 1000));
      this.registerInterval(window.setInterval(() => this.writeRegistry().catch(() => {}), 5 * 60000));
      this.registerEvent(this.app.vault.on('create', (f) => { if (f && f.path && f.path.startsWith(this.exPath('commands') + '/')) window.setTimeout(() => this.processCommands(), 1500); }));
    }

    this.addSettingTab(new SpBridgeSettingTab(this.app, this));

    if (this.settings.statusBar) {
      this.statusEl = this.addStatusBarItem();
      this.statusEl.addClass('sp-obsidian-bridge-status');
      this.statusEl.setText('SP …');
      this.statusEl.onClickEvent((evt) => this.openStatusMenu(evt));
      this.registerInterval(window.setInterval(() => this.updateStatus(), Math.max(5, this.settings.statusPollSeconds) * 1000));
    }

    if (this.settings.autoLog) {
      this.registerInterval(window.setInterval(() => this.refreshWorkLog({ days: 1, interactive: false }),
        Math.max(5, this.settings.logIntervalMinutes) * 60000));
    }

    this.app.workspace.onLayoutReady(() => {
      this.updateStatus();
      if (this.settings.exchangeEnabled) window.setTimeout(async () => { try { await this.writeRegistry(); await this.processCommands(); } catch (e) { console.warn('[SP+Obsidian Bridge]', e); } }, 4000);
      if (this.settings.autoLog) {
        // Catch up on days when Obsidian was closed (e.g. you tracked time late at night).
        window.setTimeout(() => this.refreshWorkLog({ days: Math.max(1, this.settings.backfillDays), interactive: false }), 8000);
      }
    });
  }

  async loadSettings() { this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData()); }
  async saveSettings() { await this.saveData(this.settings); }

  /* ---------- vault knowledge ---------- */

  fm(file) {
    const c = file && this.app.metadataCache.getFileCache(file);
    return (c && c.frontmatter) || {};
  }

  /** Resolve a frontmatter link value ("[[Name]]", "Name", or a list) to a TFile. */
  resolveLink(value, sourcePath) {
    if (!value) return null;
    const v = Array.isArray(value) ? value[0] : value;
    const s = String(v).replace(/^\[\[/, '').replace(/\]\]$/, '').split('|')[0].split('#')[0].trim();
    if (!s) return null;
    return this.app.metadataCache.getFirstLinkpathDest(s, sourcePath || '') || null;
  }

  buildIndex() {
    const clientsBySpProject = new Map();
    const projectsBySpTag = new Map();
    const clients = [], projects = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = this.fm(f);
      const type = lower(fm.type);
      if (type === 'client') {
        const entry = { path: f.path, name: fm.name || f.basename.replace(/^Client - /, ''), spProject: fm.sp_project || '', status: fm.status || '', claudeProject: fm.claude_project || '' };
        clients.push(entry);
        if (entry.spProject) clientsBySpProject.set(lower(entry.spProject), entry);
      }
    }
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = this.fm(f);
      if (lower(fm.type) !== 'project') continue;
      const cf = this.resolveLink(fm.client, f.path);
      const cfm = cf ? this.fm(cf) : {};
      const entry = {
        path: f.path, name: f.basename, spTag: fm.sp_tag || '',
        clientPath: cf ? cf.path : '', clientName: cf ? (cfm.name || cf.basename.replace(/^Client - /, '')) : '',
        spProject: cfm.sp_project || '',
        status: fm.status || '', billing: fm.billing || '', fee: fm.fee == null ? null : fm.fee,
        deadline: fm.deadline ? String(fm.deadline) : '', claudeProject: fm.claude_project || '',
      };
      projects.push(entry);
      if (entry.spTag) projectsBySpTag.set(lower(entry.spTag), entry);
    }
    return { clientsBySpProject, projectsBySpTag, clients, projects };
  }

  /** Work out which SP project / tag a note belongs to. */
  contextFor(file) {
    const fm = this.fm(file);
    const type = lower(fm.type);
    let spProject = '', spTag = '', label = '';
    if (type === 'client') {
      spProject = fm.sp_project || '';
      label = file.basename;
    } else {
      let projFile = type === 'project' ? file : this.resolveLink(fm.project, file.path);
      const pfm = projFile ? this.fm(projFile) : {};
      spTag = pfm.sp_tag || '';
      const clientFile = this.resolveLink(pfm.client || fm.client, (projFile || file).path);
      spProject = clientFile ? (this.fm(clientFile).sp_project || '') : '';
      label = projFile ? projFile.basename : (clientFile ? clientFile.basename : '');
    }
    return { spProject, spTag, label };
  }

  async lookups() {
    const [projects, tags] = await Promise.all([this.api.projects(), this.api.tags()]);
    return { projects: projects || [], tags: tags || [] };
  }

  obsidianUrl(file) {
    return 'obsidian://open?vault=' + encodeURIComponent(this.app.vault.getName()) + '&file=' + encodeURIComponent(file.path.replace(/\.md$/i, ''));
  }

  report(err) {
    console.error('[SP+Obsidian Bridge]', err);
    new Notice('SP+Obsidian Bridge: ' + (err && err.message ? err.message : String(err)), 8000);
  }

  /* ---------- 1. send lines ---------- */

  async sendLines(editor, view) {
    const file = view.file;
    if (!file) return;
    const from = editor.getCursor('from').line;
    const to = editor.getCursor('to').line;
    const ctx = this.contextFor(file);
    const todo = [];
    // Walk the note from the top so we know each line's parent checkbox.
    const all = editor.getValue().split('\n');
    const stack = [];
    for (let i = 0; i <= to; i++) {
      const cb = parseCheckbox(all[i]);
      if (!cb) continue;
      while (stack.length && stack[stack.length - 1].indent >= cb.indent) stack.pop();
      const parent = stack[stack.length - 1];
      if (i >= from && !cb.spId && !cb.checked && !/(^|\s)#payment\b/i.test(cb.text)) {
        if (parent && parent.spId) {
          // FlowTask imports children of an already-linked parent automatically as subtasks.
          continue;
        }
        if (parent && todo.some((t) => t.line === parent.line)) continue; // child of a line we are sending now
        const title = cleanTitle(cb.text);
        if (title.length >= 2) {
          const due = cb.text.match(DUE_RE);
          todo.push({ line: i, title, dueDay: due ? due[1] : undefined });
        }
      }
      stack.push({ indent: cb.indent, spId: cb.spId, line: i });
    }
    if (!todo.length) { new Notice('SP+Obsidian Bridge: no unchecked, unsent checkbox lines in the selection.'); return; }

    try {
      const { projects, tags } = await this.lookups();
      const project = ctx.spProject ? projects.find((p) => lower(p.title || p.name) === lower(ctx.spProject)) : null;
      const tag = ctx.spTag ? tags.find((t) => lower(t.title || t.name) === lower(ctx.spTag)) : null;
      const warnings = [];
      if (ctx.spProject && !project) warnings.push('SP project "' + ctx.spProject + '" does not exist yet (task went to the Inbox)');
      if (ctx.spTag && !tag) warnings.push('SP tag "' + ctx.spTag + '" does not exist yet (task was not tagged)');
      const notes = '[📝 Open in Obsidian](' + this.obsidianUrl(file) + ')\n\nCreated from ' + file.path;
      const created = [];
      for (const t of todo) {
        const body = { title: t.title, notes, isIgnoreShortSyntax: true };
        if (project) body.projectId = project.id;
        if (tag) body.tagIds = [tag.id];
        if (t.dueDay) body.dueDay = t.dueDay;
        const task = await this.api.create(body);
        created.push({ line: t.line, id: task.id });
      }
      // Write all markers in one go (FlowTask then takes over the two-way sync).
      await this.app.vault.process(file, (content) => {
        const lines = content.split('\n');
        for (const c of created) {
          if (c.line < lines.length && !MARKER_RE.test(lines[c.line])) lines[c.line] = lines[c.line].replace(/\s+$/, '') + ' %%sp-id:' + c.id + '%%';
        }
        return lines.join('\n');
      });
      const where = [project ? (project.title || project.name) : 'Inbox', tag ? (tag.title || tag.name) : null].filter(Boolean).join(' / ');
      new Notice('SP+Obsidian Bridge: sent ' + created.length + ' task' + (created.length === 1 ? '' : 's') + ' → ' + where +
        (warnings.length ? '\n⚠ ' + warnings.join('\n⚠ ') : ''), warnings.length ? 10000 : 4000);
    } catch (err) { this.report(err); }
  }

  /* ---------- 2. tracking ---------- */

  async startTracking() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const file = view && view.file;
    try {
      if (view && view.editor) {
        const cb = parseCheckbox(view.editor.getLine(view.editor.getCursor().line));
        if (cb && cb.spId) {
          await this.api.start(cb.spId);
          new Notice('▶ Tracking: ' + cleanTitle(cb.text));
          this.updateStatus();
          return;
        }
      }
      const { projects, tags } = await this.lookups();
      let params = { tagId: 'TODAY' }, scope = "today's tasks";
      if (file) {
        const ctx = this.contextFor(file);
        const tag = ctx.spTag ? tags.find((t) => lower(t.title || t.name) === lower(ctx.spTag)) : null;
        const project = ctx.spProject ? projects.find((p) => lower(p.title || p.name) === lower(ctx.spProject)) : null;
        if (tag) { params = { tagId: tag.id }; scope = 'tag ' + (tag.title || tag.name); }
        else if (project) { params = { projectId: project.id }; scope = 'project ' + (project.title || project.name); }
      }
      let list = await this.api.tasks(params);
      if (params.tagId && params.tagId !== 'TODAY') {
        // subtasks carry no tags of their own — include children of tagged parents
        const all = await this.api.tasks({});
        const parentIds = new Set(list.map((t) => t.id));
        list = list.concat(all.filter((t) => t.parentId && parentIds.has(t.parentId)));
      }
      const projTitle = new Map(projects.map((p) => [p.id, p.title || p.name]));
      const byId = new Map(list.map((t) => [t.id, t]));
      const items = list.filter((t) => !t.isDone && !(t.subTaskIds && t.subTaskIds.length)).map((t) => ({
        id: t.id,
        title: t.title,
        label: (t.parentId && byId.get(t.parentId) ? byId.get(t.parentId).title + ' › ' : '') + t.title + '   —  ' + (projTitle.get(t.projectId) || 'Inbox'),
      }));
      if (!items.length) { new Notice('SP+Obsidian Bridge: no open tasks found for ' + scope + '. Send a checkbox line first, or add one in SP.'); return; }
      new TaskPicker(this.app, items, async (item) => {
        try { await this.api.start(item.id); new Notice('▶ Tracking: ' + item.title); this.updateStatus(); }
        catch (err) { this.report(err); }
      }, 'Start tracking — ' + scope).open();
    } catch (err) { this.report(err); }
  }

  async stopTracking() {
    try { await this.api.stop(); new Notice('⏸ Super Productivity tracking stopped.'); this.updateStatus(); }
    catch (err) { this.report(err); }
  }

  async updateStatus() {
    if (!this.statusEl) return;
    try {
      const t = await this.api.current();
      if (t && t.id) {
        const today = moment().format('YYYY-MM-DD');
        const ms = (t.timeSpentOnDay && t.timeSpentOnDay[today]) || 0;
        const title = String(t.title || '').length > 40 ? String(t.title).slice(0, 39) + '…' : t.title;
        this.statusEl.setText('⏱ ' + title + ' · ' + fmtMinutes(ms / 60000) + ' today');
        this.statusEl.setAttr('aria-label', 'Super Productivity is tracking: ' + t.title + '\nClick for options');
        this.statusEl.removeClass('sp-obsidian-bridge-idle', 'sp-obsidian-bridge-offline');
        this.statusEl.addClass('sp-obsidian-bridge-tracking');
      } else {
        this.statusEl.setText('⏸ SP idle');
        this.statusEl.setAttr('aria-label', 'Super Productivity is not tracking anything.\nClick for options');
        this.statusEl.removeClass('sp-obsidian-bridge-tracking', 'sp-obsidian-bridge-offline');
        this.statusEl.addClass('sp-obsidian-bridge-idle');
      }
    } catch (err) {
      this.statusEl.setText(err.code === 'UNAUTHORIZED' ? '⚠ SP token' : '○ SP offline');
      this.statusEl.setAttr('aria-label', err.message);
      this.statusEl.removeClass('sp-obsidian-bridge-tracking', 'sp-obsidian-bridge-idle');
      this.statusEl.addClass('sp-obsidian-bridge-offline');
    }
  }

  openStatusMenu(evt) {
    const menu = new Menu();
    menu.addItem((i) => i.setTitle('Start tracking…').setIcon('play').onClick(() => this.startTracking()));
    menu.addItem((i) => i.setTitle('Stop tracking').setIcon('pause').onClick(() => this.stopTracking()));
    menu.addSeparator();
    menu.addItem((i) => i.setTitle("Update today's Work Log").setIcon('refresh-cw').onClick(() => this.refreshWorkLog({ days: 1, interactive: true })));
    menu.addItem((i) => i.setTitle('Run setup check').setIcon('stethoscope').onClick(() => this.setupCheck()));
    menu.showAtMouseEvent(evt);
  }

  /* ---------- 3. work log ---------- */

  dailyConfig() {
    const s = this.settings;
    let folder = s.dailyFolder, format = s.dailyFormat, template = s.dailyTemplate;
    if (s.followDailyNotesSettings) {
      const dn = this.app.internalPlugins && this.app.internalPlugins.getPluginById && this.app.internalPlugins.getPluginById('daily-notes');
      const opt = dn && dn.instance && dn.instance.options;
      if (opt) {
        if (opt.folder !== undefined) folder = opt.folder;
        if (opt.format) format = opt.format;
        if (opt.template) template = opt.template;
      }
    }
    if (template && !/\.md$/i.test(template)) template += '.md';
    return { folder: (folder || '').replace(/^\/+|\/+$/g, ''), format: format || 'YYYY-MM-DD', template };
  }

  dailyPath(day) {
    const c = this.dailyConfig();
    const name = moment(day, 'YYYY-MM-DD').format(c.format) + '.md';
    return normalizePath(c.folder ? c.folder + '/' + name : name);
  }

  async ensureFolder(path) {
    const parts = path.split('/'); parts.pop();
    let cur = '';
    for (const p of parts) {
      cur = cur ? cur + '/' + p : p;
      if (!this.app.vault.getAbstractFileByPath(cur)) await this.app.vault.createFolder(cur);
    }
  }

  async refreshWorkLog(opts) {
    const days = (opts && opts.days) || 1;
    const interactive = !!(opts && opts.interactive);
    if (this.logRunning) return;
    this.logRunning = true;
    try {
      const [tasks, spProjects, spTags] = await Promise.all([
        this.api.tasks({ source: 'all', includeDone: true }), this.api.projects(), this.api.tags(),
      ]);
      const index = this.buildIndex();
      let written = 0, totalToday = 0;
      for (let d = 0; d < days; d++) {
        const day = moment().subtract(d, 'days').format('YYYY-MM-DD');
        const entries = buildWorkEntries(day, tasks || [], spProjects || [], spTags || [], index);
        const path = this.dailyPath(day);
        let file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) {
          if (!entries.length || !this.settings.createDailyIfMissing) continue;
          await this.ensureFolder(path);
          let initial = '---\ntype: daily\ndate: ' + day + '\n---\n';
          const tplPath = this.dailyConfig().template;
          const tpl = tplPath && this.app.vault.getAbstractFileByPath(normalizePath(tplPath));
          const templater = this.app.plugins && this.app.plugins.enabledPlugins && this.app.plugins.enabledPlugins.has('templater-obsidian');
          if (d === 0 && templater && tpl instanceof TFile) initial = await this.app.vault.read(tpl); // Templater fills it in on creation
          file = await this.app.vault.create(path, initial);
          await new Promise((r) => window.setTimeout(r, 1500)); // let Templater finish before we write
        }
        const { text, total } = renderWorkLog(entries, moment().format('HH:mm'));
        if (d === 0) totalToday = total;
        const before = await this.app.vault.read(file);
        const after = upsertBlock(before, text, this.settings.workLogHeading);
        const strip = (x) => x.replace(/ · updated \d{2}:\d{2}/g, '');
        if (strip(after) !== strip(before)) {
          await this.app.vault.process(file, (cur) => upsertBlock(cur, text, this.settings.workLogHeading));
          written++;
        }
        const fm = this.fm(file);
        if (fm.work_minutes !== total) {
          await this.app.fileManager.processFrontMatter(file, (f) => { f.work_minutes = total; if (!f.type) f.type = 'daily'; if (!f.date) f.date = day; });
        }
      }
      if (this.settings.linkBackFlowTaskNotes) await this.linkBackFlowTask(tasks || []);
      if (this.settings.exchangeEnabled) { try { await this.writeRegistry(); } catch (e) { /* ignore */ } }
      this.lastLogRun = Date.now();
      if (interactive) new Notice('SP+Obsidian Bridge: Work Log updated (' + fmtMinutes(totalToday) + ' tracked today' + (written ? '' : ', no changes') + ').');
    } catch (err) {
      if (interactive) this.report(err); else console.warn('[SP+Obsidian Bridge] background work-log refresh skipped:', err.message);
    } finally { this.logRunning = false; }
  }

  /** FlowTask writes "Created from <path>" into SP notes; turn that into a clickable Obsidian link. */
  async linkBackFlowTask(tasks) {
    for (const t of tasks) {
      if (t.isDone || typeof t.notes !== 'string') continue;
      const m = t.notes.match(/^Created from (.+\.md)\s*$/);
      if (!m) continue;
      const f = this.app.vault.getAbstractFileByPath(m[1]);
      if (!(f instanceof TFile)) continue;
      try { await this.api.patch(t.id, { notes: '[📝 Open in Obsidian](' + this.obsidianUrl(f) + ')\n\nCreated from ' + m[1] }); }
      catch (e) { console.warn('[SP+Obsidian Bridge] could not add Obsidian link to task', t.id, e.message); }
    }
  }

  /* ---------- 4. ops log ---------- */

  async addOpsLogEntry(editor, view) {
    const stamp = '**' + moment().format(this.settings.timestampFormat) + '** - ';
    let prefix = '';
    try {
      const cur = await this.api.current();
      if (cur && cur.title) prefix = '*' + safeText(cur.title) + '* — ';
    } catch (e) { /* SP not running: plain entry */ }
    const lines = editor.getValue().split('\n');
    let at = opsLogInsertIndex(lines, this.settings.opsLogHeading);
    if (at < 0) {
      const last = editor.lastLine();
      editor.replaceRange('\n\n## 🛠 ' + this.settings.opsLogHeading + '\n\n' + stamp + prefix, { line: last, ch: editor.getLine(last).length });
      const l = editor.lastLine();
      editor.setCursor({ line: l, ch: editor.getLine(l).length });
      return;
    }
    const text = stamp + prefix;
    const after = at - 1; // insert after the last non-blank line of the section (or after the heading)
    const suffix = (at < lines.length && lines[at].trim() !== '') ? '\n' : '';
    editor.replaceRange('\n\n' + text + suffix, { line: after, ch: editor.getLine(after).length });
    editor.setCursor({ line: after + 2, ch: text.length });
    editor.focus();
  }

  /* ---------- 7. Claude exchange channel ----------
   * Lets a Claude session (which runs in the cloud and can only read/write files in this vault)
   * see Super Productivity's state and ask SP to do things.
   *   90 System/Exchange/registry.json      ← written here: clients, projects, Claude-Project mapping, SP snapshot
   *   90 System/Exchange/commands/*.json    → written by Claude: actions to perform
   *   90 System/Exchange/results/<id>.json  ← written here: outcome of each command
   *   90 System/Exchange/processed/         ← finished command files are moved here
   */

  exPath(sub) {
    const root = String(this.settings.exchangeFolder || DEFAULT_SETTINGS.exchangeFolder).replace(/\/+$/, '');
    return normalizePath(sub ? root + '/' + sub : root);
  }

  async exEnsure(folder) {
    const a = this.app.vault.adapter;
    const parts = folder.split('/');
    let cur = '';
    for (const p of parts) { cur = cur ? cur + '/' + p : p; if (!(await a.exists(cur))) await a.mkdir(cur); }
  }

  exState() {
    if (!this.settings.exchangeState) this.settings.exchangeState = { done: [], keys: [], sessionTasks: {} };
    const s = this.settings.exchangeState;
    s.done = s.done || []; s.keys = s.keys || []; s.sessionTasks = s.sessionTasks || {}; s.timeOverlay = s.timeOverlay || {};
    return s;
  }

  /**
   * Per-day minutes SP+Obsidian Bridge keeps for tasks whose time could not be written to a specific day
   * (Super Productivity releases up to 19.2 have no "log time on a day" API). Added to every task
   * list we read, so the Work Log, Today panel and registry show it on the right day.
   */
  overlayTime(list) {
    const ov = (this.settings.exchangeState && this.settings.exchangeState.timeOverlay) || {};
    if (!Array.isArray(list) || !Object.keys(ov).length) return list;
    return list.map((t) => {
      const o = t && ov[t.id];
      if (!o) return t;
      const days = Object.assign({}, t.timeSpentOnDay || {});
      for (const [day, min] of Object.entries(o)) days[day] = (days[day] || 0) + min * 60000;
      return Object.assign({}, t, { timeSpentOnDay: days });
    });
  }

  /**
   * Put time on a task for one day. mode 'set' = this many minutes on that day, 'add' = add minutes.
   * Uses SP's PUT/POST /tasks/:id/time when the app has it; otherwise raises the task's total time
   * (PATCH timeSpent) and keeps the per-day minutes in SP+Obsidian Bridge (see overlayTime).
   * Returns 'sp' or 'vault' (where the per-day figure lives).
   */
  async putDayTime(id, date, minutes, mode) {
    const st = this.exState();
    const enc = encodeURIComponent(id);
    const retry = !st.noTimeRoute || Date.now() - st.noTimeRoute > 24 * 3600 * 1000; // re-probe daily (SP may have been updated)
    if (retry) {
      try {
        await this.api.call(mode === 'set' ? 'PUT' : 'POST', '/tasks/' + enc + '/time', { date, duration: minutes * 60000 });
        if (st.noTimeRoute) { delete st.noTimeRoute; await this.saveSettings(); }
        if (mode === 'set' && st.timeOverlay[id] && date in st.timeOverlay[id]) {   // SP now holds this day itself
          delete st.timeOverlay[id][date]; if (!Object.keys(st.timeOverlay[id]).length) delete st.timeOverlay[id];
          await this.saveSettings();
        }
        return 'sp';
      } catch (e) {
        if (!(e.code === 'NOT_FOUND' || /route not found/i.test(e.message))) throw e;
        st.noTimeRoute = Date.now();
      }
    }
    const task = await this.api.call('GET', '/tasks/' + enc);
    const o = st.timeOverlay[id] = st.timeOverlay[id] || {};
    const sum = () => Object.values(o).reduce((a, b) => a + b, 0);
    const before = sum();
    o[date] = mode === 'set' ? minutes : (o[date] || 0) + minutes;
    if (!o[date]) delete o[date];
    const after = sum();
    if (!Object.keys(o).length) delete st.timeOverlay[id];
    await this.api.patch(id, { timeSpent: Math.max(0, (Number(task && task.timeSpent) || 0) + (after - before) * 60000) });
    await this.saveSettings();
    return 'vault';
  }

  /** Snapshot of the vault mapping + SP state, for Claude to read at the start of a session. */
  async writeRegistry() {
    if (!this.settings.exchangeEnabled) return;
    const idx = this.buildIndex();
    const reg = {
      generated: moment().format(), vault: this.app.vault.getName(), plugin: this.manifest ? this.manifest.version : '',
      folders: { sessions: this.settings.sessionsFolder, transcripts: this.settings.sessionsFolder + '/Transcripts', assets: '50 Reference' },
      clients: idx.clients.map((c) => ({ note: c.path, name: c.name, status: c.status, sp_project: c.spProject, claude_project: c.claudeProject })),
      projects: idx.projects.map((p) => ({ note: p.path, name: p.name, client: p.clientName, client_note: p.clientPath, status: p.status,
        billing: p.billing, fee: p.fee, deadline: p.deadline, sp_tag: p.spTag, sp_project: p.spProject, claude_project: p.claudeProject })),
      claude_projects: {},
      sp: { online: false },
    };
    const briefOf = (name) => normalizePath((this.settings.briefsFolder || '90 System/Briefs') + '/' + name.replace(/[\\/:*?"<>|#^[\]]/g, ' ').trim() + '.md');
    for (const p of idx.projects) for (const n of [].concat(p.claudeProject || [])) if (n) reg.claude_projects[n] = { project_note: p.path, client_note: p.clientPath, kind: 'project', brief: this.settings.briefsEnabled ? briefOf(p.name) : '' };
    reg.weekly_digest = this.settings.briefsEnabled ? normalizePath((this.settings.briefsFolder || '90 System/Briefs') + '/Weekly Digest.md') : '';
    for (const c of idx.clients) for (const n of [].concat(c.claudeProject || [])) if (n && !reg.claude_projects[n]) reg.claude_projects[n] = { project_note: '', client_note: c.path, kind: 'client' };
    // Session notes already in the vault, so a continued / reopened session finds its own note by session_url.
    reg.sessions = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = (this.app.metadataCache.getFileCache(f) || {}).frontmatter;
      if (!fm || fm.type !== 'session') continue;
      reg.sessions.push({ note: f.path, session_url: fm.session_url || '', session_id: fm.session_id || '', claude_project: fm.claude_project || '',
        date: fm.date ? String(fm.date) : '', ended: fm.ended ? String(fm.ended) : '', status: fm.status || '', log_parts: fm.log_parts || 1 });
    }
    reg.sessions.sort((x, y) => (y.date || '').localeCompare(x.date || ''));
    reg.sessions = reg.sessions.slice(0, 500);
    try {
      const [tasks, projects, tags, current] = await Promise.all([this.api.tasks({}), this.api.projects(), this.api.tags(), this.api.current()]);
      const pT = new Map(projects.map((p) => [p.id, p.title || p.name]));
      const tT = new Map(tags.map((t) => [t.id, t.title || t.name]));
      const byId = new Map(tasks.map((t) => [t.id, t]));
      const today = moment().format('YYYY-MM-DD');
      reg.sp = {
        online: true,
        current: current && current.id ? { id: current.id, title: current.title } : null,
        projects: projects.map((p) => ({ id: p.id, title: p.title || p.name })),
        tags: tags.map((t) => ({ id: t.id, title: t.title || t.name })),
        open_tasks: tasks.filter((t) => !t.isDone).slice(0, 800).map((t) => {
          const parent = t.parentId ? byId.get(t.parentId) : null;
          const tagIds = [].concat((parent && parent.tagIds) || [], t.tagIds || []);
          return { id: t.id, title: t.title, parent: parent ? parent.title : undefined, project: pT.get(t.projectId) || '',
            tags: tagIds.map((i) => tT.get(i)).filter(Boolean), due: t.dueDay || undefined,
            today_min: Math.round(((t.timeSpentOnDay && t.timeSpentOnDay[today]) || 0) / 60000), total_min: Math.round((t.timeSpent || 0) / 60000) };
        }),
      };
    } catch (e) { reg.sp = { online: false, error: e.message }; }
    await this.exEnsure(this.exPath());
    await this.app.vault.adapter.write(this.exPath('registry.json'), JSON.stringify(reg, null, 1));
    if (this.settings.briefsEnabled && (!this.lastBriefs || Date.now() - this.lastBriefs > 15 * 60000)) {
      this.lastBriefs = Date.now();
      try { await this.writeBriefs(); } catch (e) { console.warn('[SP+Obsidian Bridge] briefs:', e); }
    }
    return reg;
  }

  /** Execute command files dropped into the exchange folder by a Claude session. */
  async processCommands() {
    if (!this.settings.exchangeEnabled || this.exRunning) return;
    this.exRunning = true;
    let didSomething = false;
    try {
      const a = this.app.vault.adapter;
      const dir = this.exPath('commands');
      if (!(await a.exists(dir))) return;
      await this.releaseHeld();
      const listing = await a.list(dir);
      const files = listing.files.filter((f) => f.endsWith('.json')).sort();
      for (const f of files) {
        let cmd;
        try { cmd = JSON.parse(await a.read(f)); }
        catch (e) { await this.exFinish(f, { id: f.split('/').pop(), ok: false, errors: ['Not valid JSON: ' + e.message] }); continue; }
        const id = String(cmd.id || f.split('/').pop().replace(/\.json$/, ''));
        const st = this.exState();
        if (st.done.includes(id)) { await this.exFinish(f, null); continue; }
        const actions = Array.isArray(cmd.actions) ? cmd.actions : [cmd];
        const out = { id, ok: true, at: moment().format(), source: cmd.source || '', results: [], errors: [] };
        let offline = false;
        for (const act of actions) {
          try { out.results.push({ action: act.action, ...(await this.runAction(act)) }); }
          catch (e) {
            if (e.code === 'OFFLINE') { offline = true; break; }
            out.ok = false; out.errors.push((act.action || '?') + ': ' + e.message);
          }
        }
        if (offline) { out.ok = false; out.pending = true; out.errors.push('Super Productivity is not running — will retry automatically.');
          await this.exEnsure(this.exPath('results')); await a.write(this.exPath('results/' + id + '.json'), JSON.stringify(out, null, 1)); continue; }
        st.done.push(id); if (st.done.length > 2000) st.done = st.done.slice(-2000);
        await this.saveSettings();
        await this.exFinish(f, out);
        didSomething = true;
        new Notice('SP+Obsidian Bridge: Claude request "' + id + '" ' + (out.ok ? 'done' : 'finished with errors') + '.');
      }
    } catch (e) { console.warn('[SP+Obsidian Bridge] exchange:', e); }
    finally { this.exRunning = false; }
    if (didSomething) { try { await this.writeRegistry(); } catch (e) { /* ignore */ } }
  }

  /**
   * Commands that need a newer SP+Obsidian Bridge wait in commands/after-update/ (older versions only read the
   * commands folder itself, so they leave these alone). Once this version is new enough they are released.
   */
  async releaseHeld() {
    const a = this.app.vault.adapter;
    const held = this.exPath('commands/after-update');
    if (!(await a.exists(held))) return;
    const mine = (this.manifest && this.manifest.version) || '0';
    for (const f of (await a.list(held)).files.filter((x) => x.endsWith('.json'))) {
      let need = '0';
      try { need = String(JSON.parse(await a.read(f)).min_plugin_version || '0'); } catch (e) { /* bad JSON: release it so it gets reported */ }
      if (versionAtLeast(mine, need)) await a.rename(f, this.exPath('commands/' + f.split('/').pop()));
    }
  }

  async exFinish(file, result) {
    const a = this.app.vault.adapter;
    if (result) { await this.exEnsure(this.exPath('results')); await a.write(this.exPath('results/' + result.id + '.json'), JSON.stringify(result, null, 1)); }
    await this.exEnsure(this.exPath('processed'));
    const target = this.exPath('processed/' + file.split('/').pop());
    if (await a.exists(target)) await a.remove(target);
    await a.rename(file, target);
  }

  noteFile(path) {
    if (!path) throw new Error('missing "note"');
    let f = this.app.vault.getAbstractFileByPath(normalizePath(path));
    if (!(f instanceof TFile)) f = this.app.metadataCache.getFirstLinkpathDest(String(path).replace(/\.md$/, '').split('/').pop(), '');
    if (!(f instanceof TFile)) throw new Error('note not found: ' + path);
    return f;
  }

  async spTarget(file) {
    const ctx = this.contextFor(file);
    const { projects, tags } = await this.lookups();
    const project = ctx.spProject ? projects.find((p) => lower(p.title || p.name) === lower(ctx.spProject)) : null;
    const tag = ctx.spTag ? tags.find((t) => lower(t.title || t.name) === lower(ctx.spTag)) : null;
    const warnings = [];
    if (ctx.spProject && !project) warnings.push('SP project "' + ctx.spProject + '" missing — task went to the Inbox');
    if (ctx.spTag && !tag) warnings.push('SP tag "' + ctx.spTag + '" missing — task not tagged');
    return { project, tag, warnings };
  }

  async runAction(act) {
    const action = String(act.action || '');
    if (action === 'refresh') { await this.writeRegistry(); return { ok: true }; }
    if (action === 'stop') { await this.api.stop(); return { ok: true }; }
    if (action === 'start_task') { await this.api.start(act.task_id); return { ok: true, task_id: act.task_id }; }
    if (action === 'complete_task') { await this.api.patch(act.task_id, { isDone: true }); return { ok: true, task_id: act.task_id }; }
    if (action === 'add_time') {
      const where = await this.putDayTime(String(act.task_id), act.date || moment().format('YYYY-MM-DD'), Math.round(Number(act.minutes) || 0), 'add');
      return { ok: true, task_id: act.task_id, warnings: where === 'vault' ? [VAULT_TIME_NOTE] : [] };
    }
    if (action === 'ops_log') return this.actOpsLog(act);
    if (action === 'create_tasks') return this.actCreateTasks(act);
    if (action === 'session_task') return this.actSessionTask(act);
    if (action === 'session_log') return this.actSessionLog(act);
    throw new Error('unknown action "' + action + '"');
  }

  async actOpsLog(act) {
    const st = this.exState();
    if (act.key && st.keys.includes(act.key)) return { skipped: 'already logged', key: act.key };
    const file = this.noteFile(act.note);
    const stamp = '**' + (act.at ? moment(act.at).format(this.settings.timestampFormat) : moment().format(this.settings.timestampFormat)) + '** - ';
    const entry = stamp + String(act.text || '').trim();
    await this.app.vault.process(file, (content) => {
      const lines = content.split('\n');
      const at = opsLogInsertIndex(lines, this.settings.opsLogHeading);
      if (at < 0) return content.replace(/\s*$/, '') + '\n\n## 🛠 ' + this.settings.opsLogHeading + '\n\n' + entry + '\n';
      lines.splice(at, 0, '', entry);
      return lines.join('\n');
    });
    if (act.key) { st.keys.push(act.key); if (st.keys.length > 2000) st.keys = st.keys.slice(-2000); }
    return { ok: true, note: file.path };
  }

  async actCreateTasks(act) {
    const file = this.noteFile(act.note);
    const { project, tag, warnings } = await this.spTarget(file);
    const link = '[📝 Open in Obsidian](' + this.obsidianUrl(file) + ')';
    const made = [], lines = [];
    const body = (t, parentId) => {
      const b = { title: cleanTitle(String(t.title || '')), isIgnoreShortSyntax: true, notes: link + '\n\n' + (act.source ? 'Created by ' + act.source : 'Created by Claude') + (t.notes ? '\n\n' + t.notes : '') };
      if (parentId) b.parentId = parentId; else { if (project) b.projectId = project.id; if (tag) b.tagIds = [tag.id]; }
      if (t.due && /^\d{4}-\d{2}-\d{2}$/.test(t.due)) b.dueDay = t.due;
      return b;
    };
    for (const t of act.tasks || []) {
      if (!t || !t.title) continue;
      const parent = await this.api.create(body(t));
      made.push({ id: parent.id, title: parent.title });
      lines.push('- [ ] ' + parent.title + (t.due ? ' 📅 ' + t.due : '') + ' %%sp-id:' + parent.id + '%%');
      for (const s of t.subtasks || []) {
        const sub = typeof s === 'string' ? { title: s } : s;
        if (!sub.title) continue;
        const child = await this.api.create(body(sub, parent.id));
        made.push({ id: child.id, title: child.title, parent: parent.id });
        lines.push('    - [ ] ' + child.title + (sub.due ? ' 📅 ' + sub.due : '') + ' %%sp-id:' + child.id + '%%');
      }
    }
    const heading = act.section || 'Deliverables';
    if (lines.length && act.write_to_note !== false) {
      await this.app.vault.process(file, (content) => {
        const ls = content.split('\n');
        const at = opsLogInsertIndex(ls, heading);
        if (at < 0) return content.replace(/\s*$/, '') + '\n\n## 🎯 ' + heading + '\n' + lines.join('\n') + '\n';
        ls.splice(at, 0, ...lines);
        return ls.join('\n');
      });
    }
    return { ok: true, created: made, warnings, note: file.path };
  }

  /** One SP task per Claude session, carrying the session's working time per day. Idempotent:
   *  re-sending the same key only adds what is new. If SP archived the task (Finish Day), a fresh
   *  task is created for the extra time only, so nothing is counted twice. */
  async actSessionTask(act) {
    const st = this.exState();
    st.sessionLogs = st.sessionLogs || {};
    const key = String(act.key || '');
    if (!key) throw new Error('session_task needs "key"');
    const prev = st.sessionLogs[key] || {};
    let id = st.sessionTasks[key];
    if (id) { try { await this.api.call('GET', '/tasks/' + encodeURIComponent(id)); } catch (e) { if (e.code === 'OFFLINE') throw e; id = null; } }
    const today = moment().format('YYYY-MM-DD');
    const wanted = {};
    for (const [date, minutes] of Object.entries(act.minutes_by_date || {})) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) continue;
      wanted[date] = Math.max(0, Math.min(24 * 60, Math.round(Number(minutes) || 0)));
    }
    let warnings = [];
    let fresh = false;
    if (!id) {
      const file = act.note ? this.noteFile(act.note) : null;
      const b = { title: this.settings.sessionTaskPrefix + cleanTitle(String(act.title || key)), isIgnoreShortSyntax: true,
        notes: (act.session_url ? '[🤖 Claude session](' + act.session_url + ')\n\n' : '') +
          (act.session_note ? '[📝 Session note](' + this.obsidianUrl(this.noteFile(act.session_note)) + ')\n\n' : '') + 'Logged automatically from a Claude session.' };
      if (file) { const t = await this.spTarget(file); warnings = t.warnings; if (t.project) b.projectId = t.project.id; if (t.tag) b.tagIds = [t.tag.id]; }
      const task = await this.api.create(b);
      id = task.id; st.sessionTasks[key] = id; fresh = Object.keys(prev).length > 0;
    }
    st.sessionBase = st.sessionBase || {};
    if (fresh) st.sessionBase[key] = Object.assign({}, prev);   // time already sitting on archived task(s)
    const base = st.sessionBase[key] || {};
    const logged = {};
    let timeMode = '';
    for (const [date, minutes] of Object.entries(wanted)) {
      const value = Math.max(0, minutes - (base[date] || 0)); // this task's share of the day
      if (value === 0 && !(date in prev && !base[date])) continue;
      timeMode = await this.putDayTime(id, date, value, 'set');
      logged[date] = value;
      prev[date] = (base[date] || 0) + value;
    }
    st.sessionLogs[key] = prev;
    if (act.done !== false) await this.api.patch(id, { isDone: true });
    if (timeMode === 'vault') warnings.push(VAULT_TIME_NOTE);
    return { ok: true, task_id: id, logged, warnings };
  }


  /* ---------- 5b. one-step session log (sent by session_log.py from a Claude session) ---------- */

  /** Find the session note for this session: same session_url, else same session_id. */
  findSessionNote(url, sid) {
    let byId = null;
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = this.fm(f);
      if (lower(fm.type) !== 'session') continue;
      if (url && fm.session_url && String(fm.session_url) === url) return f;
      if (!byId && sid && fm.session_id && String(fm.session_id) === sid) byId = f;
    }
    return byId;
  }

  /** Previous totals of a session note: frontmatter, with the "Active time" line as fallback for per-day minutes. */
  sessionTotals(file, text) {
    const fm = this.fm(file);
    let days = parseDayMinutes(fm.minutes_by_day);
    if (!Object.keys(days).length) {
      const m = text.match(/Active time:.*/);
      if (m) for (const [, d, n] of m[0].matchAll(/(\d{4}-\d{2}-\d{2}): (\d+) min/g)) days[d] = Number(n);
    }
    return {
      days, prompts: Number(fm.prompts) || 0, toolCalls: Number(fm.tool_calls) || 0, parts: Number(fm.log_parts) || (fm.exported_through || fm.prompts ? 1 : 0),
      exportedThrough: fm.exported_through ? String(fm.exported_through) : '', sessionId: fm.session_id ? String(fm.session_id) : '',
      started: fm.started ? String(fm.started) : '', title: fm.title ? String(fm.title) : '',
    };
  }

  async actSessionLog(act) {
    const p = act.payload || {};
    const sum = p.summary || {};
    const st = this.exState();
    const warnings = [];
    const url = String(p.session_url || '');
    const fileSid = String(p.session_id || '');
    const idx = this.buildIndex();
    const cp = String(p.claude_project || '');
    const proj = cp ? idx.projects.find((x) => [].concat(x.claudeProject || []).some((n) => lower(n) === lower(cp))) : null;
    const cli = proj ? (proj.clientPath ? { path: proj.clientPath } : null)
      : (cp ? idx.clients.find((x) => [].concat(x.claudeProject || []).some((n) => lower(n) === lower(cp))) : null);
    if (cp && !proj) warnings.push('Claude Project "' + cp + '" is not mapped to a project note (claude_project) — session filed without a project');
    if (!cp) warnings.push('No Claude Project given — session filed without a project');

    let note = this.findSessionNote(url, fileSid);
    const isNew = !note;
    const prev = note ? this.sessionTotals(note, await this.app.vault.read(note)) : { days: {}, prompts: 0, toolCalls: 0, parts: 0, exportedThrough: '', sessionId: '', started: '' };
    const since = prev.exportedThrough ? Date.parse(prev.exportedThrough) : NaN;
    const isNewer = (ts) => isNaN(since) || Date.parse(ts) > since;
    const turns = [];
    for (const t of (p.turns || []).filter((x) => x && x.ts && isNewer(x.ts)).sort((x, y) => Date.parse(x.ts) - Date.parse(y.ts))) {
      const last = turns[turns.length - 1];
      if (t.role === 'assistant' && last && last.role === 'assistant') {   // one reply = consecutive assistant messages
        last.text = [last.text, t.text].filter(Boolean).join('\n\n');
        for (const k of ['calls', 'tools', 'written', 'pages']) last[k] = (last[k] || []).concat(t[k] || []);
      } else turns.push(Object.assign({}, t));
    }
    if (isNew && !turns.length) {
      // 1.3.2 (26 Nov 2026): a session with no transcript at all (a cloud workspace keeps none) has no note yet.
      // Start a summary-only note, then log into it through the summary-only path below. Never twice: the second
      // pass finds the note by its session URL; act._summaryOnlyStub guards against a loop.
      const outcomeS = String(sum.outcome || '').trim();
      const hasSumS = !!outcomeS || ['decisions', 'done', 'assets', 'next_steps', 'questions'].some((k) => [].concat(sum[k] || []).join('').trim());
      if (!hasSumS || act._summaryOnlyStub || !url) throw new Error('session_log: the payload has no conversation turns');
      const folderS = this.settings.sessionsFolder || '70 Sessions';
      const titleS = cleanTitle(String(sum.title || 'Claude session')).replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim() || 'Claude session';
      const startedS = p.started ? moment.parseZone(String(p.started)) : moment();
      const baseS = folderS + '/' + startedS.format('YYYY-MM-DD') + ' ' + (cp || 'Claude').replace(/[\\/:*?"<>|#^[\]]/g, ' ').trim() + ' - ' + titleS;
      let pathS = normalizePath(baseS + '.md');
      for (let i = 2; this.app.vault.getAbstractFileByPath(pathS); i++) pathS = normalizePath(baseS + ' (' + i + ').md');
      const sidS = fileSid || ('url-' + url.split('/').pop());
      const journalS = 'session_' + url.split('session_').pop();
      const projLinkS = proj ? '[[' + proj.name + ']]' : '';
      const cliFileS = cli && cli.path ? this.app.vault.getAbstractFileByPath(cli.path) : null;
      const cliLinkS = cliFileS ? '[[' + cliFileS.basename + ']]' : '';
      const hasJournal = !!this.app.vault.getAbstractFileByPath(normalizePath(folderS + '/Journals/' + journalS + '.md'));
      const LS = ['---', 'type: session', 'date: ' + startedS.format('YYYY-MM-DD'), 'started: ' + startedS.format('YYYY-MM-DDTHH:mm'),
        'claude_project: ' + yq(cp), 'client: ' + yq(cliLinkS), 'project: ' + yq(projLinkS), 'projects: []', 'session_url: ' + yq(url), 'session_id: ' + yq(sidS),
        'title: ' + yq(titleS), 'status: active', 'prompts: 0', 'tool_calls: 0', 'log_parts: 0'].concat(hasJournal ? ['journal: ' + yq('[[' + journalS + ']]')] : [])
        .concat(['assets: []', 'tags:', '  - session', '---', '# 🤖 ' + titleS, '',
        '> [!summary] Outcome', '> Summary-only session: this workspace kept no transcript. SP+Obsidian Bridge started this note on the first log (1.3.2).', '',
        '## Decisions', '', '## What was done', '', '## Assets', '', '## Next steps', '', '## Open questions', '']).concat(hasJournal
        ? ['## Session journal (no transcript)', '![[' + journalS + ']]', ''] : []).concat(['## Session data',
        '> [!warning] No transcript', '> The prompts, replies and tool calls are in the session journal' + (hasJournal ? ' above' : ' (none found in ' + folderS + '/Journals)') + '; time comes from message times.', '',
        '- Totals: 0 prompts · 0 tool calls · 0 log parts', '']);
      await this.ensureFolder(pathS);
      const fileS = await this.app.vault.create(pathS, LS.join('\n'));
      // wait until Obsidian has indexed the new note's properties, so the second pass finds it by URL
      for (let i = 0; i < 60 && String((this.fm(fileS) || {}).session_url || '') !== url; i++) await new Promise((r) => setTimeout(r, 50));
      warnings.push('1.3.2: no transcript turns; started a summary-only session note ' + pathS);
      const again = await this.actSessionLog(Object.assign({}, act, { _summaryOnlyStub: true }));
      again.warnings = [...new Set([].concat(warnings, again.warnings || []))];
      again.note_created = pathS;
      return again;
    }
    const events = (p.events || []).filter((ts) => isNewer(ts)).sort((a, b) => Date.parse(a) - Date.parse(b));
    const sid = prev.sessionId || fileSid || ('url-' + url.split('/').pop());
    const title = cleanTitle(String(sum.title || prev.title || 'Claude session')).replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim() || 'Claude session';

    if (!turns.length && !isNew) {
      // No new transcript turns. 1.3.1: if the payload carries a summary not written before, add it to the note as a
      // summary-only part (a fingerprint in st.keys keeps retries from writing it twice); otherwise behave as before.
      const outcome0 = String(sum.outcome || '').trim();
      const hasSum = !!outcome0 || ['decisions', 'done', 'assets', 'next_steps', 'questions'].some((k) => [].concat(sum[k] || []).join('').trim());
      const sumKey = 'summary:' + sid + ':' + strHash(JSON.stringify(sum));
      let partNow = prev.parts;
      const res = { ok: true, note: note.path, part: prev.parts, new_turns: 0, warnings };
      if (hasSum && !st.keys.includes(sumKey)) {
        partNow = prev.parts + 1;
        const bl = (k) => [].concat(sum[k] || []).map((x) => String(x).trim()).filter(Boolean).map((x) => /^([-*]|\d+\.)\s/.test(x) ? x : '- ' + x);
        const stp = [].concat(sum.next_steps || []).map((x) => String(x).trim()).filter(Boolean).map((x) => /^- \[.\]/.test(x) ? x : '- [ ] ' + x.replace(/^[-*]\s+/, ''))
          .map((x) => x.replace(/(^|\s)#sp\b/g, ' ').replace(/\s+$/, ''));
        const aLinks = [...new Set(bl('assets').join('\n').match(/\[\[[^\]]+\]\]/g) || [])];
        const stamp = moment().format('YYYY-MM-DD HH:mm');
        const pLine = '- Part ' + partNow + ' (summary only, logged ' + stamp + '): no new transcript turns';
        await this.app.vault.process(note, (c) => {
          let s2 = c;
          if (outcome0) s2 = appendToCallout(s2, '[!summary]', ['>', ...quoteLines('**Part ' + partNow + ':** ' + outcome0)]);
          s2 = appendToSection(s2, 'Decisions', bl('decisions'));
          s2 = appendToSection(s2, 'What was done', bl('done'));
          s2 = appendToSection(s2, 'Assets', bl('assets'));
          s2 = appendToSection(s2, 'Next steps', stp);
          s2 = appendToSection(s2, 'Open questions', bl('questions'));
          s2 = replaceLines(s2, 'Session data', [/^- Totals:/], ['- Totals: ' + prev.prompts + ' prompts · ' + prev.toolCalls + ' tool calls · ' + partNow + ' log parts']);
          s2 = appendToSection(s2, 'Session data', [pLine]);
          return s2;
        });
        await this.app.fileManager.processFrontMatter(note, (fmx) => {
          fmx.log_parts = partNow;
          if (aLinks.length) fmx.assets = [...new Set([].concat(fmx.assets || []).concat(aLinks))];
          if (!fmx.session_url && url) fmx.session_url = url;
        });
        st.keys.push(sumKey); await this.saveSettings();
        res.part = partNow; res.summary_written = true;
        this.lastBriefs = 0;
      }
      await this.sessionLogSp(act, p, sum, st, sid, note, proj, title, prev.days, partNow, warnings, res, res.summary_written ? outcome0 : undefined);
      return res;
    }

    // minutes per SP day for the new events
    const gapMs = (Number(p.idle_gap_minutes) || 30) * 60000;
    const [dh, dm] = String(p.day_start || '04:00').split(':').map(Number);
    const newDays = {};
    for (let i = 1; i < events.length; i++) {
      const a = Date.parse(events[i - 1]), b = Date.parse(events[i]);
      if (b - a > gapMs || b < a) continue;
      const day = moment.parseZone(events[i - 1]).subtract(dh || 0, 'hours').subtract(dm || 0, 'minutes').format('YYYY-MM-DD');
      newDays[day] = (newDays[day] || 0) + (b - a) / 60000;
    }
    const days = Object.assign({}, prev.days);
    for (const [d, m] of Object.entries(newDays)) { const r = Math.round(m); if (r > 0) days[d] = (days[d] || 0) + r; }
    const part = isNew ? 1 : prev.parts + 1;
    const newPrompts = turns.filter((t) => t.role === 'user').length;
    const newCalls = turns.reduce((s, t) => s + ((t.tools && t.tools.length) || 0), 0);
    const totalMin = Object.values(days).reduce((a, b) => a + b, 0);
    const lastTs = turns.concat(events.map((ts) => ({ ts }))).map((t) => t.ts).sort((a, b) => Date.parse(a) - Date.parse(b)).pop();
    const firstTs = turns.length ? turns[0].ts : lastTs;
    const local = (ts) => moment.parseZone(ts).format('YYYY-MM-DDTHH:mm');
    const nice = (ts) => moment.parseZone(ts).format('YYYY-MM-DD HH:mm');

    // ---- transcript part
    let n = prev.prompts;
    const T = [];
    if (part > 1) T.push('', '---', '', '# Part ' + part + ' · ' + nice(firstTs) + ' → ' + nice(lastTs), '');
    else T.push('# Transcript — ' + title, '', '*Session `' + sid + '` · ' + nice(firstTs) + ' → ' + nice(lastTs) + '*', '',
      '> [!info] Generated by SP+Obsidian Bridge from session_log.py. Prompts and replies are verbatim; tool activity is summarised; values that look like secrets are redacted.', '');
    for (const t of turns) {
      if (t.role === 'context') { T.push('> [!note]- Context carried over · ' + nice(t.ts) + " (Claude's own summary of the earlier part — not a prompt)", ...quoteLines(t.text), ''); continue; }
      if (t.role === 'user') { n++; T.push('## 🧑 Prompt ' + n + ' · ' + nice(t.ts), '', t.text || '', ''); continue; }
      T.push('### 🤖 Claude · ' + nice(t.ts), '');
      if (t.text) T.push(t.text, '');
      if (t.calls && t.calls.length) T.push('> [!example]- Tools used (' + t.calls.length + ')', ...t.calls.map((c) => '> - ' + String(c).replace(/\r?\n/g, ' ')), '');
    }
    const folder = this.settings.sessionsFolder || '70 Sessions';
    let notePath = note ? note.path : '';
    if (isNew) {
      const date = moment.parseZone(firstTs).format('YYYY-MM-DD');
      const base = folder + '/' + date + ' ' + (cp || 'Claude') .replace(/[\\/:*?"<>|#^[\]]/g, ' ').trim() + ' - ' + title;
      notePath = normalizePath(base + '.md');
      for (let i = 2; this.app.vault.getAbstractFileByPath(notePath); i++) notePath = normalizePath(base + ' (' + i + ').md');
    }
    const noteName = notePath.split('/').pop().replace(/\.md$/, '');
    const trName = noteName + ' — transcript';
    const trPath = normalizePath(folder + '/Transcripts/' + trName + '.md');
    let trFile = this.app.vault.getAbstractFileByPath(trPath);
    if (!(trFile instanceof TFile) && note) {
      const link = this.resolveLink(this.fm(note).transcript, note.path);
      if (link) trFile = link;
    }
    if (trFile instanceof TFile) await this.app.vault.process(trFile, (c) => c.replace(/\s*$/, '\n') + T.join('\n').replace(/\s*$/, '\n'));
    else {
      await this.ensureFolder(trPath);
      trFile = await this.app.vault.create(trPath, ['---', 'type: transcript', 'session: ' + yq('[[' + noteName + ']]'), 'date: ' + moment.parseZone(firstTs).format('YYYY-MM-DD'),
        'claude_project: ' + yq(cp), '---', ...T].join('\n').replace(/\s*$/, '\n'));
    }

    // ---- session note
    const bullets = (k) => [].concat(sum[k] || []).map((s) => String(s).trim()).filter(Boolean).map((s) => /^([-*]|\d+\.)\s/.test(s) ? s : '- ' + s);
    const steps = [].concat(sum.next_steps || []).map((s) => String(s).trim()).filter(Boolean).map((s) => /^- \[.\]/.test(s) ? s : '- [ ] ' + s.replace(/^[-*]\s+/, ''))
      .map((s) => s.replace(/(^|\s)#sp\b/g, ' ').replace(/\s+$/, ''));
    const prompts = turns.filter((t) => t.role === 'user');
    let k = prev.prompts;
    const promptLines = [];
    for (const t of prompts) { k++; promptLines.push('> #### Prompt ' + k + ' · ' + nice(t.ts), '>', ...quoteLines(t.text), '>'); }
    const assetLinks = [...new Set(bullets('assets').join('\n').match(/\[\[[^\]]+\]\]/g) || [])];
    const written = [...new Set(turns.flatMap((t) => t.written || []))];
    const pages = [...new Set(turns.flatMap((t) => t.pages || []))];
    const toolCount = {};
    for (const t of turns) for (const x of t.tools || []) toolCount[x] = (toolCount[x] || 0) + 1;
    const topTools = Object.entries(toolCount).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([x, c]) => x.replace('mcp__remote-devices__', 'device:') + ' ' + c).join(', ');
    const daysText = Object.keys(days).sort().map((d) => d + ': ' + days[d] + ' min').join(', ');
    const totalsLines = ['- Active time: **' + totalMin + ' min** — ' + (daysText || 'none') + ' (SP days start ' + (p.day_start || '04:00') + ')',
      '- Totals: ' + (prev.prompts + newPrompts) + ' prompts · ' + (prev.toolCalls + newCalls) + ' tool calls · ' + part + ' log part' + (part > 1 ? 's' : '')];
    const partLine = '- Part ' + part + ' (' + nice(firstTs) + ' → ' + nice(lastTs) + '): ' + newPrompts + ' prompts, ' + newCalls + ' tool calls' + (topTools ? ' (' + topTools + ')' : '') +
      (written.length ? '; files written to the computer: ' + written.length : '') + (pages.length ? '; web pages read: ' + pages.join(', ') : '');
    const outcome = String(sum.outcome || '').trim();

    const fmFields = {
      ended: local(lastTs), active_minutes: totalMin, minutes_by_day: formatDayMinutes(days), prompts: prev.prompts + newPrompts,
      tool_calls: prev.toolCalls + newCalls, log_parts: part, exported_through: lastTs, status: 'closed',
    };
    if (isNew) {
      const projLink = proj ? '[[' + proj.name + ']]' : '';
      const cliFile = cli && cli.path ? this.app.vault.getAbstractFileByPath(cli.path) : null;
      const cliLink = cliFile ? '[[' + cliFile.basename + ']]' : '';
      const L = ['---', 'type: session', 'date: ' + moment.parseZone(firstTs).format('YYYY-MM-DD'), 'started: ' + local(firstTs), 'ended: ' + fmFields.ended,
        'claude_project: ' + yq(cp), 'client: ' + yq(cliLink), 'project: ' + yq(projLink), 'projects: []', 'session_url: ' + yq(url), 'session_id: ' + yq(sid),
        'status: closed', 'active_minutes: ' + totalMin, 'minutes_by_day: ' + yq(fmFields.minutes_by_day), 'prompts: ' + fmFields.prompts, 'tool_calls: ' + fmFields.tool_calls,
        'log_parts: 1', 'exported_through: ' + yq(lastTs), 'transcript: ' + yq('[[' + trName + ']]'),
        'assets:' + (assetLinks.length ? '' : ' []'), ...assetLinks.map((a) => '  - ' + yq(a)), 'tags:', '  - session', '---',
        '# 🤖 ' + title, '', '> [!summary] Outcome', ...quoteLines(outcome || '(no summary given)'), '',
        '## Decisions', ...bullets('decisions'), '', '## What was done', ...bullets('done'), '', '## Assets', ...bullets('assets'), '',
        '## Next steps', ...steps, '', '## Open questions', ...bullets('questions'), '',
        '## Prompts (verbatim)', '> [!quote]- All ' + fmFields.prompts + ' prompts', ...promptLines, '',
        '## Session data', ...totalsLines, partLine, '- Full transcript: [[' + trName + ']]', ''];
      await this.ensureFolder(notePath);
      note = await this.app.vault.create(notePath, L.join('\n'));
    } else {
      await this.app.vault.process(note, (c) => {
        let s = c;
        if (outcome) s = appendToCallout(s, '[!summary]', part > 1 ? ['>', ...quoteLines('**Part ' + part + ':** ' + outcome)] : quoteLines(outcome));
        s = appendToSection(s, 'Decisions', bullets('decisions'));
        s = appendToSection(s, 'What was done', bullets('done'));
        s = appendToSection(s, 'Assets', bullets('assets'));
        s = appendToSection(s, 'Next steps', steps);
        s = appendToSection(s, 'Open questions', bullets('questions'));
        s = s.replace(/> \[!quote\]- All \d+ prompts/, '> [!quote]- All ' + fmFields.prompts + ' prompts');
        s = appendToSection(s, 'Prompts (verbatim)', promptLines, true);
        s = replaceLines(s, 'Session data', [/^- Active time:/, /^- Totals:/, /^- Tool calls:/], totalsLines);
        s = appendToSection(s, 'Session data', [partLine]);
        return s;
      });
      await this.app.fileManager.processFrontMatter(note, (f) => {
        Object.assign(f, fmFields);
        if (assetLinks.length) f.assets = [...new Set([].concat(f.assets || []).concat(assetLinks))];
        if (!f.session_url && url) f.session_url = url;
      });
    }
    const res = { ok: true, note: note.path, transcript: trFile.path, part, new_turns: turns.length, new_prompts: newPrompts, minutes_by_date: days, warnings };
    await this.sessionLogSp(act, p, sum, st, sid, note, proj, title, days, part, warnings, res, outcome);
    this.lastBriefs = 0;   // the registry write after this command rebuilds the briefs
    return res;
  }

  /** The Super Productivity / project-note side of a session log; safe to repeat. */
  async sessionLogSp(act, p, sum, st, sid, note, proj, title, days, part, warnings, res, outcome) {
    const noteName = note.basename;
    if (proj) {
      const first = String(outcome || '').split(/(?<=[.!?])\s/)[0].slice(0, 200);
      const r = await this.actOpsLog({ note: proj.path, key: 'ops:' + sid + (part > 1 ? ':' + part : ''),
        text: '🤖 Claude session' + (part > 1 ? ' (part ' + part + ')' : '') + ': [[' + noteName + '|' + title + ']]' + (first ? ' — ' + first : '') });
      res.ops_log = r.skipped ? 'already logged' : 'added';
      const want = [].concat(sum.tasks || []).filter((t) => t && t.title && !st.keys.includes('task:' + sid + ':' + lower(t.title)));
      if (want.length) {
        const made = [];
        for (const t of want) {     // one at a time, remembered as soon as it exists, so a retry never duplicates
          const r2 = await this.actCreateTasks({ note: proj.path, tasks: [t], source: act.source || ('Claude session ' + title) });
          st.keys.push('task:' + sid + ':' + lower(t.title)); await this.saveSettings();
          made.push(...r2.created); warnings.push(...r2.warnings);
        }
        res.tasks_created = made;
      }
    } else if ([].concat(sum.tasks || []).length) warnings.push('Tasks not created: the session has no mapped project note');
    const r3 = await this.actSessionTask({ key: 'session:' + sid, note: proj ? proj.path : undefined, title, minutes_by_date: days,
      session_note: note.path, session_url: p.session_url || undefined });
    res.sp_task = r3.task_id; warnings.push(...(r3.warnings || []));
  }

  /* ---------- 5c. plain-text briefs (for Copilot / local AI, Smart Context and Claude sessions) ---------- */

  /** Everything a brief needs from one project note's raw text. */
  parseProjectNote(text) {
    const lines = text.split('\n');
    const open = [], done = [];
    const r = sectionRange(lines, 'Deliverables');
    if (r) for (const l of lines.slice(r[0] + 1, r[1])) {
      const cb = parseCheckbox(l);
      if (!cb || /#payment\b/.test(cb.text)) continue;
      const due = (cb.text.match(DUE_RE) || [])[1] || '';
      (cb.checked ? done : open).push({ title: cleanTitle(cb.text), due, sub: cb.indent > 0 });
    }
    const payments = [];
    for (const l of lines) {
      const cb = parseCheckbox(l);
      if (!cb || !/#payment\b/.test(cb.text)) continue;
      const amount = (cb.text.match(/\[amount::\s*([\d.,]+)\]/) || [])[1] || '';
      const due = (cb.text.match(DUE_RE) || [])[1] || '';
      payments.push({ label: cleanTitle(cb.text), amount: Number(String(amount).replace(/,/g, '')) || 0, due, paid: cb.checked,
        invoiced: (cb.text.match(/\[invoiced::\s*([^\]]+)\]/) || [])[1] || '' });
    }
    const ops = [];
    const o = sectionRange(lines, this.settings.opsLogHeading || 'Ops Log');
    if (o) {
      for (const l of lines.slice(o[0] + 1, o[1])) {
        const m = l.match(/^\*\*(\d{4}-\d{2}-\d{2}[ T][\d:]+)\*\*\s*-\s*(.*)$/);
        if (m) ops.push({ at: m[1], text: m[2] });
        else if (ops.length && l.trim() && !/^#/.test(l)) ops[ops.length - 1].text += ' ' + l.trim();
      }
    }
    return { open, done, payments, ops };
  }

  /** Session notes linked to a project note, newest first, with outcome and open next steps. */
  async sessionsFor(projectPath) {
    const out = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = this.fm(f);
      if (lower(fm.type) !== 'session') continue;
      const p = this.resolveLink(fm.project, f.path);
      if (!p || p.path !== projectPath) continue;
      const text = await this.app.vault.cachedRead(f);
      const lines = text.split('\n');
      const i = lines.findIndex((l) => l.startsWith('> [!summary]'));
      const outcome = [];
      if (i >= 0) for (let j = i + 1; j < lines.length && lines[j].startsWith('>'); j++) outcome.push(lines[j].replace(/^>\s?/, ''));
      const ns = sectionRange(lines, 'Next steps');
      const next = ns ? lines.slice(ns[0] + 1, ns[1]).map(parseCheckbox).filter((c) => c && !c.checked).map((c) => cleanTitle(c.text)) : [];
      out.push({ name: f.basename, date: fm.date ? String(fm.date) : '', ended: fm.ended ? String(fm.ended) : '', minutes: Number(fm.active_minutes) || 0,
        title: (lines.find((l) => /^# /.test(l)) || '').replace(/^#\s*(🤖\s*)?/, '') || f.basename,
        outcome: outcome.join(' ').replace(/\s+/g, ' ').trim(), next, url: fm.session_url || '' });
    }
    out.sort((a, b) => (b.ended || b.date).localeCompare(a.ended || a.date));
    return out;
  }

  /** Minutes per day for each SP tag / project over the last N days (from SP; empty when SP is closed). */
  async spMinutes(days) {
    try {
      const [tasks, projects, tags] = await Promise.all([this.api.tasks({ source: 'all', includeDone: true }), this.api.projects(), this.api.tags()]);
      const idx = this.buildIndex();
      const res = [];
      for (let d = 0; d < days; d++) {
        const day = moment().subtract(d, 'days').format('YYYY-MM-DD');
        for (const e of buildWorkEntries(day, tasks || [], projects || [], tags || [], idx)) res.push(Object.assign({ day }, e));
      }
      return { online: true, entries: res, tasks: tasks || [], tags: tags || [] };
    } catch (e) { return { online: false, entries: [], tasks: [], tags: [], error: e.message }; }
  }

  /** Write `90 System/Briefs/<project>.md` for every live project and `Weekly Digest.md`. Unchanged files are left alone. */
  async writeBriefs(opts) {
    const o = opts || {};
    const folder = normalizePath((this.settings.briefsFolder || '90 System/Briefs'));
    const idx = this.buildIndex();
    const today = moment().format('YYYY-MM-DD');
    const sp = await this.spMinutes(30);
    const written = [];
    const put = async (path, body) => {
      const head = ['---', 'type: brief', 'generated: ' + yq(moment().format('YYYY-MM-DD HH:mm')), 'source: SP+Obsidian Bridge', '---', ''];
      const full = head.join('\n') + body.join('\n').replace(/\s*$/, '\n');
      const f = this.app.vault.getAbstractFileByPath(path);
      if (f instanceof TFile) {
        const old = await this.app.vault.read(f);
        if (old.replace(/^generated: .*$/m, '') === full.replace(/^generated: .*$/m, '')) return;
        await this.app.vault.modify(f, full);
      } else { await this.ensureFolder(path); await this.app.vault.create(path, full); }
      written.push(path);
    };
    const live = idx.projects.filter((p) => !['closed', 'lost'].includes(lower(p.status)) || p.claudeProject);
    const digest = { due: [], overdue: [], payments: [], sessions: [], ops: [] };
    const weekAgo = moment().subtract(7, 'days').format('YYYY-MM-DD');
    for (const p of live) {
      const file = this.app.vault.getAbstractFileByPath(p.path);
      if (!(file instanceof TFile)) continue;
      const n = this.parseProjectNote(await this.app.vault.cachedRead(file));
      const sessions = await this.sessionsFor(p.path);
      const tagMin = sp.entries.filter((e) => e.project && e.project.path === p.path);
      const sum = (d) => tagMin.filter((e) => e.day >= moment().subtract(d - 1, 'days').format('YYYY-MM-DD')).reduce((s, e) => s + e.minutes, 0);
      const tag = p.spTag ? sp.tags.find((t) => lower(t.title || t.name) === lower(p.spTag)) : null;
      const byId = new Map(sp.tasks.map((t) => [t.id, t]));
      const openSp = tag ? sp.tasks.filter((t) => !t.isDone && ((t.tagIds || []).includes(tag.id) || (t.parentId && ((byId.get(t.parentId) || {}).tagIds || []).includes(tag.id)))) : [];
      const L = ['# Brief — ' + p.name, '',
        '*Plain-text summary written by SP+Obsidian Bridge from the project note, its sessions and Super Productivity — for Copilot / Ollama, Smart Context and Claude. Do not edit; it is rewritten automatically.*', '',
        '- **Project note:** [[' + p.name + ']]' + (p.clientName ? ' · **Client:** [[' + p.clientPath.split('/').pop().replace(/\.md$/, '') + '|' + p.clientName + ']]' : ''),
        '- **Status:** ' + (p.status || '—') + ' · **Billing:** ' + (p.billing || '—') + (p.fee != null && p.fee !== '' ? ' · **Fee:** ' + p.fee : '') + (p.deadline ? ' · **Deadline:** ' + p.deadline + (p.deadline < today ? ' (passed)' : '') : ''),
        '- **Super Productivity:** project `' + (p.spProject || '—') + '`, tag `' + (p.spTag || '—') + '`' + (p.claudeProject ? ' · **Claude Project:** ' + [].concat(p.claudeProject).join(', ') : ''),
        sp.online ? '- **Time tracked:** ' + fmtMinutes(sum(7)) + ' in the last 7 days · ' + fmtMinutes(sum(30)) + ' in the last 30 days' : '- **Time tracked:** (Super Productivity was not running when this was written)', ''];
      L.push('## Open deliverables');
      if (!n.open.length) L.push('- (none)');
      for (const d of n.open) {
        L.push((d.sub ? '    ' : '') + '- ' + d.title + (d.due ? ' — due ' + d.due + (d.due < today ? ' **OVERDUE**' : '') : ''));
        if (d.due && !d.sub && d.due < today) digest.overdue.push({ p, d });
        else if (d.due && !d.sub && d.due <= moment().add(14, 'days').format('YYYY-MM-DD')) digest.due.push({ p, d });
      }
      if (sp.online) {
        L.push('', '## Open tasks in Super Productivity');
        if (!openSp.length) L.push('- (none)');
        for (const t of openSp.slice(0, 40)) L.push((t.parentId ? '    ' : '') + '- ' + t.title + (t.dueDay ? ' — due ' + t.dueDay : ''));
      }
      L.push('', '## Payments');
      if (!n.payments.length) L.push('- (none recorded)');
      for (const x of n.payments) {
        const state = x.paid ? 'paid' : (x.due && x.due < today ? '**OVERDUE**' : 'open') + (x.invoiced ? ', invoiced ' + x.invoiced : '');
        L.push('- ' + x.label + (x.amount ? ' — ' + x.amount : '') + (x.due ? ' — due ' + x.due : '') + ' — ' + state);
        if (!x.paid) digest.payments.push({ p, x });
      }
      L.push('', '## Recent Claude sessions');
      if (!sessions.length) L.push('- (none logged yet)');
      for (const s of sessions.slice(0, 5)) {
        L.push('- **' + (s.ended || s.date).slice(0, 10) + ' — [[' + s.name + '|' + s.title + ']]** (' + fmtMinutes(s.minutes) + ')' + (s.outcome ? ': ' + s.outcome.slice(0, 600) : ''));
        for (const x of s.next.slice(0, 6)) L.push('    - next: ' + x);
        if ((s.ended || s.date).slice(0, 10) >= weekAgo) digest.sessions.push({ p, s });
      }
      L.push('', '## Recent Ops Log');
      if (!n.ops.length) L.push('- (empty)');
      for (const x of n.ops.slice(-10).reverse()) {
        L.push('- ' + x.at + ' — ' + x.text.slice(0, 400));
        if (x.at.slice(0, 10) >= weekAgo) digest.ops.push({ p, x });
      }
      await put(normalizePath(folder + '/' + p.name.replace(/[\\/:*?"<>|#^[\]]/g, ' ').trim() + '.md'), L);
    }
    // ---- weekly digest
    const W = ['# Weekly Digest — ' + moment().subtract(6, 'days').format('YYYY-MM-DD') + ' → ' + today, '',
      '*Written by SP+Obsidian Bridge for the weekly review (Copilot command "Weekly review"). Rewritten automatically.*', ''];
    W.push('## Time by client and project (last 7 days)');
    if (!sp.online) W.push('- (Super Productivity was not running when this was written)');
    else {
      const byKey = {};
      for (const e of sp.entries.filter((x) => x.day > moment().subtract(7, 'days').format('YYYY-MM-DD'))) {
        const k = (e.client ? e.client.name : (e.spProject || 'Inbox')) + ' › ' + (e.project ? e.project.name : (e.spTag || '(no project)'));
        byKey[k] = (byKey[k] || 0) + e.minutes;
      }
      const rows = Object.entries(byKey).sort((a, b) => b[1] - a[1]);
      if (!rows.length) W.push('- (no time tracked)');
      for (const [k, m] of rows) W.push('- ' + k + ': ' + fmtMinutes(m));
      W.push('- **Total:** ' + fmtMinutes(rows.reduce((s, r) => s + r[1], 0)));
    }
    W.push('', '## Overdue deliverables');
    if (!digest.overdue.length) W.push('- (none)');
    for (const { p, d } of digest.overdue.sort((a, b) => a.d.due.localeCompare(b.d.due))) W.push('- ' + d.due + ' — [[' + p.name + ']]: ' + d.title);
    W.push('', '## Due in the next 14 days');
    if (!digest.due.length) W.push('- (none)');
    for (const { p, d } of digest.due.sort((a, b) => a.d.due.localeCompare(b.d.due))) W.push('- ' + d.due + ' — [[' + p.name + ']]: ' + d.title);
    W.push('', '## Open payments');
    if (!digest.payments.length) W.push('- (none)');
    for (const { p, x } of digest.payments) W.push('- [[' + p.name + ']]: ' + x.label + (x.amount ? ' — ' + x.amount : '') + (x.due ? ' — due ' + x.due + (x.due < today ? ' **OVERDUE**' : '') : '') + (x.invoiced ? ' — invoiced ' + x.invoiced : ' — not invoiced'));
    W.push('', '## Claude sessions this week');
    if (!digest.sessions.length) W.push('- (none)');
    for (const { p, s } of digest.sessions) W.push('- ' + (s.ended || s.date).slice(0, 10) + ' — [[' + p.name + ']] — [[' + s.name + '|' + s.title + ']]' + (s.outcome ? ': ' + s.outcome.slice(0, 300) : ''));
    W.push('', '## Ops Log this week');
    if (!digest.ops.length) W.push('- (none)');
    for (const { p, x } of digest.ops.sort((a, b) => a.x.at.localeCompare(b.x.at))) W.push('- ' + x.at + ' — [[' + p.name + ']]: ' + x.text.slice(0, 300));
    await put(normalizePath(folder + '/Weekly Digest.md'), W);
    this.lastBriefs = Date.now();
    if (o.interactive) new Notice('SP+Obsidian Bridge: briefs refreshed (' + written.length + ' changed).');
    return { written, projects: live.length, sp_online: sp.online };
  }

  /* ---------- 6. setup check ---------- */

  async setupCheck() {
    const out = ['---', 'type: system', 'cssclasses: [spo-dashboard]', '---', '# 🩺 Setup Check', '',
      '*Generated ' + moment().format('YYYY-MM-DD HH:mm') + ' by SP+Obsidian Bridge → command "Run setup check". Safe to delete; it is rewritten each run.*', ''];
    const ok = (s) => out.push('- ✅ ' + s);
    const bad = (s) => out.push('- ❌ ' + s);
    const warn = (s) => out.push('- ⚠️ ' + s);
    out.push('## Obsidian side', '');
    const plugins = this.app.plugins;
    const has = (id) => plugins && plugins.enabledPlugins && plugins.enabledPlugins.has(id);
    (has('dataview') ? ok : bad)('Dataview plugin ' + (has('dataview') ? 'enabled' : 'NOT enabled'));
    const dv = plugins && plugins.plugins && plugins.plugins.dataview;
    if (dv && dv.settings) (dv.settings.enableDataviewJs ? ok : bad)('Dataview → "Enable JavaScript queries" is ' + (dv.settings.enableDataviewJs ? 'on' : 'OFF (dashboards will not render)'));
    (has('templater-obsidian') ? ok : bad)('Templater plugin ' + (has('templater-obsidian') ? 'enabled' : 'NOT enabled'));
    (has(FLOWTASK_ID) ? ok : bad)('FlowTask plugin ' + (has(FLOWTASK_ID) ? 'enabled' : 'NOT enabled (no two-way checkbox sync)'));
    (has('obsidian-tasks-plugin') ? ok : warn)('Tasks plugin ' + (has('obsidian-tasks-plugin') ? 'enabled' : 'not enabled (optional)'));
    const ip = this.app.internalPlugins;
    const props = ip && ip.getPluginById && ip.getPluginById('properties');
    if (props) (props.enabled ? ok : bad)('Core plugin "Properties view" ' + (props.enabled ? 'on' : 'OFF'));
    const bases = ip && ip.getPluginById && ip.getPluginById('bases');
    if (bases) (bases.enabled ? ok : bad)('Core plugin "Bases" ' + (bases.enabled ? 'on' : 'OFF'));
    const dc = this.dailyConfig();
    ok('Daily notes go to "' + (dc.folder || '/') + '" named ' + dc.format + (dc.template ? ' using template ' + dc.template : ''));
    if (has('obsidian-full-calendar')) warn('Full Calendar is enabled — it reads notes in its calendar folder as events. Disable it (Super Productivity now does scheduling).');
    if (has('time-ruler')) warn('Time Ruler is enabled — it overlaps with Super Productivity scheduling. Disable it.');
    const tok = this.api.token();
    (tok ? ok : bad)(tok ? 'Access token found (' + (this.settings.useFlowTaskToken && plugins.plugins[FLOWTASK_ID] && plugins.plugins[FLOWTASK_ID].settings && plugins.plugins[FLOWTASK_ID].settings.accessToken ? 'shared from FlowTask' : 'SP+Obsidian Bridge setting') + ')' : 'No access token configured (FlowTask settings → Access token)');

    out.push('', '## Super Productivity side', '');
    let spProjects = [], spTags = [];
    try {
      const h = await this.api.health();
      ok('Local REST API reachable at ' + this.settings.baseUrl + (h && h.rendererReady === false ? ' (app still starting)' : ''));
      try {
        const l = await this.lookups(); spProjects = l.projects; spTags = l.tags;
        ok('Access token accepted — ' + spProjects.length + ' projects, ' + spTags.length + ' tags in SP');
      } catch (e) { bad(e.message); }
    } catch (e) { bad(e.message); }

    const idx = this.buildIndex();
    const spP = new Set(spProjects.map((p) => lower(p.title || p.name)));
    const spT = new Set(spTags.map((t) => lower(t.title || t.name)));
    out.push('', '## Mapping: Obsidian clients → SP projects', '', '| Client note | sp_project | In SP? |', '|---|---|---|');
    for (const c of idx.clients.sort((a, b) => a.name.localeCompare(b.name))) {
      out.push('| ' + linkTo(c.path, c.name) + ' | ' + (c.spProject || '*(empty)*') + ' | ' +
        (!c.spProject ? '⚠️ set `sp_project`' : (spProjects.length ? (spP.has(lower(c.spProject)) ? '✅' : '❌ create this project in SP') : '?')) + ' |');
    }
    out.push('', '## Mapping: Obsidian projects → SP tags', '', '| Project note | Client | sp_tag | In SP? |', '|---|---|---|---|');
    for (const p of idx.projects.sort((a, b) => a.name.localeCompare(b.name))) {
      out.push('| ' + linkTo(p.path, p.name) + ' | ' + (p.clientName || '⚠️ none') + ' | ' + (p.spTag || '*(empty)*') + ' | ' +
        (!p.spTag ? '⚠️ set `sp_tag`' : (spTags.length ? (spT.has(lower(p.spTag)) ? '✅' : '❌ create this tag in SP') : '?')) + ' |');
    }
    out.push('', '## Mapping: Claude Projects → project notes', '', '| Claude Project | Project note | Client |', '|---|---|---|');
    const cps = idx.projects.filter((p) => p.claudeProject);
    if (!cps.length) out.push('| *(none yet — add a `claude_project` property to a project note)* | | |');
    for (const p of cps) out.push('| ' + [].concat(p.claudeProject).join(', ') + ' | ' + linkTo(p.path, p.name) + ' | ' + (p.clientName || '') + ' |');
    out.push('', 'Claude exchange folder: `' + this.exPath() + '` — ' + (this.settings.exchangeEnabled ? 'on' : 'off'));
    const known = new Set(idx.clients.map((c) => lower(c.spProject)).filter(Boolean));
    const orphanP = spProjects.filter((p) => !known.has(lower(p.title || p.name)) && lower(p.title || p.name) !== 'inbox');
    if (orphanP.length) {
      out.push('', '## SP projects with no client note', '');
      orphanP.forEach((p) => warn('`' + (p.title || p.name) + '` — create a client note with `sp_project: ' + (p.title || p.name) + '` or ignore'));
    }
    const path = '00 Command Center/Setup Check.md';
    try {
      await this.ensureFolder(path);
      const existing = this.app.vault.getAbstractFileByPath(path);
      if (existing instanceof TFile) await this.app.vault.modify(existing, out.join('\n') + '\n');
      else await this.app.vault.create(path, out.join('\n') + '\n');
      const f = this.app.vault.getAbstractFileByPath(path);
      if (f instanceof TFile) await this.app.workspace.getLeaf(true).openFile(f);
    } catch (err) { this.report(err); }
  }
}

/* ------------------------------------------------------------------ */
/* Settings tab                                                        */
/* ------------------------------------------------------------------ */

class SpBridgeSettingTab extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }

  display() {
    const { containerEl } = this;
    const s = this.plugin.settings;
    const save = async () => { await this.plugin.saveSettings(); };
    containerEl.empty();

    new Setting(containerEl).setName('Connection').setHeading();
    new Setting(containerEl).setName('Super Productivity address')
      .setDesc('Leave as http://127.0.0.1:3876 unless you know otherwise (the port is fixed in SP).')
      .addText((t) => t.setValue(s.baseUrl).onChange(async (v) => { s.baseUrl = v.trim() || DEFAULT_SETTINGS.baseUrl; await save(); }));
    new Setting(containerEl).setName('Use the access token saved in FlowTask')
      .setDesc('Recommended: you paste the token once (into FlowTask) and both plugins use it.')
      .addToggle((t) => t.setValue(s.useFlowTaskToken).onChange(async (v) => { s.useFlowTaskToken = v; await save(); }));
    new Setting(containerEl).setName('Access token (only if not using FlowTask\'s)')
      .setDesc('From Super Productivity → Settings → General → Misc Settings → Access Token.')
      .addText((t) => { t.inputEl.type = 'password'; t.setValue(s.token).onChange(async (v) => { s.token = v.trim(); await save(); }); });
    new Setting(containerEl).setName('Test connection').addButton((b) => b.setButtonText('Test').onClick(async () => {
      try { await this.plugin.api.health(); const p = await this.plugin.api.projects(); new Notice('✅ Connected. ' + p.length + ' SP projects found.'); }
      catch (e) { new Notice('❌ ' + e.message, 8000); }
    }));

    new Setting(containerEl).setName('Work Log').setHeading();
    new Setting(containerEl).setName('Write the Work Log automatically')
      .setDesc('Every few minutes while Obsidian is open, copy what you tracked/finished in SP today into the daily note.')
      .addToggle((t) => t.setValue(s.autoLog).onChange(async (v) => { s.autoLog = v; await save(); }));
    new Setting(containerEl).setName('Minutes between automatic updates').setDesc('Takes effect after restarting Obsidian.')
      .addText((t) => t.setValue(String(s.logIntervalMinutes)).onChange(async (v) => { const n = parseInt(v, 10); if (n >= 5) { s.logIntervalMinutes = n; await save(); } }));
    new Setting(containerEl).setName('Catch-up days on startup').setDesc('When Obsidian starts, also refresh this many recent days (1 = today only).')
      .addText((t) => t.setValue(String(s.backfillDays)).onChange(async (v) => { const n = parseInt(v, 10); if (n >= 1 && n <= 31) { s.backfillDays = n; await save(); } }));
    new Setting(containerEl).setName('Create the daily note if it does not exist')
      .addToggle((t) => t.setValue(s.createDailyIfMissing).onChange(async (v) => { s.createDailyIfMissing = v; await save(); }));
    new Setting(containerEl).setName('Use the core "Daily notes" settings for folder, name format and template')
      .setDesc('On = whatever you set in Settings → Daily notes. Off = the three fields below.')
      .addToggle((t) => t.setValue(s.followDailyNotesSettings).onChange(async (v) => { s.followDailyNotesSettings = v; await save(); }));
    new Setting(containerEl).setName('Daily folder').addText((t) => t.setValue(s.dailyFolder).onChange(async (v) => { s.dailyFolder = v.trim(); await save(); }));
    new Setting(containerEl).setName('Daily file name format').addText((t) => t.setValue(s.dailyFormat).onChange(async (v) => { s.dailyFormat = v.trim() || 'YYYY-MM-DD'; await save(); }));
    new Setting(containerEl).setName('Daily template').addText((t) => t.setValue(s.dailyTemplate).onChange(async (v) => { s.dailyTemplate = v.trim(); await save(); }));
    new Setting(containerEl).setName('Work Log heading').setDesc('The block is placed under this heading (created if missing).')
      .addText((t) => t.setValue(s.workLogHeading).onChange(async (v) => { s.workLogHeading = v.trim() || DEFAULT_SETTINGS.workLogHeading; await save(); }));
    new Setting(containerEl).setName('Turn FlowTask\'s "Created from …" notes into clickable Obsidian links')
      .addToggle((t) => t.setValue(s.linkBackFlowTaskNotes).onChange(async (v) => { s.linkBackFlowTaskNotes = v; await save(); }));

    new Setting(containerEl).setName('Ops Log & status bar').setHeading();
    new Setting(containerEl).setName('Ops Log heading text').setDesc('Entries are added at the end of the section whose heading contains this text.')
      .addText((t) => t.setValue(s.opsLogHeading).onChange(async (v) => { s.opsLogHeading = v.trim() || 'Ops Log'; await save(); }));
    new Setting(containerEl).setName('Timestamp format').setDesc('Moment.js format. Default matches your existing logs: YYYY-MM-DD HH:mm:ss')
      .addText((t) => t.setValue(s.timestampFormat).onChange(async (v) => { s.timestampFormat = v.trim() || DEFAULT_SETTINGS.timestampFormat; await save(); }));
    new Setting(containerEl).setName('Show current SP task in the status bar').setDesc('Takes effect after restarting Obsidian.')
      .addToggle((t) => t.setValue(s.statusBar).onChange(async (v) => { s.statusBar = v; await save(); }));
    new Setting(containerEl).setName('Run setup check').setDesc('Writes "00 Command Center/Setup Check" listing anything missing.')
      .addButton((b) => b.setButtonText('Run').onClick(() => this.plugin.setupCheck()));
  }
}

module.exports = SpBridgePlugin;
module.exports.default = SpBridgePlugin;
module.exports._internals = { parseCheckbox, cleanTitle, buildWorkEntries, renderWorkLog, upsertBlock, opsLogInsertIndex, fmtMinutes, SpApi };
