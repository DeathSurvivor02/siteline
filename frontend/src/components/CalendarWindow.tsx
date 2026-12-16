import { useMemo, useState } from 'react';
import { useApp } from '../state';
import type { WorkItem } from '../types';
import {
  dayAbbrev, fmtLong, fmtMmmD, fmtMmmDd, holidayFor, monthLong, parseIso, periodLabel, quarterOf, statusColor,
  toIso, typeBadge, typeShort, weekForDate, weekRange, weeklyReport,
} from '../logic';
import { DataGrid, Field, Pbar, Select, ThemeButton, Win, type Column } from './ui';

const TYPES = ['TTU (Test & Turn-Up)', 'Circuit Install', 'Low-Voltage Cabling', 'Power Pole Install', 'Site Survey', 'POS Staging & Cutover', 'Landlord / Permit Clearance', 'Other'];
const STATUSES = ['Scheduled', 'In Progress', 'Completed', 'Blocked / Delayed'];
const TODAY_ISO = '2026-10-19'; // sandbox "today" (Week 42, matching the desktop sandbox snapshot)

interface DayRow { iso: string; date: Date; week: number; items: WorkItem[]; holiday?: string }

export function CalendarWindow() {
  const { state, setWeek, setItems, saveAll, open, close } = useApp();
  const dark = state.dark;
  const [mode, setMode] = useState<'week' | 'workdays'>('week');
  const [tab, setTab] = useState(0);
  const [quarter, setQuarter] = useState('ALL');
  const [month, setMonth] = useState('9');
  const [selIso, setSelIso] = useState(() => toIso(weekRange(state.week).start).localeCompare(TODAY_ISO) <= 0 && TODAY_ISO <= toIso(weekRange(state.week).end) ? TODAY_ISO : toIso(weekRange(state.week).start));
  const [form, setForm] = useState({ type: TYPES[0], status: 'Scheduled', store: state.stores[0]?.StoreNumber ?? '', tech: state.user?.fullName ?? '', window: '08:00 - 12:00', notes: '' });
  const [notice, setNotice] = useState('');

  const report = useMemo(() => weeklyReport(state.week, state.stores, state.items), [state.week, state.stores, state.items]);
  const r = weekRange(state.week);

  const mkDay = (d: Date): DayRow => {
    const iso = toIso(d);
    return { iso, date: d, week: weekForDate(d), items: state.items.filter((w) => w.ActivityDate === iso).sort((a, b) => a.TimeWindow.localeCompare(b.TimeWindow)), holiday: holidayFor(iso) };
  };

  const days: DayRow[] = useMemo(() => {
    if (mode === 'week') return Array.from({ length: 7 }, (_, i) => mkDay(new Date(r.start.getFullYear(), r.start.getMonth(), r.start.getDate() + i)));
    // "Only days with work" across the filtered fiscal months
    const all = Array.from(new Set(state.items.map((w) => w.ActivityDate))).sort().map((iso) => mkDay(parseIso(iso)));
    return all.filter((d) => (month === 'ALL' || d.date.getMonth() === Number(month)) && (quarter === 'ALL' || quarterOf(d.week) === Number(quarter)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, state.week, state.items, month, quarter]);

  const listRows: DayRow[] = useMemo(() => {
    const rows: DayRow[] = [];
    for (let w = 37; w <= 47; w++) {
      const wr = weekRange(w);
      for (let i = 0; i < 7; i++) {
        const d = mkDay(new Date(wr.start.getFullYear(), wr.start.getMonth(), wr.start.getDate() + i));
        if (quarter !== 'ALL' && quarterOf(w) !== Number(quarter)) continue;
        if (month === 'HOL' ? !d.holiday : month !== 'ALL' && d.date.getMonth() !== Number(month)) continue;
        rows.push(d);
      }
    }
    return rows;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.items, month, quarter]);

  const sel = mkDay(parseIso(selIso));
  const store = state.stores.find((x) => x.StoreNumber === form.store);

  const setStatus = (w: WorkItem, status: string) =>
    setItems((items) => items.map((x) => (x.WorkItemId === w.WorkItemId ? { ...x, Status: status } : x)),
      { field: 'Status', prev: w.Status, next: status, target: `Store #${w.StoreNumber} — ${w.StoreName}`, storeNumber: w.StoreNumber, summary: `${w.ActivityType} on ${w.ActivityDate} marked "${status}".` });
  const remove = (w: WorkItem) =>
    setItems((items) => items.filter((x) => x.WorkItemId !== w.WorkItemId),
      { field: 'Work Order Deleted', prev: w.ActivityType, next: '—', target: `Store #${w.StoreNumber} — ${w.StoreName}`, storeNumber: w.StoreNumber, summary: `Removed ${w.ActivityType} scheduled for ${w.ActivityDate}.` });
  const add = () => {
    if (!store) return;
    const item: WorkItem = {
      WorkItemId: `WEB-${Date.now()}`, ActivityDate: selIso, FiscalYear: 2026, FiscalWeek: weekForDate(parseIso(selIso)), ActivityType: form.type,
      Title: '', StoreNumber: store.StoreNumber, StoreName: store.StoreName, BannerCode: store.BannerCode, Status: form.status,
      AssignedTo: form.tech || 'Unassigned', TimeWindow: form.window, Notes: form.notes || `${form.type} for Store #${store.StoreNumber}.`,
    };
    setItems((items) => [...items, item], { field: 'Work Order Added', prev: '—', next: form.type, target: `Store #${store.StoreNumber} — ${store.StoreName}`, storeNumber: store.StoreNumber, summary: `Scheduled ${form.type} on ${selIso} (${form.window}).` });
    setForm((f) => ({ ...f, notes: '' }));
    setNotice(`✓ Added ${typeShort(form.type)} for #${store.StoreNumber} on ${fmtMmmD(parseIso(selIso))}`);
  };

  const listCols: Column<DayRow>[] = [
    { key: 'd', header: 'DATE', width: 100, mono: true, value: (d) => d.iso },
    { key: 'day', header: 'DAY', width: 60, mono: true, value: (d) => dayAbbrev(d.date) },
    { key: 'w', header: 'WEEK', width: 70, mono: true, bold: true, value: (d) => `WK ${d.week}` },
    { key: 'p', header: '4-5-4 PERIOD', width: 140, mono: true, value: (d) => periodLabel(d.week) },
    { key: 't', header: 'TASKS', width: 60, mono: true, bold: true, value: (d) => (d.items.length ? String(d.items.length) : '—') },
    { key: 's', header: 'SCHEDULED WORK ORDERS (TTU, CIRCUITS, CABLING, POLES)', width: 420, value: (d) => d.items.map((w) => `${typeShort(w.ActivityType)} #${w.StoreNumber} (${w.Status})`).join('  •  ') || '—' },
    { key: 'h', header: 'RETAIL HOLIDAY', width: 200, value: (d) => d.holiday ?? '' },
  ];

  const taskPct = report.weekTotal ? Math.round((report.weekCompleted / report.weekTotal) * 100) : 0;
  const cats: [string, number, string, string][] = [
    ['TTU (Test & Turn-Up)', report.ttu, '#DFF6DD', '#107C10'], ['Circuit Installs', report.circuit, '#EFF6FC', '#0F6CBD'],
    ['Low-Voltage Cabling', report.cabling, '#F3F2F1', '#5B21B6'], ['Power Poles', report.poles, '#FFF4CE', '#92400E'], ['Site Surveys', report.survey, '#F3F2F1', '#075985'],
  ];

  return (
    <Win title="Schedule & Fiscal Calendar — SiteLine Store Deployment Manager" page="Field Schedule & NRF 4-5-4 Calendar" width={1500} height={900}
      right={<><span className="pill">SANDBOX DB</span><ThemeButton /></>}
      footer={<div className="statusbar blue"><span>Ready — {report.narrative}</span><span className="grow" /><span>SiteLine Store Rollout Manager</span></div>}>
      {/* Command bar */}
      <div className="toolbar" style={{ background: 'var(--login-left)' }}>
        <div className="weeksel" style={{ margin: 0 }}>
          <span className="sb" style={{ fontSize: 12, marginRight: 8 }}>Fiscal Week:</span>
          <button className="btn" onClick={() => setWeek(state.week - 1)}>◄</button>
          <Select value={String(state.week)} onChange={(v) => setWeek(Number(v))}
            options={Array.from({ length: 52 }, (_, i) => { const w = i + 1; const x = weekRange(w); return { value: String(w), label: `WK ${String(w).padStart(2, '0')} (${fmtMmmDd(x.start)} – ${fmtMmmDd(x.end)})` }; })} />
          <button className="btn" onClick={() => setWeek(state.week + 1)}>►</button>
        </div>
        <span className="grow" />
        <div className="seg">
          <button className={mode === 'week' ? 'on' : ''} onClick={() => setMode('week')}>Selected Week Only (7 Days)</button>
          <button className={mode === 'workdays' ? 'on' : ''} onClick={() => setMode('workdays')}>Only Days With Work</button>
        </div>
        <button className="btn primary" onClick={() => { saveAll('4-5-4 Calendar'); setNotice('✓ Schedule saved'); }}>💾 Save Schedule</button>
        <button className="btn" onClick={() => open({ kind: 'history' })}>🕒 Change History...</button>
        <button className="btn" onClick={close}>Close Window</button>
      </div>

      {/* Progression ribbon */}
      <div style={{ display: 'grid', gridTemplateColumns: '250px 310px 1fr', gap: 10, padding: '10px 12px 0', flexShrink: 0 }}>
        <div className="kpi">
          <div className="top"><span>WEEK {report.week} PROGRESSION</span><span style={{ color: 'var(--green)' }}>+{report.delta}% vs Wk {report.week - 1}</span></div>
          <div className="big">{report.overallPct}%</div>
          <div className="sub">{fmtMmmD(r.start)} – {fmtMmmD(r.end)} • {report.completed} Certified • {report.inProgress} In Progress • {report.blocked} Blocked</div>
        </div>
        <div className="kpi">
          <div className="top"><span>Week Work Order Completion</span></div>
          <div className="b" style={{ fontSize: 15, margin: '6px 0' }}>{report.weekCompleted} / {report.weekTotal} Completed ({taskPct}%)</div>
          <Pbar pct={taskPct} color="#0F6CBD" />
          <div className="sub" style={{ marginTop: 6 }}>Active TTU &amp; circuit turn-up execution across scheduled sites.</div>
        </div>
        <div className="kpi">
          <div className="top"><span>Selected Week Scheduled Work by Category</span></div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {cats.map(([label, n, bg, fg]) => (
              <span key={label} className="sb" style={{ background: dark ? 'var(--bg-header)' : bg, color: dark ? 'var(--text)' : fg, padding: '4px 10px', borderRadius: 2, fontSize: 11.5, border: '1px solid var(--border-light)' }}>{label}: {n}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Split workspace */}
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 12px 410px', padding: 12 }}>
        <div className="col" style={{ minHeight: 0, minWidth: 0 }}>
          <div className="filterbar" style={{ marginBottom: 8 }}>
            <span className="row"><span className="lbl">Year:</span><Select value="2026" onChange={() => undefined} style={{ width: 110 }} options={[{ value: '2026', label: 'FY 2026' }]} /></span>
            <span className="row"><span className="lbl">Quarter:</span><Select value={quarter} onChange={setQuarter} style={{ width: 130 }} options={[{ value: 'ALL', label: 'All (Q1–Q4)' }, { value: '1', label: 'Q1 (Feb–Apr)' }, { value: '2', label: 'Q2 (May–Jul)' }, { value: '3', label: 'Q3 (Aug–Oct)' }, { value: '4', label: 'Q4 (Nov–Jan)' }]} /></span>
            <span className="row"><span className="lbl">Month:</span><Select value={month} onChange={setMonth} style={{ width: 150 }} options={[{ value: 'ALL', label: 'All Months' }, ...[7, 8, 9, 10, 11].map((m) => ({ value: String(m), label: m === 9 ? 'October (Active)' : monthLong(m) })), { value: 'HOL', label: 'Holidays Only' }]} /></span>
            <span className="grow" />
            <span className="muted" style={{ fontSize: 11 }}>{mode === 'week' ? `Showing Week ${state.week}` : `${days.length} working days`}</span>
          </div>
          <div className="tabs">
            <div className={`tab${tab === 0 ? ' on' : ''}`} onClick={() => setTab(0)}>Calendar Day View (Click Day to View / Add Work)</div>
            <div className={`tab${tab === 1 ? ' on' : ''}`} onClick={() => setTab(1)}>Schedule List View (4-5-4 Fiscal Grid)</div>
          </div>
          <div className="tabpanel col">
            {tab === 0 ? (
              <>
                <div className="row" style={{ background: '#0F6CBD', color: '#fff', padding: '6px 12px', gap: 10, flexShrink: 0 }}>
                  <span className="mono b" style={{ fontSize: 11 }}>NRF 4-5-4 CALENDAR</span>
                  <span style={{ fontSize: 11, color: '#EBF3FC' }} className="grow ellipsis">Retail Standard: Weeks run Sunday to Saturday • Periods 4-5-4 • Hover day for quick specs, click to edit</span>
                  <span style={{ fontSize: 10.5, color: '#DCEBFA' }}>✨ Interactive animations active</span>
                </div>
                <div style={{ overflow: 'auto', flex: 1 }}>
                  <div className="daycards">
                    {days.map((d) => (
                      <div key={d.iso} className={`daycard${d.iso === selIso ? ' sel' : ''}`} onClick={() => setSelIso(d.iso)}
                        title={`${fmtLong(d.date)} — ${d.items.length} work order${d.items.length === 1 ? '' : 's'}`}>
                        <div className="dh">
                          <b style={{ fontSize: 13 }}>{fmtMmmD(d.date)}</b>
                          <span className="mono muted" style={{ fontSize: 10 }}>{dayAbbrev(d.date)}</span>
                          <span className="grow" />
                          {d.iso === TODAY_ISO && <span className="mini-badge" style={{ background: '#107C10', color: '#fff' }}>TODAY</span>}
                          {d.iso === selIso && <span className="mini-badge" style={{ background: '#0F6CBD', color: '#fff' }}>ACTIVE</span>}
                          <span className="mini-badge" style={{ background: 'var(--bg-header)', color: 'var(--text-2)', border: '1px solid var(--border-light)' }}>WK {d.week}</span>
                        </div>
                        {d.holiday && <div className="holiday">🎉 {d.holiday}</div>}
                        <div className="items">
                          {d.items.slice(0, 4).map((w) => { const b = typeBadge(w.ActivityType, dark); return (
                            <div className="wi" key={w.WorkItemId}>
                              <span className="mini-badge" style={{ background: b.bg, color: b.fg }}>{typeShort(w.ActivityType)}</span>
                              <span className="mono b">#{w.StoreNumber}</span>
                              <span className="grow" />
                              <span className="mono" style={{ fontSize: 9.5, color: statusColor(w.Status, dark) }}>{w.Status.split(' ')[0]}</span>
                            </div>
                          ); })}
                          {d.items.length === 0 && <span className="muted" style={{ fontSize: 10.5 }}>No work scheduled</span>}
                          {d.items.length > 4 && <span className="muted" style={{ fontSize: 10.5 }}>+{d.items.length - 4} more…</span>}
                        </div>
                        <div className="df"><span className="mono">{d.items.length ? `${d.items.length} item${d.items.length === 1 ? '' : 's'}` : '—'}</span><span style={{ color: 'var(--accent)' }}>Inspect ►</span></div>
                      </div>
                    ))}
                  </div>
                  {days.length === 0 && <div className="muted" style={{ padding: 16 }}>No days with work match these filters.</div>}
                </div>
              </>
            ) : (
              <DataGrid columns={listCols} rows={listRows} rowKey={(d) => d.iso} selected={selIso} onSelect={(d) => setSelIso(d.iso)}
                onOpen={(d) => { setSelIso(d.iso); setWeek(d.week); setTab(0); setMode('week'); }} />
            )}
          </div>
        </div>
        <div />
        {/* Right pane: selected date */}
        <div className="panel" style={{ minHeight: 0 }}>
          <div style={{ background: 'var(--bg-header)', borderBottom: '1px solid var(--border-line)', padding: '10px 14px' }}>
            <div className="row"><span className="caps sm grow">SELECTED DATE SCHEDULE</span><span className="mono b" style={{ fontSize: 10.5, color: 'var(--accent)' }}>FY2026 • Q{quarterOf(sel.week)} • WK {sel.week}</span></div>
            <div style={{ fontSize: 15, fontWeight: 700, margin: '4px 0 2px' }}>{fmtLong(sel.date)}</div>
            <div className="muted" style={{ fontSize: 11 }}>{sel.items.length} field activit{sel.items.length === 1 ? 'y' : 'ies'} scheduled on this date{sel.holiday ? ` • ${sel.holiday}` : ''}</div>
          </div>
          <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
            {sel.items.length === 0 && (
              <div className="boxed" style={{ textAlign: 'center' }}>
                <div className="sb">No Work Orders Scheduled</div>
                <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>Use the form below to schedule TTU, Circuit Install, Cabling, Power Pole, or Survey work on this date.</div>
              </div>
            )}
            {sel.items.map((w) => { const b = typeBadge(w.ActivityType, dark); return (
              <div className="work-card" key={w.WorkItemId} style={{ borderLeftColor: b.fg }}>
                <div className="row" style={{ gap: 6, marginBottom: 3 }}>
                  <span className="mini-badge" style={{ background: b.bg, color: b.fg }}>{w.ActivityType}</span>
                  <span className="grow" />
                  <span className="mono b" style={{ fontSize: 10.5, color: statusColor(w.Status, dark) }}>{w.Status}</span>
                </div>
                <div style={{ fontSize: 12 }}><b className="mono">#{w.StoreNumber}</b> — {w.StoreName}</div>
                <div className="sec" style={{ fontSize: 11 }}>Vendor/Tech: {w.AssignedTo}  |  Window: <span className="mono">{w.TimeWindow}</span></div>
                <div className="sec" style={{ fontSize: 11, marginTop: 2 }}>{w.Title ? `${w.Title} — ` : ''}{w.Notes}</div>
                <div className="row" style={{ gap: 4, marginTop: 6 }}>
                  <button className="btn xs" onClick={() => setStatus(w, 'Completed')}>Mark Completed</button>
                  <button className="btn xs" onClick={() => setStatus(w, 'In Progress')}>In Progress</button>
                  <button className="btn xs" onClick={() => setStatus(w, 'Blocked / Delayed')}>Blocked</button>
                  <span className="grow" />
                  <button className="btn xs danger" onClick={() => remove(w)}>Delete</button>
                </div>
              </div>
            ); })}
          </div>
          <div style={{ background: 'var(--login-left)', borderTop: '1px solid var(--border-line)', padding: '10px 14px' }}>
            <div className="caps sm" style={{ marginBottom: 8 }}>ADD WORK ORDER TO SELECTED DATE</div>
            <div className="grid2" style={{ columnGap: 10 }}>
              <Field label="Work Type:"><Select value={form.type} onChange={(v) => setForm({ ...form, type: v })} options={TYPES} /></Field>
              <Field label="Status:"><Select value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={STATUSES} /></Field>
              <Field label="Store:"><Select value={form.store} onChange={(v) => setForm({ ...form, store: v })} options={state.stores.map((x) => ({ value: x.StoreNumber, label: `#${x.StoreNumber} — ${x.StoreName}` }))} /></Field>
              <Field label="Time Window:"><input className="input mono" value={form.window} onChange={(e) => setForm({ ...form, window: e.target.value })} /></Field>
            </div>
            <Field label="Vendor / Technician:"><input className="input" value={form.tech} onChange={(e) => setForm({ ...form, tech: e.target.value })} /></Field>
            <Field label="Scope / Notes:"><input className="input" value={form.notes} placeholder="e.g. Primary fiber TTU with carrier NOC" onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            <div className="row" style={{ gap: 8 }}>
              <span className="grow sb" style={{ fontSize: 11, color: 'var(--green)' }}>{notice}</span>
              <button className="btn primary" onClick={add}>➕ Add to {fmtMmmD(sel.date)}</button>
            </div>
          </div>
        </div>
      </div>
    </Win>
  );
}
