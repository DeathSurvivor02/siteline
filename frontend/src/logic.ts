import type { Store, WorkItem, User } from './types';

export const USERS: User[] = [
  { username: 'pm', fullName: 'Marcus Vance', role: 'PM', password: 'pm123' },
  { username: 'pa', fullName: 'Claire Tremblay', role: 'PA', password: 'pa123' },
  { username: 'ps1', fullName: "Terry O'Connor", role: 'PS1', password: 'ps123' },
  { username: 'ps2', fullName: 'Danielle Levy', role: 'PS2', password: 'ps2123' },
  { username: 'ps3', fullName: 'Hector Ruiz', role: 'PS3', password: 'ps3123' },
  { username: 'ps4', fullName: 'Sarah Jenkins', role: 'PS4', password: 'ps4123' },
];

export const BANNERS: { code: string; name: string }[] = [
  { code: 'RL', name: 'Rosalind' },
  { code: 'NPT', name: 'Northpoint' },
  { code: 'IG', name: 'Indigo Grove' },
  { code: 'MV', name: 'Maven & Vale' },
  { code: 'CST', name: 'Coral Street' },
  { code: 'AN', name: 'Avenue Nine' },
  { code: 'MW', name: 'Meadow' },
  { code: 'KG', name: 'Kickgrind' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const fmtMmmDd = (d: Date) => `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2, '0')}`;
export const fmtMmmD = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}`;
export const fmtLong = (d: Date) => `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
export const dayAbbrev = (d: Date) => DAYS[d.getDay()].slice(0, 3).toUpperCase();
export const monthLong = (m: number) => MONTHS_LONG[m];

/** NRF 4-5-4 week ranges, anchored exactly like DatabaseService.GetDateRangeForFiscalWeek (Wk 41 = Oct 11, 2026). */
export function weekRange(week: number): { start: Date; end: Date } {
  const start = new Date(2026, 9, 11 + (week - 41) * 7);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start, end };
}
export function weekForDate(d: Date): number {
  const anchor = new Date(2026, 9, 11);
  return 41 + Math.floor((d.getTime() - anchor.getTime()) / (7 * 86400000));
}
/** 4-5-4 period label for a fiscal week (FY starts first Sunday of Feb ≈ week 1). */
export function periodLabel(week: number): string {
  const pattern = [4, 5, 4, 4, 5, 4, 4, 5, 4, 4, 5, 4];
  let acc = 0;
  for (let p = 0; p < 12; p++) {
    acc += pattern[p];
    if (week <= acc) return `P${p + 1} (${pattern[p]}-wk) • Q${Math.floor(p / 3) + 1}`;
  }
  return 'P12 • Q4';
}
export function quarterOf(week: number) {
  return Math.min(4, Math.floor((week - 1) / 13) + 1);
}

const HOLIDAYS: Record<string, string> = {
  '2026-10-12': 'Thanksgiving (CA) / Columbus Day (US)',
  '2026-10-31': 'Halloween',
  '2026-11-11': 'Remembrance / Veterans Day',
  '2026-11-26': 'Thanksgiving (US)',
  '2026-11-27': 'Black Friday',
  '2026-11-30': 'Cyber Monday',
  '2026-12-24': 'Christmas Eve',
  '2026-12-25': 'Christmas Day',
  '2026-12-26': 'Boxing Day',
  '2026-12-31': "New Year's Eve",
  '2026-09-07': 'Labour Day',
};
export const holidayFor = (iso: string) => HOLIDAYS[iso];

export function typeShort(activityType: string): string {
  const t = activityType.toLowerCase();
  if (t.includes('ttu')) return 'TTU';
  if (t.includes('circuit')) return 'CIRCUIT';
  if (t.includes('cabling')) return 'CABLING';
  if (t.includes('pole')) return 'POLES';
  if (t.includes('survey')) return 'SURVEY';
  if (t.includes('pos')) return 'POS QA';
  if (t.includes('landlord') || t.includes('permit')) return 'PERMIT';
  return 'TASK';
}

export function typeBadge(activityType: string, dark: boolean): { bg: string; fg: string } {
  const s = typeShort(activityType);
  const light: Record<string, [string, string]> = {
    TTU: ['#DCFCE7', '#166534'], CIRCUIT: ['#DBEAFE', '#1E40AF'], CABLING: ['#EDE9FE', '#5B21B6'],
    POLES: ['#FEF3C7', '#92400E'], SURVEY: ['#E0F2FE', '#075985'], 'POS QA': ['#CCFBF1', '#115E59'],
  };
  const darkMap: Record<string, [string, string]> = {
    TTU: ['#133A25', '#4ADE80'], CIRCUIT: ['#172B4D', '#60A5FA'], CABLING: ['#2E1A47', '#C4B5FD'],
    POLES: ['#3E2709', '#FBBF24'], SURVEY: ['#163042', '#38BDF8'], 'POS QA': ['#133836', '#2DD4BF'],
  };
  const [bg, fg] = (dark ? darkMap : light)[s] ?? (dark ? ['#2D2D30', '#D1D5DB'] : ['#F3F4F6', '#374151']);
  return { bg, fg };
}

export function statusColor(status: string, dark: boolean): string {
  const s = status.toLowerCase();
  if (s.includes('completed')) return dark ? '#4ADE80' : '#15803D';
  if (s.includes('progress')) return dark ? '#60A5FA' : '#0F6CBD';
  if (s.includes('blocked') || s.includes('delay')) return dark ? '#F87171' : '#B91C1C';
  return dark ? '#FBBF24' : '#B45309';
}

export function healthColor(health: string, dark: boolean): string {
  if (health === 'Complete') return dark ? '#4ADE80' : '#15803D';
  if (health === 'On Track') return dark ? '#60A5FA' : '#0F6CBD';
  if (health === 'At Risk') return dark ? '#FBBF24' : '#B45309';
  if (health === 'Critical Blocker') return dark ? '#F87171' : '#B91C1C';
  return dark ? '#F3F2F1' : '#111827';
}

// ---- StoreDeployment computed properties (mirrors Models/StoreDeployment.cs) ----
export const mallName = (s: Store) => s.Mall?.PropertyName ?? 'Standalone / Street Front';
export const cityState = (s: Store) => `${s.City}, ${s.StateProvince}`;
export const fullAddress = (s: Store) => `${s.Address ?? ''}, ${s.City}, ${s.StateProvince} ${s.PostalCode ?? ''}`.trim();
export const powerPoleSummary = (s: Store) =>
  s.PowerPoles ? `${s.PowerPoles.InstalledCount ?? 0}/${s.PowerPoles.TotalRequired ?? 0} Installed` : 'N/A';
export const cablingSummary = (s: Store) =>
  s.Cabling ? `${s.Cabling.TotalDataDrops ?? 0} Drops (${s.Cabling.FlukeCertified ? 'Certified' : 'Pending'})` : 'N/A';
export const circuitSummary = (s: Store) => (s.Circuits.length > 0 ? `${s.Circuits.length} Active` : 'None');
export const deliveryWindow = (s: Store) => s.Mall?.DeliveryWindow ?? 'Standard Dock (08:00 - 17:00)';
export function circuitChip(s: Store): string {
  if (s.Circuits.length === 0) return 'Pending Carrier';
  return s.Circuits.map((c) => c.CarrierName.split(' ')[0]).join(' / ');
}
export function primaryWan(s: Store): string {
  const c = s.Circuits[0];
  return c ? `${c.CarrierName} — ${c.OrderStatus}` : 'Pending Carrier';
}

// ---- Weekly report (ported from DatabaseService.GetWeeklyReportFromFleet) ----
export interface Milestone { name: string; completed: number; total: number; pct: number }
export interface TrendPoint { week: number; pct: number; done: number; total: number; selected: boolean; range: string }
export interface WeeklyReport {
  week: number;
  dateRange: string;
  total: number;
  completed: number;
  inProgress: number;
  scheduled: number;
  blocked: number;
  overallPct: number;
  delta: number;
  weekTotal: number;
  weekCompleted: number;
  ttu: number; circuit: number; cabling: number; poles: number; survey: number;
  narrative: string;
  trend: TrendPoint[];
  activities: WorkItem[];
  milestones: Milestone[];
  slices: { name: string; count: number; pct: number; color: string }[];
}

function weekFactor(w: number): number {
  if (w <= 30) return 0.15;
  if (w <= 35) return 0.28;
  const map: Record<number, number> = { 36: 0.36, 37: 0.46, 38: 0.58, 39: 0.7, 40: 0.81, 41: 0.91, 42: 1.0, 43: 1.04, 44: 1.07, 45: 1.1, 46: 1.12, 47: 1.14 };
  return map[w] ?? 1.15;
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function itemsForWeek(items: WorkItem[], week: number): WorkItem[] {
  const { start, end } = weekRange(week);
  const s = toIso(start), e = toIso(end);
  return items
    .filter((w) => w.FiscalWeek === week || (w.ActivityDate >= s && w.ActivityDate <= e))
    .sort((a, b) => (a.ActivityDate + a.TimeWindow).localeCompare(b.ActivityDate + b.TimeWindow));
}

export function weeklyReport(week: number, stores: Store[], items: WorkItem[]): WeeklyReport {
  const total = stores.length;
  const { start, end } = weekRange(week);
  const dateRange = `${fmtMmmDd(start)} – ${fmtMmmDd(end)}, ${end.getFullYear()}`;
  const weekTasks = itemsForWeek(items, week);
  const has = (w: WorkItem, k: string) => w.Status.toLowerCase().includes(k);
  const weekTotal = weekTasks.length;
  const weekCompleted = weekTasks.filter((w) => has(w, 'completed')).length;
  const count = (label: string) => weekTasks.filter((w) => typeShort(w.ActivityType) === label).length;
  const ttu = count('TTU'), circuit = count('CIRCUIT'), cabling = count('CABLING'), poles = count('POLES'), survey = count('SURVEY');

  const baseCompleted = stores.filter((s) => s.WeeklyStatus === 'Completed & Certified' || s.OperationalStatus === 'Open' || s.OperationalStatus === 'Grand Open').length;
  const baseBlocked = stores.filter((s) => s.WeeklyStatus === 'Blocked / In Jeopardy' || s.OverallHealth === 'At Risk' || s.OverallHealth === 'Critical Blocker').length;
  const baseSurveys = stores.filter((s) => s.Survey?.Status?.includes('Approved')).length;
  const basePoles = stores.filter((s) => s.PowerPoles && (s.PowerPoles.InstalledCount ?? 0) >= (s.PowerPoles.TotalRequired ?? 0)).length;
  const baseCabling = stores.filter((s) => s.Cabling?.FlukeCertified).length;
  const baseCircuits = stores.filter((s) => s.Circuits.length >= 2 && s.Circuits.every((c) => c.OrderStatus.includes('Active') || c.OrderStatus.includes('Turned Up'))).length;
  const basePos = stores.filter((s) => s.PosStagingStatus === 'Commissioned' || s.OperationalStatus === 'Open' || s.OperationalStatus === 'Grand Open').length;

  const f = weekFactor(week);
  const completed = clamp(Math.round(baseCompleted * f) + (week > 42 ? weekCompleted : 0), 0, total);
  const blocked = week < 39 ? Math.max(0, baseBlocked - 1) : baseBlocked;
  const remaining = Math.max(0, total - completed - blocked);
  const inProgress = Math.round(remaining * (week <= 38 ? 0.45 : 0.72));
  const scheduled = Math.max(0, remaining - inProgress);

  const ms = (name: string, done: number): Milestone => ({ name, completed: done, total, pct: total ? Math.round((done / total) * 100) : 0 });
  const milestones = [
    ms('Site Surveys', clamp(Math.round(baseSurveys * Math.min(1, f + 0.18)), 0, total)),
    ms('Wiremold Power Poles', clamp(Math.round(basePoles * Math.min(1, f + 0.06)), 0, total)),
    ms('Cat6 Plenum Cabling', clamp(Math.round(baseCabling * f), 0, total)),
    ms('Dual-WAN Telecom', clamp(Math.round(baseCircuits * Math.max(0.2, f - 0.04)), 0, total)),
    ms('POS Commissioning & QA', clamp(Math.round(basePos * Math.max(0.15, f - 0.08)), 0, total)),
  ];

  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  const overallPct = clamp(Math.round(pct(completed)), 0, 100);

  const trend: TrendPoint[] = [];
  const startW = clamp(week - 3, 1, 45);
  for (let w = startW; w <= startW + 7; w++) {
    const wt = itemsForWeek(items, w);
    const done = wt.filter((x) => has(x, 'completed')).length;
    const r = weekRange(w);
    trend.push({ week: w, pct: wt.length ? Math.round((done / wt.length) * 100) : 0, done, total: wt.length, selected: w === week, range: `${fmtMmmD(r.start)}–${fmtMmmD(r.end)}` });
  }

  const narrative = weekTotal > 0
    ? `Week ${week} (${dateRange}): ${weekCompleted}/${weekTotal} scheduled field operations completed (${ttu} TTUs, ${circuit} Circuit Installs, ${cabling} Cabling, ${poles} Power Poles, ${survey} Surveys).`
    : `Week ${week} (${dateRange}): Cumulative rollout at ${overallPct}% across ${total} stores. Add daily TTU or Circuit tasks in the Calendar to track day-by-day execution.`;

  return {
    week, dateRange, total, completed, inProgress, scheduled, blocked, overallPct, delta: 1,
    weekTotal, weekCompleted, ttu, circuit, cabling, poles, survey, narrative, trend,
    activities: weekTasks, milestones,
    slices: [
      { name: 'Certified', count: completed, pct: pct(completed), color: '#107C10' },
      { name: 'In Progress', count: inProgress, pct: pct(inProgress), color: '#0F6CBD' },
      { name: 'Pending', count: scheduled, pct: pct(scheduled), color: '#D97706' },
      { name: 'Blocked', count: blocked, pct: pct(blocked), color: '#B91C1C' },
    ],
  };
}

export function fmtTimestamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
