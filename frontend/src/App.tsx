import { useMemo, useRef, useState } from 'react';
import demo from './data/demoData.json';
import { Ctx, type AppApi, type AppState, type WindowKind } from './state';
import type { HistoryEntry, MallProperty, Store, WorkItem } from './types';
import { LoginScreen } from './components/LoginScreen';
import { MainWindow } from './components/MainWindow';
import { StoreDetailWindow } from './components/StoreDetailWindow';
import { CalendarWindow } from './components/CalendarWindow';
import { ComplianceWindow } from './components/ComplianceWindow';
import { HistoryWindow } from './components/HistoryWindow';
import { AddStoreWindow } from './components/AddStoreWindow';
import { RosterImportWindow } from './components/RosterImportWindow';
import { ResetPasswordWindow } from './components/ResetPasswordWindow';

type NewEntry = Omit<HistoryEntry, 'id' | 'timestamp' | 'operator'>;

function seedHistory(): HistoryEntry[] {
  const now = Date.now();
  const mk = (mins: number, operator: string, category: string, target: string, storeNumber: string | undefined, field: string, previous: string, next: string, summary: string): HistoryEntry =>
    ({ id: -mins, timestamp: new Date(now - mins * 60000), operator, category, target, storeNumber, field, previous, next, summary });
  return [
    mk(14, 'Claire Tremblay (PA)', 'Daily Schedule / TTU', 'Store #6004 — Rosalind', '6004', 'Status', 'Scheduled', 'In Progress', 'Granite Telecom started the 32-drop Cat6 pull.'),
    mk(52, 'Marcus Vance (PM)', 'Store Specifications', 'Store #6142 — Indigo Grove Flagship', '6142', 'Power Poles Status', 'In Progress', 'Delivered On Site', 'Wiremold poles received at the loading dock.'),
    mk(97, "Terry O'Connor (PS1)", 'Inline Grid Edits', 'Store #6012 — Avenue Nine', '6012', 'Cabling', '24 Drops (Pending)', '24 Drops (Certified)', 'Fluke DSX certification uploaded.'),
    mk(180, 'Sarah Jenkins (PS4)', 'Landlord Compliance', 'Store #6020 — Meadow', '6020', 'Intermediate Steps', '—', 'Badging request filed', 'Security badging requested for riser work.'),
    mk(260, 'Marcus Vance (PM)', 'Manual Save Checkpoints', 'Fleet', undefined, 'Save All', '3 pending edits', 'Committed', 'Manual save checkpoint from Store Directory.'),
  ];
}

export default function App() {
  const [state, setState] = useState<AppState>(() => ({
    dark: false,
    user: null,
    stores: demo.stores as unknown as Store[],
    items: demo.workItems as unknown as WorkItem[],
    malls: demo.malls as unknown as MallProperty[],
    history: seedHistory(),
    unsaved: 0,
    lastSaved: new Date(),
    week: 42,
    windows: [],
  }));
  const idRef = useRef(1);

  const api: AppApi = useMemo(() => {
    const operator = state.user ? `${state.user.fullName} (${state.user.role})` : 'System';
    const mk = (e: NewEntry): HistoryEntry => ({ ...e, id: idRef.current++, timestamp: new Date(), operator });
    return {
      state,
      toggleTheme: () => setState((s) => ({ ...s, dark: !s.dark })),
      signIn: (u) => setState((s) => ({ ...s, user: u, windows: [] })),
      signOut: () => setState((s) => ({ ...s, user: null, windows: [] })),
      setWeek: (w) => setState((s) => ({ ...s, week: Math.min(52, Math.max(1, w)) })),
      open: (w: WindowKind) => setState((s) => ({ ...s, windows: [...s.windows, w] })),
      close: () => setState((s) => ({ ...s, windows: s.windows.slice(0, -1) })),
      log: (e) => setState((s) => ({ ...s, history: [mk(e), ...s.history] })),
      updateStore: (num, next, category, changes) =>
        setState((s) => ({
          ...s,
          stores: s.stores.map((x) => (x.StoreNumber === num ? next : x)),
          unsaved: s.unsaved + changes.length,
          history: [
            ...changes.map((c) => mk({ category, target: `Store #${next.StoreNumber} — ${next.StoreName}`, storeNumber: next.StoreNumber, field: c.field, previous: c.prev || '—', next: c.next || '—', summary: `${c.field} changed from "${c.prev || '—'}" to "${c.next || '—'}".` })),
            ...s.history,
          ],
        })),
      addStores: (list, summary) =>
        setState((s) => ({
          ...s,
          stores: [...s.stores, ...list],
          unsaved: s.unsaved + list.length,
          history: [mk({ category: 'Store Specifications', target: list.length === 1 ? `Store #${list[0].StoreNumber} — ${list[0].StoreName}` : `${list.length} stores`, storeNumber: list.length === 1 ? list[0].StoreNumber : undefined, field: 'Record Created', previous: '—', next: list.map((x) => x.StoreNumber).join(', '), summary }), ...s.history],
        })),
      setItems: (fn, log) =>
        setState((s) => ({
          ...s,
          items: fn(s.items),
          unsaved: s.unsaved + (log ? 1 : 0),
          history: log ? [mk({ category: 'Daily Schedule / TTU', target: log.target, storeNumber: log.storeNumber, field: log.field, previous: log.prev, next: log.next, summary: log.summary }), ...s.history] : s.history,
        })),
      updateMall: (mall, changes) =>
        setState((s) => ({
          ...s,
          malls: s.malls.some((m) => m.MallCode === mall.MallCode) ? s.malls.map((m) => (m.MallCode === mall.MallCode ? mall : m)) : [...s.malls, mall],
          stores: s.stores.map((st) => (st.Mall?.MallCode === mall.MallCode ? { ...st, Mall: { ...st.Mall, ...mall } } : st)),
          unsaved: s.unsaved + changes.length,
          history: [...changes.map((c) => mk({ category: 'Landlord Compliance', target: `${mall.MallCode} — ${mall.PropertyName}`, field: c.field, previous: c.prev || '—', next: c.next || '—', summary: `${c.field} updated for ${mall.PropertyName}.` })), ...s.history],
        })),
      saveAll: (where) =>
        setState((s) => ({
          ...s,
          lastSaved: new Date(),
          unsaved: 0,
          history: [mk({ category: 'Manual Save Checkpoints', target: 'Fleet', field: 'Save All', previous: `${s.unsaved} pending edit${s.unsaved === 1 ? '' : 's'}`, next: 'Committed', summary: `Manual save checkpoint from ${where}.` }), ...s.history],
        })),
    };
  }, [state]);

  return (
    <Ctx.Provider value={api}>
      <div className={`app${state.dark ? ' dark' : ''}`}>
        {state.user ? <MainWindow /> : <LoginScreen />}
        {state.windows.map((w, i) => (
          <div key={i} className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && i === state.windows.length - 1) api.close(); }}>
            {w.kind === 'detail' && <StoreDetailWindow storeNumber={w.storeNumber} initialTab={w.tab} />}
            {w.kind === 'calendar' && <CalendarWindow />}
            {w.kind === 'compliance' && <ComplianceWindow initialMall={w.mallCode} />}
            {w.kind === 'history' && <HistoryWindow storeNumber={w.storeNumber} />}
            {w.kind === 'addStore' && <AddStoreWindow />}
            {w.kind === 'import' && <RosterImportWindow />}
            {w.kind === 'reset' && <ResetPasswordWindow />}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
