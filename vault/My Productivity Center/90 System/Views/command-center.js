// command-center.js — the business overview on "00 Command Center/Command Center".
//   ```dataviewjs
//   await dv.view("90 System/Views/command-center")
//   ```
const today = moment().startOf('day');
const toM = (d) => { if (!d) return null; if (typeof d.toMillis === 'function') return moment(d.toMillis()); const m = moment(String(d), ['YYYY-MM-DD', moment.ISO_8601], true); return m.isValid() ? m : null; };
const money = (n) => '&#36;' + Math.round(n || 0).toLocaleString('en-US');
const hrs = (min) => (min / 60).toFixed(min >= 600 ? 0 : 1) + ' h';
const st = (p) => String(p.status || '').toLowerCase();
const clean = (s) => String(s || '').replace(/%%[^%]*%%/g, '').replace(/[\u{1F4C5}\u{23F3}\u{2705}\u{2795}\u{1F6EB}]️?\s*\d{4}-\d{2}-\d{2}/gu, '').replace(/[\[(][\w-]+::[^\])]*[\])]/g, '').replace(/#payment/g, '').replace(/\s{2,}/g, ' ').trim();
const flag = (due) => {
  if (!due) return '<span class="spo-flag spo-f-none">○ no date</span>';
  const d = due.diff(today, 'days');
  if (d < 0) return `<span class="spo-flag spo-f-over">● ${-d}d overdue</span>`;
  if (d === 0) return '<span class="spo-flag spo-f-today">● today</span>';
  if (d <= 2) return `<span class="spo-flag spo-f-soon">● in ${d}d</span>`;
  return `<span class="spo-flag spo-f-later">● ${due.format('ddd MMM D')}</span>`;
};
const clientOf = (p) => (p.client && p.client.path ? p.client.withDisplay(p.client.path.split('/').pop().replace(/\.md$/, '').replace(/^Client - /, '')) : '—');

// ---------- data ----------
const projects = dv.pages().where((p) => p.type === 'project');
const active = projects.where((p) => st(p) === 'active');
const pipeline = projects.where((p) => ['lead', 'proposal'].includes(st(p)));
const fixedFee = (p) => (String(p.billing || 'fixed').toLowerCase() === 'retainer' ? 0 : Number(p.fee) || 0);
const mrr = active.where((p) => String(p.billing || '').toLowerCase() === 'retainer').array().reduce((s, p) => s + (Number(p.fee) || 0), 0);
const allTasks = projects.flatMap((p) => (p.file.tasks || dv.array([])).array().map((t) => ({ t, p })));
const pays = allTasks.where((x) => (x.t.tags || []).includes('#payment') && st(x.p) !== 'lost');
const unpaid = pays.where((x) => !x.t.completed);
const overduePay = unpaid.where((x) => { const d = toM(x.t.due); return d && d.isBefore(today); });
const paidThisMonth = pays.where((x) => x.t.completed && x.t.completion && toM(x.t.completion).isSame(today, 'month'));
const sum = (arr, f) => arr.array().reduce((s, x) => s + (Number(f(x)) || 0), 0);
const dailies = dv.pages().where((p) => p.type === 'daily' && p.date);
const weekStart = moment().startOf('isoWeek');
const thisWeek = sum(dailies.where((p) => !toM(p.date).isBefore(weekStart)), (p) => p.work_minutes);
const lastWeek = sum(dailies.where((p) => { const d = toM(p.date); return !d.isBefore(moment(weekStart).subtract(7, 'days')) && d.isBefore(weekStart); }), (p) => p.work_minutes);

// ---------- KPI cards ----------
const wrap = dv.container.createDiv({ cls: 'spo-cards spo-kpis' });
const card = (label, value, sub, cls) => {
  const c = wrap.createDiv({ cls: 'spo-card ' + (cls || '') });
  c.createDiv({ cls: 'spo-card-label', text: label });
  dv.el('div', value, { container: c, cls: 'spo-card-value' });
  if (sub) dv.el('div', sub, { container: c, cls: 'spo-card-sub' });
};
card('🟢 Active projects', String(active.length), money(sum(active, fixedFee)) + ' in fixed fees', 'spo-k-active');
card('🟡 Pipeline', String(pipeline.length), money(sum(pipeline, (p) => Number(p.fee) || 0)) + ' if all are won', 'spo-k-pipe');
card('💵 Outstanding', money(sum(unpaid, (x) => x.t.amount)), overduePay.length ? `<span class="spo-f-over">● ${money(sum(overduePay, (x) => x.t.amount))} overdue</span>` : unpaid.length + ' unpaid payment line(s)', overduePay.length ? 'spo-alert' : 'spo-k-money');
card('✅ Received this month', money(sum(paidThisMonth, (x) => x.t.amount)), paidThisMonth.length + ' payment(s)', 'spo-k-money');
card('🔁 Monthly retainers', money(mrr), mrr ? 'active retainer projects' : 'none yet', 'spo-k-pipe');
card('⏱ Tracked this week', hrs(thisWeek), 'last week ' + hrs(lastWeek), 'spo-k-time');

// ---------- deliverables ----------
const horizon = moment(today).add(7, 'days');
const open = allTasks.where((x) => !(x.t.tags || []).includes('#payment') && !x.t.completed && ['active', 'on-hold'].includes(st(x.p)));
const dated = open.array().map((x) => ({ ...x, due: toM(x.t.due) })).filter((x) => x.due && !x.due.isAfter(horizon)).sort((a, b) => a.due - b.due);
const undated = open.array().filter((x) => !toM(x.t.due)).length;
dv.header(3, '🚦 Deliverables — overdue and next 7 days');
if (dated.length) {
  dv.table(['', 'Deliverable', 'Project', 'Client'], dated.slice(0, 25).map((x) => [flag(x.due), x.t.link ? x.t.link.withDisplay(clean(x.t.text)) : clean(x.t.text), x.p.file.link, clientOf(x.p)]));
} else dv.el('div', '🎉 Nothing due in the next 7 days.', { cls: 'spo-line' });
dv.el('div', `${open.length} open deliverable(s) in active projects · ${undated} without a due date`, { cls: 'spo-line spo-muted' });

// ---------- receivables ----------
dv.header(3, '💵 Receivables — payments not yet received');
if (unpaid.length) {
  dv.table(['', 'Payment', 'Amount', 'Invoiced', 'Project', 'Client'], unpaid.array().map((x) => ({ ...x, due: toM(x.t.due) }))
    .sort((a, b) => (a.due ? a.due.valueOf() : 9e15) - (b.due ? b.due.valueOf() : 9e15))
    .map((x) => [flag(x.due), clean(x.t.text), money(Number(x.t.amount) || 0), x.t.invoiced ? (toM(x.t.invoiced) ? toM(x.t.invoiced).format('MMM D') : String(x.t.invoiced)) : '—', x.p.file.link, clientOf(x.p)]));
} else dv.el('div', 'No unpaid payment lines. Add them under "💵 Payments" in each project note.', { cls: 'spo-line spo-muted' });

// ---------- time by client, last 7 days ----------
dv.header(3, '⏱ Where the time went — last 7 days');
const since = moment(today).subtract(6, 'days');
const byClient = new Map();
for (const p of dailies.where((d) => !toM(d.date).isBefore(since)).array()) {
  for (const l of (p.file.lists || dv.array([])).array()) {
    if (l.minutes === undefined) continue;
    const c = [].concat(l.client || [])[0];
    const key = c && c.path ? String(c.path).split('/').pop().replace(/\.md$/i, '') : '(not linked to a client) ' + (l.sp_project || '');
    const cur = byClient.get(key) || { link: c && c.path ? c.withDisplay(c.path.split('/').pop().replace(/\.md$/, '').replace(/^Client - /, '')) : key, min: 0 };
    cur.min += Number(l.minutes) || 0; byClient.set(key, cur);
  }
}
const rowsT = [...byClient.values()].sort((a, b) => b.min - a.min);
if (rowsT.length) {
  const max = rowsT[0].min || 1;
  const box = dv.container.createDiv({ cls: 'spo-bars' });
  for (const r of rowsT) {
    const row = box.createDiv({ cls: 'spo-bar-row' });
    dv.el('div', r.link, { container: row, cls: 'spo-bar-label' });
    const track = row.createDiv({ cls: 'spo-bar-track' });
    const bar = track.createDiv({ cls: 'spo-bar' }); bar.style.width = Math.max(2, Math.round((r.min / max) * 100)) + '%';
    row.createDiv({ cls: 'spo-bar-value', text: hrs(r.min) });
  }
} else dv.el('div', 'No tracked time in the last 7 days yet. Start a timer in Super Productivity; SP+Obsidian Bridge copies it here automatically.', { cls: 'spo-line spo-muted' });

// ---------- Claude sessions ----------
dv.header(3, '🤖 Claude sessions — last 14 days');
const sinceS = moment(today).subtract(13, 'days');
const sess = dv.pages().where((p) => p.type === 'session' && toM(p.date) && !toM(p.date).isBefore(sinceS)).array()
  .sort((a, b) => String(b.started || b.date || '').localeCompare(String(a.started || a.date || '')));
if (sess.length) {
  dv.table(['Date', 'Session', 'Client', 'Project', 'Active'], sess.map((p) => [toM(p.date).format('ddd MMM D'), p.file.link,
    p.client && p.client.path ? clientOf(p) : (p.client || ''), [].concat(p.project || [])[0] || '', (Number(p.active_minutes) || 0) + ' min']));
} else dv.el('div', 'No Claude sessions logged in the last 14 days. In any Claude session, say “log this session”.', { cls: 'spo-line spo-muted' });
