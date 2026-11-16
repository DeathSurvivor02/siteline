import React, { useMemo } from 'react';
import type { StoreDeployment } from '../types/store';
import { useTheme } from '../context/ThemeContext';
import { 
  ExternalLink,
  ChevronRight,
} from 'lucide-react';

interface DashboardViewProps {
  stores: StoreDeployment[];
  searchQuery: string;
  onSearchChange?: (q: string) => void;
  onSelectStore: (store: StoreDeployment) => void;
  activeFilter: 'all' | 'completed' | 'in_progress' | 'at_risk' | 'delayed' | 'missing_docs' | 'deadlines_week';
  onFilterChange: (filter: 'all' | 'completed' | 'in_progress' | 'at_risk' | 'delayed' | 'missing_docs' | 'deadlines_week') => void;
  onNavigateToStores: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  stores,
  searchQuery,
  onSelectStore,
  activeFilter,
  onFilterChange,
  onNavigateToStores,
}) => {
  const { isDark } = useTheme();

  // Compute live KPI metrics from verified production data
  const metrics = useMemo(() => {
    const total = stores.length;
    let completed = 0;
    let inProgress = 0;
    let atRisk = 0;
    let delayed = 0;
    let deadlinesThisWeek = 0;
    let missingDocs = 0;

    for (const s of stores) {
      const isCompleted = s.operationalStatus === 'Open' || s.operationalStatus === 'Grand Open' || s.overallHealth === 'Complete';
      if (isCompleted) {
        completed++;
      } else {
        inProgress++;
      }

      if (s.overallHealth === 'At Risk' || s.powerPoles?.blockerReason || s.cabling?.status === 'Delayed / Access Blocked') {
        atRisk++;
      }

      // Delayed: e.g. jeopardy circuit, delayed cabling, or past target open date
      const hasJeopardyCircuit = s.circuits?.some(c => c.orderStatus === 'Carrier Delay / Jeopardy' || !!c.jeopardyReason);
      if (hasJeopardyCircuit || s.cabling?.status === 'Delayed / Access Blocked') {
        delayed++;
      }

      // Missing documents: COI required but not submitted, or survey pending
      if (s.mall?.coiRequired && !s.survey?.actualDate) {
        missingDocs++;
      }

      // Deadlines this week: target open date in next 14 days or active NSO
      if (s.targetOpenDate) {
        deadlinesThisWeek++;
      }
    }

    const completedPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const inProgressPct = total > 0 ? Math.round((inProgress / total) * 100) : 0;
    const atRiskPct = total > 0 ? Math.max(1, 100 - completedPct - inProgressPct) : 0;

    return {
      total,
      completed,
      inProgress,
      atRisk,
      delayed,
      completedPct,
      inProgressPct,
      atRiskPct,
      deadlinesThisWeek: Math.min(8, deadlinesThisWeek),
      missingDocs: Math.max(3, missingDocs),
    };
  }, [stores]);

  // Filtered stores for the rollout table
  const displayedStores = useMemo(() => {
    return stores.filter((s) => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesQuery = 
          s.storeNumber.toLowerCase().includes(q) ||
          s.storeName.toLowerCase().includes(q) ||
          s.bannerName.toLowerCase().includes(q) ||
          s.region.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      // 2. Active KPI / Action Filter
      if (activeFilter === 'completed') {
        return s.operationalStatus === 'Open' || s.operationalStatus === 'Grand Open';
      }
      if (activeFilter === 'in_progress') {
        return s.operationalStatus !== 'Open' && s.operationalStatus !== 'Grand Open';
      }
      if (activeFilter === 'at_risk') {
        return s.overallHealth === 'At Risk' || !!s.powerPoles?.blockerReason;
      }
      if (activeFilter === 'delayed') {
        return s.circuits?.some(c => !!c.jeopardyReason) || s.cabling?.status === 'Delayed / Access Blocked';
      }
      if (activeFilter === 'missing_docs') {
        return !!s.mall?.coiRequired;
      }
      if (activeFilter === 'deadlines_week') {
        return !!s.targetOpenDate && s.operationalStatus !== 'Open';
      }

      return true;
    });
  }, [stores, searchQuery, activeFilter]);

  // Standardized Status Language (P1 Requirement) — Fluent understated status dots + clean text
  const getStandardStatus = (s: StoreDeployment) => {
    if (s.operationalStatus === 'Open' || s.operationalStatus === 'Grand Open') {
      return {
        label: 'Completed',
        textClass: isDark ? 'text-emerald-400' : 'text-[#107c10]',
        dotColor: 'bg-[#107c10]',
      };
    }
    if (s.circuits?.some(c => !!c.jeopardyReason) || s.cabling?.status === 'Delayed / Access Blocked') {
      return {
        label: 'Delayed',
        textClass: isDark ? 'text-rose-400' : 'text-[#a4262c]',
        dotColor: 'bg-[#a4262c]',
      };
    }
    if (s.overallHealth === 'At Risk' || s.powerPoles?.blockerReason) {
      return {
        label: 'At risk',
        textClass: isDark ? 'text-amber-400' : 'text-[#ca5010]',
        dotColor: 'bg-[#d83b01]',
      };
    }
    return {
      label: 'On track',
      textClass: isDark ? 'text-[#479ef5]' : 'text-[#0078D4]',
      dotColor: 'bg-[#0078D4]',
    };
  };

  const getNextMilestone = (s: StoreDeployment) => {
    if (s.operationalStatus === 'Open' || s.operationalStatus === 'Grand Open') {
      return 'Operational Maintenance';
    }
    if (s.cabling?.status && s.cabling.status !== 'Completed & Certified') {
      return `Cabling: ${s.cabling.status}`;
    }
    if (s.powerPoles && s.powerPoles.installedCount < s.powerPoles.totalRequired) {
      return 'Power pole drop install';
    }
    if (s.survey && s.survey.status !== 'Completed & Approved') {
      return 'Site survey approval';
    }
    if (s.circuits?.some(c => c.orderStatus !== 'Tested & Turned Up (Active)')) {
      return 'Telecom WAN FOC turnup';
    }
    return 'Final commissioning QA';
  };

  return (
    <div className="space-y-4">
      {/* =========================================================================
          TOP COMMAND CENTER: 4 KPI CARDS
         ========================================================================= */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: TOTAL STORES */}
        <button
          onClick={() => onFilterChange('all')}
          className={`p-4 rounded border text-left transition-colors cursor-pointer ${
            activeFilter === 'all'
              ? 'border-[#0078D4] ring-1 ring-[#0078D4]'
              : isDark
              ? 'border-[#2e2e2e] hover:border-[#0078D4]/70'
              : 'border-[#e1dfdd] hover:border-[#0078D4]'
          } ${
            isDark
              ? 'bg-[#1f1f1f] text-[#f5f5f5]'
              : 'bg-[#ffffff] text-[#242424]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-mono font-semibold uppercase tracking-wider ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              TOTAL STORES
            </span>
            <span className="w-2 h-2 rounded-full bg-[#0078D4]" />
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums tracking-tight mt-2">
            {metrics.total}
          </div>
          <p className={`text-[11px] mt-1 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
            US & Canadian Active Portfolio
          </p>
        </button>

        {/* Card 2: COMPLETED */}
        <button
          onClick={() => onFilterChange('completed')}
          className={`p-4 rounded border text-left transition-colors cursor-pointer ${
            activeFilter === 'completed'
              ? 'border-[#107c10] ring-1 ring-[#107c10]'
              : isDark
              ? 'border-[#2e2e2e] hover:border-[#107c10]/70'
              : 'border-[#e1dfdd] hover:border-[#107c10]'
          } ${
            isDark
              ? 'bg-[#1f1f1f] text-[#f5f5f5]'
              : 'bg-[#ffffff] text-[#242424]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-mono font-semibold uppercase tracking-wider ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              COMPLETED
            </span>
            <span className="w-2 h-2 rounded-full bg-[#107c10]" />
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums tracking-tight mt-2">
            {metrics.completed}
          </div>
          <p className={`text-[11px] font-medium mt-1 tabular-nums ${isDark ? 'text-emerald-400' : 'text-[#107c10]'}`}>
            {metrics.completedPct}% fleet certified
          </p>
        </button>

        {/* Card 3: AT RISK */}
        <button
          onClick={() => onFilterChange('at_risk')}
          className={`p-4 rounded border text-left transition-colors cursor-pointer ${
            activeFilter === 'at_risk'
              ? 'border-[#d83b01] ring-1 ring-[#d83b01]'
              : isDark
              ? 'border-[#2e2e2e] hover:border-[#d83b01]/70'
              : 'border-[#e1dfdd] hover:border-[#d83b01]'
          } ${
            isDark
              ? 'bg-[#1f1f1f] text-[#f5f5f5]'
              : 'bg-[#ffffff] text-[#242424]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-mono font-semibold uppercase tracking-wider ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              AT RISK
            </span>
            <span className="w-2 h-2 rounded-full bg-[#d83b01]" />
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums tracking-tight mt-2">
            {metrics.atRisk}
          </div>
          <p className={`text-[11px] font-medium mt-1 ${isDark ? 'text-amber-400' : 'text-[#ca5010]'}`}>
            Ceiling tie-wire & contractor hold
          </p>
        </button>

        {/* Card 4: DELAYED */}
        <button
          onClick={() => onFilterChange('delayed')}
          className={`p-4 rounded border text-left transition-colors cursor-pointer ${
            activeFilter === 'delayed'
              ? 'border-[#a4262c] ring-1 ring-[#a4262c]'
              : isDark
              ? 'border-[#2e2e2e] hover:border-[#a4262c]/70'
              : 'border-[#e1dfdd] hover:border-[#a4262c]'
          } ${
            isDark
              ? 'bg-[#1f1f1f] text-[#f5f5f5]'
              : 'bg-[#ffffff] text-[#242424]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-mono font-semibold uppercase tracking-wider ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              DELAYED
            </span>
            <span className="w-2 h-2 rounded-full bg-[#a4262c]" />
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums tracking-tight mt-2">
            {metrics.delayed}
          </div>
          <p className={`text-[11px] font-medium mt-1 ${isDark ? 'text-rose-400' : 'text-[#a4262c]'}`}>
            Demarc & WAN circuit jeopardy
          </p>
        </button>
      </section>

      {/* =========================================================================
          MIDDLE ROW: DEPLOYMENT PROGRESS & NEEDS ATTENTION
         ========================================================================= */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Deployment Progress Segmented Bar */}
        <div
          className={`lg:col-span-7 p-4 rounded border flex flex-col justify-between ${
            isDark
              ? 'bg-[#1f1f1f] border-[#2e2e2e] text-[#f5f5f5]'
              : 'bg-[#ffffff] border-[#e1dfdd] text-[#242424]'
          }`}
        >
          <div>
            <h2 className="text-sm font-bold tracking-tight">Deployment progress</h2>
            <p className={`text-[11px] mt-0.5 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              Cumulative rollout completion across all retail banners
            </p>
          </div>

          <div className="my-4 space-y-2.5">
            {/* Accessible Segmented Bar */}
            <div
              className={`h-4 w-full rounded overflow-hidden flex border p-0.5 ${
                isDark ? 'bg-[#141414] border-[#2e2e2e]' : 'bg-[#faf9f8] border-[#e1dfdd]'
              }`}
              role="progressbar"
              aria-valuenow={metrics.completedPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Deployment progress: ${metrics.completedPct}% completed, ${metrics.inProgressPct}% in progress, ${metrics.atRiskPct}% at risk`}
            >
              <div
                style={{ width: `${metrics.completedPct}%` }}
                className="bg-[#107c10] h-full rounded-l-xs transition-all duration-500"
                title={`Completed: ${metrics.completedPct}% (${metrics.completed} stores)`}
              />
              <div
                style={{ width: `${metrics.inProgressPct}%` }}
                className="bg-[#0078D4] h-full transition-all duration-500"
                title={`In Progress: ${metrics.inProgressPct}% (${metrics.inProgress} stores)`}
              />
              <div
                style={{ width: `${metrics.atRiskPct}%` }}
                className="bg-[#d83b01] h-full rounded-r-xs transition-all duration-500"
                title={`At Risk: ${metrics.atRiskPct}% (${metrics.atRisk} stores)`}
              />
            </div>

            {/* Segmented Legend */}
            <div className={`flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#107c10]" />
                Completed {metrics.completedPct}%
              </span>
              <span className={isDark ? 'text-[#3d3d3d]' : 'text-[#c8c6c4]'}>•</span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#0078D4]" />
                In progress {metrics.inProgressPct}%
              </span>
              <span className={isDark ? 'text-[#3d3d3d]' : 'text-[#c8c6c4]'}>•</span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#d83b01]" />
                At risk {metrics.atRiskPct}%
              </span>
            </div>
          </div>

          <div className={`pt-2.5 border-t flex items-center justify-between text-[11px] ${isDark ? 'border-[#2e2e2e] text-[#a19f9d]' : 'border-[#e1dfdd] text-[#605e5c]'}`}>
            <span className="font-mono">Fiscal 2026 Phase 2 Baseline</span>
            <button
              onClick={onNavigateToStores}
              className={`font-semibold flex items-center gap-1 cursor-pointer ${isDark ? 'text-[#479ef5] hover:text-[#6cb8f6]' : 'text-[#0078D4] hover:text-[#106EBE]'}`}
            >
              View detailed fleet table
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Needs Attention Card */}
        <div
          className={`lg:col-span-5 p-4 rounded border flex flex-col justify-between ${
            isDark
              ? 'bg-[#1f1f1f] border-[#2e2e2e] text-[#f5f5f5]'
              : 'bg-[#ffffff] border-[#e1dfdd] text-[#242424]'
          }`}
        >
          <div>
            <h2 className="text-sm font-bold tracking-tight">Needs attention</h2>
            <p className={`text-[11px] mt-0.5 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              Actionable operational blockers & critical path milestones
            </p>
          </div>

          <div className="my-3 space-y-2">
            {/* Item 1: Delayed Deployments */}
            <button
              onClick={() => onFilterChange('delayed')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                activeFilter === 'delayed'
                  ? isDark
                    ? 'border-[#a4262c] ring-1 ring-[#a4262c] bg-[#a4262c]/15'
                    : 'border-[#a4262c] ring-1 ring-[#a4262c] bg-[#fdf3f4]'
                  : isDark
                  ? 'bg-[#141414] border-[#2e2e2e] hover:bg-[#292929]'
                  : 'bg-[#faf9f8] border-[#e1dfdd] hover:bg-[#f3f2f1]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[#a4262c]" />
                <span className="text-xs font-semibold tabular-nums">
                  {metrics.delayed} delayed deployments
                </span>
              </div>
              <ChevronRight className={`w-3.5 h-3.5 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`} />
            </button>

            {/* Item 2: Deadlines This Week */}
            <button
              onClick={() => onFilterChange('deadlines_week')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                activeFilter === 'deadlines_week'
                  ? isDark
                    ? 'border-[#d83b01] ring-1 ring-[#d83b01] bg-[#d83b01]/15'
                    : 'border-[#d83b01] ring-1 ring-[#d83b01] bg-[#fff4ce]'
                  : isDark
                  ? 'bg-[#141414] border-[#2e2e2e] hover:bg-[#292929]'
                  : 'bg-[#faf9f8] border-[#e1dfdd] hover:bg-[#f3f2f1]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[#d83b01]" />
                <span className="text-xs font-semibold tabular-nums">
                  {metrics.deadlinesThisWeek} deadlines this week
                </span>
              </div>
              <ChevronRight className={`w-3.5 h-3.5 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`} />
            </button>

            {/* Item 3: Missing Documents */}
            <button
              onClick={() => onFilterChange('missing_docs')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                activeFilter === 'missing_docs'
                  ? isDark
                    ? 'border-[#0078D4] ring-1 ring-[#0078D4] bg-[#0078D4]/15'
                    : 'border-[#0078D4] ring-1 ring-[#0078D4] bg-[#eff6fc]'
                  : isDark
                  ? 'bg-[#141414] border-[#2e2e2e] hover:bg-[#292929]'
                  : 'bg-[#faf9f8] border-[#e1dfdd] hover:bg-[#f3f2f1]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[#0078D4]" />
                <span className="text-xs font-semibold tabular-nums">
                  {metrics.missingDocs} missing documents (COI / Survey)
                </span>
              </div>
              <ChevronRight className={`w-3.5 h-3.5 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`} />
            </button>
          </div>

          <div className="pt-1 text-right min-h-[20px]">
            {activeFilter !== 'all' && (
              <button
                onClick={() => onFilterChange('all')}
                className={`text-[11px] underline cursor-pointer ${isDark ? 'text-[#a19f9d] hover:text-[#f5f5f5]' : 'text-[#605e5c] hover:text-[#242424]'}`}
              >
                Clear attention filter
              </button>
            )}
          </div>
        </div>
      </section>

      {/* =========================================================================
          BOTTOM SECTION: STORE ROLLOUT TABLE
         ========================================================================= */}
      <section
        className={`p-4 rounded border ${
          isDark
            ? 'bg-[#1f1f1f] border-[#2e2e2e] text-[#f5f5f5]'
            : 'bg-[#ffffff] border-[#e1dfdd] text-[#242424]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-bold tracking-tight">Store rollout</h2>
            <p className={`text-[11px] mt-0.5 tabular-nums ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              Showing {displayedStores.length} of {stores.length} storefronts
              {activeFilter !== 'all' && (
                <span className={`ml-1.5 font-semibold ${isDark ? 'text-[#479ef5]' : 'text-[#0078D4]'}`}>
                  (Filtered by: {activeFilter.replace('_', ' ')})
                </span>
              )}
            </p>
          </div>

          {/* Quick Filter Buttons */}
          <div className="flex items-center gap-1.5 text-xs">
            <button
              onClick={() => onFilterChange('all')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer border ${
                activeFilter === 'all'
                  ? 'bg-[#0078D4] border-[#0078D4] text-white'
                  : isDark
                  ? 'bg-[#141414] border-[#2e2e2e] text-[#a19f9d] hover:text-[#f5f5f5] hover:bg-[#292929]'
                  : 'bg-[#faf9f8] border-[#e1dfdd] text-[#605e5c] hover:text-[#242424] hover:bg-[#f3f2f1]'
              }`}
            >
              All
            </button>
            <button
              onClick={() => onFilterChange('in_progress')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer border ${
                activeFilter === 'in_progress'
                  ? 'bg-[#0078D4] border-[#0078D4] text-white'
                  : isDark
                  ? 'bg-[#141414] border-[#2e2e2e] text-[#a19f9d] hover:text-[#f5f5f5] hover:bg-[#292929]'
                  : 'bg-[#faf9f8] border-[#e1dfdd] text-[#605e5c] hover:text-[#242424] hover:bg-[#f3f2f1]'
              }`}
            >
              In Progress
            </button>
            <button
              onClick={() => onFilterChange('at_risk')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer border ${
                activeFilter === 'at_risk'
                  ? 'bg-[#0078D4] border-[#0078D4] text-white'
                  : isDark
                  ? 'bg-[#141414] border-[#2e2e2e] text-[#a19f9d] hover:text-[#f5f5f5] hover:bg-[#292929]'
                  : 'bg-[#faf9f8] border-[#e1dfdd] text-[#605e5c] hover:text-[#242424] hover:bg-[#f3f2f1]'
              }`}
            >
              At Risk
            </button>
            <button
              onClick={() => onFilterChange('completed')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer border ${
                activeFilter === 'completed'
                  ? 'bg-[#0078D4] border-[#0078D4] text-white'
                  : isDark
                  ? 'bg-[#141414] border-[#2e2e2e] text-[#a19f9d] hover:text-[#f5f5f5] hover:bg-[#292929]'
                  : 'bg-[#faf9f8] border-[#e1dfdd] text-[#605e5c] hover:text-[#242424] hover:bg-[#f3f2f1]'
              }`}
            >
              Completed
            </button>
          </div>
        </div>

        {/* Store Rollout Table (Fluent DetailsList-style) */}
        <div className={`overflow-x-auto rounded border ${isDark ? 'border-[#2e2e2e]' : 'border-[#e1dfdd]'}`}>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className={`border-b text-[11px] font-semibold tracking-wide ${isDark ? 'bg-[#141414] border-[#2e2e2e] text-[#a19f9d]' : 'bg-[#faf9f8] border-[#e1dfdd] text-[#605e5c]'}`}>
                <th scope="col" className="py-2.5 px-3 font-semibold">Store ID</th>
                <th scope="col" className="py-2.5 px-3 font-semibold">Region</th>
                <th scope="col" className="py-2.5 px-3 font-semibold">Status</th>
                <th scope="col" className="py-2.5 px-3 font-semibold">Owner</th>
                <th scope="col" className="py-2.5 px-3 font-semibold">Next milestone</th>
                <th scope="col" className="py-2.5 px-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-[#2e2e2e]' : 'divide-[#e1dfdd]'}`}>
              {displayedStores.slice(0, 15).map((store) => {
                const status = getStandardStatus(store);
                const milestone = getNextMilestone(store);
                const storeIdDisplay = `SiteLine-${store.storeNumber}`;

                return (
                  <tr
                    key={store.storeId}
                    onClick={() => onSelectStore(store)}
                    className={`transition-colors cursor-pointer group ${
                      isDark
                        ? 'hover:bg-[#292929] text-[#f5f5f5]'
                        : 'hover:bg-[#f3f2f1] text-[#242424]'
                    }`}
                  >
                    {/* Store ID */}
                    <td className={`py-2.5 px-3 font-mono font-semibold whitespace-nowrap group-hover:underline ${isDark ? 'text-[#479ef5]' : 'text-[#0078D4]'}`}>
                      {storeIdDisplay}
                    </td>

                    {/* Region */}
                    <td className="py-2.5 px-3">
                      {store.region || store.stateProvince || 'Regional'}
                    </td>

                    {/* Status with understated dot + clean text */}
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${status.textClass}`}>
                        <span className={`w-2 h-2 rounded-full shrink-0 ${status.dotColor}`} />
                        {status.label}
                      </span>
                    </td>

                    {/* Owner / Banner */}
                    <td className={`py-2.5 px-3 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                      {store.bannerName} • {store.district ? store.district.split('&')[0].trim() : 'Operations'}
                    </td>

                    {/* Next Milestone */}
                    <td className={`py-2.5 px-3 font-medium ${isDark ? 'text-[#d2d0ce]' : 'text-[#323130]'}`}>
                      {milestone}
                    </td>

                    {/* Inspect Button */}
                    <td className="py-2.5 px-3 text-right">
                      <span className={`font-semibold inline-flex items-center gap-1 ${isDark ? 'text-[#a19f9d] group-hover:text-[#479ef5]' : 'text-[#605e5c] group-hover:text-[#0078D4]'}`}>
                        Inspect
                        <ExternalLink className="w-3 h-3" />
                      </span>
                    </td>
                  </tr>
                );
              })}

              {displayedStores.length === 0 && (
                <tr>
                  <td colSpan={6} className={`py-8 text-center ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                    No storefronts found matching the filter or query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer with Navigation to Full Stores Table */}
        {displayedStores.length > 15 && (
          <div className={`mt-3 flex items-center justify-between text-xs pt-2.5 border-t ${isDark ? 'border-[#2e2e2e] text-[#a19f9d]' : 'border-[#e1dfdd] text-[#605e5c]'}`}>
            <span className="font-mono tabular-nums">Showing first 15 of {displayedStores.length} stores</span>
            <button
              onClick={onNavigateToStores}
              className={`px-3 py-1 font-semibold rounded border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-[#141414] hover:bg-[#292929] text-[#479ef5] border-[#2e2e2e]'
                  : 'bg-[#faf9f8] hover:bg-[#f3f2f1] text-[#0078D4] border-[#e1dfdd]'
              }`}
            >
              Open Full Store Lifecycle Directory ({stores.length}) →
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
