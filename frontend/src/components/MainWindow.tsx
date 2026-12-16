import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state';
import type { Store, WorkItem } from '../types';
import {
  BANNERS, cablingSummary, circuitChip, circuitSummary, cityState, deliveryWindow, fmtMmmDd, mallName, powerPoleSummary, primaryWan,
  statusColor, typeBadge, typeShort, weekRange, weeklyReport,
} from '../logic';
import { DataGrid, OsTitleBar, Pbar, Select, ThemeButton, type Column } from './ui';
import { Donut } from './Donut';

/** Simulated live co-editing presence (desktop: PresenceService over PostgreSQL realtime). */
const PRESENCE: Record<string, string> = { '6142': 'CT ✎', '6004': 'HR ✎' };

export function StoreTooltip({ s }: { s: Store }) {
  return (
    <>
      <div className="row" style={{ marginBottom: 5, gap: 8 }}>
        <span className="badge-num">STORE #{s.StoreNumber}</span>
        <b style={{ fontSize: 12.5 }}>{s.BannerName}</b>
        <span className="grow" />
        <span className="mono sec">{s.CountryCode}</span>
      </div>
      <div className="sb" style={{ fontSize: 12, margin: '2px 0 1px' }}>{s.StoreName}</div>
      <div className="sec" style={{ marginBottom: 6 }}>{mallName(s)}</div>
      <hr />
      <div className="kv"><span>Operational Stage:</span><b>{s.OperationalStatus}</b></div>
      <div className="kv"><span>Overall Health:</span><b>{s.OverallHealth}</b></div>
      <div className="kv"><span>Target Opening:</span><b className="mono" style={{ fontWeight: 400 }}>{s.TargetOpenDate}</b></div>
      <div className="kv"><span>Low-Volt Cabling:</span><b className="mono" style={{ fontWeight: 400 }}>{cablingSummary(s)}</b></div>
      <div className="kv"><span>WAN Circuits:</span><b className="mono" style={{ fontWeight: 400 }}>{circuitSummary(s)}</b></div>
      <div className="hint">💡 Click row to select &amp; inspect • Double-click for full specs</div>
    </>
  );
}

export function MainWindow() {
  const app = useApp();
  const { state, open, setWeek, saveAll, signOut, updateStore, setItems } = app;
  const [view, setView] = useState<'home' | 'stores'>('home');
  const [selHome, setSelHome] = useState<string | null>(null);
  const [selDir, setSelDir] = useState<string | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [region, setRegion] = useState('ALL');
  const [banner, setBanner] = useState('ALL');
  const [field, setField] = useState('ALL');
  const [search, setSearch] = useState('');
  const [editedCells, setEditedCells] = useState<Set<string>>(new Set());
  const toolsRef = useRef<HTMLDivElement>(null);

  const report = useMemo(() => weeklyReport(state.week, state.stores, state.items), [state.week, state.stores, state.items]);
  const user = state.user!;
  const dark = state.dark;

  const doSave = () => { saveAll(view === 'home' ? 'Home Dashboard' : 'Store Directory'); setEditedCells(new Set()); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); doSave(); }
    };
    const onDown = (e: MouseEvent) => { if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) setToolsOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('mousedown', onDown); };
  });

  const editStore = (s: Store, key: string, label: string, prev: string, value: string, patch: Partial<Store>) => {
    updateStore(s.StoreNumber, { ...s, ...patch }, 'Inline Grid Edits', [{ field: label, prev, next: value }]);
    setEditedCells((x) => new Set(x).add(`${s.StoreNumber}:${key}`));
  };

  const storeCols = (dir: boolean): Column<Store>[] => [
    { key: 'num', header: 'STORE #', width: dir ? 84 : 75, mono: true, bold: true, value: (s) => s.StoreNumber },
    { key: 'co', header: 'CO-EDIT', width: 75, render: (s) => PRESENCE[s.StoreNumber] ? <span className="copill" title="Active teammate currently co-editing this store">{PRESENCE[s.StoreNumber]}</span> : null },
    ...(dir ? [{ key: 'rgn', header: 'RGN', width: 52, mono: true, value: (s: Store) => s.CountryCode }] : []),
    { key: 'banner', header: 'BANNER', width: dir ? 130 : 120, value: (s) => s.BannerName },
    { key: 'name', header: 'STORE NAME', width: dir ? 170 : 160, semibold: true, value: (s) => s.StoreName,
      onEdit: (s, v) => editStore(s, 'name', 'Store Name', s.StoreName, v, { StoreName: v }) },
    { key: 'mall', header: 'MALL / PROPERTY', width: dir ? 185 : 180, value: mallName },
    { key: 'city', header: dir ? 'CITY, ST/PROV' : 'CITY / PROV', width: dir ? 130 : 110, value: cityState },
    ...(!dir ? [{ key: 'rgn', header: 'RGN', width: 48, mono: true, value: (s: Store) => s.CountryCode }] : []),
    { key: 'stage', header: 'STAGE', width: dir ? 130 : 160, value: (s) => s.OperationalStatus,
      onEdit: (s, v) => editStore(s, 'stage', 'Operational Stage', s.OperationalStatus, v, { OperationalStatus: v }) },
    { key: 'poles', header: 'POWER POLES', width: dir ? 115 : 120, mono: true, value: powerPoleSummary },
    { key: 'cabling', header: 'CABLING', width: dir ? 135 : 170, mono: true, value: cablingSummary },
    { key: 'circuits', header: dir ? 'WAN CIRCUITS' : 'CIRCUITS', width: 95, mono: true, value: circuitSummary },
    { key: 'health', header: 'HEALTH', width: 110, bold: true, value: (s) => s.OverallHealth,
      onEdit: (s, v) => editStore(s, 'health', 'Overall Health', s.OverallHealth, v, { OverallHealth: v }) },
    { key: 'target', header: 'TARGET OPEN', width: dir ? 110 : 105, mono: true, value: (s) => s.TargetOpenDate ?? '',
      onEdit: (s, v) => editStore(s, 'target', 'Target Open Date', s.TargetOpenDate ?? '', v, { TargetOpenDate: v }) },
    { key: 'rec', header: 'RECORD', width: dir ? 90 : 75, render: (s) => <button className="btn xs" style={{ padding: dir ? '0 8px' : '0 6px' }} onClick={(e) => { e.stopPropagation(); open({ kind: 'detail', storeNumber: s.StoreNumber, tab: 0 }); }}>Specs...</button> },
  ];

  const editItem = (w: WorkItem, label: string, prev: string, value: string, patch: Partial<WorkItem>) =>
    setItems((items) => items.map((x) => (x.WorkItemId === w.WorkItemId ? { ...x, ...patch } : x)),
      { field: label, prev, next: value, target: `Store #${w.StoreNumber} — ${w.StoreName}`, storeNumber: w.StoreNumber, summary: `${w.ActivityType} on ${w.ActivityDate}: ${label} set to "${value}".` });

  const activityCols: Column<WorkItem>[] = [
    { key: 'date', header: 'DATE', width: 95, mono: true, value: (w) => w.ActivityDate },
    { key: 'type', header: 'TYPE', width: 86, render: (w) => { const b = typeBadge(w.ActivityType, dark); return <span className="tag" style={{ background: b.bg, color: b.fg }}>{typeShort(w.ActivityType)}</span>; } },
    { key: 'store', header: 'STORE', width: 70, mono: true, bold: true, value: (w) => w.StoreNumber },
    { key: 'loc', header: 'LOCATION', width: 135, value: (w) => w.StoreName },
    { key: 'tech', header: 'VENDOR / TECH', width: 125, value: (w) => w.AssignedTo, onEdit: (w, v) => editItem(w, 'Vendor / Tech', w.AssignedTo, v, { AssignedTo: v }) },
    { key: 'status', header: 'STATUS', width: 105, mono: true, bold: true, value: (w) => w.Status, color: (w) => statusColor(w.Status, dark),
      onEdit: (w, v) => editItem(w, 'Status', w.Status, v, { Status: v }) },
    { key: 'notes', header: 'SCOPE / NOTES', width: 320, value: (w) => w.Title ? `${w.Title} — ${w.Notes}` : w.Notes, onEdit: (w, v) => editItem(w, 'Scope / Notes', w.Notes, v, { Notes: v, Title: '' }) },
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.stores.filter((s) => {
      if (region !== 'ALL' && s.CountryCode !== region) return false;
      if (banner !== 'ALL' && s.BannerCode !== banner) return false;
      if (!q) return true;
      const fields: Record<string, string[]> = {
        STORE_NO: [s.StoreNumber],
        MALL: [mallName(s)],
        ADDRESS: [s.Address ?? ''],
        CITY: [cityState(s)],
        PHONE: [s.PhoneNumber ?? '', s.Mall?.ManagementPhone ?? '', s.Mall?.ManagementContactName ?? ''],
      };
      const hay = field === 'ALL' ? [s.StoreNumber, s.StoreName, s.BannerName, mallName(s), s.Address ?? '', cityState(s), s.OperationalStatus, s.OverallHealth, s.PhoneNumber ?? ''] : fields[field];
      return hay.some((h) => h.toLowerCase().includes(q));
    });
  }, [state.stores, region, banner, field, search]);

  const homeStore = state.stores.find((s) => s.StoreNumber === selHome) ?? null;
  const dirStore = state.stores.find((s) => s.StoreNumber === selDir) ?? null;
  const delta = report.delta;
  const taskPct = report.weekTotal ? Math.round((report.weekCompleted / report.weekTotal) * 100) : 0;
  const pageTitle = view === 'home' ? 'Home — Project Summary (Sandbox DB)' : 'Store Directory & Specifications (Sandbox DB)';
  const savedLabel = state.unsaved > 0 ? `● ${state.unsaved} Unsaved Change${state.unsaved === 1 ? '' : 's'}` : '✓ All Changes Saved';
  const isDirty = (s: Store, key: string) => editedCells.has(`${s.StoreNumber}:${key}`);

  const refresh = () => { setRefreshing(true); window.setTimeout(() => setRefreshing(false), 700); };

  return (
    <>
      <OsTitleBar title="SiteLine Store Rollout & Infrastructure Manager" onClose={signOut} />

      {/* ROW 0: application header bar */}
      <div className="appbar">
        <span className="logo">SiteLine</span>
        <span className="title">SiteLine Store Rollout &amp; Infrastructure Manager</span>
        <span className="pipe">|</span>
        <span className="page grow">{pageTitle}</span>
        <span className="pill">ENVIRONMENT: SANDBOX DB</span>
        <span className="pill light">DEMO DATA</span>
        <span className="pill" style={{ background: '#059669', borderColor: '#34D399' }}>👥 Online: {user.username === 'pa' ? 'Hector (PS3)' : 'Claire (PA)'}</span>
        <span className="op">Operator: <b>{user.fullName}</b> ({user.role})</span>
        <ThemeButton />
        <button className="btn" onClick={signOut}>Switch Operator / Sign Out</button>
      </div>

      {/* ROW 1: command toolbar */}
      <div className="toolbar">
        <div className="seg">
          <button className={view === 'home' ? 'on' : ''} onClick={() => setView('home')}>📊 Overview</button>
          <button className={view === 'stores' ? 'on' : ''} onClick={() => setView('stores')}>🏬 Store Directory</button>
          <button onClick={() => open({ kind: 'calendar' })}>📅 4-5-4 Calendar</button>
          <button onClick={() => open({ kind: 'compliance' })}>📋 Landlord Compliance</button>
        </div>
        <div className="weeksel">
          <span className="lbl">FISCAL WEEK:</span>
          <button className="btn" onClick={() => setWeek(state.week - 1)} title="Previous Fiscal Week">◀</button>
          <Select value={String(state.week)} onChange={(v) => setWeek(Number(v))}
            options={Array.from({ length: 52 }, (_, i) => { const w = i + 1; const r = weekRange(w); return { value: String(w), label: `WK ${String(w).padStart(2, '0')} (${fmtMmmDd(r.start)} – ${fmtMmmDd(r.end)})` }; })} />
          <button className="btn" onClick={() => setWeek(state.week + 1)} title="Next Fiscal Week">▶</button>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn primary" onClick={() => open({ kind: 'addStore' })} title="Register a new store into the deployment fleet">➕ Add Store</button>
          <button className="btn sb" onClick={doSave} title="Commit all table edits, store specs, and schedules (Ctrl+S)">💾 Save</button>
          <button className="btn sb" onClick={() => open({ kind: 'history' })} title="Open chronological audit log of edited records" style={{ padding: '0 10px' }}>🕒 History</button>
          <button className="btn sq" onClick={refresh} title="Refresh Fleet State">{refreshing ? '…' : '🔄'}</button>
          <div ref={toolsRef} style={{ position: 'relative' }}>
            <button className="btn" style={{ padding: '0 8px' }} onClick={() => setToolsOpen((x) => !x)} title="Database and roster utilities">⚙️ Tools ▾</button>
            {toolsOpen && (
              <div className="menu" onClick={() => setToolsOpen(false)}>
                <button onClick={() => open({ kind: 'addStore' })}>➕ Add New Store Deployment...</button>
                <hr />
                <button onClick={() => open({ kind: 'import' })}>📁 Import Store Roster (CSV)...</button>
                <hr />
                <button onClick={refresh}>🔌 Reconnect to Sandbox Database</button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ROW 2: workspace */}
      {view === 'home' ? (
        <div className="workspace">
          <div className="kpis">
            <div className="kpi">
              <div className="top"><span>WEEK {report.week} READINESS</span><span style={{ color: delta >= 0 ? 'var(--green)' : 'var(--amber-text)' }}>{delta >= 0 ? '+' : ''}{delta}% vs Wk {report.week - 1}</span></div>
              <div className="big">{report.overallPct}%</div>
              <div className="sub">NRF Week {report.week} ({report.dateRange})</div>
            </div>
            <div className="kpi">
              <div className="top"><span>WEEK FIELD WORK EXECUTION</span><span style={{ color: 'var(--accent)' }}>{taskPct}% Completed</span></div>
              <div className="big">{report.weekCompleted} / {report.weekTotal} Tasks</div>
              <div className="sub" style={{ fontSize: 11 }}>TTU: {report.ttu} | Circuits: {report.circuit} | Cabling: {report.cabling} | Poles: {report.poles}</div>
            </div>
            <div className="kpi">
              <div className="top"><span>STORE FLEET STATUS</span><span style={{ color: 'var(--text-2)' }}>{report.total} Stores</span></div>
              <div className="big" style={{ color: 'var(--green)' }}>{report.completed} Ready</div>
              <div className="sub">{report.inProgress} In Progress | {report.scheduled} Pending</div>
            </div>
            <div className="kpi">
              <div className="top"><span>EXCEPTIONS &amp; BLOCKERS</span><span style={{ color: 'var(--red)', fontSize: 10 }}>PRIORITY</span></div>
              <div className="big" style={{ color: 'var(--red)' }}>{report.blocked} Blocked</div>
              <div className="sub">{report.blocked > 0 ? 'Requires landlord or carrier escalation' : 'No stores blocked in selected week'}</div>
            </div>
          </div>

          <div className="mid">
            <div className="panel">
              <div className="panel-h">
                <span className="caps grow ellipsis">WEEKLY ROLLOUT PROGRESSION &amp; INFRASTRUCTURE MILESTONES</span>
                <span className="caps accent" style={{ fontSize: 10.5 }}>FISCAL WEEK {report.week}</span>
              </div>
              <div className="prog">
                <div style={{ alignSelf: 'center', marginRight: 12 }}>
                  <Donut report={report} dark={dark} />
                  {report.slices.map((s) => (
                    <div className="legend-row" key={s.name}>
                      <span className="row"><i style={{ background: s.name === 'Certified' ? '#15803D' : s.name === 'Blocked' ? '#DC2626' : s.color }} />{s.name}</span>
                      <span className="mono b" style={{ color: 'var(--text)' }}>{s.count} ({Math.floor(s.pct)}%)</span>
                    </div>
                  ))}
                </div>
                <div className="trend">
                  <div className="caps sm" style={{ marginBottom: 6 }}>WEEK-OVER-WEEK PROGRESSION (CLICK WEEK)</div>
                  <div className="trend-bars">
                    {report.trend.map((p) => {
                      const label = p.selected ? 'var(--accent)' : 'var(--text-2)';
                      return (
                        <button key={p.week} className="trend-bar" onClick={() => setWeek(p.week)} title={`Week ${p.week} (${p.range}) — ${p.done}/${p.total} tasks completed`}>
                          <span className="v" style={{ color: label }}>{p.total ? p.pct : 0}%</span>
                          <span className="bar" style={{ height: Math.max(8, p.pct * 0.85), background: p.selected ? '#0F6CBD' : 'var(--bar)', borderColor: p.selected ? '#0C4A82' : 'var(--bar-border)' }} />
                          <span className="w" style={{ color: label }}>WK {p.week}</span>
                          <span className="r">{p.total ? `${p.done}/${p.total}` : '—'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div style={{ alignSelf: 'center' }}>
                  <div className="caps sm" style={{ marginBottom: 8 }}>STAGE COMPLETION METRICS</div>
                  {report.milestones.map((m, i) => (
                    <div className="ms" key={m.name}>
                      <div className="lbl"><span className="ellipsis">{i + 1}. {m.name}</span><span className="mono">{m.completed}/{m.total} ({m.pct}%)</span></div>
                      <Pbar pct={m.pct} color={i === 3 ? '#15803D' : i === 4 ? '#D97706' : '#0F6CBD'} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-h">
                <span className="caps grow ellipsis">WEEK {report.week} SCHEDULED FIELD WORK ({report.dateRange})</span>
                <button className="btn primary xs" style={{ padding: '0 10px' }} onClick={() => open({ kind: 'calendar' })}>Add / Edit Daily Schedule...</button>
              </div>
              <DataGrid columns={activityCols} rows={report.activities} rowKey={(w) => w.WorkItemId}
                empty={<div className="muted" style={{ padding: 14, fontSize: 11.5 }}>No field tasks recorded yet for Week {report.week}. Click 'Add / Edit Daily Schedule...' to add TTU or Circuit work.</div>} />
            </div>
          </div>

          <div className="panel" style={{ flex: 1, minHeight: 300 }}>
            <div className="panel-h">
              <span className="caps" title="Hover to preview, click to inspect, double-click for specs">STORE ROLLOUT ROSTER</span>
              <span className="muted ellipsis grow" style={{ fontSize: 11 }}>[Environment: Sandbox Database (in-browser demo roster)]</span>
              <span className="mono sb" style={{ fontSize: 11, color: state.unsaved ? 'var(--amber-text)' : 'var(--green)', marginRight: 4 }}>{savedLabel}</span>
              <button className="btn sm sb" onClick={() => open({ kind: 'addStore' })}>➕ Add Store...</button>
              <button className="btn primary sm" onClick={doSave}>💾 Save</button>
              <button className="btn sm" onClick={() => open({ kind: 'history' })}>🕒 History</button>
              <button className="btn sm" onClick={() => { setView('stores'); setSelDir(selHome); }}>Store Directory ►</button>
            </div>
            <DataGrid columns={storeCols(false)} rows={state.stores} rowKey={(s) => s.StoreNumber} selected={selHome}
              onSelect={(s) => setSelHome(s.StoreNumber)} onOpen={(s) => open({ kind: 'detail', storeNumber: s.StoreNumber, tab: 0 })}
              tooltip={(s) => <StoreTooltip s={s} />} dirty={isDirty} />
            <div className="inspect-strip">
              {!homeStore ? (
                <div className="row" style={{ gap: 8 }}>
                  <span style={{ fontSize: 14 }}>🏬</span>
                  <span className="mono b muted" style={{ fontSize: 11 }}>CLICK ANY STORE IN THE ROSTER TO INSPECT REAL-TIME TECHNICAL SPECIFICATIONS, WAN CIRCUITS &amp; LANDLORD RULES</span>
                  <span style={{ fontSize: 11, color: '#9CA3AF' }}>— or double-click to open full engineering record</span>
                </div>
              ) : (
                <>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 6, marginBottom: 2 }}>
                      <span className="badge-num" style={{ fontSize: 10.5 }}>STORE #{homeStore.StoreNumber}</span>
                      <span className="badge-grey">{homeStore.BannerName}</span>
                      <b className="ellipsis" style={{ fontSize: 12.5 }}>{homeStore.StoreName}</b>
                    </div>
                    <div className="ellipsis" style={{ fontSize: 11 }}>
                      <span className="sec">📍 {cityState(homeStore)} ({homeStore.CountryCode}) • {mallName(homeStore)}</span>
                      <span style={{ color: '#9CA3AF' }}> • </span>
                      <span className="mono muted">Target Open: {homeStore.TargetOpenDate}</span>
                    </div>
                  </div>
                  <div className="grow" style={{ display: 'flex', flexWrap: 'wrap', marginLeft: 10 }}>
                    <span className="chip"><span className="k">STAGE: </span><b style={{ color: 'var(--green)' }}>{homeStore.OperationalStatus}</b></span>
                    <span className="chip"><span className="k">HEALTH: </span><b style={{ color: 'var(--accent)', fontFamily: 'var(--sans)' }}>{homeStore.OverallHealth}</b></span>
                    <span className="chip click" title="Click to inspect Dual Circuits (Tab 4)" onClick={() => open({ kind: 'detail', storeNumber: homeStore.StoreNumber, tab: 3 })}><span className="k">🌐 CIRCUITS: </span>{circuitChip(homeStore)}</span>
                    <span className="chip click" title="Click to inspect Structured Cabling (Tab 3)" onClick={() => open({ kind: 'detail', storeNumber: homeStore.StoreNumber, tab: 2 })}><span className="k">🔌 CABLING: </span>{homeStore.Cabling?.TotalDataDrops ?? 0} drops Cat6</span>
                    <span className="chip click" title="Click to inspect Wiremold Power Poles (Tab 2)" onClick={() => open({ kind: 'detail', storeNumber: homeStore.StoreNumber, tab: 1 })}><span className="k">⚡ POLES: </span>{homeStore.PowerPoles?.InstalledCount ?? 0} Installed</span>
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn primary" onClick={() => open({ kind: 'detail', storeNumber: homeStore.StoreNumber, tab: 0 })} style={{ padding: '0 10px' }}>📋 Full Specs...</button>
                    <button className="btn" style={{ padding: '0 10px' }} onClick={() => { setSelDir(homeStore.StoreNumber); setView('stores'); }}>🏬 In Directory ►</button>
                    <button className="btn" style={{ padding: '0 10px' }} onClick={() => open({ kind: 'compliance', mallCode: homeStore.Mall?.MallCode })}>📜 Mall Rules...</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="workspace">
          <div className="filterbar">
            <span className="row"><span className="lbl">Region:</span>
              <Select value={region} onChange={setRegion} style={{ width: 110 }} options={[{ value: 'ALL', label: 'All (US/CA)' }, { value: 'US', label: 'US Stores' }, { value: 'CA', label: 'CA Stores' }]} /></span>
            <span className="row"><span className="lbl">Banner:</span>
              <Select value={banner} onChange={setBanner} style={{ width: 150 }} options={[{ value: 'ALL', label: 'All Banners' }, ...BANNERS.map((b) => ({ value: b.code, label: `${b.name} (${b.code})` }))]} /></span>
            <span className="row"><span className="lbl">Field:</span>
              <Select value={field} onChange={setField} style={{ width: 120 }} options={[{ value: 'ALL', label: 'All Columns' }, { value: 'STORE_NO', label: 'Store #' }, { value: 'MALL', label: 'Mall Name' }, { value: 'ADDRESS', label: 'Address' }, { value: 'CITY', label: 'City / Prov' }, { value: 'PHONE', label: 'Contact / Phone' }]} /></span>
            <input className="input" style={{ width: 180 }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Type to filter store records..." title="Type to filter store records..." />
            {(region !== 'ALL' || banner !== 'ALL' || search) && <span className="mono" style={{ fontSize: 11, color: 'var(--accent)' }}>Filtered ({filtered.length}/{state.stores.length})</span>}
            <span className="grow" />
            <button className="btn primary tall sb" onClick={() => open({ kind: 'addStore' })}>➕ Add New Store...</button>
            <button className="btn tall" onClick={doSave} title="Commit table changes">💾 Save Changes</button>
            <button className="btn tall" onClick={() => open({ kind: 'history' })} style={{ padding: '0 10px' }}>🕒 History</button>
            <button className="btn tall" onClick={() => dirStore && open({ kind: 'detail', storeNumber: dirStore.StoreNumber, tab: 0 })} disabled={!dirStore}>✏️ Edit Selected Store...</button>
          </div>

          <div className="split">
            <div className="panel">
              <DataGrid columns={storeCols(true)} rows={filtered} rowKey={(s) => s.StoreNumber} selected={selDir}
                onSelect={(s) => setSelDir(s.StoreNumber)} onOpen={(s) => open({ kind: 'detail', storeNumber: s.StoreNumber, tab: 0 })}
                tooltip={(s) => <StoreTooltip s={s} />} dirty={isDirty}
                empty={<div className="muted" style={{ padding: 14 }}>No stores match the current filters.</div>} />
            </div>
            <div className="gap" />
            <div className="panel">
              <div className="panel-h" style={{ display: 'block', padding: '8px 12px' }}>
                <div className="caps sm">SELECTED STORE PROPERTY SHEET</div>
                <div style={{ fontSize: 13.5, fontWeight: 700, margin: '2px 0 1px' }}>{dirStore ? `#${dirStore.StoreNumber} — ${dirStore.StoreName}` : 'Select a Store'}</div>
                <div className="muted" style={{ fontSize: 11 }}>{dirStore ? `${dirStore.BannerName} • ${dirStore.OperationalStatus} • ${dirStore.OverallHealth}` : '—'}</div>
              </div>
              <div style={{ flex: 1, overflow: 'auto', padding: '10px 12px' }}>
                {[
                  ['Mall Property:', dirStore ? mallName(dirStore) : '—', 600],
                  ['Street Address:', dirStore ? `${dirStore.Address ?? ''}, ${dirStore.City}, ${dirStore.StateProvince} ${dirStore.PostalCode ?? ''}` : '—'],
                  ['Delivery Window:', dirStore ? deliveryWindow(dirStore) : '—', 400, true],
                  ['Site Survey:', dirStore?.Survey?.Status ?? '—', 600],
                  ['Power Poles:', dirStore ? `${powerPoleSummary(dirStore)} • ${dirStore.PowerPoles?.Status ?? ''}` : '—'],
                  ['Low-Volt Cabling:', dirStore ? `${cablingSummary(dirStore)} • ${dirStore.Cabling?.Vendor ?? 'Unassigned'}` : '—'],
                  ['Primary WAN:', dirStore ? primaryWan(dirStore) : '—', 600, false, true],
                ].map(([k, v, w, mono, accent]) => (
                  <div className="sheet-row" key={k as string}>
                    <span>{k}</span>
                    <span className={mono ? 'mono' : ''} style={{ fontWeight: (w as number) ?? 400, color: accent ? 'var(--accent)' : undefined }}>{v}</span>
                  </div>
                ))}
                <div className="caps sm" style={{ margin: '10px 0 4px' }}>FIELD NOTES / WEEKLY SUMMARY:</div>
                <div className="note-box">{dirStore?.WeeklySummaryNote ?? '—'}</div>
              </div>
              <div style={{ borderTop: '1px solid var(--border-line)', padding: '8px 12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 6 }}>
                  <button className="btn sm" disabled={!dirStore} onClick={() => dirStore && open({ kind: 'detail', storeNumber: dirStore.StoreNumber, tab: 2 })}>🔌 Cabling</button>
                  <button className="btn sm" disabled={!dirStore} onClick={() => dirStore && open({ kind: 'detail', storeNumber: dirStore.StoreNumber, tab: 3 })}>🌐 Circuits</button>
                  <button className="btn sm" disabled={!dirStore} onClick={() => dirStore && open({ kind: 'detail', storeNumber: dirStore.StoreNumber, tab: 1 })}>⚡ Poles</button>
                </div>
                <button className="btn primary" style={{ width: '100%' }} disabled={!dirStore} onClick={() => dirStore && open({ kind: 'detail', storeNumber: dirStore.StoreNumber, tab: 0 })}>📋 Full Store Specifications...</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROW 3: status bar */}
      <div className="statusbar">
        <span className="mono">DB Status:</span>
        <span className="mono b" style={{ color: refreshing ? 'var(--amber-text)' : 'var(--green)' }}>{refreshing ? 'Reconnecting…' : 'Connected (Sandbox)'}</span>
        <span style={{ color: '#9CA3AF' }}>|</span>
        <span className="grow ellipsis" style={{ color: 'var(--text)' }}>{report.narrative}</span>
        <span className="mono muted" style={{ fontSize: 10.5 }}>NRF 4-5-4 Calendar Active  |  SiteLine Enterprise Build 2.5</span>
      </div>
    </>
  );
}
