/**
 * Verification of Calendar Work Items & Week-over-Week Progression Points
 */
const { Client } = require('pg');
require('dotenv').config();

const DATABASE_URL = process.env.DATABASE_URL;

function getFiscalWeekForDate(date) {
  const wk41Start = new Date(2026, 9, 11); // Oct 11, 2026 (month is 0-indexed)
  const diffDays = Math.floor((date.getTime() - wk41Start.getTime()) / (1000 * 60 * 60 * 24));
  let week = 41 + Math.floor(diffDays / 7.0);
  if (week < 1) week = ((week % 52) + 52) % 52;
  if (week === 0) week = 52;
  if (week > 52) week = ((week - 1) % 52) + 1;
  return week;
}

function getFiscalYearForDate(date) {
  if (date.getMonth() === 0 && date.getDate() < 4) return date.getFullYear() - 1;
  return date.getFullYear();
}

function getDateRangeForFiscalWeek(fiscalWeek, fiscalYear = 2026) {
  const wk41Start = new Date(2026, 9, 11);
  const start = new Date(wk41Start);
  start.setDate(start.getDate() + (fiscalWeek - 41) * 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return { start, end };
}

async function verifyCalendarAndProgression() {
  const isLocal = DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1');
  const client = new Client({
    connectionString: DATABASE_URL,
    ssl: isLocal ? false : { rejectUnauthorized: false }
  });

  await client.connect();
  console.log('=== CALENDAR & WEEK-OVER-WEEK PROGRESSION VERIFICATION ===\n');

  // Query stores with target_open_date >= 2026-09-01
  const storesRes = await client.query(`
    SELECT s.store_number, s.store_name, b.banner_code, s.operational_status, s.overall_health,
           s.target_open_date
    FROM stores s
    JOIN banners b ON s.banner_id = b.banner_id
    WHERE s.target_open_date IS NOT NULL
    ORDER BY s.target_open_date;
  `);

  console.log(`Total stores with target_open_date: ${storesRes.rows.length}`);

  const target2026Stores = storesRes.rows.filter(s => {
    const d = new Date(s.target_open_date);
    const yr = getFiscalYearForDate(d);
    return yr === 2026 && d >= new Date(2026, 8, 1);
  });

  console.log(`Stores with 2026 target open date >= Sept 1: ${target2026Stores.length}`);

  // Group by fiscal week
  const byWeek = {};
  target2026Stores.forEach(s => {
    const d = new Date(s.target_open_date);
    const wk = getFiscalWeekForDate(d);
    if (!byWeek[wk]) byWeek[wk] = [];
    byWeek[wk].push(s);
  });

  console.log('\nDistribution of derived store opening milestones by Fiscal Week:');
  Object.keys(byWeek).sort((a,b) => parseInt(a)-parseInt(b)).forEach(wk => {
    const stores = byWeek[wk];
    const completed = stores.filter(s => s.operational_status === 'Open' || s.operational_status === 'Grand Open').length;
    const inProg = stores.filter(s => s.operational_status === 'Low-Voltage & Power Poles' || s.operational_status === 'IT Staging & Telecom').length;
    const blocked = stores.filter(s => s.overall_health === 'At Risk' || s.overall_health === 'Critical Blocker').length;
    console.log(`   - Week ${wk}: ${stores.length} stores (Completed: ${completed}, InProg: ${inProg}, Blocked: ${blocked})`);
  });

  // Emulate full calendar work items list
  const initialCalendar = [
    // Week 41
    { id: 'LIVE-4101', week: 41, status: 'Completed', type: 'TTU' },
    { id: 'LIVE-4102', week: 41, status: 'Completed', type: 'Circuit Install' },
    { id: 'LIVE-4103', week: 41, status: 'Completed', type: 'Site Survey' },
    { id: 'LIVE-4104', week: 41, status: 'Completed', type: 'Low-Voltage Cabling' },
    // Week 42
    { id: 'LIVE-4201', week: 42, status: 'Completed', type: 'Power Pole Install' },
    { id: 'LIVE-4202', week: 42, status: 'Completed', type: 'TTU' },
    { id: 'LIVE-4203', week: 42, status: 'Completed', type: 'TTU' },
    { id: 'LIVE-4204', week: 42, status: 'Blocked / Delayed', type: 'Circuit Install' },
    { id: 'LIVE-4205', week: 42, status: 'In Progress', type: 'Low-Voltage Cabling' },
    { id: 'LIVE-4206', week: 42, status: 'Scheduled', type: 'TTU' },
    { id: 'LIVE-4207', week: 42, status: 'Scheduled', type: 'Power Pole Install' },
    { id: 'LIVE-4208', week: 42, status: 'Scheduled', type: 'POS Staging & Cutover' },
    // Week 43
    { id: 'LIVE-4301', week: 43, status: 'Scheduled', type: 'Circuit Install' },
    { id: 'LIVE-4302', week: 43, status: 'Scheduled', type: 'Power Pole Install' },
  ];

  target2026Stores.forEach(s => {
    const d = new Date(s.target_open_date);
    const wk = getFiscalWeekForDate(d);
    const yr = getFiscalYearForDate(d);
    const status = (s.overall_health === 'At Risk' || s.overall_health === 'Critical Blocker') ? 'Blocked / Delayed'
      : (s.operational_status === 'Open' || s.operational_status === 'Grand Open') ? 'Completed'
      : (s.operational_status === 'Low-Voltage & Power Poles' || s.operational_status === 'IT Staging & Telecom') ? 'In Progress'
      : 'Scheduled';

    initialCalendar.push({
      id: `STORE-OPEN-${s.store_number}`,
      week: wk,
      status: status,
      type: 'Store Turnover & Opening'
    });
  });

  console.log(`\nTotal calendar work items (manual operational + derived): ${initialCalendar.length}`);

  // Week-over-week progression points for fiscalWeek = 42 (startW = 39, endW = 46)
  const totalFleetStores = 376;
  const startW = Math.max(1, Math.min(42 - 3, 45)); // 39
  const endW = startW + 7; // 46

  console.log('\nWeek-over-Week Progression Points (Weeks 39 to 46):');
  for (let w = startW; w <= endW; w++) {
    const { start: ws, end: we } = getDateRangeForFiscalWeek(w);
    const wTasks = initialCalendar.filter(item => item.week === w);
    const wDone = wTasks.filter(item => item.status.includes('Completed')).length;
    const weekExecPct = wTasks.length > 0 ? Math.round((wDone / wTasks.length) * 100.0) : 0;

    // Cumulative completed stores up to week w:
    // stores with target_open_date <= week w or no target_open_date (already open)
    const allDbStores = await client.query('SELECT operational_status, overall_health, target_open_date FROM stores;');
    const cumCompleted = allDbStores.rows.filter(s => {
      const isComp = (s.operational_status === 'Open' || s.operational_status === 'Grand Open') &&
                     s.overall_health !== 'At Risk' && s.overall_health !== 'Critical Blocker';
      if (!isComp) return false;
      if (!s.target_open_date) return true;
      const td = new Date(s.target_open_date);
      return getFiscalWeekForDate(td) <= w;
    }).length;

    const cumPct = Math.round((cumCompleted / totalFleetStores) * 100.0);

    console.log(`   - Wk ${w} (${ws.toISOString().slice(5,10)} - ${we.toISOString().slice(5,10)}): ` +
                `Tasks: ${wDone}/${wTasks.length} (${weekExecPct}%), Cum Completed Stores: ${cumCompleted}/${totalFleetStores} (${cumPct}%)` +
                (w === 42 ? ' <-- SELECTED WEEK' : ''));
  }

  await client.end();
}

verifyCalendarAndProgression().catch(err => {
  console.error('Progression Verification Error:', err);
  process.exit(1);
});
