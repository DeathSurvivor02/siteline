import { useState, useMemo, useCallback } from 'react';
import { UploadCloud, FileSpreadsheet, CheckCircle2, ShieldAlert } from 'lucide-react';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { Sidebar, type NavView } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { WeeklyProgressDonut } from './components/WeeklyProgressDonut';
import { StoreLifecycleTable } from './components/StoreLifecycleTable';
import { CircuitTracker } from './components/CircuitTracker';
import { SettingsView } from './components/SettingsView';
import { StoreDetailModal } from './components/StoreDetailModal';
import { MallComplianceModal } from './components/MallComplianceModal';
import { RosterImporterModal } from './components/RosterImporterModal';
import { mockStores } from './data/mockStores';
import type { CountryCode, BrandCode, StoreDeployment } from './types/store';

type DashboardFilter =
  | 'all'
  | 'completed'
  | 'in_progress'
  | 'at_risk'
  | 'delayed'
  | 'missing_docs'
  | 'deadlines_week';

function formatSyncTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function AppContent() {
  const { isDark } = useTheme();
  const [stores, setStores] = useState<StoreDeployment[]>(mockStores);
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Filters & Selection State
  const [selectedWeek, setSelectedWeek] = useState<number>(41);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string | null>(null);
  const [dashboardFilter, setDashboardFilter] = useState<DashboardFilter>('all');
  const [countryFilter, setCountryFilter] = useState<'ALL' | CountryCode>('ALL');
  const [selectedBanner, setSelectedBanner] = useState<'ALL' | BrandCode>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals State
  const [selectedStore, setSelectedStore] = useState<StoreDeployment | null>(null);
  const [isImporterOpen, setIsImporterOpen] = useState(false);
  const [isComplianceOpen, setIsComplianceOpen] = useState(false);

  // System Data Status
  const [dataStatus, setDataStatus] = useState<{
    source: 'live' | 'cached' | 'demo' | 'error';
    storeCount: number;
    lastSyncTime: string;
    isRefreshing: boolean;
  }>({
    source: 'cached',
    storeCount: mockStores.length,
    lastSyncTime: formatSyncTime(new Date()),
    isRefreshing: false,
  });

  const handleRefreshData = useCallback(async () => {
    setDataStatus((prev) => ({ ...prev, isRefreshing: true }));
    try {
      const res = await fetch('/api/health');
      setDataStatus({
        source: res.ok ? 'live' : 'cached',
        storeCount: stores.length,
        lastSyncTime: formatSyncTime(new Date()),
        isRefreshing: false,
      });
    } catch {
      setDataStatus({
        source: 'cached',
        storeCount: stores.length,
        lastSyncTime: formatSyncTime(new Date()),
        isRefreshing: false,
      });
    }
  }, [stores.length]);

  const handleImportSuccess = useCallback((imported: Partial<StoreDeployment>[]) => {
    if (imported.length === 0) return;
    setStores((prev) => {
      const next = [...prev];
      let nextId = next.reduce((max, s) => Math.max(max, s.storeId), 1000) + 1;
      for (const item of imported) {
        if (!item.storeNumber) continue;
        const exists = next.some((s) => s.storeNumber === item.storeNumber);
        if (!exists) {
          const newStore: StoreDeployment = {
            storeId: nextId++,
            storeNumber: item.storeNumber,
            storeName: item.storeName || `Store #${item.storeNumber}`,
            bannerCode: item.bannerCode || 'UP',
            bannerName: item.bannerName || 'Urban Planet',
            countryCode: item.countryCode || 'CA',
            address: item.address || 'TBD',
            city: item.city || 'Toronto',
            stateProvince: item.stateProvince || 'ON',
            postalCode: item.postalCode || 'M5V 1A1',
            region: item.region || 'Central',
            district: item.district || 'Operations',
            projectType: item.projectType || 'New Store Opening',
            operationalStatus: item.operationalStatus || 'Site Survey',
            overallHealth: item.overallHealth || 'On Track',
            grossSqft: item.grossSqft || 5000,
            salesSqft: item.salesSqft || 4000,
            posTerminalCount: item.posTerminalCount || 4,
            posStagingStatus: item.posStagingStatus || 'Pending',
            targetOpenDate: item.targetOpenDate || '2026-11-30',
            circuits: item.circuits || [],
            weeklyProgress: item.weeklyProgress || {
              fiscalYear: 2026,
              fiscalWeek: 41,
              completionPct: 25,
              weeklyStatus: 'In Progress / On Schedule',
              summaryNote: 'Imported via Roster Importer',
            },
          };
          next.unshift(newStore);
        }
      }
      return next;
    });
    setDataStatus((prev) => ({
      ...prev,
      storeCount: stores.length + imported.length,
      lastSyncTime: formatSyncTime(new Date()),
    }));
  }, [stores.length]);

  // Filtered stores computation for Stores / Telecom / Reports
  const filteredStores = useMemo(() => {
    return stores.filter((store) => {
      if (countryFilter !== 'ALL' && store.countryCode !== countryFilter) {
        return false;
      }

      if (selectedBanner !== 'ALL' && store.bannerCode !== selectedBanner) {
        return false;
      }

      if (
        activeView === 'reports' &&
        selectedStatusFilter &&
        store.weeklyProgress.weeklyStatus !== selectedStatusFilter
      ) {
        return false;
      }

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchNumber = store.storeNumber.toLowerCase().includes(query);
        const matchName = store.storeName.toLowerCase().includes(query);
        const matchBanner =
          store.bannerName.toLowerCase().includes(query) ||
          store.bannerCode.toLowerCase().includes(query);
        const matchCity = store.city.toLowerCase().includes(query);
        const matchMall = store.mall?.propertyName.toLowerCase().includes(query);
        if (!matchNumber && !matchName && !matchBanner && !matchCity && !matchMall) {
          return false;
        }
      }

      return true;
    });
  }, [stores, countryFilter, selectedBanner, selectedStatusFilter, searchQuery, activeView]);

  return (
    <div
      className={`min-h-screen flex font-sans selection:bg-[#0078D4] selection:text-white ${
        isDark ? 'bg-[#141414] text-[#f5f5f5]' : 'bg-[#faf9f8] text-[#242424]'
      }`}
    >
      {/* Left Navigation Sidebar */}
      <Sidebar
        activeView={activeView}
        onViewChange={setActiveView}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        dataStatus={dataStatus}
        onRefreshData={handleRefreshData}
      />

      {/* Right Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          activeView={activeView}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenImporter={() => setIsImporterOpen(true)}
          onOpenCompliance={() => setIsComplianceOpen(true)}
          totalStoreCount={stores.length}
        />

        <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-4 space-y-4">
          {activeView === 'dashboard' && (
            <DashboardView
              stores={stores}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectStore={setSelectedStore}
              activeFilter={dashboardFilter}
              onFilterChange={setDashboardFilter}
              onNavigateToStores={() => setActiveView('stores')}
            />
          )}

          {activeView === 'stores' && (
            <StoreLifecycleTable
              stores={filteredStores}
              selectedStore={selectedStore}
              onSelectStore={setSelectedStore}
              countryFilter={countryFilter}
              onCountryFilterChange={setCountryFilter}
              selectedBanner={selectedBanner}
              onSelectBanner={setSelectedBanner}
            />
          )}

          {activeView === 'telecom' && (
            <CircuitTracker
              stores={filteredStores}
              onSelectStore={setSelectedStore}
            />
          )}

          {activeView === 'reports' && (
            <div className="space-y-4">
              <WeeklyProgressDonut
                selectedStatusFilter={selectedStatusFilter}
                onSelectStatusFilter={setSelectedStatusFilter}
                selectedWeek={selectedWeek}
                onSelectWeek={setSelectedWeek}
              />
              <StoreLifecycleTable
                stores={filteredStores}
                selectedStore={selectedStore}
                onSelectStore={setSelectedStore}
                countryFilter={countryFilter}
                onCountryFilterChange={setCountryFilter}
                selectedBanner={selectedBanner}
                onSelectBanner={setSelectedBanner}
              />
            </div>
          )}

          {activeView === 'imports' && (
            <div className="space-y-4 max-w-4xl">
              <section
                className={`p-5 rounded border ${
                  isDark
                    ? 'bg-[#1f1f1f] border-[#2e2e2e] text-[#f5f5f5]'
                    : 'bg-[#ffffff] border-[#e1dfdd] text-[#242424]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className={`p-2.5 rounded border ${isDark ? 'bg-[#0078D4]/15 text-[#479ef5] border-[#0078D4]/30' : 'bg-[#eff6fc] text-[#0078D4] border-[#c7e0f4]'}`}>
                      <UploadCloud className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold tracking-tight">
                        Roster & Telecom Data Ingestion
                      </h2>
                      <p className={`text-xs mt-0.5 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                        Upload CSV or Excel store rosters, site surveys, and WAN circuit schedules with automated validation.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsImporterOpen(true)}
                    className="px-4 py-2 rounded bg-[#0078D4] hover:bg-[#106EBE] border border-[#0078D4] text-white text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer shrink-0"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Launch Roster Importer</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 text-xs">
                  <div className={`p-3 rounded border ${isDark ? 'bg-[#141414] border-[#2e2e2e]' : 'bg-[#faf9f8] border-[#e1dfdd]'}`}>
                    <div className={`flex items-center gap-1.5 font-semibold ${isDark ? 'text-emerald-400' : 'text-[#107c10]'}`}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Schema Validation</span>
                    </div>
                    <p className={`text-[11px] mt-1 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                      Verifies Store #, Banner Code, Country (US/CA), and Target Open Date.
                    </p>
                  </div>
                  <div className={`p-3 rounded border ${isDark ? 'bg-[#141414] border-[#2e2e2e]' : 'bg-[#faf9f8] border-[#e1dfdd]'}`}>
                    <div className={`flex items-center gap-1.5 font-semibold ${isDark ? 'text-[#479ef5]' : 'text-[#0078D4]'}`}>
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Duplicate Detection</span>
                    </div>
                    <p className={`text-[11px] mt-1 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                      Flags existing store numbers against the {stores.length}-store active fleet.
                    </p>
                  </div>
                  <div className={`p-3 rounded border ${isDark ? 'bg-[#141414] border-[#2e2e2e]' : 'bg-[#faf9f8] border-[#e1dfdd]'}`}>
                    <div className={`flex items-center gap-1.5 font-semibold ${isDark ? 'text-amber-400' : 'text-[#d83b01]'}`}>
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Landlord Compliance</span>
                    </div>
                    <p className={`text-[11px] mt-1 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                      Cross-references mall COI & union labor requirements automatically.
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeView === 'settings' && (
            <SettingsView
              stores={stores}
              dataStatus={dataStatus}
              onRefreshData={handleRefreshData}
            />
          )}
        </main>

        {/* Footer */}
        <footer
          className={`border-t py-3 px-6 text-center text-[11px] font-mono ${
            isDark ? 'border-[#2e2e2e] bg-[#141414] text-[#a19f9d]' : 'border-[#e1dfdd] bg-[#ffffff] text-[#605e5c]'
          }`}
        >
          YM Inc. SiteLine • Store Deployment & Technical Operations Platform • Fiscal 2026 Engine
        </footer>
      </div>

      {/* Modals & Drawers */}
      <StoreDetailModal
        store={selectedStore}
        onClose={() => setSelectedStore(null)}
      />

      <MallComplianceModal
        isOpen={isComplianceOpen}
        onClose={() => setIsComplianceOpen(false)}
      />

      <RosterImporterModal
        isOpen={isImporterOpen}
        onClose={() => setIsImporterOpen(false)}
        onImportSuccess={handleImportSuccess}
        existingStores={stores}
      />
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

export default App;
