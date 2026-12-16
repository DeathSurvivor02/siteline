import { useMemo, useState } from 'react';
import { useApp } from '../state';
import type { MallProperty } from '../types';
import { DataGrid, Field, Select, Win, type Column } from './ui';

const reqStatus = (m: MallProperty) => (m.SpecialRules || m.RequirementsCircuits ? 'Has Req.' : m.MallContacted ? 'No Req. (Contacted)' : 'Not Contacted');
const blank = (): MallProperty => ({ MallId: Date.now(), MallCode: 'MALL-NEW', PropertyName: '', CountryCode: 'CA', PropertyType: 'Enclosed Regional Mall', CoiRequired: true, NightWorkOnly: false, DeliveryWindow: '06:00 - 09:30', MinGeneralLiabilityCad: 5000000, MallContacted: false });
const s = (v: unknown) => (v === undefined || v === null ? '' : String(v));

export function ComplianceWindow({ initialMall }: { initialMall?: string }) {
  const { state, updateMall, open, close, saveAll } = useApp();
  const [reqFilter, setReqFilter] = useState('ALL');
  const [region, setRegion] = useState('ALL');
  const [sel, setSel] = useState<string | null>(initialMall ?? state.malls[0]?.MallCode ?? null);
  const current = state.malls.find((m) => m.MallCode === sel);
  const [draft, setDraft] = useState<MallProperty | null>(current ? { ...current } : null);
  const [isNew, setIsNew] = useState(false);
  const [notice, setNotice] = useState('');

  const pick = (m: MallProperty) => { setSel(m.MallCode); setDraft({ ...m }); setIsNew(false); setNotice(''); };

  const rows = useMemo(() => state.malls.filter((m) => {
    if (region !== 'ALL' && m.CountryCode !== region) return false;
    const st = reqStatus(m);
    if (reqFilter === 'HAS') return st === 'Has Req.';
    if (reqFilter === 'NOREQ') return st === 'No Req. (Contacted)';
    if (reqFilter === 'NOT') return st === 'Not Contacted';
    if (reqFilter === 'CONTACTED') return !!m.MallContacted;
    if (reqFilter === 'MISSING') return st !== 'Has Req.';
    return true;
  }), [state.malls, reqFilter, region]);

  const counts = {
    has: state.malls.filter((m) => reqStatus(m) === 'Has Req.').length,
    noreq: state.malls.filter((m) => reqStatus(m) === 'No Req. (Contacted)').length,
    not: state.malls.filter((m) => reqStatus(m) === 'Not Contacted').length,
  };

  const inline = (key: keyof MallProperty, label: string) => (m: MallProperty, v: string) =>
    updateMall({ ...m, [key]: v }, [{ field: label, prev: s(m[key]), next: v }]);

  const cols: Column<MallProperty>[] = [
    { key: 'code', header: 'CODE', width: 105, mono: true, bold: true, value: (m) => m.MallCode },
    { key: 'name', header: 'PROPERTY NAME', width: 210, semibold: true, value: (m) => m.PropertyName, onEdit: inline('PropertyName', 'Property Name') },
    { key: 'city', header: 'CITY', width: 120, value: (m) => s(m.City) },
    { key: 'st', header: 'ST', width: 44, mono: true, value: (m) => s(m.StateProvince) },
    { key: 'out', header: 'OUTREACH', width: 110, value: (m) => (m.MallContacted ? 'Contacted' : 'Not Contacted'), color: (m) => (m.MallContacted ? 'var(--green)' : 'var(--amber-text)') },
    { key: 'req', header: 'REQUIREMENTS STATUS', width: 160, value: reqStatus, color: (m) => (reqStatus(m) === 'Has Req.' ? 'var(--accent)' : undefined) },
    { key: 'coi', header: 'COI', width: 52, mono: true, value: (m) => (m.CoiRequired ? 'Yes' : 'No') },
    { key: 'ah', header: 'AFTER HRS', width: 80, mono: true, value: (m) => (m.NightWorkOnly ? 'Yes' : 'No') },
    { key: 'cab', header: 'CABLING CO', width: 160, value: (m) => s(m.CablingVendor), onEdit: inline('CablingVendor', 'Cabling Contractor') },
    { key: 'dw', header: 'DELIVERY WINDOW', width: 125, mono: true, value: (m) => s(m.DeliveryWindow), onEdit: inline('DeliveryWindow', 'Delivery Window') },
  ];

  const set = (patch: Partial<MallProperty>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const inp = (k: keyof MallProperty, mono = false) => <input className={`input${mono ? ' mono' : ''}`} value={s(draft?.[k])} onChange={(e) => set({ [k]: e.target.value } as Partial<MallProperty>)} />;
  const area = (k: keyof MallProperty) => <textarea className="textarea" style={{ minHeight: 56 }} value={s(draft?.[k])} onChange={(e) => set({ [k]: e.target.value } as Partial<MallProperty>)} />;

  const saveRecord = () => {
    if (!draft) return;
    if (!draft.PropertyName.trim()) { setNotice('Property Name is required.'); return; }
    const prev = state.malls.find((m) => m.MallCode === draft.MallCode);
    const changes = prev
      ? (Object.keys(draft) as (keyof MallProperty)[]).filter((k) => s(prev[k]) !== s(draft[k])).map((k) => ({ field: String(k).replace(/([a-z])([A-Z])/g, '$1 $2'), prev: s(prev[k]), next: s(draft[k]) }))
      : [{ field: 'Property Created', prev: '—', next: draft.PropertyName }];
    if (changes.length === 0) { setNotice('No changes to save.'); return; }
    const toSave = { ...draft, MinGeneralLiabilityCad: Number(draft.MinGeneralLiabilityCad) || 0 };
    updateMall(toSave, changes);
    setSel(toSave.MallCode); setIsNew(false);
    setNotice(`✓ Saved ${changes.length} change${changes.length === 1 ? '' : 's'} to ${draft.MallCode}`);
  };

  return (
    <Win title="Landlord Compliance & Requirements Directory — SiteLine" page="Landlord Compliance & Property Requirements Directory" width={1440} height={880}
      footer={<div className="statusbar blue"><span>Ready — Landlord Compliance Registry ({state.malls.length} properties)</span><span className="grow" /><span>SiteLine Store Rollout Manager</span></div>}>
      <div className="row" style={{ background: 'var(--bg-panel)', borderBottom: '1px solid var(--border-line)', padding: '10px 16px', gap: 14, flexShrink: 0, flexWrap: 'wrap' }}>
        <div className="grow">
          <div style={{ fontSize: 14, fontWeight: 600 }}>Property Registry (Double-click cells or use form on right to edit)</div>
          <div className="sec" style={{ fontSize: 11.5, marginTop: 2 }}>Manage property outreach status, TTU/cabling mandates, COI thresholds, and loading dock windows. Cells in the table and fields on the right are directly editable.</div>
        </div>
        <span className="sb" style={{ color: 'var(--accent)' }}>Has Req: {counts.has}</span>
        <span className="sb" style={{ color: 'var(--green)' }}>No Req (Contacted): {counts.noreq}</span>
        <span className="sb" style={{ color: 'var(--amber-text)' }}>Not Contacted: {counts.not}</span>
        <button className="btn primary" onClick={() => { saveRecord(); saveAll('Landlord Compliance'); }}>💾 Save Selected</button>
        <button className="btn" onClick={() => { setDraft(blank()); setIsNew(true); setSel(null); setNotice(''); }}>+ New Property</button>
        <button className="btn" onClick={() => open({ kind: 'history' })}>🕒 Change History...</button>
        <button className="btn" onClick={close}>Close</button>
      </div>

      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 12px 460px', padding: 12 }}>
        <div className="col" style={{ minHeight: 0, minWidth: 0 }}>
          <div className="filterbar" style={{ marginBottom: 8 }}>
            <Select value={reqFilter} onChange={setReqFilter} style={{ width: 210 }} options={[{ value: 'ALL', label: 'All Requirement Statuses' }, { value: 'HAS', label: 'Has Requirements' }, { value: 'NOREQ', label: 'No Req. (Contacted)' }, { value: 'NOT', label: 'Not Contacted' }, { value: 'CONTACTED', label: 'All Contacted Malls' }, { value: 'MISSING', label: 'All Missing Requirements' }]} />
            <Select value={region} onChange={setRegion} style={{ width: 170 }} options={[{ value: 'ALL', label: 'All Regions' }, { value: 'US', label: 'US — United States' }, { value: 'CA', label: 'CA — Canada' }]} />
            <span className="grow" />
            <span className="muted" style={{ fontSize: 11 }}>Showing {rows.length} Mall Properties</span>
          </div>
          <div className="panel" style={{ flex: 1 }}>
            <DataGrid columns={cols} rows={rows} rowKey={(m) => m.MallCode} selected={sel} onSelect={pick} onOpen={pick} />
          </div>
        </div>
        <div />
        <div className="panel" style={{ minHeight: 0 }}>
          <div style={{ background: 'var(--bg-header)', borderBottom: '1px solid var(--border-line)', padding: '10px 14px' }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Property Compliance Record</div>
            <div className="muted" style={{ fontSize: 11 }}>{draft ? (isNew ? 'New property — fill in the details and save.' : `${draft.MallCode} • ${draft.PropertyName}`) : 'Select a property from the table or create a new record.'}</div>
          </div>
          {draft && (
            <div style={{ flex: 1, overflow: 'auto', padding: '12px 14px' }}>
              <div className="grid2" style={{ columnGap: 12 }}>
                <Field label="Mall Code:"><input className="input mono" value={draft.MallCode} readOnly={!isNew} onChange={(e) => set({ MallCode: e.target.value.toUpperCase() })} /></Field>
                <Field label="Country:"><Select value={s(draft.CountryCode)} onChange={(v) => set({ CountryCode: v })} options={[{ value: 'CA', label: 'CA — Canada' }, { value: 'US', label: 'US — United States' }]} /></Field>
              </div>
              <Field label="Property Name:">{inp('PropertyName')}</Field>
              <Field label="Street Address:">{inp('Address')}</Field>
              <div className="grid2" style={{ columnGap: 12 }}>
                <Field label="Landlord Company:">{inp('LandlordCompany')}</Field>
                <Field label="Property Type:"><Select value={s(draft.PropertyType)} onChange={(v) => set({ PropertyType: v })} options={Array.from(new Set([s(draft.PropertyType) || 'Enclosed Regional Mall', 'Enclosed Regional Mall', 'Power Centre / Strip Mall', 'Outlet Centre', 'Street Front Flagship']))} /></Field>
                <Field label="City:">{inp('City')}</Field>
                <Field label="Province / State:">{inp('StateProvince')}</Field>
              </div>
              <div className="caps sm" style={{ margin: '4px 0 8px' }}>PROPERTY MANAGEMENT CONTACTS</div>
              <div className="grid2" style={{ columnGap: 12 }}>
                <Field label="Operations Contact Name:">{inp('ManagementContactName')}</Field>
                <Field label="Operations Phone:">{inp('ManagementPhone', true)}</Field>
                <Field label="Operations Email:">{inp('ManagementEmail')}</Field>
                <Field label="Security Dispatch Phone:">{inp('SecurityPhone', true)}</Field>
              </div>
              <div className="caps sm" style={{ margin: '4px 0 8px' }}>OUTREACH STATUS &amp; DEPLOYMENT PROTOCOLS</div>
              <div className="grid2" style={{ columnGap: 12 }}>
                <Field label="Landlord Contacted:"><Select value={draft.MallContacted ? 'yes' : 'no'} onChange={(v) => set({ MallContacted: v === 'yes' })} options={[{ value: 'yes', label: 'Yes — Contacted' }, { value: 'no', label: 'No — Not Contacted' }]} /></Field>
                <Field label="Assigned Team Member:">{inp('AssignedTeamMember')}</Field>
                <Field label="COI Required:"><Select value={draft.CoiRequired ? 'yes' : 'no'} onChange={(v) => set({ CoiRequired: v === 'yes' })} options={[{ value: 'yes', label: 'Yes — Certificate Required' }, { value: 'no', label: 'No — Exempt' }]} /></Field>
                <Field label="After Hours Required:"><Select value={draft.NightWorkOnly ? 'yes' : 'no'} onChange={(v) => set({ NightWorkOnly: v === 'yes' })} options={[{ value: 'yes', label: 'Yes — Night Shift Only' }, { value: 'no', label: 'No — Daytime Permitted' }]} /></Field>
                <Field label="Delivery Window:">{inp('DeliveryWindow', true)}</Field>
                <Field label="Min. General Liability ($):">{inp('MinGeneralLiabilityCad', true)}</Field>
                <Field label="Assigned Cabling Contractor:">{inp('CablingVendor')}</Field>
                <Field label="Lead Field Technician:">{inp('LeadTechnicianName')}</Field>
              </div>
              <Field label="Requirements for TTU & Cabling:">{area('SpecialRules')}</Field>
              <Field label="Requirements for Circuits (ISP / Demarc / Rooftop):">{area('RequirementsCircuits')}</Field>
              <Field label="Intermediate Steps & Outreach Log:">{area('IntermediateSteps')}</Field>
            </div>
          )}
          <div className="row" style={{ borderTop: '1px solid var(--border-line)', padding: '8px 14px', gap: 8 }}>
            <span className="grow sb" style={{ fontSize: 11.5, color: notice.startsWith('✓') ? 'var(--green)' : 'var(--red)' }}>{notice}</span>
            <button className="btn primary" disabled={!draft} onClick={saveRecord}>Save Property Record</button>
          </div>
        </div>
      </div>
    </Win>
  );
}
