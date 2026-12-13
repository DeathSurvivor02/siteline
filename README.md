# SiteLine

[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-336791?style=flat&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)
[![.NET](https://img.shields.io/badge/C%23-.NET%20WPF-512BD4?style=flat&logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)

A personal project for planning and tracking multi-store retail rollouts: a store directory, site surveys, power poles, cabling, circuits, milestones, a calendar of work orders and weekly performance (sales, labour, inventory), all on a 4-5-4 retail fiscal calendar. It has a PostgreSQL schema, a Windows desktop app, a React dashboard (running on mock data for now) and a store roster importer. The desktop app's fiscal calendar schedules work orders (site surveys, cabling, circuit turn-ups). They are saved to a local JSON file (`live_calendar_work_items.json`), not to PostgreSQL. A separate sandbox app, `dummy-project-app/`, does the same on a JSON file only.

I built SiteLine on my own time, inspired by the kind of workflow problems I see firsthand in retail POS implementation work. It is developed and tested entirely with sample data and is not affiliated with or used by any employer.

**Status:** pre-release. The desktop app is versioned `0.2.0-beta` in its `.csproj`. The files in `docs/` are planning and strategy write-ups, so where they describe scale or readiness, treat the code and this README as the source of truth.

---

## 🏛️ System Architecture: Dual-Track Design

The platform integrates two core retail operational workflows into a single unified 3NF relational data warehouse:

```
                                         [ SITELINE PLATFORM ]       
                                                  │
                 ┌────────────────────────────────┴────────────────────────────────┐
                 ▼                                                                 ▼
      [ TRACK A: CAPITAL LIFECYCLE ]                                    [ TRACK B: OPERATIONAL WSPR ]
      • Store Construction & NSOs                                       • Weekly Store Performance Review
      • Site Surveys (Ceiling, Plenum, Demarc)                          • POS Sales, Returns & Net Sales
      • Mall Landlord Rules (Union, COI, Badging)                       • Foot-Traffic Counts (no sensor sync)
      • Power Poles (Wiremold 25DTP-4 feeds)                            • Labour Hours & Efficiency (SPLH)
      • Structured Cabling (Cat6 Plenum, Fluke Cert)                    • Inventory Velocity & Weeks of Supply (WOS)
      • Telecom WAN Delivery (Primary Fiber + LTE)                      • 4-5-4 Retail Fiscal Calendar
      • Critical Path Milestones & Slippage Tracking                    • Executive Donut & Pie Visualizations
```

---

## 🚀 Quick Start (Local Setup with Docker)

### 1. Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running.
- [Git](https://git-scm.com/) installed.

### 2. Clone & Configure Environment
```bash
cp .env.example .env
```

### 3. Spin Up PostgreSQL 16 & pgAdmin
```bash
docker compose up -d
```
* **PostgreSQL:** Running on `localhost:5432` (User: `siteline_admin`, DB: `siteline_store_tracking`)
* **pgAdmin 4:** Accessible at [http://localhost:5050](http://localhost:5050) (User: `admin@siteline.example`, Pass: `admin_secret_2026`)
* *Note: The database automatically initializes the complete schema and master seeds on first boot via `db/init/` (`01_schema.sql`, `02_seeds.sql`).*
* *The passwords above and in `.env.example` are local development defaults. Change them in `.env` for anything beyond a local machine.*

### 4. Running Migrations Manually (Against Any Postgres Instance)

#### On Windows (PowerShell):
```powershell
.\db\apply_migrations.ps1 -HostName localhost -User siteline_admin -Database siteline_store_tracking -IncludeSeeds
```

#### On Linux / macOS (Bash):
```bash
chmod +x ./db/apply_migrations.sh
./db/apply_migrations.sh --seeds
```

---

## 📊 Database Schema Blueprint

### 📁 Directory Structure
```text
db/
├── migrations/
│   ├── 001_management_hierarchy.sql # Banners, Regions, Districts, Managers, Mall Properties & Rules
│   ├── 002_stores_and_lifecycle.sql # Stores master, Attributes, Surveys, Power Poles, Cabling, Circuits, Milestones
│   ├── 003_analytics_and_facts.sql  # Categories, Fiscal Calendar, Daily POS, Weekly Sales, Labor & Inventory
│   ├── 004_indexes.sql              # Performance B-Tree & partial indexes
│   ├── 005_views.sql                # Operational scorecards & executive pie chart SQL views
│   ├── 006_app_users_auth.sql       # app_users table: roles, salted PBKDF2 password hashes, lockout fields
│   ├── 007_realtime_sync.sql        # Triggers that broadcast store and hardware changes
│   └── 008_collaborative_presence.sql # app_user_presence table for live collaborator presence
├── init/
│   ├── 01_schema.sql                # Full schema, loaded by Docker on first boot
│   └── 02_seeds.sql                 # Seed data loaded on first boot
└── seeds/
    └── 01_master_seeds.sql          # Sample banners, regions, districts, malls & store fleet
```

---

## 🧰 Repository Layout & Running the Apps

| Folder | What it is | How to run it |
| :--- | :--- | :--- |
| `db/` | Migrations, seeds and Node helper scripts | `npm install`, then `npm run db:migrate` (applies migrations and seeds; needs `DATABASE_URL` in `.env`) and `npm run db:test` (connection check) |
| `importer/` | Excel/CSV store roster importer (see `importer/README.md`) | `node importer/import_store_roster.js <file.xlsx or .csv>` |
| `desktop-app/` | Windows WPF app on .NET 10 with Npgsql, login and roles, audit history, real-time sync and presence, a fiscal calendar of work orders (stored in a local JSON file) and a mall rules window | `dotnet run --project desktop-app` (Windows, .NET 10 SDK, running database) |
| `frontend/` | React + TypeScript + Vite dashboard. It reads mock data from `src/data/mockStores.ts` and is **not connected to the database yet** | `npm install --prefix frontend`, then `npm run dev` |
| `dummy-project-app/` | Sandbox WPF app with its own fiscal-calendar work orders, backed by `dummy_project_db.json` instead of PostgreSQL | `dotnet run --project dummy-project-app` (Windows) |
| `docs/` | Planning, architecture and playbook documents | Read only |
| `.github/workflows/release.yml` | Builds and publishes the desktop app when a `v*.*.*` tag is pushed | Runs on GitHub |

---

## 📈 Executive Reporting Views & Pie Chart Specifications

The schema provides purpose-built database views powering executive reporting and mandatory proportional charts:

| Chart ID | View Name | Display Format | Analytical Purpose |
| :--- | :--- | :--- | :--- |
| **CH-01** | `v_pie_banner_sales` | Donut Chart (45% inner radius) | Proportional net sales contribution across all retail banners |
| **CH-02** | `v_pie_regional_sales` | Pie Chart with Exploded Slices | Revenue distribution across geographic regions |
| **CH-03** | `v_pie_real_estate_format` | Dual Metric Donut Chart | Revenue & store count split (Enclosed Mall, Big Box, Outlets, Street Front) |
| **CH-04** | `v_pie_category_mix` | Pie Chart with Margin Tooltips | Merchandise division volume mix (Womenswear, Denim, Menswear, Kids, etc.) |
| **CH-05** | `v_pie_labour_allocation` | Donut Chart with Wage Callouts | Store payroll expense allocation and wage % by banner |
| **CH-06** | `v_pie_fleet_health` | RAG Donut Chart | Fleet-wide store distribution by Budget Attainment Bracket (Tiers 1–4) |

### Operational Views
- **`v_weekly_store_performance`**: Detailed store-level WSPR rollup (Sales, Budget Var, Traffic, Conversion %, UPT, ATV, AUR, SPSF, Labour Cost %).
- **`v_weekly_banner_rollup`**: C-Suite executive scorecard aggregated by banner for any fiscal week.
- **`v_store_lifecycle_status`**: Live tracking of all capital NSO/Remodel stores with days until grand opening and status across site survey, power poles, cabling, and circuits.
- **`v_circuit_readiness_tracker`**: High-availability telecom readiness tracker (Carrier FOC dates, turn-up status, demarc extensions).

---

## 🗺️ Project Roadmap

- [x] **Phase 1: Database Architecture & Migrations**
  - [x] 3NF Relational Data Model for Store Lifecycle & Deployment Tracks
  - [x] Retail Analytics Fact Tables & 4-5-4 Fiscal Calendar
  - [x] High-performance indexes & executive reporting views
  - [x] Docker Compose environment & master seed fixtures
  - [x] Cross-platform Node.js DB migration runner (`db/migrate.js`)
  - [x] Automated Excel Store Roster Importer (`importer/import_store_roster.js`)
- [x] **Phase 2: Applications & Client Tools**
  - [x] **Windows Desktop App (`desktop-app/`)**: C# / .NET 10 WPF store deployment management application with PostgreSQL direct connect, role-based login, donut charts, a mall compliance rules window, fiscal calendar, audit history and real-time sync/presence.
  - [x] **Executive Web Dashboard (`frontend/`)**: React + TypeScript + Vite web app with a store lifecycle table, circuit readiness tracker, mall compliance inspector, roster importer modal and a weekly progress donut. It currently runs on mock data and is not wired to PostgreSQL.
- [ ] **Phase 3: Production Integrations & Ingestion Pipelines**
  - [ ] Scheduled Monday 06:00 AM EST WSPR aggregation engine
  - [ ] Automated Anomaly Detection (Traffic hardware outages, labour leakage > 16.5%)
  - [ ] Real-time carrier API webhook integration for telecom WAN circuits
  - [ ] Connect the React dashboard to PostgreSQL (it uses mock data today)

