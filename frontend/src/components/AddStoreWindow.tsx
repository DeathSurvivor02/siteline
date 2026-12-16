import { useState } from 'react';
import { useApp } from '../state';
import type { Store } from '../types';
import { BANNERS } from '../logic';
import { Field, Select, Win } from './ui';

export function AddStoreWindow() {
  const { state, addStores, close } = useApp();
  const [f, setF] = useState({
    num: '', banner: 'RL', type: 'New Store Opening', name: '', mall: '', country: 'CA', address: '', city: '', prov: '', postal: '',
    stage: 'Planning', health: 'On Track', target: '2027-03-15', pos: '4', poles: '2', drops: '16', wan1: 'Bell Canada', wan2: 'Rogers 5G LTE Failover',
  });
  const [error, setError] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const inp = (k: keyof typeof f, mono = false) => <input className={`input${mono ? ' mono' : ''}`} value={f[k]} onChange={(e) => set(k)(e.target.value)} />;

  const submit = () => {
    const required: [keyof typeof f, string][] = [['num', 'Store Number'], ['name', 'Store Display Name'], ['address', 'Street Address'], ['city', 'City'], ['prov', 'Province / State'], ['postal', 'Postal / ZIP Code'], ['target', 'Target Open Date']];
    const missing = required.filter(([k]) => !f[k].trim()).map(([, l]) => l);
    if (missing.length) { setError(`Required: ${missing.join(', ')}.`); return; }
    if (state.stores.some((x) => x.StoreNumber === f.num.trim())) { setError(`Store #${f.num} already exists in the fleet.`); return; }
    const mall = state.malls.find((m) => m.PropertyName.toLowerCase() === f.mall.trim().toLowerCase());
    const id = Math.max(...state.stores.map((x) => x.StoreId)) + 1;
    const store: Store = {
      StoreId: id, StoreNumber: f.num.trim(), BannerCode: f.banner, BannerName: BANNERS.find((b) => b.code === f.banner)?.name ?? f.banner,
      StoreName: f.name.trim(), ProjectType: f.type, OperationalStatus: f.stage, OverallHealth: f.health, CountryCode: f.country,
      Address: f.address, City: f.city, StateProvince: f.prov.toUpperCase(), PostalCode: f.postal, PosTerminalCount: Number(f.pos) || 0,
      PosStagingStatus: 'Pending', TargetOpenDate: f.target,
      Mall: mall ?? (f.mall.trim() ? { MallId: id * 10, MallCode: `MALL-${f.num.trim()}`, PropertyName: f.mall.trim(), City: f.city, StateProvince: f.prov.toUpperCase(), CountryCode: f.country } : null),
      Survey: { Status: 'Pending Field Survey', SurveyVendor: 'Unassigned' },
      PowerPoles: { Status: 'Survey Required', TotalRequired: Number(f.poles) || 0, InstalledCount: 0, Manufacturer: 'Wiremold / Legrand', ModelNumber: '25DTP-4' },
      Cabling: { Status: 'Vendor Assigned', TotalDataDrops: Number(f.drops) || 0, FlukeCertified: false, CableGrade: 'Cat6 Plenum (CMP)', PosDrops: Number(f.pos) || 0 },
      Circuits: [
        { CircuitId: id * 10 + 1, Role: 'Primary WAN', CarrierName: f.wan1, ServiceType: 'Commercial Fiber DIA', OrderStatus: 'Order Submitted', BandwidthDownMbps: 100, BandwidthUpMbps: 100 },
        { CircuitId: id * 10 + 2, Role: 'Secondary Failover WAN', CarrierName: f.wan2, ServiceType: 'Enterprise 5G / LTE Wireless', OrderStatus: 'Order Submitted', BandwidthDownMbps: 50, BandwidthUpMbps: 20 },
      ],
      WeeklyCompletionPct: 0, WeeklyStatus: 'Scheduled / Pending', WeeklySummaryNote: 'New store registered. Initial site survey and cabling work items auto-generated.',
    };
    addStores([store], `Registered new store #${store.StoreNumber} (${store.BannerName}) targeting ${store.TargetOpenDate}.`);
    close();
  };

  const section = (title: string) => <div className="sec-title" style={{ fontSize: 11 }}>{title}</div>;

  return (
    <Win title="Add New Store Deployment — SiteLine" appTitle="🏬 Add New Retail Store Deployment" right={<span className="pill">SANDBOX DB</span>} width={820} height={860}
      footer={
        <div className="row" style={{ background: 'var(--login-left)', borderTop: '1px solid var(--border-line)', padding: '10px 18px', gap: 8 }}>
          <span className="grow sb" style={{ color: 'var(--red)', fontSize: 11.5 }}>{error}</span>
          <button className="btn tall" style={{ width: 90 }} onClick={close}>Cancel</button>
          <button className="btn primary tall" onClick={submit}>➕ Add Store to Project</button>
        </div>
      }>
      <div style={{ padding: '14px 18px', overflow: 'auto' }}>
        <div className="boxed" style={{ background: 'var(--bg-panel)' }}>
          <div className="sb" style={{ fontSize: 13 }}>Register a new retail storefront into the deployment fleet.</div>
          <div className="sec" style={{ fontSize: 11.5, marginTop: 3 }}>Enter store identity, location, milestones, and initial infrastructure specifications. Initial survey and cabling work items will be auto-generated.</div>
        </div>
        <div className="boxed" style={{ background: 'var(--bg-panel)' }}>
          {section('1. STORE IDENTITY & BRAND BANNER')}
          <div className="grid3">
            <Field label="Store Number *">{inp('num', true)}</Field>
            <Field label="Brand Banner *"><Select value={f.banner} onChange={set('banner')} options={BANNERS.map((b) => ({ value: b.code, label: `${b.name} (${b.code})` }))} /></Field>
            <Field label="Project Type *"><Select value={f.type} onChange={set('type')} options={['New Store Opening', 'Active Fleet', 'Major Remodel', 'Minor Refresh', 'Brand Conversion', 'Relocation']} /></Field>
          </div>
          <Field label="Store Display Name *" style={{ marginBottom: 0 }}>{inp('name')}</Field>
        </div>
        <div className="boxed" style={{ background: 'var(--bg-panel)' }}>
          {section('2. PROPERTY & GEOGRAPHIC LOCATION')}
          <div className="grid2" style={{ gridTemplateColumns: '2fr 1fr' }}>
            <Field label="Mall / Property Name"><input className="input" list="mall-list" value={f.mall} onChange={(e) => set('mall')(e.target.value)} /><datalist id="mall-list">{state.malls.map((m) => <option key={m.MallCode} value={m.PropertyName} />)}</datalist></Field>
            <Field label="Country *"><Select value={f.country} onChange={set('country')} options={[{ value: 'CA', label: 'Canada (CA)' }, { value: 'US', label: 'United States (US)' }]} /></Field>
          </div>
          <Field label="Street Address *">{inp('address')}</Field>
          <div className="grid3" style={{ marginBottom: -12 }}>
            <Field label="City *">{inp('city')}</Field>
            <Field label="Province / State *">{inp('prov', true)}</Field>
            <Field label="Postal / ZIP Code *">{inp('postal', true)}</Field>
          </div>
        </div>
        <div className="boxed" style={{ background: 'var(--bg-panel)' }}>
          {section('3. DEPLOYMENT STATUS & TARGET DATE')}
          <div className="grid3" style={{ marginBottom: -12 }}>
            <Field label="Operational Stage *"><Select value={f.stage} onChange={set('stage')} options={['Planning', 'Site Survey', 'GC Construction', 'Low-Voltage & Power Poles', 'IT Staging & Telecom', 'Pre-Opening QA', 'Grand Open']} /></Field>
            <Field label="Overall Health *"><Select value={f.health} onChange={set('health')} options={['On Track', 'At Risk', 'Critical Blocker', 'Complete']} /></Field>
            <Field label="Target Open Date *"><input className="input mono" type="date" value={f.target} onChange={(e) => set('target')(e.target.value)} /></Field>
          </div>
        </div>
        <div className="boxed" style={{ background: 'var(--bg-panel)', marginBottom: 0 }}>
          {section('4. INFRASTRUCTURE & HARDWARE SPECS (DEFAULTS)')}
          <div className="grid3">
            <Field label="POS Registers">{inp('pos', true)}</Field>
            <Field label="Power Poles Req.">{inp('poles', true)}</Field>
            <Field label="Cat6 Data Drops">{inp('drops', true)}</Field>
          </div>
          <div className="grid2" style={{ marginBottom: -12 }}>
            <Field label="Primary WAN Carrier">{inp('wan1')}</Field>
            <Field label="Secondary Failover Carrier">{inp('wan2')}</Field>
          </div>
        </div>
      </div>
    </Win>
  );
}
