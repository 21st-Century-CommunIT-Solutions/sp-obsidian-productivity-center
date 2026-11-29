// focus-panel.js — compact list for the right sidebar ("00 Command Center/Focus Panel").
const today = moment().startOf('day');
const toM = (d) => { if (!d) return null; if (typeof d.toMillis === 'function') return moment(d.toMillis()); const m = moment(String(d), ['YYYY-MM-DD', moment.ISO_8601], true); return m.isValid() ? m : null; };
const st = (p) => String(p.status || '').toLowerCase();
const clean = (s) => String(s || '').replace(/%%[^%]*%%/g, '').replace(/[\u{1F4C5}\u{23F3}\u{2705}\u{2795}\u{1F6EB}]️?\s*\d{4}-\d{2}-\d{2}/gu, '').replace(/[\[(][\w-]+::[^\])]*[\])]/g, '').replace(/#payment/g, '').replace(/\s{2,}/g, ' ').trim();
const dot = (due) => { const d = due.diff(today, 'days'); return d < 0 ? '🔴' : d === 0 ? '🟠' : d <= 2 ? '🟡' : '🟢'; };

// What is Super Productivity tracking right now? (asks the SP+Obsidian Bridge plugin, if it is running)
const bridge = app.plugins && app.plugins.plugins && app.plugins.plugins['sp-obsidian-bridge'];
if (bridge && bridge.api) {
  try {
    const t = await bridge.api.current();
    dv.el('div', t && t.title ? '⏱ **Now:** ' + t.title : '⏸ Not tracking', { cls: 'spo-now' });
  } catch (e) { dv.el('div', '○ Super Productivity offline', { cls: 'spo-now spo-muted' }); }
}

const projects = dv.pages().where((p) => p.type === 'project' && ['active', 'on-hold'].includes(st(p)));
const items = projects.flatMap((p) => (p.file.tasks || dv.array([])).array().map((t) => ({ t, p, due: toM(t.due) })))
  .where((x) => !x.t.completed && x.due && !x.due.isAfter(moment(today).add(2, 'days')))
  .array().sort((a, b) => a.due - b.due);
dv.header(5, 'Due now (≤ 2 days)');
if (items.length) {
  dv.list(items.map((x) => dot(x.due) + ' ' + (x.t.link ? x.t.link.withDisplay(clean(x.t.text)) : clean(x.t.text)) + ' · ' + x.p.file.name + ((x.t.tags || []).includes('#payment') ? ' 💵' : '')));
} else dv.el('div', 'Nothing due. 🎉', { cls: 'spo-muted' });
