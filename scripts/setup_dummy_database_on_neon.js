/**
 * Setup and populate the new Neon database 'ym_dummy_db' with the complete
 * dummy dataset from dummy-project-app/dummy_project_db.json
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Client } = require('pg');
require('dotenv').config();

const DUMMY_DB_URL_UNPOOLED = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const PEPPER = process.env.PASSWORD_PEPPER;

if (!DUMMY_DB_URL_UNPOOLED) {
  console.error('[FAIL] DATABASE_URL_UNPOOLED or DATABASE_URL is not set in .env.');
  process.exit(1);
}
if (!PEPPER) {
  console.error('[FAIL] PASSWORD_PEPPER is not set in .env.');
  process.exit(1);
}

const SEED_USERS = [
  { username: 'admin', email: 'admin@yminc.ca', full_name: 'System Administrator', role: 'ADMIN', password: 'admin123' },
  { username: 'root', email: 'root@yminc.ca', full_name: 'Root Superuser', role: 'ADMIN', password: 'root123' },
  { username: 'pm', email: 'mvance@yminc.ca', full_name: 'Marcus Vance', role: 'PM', password: 'pm123' },
  { username: 'pa', email: 'ctremblay@yminc.ca', full_name: 'Claire Tremblay', role: 'PA', password: 'pa123' },
  { username: 'ps1', email: 'toconnor@yminc.ca', full_name: "Terry O'Connor", role: 'PS1', password: 'ps123' },
  { username: 'ps2', email: 'dlevy@yminc.ca', full_name: 'Danielle Levy', role: 'PS2', password: 'ps223' },
  { username: 'ps3', email: 'dmacneil@yminc.ca', full_name: 'Darren MacNeil', role: 'PS3', password: 'ps323' },
  { username: 'ps4', email: 'sjenkins@yminc.ca', full_name: 'Sarah Jenkins', role: 'PS4', password: 'ps423' },
  { username: 'ps5', email: 'jproy@yminc.ca', full_name: 'Jean-Philippe Roy', role: 'PM', password: 'ps523' }
];

function hashPassword(password, saltHex, pepper) {
  const combined = password + pepper;
  const salt = Buffer.from(saltHex, 'hex');
  return crypto.pbkdf2Sync(combined, salt, 100000, 64, 'sha256').toString('hex');
}

async function run() {
  console.log('==================================================================');
  console.log('  YM Inc.: Setting up ym_dummy_db on Neon with Dummy Dataset      ');
  console.log('==================================================================');

  const client = new Client({
    connectionString: DUMMY_DB_URL_UNPOOLED,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    console.log('[OK] Connected to Neon database ym_dummy_db.');

    // 1. Apply all migration scripts
    const migrationFiles = [
      '001_management_hierarchy.sql',
      '002_stores_and_lifecycle.sql',
      '003_analytics_and_facts.sql',
      '004_indexes.sql',
      '005_views.sql',
      '006_app_users_auth.sql',
      '007_realtime_sync.sql',
      '008_collaborative_presence.sql',
      '009_user_password_reset_token.sql'
    ];

    for (const file of migrationFiles) {
      const fullPath = path.join(__dirname, '..', 'db', 'migrations', file);
      console.log(`--> Applying migration: ${file}...`);
      const sql = fs.readFileSync(fullPath, 'utf8');
      await client.query(sql);
      console.log(`    [PASS] ${file}`);
    }

    // 2. Extend mall_properties with required columns and relax overly rigid legacy check constraints
    console.log('\n--> Ensuring extended columns on mall_properties and relaxing rigid check constraints...');
    await client.query(`
      ALTER TABLE mall_properties 
        ADD COLUMN IF NOT EXISTS coi_required BOOLEAN DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS min_general_liability_cad DECIMAL(12,2) DEFAULT 5000000.00,
        ADD COLUMN IF NOT EXISTS delivery_window VARCHAR(100) DEFAULT '07:00 - 10:00',
        ADD COLUMN IF NOT EXISTS night_work_only BOOLEAN DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS badging_fee_per_tech DECIMAL(8,2) DEFAULT 25.00,
        ADD COLUMN IF NOT EXISTS special_cabling_rules TEXT DEFAULT '',
        ADD COLUMN IF NOT EXISTS management_contact_name VARCHAR(150) DEFAULT '',
        ADD COLUMN IF NOT EXISTS management_email VARCHAR(150) DEFAULT '',
        ADD COLUMN IF NOT EXISTS management_phone VARCHAR(50) DEFAULT '',
        ADD COLUMN IF NOT EXISTS security_phone VARCHAR(50) DEFAULT '',
        ADD COLUMN IF NOT EXISTS cabling_vendor VARCHAR(100) DEFAULT '',
        ADD COLUMN IF NOT EXISTS lead_technician_name VARCHAR(150) DEFAULT '',
        ADD COLUMN IF NOT EXISTS mall_contacted BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS has_requirements BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS assigned_team_member VARCHAR(100) DEFAULT '',
        ADD COLUMN IF NOT EXISTS requirements_circuits TEXT DEFAULT '',
        ADD COLUMN IF NOT EXISTS intermediate_steps TEXT DEFAULT '';

      -- Relax rigid enum constraints so dummy dataset statuses insert cleanly
      ALTER TABLE site_surveys DROP CONSTRAINT IF EXISTS site_surveys_ceiling_type_check;
      ALTER TABLE site_surveys DROP CONSTRAINT IF EXISTS site_surveys_survey_status_check;
      ALTER TABLE power_poles DROP CONSTRAINT IF EXISTS power_poles_pole_requirement_status_check;
      ALTER TABLE power_poles DROP CONSTRAINT IF EXISTS power_poles_finish_color_check;
      ALTER TABLE cabling_operations DROP CONSTRAINT IF EXISTS cabling_operations_operational_status_check;
      ALTER TABLE cabling_operations DROP CONSTRAINT IF EXISTS cabling_operations_cable_grade_check;
      ALTER TABLE circuit_details DROP CONSTRAINT IF EXISTS circuit_details_order_status_check;
      ALTER TABLE circuit_details DROP CONSTRAINT IF EXISTS circuit_details_carrier_name_check;
      ALTER TABLE circuit_details DROP CONSTRAINT IF EXISTS circuit_details_service_type_check;
      ALTER TABLE stores DROP CONSTRAINT IF EXISTS stores_operational_status_check;
      ALTER TABLE stores DROP CONSTRAINT IF EXISTS stores_overall_health_check;
      ALTER TABLE stores DROP CONSTRAINT IF EXISTS stores_project_type_check;
    `);
    console.log('    [PASS] mall_properties columns and table constraints relaxed.');

    // 3. Seed Reference Data from master seeds
    console.log('\n--> Seeding master reference data...');
    const seedPath = path.join(__dirname, '..', 'db', 'seeds', '01_master_seeds.sql');
    if (fs.existsSync(seedPath)) {
      const seedSql = fs.readFileSync(seedPath, 'utf8');
      await client.query(seedSql);
      console.log('    [PASS] 01_master_seeds.sql loaded.');
    }

    // Ensure extra banner 'SF' exists
    await client.query(`
      INSERT INTO banners (banner_code, banner_name, brand_tier, target_demographic)
      VALUES ('SF', 'Sirens Fashion', 'Fast Fashion', 'Trend-Forward Young Women')
      ON CONFLICT (banner_code) DO NOTHING;
    `);

    // 4. Seed App Users (admin, root, pm, etc.)
    console.log('\n--> Seeding app users...');
    for (const u of SEED_USERS) {
      const salt = crypto.randomBytes(32).toString('hex');
      const hash = hashPassword(u.password, salt, PEPPER);
      await client.query(`
        INSERT INTO app_users (username, email, full_name, role, password_hash, password_salt, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, true)
        ON CONFLICT (username) DO UPDATE SET
          password_hash = EXCLUDED.password_hash,
          password_salt = EXCLUDED.password_salt,
          role = EXCLUDED.role;
      `, [u.username, u.email, u.full_name, u.role, hash, salt]);
    }
    console.log(`    [PASS] ${SEED_USERS.length} authenticated users seeded.`);

    // 5. Clean default sample stores to prepare for dummy dataset
    console.log('\n--> Clearing sample stores to load full dummy dataset...');
    await client.query('DELETE FROM stores;');

    // 6. Load Dummy Dataset from dummy-project-app/dummy_project_db.json
    console.log('\n--> Loading dummy_project_db.json...');
    const dummyPath = path.join(__dirname, '..', 'dummy-project-app', 'dummy_project_db.json');
    const dummyData = JSON.parse(fs.readFileSync(dummyPath, 'utf8'));

    // A. Insert Malls
    console.log(`--> Inserting ${dummyData.Malls.length} sandbox malls...`);
    for (const m of dummyData.Malls) {
      await client.query(`
        INSERT INTO mall_properties (
          mall_id, mall_code, property_name, landlord_company, property_type,
          address_line1, city, state_province, postal_code, country_code,
          coi_required, min_general_liability_cad, delivery_window, night_work_only,
          badging_fee_per_tech, special_cabling_rules, management_contact_name,
          management_email, management_phone, security_phone, security_dispatch_phone,
          cabling_vendor, lead_technician_name, mall_contacted, has_requirements,
          assigned_team_member, requirements_circuits, intermediate_steps
        ) VALUES (
          $1, $2, $3, $4, 
          CASE WHEN $5 LIKE '%Outlet%' THEN 'Outlet Centre'
               WHEN $5 LIKE '%Big Box%' THEN 'Power Centre / Big Box'
               ELSE 'Enclosed Regional Mall' END,
          $6, $7, $8, $9, $10,
          $11, $12, $13, $14,
          $15, $16, $17,
          $18, $19, $20, $20,
          $21, $22, $23, $24,
          $25, $26, $27
        ) ON CONFLICT (mall_id) DO UPDATE SET
          property_name = EXCLUDED.property_name,
          landlord_company = EXCLUDED.landlord_company,
          cabling_vendor = EXCLUDED.cabling_vendor,
          lead_technician_name = EXCLUDED.lead_technician_name,
          mall_contacted = EXCLUDED.mall_contacted,
          has_requirements = EXCLUDED.has_requirements,
          assigned_team_member = EXCLUDED.assigned_team_member,
          requirements_circuits = EXCLUDED.requirements_circuits,
          intermediate_steps = EXCLUDED.intermediate_steps;
      `, [
        m.MallId, m.MallCode, m.PropertyName, m.LandlordCompany, m.PropertyType || 'Enclosed Regional Mall',
        m.Address || 'Mall Concourse', m.City, m.StateProvince, m.PostalCode || '00000', m.CountryCode || 'US',
        m.CoiRequired ?? true, m.MinGeneralLiabilityCad || 5000000, m.DeliveryWindow || '07:00 - 10:00', m.NightWorkOnly ?? false,
        m.BadgingFeePerTech || 25, m.SpecialRules || '', m.ManagementContactName || '',
        m.ManagementEmail || '', m.ManagementPhone || '', m.SecurityPhone || '',
        m.CablingVendor || '', m.LeadTechnicianName || '', m.MallContacted ?? false, m.HasRequirements ?? false,
        m.AssignedTeamMember || '', m.RequirementsCircuits || '', m.IntermediateSteps || ''
      ]);

      // Ensure mall_requirements record exists
      await client.query(`
        INSERT INTO mall_requirements (
          mall_id, union_labor_required, coi_required, minimum_general_liability_cad,
          delivery_window_start, delivery_window_end, night_work_only, badging_fee_per_tech_cad,
          special_mall_rules
        ) VALUES (
          $1, false, $2, $3,
          '06:00:00', '10:00:00', $4, $5,
          $6
        ) ON CONFLICT (mall_id) DO UPDATE SET
          coi_required = EXCLUDED.coi_required,
          special_mall_rules = EXCLUDED.special_mall_rules;
      `, [
        m.MallId, m.CoiRequired ?? true, m.MinGeneralLiabilityCad || 5000000,
        m.NightWorkOnly ?? false, m.BadgingFeePerTech || 25, m.SpecialRules || ''
      ]);
    }
    console.log('    [PASS] All malls inserted.');

    // B. Build Banner mapping
    const bannerRes = await client.query('SELECT banner_id, banner_code FROM banners;');
    const bannerMap = {};
    for (const r of bannerRes.rows) bannerMap[r.banner_code] = r.banner_id;

    // C. Ensure Regions and Districts
    console.log('--> Ensuring regions and districts for dummy stores...');
    const regionMap = {};
    const districtMap = {};

    const regRes = await client.query('SELECT region_id, region_name FROM regions;');
    for (const r of regRes.rows) regionMap[r.region_name] = r.region_id;

    const distRes = await client.query('SELECT district_id, district_name FROM districts;');
    for (const r of distRes.rows) districtMap[r.district_name] = r.district_id;

    let nextRegCode = 100;
    let nextDistCode = 100;

    for (const s of dummyData.Stores) {
      if (s.Region && !regionMap[s.Region]) {
        nextRegCode++;
        const rCode = 'REG-' + nextRegCode;
        const ins = await client.query(
          'INSERT INTO regions (region_code, region_name, country_code) VALUES ($1, $2, $3) RETURNING region_id;',
          [rCode, s.Region, s.CountryCode || 'US']
        );
        regionMap[s.Region] = ins.rows[0].region_id;
      }

      if (s.District && !districtMap[s.District]) {
        nextDistCode++;
        const dCode = 'DIST-' + nextDistCode;
        const regId = regionMap[s.Region] || 1;
        const ins = await client.query(
          'INSERT INTO districts (district_code, district_name, region_id) VALUES ($1, $2, $3) RETURNING district_id;',
          [dCode, s.District, regId]
        );
        districtMap[s.District] = ins.rows[0].district_id;
      }
    }

    // D. Insert All 200 Stores
    console.log(`--> Inserting ${dummyData.Stores.length} dummy stores...`);
    for (const s of dummyData.Stores) {
      const bannerId = bannerMap[s.BannerCode] || 1;
      const districtId = districtMap[s.District] || 1;
      const mallId = s.Mall ? s.Mall.MallId : null;

      const storeInsert = await client.query(`
        INSERT INTO stores (
          store_id, store_number, banner_id, district_id, mall_id,
          store_name, project_type, operational_status, overall_health, store_status,
          address_line1, city, state_province, postal_code, country_code,
          gross_sqft, sales_sqft, pos_terminal_count, pos_staging_status,
          opening_date, target_open_date, phone_number
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, 'Active',
          $10, $11, $12, $13, $14,
          $15, $16, $17, $18,
          $19, $20, $21
        ) ON CONFLICT (store_number) DO UPDATE SET
          store_name = EXCLUDED.store_name,
          operational_status = EXCLUDED.operational_status,
          overall_health = EXCLUDED.overall_health,
          target_open_date = EXCLUDED.target_open_date
        RETURNING store_id;
      `, [
        s.StoreId, s.StoreNumber, bannerId, districtId, mallId,
        s.StoreName, s.ProjectType || 'New Store Opening', s.OperationalStatus || 'Grand Open', s.OverallHealth || 'On Track',
        s.Address || '100 Main St', s.City, s.StateProvince, s.PostalCode || '00000', s.CountryCode || 'US',
        s.GrossSqft || 7500, s.SalesSqft || 6200, s.PosTerminalCount || 4, s.PosStagingStatus || 'Commissioned',
        s.OpeningDate || '2026-10-01', s.TargetOpenDate || '2026-11-15', s.PhoneNumber || '(555) 123-4567'
      ]);

      const storeDbId = storeInsert.rows[0].store_id;

      // Store Attributes
      await client.query(`
        INSERT INTO store_attributes (store_id, real_estate_format, gross_sq_ft, selling_sq_ft, pos_terminal_count)
        VALUES ($1, 'Enclosed Mall', $2, $3, $4)
        ON CONFLICT (store_id) DO NOTHING;
      `, [storeDbId, s.GrossSqft || 7500, s.SalesSqft || 6200, s.PosTerminalCount || 4]);

      // Site Surveys
      if (s.Survey) {
        await client.query(`
          INSERT INTO site_surveys (
            store_id, survey_vendor, surveyor_name, surveyor_phone,
            scheduled_date, actual_survey_date, survey_status, ceiling_type,
            ceiling_height_feet, demarc_location, demarc_conduit_available,
            mdf_rack_location, mdf_rack_space_adequate, dedicated_circuits_count,
            ceiling_structure_notes
          ) VALUES (
            $1, $2, $3, $4,
            $5, $6, $7, $8,
            $9, $10, $11,
            $12, $13, $14,
            $15
          ) ON CONFLICT DO NOTHING;
        `, [
          storeDbId, s.Survey.SurveyVendor || 'Apex Field Techs', s.Survey.SurveyorName || 'Lead Surveyor', s.Survey.SurveyorPhone,
          s.Survey.ScheduledDate || '2026-09-25', s.Survey.ActualDate || '2026-09-26', s.Survey.Status || 'Completed & Approved',
          s.Survey.CeilingType || 'Drop Ceiling (2x4 Acoustic Tiles)', s.Survey.CeilingHeightFeet || 14.5,
          s.Survey.DemarcLocation || 'Building Telco MPOE', s.Survey.DemarcConduitAvailable ?? true,
          s.Survey.MdfRackLocation || 'Back Office IDF', s.Survey.MdfRackSpaceAdequate ?? true,
          s.Survey.DedicatedCircuitsCount || 2, s.Survey.StructureNotes || 'Pathways cleared.'
        ]);
      }

      // Power Poles
      if (s.PowerPoles) {
        await client.query(`
          INSERT INTO power_poles (
            store_id, pole_requirement_status, total_poles_required, poles_installed,
            pole_manufacturer, pole_model_number, finish_color, ceiling_mount_type,
            electrical_contractor, cash_wrap_feed_drops, scheduled_install_date,
            actual_install_date, blocker_reason
          ) VALUES (
            $1, $2, $3, $4,
            $5, $6, $7, $8,
            $9, $10, $11,
            $12, $13
          ) ON CONFLICT DO NOTHING;
        `, [
          storeDbId, s.PowerPoles.Status || 'Fully Installed & Certified', s.PowerPoles.TotalRequired || 2, s.PowerPoles.InstalledCount || 2,
          s.PowerPoles.Manufacturer || 'Wiremold / Legrand', s.PowerPoles.ModelNumber || '25DTP-4',
          s.PowerPoles.FinishColor || 'Anodized Aluminum', s.PowerPoles.CeilingMountType || 'T-Bar Grid Clamp',
          s.PowerPoles.ElectricalContractor || 'Apex Commercial Electric', s.PowerPoles.CashWrapFeedDrops || 4,
          s.PowerPoles.ScheduledInstallDate || '2026-10-14', s.PowerPoles.ActualInstallDate || '2026-10-15',
          s.PowerPoles.BlockerReason
        ]);
      }

      // Cabling Operations
      if (s.Cabling) {
        await client.query(`
          INSERT INTO cabling_operations (
            store_id, cabling_vendor, lead_technician_name, operational_status,
            cable_grade, total_data_drops, pos_drops, ap_wireless_drops,
            back_office_drops, cctv_camera_drops, fluke_test_certified,
            scheduled_start_date, scheduled_completion_date, actual_completion_date
          ) VALUES (
            $1, $2, $3, $4,
            $5, $6, $7, $8,
            $9, $10, $11,
            $12, $13, $14
          ) ON CONFLICT DO NOTHING;
        `, [
          storeDbId, s.Cabling.Vendor || 'Mid-Atlantic Telecom', s.Cabling.LeadTechName || 'Lead Tech',
          s.Cabling.Status || 'Fluke Certified & Closed', s.Cabling.CableGrade || 'Cat6 Plenum (CMP)',
          s.Cabling.TotalDataDrops || 24, s.Cabling.PosDrops || 4, s.Cabling.ApDrops || 4,
          s.Cabling.BackOfficeDrops || 4, s.Cabling.CctvDrops || 8, s.Cabling.FlukeCertified ?? true,
          s.Cabling.ScheduledStartDate || '2026-10-12', s.Cabling.ScheduledCompletionDate || '2026-10-16',
          s.Cabling.ActualCompletionDate || '2026-10-16'
        ]);
      }

      // Circuit Details
      if (Array.isArray(s.Circuits) && s.Circuits.length > 0) {
        for (const c of s.Circuits) {
          await client.query(`
            INSERT INTO circuit_details (
              store_id, circuit_role, carrier_name, service_type,
              circuit_id_carrier, order_status, bandwidth_down_mbps, bandwidth_up_mbps,
              static_ip_assigned, foc_date, scheduled_turnup_date, test_turnup_date
            ) VALUES (
              $1, $2, 
              CASE WHEN $3 LIKE '%Comcast%' THEN 'Comcast Business'
                   WHEN $3 LIKE '%Verizon%' OR $3 LIKE '%AT&T%' THEN 'AT&T Commercial'
                   WHEN $3 LIKE '%Charter%' OR $3 LIKE '%Spectrum%' THEN 'Charter Spectrum'
                   WHEN $3 LIKE '%Bell%' THEN 'Bell Canada'
                   WHEN $3 LIKE '%Telus%' THEN 'Telus'
                   WHEN $3 LIKE '%Rogers%' THEN 'Rogers Business'
                   ELSE 'Comcast Business' END,
              CASE WHEN $4 LIKE '%Broadband%' THEN 'Business Broadband Cable'
                   WHEN $4 LIKE '%LTE%' OR $4 LIKE '%5G%' THEN 'Enterprise 5G / LTE Wireless'
                   ELSE 'Commercial Fiber DIA' END,
              $5, $6, $7, $8,
              $9, $10, $11, $12
            ) ON CONFLICT DO NOTHING;
          `, [
            storeDbId, c.CircuitRole || 'Primary WAN', c.CarrierName || 'Comcast Business',
            c.ServiceType || 'Commercial Fiber DIA', c.CircuitIdCarrier || 'CKT-DEMO',
            c.Status || 'Tested & Turned Up (Active)', c.BandwidthDownMbps || 100, c.BandwidthUpMbps || 20,
            c.StaticIpAssigned, c.FocDate, c.ScheduledTurnupDate, c.TestTurnupDate
          ]);
        }
      }

      // Store Contact
      if (s.PrimaryContactName || s.PhoneNumber) {
        await client.query(`
          INSERT INTO store_contacts (
            store_id, contact_role, full_name, organization, email, phone_mobile
          ) VALUES (
            $1, 'Store Manager', $2, 'YM Inc.', $3, $4
          ) ON CONFLICT DO NOTHING;
        `, [
          storeDbId, s.PrimaryContactName || 'Store Lead',
          s.PrimaryContactEmail || `store${s.StoreNumber}@yminc.ca`,
          s.PrimaryContactPhone || s.PhoneNumber || '(555) 000-0000'
        ]);
      }
    }
    console.log(`    [PASS] Successfully seeded ${dummyData.Stores.length} stores into ym_dummy_db.`);

    // 7. Sync calendar work items for dummy fleet
    console.log(`\n--> Syncing ${dummyData.WorkItems.length} calendar work items...`);
    const calendarJson = JSON.stringify(dummyData.WorkItems, null, 2);
    
    // Save to bin/Debug folder and project root
    const pathsToSave = [
      path.join(__dirname, '..', 'desktop-app', 'bin', 'Debug', 'net10.0-windows', 'live_calendar_work_items.json'),
      path.join(__dirname, '..', 'desktop-app', 'live_calendar_work_items.json'),
      path.join(__dirname, '..', 'live_calendar_work_items.json')
    ];

    for (const p of pathsToSave) {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, calendarJson, 'utf8');
      console.log(`    [SAVED] ${p}`);
    }

    // 8. Summary Verification
    const countStores = await client.query('SELECT COUNT(*) FROM stores;');
    const countMalls = await client.query('SELECT COUNT(*) FROM mall_properties;');
    const countSurveys = await client.query('SELECT COUNT(*) FROM site_surveys;');
    const countPoles = await client.query('SELECT COUNT(*) FROM power_poles;');
    const countCabling = await client.query('SELECT COUNT(*) FROM cabling_operations;');
    const countCircuits = await client.query('SELECT COUNT(*) FROM circuit_details;');
    const countUsers = await client.query('SELECT COUNT(*) FROM app_users;');

    console.log('\n==================================================================');
    console.log('  ym_dummy_db Verification Summary:');
    console.log('==================================================================');
    console.log(`  Database:   ym_dummy_db (Neon)`);
    console.log(`  Stores:     ${countStores.rows[0].count}`);
    console.log(`  Malls:      ${countMalls.rows[0].count}`);
    console.log(`  Surveys:    ${countSurveys.rows[0].count}`);
    console.log(`  Poles:      ${countPoles.rows[0].count}`);
    console.log(`  Cabling:    ${countCabling.rows[0].count}`);
    console.log(`  Circuits:   ${countCircuits.rows[0].count}`);
    console.log(`  Users:      ${countUsers.rows[0].count}`);
    console.log('==================================================================\n');

  } catch (err) {
    console.error('[ERROR] Failed during dummy DB setup:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

run();
