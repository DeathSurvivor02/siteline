const { Client } = require('pg');
require('dotenv').config();

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();

  const query = `
    SELECT 
      s.store_id, s.store_number, s.store_name, s.project_type, s.operational_status, s.overall_health,
      s.country_code, s.address_line1 as address, s.unit_number, s.city, s.state_province, s.postal_code, s.gross_sqft, s.sales_sqft,
      s.pos_terminal_count, s.pos_staging_status, s.target_open_date, s.opening_date,
      b.banner_code, b.banner_name,
      r.region_name, d.district_name,
      m.mall_code, m.property_name, m.landlord_company, m.property_type,
      m.city as mall_city, m.state_province as mall_state, m.country_code as mall_country,
      m.union_labor_required, m.union_local_designation, m.coi_required, m.min_general_liability_cad,
      m.delivery_window, m.night_work_only, m.badging_fee_per_tech,
      surv.survey_vendor, surv.surveyor_name, surv.surveyor_phone, surv.scheduled_date as surv_scheduled_date,
      surv.actual_date as surv_actual_date, surv.status as surv_status, surv.ceiling_type, surv.ceiling_height_feet,
      surv.demarc_location, surv.demarc_conduit_available, surv.mdf_rack_location, surv.mdf_rack_space_adequate,
      surv.dedicated_circuits_count, surv.photo_url,
      pp.status as pp_status, pp.total_required as pp_total, pp.installed_count as pp_installed,
      pp.manufacturer as pp_manufacturer, pp.model_number as pp_model, pp.finish_color as pp_finish,
      pp.ceiling_mount_type as pp_mount, pp.electrical_contractor as pp_contractor,
      pp.cash_wrap_feed_drops as pp_drops, pp.scheduled_install_date as pp_install_date,
      pp.actual_install_date as pp_actual_install, pp.electrical_inspection_date as pp_insp_date,
      pp.blocker_reason as pp_blocker,
      cab.vendor as cab_vendor, cab.lead_tech_name as cab_tech, cab.status as cab_status,
      cab.cable_grade, cab.total_data_drops, cab.pos_drops, cab.ap_drops, cab.back_office_drops, cab.cctv_drops,
      cab.fluke_certified, cab.scheduled_start_date as cab_start, cab.scheduled_completion_date as cab_completion,
      cab.actual_completion_date as cab_actual_comp, cab.punch_list_items as cab_punch
    FROM stores s
    LEFT JOIN banners b ON s.banner_id = b.banner_id
    LEFT JOIN districts d ON s.district_id = d.district_id
    LEFT JOIN regions r ON d.region_id = r.region_id
    LEFT JOIN mall_properties m ON s.mall_id = m.mall_id
    LEFT JOIN site_surveys surv ON s.store_id = surv.store_id
    LEFT JOIN power_poles pp ON s.store_id = pp.store_id
    LEFT JOIN cabling_operations cab ON s.store_id = cab.store_id
    ORDER BY s.store_number ASC
  `;

  const storesRes = await client.query(query);
  const circuitsRes = await client.query('SELECT * FROM circuit_details ORDER BY store_id ASC, circuit_id ASC');
  
  console.log('Stores queried:', storesRes.rows.length);
  console.log('Circuits queried:', circuitsRes.rows.length);

  await client.end();
}

main().catch(console.error);
