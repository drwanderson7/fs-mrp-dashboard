// The Line Report email: a short summary that reads well in Outlook and on a phone
// (plain tables and inline styles only), with the full printable report attached as a PDF.
const C = { navy: '#1E2A3A', bg: '#F5F6F8', border: '#E2E4E8', text: '#1A1A2E', muted: '#1A1A2E', blue: '#2563EB',
  green: '#16A34A', yellow: '#CA8A04', orange: '#EA580C', red: '#DC2626', purple: '#7C3AED' };
const URG = { CRITICAL: [C.red, '#FEF2F2'], EXPEDITE: [C.purple, '#F5F3FF'], HIGH: [C.orange, '#FFF7ED'], MEDIUM: [C.yellow, '#FEFCE8'], LOW: [C.green, '#F0FDF4'], NONE: [C.green, '#F0FDF4'] };
const ORDER = { EXPEDITE: 0, CRITICAL: 1, HIGH: 2, MEDIUM: 3, LOW: 4, NONE: 5 };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const F = "font-family:'Segoe UI',Arial,sans-serif;";
const tag = (u) => { const [c, b] = URG[u] || [C.muted, '#F0F1F3']; return `<span style="${F}display:inline-block;font-size:10px;font-weight:700;color:${c};background:${b};border:1px solid ${c};border-radius:3px;padding:0 4px;white-space:nowrap">${u === 'NONE' ? 'CLEAR' : esc(u)}</span>`; };
const th = (t, right) => `<th style="${F}font-size:10px;font-weight:700;color:${C.muted};text-transform:uppercase;letter-spacing:.04em;text-align:${right ? 'right' : 'left'};padding:6px 8px;background:#F0F1F3;border-bottom:1px solid ${C.border}">${t}</th>`;
const td = (v, s = '') => `<td style="${F}font-size:12px;color:${C.text};padding:6px 8px;border-bottom:1px solid ${C.border};vertical-align:top;${s}">${v}</td>`;
const fmtDay = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };
const shortLine = (l) => (/^Line\s+(\d+)$/i.exec(l) ? 'L' + /^Line\s+(\d+)$/i.exec(l)[1] : l || 'Not on schedule');

// st = engine.stats(lines, weeks); info = {kind, today, weeks, urgentOnly, mrp, sched, site, settingsLine, stale, pdf}

// ─────────────────────────────────────────────────────────────────────────────
// 2.39: the action email. One screen for buyers, production leads and management:
// headline numbers with the change since the last report, what changed, what to do today, and each line.
// ed = emailData() from the dashboard; prev = the last saved day before today (or null); trend = saved days (weekly).
// info = {kind, weeks, mrp, sched, site, settingsLine, stale, pdf, pdfError}
const T = { red: '#FDECEC', orange: '#FFF1E6', yellow: '#FDF6DD', green: '#E9F7EE', blue: '#EAF1FE', purple: '#F1ECFD', gray: '#F0F1F3' };
const day = (iso) => { if (!iso) return '—'; const [y, m, d] = String(iso).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };
const n0 = (v) => Number(v || 0).toLocaleString('en-US');

function delta(now, before, upIsBad = true) {
  if (before == null) return '';
  const d = now - before;
  if (!d) return `<span style="${F}font-size:11px;font-weight:600;color:${C.text};background:${T.gray};border-radius:10px;padding:1px 7px;white-space:nowrap">no change</span>`;
  const bad = upIsBad ? d > 0 : d < 0;
  return `<span style="${F}font-size:11px;font-weight:700;color:${bad ? '#B91C1C' : '#15803D'};background:${bad ? T.red : T.green};border-radius:10px;padding:1px 7px;white-space:nowrap">${d > 0 ? '▲' : '▼'} ${n0(Math.abs(d))}</span>`;
}
function tile(label, n, sub, col, tint, dl) {
  return `<td width="20%" valign="top" style="padding:3px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${tint};border:1px solid ${C.border};border-radius:8px">
  <tr><td style="${F}padding:8px 9px">
    <div style="font-size:11px;font-weight:700;color:${C.text}">${label}</div>
    <div style="white-space:nowrap;margin-top:1px"><span style="font-size:25px;font-weight:700;color:${col};line-height:1.2">${n}</span>${dl ? ' &nbsp;' + dl : ''}</div>
    <div style="font-size:11px;color:${C.text};line-height:1.35">${sub}</div></td></tr></table></td>`;
}
function band(title, sub, tint, col) {
  return `<tr><td style="padding:12px 0 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="${F}background:${tint};border-radius:6px;padding:6px 12px">
    <span style="font-size:14px;font-weight:700;color:${col}">${title}</span>${sub ? `<span style="font-size:12px;color:${C.text}"> &nbsp;·&nbsp; ${sub}</span>` : ''}</td></tr></table></td></tr>`;
}
const grid = (head, rows) => `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid ${C.border};background:#fff">
  <tr>${head}</tr>${rows}</table></td></tr>`;
const zrow = (i, cells) => `<tr style="background:${i % 2 ? '#FAFAFB' : '#fff'}">${cells}</tr>`;
const note = (t) => `<tr><td style="${F}font-size:12px;color:${C.text};padding:5px 2px">${t}</td></tr>`;
const part = (code, desc) => `<b>${esc(code)}</b>${desc ? `<br><span style="font-size:11px;color:${C.text}">${esc(String(desc).slice(0, 34))}</span>` : ''}`;
const link = (site, tab, text) => site ? `<a href="${esc(site.replace(/#.*$/, ''))}#tab=${tab}" style="color:${C.blue};font-weight:600;text-decoration:none">${text}</a>` : text;

export function buildActionEmail(ed, prev, trend, info) {
  const weekly = info.kind === 'weekly';
  const h = ed.head, p = prev && prev.email ? prev.email : null, ph = p ? p.head : null;
  const title = weekly ? 'Weekly Purchasing & Build Report' : 'Daily Purchasing & Build Report';
  const since = p ? (weekly ? `since ${day(prev.date)}` : `since ${day(prev.date)}`) : '';

  // 2.40: one screen. 1. headline (order / pull in count only parts holding up a trailer in the window)
  const tiles = tile('Not ready to build', n0(h.nr), `of ${n0(h.open)} trailers: ${n0(h.risk)} short, ${n0(h.wait)} waiting on late POs`, C.red, '#FEF6F6', delta(h.nr, ph && ph.nr))
    + tile('Overdue, not ready', n0(h.nrOver), 'past the due date', C.orange, '#FFF9F3', delta(h.nrOver, ph && ph.nrOver))
    + tile('Past-due parts', n0(h.chase), 'ordered, not received: chase these', '#A16207', '#FFFBEB', delta(h.chase, ph && ph.chase))
    + tile('Parts to order', n0(h.orderB), h.both ? `${n0(h.both)} also need a pull-in` : 'holding up a trailer', C.blue, '#F5F8FF', delta(h.orderB, ph && ph.orderB))
    + tile('Parts to pull in', n0(h.pullT), 'PO arrives too late', C.purple, '#F8F5FF', delta(h.pullT, ph && ph.pullT));

  // 2. what changed: one line each, only what moved
  let changed = '';
  if (p && p.keys) {
    const diff = (a, b) => { const B = new Set(b || []); return (a || []).filter((x) => !B.has(x)); };
    const SH = { ...(p.info && p.info.short || {}), ...ed.info.short }, RK = { ...(p.info && p.info.risk || {}), ...ed.info.risk };
    const byHeld = (a, b) => ((SH[b] || [])[2] || 0) - ((SH[a] || [])[2] || 0) || a.localeCompare(b);
    const byDue = (a, b) => String((RK[a] || [])[0] || '').localeCompare(String((RK[b] || [])[0] || '')) || a.localeCompare(b);
    const ft = (t) => `${esc(t)} (${esc(shortLine((RK[t] || [])[1]))})`, fp = (c) => `${esc(c)} ${esc(String((SH[c] || [])[0] || '').slice(0, 18).trim())}`;
    const item = (list, label, col, fmt, sort, cap) => list.length ? `<b style="color:${col}">${n0(list.length)} ${label}:</b> ${list.slice().sort(sort).slice(0, cap).map(fmt).join(', ')}${list.length > cap ? ` +${n0(list.length - cap)} more` : ''}` : '';
    const G = '#15803D', D = '#B91C1C';
    // 2.52: a trailer that only came into the window since the last report isn't newly blocked
    const edge = new Date(Date.parse(prev.date + 'T00:00:00Z') + ed.weeks * 7 * 86400000).toISOString().slice(0, 10);
    // 2.54: not ready includes trailers waiting on past-due POs. A day saved before 2.54 only has the short ones, so those are compared with short ones.
    const all = (k) => [...(k.risk || []), ...(k.wait || [])], was = all(p.keys), now = p.keys.wait ? all(ed.keys) : ed.keys.risk, gone = diff(was, all(ed.keys)), W = p.keys.wait ? ['newly not ready', 'not ready', 'now ready (parts in, finished or moved later)'] : ['newly short of a part', 'short of a part', 'no longer short (parts in, finished or moved later)'];
    const added = diff(now, was), into = added.filter((t) => ((RK[t] || [])[0] || '') > edge), newly = added.filter((t) => !into.includes(t));
    const rows = [item(newly, W[0], D, ft, byDue, 6), item(into, `came into the ${ed.weeks}-week window ${W[1]}`, D, ft, byDue, 6), item(gone, W[2], G, ft, byDue, 6),
      item(diff(ed.keys.short, p.keys.short), 'parts newly short', D, fp, byHeld, 3), item(diff(p.keys.short, ed.keys.short), 'parts no longer short', G, fp, byHeld, 3)].filter(Boolean);
    changed = band(`What changed ${since}`, prev.mrp && info.mrpName && prev.mrp.name === info.mrpName ? 'same MRP file' : '', T.blue, '#1D4ED8')
      + `<tr><td style="${F}font-size:12px;color:${C.text};line-height:1.65;padding:2px 10px">${rows.join('<br>') || 'Nothing changed.'}</td></tr>`;
  } else changed = band('What changed', '', T.blue, '#1D4ED8') + note('This is the first report, so there is nothing to compare yet. Changes show from the next one on.');

  // 3. 2.46: the parts that make the most trailers buildable, then what holds the most (worked out in emailData, same as Build Blockers)
  const pt = (r, inset) => td(`<b>${esc(r.code)}</b> ${esc(String(r.desc || '').slice(0, 18).trim())}`, 'white-space:nowrap' + (inset ? ';padding-left:20px' : ''));
  const sup = (v) => { v = v && v !== 'Unknown' ? v.replace(/,?\s+(COMPANY|CORPORATION|CORP|CO|INC|LLC)\b\.?(,?\s+INC\.?)?$/i, '') : '—'; return td(esc(v.length > 21 ? v.slice(0, 20).trim() + '…' : v), 'white-space:nowrap'); };
  const lineList = (a) => a.map((l, i) => (i ? (i === a.length - 1 ? ' and ' : ', ') : '') + esc(l)).join('');
  const wins = ed.wins || [];
  const num = (v, col) => td(v ? `<b${col ? ` style="color:${col}"` : ''}>${n0(v)}</b>` : '—', 'text-align:right');
  const tr = (n) => `${n0(n)} trailer${n === 1 ? '' : 's'}`;
  // 2.53: the ranked list of parts, not just the top few groups
  const holding = () => { const t = ed.top || { groups: [] }, k = t.shown;
    const head = (g) => `<tr style="background:#FFF7ED"><td colspan="3" style="${F}font-size:12px;color:${C.text};padding:5px 8px;border-bottom:1px solid ${C.border}"><b>${g.n === 1 ? 'One trailer' : `Same ${n0(g.n)} trailers`} on ${lineList(g.lines)}, all missing these ${n0(g.size)} parts</b>${g.size > g.rows.length ? ` (${g.rows.length} shown)` : ''}. Getting only one in frees nothing.</td>${num(g.n)}${num(g.od, '#B91C1C')}</tr>`;
    return band('Holding up the most trailers', k ? `top ${k} of ${n0(t.parts)} missing parts · order and pull-in quantities are for these trailers only` : '', T.orange, '#C2410C')
      + (k ? grid(th('Part') + th('To do') + th('Supplier') + th('Holds', 1) + th('Overdue', 1), t.groups.map((g) => { const many = g.size > 1;
        return (many ? head(g) : '') + g.rows.map((r) => zrow(0, pt(r, many) + td(`<b>${esc(r.act.replace(' (no open PO)', ''))}</b>`) + sup(r.vendor) + (many ? td('') + td('') : num(g.n) + num(g.od, '#B91C1C')))).join(''); }).join(''))
        + note(`These ${k} parts hold up <b>${n0(t.reach)} of the ${n0(h.nr)}</b> trailers that aren’t ready. Getting all ${k} in makes <b>${tr(t.ready)}</b> buildable; the others are missing more parts. ${link(info.site, 'blockers', 'See every part in Build Blockers')}.`) : note('No part is holding up a trailer.')); };
  const callList = () => { const c = ed.calls || []; return band('Suppliers to call', 'one call covers all of these parts', T.purple, '#6D28D9')
    + (c.length ? grid(th('Supplier') + th('Past due to chase', 1) + th('To pull in', 1) + th('To order', 1) + th('Trailers held', 1) + th('Overdue', 1), c.map((o, i) => zrow(i, td(`<b>${esc(o.v)}</b>`) + num(o.chase) + num(o.pull) + num(o.order) + num(o.trs) + num(o.od, '#B91C1C'))).join('')) : note('No supplier is holding up a trailer.')); };
  const pastDue = () => { const p = ed.past || { rows: [] }; return p.n ? band('Waiting only on past-due POs', `${n0(p.n)} trailers, ${n0(p.od)} of them overdue`, T.yellow, '#A16207')
    + note('Enough was ordered, but Sage hasn’t received it. Get a ship date, or receive it in Sage if it’s already here. Don’t reorder it.')
    + grid(th('Part') + th('Past due', 1) + th('Supplier') + th('Trailers waiting on it', 1), p.rows.map((r, i) => zrow(i, pt(r) + num(r.qty) + sup(r.vendor) + num(r.n))).join('')) : ''; };
  const act = band('Do these first', 'the only part these trailers are missing', T.green, '#15803D')
    + (wins.length ? grid(th('Part') + th('To do') + th('Supplier') + th('Makes ready', 1) + th('Overdue', 1), wins.map((w, i) =>
      zrow(i, pt(w) + td(`<b>${esc(w.act.replace(' (no open PO)', ''))}</b>`) + sup(w.vendor) + td(`<b style="color:#15803D">${tr(w.ready)}</b>`, 'text-align:right;white-space:nowrap') + num(w.overdue, '#B91C1C'))).join('')) : note('No trailer is held up by just one part.'))
    + holding() + callList() + pastDue();

  // 4. by line: one row
  const lines = band('By line', 'not ready of open · overdue = not ready and past due', T.blue, '#1D4ED8')
    + (ed.byLine.length > 8
      ? grid(th('Line') + th('Open', 1) + th('Not ready', 1) + th('Overdue', 1), ed.byLine.map((b, i) => zrow(i, td(`<b>${esc(b.line)}</b>`) + td(b.open, 'text-align:right') + td(`<b>${b.nr}</b>`, 'text-align:right') + td(b.nrOver || '—', 'text-align:right'))).join(''))
      : grid(ed.byLine.map((b) => th(esc(b.line))).join(''), `<tr>${ed.byLine.map((b) => td(`<b style="font-size:15px;color:${b.nr ? '#C2410C' : '#15803D'}">${b.nr}</b> of ${b.open}${b.nrOver ? `<br><b style="font-size:11px;color:#B91C1C">${b.nrOver} overdue</b>` : ''}`)).join('')}</tr>`));

  // 5. weekly extras: 4-week trend, push out / cancel, suppliers to call
  let wk = '';
  if (weekly) {
    const days = (trend || []).filter((d) => d.date <= ed.today);
    // the last day saved in that week (on or before the date, less than 7 days before it); none = —
    const iso = (ms) => new Date(ms).toISOString().slice(0, 10), t0 = Date.parse(ed.today + 'T00:00:00Z');
    const pick = (back) => { const cut = iso(t0 - back * 7 * 86400000), from = iso(t0 - (back + 1) * 7 * 86400000); return days.filter((d) => d.date <= cut && d.date > from).slice(-1)[0] || null; };
    const cols = [0, 1, 2, 3, 4].map((b) => [b, b ? pick(b) : { date: ed.today, shortNow: h.shortNow, trailers: { risk: h.risk, overdue: h.overdue }, expedite: h.pull, email: { head: h } }]);
    // the email's own numbers when that day has them (same lines and window as today's), otherwise the Trends numbers
    const hd = (d, k) => d.email && d.email.head ? (d.email.weeks == null || d.email.weeks === ed.weeks ? d.email.head[k] : null) : d.trailers && d.trailers[k];
    const R = [['Parts short now', (d) => d.shortNow], ['Trailers not ready', (d) => { const a = hd(d, 'nr'); if (a != null) return a; const t = d.trailers || {}; return t.risk != null && t.pd != null ? t.risk + t.pd : null; }], ['Short of a part', (d) => hd(d, 'risk')], ['Waiting on past-due POs', (d) => { const a = hd(d, 'wait'); return a != null ? a : d.trailers && d.trailers.pd; }], ['Overdue and short', (d) => hd(d, 'overdue')], ['Parts to order', (d) => d.email && d.email.head ? d.email.head.orderB : null], ['Parts to pull in', (d) => d.email && d.email.head ? d.email.head.pullT : null]];
    const trRows = R.map(([l, f], i) => zrow(i, td(`<b>${l}</b>`) + cols.map(([, d]) => td(d && f(d) != null ? n0(f(d)) : '—', 'text-align:right')).join(''))).join('');
    const pu = ed.puSum;
    wk = band('Last 4 weeks', 'from the numbers saved each weekday · order and pull in count parts holding up a trailer', T.yellow, '#A16207')
      + (days.length ? grid(th('') + cols.map(([b, d]) => th(b ? `${b} wk ago${d ? '<br>' + day(d.date) : ''}` : `Now<br>${day(ed.today)}`, 1)).join(''), trRows) : note('No saved days yet.'))
      + band('Push out / cancel', 'open PO lines that arrive too early or aren’t needed', T.orange, '#C2410C')
      + note(`${n0(pu.lines)} PO lines: <b>${n0(pu.cancel)}</b> could be cancelled, <b>${n0(pu.reduce)}</b> reduced and <b>${n0(pu.push)}</b> pushed out. ${link(info.site, 'pushout', 'Open Push Out / Cancel')}.`);
  }

  const warn = info.stale ? `<tr><td style="${F}padding:10px 14px;background:#FFF7ED;border:1px solid #FED7AA;color:#9A3412;font-size:12px;font-weight:600;border-radius:6px">⚠ ${esc(info.stale)}</td></tr><tr><td height="8"></td></tr>` : '';
  const btn = (tab, text) => info.site ? `<a href="${esc(info.site.replace(/#.*$/, ''))}#tab=${tab}" style="${F}display:inline-block;background:${C.blue};color:#fff;text-decoration:none;font-size:13px;font-weight:600;padding:9px 14px;border-radius:6px;margin:0 6px 6px 0">${text}</a>` : '';
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:${C.bg}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:16px 8px">
<table role="presentation" width="760" cellpadding="0" cellspacing="0" style="max-width:760px;width:100%">
<tr><td style="${F}background:${C.navy};color:#fff;padding:14px 18px;border-radius:8px 8px 0 0">
  <div style="font-size:19px;font-weight:700">${title} · ${esc(fmtDay(ed.today))}</div>
  <div style="font-size:12px;color:#E5E9EF;margin-top:3px">Fontaine Specialized · trailers due in the next ${ed.weeks} weeks plus overdue${p ? ` · changes ${since}` : ''}</div></td></tr>
<tr><td style="background:#fff;border:1px solid ${C.border};border-top:0;padding:14px 16px;border-radius:0 0 8px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${warn}
<tr><td style="${F}font-size:11px;color:${C.text};padding-bottom:8px">MRP: ${esc(info.mrp)} · Schedule: ${esc(info.sched)}</td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${tiles}</tr></table></td></tr>
${act}
${changed}
${lines}
${wk}
<tr><td style="padding:14px 0 2px">${btn('overview', 'Open the dashboard')}${btn('blockers', 'Build Blockers')}${btn('late-po', 'Expedite')}${btn('actions', 'Purchasing Queue')}</td></tr>
<tr><td style="${F}font-size:11px;color:${C.text};line-height:1.5;padding-top:6px">${info.pdf ? 'The full Line Report is attached as a PDF. ' : (info.pdfError ? 'The PDF could not be made today; open the dashboard for the full report. ' : '')}${esc(info.settingsLine || '')}<br>
A trailer is not ready when it is short of a part, or waiting on a past-due PO that Sage hasn’t received. Stock goes to the earliest due trailers first. Sent automatically by the MRP Dashboard.</td></tr>
</table></td></tr></table></td></tr></table></body></html>`;
  const dd = (now, before) => before == null || now === before ? '' : ` (${now > before ? '▲' : '▼'}${Math.abs(now - before)})`;
  const subject = `${weekly ? 'Weekly' : 'Daily'} report · ${day(ed.today)} · ${n0(h.nr)} trailers not ready${dd(h.nr, ph && ph.nr)}: ${n0(h.risk)} short, ${n0(h.wait)} waiting on past-due POs · ${n0(h.nrOver)} overdue`;
  return { html, subject };
}
