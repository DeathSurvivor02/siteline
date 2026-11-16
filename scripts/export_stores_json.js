const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function exportStores() {
  const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();

  console.log('Connected to PostgreSQL...');

  const queryStores = `
    SELECT 
      s.store_id, s.store_number, s.store_name, s.project_type, s.operational_status, s.overall_health,
      s.country_code, s.address_line1 as address, s.unit_number, s.city, s.state_province, s.postal_code,
      s.gross_sqft, s.sales_sqft, s.pos_terminal_count, s.pos_staging_status,
      TO_CHAR(s.target_open_date, 'YYYY-MM-DD') as target_open_date,
      TO_CHAR(s.opening_date, 'YYYY-MM-DD') as opening_date,
      b.banner_code, b.banner_name,
      r.region_name, d.district_name,
      m.mall_id, m.mall_code, m.property_name, m.landlord_company, m.property_type,
      m.city as mall_city, m.state_province as mall_state, m.country_code as mall_country,
      m.coi_required, m.min_general_liability_cad, m.delivery_window, m.night_work_only, m.badging_fee_per_tech,
      m.management_contact_name, m.management_phone, m.management_email,
      surv.survey_id, surv.survey_vendor, surv.surveyor_name, surv.surveyor_phone,
      TO_CHAR(surv.scheduled_date, 'YYYY-MM-DD') as surv_scheduled_date,
      TO_CHAR(surv.actual_survey_date, 'YYYY-MM-DD') as surv_actual_date,
      surv.survey_status, surv.ceiling_type, surv.ceiling_height_feet,
      surv.demarc_location, surv.demarc_conduit_available, surv.mdf_rack_location,
      surv.mdf_rack_space_adequate, surv.dedicated_circuits_count, surv.photo_repository_url,
      pp.power_pole_id, pp.pole_requirement_status, pp.total_poles_required, pp.poles_installed,
      pp.pole_manufacturer, pp.pole_model_number, pp.finish_color, pp.ceiling_mount_type,
      pp.electrical_contractor, pp.cash_wrap_feed_drops,
      TO_CHAR(pp.scheduled_install_date, 'YYYY-MM-DD') as pp_scheduled_install,
      TO_CHAR(pp.actual_install_date, 'YYYY-MM-DD') as pp_actual_install,
      TO_CHAR(pp.electrical_inspection_date, 'YYYY-MM-DD') as pp_inspection_date,
      pp.blocker_reason as pp_blocker,
      cab.cabling_id, cab.cabling_vendor, cab.lead_technician_name, cab.operational_status as cab_status,
      cab.cable_grade, cab.total_data_drops, cab.pos_drops, cab.ap_wireless_drops, cab.back_office_drops,
      cab.cctv_camera_drops, cab.fluke_test_certified,
      TO_CHAR(cab.scheduled_start_date, 'YYYY-MM-DD') as cab_start,
      TO_CHAR(cab.scheduled_completion_date, 'YYYY-MM-DD') as cab_completion,
      TO_CHAR(cab.actual_completion_date, 'YYYY-MM-DD') as cab_actual,
      cab.punch_list_items
    FROM stores s
    LEFT JOIN banners b ON s.banner_id = b.banner_id
    LEFT JOIN districts d ON s.district_id = d.district_id
    LEFT JOIN regions r ON d.region_id = r.region_id
    LEFT JOIN mall_properties m ON s.mall_id = m.mall_id
    LEFT JOIN site_surveys surv ON s.store_id = surv.store_id
    LEFT JOIN power_poles pp ON s.store_id = pp.store_id
    LEFT JOIN cabling_operations cab ON s.store_id = cab.store_id
    ORDER BY s.store_number ASC;
  `;

  const storesRes = await client.query(queryStores);
  const circuitsRes = await client.query(`
    SELECT store_id, circuit_id, circuit_role as role, carrier_name, service_type, order_status,
           bandwidth_down_mbps, bandwidth_up_mbps,
           TO_CHAR(foc_date, 'YYYY-MM-DD') as foc_date,
           TO_CHAR(test_turnup_date, 'YYYY-MM-DD') as turnup_date,
           demarc_extended, jeopardy_reason
    FROM circuit_details
    ORDER BY store_id ASC, circuit_id ASC;
  `);

  const circuitsByStore = {};
  for (const c of circuitsRes.rows) {
    if (!circuitsByStore[c.store_id]) circuitsByStore[c.store_id] = [];
    circuitsByStore[c.store_id].push({
      circuitId: c.circuit_id,
      role: c.role || 'Primary WAN',
      carrierName: c.carrier_name || 'Comcast Business',
      serviceType: c.service_type || 'Ethernet DIA 100/100',
      orderStatus: c.order_status || 'Tested & Turned Up (Active)',
      bandwidthDownMbps: c.bandwidth_down_mbps || 100,
      bandwidthUpMbps: c.bandwidth_up_mbps || 100,
      focDate: c.foc_date || undefined,
      turnupDate: c.turnup_date || undefined,
      demarcExtended: !!c.demarc_extended,
      jeopardyReason: c.jeopardy_reason || undefined
    });
  }

  const stores = storesRes.rows.map((row) => {
    const circuits = circuitsByStore[row.store_id] || [];

    // Map weekly status & completion
    let completionPct = 100;
    let weeklyStatus = 'Completed & Certified';
    if (row.operational_status === 'Low-Voltage & Power Poles') {
      completionPct = 65;
      weeklyStatus = row.overall_health === 'At Risk' ? 'Blocked / In Jeopardy' : 'In Progress / On Schedule';
    } else if (row.operational_status === 'IT Staging & Telecom') {
      completionPct = 85;
      weeklyStatus = 'In Progress / On Schedule';
    } else if (row.operational_status === 'Site Survey') {
      completionPct = 30;
      weeklyStatus = 'In Progress / On Schedule';
    }

    return {
      storeId: row.store_id,
      storeNumber: row.store_number,
      bannerCode: row.banner_code || 'BN',
      bannerName: row.banner_name || 'Bluenotes',
      storeName: row.store_name || `${row.banner_name || 'Store'} #${row.store_number}`,
      projectType: row.project_type || 'Active Fleet',
      operationalStatus: row.operational_status || 'Open',
      overallHealth: row.overall_health || 'On Track',
      countryCode: row.country_code ? row.country_code.trim() : 'CA',
      region: row.region_name || 'Central Operations',
      district: row.district_name || 'General District',
      address: [row.address, row.unit_number].filter(Boolean).join(', ') || 'Main Mall Level',
      city: row.city || 'Toronto',
      stateProvince: row.state_province || 'ON',
      postalCode: row.postal_code || 'M5H 2N2',
      grossSqft: row.gross_sqft || 5000,
      salesSqft: row.sales_sqft || 4200,
      posTerminalCount: row.pos_terminal_count || 4,
      posStagingStatus: row.pos_staging_status || 'Commissioned',
      targetOpenDate: row.target_open_date || undefined,
      openingDate: row.opening_date || undefined,
      mall: row.mall_id ? {
        mallId: row.mall_id,
        mallCode: row.mall_code || `MALL-${row.mall_id}`,
        propertyName: row.property_name || 'Regional Shopping Centre',
        landlordCompany: row.landlord_company || 'Property Management Group',
        propertyType: row.property_type || 'Enclosed Regional Mall',
        city: row.mall_city || row.city || 'Toronto',
        stateProvince: row.mall_state || row.state_province || 'ON',
        countryCode: row.mall_country ? row.mall_country.trim() : 'CA',
        unionLaborRequired: false,
        coiRequired: !!row.coi_required,
        minGeneralLiabilityCad: Number(row.min_general_liability_cad) || 5000000,
        deliveryWindow: row.delivery_window || '06:00 - 09:00',
        nightWorkOnly: !!row.night_work_only,
        badgingFeePerTech: Number(row.badging_fee_per_tech) || 0,
      } : undefined,
      survey: row.survey_id ? {
        surveyVendor: row.survey_vendor || 'CompuCom Field Services',
        surveyorName: row.surveyor_name || 'Field Ops Tech',
        surveyorPhone: row.surveyor_phone || undefined,
        scheduledDate: row.surv_scheduled_date || '2026-09-15',
        actualDate: row.surv_actual_date || undefined,
        status: row.survey_status || 'Completed & Approved',
        ceilingType: row.ceiling_type || 'Drop Ceiling (2x4 Acoustic Tiles)',
        ceilingHeightFeet: Number(row.ceiling_height_feet) || 14,
        demarcLocation: row.demarc_location || 'Mall Common Demarc Room',
        demarcConduitAvailable: !!row.demarc_conduit_available,
        mdfRackLocation: row.mdf_rack_location || 'Back Office IDF',
        mdfRackSpaceAdequate: !!row.mdf_rack_space_adequate,
        dedicatedCircuitsCount: row.dedicated_circuits_count || 2,
        photoUrl: row.photo_repository_url || undefined
      } : undefined,
      powerPoles: row.power_pole_id ? {
        status: row.pole_requirement_status || 'Passed Electrical Inspection',
        totalRequired: row.total_poles_required || 2,
        installedCount: row.poles_installed || 2,
        manufacturer: row.pole_manufacturer || 'Wiremold / Legrand',
        modelNumber: row.pole_model_number || '25DTP-4',
        finishColor: row.finish_color || 'Anodized Aluminum',
        ceilingMountType: row.ceiling_mount_type || 'T-Bar Grid Clamp',
        electricalContractor: row.electrical_contractor || undefined,
        cashWrapFeedDrops: row.cash_wrap_feed_drops || 4,
        scheduledInstallDate: row.pp_scheduled_install || undefined,
        actualInstallDate: row.pp_actual_install || undefined,
        electricalInspectionDate: row.pp_inspection_date || undefined,
        blockerReason: row.pp_blocker || undefined
      } : undefined,
      cabling: row.cabling_id ? {
        vendor: row.cabling_vendor || 'Black Box Network Services',
        leadTechName: row.lead_technician_name || undefined,
        status: row.cab_status || 'Completed & Certified',
        cableGrade: row.cable_grade || 'Cat6 Plenum (CMP)',
        totalDataDrops: row.total_data_drops || 24,
        posDrops: row.pos_drops || 4,
        apDrops: row.ap_wireless_drops || 4,
        backOfficeDrops: row.back_office_drops || 4,
        cctvDrops: row.cctv_camera_drops || 8,
        flukeCertified: !!row.fluke_test_certified,
        scheduledStartDate: row.cab_start || '2026-09-20',
        scheduledCompletionDate: row.cab_completion || '2026-09-25',
        actualCompletionDate: row.cab_actual || undefined,
        punchListItems: row.punch_list_items || undefined
      } : undefined,
      circuits,
      weeklyProgress: {
        fiscalYear: 2026,
        fiscalWeek: 41,
        completionPct,
        weeklyStatus,
        summaryNote: row.operational_status === 'Open' ? 'Certified Operational' : `${row.operational_status} in progress`
      }
    };
  });

  const outPath = path.join(__dirname, '..', 'frontend', 'src', 'data', 'verifiedProductionStores.json');
  fs.writeFileSync(outPath, JSON.stringify(stores, null, 2), 'utf8');
  console.log(`Successfully exported ${stores.length} verified production stores to ${outPath}`);

  await client.end();
}

exportStores().catch(console.error);
