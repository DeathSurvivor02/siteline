/**
 * Empirical Verification of Database Grounding, Store Counts, Milestones, and Progression
 */
const { Client } = require('pg');
require('dotenv').config();

const DATABASE_URL = process.env.DATABASE_URL;

async function runEmpiricalVerification() {
  const isLocal = DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1');
  const client = new Client({
    connectionString: DATABASE_URL,
    ssl: isLocal ? false : { rejectUnauthorized: false }
  });

  await client.connect();
  console.log('=== EMPIRICAL GROUNDING VERIFICATION ===\n');

  // 1. Total Store Count
  const totalRes = await client.query('SELECT COUNT(*) FROM stores;');
  const totalStores = parseInt(totalRes.rows[0].count, 10);
  console.log(`1. Total Store Count: ${totalStores} (Expected: 376) -> ${totalStores === 376 ? 'PASS' : 'FAIL'}`);

  // 2. Operational Status Breakdown
  const opStatusRes = await client.query(`
    SELECT operational_status, COUNT(*) as count 
    FROM stores 
    GROUP BY operational_status 
    ORDER BY count DESC;
  `);
  console.log('\n2. Operational Status Breakdown:');
  opStatusRes.rows.forEach(r => console.log(`   - ${r.operational_status}: ${r.count}`));

  // 3. Overall Health Breakdown
  const healthRes = await client.query(`
    SELECT overall_health, COUNT(*) as count 
    FROM stores 
    GROUP BY overall_health 
    ORDER BY count DESC;
  `);
  console.log('\n3. Overall Health Breakdown:');
  healthRes.rows.forEach(r => console.log(`   - ${r.overall_health}: ${r.count}`));

  // 4. Stores with At Risk or Critical Blocker
  const atRiskRes = await client.query(`
    SELECT s.store_id, s.store_number, s.store_name, s.operational_status, s.overall_health, pp.blocker_reason
    FROM stores s
    LEFT JOIN power_poles pp ON s.store_id = pp.store_id
    WHERE s.overall_health IN ('At Risk', 'Critical Blocker');
  `);
  console.log(`\n4. At Risk / Critical Blocker Stores (${atRiskRes.rows.length} store(s)):`);
  atRiskRes.rows.forEach(r => {
    console.log(`   - Store #${r.store_number}: ${r.store_name} | Status: ${r.operational_status} | Health: ${r.overall_health} | Reason: ${r.blocker_reason}`);
  });

  // 5. Grand Open Stores Breakdown
  const grandOpenRes = await client.query(`
    SELECT store_number, store_name, operational_status, overall_health, target_open_date, opening_date
    FROM stores
    WHERE operational_status = 'Grand Open';
  `);
  console.log('\n5. Grand Open Stores Breakdown:');
  grandOpenRes.rows.forEach(r => {
    console.log(`   - Store #${r.store_number}: ${r.store_name} | Health: ${r.overall_health} | Target: ${r.target_open_date} | Opened: ${r.opening_date}`);
  });

  // 6. Milestone Counts directly from DB
  const surveyRes = await client.query(`
    SELECT 
      COUNT(*) FILTER (WHERE survey_status ILIKE '%Approved%') as approved,
      COUNT(*) as total
    FROM site_surveys;
  `);
  console.log(`\n6. Site Surveys Approved: ${surveyRes.rows[0].approved} / ${surveyRes.rows[0].total} (Expected: 343 / 376)`);

  const poleRes = await client.query(`
    SELECT 
      COUNT(*) FILTER (WHERE poles_installed >= total_poles_required) as completed,
      COUNT(*) as total
    FROM power_poles;
  `);
  console.log(`   Wiremold Power Poles: ${poleRes.rows[0].completed} / ${poleRes.rows[0].total} (Expected: 100 / 376)`);

  const cablingRes = await client.query(`
    SELECT 
      COUNT(*) FILTER (WHERE fluke_test_certified = true) as certified,
      COUNT(*) as total
    FROM cabling_operations;
  `);
  console.log(`   Cat6 Cabling Certified: ${cablingRes.rows[0].certified} / ${cablingRes.rows[0].total} (Expected: 356 / 376)`);

  const circuitRes = await client.query(`
    WITH store_circuits AS (
      SELECT store_id, 
             COUNT(*) as total_circuits,
             COUNT(*) FILTER (WHERE order_status ILIKE '%Active%' OR order_status ILIKE '%Turned Up%') as active_circuits
      FROM circuit_details
      GROUP BY store_id
    )
    SELECT 
      COUNT(*) FILTER (WHERE total_circuits >= 2 AND active_circuits = total_circuits) as dual_wan_active,
      (SELECT COUNT(*) FROM stores) as total_stores
    FROM store_circuits;
  `);
  console.log(`   Dual-WAN Active (>=2 circuits all active): ${circuitRes.rows[0].dual_wan_active} / ${circuitRes.rows[0].total_stores} (Expected: 356 / 376)`);

  const posRes = await client.query(`
    SELECT 
      COUNT(*) FILTER (WHERE pos_staging_status = 'Commissioned' OR operational_status IN ('Open', 'Grand Open')) as pos_completed,
      COUNT(*) as total
    FROM stores;
  `);
  console.log(`   POS Commissioned: ${posRes.rows[0].pos_completed} / ${posRes.rows[0].total} (Expected: 376 / 376)`);

  // 7. Emulate DatabaseService C# Logic Exactly
  const allStoresRes = await client.query(`
    SELECT store_id, store_number, operational_status, overall_health, target_open_date
    FROM stores
    ORDER BY store_number;
  `);

  let completedCount = 0;
  let blockedCount = 0;
  let scheduledCount = 0;
  let inProgressCount = 0;

  allStoresRes.rows.forEach(s => {
    // Precedence rule in DatabaseService.cs line 520:
    let weeklyStatus;
    if (s.overall_health === 'At Risk' || s.overall_health === 'Critical Blocker') {
      weeklyStatus = 'Blocked / In Jeopardy';
    } else if (s.operational_status === 'Open' || s.operational_status === 'Grand Open') {
      weeklyStatus = 'Completed & Certified';
    } else if (s.operational_status === 'IT Staging & Telecom') {
      weeklyStatus = 'In Progress / On Schedule';
    } else {
      weeklyStatus = 'In Progress / On Schedule';
    }
    s.weeklyStatus = weeklyStatus;

    // DatabaseService.cs line 1703:
    const isCompleted = (s.weeklyStatus === 'Completed & Certified' || s.operational_status === 'Open' || s.operational_status === 'Grand Open')
      && s.overall_health !== 'At Risk' && s.overall_health !== 'Critical Blocker';
    const isBlocked = s.weeklyStatus === 'Blocked / In Jeopardy' || s.overall_health === 'At Risk' || s.overall_health === 'Critical Blocker';
    const isScheduled = s.weeklyStatus === 'Scheduled / Pending' || s.operational_status === 'Site Survey';

    if (isBlocked) {
      blockedCount++;
    } else if (isCompleted) {
      completedCount++;
    } else if (isScheduled) {
      scheduledCount++;
    } else {
      inProgressCount++;
    }
  });

  console.log('\n7. DatabaseService.cs Exact Emulation:');
  console.log(`   - Completed & Certified: ${completedCount}`);
  console.log(`   - In Progress / On Schedule: ${inProgressCount}`);
  console.log(`   - Blocked / In Jeopardy: ${blockedCount}`);
  console.log(`   - Scheduled / Pending: ${scheduledCount}`);
  console.log(`   - Total: ${completedCount + inProgressCount + blockedCount + scheduledCount}`);

  // Donut Percentages
  const completedPct = (completedCount / totalStores) * 100.0;
  const inProgressPct = (inProgressCount / totalStores) * 100.0;
  const blockedPct = (blockedCount / totalStores) * 100.0;
  const scheduledPct = (scheduledCount / totalStores) * 100.0;

  console.log('\n8. Donut Slice Percentages:');
  console.log(`   - Completed: ${completedPct.toFixed(2)}% (${completedCount}/${totalStores})`);
  console.log(`   - In Progress: ${inProgressPct.toFixed(2)}% (${inProgressCount}/${totalStores})`);
  console.log(`   - Blocked: ${blockedPct.toFixed(2)}% (${blockedCount}/${totalStores})`);
  console.log(`   - Scheduled: ${scheduledPct.toFixed(2)}% (${scheduledCount}/${totalStores})`);
  console.log(`   - Sum: ${(completedPct + inProgressPct + blockedPct + scheduledPct).toFixed(2)}%`);

  await client.end();
}

runEmpiricalVerification().catch(err => {
  console.error('Empirical Verification Error:', err);
  process.exit(1);
});
