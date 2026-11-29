// project-hub.js — rendered at the top of every project note by:
//   ```dataviewjs
//   await dv.view("90 System/Views/project-hub")
//   ```
// Edit this ONE file to change how every project note's dashboard looks.
const cur = dv.current();
const bn = (x) => String((x && x.path) || x || '').split('/').pop().replace(/\.md$/i, '');
const here = bn(cur.file.path);
const today = moment().startOf('day');
const toM = (d) => { if (!d) return null; if (typeof d.toMillis === 'function') return moment(d.toMillis()); const m = moment(String(d), ['YYYY-MM-DD', moment.ISO_8601], true); return m.isValid() ? m : null; };
const money = (n) => '&#36;' + Math.round(n || 0).toLocaleString('en-US'); // &#36; = $ (a bare $ can trigger math rendering)
const hrs = (min) => (min / 60).toFixed(min >= 600 ? 0 : 1) + ' h';
const linksHere = (v) => [].concat(v || []).some((x) => x && bn(x) === here);
const clean = (s) => String(s || '').replace(/%%[^%]*%%/g, '').replace(/[\u{1F4C5}\u{23F3}\u{2705}\u{2795}\u{1F6EB}]️?\s*\d{4}-\d{2}-\d{2}/gu, '').replace(/[\[(][\w-]+::[^\])]*[\])]/g, '').replace(/#payment/g, '').replace(/\s{2,}/g, ' ').trim();
const STATUS = { lead: 'Lead', proposal: 'Proposal', active: 'Active', 'on-hold': 'On hold', delivered: 'Delivered', closed: 'Closed', lost: 'Lost' };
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
const tasks = cur.file.tasks || dv.array([]);
const payments = tasks.where((t) => (t.tags || []).includes('#payment'));
const deliverables = tasks.where((t) => !(t.tags || []).includes('#payment'));
const openDel = deliverables.where((t) => !t.completed);
const paid = payments.where((t) => t.completed).array().reduce((s, t) => s + (Number(t.amount) || 0), 0);
const unpaidList = payments.where((t) => !t.completed);
const unpaid = unpaidList.array().reduce((s, t) => s + (Number(t.amount) || 0), 0);
const overduePay = unpaidList.where((t) => { const d = toM(t.due); return d && d.isBefore(today); });

const work = dv.pages().where((p) => p.type === 'daily').flatMap((p) =>
  (p.file.lists || dv.array([])).where((l) => l.minutes !== undefined && linksHere(l.project)).map((l) => ({ l, p })).array());
const totalMin = work.array().reduce((s, w) => s + (Number(w.l.minutes) || 0), 0);
const last30 = work.where((w) => { const d = toM(w.p.date); return d && today.diff(d, 'days') <= 30; }).array().reduce((s, w) => s + (Number(w.l.minutes) || 0), 0);

// ---------- cards ----------
const fee = Number(cur.fee) || 0;
const retainer = String(cur.billing || '').toLowerCase() === 'retainer';
const deadline = toM(cur.deadline);
const wrap = dv.container.createDiv({ cls: 'spo-cards' });
const card = (label, value, sub, cls) => {
  const c = wrap.createDiv({ cls: 'spo-card ' + (cls || '') });
  c.createDiv({ cls: 'spo-card-label', text: label });
  dv.el('div', value, { container: c, cls: 'spo-card-value' });
  if (sub) dv.el('div', sub, { container: c, cls: 'spo-card-sub' });
};
const clientName = (lnk) => (lnk && lnk.path ? lnk.path.split('/').pop().replace(/\.md$/, '').replace(/^Client - /, '') : '');
card('Status', chip(cur.status), cur.review ? '⚠️ <b>review: true</b> — confirm properties, then untick' : (cur.start ? 'started ' + toM(cur.start).format('MMM D, YYYY') : ''));
card('Client', cur.client && cur.client.path ? cur.client.withDisplay(clientName(cur.client)) : '<span class="spo-muted">not set</span>', cur.sp_tag ? 'SP tag: <code>' + cur.sp_tag + '</code>' : '⚠️ no <code>sp_tag</code>');
card(retainer ? 'Retainer' : 'Fixed fee', fee ? money(fee) + (retainer ? '<span class="spo-unit">/mo</span>' : '') : '<span class="spo-muted">—</span>', String(cur.billing || 'fixed'));
card('Paid / Outstanding', money(paid) + ' <span class="spo-muted">/</span> ' + money(unpaid), overduePay.length ? `<span class="spo-f-over">● ${overduePay.length} overdue</span>` : (payments.length ? payments.length + ' payment line(s)' : 'add lines under 💵 Payments'), overduePay.length ? 'spo-alert' : '');
card('Deadline', deadline ? deadline.format('MMM D, YYYY') : '<span class="spo-muted">—</span>', deadline && !['delivered', 'closed', 'lost'].includes(String(cur.status).toLowerCase()) ? flag(deadline) : '');
card('Time tracked', hrs(totalMin), hrs(last30) + ' in last 30 days');

// ---------- open deliverables summary ----------
if (openDel.length) {
  const sorted = openDel.array().map((t) => ({ t, due: toM(t.due) })).sort((a, b) => (a.due ? a.due.valueOf() : 9e15) - (b.due ? b.due.valueOf() : 9e15));
  const overdue = sorted.filter((x) => x.due && x.due.isBefore(today)).length;
  dv.el('div', `<b>${openDel.length}</b> open deliverable(s)` + (overdue ? ` · <span class="spo-f-over">● ${overdue} overdue</span>` : '') + ` · ${deliverables.length - openDel.length} done`, { cls: 'spo-line' });
  dv.table(['', 'Next up', 'Due'], sorted.slice(0, 5).map((x) => [flag(x.due), (x.t.link ? x.t.link.withDisplay(clean(x.t.text)) : clean(x.t.text)), x.due ? x.due.format('ddd MMM D') : '']));
}

// ---------- recent work ----------
if (work.length) {
  dv.header(4, '⏱ Recent work (from Super Productivity)');
  const rows = work.array().sort((a, b) => (toM(b.p.date)?.valueOf() || 0) - (toM(a.p.date)?.valueOf() || 0)).slice(0, 10)
    .map((w) => [w.p.file.link, clean(w.l.text).replace(/^.*min\s*·\s*/, ''), (Number(w.l.minutes) || 0) + ' min']);
  dv.table(['Day', 'Task', 'Time'], rows);
}

// ---------- Claude sessions ----------
const sessions = dv.pages().where((p) => p.type === 'session' && [].concat(p.project || [], p.projects || []).some((x) => x && bn(x) === here)).array()
  .sort((a, b) => String(b.started || b.date || '').localeCompare(String(a.started || a.date || '')));
if (sessions.length) {
  const mins = sessions.reduce((s, p) => s + (Number(p.active_minutes) || 0), 0);
  dv.header(4, '🤖 Claude sessions (' + sessions.length + ' · ' + hrs(mins) + ')');
  dv.table(['Date', 'Session', 'Active', 'Prompts', 'Transcript'], sessions.slice(0, 12).map((p) => [
    toM(p.date) ? toM(p.date).format('MMM D, YYYY') : '', p.file.link, (Number(p.active_minutes) || 0) + ' min', p.prompts || '', p.transcript || '']));
}
