import { useMemo, useState } from 'react';
import { useApp } from '../state';
import type { Circuit, Store } from '../types';
import { fmtTimestamp, mallName } from '../logic';
import { DataGrid, Field, Select, Win, type Column } from './ui';
import type { HistoryEntry } from '../types';

const TABS = ['1. Site Survey', '2. Power Poles', '3. Structured Cabling', '4. WAN Circuits', '5. Landlord Compliance', '6. Change History'];
const STAGES = ['Planning', 'Site Survey', 'GC Construction', 'Low-Voltage & Power Poles', 'IT Staging & Telecom', 'Pre-Opening QA', 'Fixturing', 'Low-Voltage Cabling', 'Grand Open', 'Active Fleet', 'Store Closure'];

const s = (v: unknown) => (v === undefined || v === null ? '' : String(v));

function flatten(st: Store): Record<string, string> {
  const m = st.Mall ?? undefined;
  const out: Record<string, string> = {
    'Store Name': st.StoreName, 'Overall Health': st.OverallHealth, 'Target Open Date': s(st.TargetOpenDate), 'Operational Stage': st.OperationalStatus,
    'Survey Ceiling Type': s(st.Survey?.CeilingType), 'Clear Deck Height': s(st.Survey?.CeilingHeightFeet), 'Survey Status': s(st.Survey?.Status),
    'Demarc Location': s(st.Survey?.DemarcLocation), 'Demarc Conduit': st.Survey?.DemarcConduitAvailable === false ? 'Blocked' : 'Clear',
    'Surveyor': s(st.Survey?.SurveyorName), 'Rack Location': s(st.Survey?.MdfRackLocation), 'Survey Date': s(st.Survey?.ActualDate ?? st.Survey?.ScheduledDate), 'Survey Notes': s(st.Survey?.Notes),
    'Power Poles Status': s(st.PowerPoles?.Status), 'Poles Installed': s(st.PowerPoles?.InstalledCount), 'Poles Required': s(st.PowerPoles?.TotalRequired),
    'Pole Finish': s(st.PowerPoles?.FinishColor), 'Pole Mount': s(st.PowerPoles?.CeilingMountType), 'Cash Wrap Drops': s(st.PowerPoles?.CashWrapFeedDrops),
    'Electrical Contractor': s(st.PowerPoles?.ElectricalContractor), 'Pole Blocker Notes': s(st.PowerPoles?.BlockerReason),
    'Cabling Status': s(st.Cabling?.Status), 'Total Data Drops': s(st.Cabling?.TotalDataDrops), 'POS Drops': s(st.Cabling?.PosDrops), 'AP Drops': s(st.Cabling?.ApDrops),
    'Fluke Certification': st.Cabling?.FlukeCertified ? 'Certified' : 'Pending', 'Cabling Contractor': s(st.Cabling?.Vendor), 'Lead Technician': s(st.Cabling?.LeadTechName),
    'Landlord Contacted': m?.MallContacted ? 'Yes' : 'No', 'COI Required': m?.CoiRequired ? 'Yes' : 'No', 'After Hours': m?.NightWorkOnly ? 'Yes' : 'No',
    'Delivery Window': s(m?.DeliveryWindow), 'Landlord Company': s(m?.LandlordCompany), 'Outreach Member': s(m?.AssignedTeamMember),
    'Min. General Liability': s(m?.MinGeneralLiabilityCad), 'Ops Contact': s(m?.ManagementContactName), 'Ops Phone': s(m?.ManagementPhone),
    'Ops Email': s(m?.ManagementEmail), 'Security Phone': s(m?.SecurityPhone), 'TTU & Cabling Rules': s(m?.SpecialRules), 'Outreach Log': s(m?.IntermediateSteps),
  };
  st.Circuits.forEach((c) => {
    out[`${c.Role} Carrier`] = c.CarrierName; out[`${c.Role} Service`] = s(c.ServiceType);
    out[`${c.Role} Bandwidth`] = `${s(c.BandwidthDownMbps)}/${s(c.BandwidthUpMbps)}`; out[`${c.Role} Order Status`] = c.OrderStatus;
  });
  return out;
}

export function StoreDetailWindow({ storeNumber, initialTab }: { storeNumber: string; initialTab: number }) {
  const { state, updateStore, close, open } = useApp();
  const original = state.stores.find((x) => x.StoreNumber === storeNumber)!;
  const [tab, setTab] = useState(initialTab);
  const [d, setD] = useState<Store>(() => structuredClone(original));
  const [notice, setNotice] = useState('');

  const set = (patch: Partial<Store>) => setD((x) => ({ ...x, ...patch }));
  const setSub = <K extends 'Survey' | 'PowerPoles' | 'Cabling'>(k: K, patch: Partial<NonNullable<Store[K]>>) => setD((x) => ({ ...x, [k]: { ...(x[k] ?? {}), ...patch } }));
  const setMall = (patch: Record<string, unknown>) => setD((x) => ({ ...x, Mall: x.Mall ? { ...x.Mall, ...patch } : x.Mall }));
  const setCircuit = (i: number, patch: Partial<Circuit>) => setD((x) => ({ ...x, Circuits: x.Circuits.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));

  const changes = useMemo(() => {
    const a = flatten(original), b = flatten(d);
    return Object.keys(b).filter((k) => a[k] !== b[k]).map((k) => ({ field: k, prev: a[k] ?? '', next: b[k] }));
  }, [original, d]);

  const save = () => {
    if (changes.length === 0) { setNotice('No changes to save.'); return; }
    updateStore(storeNumber, d, 'Store Specifications', changes);
    setNotice(`✓ Saved ${changes.length} change${changes.length === 1 ? '' : 's'} at ${new Date().toLocaleTimeString()}`);
  };

  const history = state.history.filter((h) => h.storeNumber === storeNumber);
  const histCols: Column<HistoryEntry>[] = [
    { key: 't', header: 'TIMESTAMP', width: 140, mono: true, value: (h) => fmtTimestamp(h.timestamp) },
    { key: 'o', header: 'OPERATOR', width: 130, semibold: true, value: (h) => h.operator },
    { key: 'c', header: 'CATEGORY', width: 135, mono: true, value: (h) => h.category },
    { key: 'f', header: 'FIELD / ACTION', width: 165, semibold: true, value: (h) => h.field },
    { key: 'p', header: 'PREVIOUS VALUE', width: 135, value: (h) => h.previous },
    { key: 'n', header: 'NEW VALUE', width: 135, semibold: true, value: (h) => h.next },
    { key: 's', header: 'SUMMARY', width: 300, value: (h) => h.summary },
  ];

  const inp = (value: unknown, onChange: (v: string) => void, mono = false) =>
    <input className={`input${mono ? ' mono' : ''}`} style={{ minHeight: 34 }} value={s(value)} onChange={(e) => onChange(e.target.value)} />;
  const num = (v: string) => (v === '' || isNaN(Number(v)) ? undefined : Number(v));
  const area = (value: unknown, onChange: (v: string) => void, h = 68) =>
    <textarea className="textarea" style={{ minHeight: h }} value={s(value)} onChange={(e) => onChange(e.target.value)} />;
  const m = d.Mall;

  return (
    <Win title="Store Engineering & Deployment Record — SiteLine" page="Store Engineering Specification" right={<span style={{ fontSize: 11.5, color: '#EBF3FC' }}>Record Editor</span>} width={1060} height={820}
      footer={
        <div className="row" style={{ background: 'var(--bg-header)', borderTop: '1px solid var(--border-line)', padding: '10px 18px', gap: 8, marginTop: 10 }}>
          <span className="grow sb" style={{ fontSize: 12, color: notice.startsWith('✓') ? '#107C10' : 'var(--text-2)' }}>
            {notice || (changes.length ? `${changes.length} unsaved field change${changes.length === 1 ? '' : 's'}` : '')}
          </span>
          <button className="btn primary tall" onClick={save} style={{ padding: '0 14px' }}>💾 Save Now (Autosave Active)</button>
          <button className="btn tall" onClick={() => open({ kind: 'history', storeNumber })}>🕒 Change History...</button>
          <button className="btn tall" style={{ width: 90 }} onClick={close}>Close</button>
        </div>
      }>
      <div className="row" style={{ background: 'var(--ok-bg)', borderBottom: '1px solid #86EFAC', padding: '6px 16px', gap: 8, flexShrink: 0 }}>
        <span style={{ width: 8, height: 8, borderRadius: 4, background: '#10B981' }} />
        <span className="mono b" style={{ fontSize: 10.5, color: '#047857', marginRight: 4 }}>LIVE CO-EDITING</span>
        <span style={{ background: '#7C3AED', color: '#fff', borderRadius: 12, padding: '2px 8px', fontSize: 11, border: '1.5px solid #fff' }}><b className="mono" style={{ fontSize: 10.5 }}>CT</b> Claire Tremblay <span style={{ fontSize: 10, color: '#E0E7FF' }}>• Tab 4</span></span>
        <span className="grow" />
        <span className="sec" style={{ fontSize: 11 }}>Edits sync live across all collaborators</span>
        <span className="mono b" style={{ fontSize: 10, background: '#DCFCE7', border: '1px solid #86EFAC', color: '#15803D', padding: '2px 6px', borderRadius: 3 }}>⚡ Realtime (simulated)</span>
      </div>

      <div className="row" style={{ background: 'var(--bg-panel)', borderBottom: '1px solid var(--border-line)', padding: '12px 18px', gap: 14, flexShrink: 0, flexWrap: 'wrap' }}>
        <div style={{ width: 44, height: 44, background: '#EFF6FC', border: '1px solid #0F6CBD', borderRadius: 2, display: 'grid', placeItems: 'center', color: '#0F6CBD', font: '700 15px var(--mono)' }}>{d.BannerCode}</div>
        <div className="grow">
          <div className="row" style={{ gap: 10, marginBottom: 8 }}>
            <span style={{ fontSize: 16, fontWeight: 600 }}>Store #{d.StoreNumber}</span>
            <span className="mono b sec" style={{ fontSize: 10.5, background: 'var(--bg-header)', border: '1px solid var(--border-line)', borderRadius: 2, padding: '1px 6px' }}>{d.CountryCode}</span>
            <span className="sec" style={{ marginLeft: 4 }}>Health:</span>
            <Select value={d.OverallHealth} onChange={(v) => set({ OverallHealth: v })} style={{ width: 150 }} options={['On Track', 'At Risk', 'Critical Blocker', 'Complete']} />
          </div>
          <div className="row" style={{ gap: 6 }}>
            <span className="sec">Store Name:</span>
            <input className="input" style={{ width: 260 }} value={d.StoreName} onChange={(e) => set({ StoreName: e.target.value })} />
            <span className="sec" style={{ marginLeft: 8 }}>Property:</span>
            <b className="ellipsis" style={{ fontSize: 12.5 }}>{mallName(d)}</b>
          </div>
        </div>
        <div className="col" style={{ alignItems: 'flex-end', gap: 8 }}>
          <div className="row" style={{ gap: 6 }}><span className="sec">Target Open:</span><input className="input mono" style={{ width: 130 }} value={s(d.TargetOpenDate)} onChange={(e) => set({ TargetOpenDate: e.target.value })} /></div>
          <div className="row" style={{ gap: 6 }}><span className="sec">Stage:</span><Select value={d.OperationalStatus} onChange={(v) => set({ OperationalStatus: v })} style={{ width: 190 }} options={STAGES.includes(d.OperationalStatus) ? STAGES : [d.OperationalStatus, ...STAGES]} /></div>
        </div>
      </div>

      <div className="col" style={{ flex: 1, minHeight: 0, margin: '10px 14px 0' }}>
        <div className="tabs">{TABS.map((t, i) => <div key={t} className={`tab${tab === i ? ' on' : ''}`} onClick={() => setTab(i)}>{t}</div>)}</div>
        <div className="tabpanel">
          {tab === 0 && (
            <div style={{ padding: '16px 20px' }}>
              <div className="sec-title">STRUCTURAL &amp; DEMARCATION SPECIFICATIONS</div>
              <div className="grid2">
                <div>
                  <Field label="Ceiling Type:">{inp(d.Survey?.CeilingType, (v) => setSub('Survey', { CeilingType: v }))}</Field>
                  <Field label="Clear Deck Height (Feet):">{inp(d.Survey?.CeilingHeightFeet, (v) => setSub('Survey', { CeilingHeightFeet: num(v) }), true)}</Field>
                  <Field label="Survey Status:"><Select value={s(d.Survey?.Status)} onChange={(v) => setSub('Survey', { Status: v })} options={['Completed & Approved', 'Submitted (Review Pending)', 'Scheduled', 'In Progress', 'Pending Field Survey'].concat(d.Survey?.Status && !['Completed & Approved', 'Submitted (Review Pending)', 'Scheduled', 'In Progress', 'Pending Field Survey'].includes(d.Survey.Status) ? [d.Survey.Status] : [])} /></Field>
                </div>
                <div>
                  <Field label="Demarc Location:">{inp(d.Survey?.DemarcLocation, (v) => setSub('Survey', { DemarcLocation: v }))}</Field>
                  <Field label="Demarc Conduit Status:"><Select value={d.Survey?.DemarcConduitAvailable === false ? 'no' : 'yes'} onChange={(v) => setSub('Survey', { DemarcConduitAvailable: v === 'yes' })} options={[{ value: 'yes', label: 'Clear & Available (Ready)' }, { value: 'no', label: 'Blocked / Missing (Requires Riser Work)' }]} /></Field>
                  <Field label="Surveyor / Field Dispatch:">{inp(d.Survey?.SurveyorName ? `${d.Survey.SurveyorName}${d.Survey.SurveyVendor ? ` — ${d.Survey.SurveyVendor}` : ''}` : '', (v) => setSub('Survey', { SurveyorName: v.split(' — ')[0], SurveyVendor: v.split(' — ')[1] }))}</Field>
                </div>
              </div>
              <div className="boxed">
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', marginBottom: 10 }}>FIELD OBSERVATIONS &amp; INFRASTRUCTURE NOTES</div>
                <div className="grid2">
                  <Field label="Network Rack Location:">{inp(d.Survey?.MdfRackLocation, (v) => setSub('Survey', { MdfRackLocation: v }))}</Field>
                  <Field label="Survey Submission Date:">{inp(d.Survey?.ActualDate ?? d.Survey?.ScheduledDate, (v) => setSub('Survey', { ActualDate: v }), true)}</Field>
                </div>
                <Field label="Facility Observations (Drop Pole, Audio, Ladder, Washrooms):" style={{ marginBottom: 0 }}>{area(d.Survey?.Notes ?? `${d.Survey?.DedicatedCircuitsCount ?? 0} dedicated circuits; rack space ${d.Survey?.MdfRackSpaceAdequate === false ? 'inadequate' : 'adequate'}.`, (v) => setSub('Survey', { Notes: v }), 72)}</Field>
              </div>
            </div>
          )}

          {tab === 1 && (
            <div style={{ padding: '16px 20px' }}>
              <div className="sec-title">WIREMOLD 25DTP-4 CASH WRAP DUAL-CHANNEL FEEDS</div>
              <div className="grid2">
                <div>
                  <Field label="Installation Status:"><Select value={s(d.PowerPoles?.Status)} onChange={(v) => setSub('PowerPoles', { Status: v })} options={['Existing Pole Verified Present', 'New Drop Pole Installation Required', 'Fully Installed & Certified', 'Delivered On Site', 'In Progress', 'Survey Required', 'Pending Site Survey Verification', 'Blocked / On Hold'].concat(d.PowerPoles?.Status && !['Existing Pole Verified Present', 'New Drop Pole Installation Required', 'Fully Installed & Certified', 'Delivered On Site', 'In Progress', 'Survey Required', 'Pending Site Survey Verification', 'Blocked / On Hold'].includes(d.PowerPoles.Status) ? [d.PowerPoles.Status] : [])} /></Field>
                  <div className="grid2" style={{ columnGap: 12 }}>
                    <Field label="Poles Installed:">{inp(d.PowerPoles?.InstalledCount, (v) => setSub('PowerPoles', { InstalledCount: num(v) }), true)}</Field>
                    <Field label="Total Required:">{inp(d.PowerPoles?.TotalRequired, (v) => setSub('PowerPoles', { TotalRequired: num(v) }), true)}</Field>
                  </div>
                  <Field label="Finish Color:">{inp(d.PowerPoles?.FinishColor, (v) => setSub('PowerPoles', { FinishColor: v }))}</Field>
                </div>
                <div>
                  <Field label="Ceiling Mount Type:">{inp(d.PowerPoles?.CeilingMountType, (v) => setSub('PowerPoles', { CeilingMountType: v }))}</Field>
                  <Field label="Cash Wrap Drops:">{inp(d.PowerPoles?.CashWrapFeedDrops, (v) => setSub('PowerPoles', { CashWrapFeedDrops: num(v) }), true)}</Field>
                  <Field label="Electrical Contractor:">{inp(d.PowerPoles?.ElectricalContractor, (v) => setSub('PowerPoles', { ElectricalContractor: v }))}</Field>
                </div>
              </div>
              <Field label={<span style={{ fontWeight: 600, color: '#B91C1C' }}>Blocker / Exception Notes:</span>}>{area(d.PowerPoles?.BlockerReason, (v) => setSub('PowerPoles', { BlockerReason: v }))}</Field>
            </div>
          )}

          {tab === 2 && (
            <div style={{ padding: '16px 20px' }}>
              <div className="sec-title">CAT6 PLENUM STRUCTURED CABLING MATRIX</div>
              <div className="grid2">
                <div>
                  <Field label="Cabling Status:"><Select value={s(d.Cabling?.Status)} onChange={(v) => setSub('Cabling', { Status: v })} options={['Fluke Certified & Closed', 'Pathway & J-Hooks Installed', 'Rough-In In Progress', 'Vendor Assigned', 'Blocked'].concat(d.Cabling?.Status && !['Fluke Certified & Closed', 'Pathway & J-Hooks Installed', 'Rough-In In Progress', 'Vendor Assigned', 'Blocked'].includes(d.Cabling.Status) ? [d.Cabling.Status] : [])} /></Field>
                  <Field label="Total Data Drops:">{inp(d.Cabling?.TotalDataDrops, (v) => setSub('Cabling', { TotalDataDrops: num(v) }), true)}</Field>
                  <div className="grid2" style={{ columnGap: 12 }}>
                    <Field label="POS Drops:">{inp(d.Cabling?.PosDrops, (v) => setSub('Cabling', { PosDrops: num(v) }), true)}</Field>
                    <Field label="AP Wireless Drops:">{inp(d.Cabling?.ApDrops, (v) => setSub('Cabling', { ApDrops: num(v) }), true)}</Field>
                  </div>
                </div>
                <div>
                  <Field label="Fluke Test Certification:"><Select value={d.Cabling?.FlukeCertified ? 'yes' : 'no'} onChange={(v) => setSub('Cabling', { FlukeCertified: v === 'yes' })} options={[{ value: 'yes', label: 'Certified & Passed' }, { value: 'no', label: 'Pending Certification' }]} /></Field>
                  <Field label="Assigned Cabling Contractor:">{inp(d.Cabling?.Vendor, (v) => setSub('Cabling', { Vendor: v }), true)}</Field>
                  <Field label="Lead Field Technician:">{inp(d.Cabling?.LeadTechName, (v) => setSub('Cabling', { LeadTechName: v }))}</Field>
                </div>
              </div>
              <div className="boxed sec" style={{ fontSize: 11.5 }}>
                Grade: <b className="mono">{d.Cabling?.CableGrade ?? 'Cat6 Plenum (CMP)'}</b> • Back office: <b className="mono">{d.Cabling?.BackOfficeDrops ?? 0}</b> • CCTV: <b className="mono">{d.Cabling?.CctvDrops ?? 0}</b> •
                Window: <b className="mono">{d.Cabling?.ScheduledStartDate ?? '—'} → {d.Cabling?.ScheduledCompletionDate ?? '—'}</b>
              </div>
            </div>
          )}

          {tab === 3 && (
            <div style={{ padding: '16px 20px' }}>
              <div className="sec-title">DUAL-WAN CARRIER CIRCUIT INVENTORY (DIRECTLY EDITABLE)</div>
              {d.Circuits.length === 0 && <div className="muted">No circuits ordered yet.</div>}
              {d.Circuits.map((c, i) => (
                <div key={c.CircuitId} className="boxed" style={{ padding: '12px 14px', marginBottom: 10 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1.4fr 0.9fr 1.3fr', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#0F6CBD', marginBottom: 4 }}>{c.Role}</div>
                      <div className="sec" style={{ fontSize: 11, marginBottom: 2 }}>Carrier:</div>
                      {inp(c.CarrierName, (v) => setCircuit(i, { CarrierName: v }))}
                    </div>
                    <div><div className="sec" style={{ fontSize: 11, margin: '18px 0 2px' }}>Service Type &amp; Notes:</div>{inp(c.ServiceType, (v) => setCircuit(i, { ServiceType: v }))}</div>
                    <div><div className="sec" style={{ fontSize: 11, margin: '18px 0 2px' }}>Down / Up (Mbps):</div>
                      <div className="row" style={{ gap: 4 }}>
                        {inp(c.BandwidthDownMbps, (v) => setCircuit(i, { BandwidthDownMbps: num(v) }), true)}<span>/</span>{inp(c.BandwidthUpMbps, (v) => setCircuit(i, { BandwidthUpMbps: num(v) }), true)}
                      </div>
                    </div>
                    <div><div className="sec" style={{ fontSize: 11, margin: '18px 0 2px' }}>Order Status:</div>
                      <Select value={c.OrderStatus} onChange={(v) => setCircuit(i, { OrderStatus: v })} options={Array.from(new Set([c.OrderStatus, 'Order Submitted', 'FOC Confirmed', 'Install Scheduled', 'Tested & Turned Up (Active)', 'Blocked / Escalated']))} />
                    </div>
                  </div>
                  <div className="mono muted" style={{ fontSize: 10.5, marginTop: 8 }}>FOC: {c.FocDate ?? '—'} • Turn-up: {c.TurnupDate ?? '—'} • Demarc extended: {c.DemarcExtended ? 'Yes' : 'No'}</div>
                </div>
              ))}
            </div>
          )}

          {tab === 4 && (
            <div style={{ padding: '16px 20px' }}>
              <div className="row" style={{ gap: 10, marginBottom: 12 }}>
                <span className="sec-title" style={{ margin: 0 }}>LANDLORD COMPLIANCE &amp; DELIVERY REQUIREMENTS{m ? ` — ${m.PropertyName.toUpperCase()}` : ''}</span>
                <span className="sb sec" style={{ fontSize: 10.5, background: 'var(--bg-header)', border: '1px solid var(--border-line)', borderRadius: 2, padding: '2px 8px' }}>
                  {m ? (m.SpecialRules || m.RequirementsCircuits ? 'Has Req.' : m.MallContacted ? 'No Req. (Contacted)' : 'Not Contacted') : 'Street Front'}
                </span>
              </div>
              {!m ? <div className="muted">This store is a standalone / street-front location with no landlord compliance record.</div> : (
                <>
                  <div className="boxed grid2">
                    <div>
                      <Field label="Landlord Contacted:"><Select value={m.MallContacted ? 'yes' : 'no'} onChange={(v) => setMall({ MallContacted: v === 'yes' })} options={[{ value: 'yes', label: 'Yes — Contacted' }, { value: 'no', label: 'No — Not Contacted' }]} /></Field>
                      <Field label="Certificate of Insurance (COI):"><Select value={m.CoiRequired ? 'yes' : 'no'} onChange={(v) => setMall({ CoiRequired: v === 'yes' })} options={[{ value: 'yes', label: 'Mandatory (COI Required)' }, { value: 'no', label: 'Not Required / Exempt' }]} /></Field>
                      <Field label="After Hours Work Mandate:"><Select value={m.NightWorkOnly ? 'yes' : 'no'} onChange={(v) => setMall({ NightWorkOnly: v === 'yes' })} options={[{ value: 'yes', label: 'Mandatory Night Shift Only' }, { value: 'no', label: 'Daytime Work Permitted' }]} /></Field>
                      <Field label="Delivery Window:" style={{ marginBottom: 0 }}>{inp(m.DeliveryWindow, (v) => setMall({ DeliveryWindow: v }), true)}</Field>
                    </div>
                    <div>
                      <Field label="Landlord Management Company:">{inp(m.LandlordCompany, (v) => setMall({ LandlordCompany: v }))}</Field>
                      <Field label="Assigned Outreach Member:">{inp(m.AssignedTeamMember, (v) => setMall({ AssignedTeamMember: v }))}</Field>
                      <Field label="Minimum General Liability ($):">{inp(m.MinGeneralLiabilityCad, (v) => setMall({ MinGeneralLiabilityCad: num(v) }), true)}</Field>
                      <Field label="Assigned Cabling Contractor:" style={{ marginBottom: 0 }}>{inp(m.CablingVendor ?? d.Cabling?.Vendor, (v) => setMall({ CablingVendor: v }), true)}</Field>
                    </div>
                  </div>
                  <div className="boxed">
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', marginBottom: 8 }}>PROPERTY MANAGEMENT CONTACTS</div>
                    <div className="grid2">
                      <div>
                        <Field label="Operations Contact Name:">{inp(m.ManagementContactName, (v) => setMall({ ManagementContactName: v }))}</Field>
                        <Field label="Operations Phone:" style={{ marginBottom: 0 }}>{inp(m.ManagementPhone, (v) => setMall({ ManagementPhone: v }), true)}</Field>
                      </div>
                      <div>
                        <Field label="Operations Email:">{inp(m.ManagementEmail, (v) => setMall({ ManagementEmail: v }))}</Field>
                        <Field label="Security Dispatch Phone:" style={{ marginBottom: 0 }}>{inp(m.SecurityPhone, (v) => setMall({ SecurityPhone: v }), true)}</Field>
                      </div>
                    </div>
                  </div>
                  <Field label="Requirements for TTU & Cabling:">{area(m.SpecialRules, (v) => setMall({ SpecialRules: v }), 64)}</Field>
                  <Field label="Intermediate Steps & Outreach Log:">{area(m.IntermediateSteps, (v) => setMall({ IntermediateSteps: v }), 60)}</Field>
                  <button className="btn tall" style={{ width: 220 }} onClick={() => open({ kind: 'compliance', mallCode: m.MallCode })}>Open Full Landlord Directory...</button>
                </>
              )}
            </div>
          )}

          {tab === 5 && (
            <div className="col" style={{ padding: '12px 14px', height: '100%' }}>
              <div className="row" style={{ marginBottom: 8 }}>
                <span className="caps accent grow">CHRONOLOGICAL STORE &amp; PROPERTY AUDIT TRAIL</span>
                <button className="btn" onClick={() => open({ kind: 'history', storeNumber })} style={{ padding: '0 10px' }}>🕒 Open Global History Window...</button>
              </div>
              <div className="panel" style={{ flex: 1, minHeight: 200 }}>
                <DataGrid columns={histCols} rows={history} rowKey={(h) => String(h.id)} empty={<div className="muted" style={{ padding: 12 }}>No changes recorded for this store yet. Edit a field and press Save.</div>} />
              </div>
            </div>
          )}
        </div>
      </div>
    </Win>
  );
}
