import React, { useEffect, useRef } from 'react';
import { Search, UploadCloud, ShieldAlert } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { NavView } from './Sidebar';

interface HeaderProps {
  activeView: NavView;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenImporter: () => void;
  onOpenCompliance: () => void;
  totalStoreCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  searchQuery,
  onSearchChange,
  onOpenImporter,
  onOpenCompliance,
}) => {
  const { isDark } = useTheme();
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut: Pressing "/" anywhere automatically focuses the search bar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== searchInputRef.current) {
        // Prevent typing '/' into the search input immediately
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const getViewHeader = () => {
    switch (activeView) {
      case 'dashboard':
        return {
          title: 'Deployment overview',
          subtitle: 'Portfolio health and upcoming actions',
        };
      case 'stores':
        return {
          title: 'Store Lifecycle Fleet',
          subtitle: 'Complete NSO, Remodel, Power Poles & Cabling status tracking',
        };
      case 'telecom':
        return {
          title: 'Telecom WAN Infrastructure',
          subtitle: 'Dual WAN circuits, FOC confirmations, carrier jeopardy & demarc extensions',
        };
      case 'reports':
        return {
          title: 'Operational Reporting',
          subtitle: 'Weekly installation progress, milestone velocity & fiscal calendar',
        };
      case 'imports':
        return {
          title: 'Data Ingestion & Imports',
          subtitle: 'Import store rosters, surveys and telecom specifications with validation',
        };
      case 'settings':
        return {
          title: 'Platform Settings',
          subtitle: 'Database connection parameters, theme preferences & status dictionaries',
        };
    }
  };

  const headerInfo = getViewHeader();

  return (
    <header
      className={`border-b sticky top-0 z-30 transition-colors ${
        isDark
          ? 'bg-[#1f1f1f] border-[#2e2e2e] text-[#f5f5f5]'
          : 'bg-[#ffffff] border-[#e1dfdd] text-[#242424]'
      }`}
    >
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Left Title & Subtitle */}
          <div>
            <h1 className="text-lg font-bold tracking-tight font-sans">
              {headerInfo.title}
            </h1>
            <p className={`text-[11px] ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
              {headerInfo.subtitle}
            </p>
          </div>

          {/* Right Area: Search input with '/' shortcut and quick action buttons */}
          <div className="flex items-center gap-2">
            {/* Search Input */}
            <div className="relative w-56 md:w-72">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`} />
              <input
                ref={searchInputRef}
                id="siteline-store-search"
                name="storeSearch"
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search stores, banners, cities..."
                aria-label="Search stores"
                className={`w-full rounded pl-8 pr-8 py-1.5 text-xs transition-colors outline-none border ${
                  isDark
                    ? 'bg-[#141414] border-[#2e2e2e] text-[#f5f5f5] placeholder-[#a19f9d] focus:border-[#0078D4]'
                    : 'bg-[#faf9f8] border-[#e1dfdd] text-[#242424] placeholder-[#605e5c] focus:border-[#0078D4] focus:bg-[#ffffff]'
                }`}
              />
              {searchQuery ? (
                <button
                  onClick={() => onSearchChange('')}
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-xs cursor-pointer ${
                    isDark ? 'text-[#a19f9d] hover:text-[#f5f5f5]' : 'text-[#605e5c] hover:text-[#242424]'
                  }`}
                  title="Clear search"
                  aria-label="Clear search"
                >
                  ✕
                </button>
              ) : (
                <kbd className={`absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono px-1.5 py-0.5 rounded border pointer-events-none ${
                  isDark ? 'text-[#a19f9d] bg-[#292929] border-[#3d3d3d]' : 'text-[#605e5c] bg-[#f3f2f1] border-[#e1dfdd]'
                }`}>
                  /
                </kbd>
              )}
            </div>

            {/* Quick Action: Mall Landlord Rules */}
            <button
              onClick={onOpenCompliance}
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-[#292929] border-[#3d3d3d] text-[#f5f5f5] hover:bg-[#333333]'
                  : 'bg-[#ffffff] border-[#e1dfdd] text-[#242424] hover:bg-[#f3f2f1]'
              }`}
              title="Mall Landlord Compliance & Badging Rules"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#d83b01]" />
              <span>Mall Rules</span>
            </button>

            {/* Quick Action: Import Roster */}
            <button
              onClick={onOpenImporter}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0078D4] hover:bg-[#106EBE] border border-[#0078D4] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
