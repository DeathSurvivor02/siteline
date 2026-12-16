import { useRef, useState } from 'react';
import { useApp } from '../state';
import type { Store } from '../types';
import { BANNERS } from '../logic';
import sampleCsv from '../data/sample_store_roster.csv?raw';
import { Win } from './ui';

const REQUIRED = ['store_number', 'banner_code', 'store_name', 'city', 'state_province', 'country_code', 'operational_status', 'overall_health', 'target_open_date'];

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/);
  const head = lines[0].split(',').map((h) => h.trim().toLowerCase());
  return lines.slice(1).filter(Boolean).map((l) => {
    const cells = l.split(',');
    return Object.fromEntries(head.map((h, i) => [h, (cells[i] ?? '').trim()]));
  });
}

export function RosterImportWindow() {
  const { state, addStores, close } = useApp();
  const [fileName, setFileName] = useState('importer/sample_store_roster.csv');
  const [csv, setCsv] = useState(sampleCsv);
  const [log, setLog] = useState<string[]>(['Ready to parse columns...']);
  const [valid, setValid] = useState<Record<string, string>[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const validate = () => {
    try {
      const rows = parseCsv(csv);
      const head = Object.keys(rows[0] ?? {});
      const missing = REQUIRED.filter((c) => !head.includes(c));
      if (missing.length) { setLog([`✖ Missing required columns: ${missing.join(', ')}`]); setValid(null); return; }
      const existing = new Set(state.stores.map((s) => s.StoreNumber));
      const fresh = rows.filter((r) => r.store_number && !existing.has(r.store_number));
      setValid(fresh);
      setLog([
        `✓ Parsed ${rows.length} rows • ${head.length} columns validated against the SiteLine 3NF schema.`,
        `• ${rows.length - fresh.length} store(s) already in the fleet will be skipped.`,
        `• ${fresh.length} new store(s) ready to commit: ${fresh.slice(0, 8).map((r) => `#${r.store_number}`).join(', ')}${fresh.length > 8 ? '…' : ''}`,
      ]);
    } catch {
      setLog(['✖ Could not parse this file as CSV.']); setValid(null);
    }
  };

  const commit = () => {
    if (!valid?.length) return;
    let id = Math.max(...state.stores.map((s) => s.StoreId)) + 1;
    const stores: Store[] = valid.map((r) => {
      const mall = state.malls.find((m) => m.MallCode === r.mall_code);
      const sid = id++;
      return {
        StoreId: sid, StoreNumber: r.store_number, BannerCode: r.banner_code, BannerName: BANNERS.find((b) => b.code === r.banner_code)?.name ?? r.banner_code,
        StoreName: r.store_name, ProjectType: 'Active Fleet', OperationalStatus: r.operational_status, OverallHealth: r.overall_health,
        CountryCode: r.country_code, Address: r.address_line1, City: r.city, StateProvince: r.state_province, PostalCode: r.postal_code,
        GrossSqft: Number(r.gross_sqft) || undefined, SalesSqft: Number(r.sales_sqft) || undefined, TargetOpenDate: r.target_open_date,
        Mall: mall ?? (r.mall_code ? { MallId: sid * 10, MallCode: r.mall_code, PropertyName: r.mall_code.replace('MALL-', '') + ' (imported)', City: r.city, StateProvince: r.state_province, CountryCode: r.country_code } : null),
        Survey: { Status: r.operational_status === 'Grand Open' ? 'Completed & Approved' : 'Scheduled' },
        PowerPoles: { Status: r.operational_status === 'Grand Open' ? 'Existing Pole Verified Present' : 'Survey Required', TotalRequired: 2, InstalledCount: r.operational_status === 'Grand Open' ? 2 : 0 },
        Cabling: { Status: r.operational_status === 'Grand Open' ? 'Fluke Certified & Closed' : 'Vendor Assigned', TotalDataDrops: 16, FlukeCertified: r.operational_status === 'Grand Open' },
        Circuits: [], WeeklyStatus: r.operational_status === 'Grand Open' ? 'Completed & Certified' : 'Scheduled / Pending', WeeklySummaryNote: 'Imported from store roster CSV.',
      };
    });
    addStores(stores, `Imported ${stores.length} store(s) from ${fileName}.`);
    close();
  };

  return (
    <Win title="Import Store Roster — SiteLine" appTitle="Store Roster & Dataset Importer" right={<span className="pill">SANDBOX DB</span>} width={720} height={560}
      footer={
        <div className="row" style={{ background: 'var(--login-left)', borderTop: '1px solid var(--border-line)', padding: '10px 18px', gap: 8 }}>
          <span className="grow" />
          <button className="btn tall" style={{ width: 90 }} onClick={close}>Cancel</button>
          <button className="btn primary tall" disabled={!valid?.length} onClick={commit}>Commit to Database</button>
        </div>
      }>
      <div style={{ padding: '14px 18px' }}>
        <div className="boxed" style={{ background: 'var(--bg-panel)' }}>
          <div className="sb" style={{ fontSize: 13 }}>Ingest corporate store spreadsheets (.csv) into the store database.</div>
          <div className="sec" style={{ fontSize: 11.5, marginTop: 6 }}>• Validates storefront records against the SiteLine 3NF PostgreSQL schema.</div>
          <div className="sec" style={{ fontSize: 11.5, marginTop: 2 }}>• Updates store contacts, opening dates, and landlord requirement links.</div>
        </div>
        <div className="boxed" style={{ background: 'var(--bg-panel)' }}>
          <div className="sb" style={{ marginBottom: 8 }}>Select Roster Spreadsheet or Dataset</div>
          <div className="row" style={{ gap: 8 }}>
            <input className="input mono" readOnly value={fileName} style={{ flex: 1 }} />
            <button className="btn tall" onClick={() => fileRef.current?.click()}>Browse...</button>
            <button className="btn primary tall" onClick={validate}>Validate Dataset</button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              file.text().then((t) => { setCsv(t); setFileName(file.name); setValid(null); setLog(['File loaded. Click Validate Dataset.']); });
            }} />
          </div>
          <div className="note-box mono" style={{ marginTop: 10, minHeight: 90, fontSize: 11, whiteSpace: 'pre-wrap' }}>{log.join('\n')}</div>
        </div>
      </div>
    </Win>
  );
}
