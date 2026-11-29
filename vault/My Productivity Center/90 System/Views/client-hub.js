// client-hub.js — rendered at the top of every client note by:
//   ```dataviewjs
//   await dv.view("90 System/Views/client-hub")
//   ```
const cur = dv.current();
const bn = (x) => String((x && x.path) || x || '').split('/').pop().replace(/\.md$/i, '');
const here = bn(cur.file.path);
const today = moment().startOf('day');
const toM = (d) => { if (!d) return null; if (typeof d.toMillis === 'function') return moment(d.toMillis()); const m = moment(String(d), ['YYYY-MM-DD', moment.ISO_8601], true); return m.isValid() ? m : null; };
const money = (n) => '&#36;' + Math.round(n || 0).toLocaleString('en-US');
const hrs = (min) => (min / 60).toFixed(min >= 600 ? 0 : 1) + ' h';
const linksTo = (v, name) => [].concat(v || []).some((x) => x && bn(x) === name);
const clean = (s) => String(s || '').replace(/%%[^%]*%%/g, '').replace(/[\u{1F4C5}\u{23F3}\u{2705}\u{2795}\u{1F6EB}]️?\s*\d{4}-\d{2}-\d{2}/gu, '').replace(/[\[(][\w-]+::[^\])]*[\])]/g, '').replace(/#payment/g, '').replace(/\s{2,}/g, ' ').trim();
const STATUS = { prospect: 'Prospect', active: 'Active', dormant: 'Dormant', former: 'Former', lead: 'Lead', proposal: 'Proposal', 'on-hold': 'On hold', delivered: 'Delivered', closed: 'Closed', lost: 'Lost' };
const chip = (s) => `<span class="spo-chip spo-st-${String(s || 'none').toLowerCase()}">${STATUS[String(s || '').toLowerCase()] || (s || '—')}</span>`;
const flag = (due) => {
  if (!due) return '<span class="spo-flag spo-f-none">○ no date</span>';
  const d = due.diff(today, 'days');
  if (d < 0) return `<span class="spo-flag spo-f-over">● ${-d}d overdue</span>`;
  if (d === 0) return '<span class="spo-flag spo-f-today">● today</span>';
  if (d <= 2) return `<span class="spo-flag spo-f-soon">● in ${d}d</span>`;
  return `<span class="spo-flag spo-f-later">● ${due.format('MMM D')}</span>`;
};

// ---------- data ----------
const projects = dv.pages().where((p) => p.type === 'project' && linksTo(p.client, here));
const projectNames = new Set(projects.array().map((p) => bn(p.file.path)));
const live = projects.where((p) => !['lost', 'closed'].includes(String(p.status || '').toLowerCase()));
const active = projects.where((p) => String(p.status || '').toLowerCase() === 'active');
const contracted = projects.where((p) => ['active', 'on-hold', 'delivered', 'closed'].includes(String(p.status || '').toLowerCase()) && String(p.billing || 'fixed').toLowerCase() !== 'retainer')
  .array().reduce((s, p) => s + (Number(p.fee) || 0), 0);
const mrr = active.where((p) => String(p.billing || '').toLowerCase() === 'retainer').array().reduce((s, p) => s + (Number(p.fee) || 0), 0);
const allTasks = projects.flatMap((p) => (p.file.tasks || dv.array([])).array().map((t) => ({ t, p })));
const pays = allTasks.where((x) => (x.t.tags || []).includes('#payment'));
const unpaid = pays.where((x) => !x.t.completed);
const outstanding = unpaid.array().reduce((s, x) => s + (Number(x.t.amount) || 0), 0);
const overduePay = unpaid.where((x) => { const d = toM(x.t.due); return d && d.isBefore(today); });
const openDel = allTasks.where((x) => !(x.t.tags || []).includes('#payment') && !x.t.completed && !['lost', 'closed', 'delivered'].includes(String(x.p.status || '').toLowerCase()));
const work = dv.pages().where((p) => p.type === 'daily').flatMap((p) =>
  (p.file.lists || dv.array([])).where((l) => l.minutes !== undefined && (linksTo(l.client, here) || [].concat(l.project || []).some((x) => x && projectNames.has(bn(x))))).map((l) => ({ l, p })).array());
const min90 = work.where((w) => { const d = toM(w.p.date); return d && today.diff(d, 'days') <= 90; }).array().reduce((s, w) => s + (Number(w.l.minutes) || 0), 0);
const lastWork = work.array().map((w) => toM(w.p.date)).filter(Boolean).sort((a, b) => b - a)[0];

// ---------- cards ----------
const wrap = dv.container.createDiv({ cls: 'spo-cards' });
const card = (label, value, sub, cls) => {
  const c = wrap.createDiv({ cls: 'spo-card ' + (cls || '') });
  c.createDiv({ cls: 'spo-card-label', text: label });
  dv.el('div', value, { container: c, cls: 'spo-card-value' });
  if (sub) dv.el('div', sub, { container: c, cls: 'spo-card-sub' });
};
card('Client status', chip(cur.status), (cur.engagement || 'one-off') + (cur.review ? ' · ⚠️ <b>review: true</b>' : ''));
card('Projects', String(live.length), active.length + ' active · ' + (projects.length - live.length) + ' closed/lost');
card('Contracted (fixed fees)', money(contracted), mrr ? '+ ' + money(mrr) + '/mo retainer' : 'active + delivered + closed');
card('Outstanding', money(outstanding), overduePay.length ? `<span class="spo-f-over">● ${overduePay.length} overdue</span>` : unpaid.length + ' unpaid line(s)', overduePay.length ? 'spo-alert' : '');
card('Time (90 days)', hrs(min90), lastWork ? 'last worked ' + lastWork.format('MMM D') : 'no tracked time yet');
card('SP project', cur.sp_project ? '<code>' + cur.sp_project + '</code>' : '<span class="spo-muted">not set</span>', cur.contact ? String(cur.contact) : '');

// ---------- open deliverables across this client's projects ----------
if (openDel.length) {
  dv.header(4, '🚦 Open deliverables');
  const rows = openDel.array().map((x) => ({ ...x, due: toM(x.t.due) }))
    .sort((a, b) => (a.due ? a.due.valueOf() : 9e15) - (b.due ? b.due.valueOf() : 9e15)).slice(0, 12)
    .map((x) => [flag(x.due), x.t.link ? x.t.link.withDisplay(clean(x.t.text)) : clean(x.t.text), x.p.file.link]);
  dv.table(['', 'Deliverable', 'Project'], rows);
}

// ---------- payments due ----------
if (unpaid.length) {
  dv.header(4, '💵 Payments not yet received');
  dv.table(['', 'Payment', 'Amount', 'Invoiced', 'Project'], unpaid.array().map((x) => ({ ...x, due: toM(x.t.due) }))
    .sort((a, b) => (a.due ? a.due.valueOf() : 9e15) - (b.due ? b.due.valueOf() : 9e15))
    .map((x) => [flag(x.due), clean(x.t.text), money(Number(x.t.amount) || 0), x.t.invoiced ? (toM(x.t.invoiced) ? toM(x.t.invoiced).format('MMM D') : String(x.t.invoiced)) : '—', x.p.file.link]));
}

// ---------- Claude sessions ----------
const sessions = dv.pages().where((p) => p.type === 'session' && (linksTo(p.client, here) || [].concat(p.project || [], p.projects || []).some((x) => x && projectNames.has(bn(x))))).array()
  .sort((a, b) => String(b.started || b.date || '').localeCompare(String(a.started || a.date || '')));
if (sessions.length) {
  const mins = sessions.reduce((s, p) => s + (Number(p.active_minutes) || 0), 0);
  dv.header(4, '🤖 Claude sessions (' + sessions.length + ' · ' + hrs(mins) + ')');
  dv.table(['Date', 'Session', 'Project', 'Active'], sessions.slice(0, 12).map((p) => [
    toM(p.date) ? toM(p.date).format('MMM D, YYYY') : '', p.file.link, [].concat(p.project || [])[0] || '', (Number(p.active_minutes) || 0) + ' min']));
}
