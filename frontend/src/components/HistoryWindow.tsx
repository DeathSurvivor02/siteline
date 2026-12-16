import { useMemo, useState } from 'react';
import { useApp } from '../state';
import type { HistoryEntry } from '../types';
import { fmtTimestamp } from '../logic';
import { DataGrid, Select, ThemeButton, Win, type Column } from './ui';

const CATS = ['Inline Grid Edits', 'Store Specifications', 'Landlord Compliance', 'Daily Schedule / TTU', 'Manual Save Checkpoints'];
const catColor = (c: string) => ({ 'Inline Grid Edits': '#0F6CBD', 'Store Specifications': '#7C3AED', 'Landlord Compliance': '#B45309', 'Daily Schedule / TTU': '#15803D', 'Manual Save Checkpoints': '#4B5563' } as Record<string, string>)[c] ?? '#4B5563';

export function HistoryWindow({ storeNumber }: { storeNumber?: string }) {
  const { state, close } = useApp();
  const [cat, setCat] = useState('ALL');
  const [store, setStore] = useState(storeNumber ?? 'ALL');
  const [sel, setSel] = useState<string | null>(null);

  const rows = useMemo(() => state.history.filter((h) => (cat === 'ALL' || h.category === cat) && (store === 'ALL' || h.storeNumber === store)), [state.history, cat, store]);
  const entry = state.history.find((h) => String(h.id) === sel);

  const exportCsv = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = ['Timestamp,Operator,Category,Target,Field,Previous,New,Summary', ...rows.map((h) => [fmtTimestamp(h.timestamp), h.operator, h.category, h.target, h.field, h.previous, h.next, h.summary].map(esc).join(','))];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'siteline_change_history.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const cols: Column<HistoryEntry>[] = [
    { key: 't', header: 'TIMESTAMP', width: 140, mono: true, value: (h) => fmtTimestamp(h.timestamp) },
    { key: 'o', header: 'OPERATOR', width: 150, semibold: true, value: (h) => h.operator },
    { key: 'c', header: 'CATEGORY', width: 165, render: (h) => <span className="mono b" style={{ fontSize: 10.5, color: catColor(h.category) }}>{h.category}</span> },
    { key: 'r', header: 'TARGET RECORD', width: 210, value: (h) => h.target },
    { key: 'f', header: 'FIELD / ACTION', width: 160, semibold: true, value: (h) => h.field },
    { key: 'p', header: 'PREVIOUS VALUE', width: 140, value: (h) => h.previous },
    { key: 'n', header: 'NEW VALUE', width: 140, semibold: true, value: (h) => h.next },
    { key: 's', header: 'SUMMARY', width: 300, value: (h) => h.summary },
  ];

  const [now] = useState(() => Date.now());
  const ago = state.lastSaved ? Math.round((now - state.lastSaved.getTime()) / 60000) : null;

  return (
    <Win title="Operator Change History & Save Audit Log — SiteLine" appTitle="SiteLine Store Rollout Manager" page="Operator Change History & Save Audit Log" width={1380} height={820}
      right={<><span style={{ fontSize: 11, color: '#EBF3FC' }}>Last Saved: {ago === null ? '—' : ago < 1 ? 'Just now' : `${ago} min ago`}</span><ThemeButton /></>}
      footer={<div className="statusbar blue"><span>Ready — All user edits and manual saves are automatically logged.</span><span className="grow" /><span>SiteLine Audit &amp; Compliance Trail</span></div>}>
      <div className="toolbar" style={{ background: 'var(--login-left)' }}>
        <span className="sb">Category:</span>
        <Select value={cat} onChange={setCat} style={{ width: 210 }} options={[{ value: 'ALL', label: 'All Change Categories' }, ...CATS]} />
        <span className="sb" style={{ marginLeft: 8 }}>Store Filter:</span>
        <Select value={store} onChange={setStore} style={{ width: 230 }} options={[{ value: 'ALL', label: 'All Stores' }, ...state.stores.map((x) => ({ value: x.StoreNumber, label: `#${x.StoreNumber} — ${x.StoreName}` }))]} />
        <span className="grow" />
        <button className="btn" onClick={exportCsv}>Export History (CSV)...</button>
        <button className="btn" onClick={() => { setCat('ALL'); setStore('ALL'); }}>Refresh</button>
        <button className="btn" onClick={close}>Close</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 12px 360px', padding: 12 }}>
        <div className="panel">
          <div className="panel-h"><span className="caps grow">CHRONOLOGICAL CHANGE &amp; SAVE LOG</span><span className="mono muted" style={{ fontSize: 11 }}>{rows.length} Entries</span></div>
          <DataGrid columns={cols} rows={rows} rowKey={(h) => String(h.id)} selected={sel} onSelect={(h) => setSel(String(h.id))} onOpen={(h) => setSel(String(h.id))}
            empty={<div className="muted" style={{ padding: 12 }}>No history entries match these filters.</div>} />
        </div>
        <div />
        <div className="panel">
          <div className="panel-h" style={{ display: 'block', padding: '8px 12px' }}>
            <div className="caps sm">CHANGE DIFF INSPECTOR</div>
            <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 2 }}>{entry ? entry.target : 'Select a History Entry'}</div>
            <div className="muted" style={{ fontSize: 11 }}>{entry ? `${fmtTimestamp(entry.timestamp)} • ${entry.operator}` : '—'}</div>
          </div>
          <div style={{ padding: 12, overflow: 'auto' }}>
            <div className="sheet-row"><span>Field / Action:</span><b>{entry?.field ?? '—'}</b></div>
            <div className="caps sm" style={{ margin: '12px 0 4px', color: 'var(--red)' }}>PREVIOUS VALUE (BEFORE EDIT)</div>
            <div className="note-box" style={{ borderLeft: '3px solid #B91C1C' }}>{entry?.previous ?? '—'}</div>
            <div className="caps sm" style={{ margin: '12px 0 4px', color: 'var(--green)' }}>NEW SAVED VALUE (AFTER EDIT)</div>
            <div className="note-box" style={{ borderLeft: '3px solid #15803D' }}>{entry?.next ?? '—'}</div>
            <div className="caps sm" style={{ margin: '12px 0 4px' }}>AUDIT LOG SUMMARY</div>
            <div className="note-box">{entry?.summary ?? '—'}</div>
          </div>
        </div>
      </div>
    </Win>
  );
}
