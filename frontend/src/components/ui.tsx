import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../state';

export function OsTitleBar({ title, onClose }: { title: string; onClose?: () => void }) {
  return (
    <div className="os-titlebar">
      <div className="os-icon">SL</div>
      <div className="os-title">{title}</div>
      <span className="os-btn" aria-hidden>&#x2013;</span>
      <span className="os-btn" aria-hidden>&#x25A1;</span>
      <button className="os-btn close" onClick={onClose} title="Close" aria-label="Close">&#x2715;</button>
    </div>
  );
}

export function ThemeButton() {
  const { state, toggleTheme } = useApp();
  return (
    <button className="btn" onClick={toggleTheme} title="Switch between Microsoft Light and Dark Theme">
      {state.dark ? '☀ Light Theme' : '🌙 Dark Theme'}
    </button>
  );
}

/** A secondary WPF window rendered as a modal: OS title bar + Microsoft 365 blue app bar + body. */
export function Win({ title, appTitle, page, right, width, height, children, footer }: {
  title: string; appTitle?: string; page?: string; right?: ReactNode; width: number; height: number; children: ReactNode; footer?: ReactNode;
}) {
  const { close } = useApp();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);
  return (
    <div className="win" style={{ width, height }} role="dialog" aria-label={title}>
      <OsTitleBar title={title} onClose={close} />
      <div className="appbar">
        <span className="title">{appTitle ?? 'SiteLine Deployment Manager'}</span>
        {page && <><span className="pipe">|</span><span className="page">{page}</span></>}
        <span className="grow" />
        {right}
      </div>
      <div className="win-body">{children}</div>
      {footer}
    </div>
  );
}

export function Field({ label, children, style }: { label: ReactNode; children: ReactNode; style?: React.CSSProperties }) {
  return <div className="field" style={style}><label>{label}</label>{children}</div>;
}

export function Select({ value, onChange, options, style, className }: {
  value: string; onChange: (v: string) => void; options: (string | { value: string; label: string })[]; style?: React.CSSProperties; className?: string;
}) {
  return (
    <select className={`select ${className ?? ''}`} value={value} onChange={(e) => onChange(e.target.value)} style={style}>
      {options.map((o) => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export interface Column<T> {
  key: string;
  header: string;
  width?: number;
  mono?: boolean;
  bold?: boolean;
  semibold?: boolean;
  value?: (row: T) => string;
  render?: (row: T) => ReactNode;
  color?: (row: T) => string | undefined;
  /** When set, the cell is editable in place (click the cell of the selected row, or press F2). */
  onEdit?: (row: T, value: string) => void;
}

export function DataGrid<T>({ columns, rows, rowKey, selected, onSelect, onOpen, tooltip, dirty, empty }: {
  columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; selected?: string | null;
  onSelect?: (r: T) => void; onOpen?: (r: T) => void; tooltip?: (r: T) => ReactNode; dirty?: (r: T, key: string) => boolean; empty?: ReactNode;
}) {
  const [editing, setEditing] = useState<{ row: string; col: string; value: string } | null>(null);
  const [tip, setTip] = useState<{ row: T; x: number; y: number } | null>(null);
  const tipTimer = useRef<number | undefined>(undefined);

  const commit = () => {
    if (!editing) return;
    const row = rows.find((r) => rowKey(r) === editing.row);
    const col = columns.find((c) => c.key === editing.col);
    if (row && col?.onEdit) {
      const prev = col.value ? col.value(row) : '';
      if (prev !== editing.value) col.onEdit(row, editing.value);
    }
    setEditing(null);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'F2' || !selected) return;
    const col = columns.find((c) => c.onEdit);
    const row = rows.find((r) => rowKey(r) === selected);
    if (col && row) setEditing({ row: selected, col: col.key, value: col.value?.(row) ?? '' });
  };

  return (
    <div className="dg-wrap" tabIndex={0} onKeyDown={onKeyDown} onMouseLeave={() => { window.clearTimeout(tipTimer.current); setTip(null); }}>
      <table className="dg">
        <colgroup>{columns.map((c) => <col key={c.key} style={{ width: c.width ? c.width : undefined }} />)}</colgroup>
        <thead><tr>{columns.map((c) => <th key={c.key}>{c.header}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => {
            const k = rowKey(r);
            const isSel = selected === k;
            return (
              <tr key={k} className={isSel ? 'sel' : ''}
                onDoubleClick={() => { setEditing(null); onOpen?.(r); }}
                onMouseEnter={(e) => {
                  if (!tooltip) return;
                  const x = e.clientX, y = e.clientY;
                  window.clearTimeout(tipTimer.current);
                  tipTimer.current = window.setTimeout(() => setTip({ row: r, x, y }), 220);
                }}
                onMouseMove={(e) => { if (tip && tip.row === r) setTip({ row: r, x: e.clientX, y: e.clientY }); }}
                onMouseLeave={() => { window.clearTimeout(tipTimer.current); setTip(null); }}>
                {columns.map((c) => {
                  const isEd = editing && editing.row === k && editing.col === c.key;
                  if (isEd) {
                    return (
                      <td key={c.key} className="editing">
                        <input autoFocus value={editing.value} className={c.mono ? 'mono' : ''}
                          onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                          onBlur={commit}
                          onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(null); }} />
                      </td>
                    );
                  }
                  const style: React.CSSProperties = {};
                  if (c.mono) style.fontFamily = 'var(--mono)';
                  if (c.bold) style.fontWeight = 700;
                  if (c.semibold) style.fontWeight = 600;
                  const col = c.color?.(r);
                  if (col && !isSel) style.color = col;
                  return (
                    <td key={c.key} style={style} className={dirty?.(r, c.key) ? 'dirty' : ''}
                      title={c.onEdit && isSel ? 'Click to edit • Enter to commit • Esc to cancel' : undefined}
                      onClick={() => {
                        if (isSel && c.onEdit) setEditing({ row: k, col: c.key, value: c.value?.(r) ?? '' });
                        else onSelect?.(r);
                      }}>
                      {c.render ? c.render(r) : c.value?.(r)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length === 0 && empty}
      {tip && tooltip && (
        <div className="rowtip" style={{ left: Math.min(tip.x + 16, window.innerWidth - 372), top: Math.min(tip.y + 18, window.innerHeight - 230) }}>
          {tooltip(tip.row)}
        </div>
      )}
    </div>
  );
}

export function Pbar({ pct, color }: { pct: number; color: string }) {
  return <div className="pbar"><div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} /></div>;
}
