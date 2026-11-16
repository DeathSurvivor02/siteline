import React from 'react';
import {
  LayoutDashboard,
  Store,
  Radio,
  FileBarChart2,
  UploadCloud,
  Settings,
  Sun,
  Moon,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export type NavView = 'dashboard' | 'stores' | 'telecom' | 'reports' | 'imports' | 'settings';

interface SidebarProps {
  activeView: NavView;
  onViewChange: (view: NavView) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  dataStatus: {
    source: 'live' | 'cached' | 'demo' | 'error';
    storeCount: number;
    lastSyncTime: string;
    isRefreshing: boolean;
  };
  onRefreshData: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onViewChange,
  isCollapsed,
  onToggleCollapse,
  dataStatus,
  onRefreshData,
}) => {
  const { isDark, toggleTheme } = useTheme();

  const navItems: { id: NavView; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'stores', label: 'Stores', icon: Store },
    { id: 'telecom', label: 'Telecom', icon: Radio },
    { id: 'reports', label: 'Reports', icon: FileBarChart2 },
    { id: 'imports', label: 'Imports', icon: UploadCloud },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside
      className={`relative flex flex-col justify-between shrink-0 transition-all duration-200 border-r ${
        isCollapsed ? 'w-16' : 'w-60'
      } ${
        isDark
          ? 'bg-[#141414] border-[#2e2e2e] text-[#f5f5f5]'
          : 'bg-[#faf9f8] border-[#e1dfdd] text-[#242424]'
      }`}
    >
      {/* Brand Header */}
      <div className={`px-4 py-4 border-b flex items-center justify-between ${isDark ? 'border-[#2e2e2e]' : 'border-[#e1dfdd]'}`}>
        {!isCollapsed ? (
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-xs bg-[#0078D4]" />
              <h1 className="text-base font-bold tracking-tight font-sans">
                YM INC.
              </h1>
            </div>
            <p className={`text-[10px] tracking-[0.18em] font-mono font-semibold uppercase mt-0.5 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              SITELINE OPS
            </p>
          </div>
        ) : (
          <div className="mx-auto text-center">
            <span className="text-sm font-bold tracking-tighter font-mono text-[#0078D4]">YM</span>
          </div>
        )}

        {/* Collapse toggle button */}
        <button
          onClick={onToggleCollapse}
          className={`hidden lg:flex p-1 rounded transition-colors cursor-pointer ${
            isDark
              ? 'text-[#a19f9d] hover:text-[#f5f5f5] hover:bg-[#292929]'
              : 'text-[#605e5c] hover:text-[#242424] hover:bg-[#edebe9]'
          }`}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Navigation Items */}
      <nav className="flex-1 px-2 py-3 space-y-0.5" aria-label="Main Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onViewChange(item.id)}
              className={`relative w-full flex items-center gap-3 px-3 py-2 rounded text-xs transition-colors cursor-pointer ${
                isActive
                  ? isDark
                    ? 'bg-[#292929] text-[#ffffff] font-semibold'
                    : 'bg-[#ffffff] text-[#242424] font-semibold shadow-2xs border border-[#e1dfdd]'
                  : isDark
                  ? 'border border-transparent text-[#a19f9d] font-medium hover:text-[#f5f5f5] hover:bg-[#1f1f1f]'
                  : 'border border-transparent text-[#605e5c] font-medium hover:text-[#242424] hover:bg-[#f3f2f1]'
              }`}
              title={isCollapsed ? item.label : undefined}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-xs bg-[#0078D4]"
                />
              )}
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive
                    ? isDark
                      ? 'text-[#479ef5]'
                      : 'text-[#0078D4]'
                    : ''
                }`}
              />
              {!isCollapsed && <span>{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* System Status & Theme Controls Footer */}
      <div className={`p-3 border-t space-y-2 ${isDark ? 'border-[#2e2e2e]' : 'border-[#e1dfdd]'}`}>
        {/* Truthful System State Indicator (P0 Requirement) */}
        {!isCollapsed ? (
          <div
            className={`p-2.5 rounded border text-xs space-y-1.5 ${
              isDark
                ? 'bg-[#1f1f1f] border-[#2e2e2e]'
                : 'bg-[#ffffff] border-[#e1dfdd]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-medium">
                <span
                  className={`w-2 h-2 rounded-full ${
                    dataStatus.source === 'live'
                      ? 'bg-[#107c10]'
                      : dataStatus.source === 'cached'
                      ? 'bg-[#d83b01]'
                      : 'bg-[#a4262c]'
                  }`}
                />
                <span className="font-semibold text-[11px]">
                  {dataStatus.source === 'live'
                    ? 'Neon PostgreSQL'
                    : dataStatus.source === 'cached'
                    ? 'Cached Snapshot'
                    : 'Demo / Offline'}
                </span>
              </div>
              <button
                onClick={onRefreshData}
                disabled={dataStatus.isRefreshing}
                className={`disabled:opacity-50 transition-colors p-1 rounded cursor-pointer ${
                  isDark ? 'text-[#a19f9d] hover:text-[#479ef5]' : 'text-[#605e5c] hover:text-[#0078D4]'
                }`}
                title="Sync latest store fleet data"
                aria-label="Sync latest store fleet data"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${dataStatus.isRefreshing ? 'animate-spin text-[#0078D4]' : ''}`}
                />
              </button>
            </div>
            <div className={`text-[10px] font-mono flex items-center justify-between tabular-nums ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              <span>{dataStatus.storeCount} stores</span>
              <span>{dataStatus.lastSyncTime}</span>
            </div>
          </div>
        ) : (
          <div className="flex justify-center py-1">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                dataStatus.source === 'live' ? 'bg-[#107c10]' : 'bg-[#d83b01]'
              }`}
              title={`${dataStatus.source.toUpperCase()}: ${dataStatus.storeCount} stores`}
            />
          </div>
        )}

        {/* Theme Toggle Button (Light/Dark Mode) */}
        <button
          onClick={toggleTheme}
          className={`w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded text-xs font-semibold border transition-colors cursor-pointer ${
            isDark
              ? 'bg-[#1f1f1f] border-[#2e2e2e] text-[#f5f5f5] hover:bg-[#292929]'
              : 'bg-[#ffffff] border-[#e1dfdd] text-[#242424] hover:bg-[#f3f2f1]'
          }`}
          title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          aria-label="Toggle visual theme"
        >
          {isDark ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              {!isCollapsed && <span>Light Theme</span>}
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-[#0078D4]" />
              {!isCollapsed && <span>Dark Theme</span>}
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
