import type { 
  StoreDeployment, 
  CountryCode, 
  BrandCode, 
  OperationalStatus,
  HealthStatus
} from '../types/store';
import { 
  MapPin, 
  Zap, 
  Server, 
  Cable, 
  ExternalLink,
  Filter
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface StoreLifecycleTableProps {
  stores: StoreDeployment[];
  selectedStore: StoreDeployment | null;
  onSelectStore: (store: StoreDeployment) => void;
  countryFilter: 'ALL' | CountryCode;
  onCountryFilterChange: (c: 'ALL' | CountryCode) => void;
  selectedBanner: 'ALL' | BrandCode;
  onSelectBanner: (b: 'ALL' | BrandCode) => void;
}

export const StoreLifecycleTable: React.FC<StoreLifecycleTableProps> = ({
  stores,
  selectedStore,
  onSelectStore,
  countryFilter,
  onCountryFilterChange,
  selectedBanner,
  onSelectBanner,
}) => {
  const { isDark } = useTheme();
  const bannersList: { code: BrandCode; name: string }[] = [
    { code: 'BN', name: 'Bluenotes' },
    { code: 'CR', name: 'Charlotte Russe' },
    { code: 'UP', name: 'Urban Planet' },
    { code: 'R21', name: 'rue21' },
    { code: 'M', name: 'Mandee' },
    { code: 'SS', name: 'Suzy Shier' },
    { code: 'LC', name: 'Le Château' },
    { code: 'F21', name: 'Forever 21' },
    { code: 'UK', name: 'Urban Kids' },
    { code: 'W49', name: 'West 49' },
  ];

  const getHealthBadge = (health: HealthStatus) => {
    switch (health) {
      case 'On Track':
        return (
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-emerald-400' : 'text-[#107c10]'}`}>
            <span className="w-2 h-2 rounded-full bg-[#107c10]" />
            On Track
          </span>
        );
      case 'At Risk':
        return (
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-amber-400' : 'text-[#ca5010]'}`}>
            <span className="w-2 h-2 rounded-full bg-[#d83b01]" />
            At Risk
          </span>
        );
      case 'Critical Blocker':
        return (
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-rose-400' : 'text-[#a4262c]'}`}>
            <span className="w-2 h-2 rounded-full bg-[#a4262c]" />
            Critical Blocker
          </span>
        );
      case 'Complete':
        return (
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-[#479ef5]' : 'text-[#0078D4]'}`}>
            <span className="w-2 h-2 rounded-full bg-[#0078D4]" />
            Complete
          </span>
        );
    }
  };

  const getStageBadge = (status: OperationalStatus) => {
    return (
      <span className={`text-xs font-medium px-2 py-0.5 rounded border ${
        isDark
          ? 'bg-[#292929] text-[#d2d0ce] border-[#3d3d3d]'
          : 'bg-[#f3f2f1] text-[#323130] border-[#e1dfdd]'
      }`}>
        {status}
      </span>
    );
  };

  return (
    <div className={`border rounded overflow-hidden ${isDark ? 'bg-[#1f1f1f] border-[#2e2e2e] text-[#f5f5f5]' : 'bg-[#ffffff] border-[#e1dfdd] text-[#242424]'}`}>
      
      {/* Control Bar: Filters & Counters */}
      <div className={`p-3 border-b flex flex-wrap items-center justify-between gap-3 ${isDark ? 'bg-[#141414] border-[#2e2e2e]' : 'bg-[#faf9f8] border-[#e1dfdd]'}`}>
        
        {/* Country Filter Group */}
        <div className="flex items-center gap-2">
          <span className={`text-xs flex items-center gap-1 font-medium ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
            <Filter className="w-3.5 h-3.5" /> Fleet:
          </span>
          <div className={`flex p-0.5 rounded border text-xs ${isDark ? 'bg-[#1f1f1f] border-[#2e2e2e]' : 'bg-[#ffffff] border-[#e1dfdd]'}`}>
            <button
              onClick={() => onCountryFilterChange('ALL')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer ${
                countryFilter === 'ALL'
                  ? 'bg-[#0078D4] text-white'
                  : isDark ? 'text-[#a19f9d] hover:text-[#f5f5f5]' : 'text-[#605e5c] hover:text-[#242424]'
              }`}
            >
              All ({stores.length})
            </button>
            <button
              onClick={() => onCountryFilterChange('CA')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
                countryFilter === 'CA'
                  ? 'bg-[#0078D4] text-white'
                  : isDark ? 'text-[#a19f9d] hover:text-[#f5f5f5]' : 'text-[#605e5c] hover:text-[#242424]'
              }`}
            >
              🇨🇦 Canada (6xxx)
            </button>
            <button
              onClick={() => onCountryFilterChange('US')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
                countryFilter === 'US'
                  ? 'bg-[#0078D4] text-white'
                  : isDark ? 'text-[#a19f9d] hover:text-[#f5f5f5]' : 'text-[#605e5c] hover:text-[#242424]'
              }`}
            >
              🇺🇸 USA (6000s)
            </button>
          </div>
        </div>

        {/* Banner Filter Dropdown */}
        <div className="flex items-center gap-2 text-xs">
          <span className={`font-medium ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>Banner:</span>
          <select
            value={selectedBanner}
            onChange={(e) => onSelectBanner(e.target.value as 'ALL' | BrandCode)}
            className={`border rounded px-2.5 py-1 text-xs focus:border-[#0078D4] focus:outline-none cursor-pointer ${
              isDark
                ? 'bg-[#1f1f1f] border-[#2e2e2e] text-[#f5f5f5]'
                : 'bg-[#ffffff] border-[#e1dfdd] text-[#242424]'
            }`}
          >
            <option value="ALL">All Banners</option>
            {bannersList.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </div>

      </div>

      {/* Stores Table (Fluent DetailsList-style) */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className={`border-b text-[11px] font-semibold tracking-wide ${
              isDark ? 'border-[#2e2e2e] bg-[#141414] text-[#a19f9d]' : 'border-[#e1dfdd] bg-[#faf9f8] text-[#605e5c]'
            }`}>
              <th className="py-2.5 px-3">Store & Banner</th>
              <th className="py-2.5 px-3">Mall Property / Location</th>
              <th className="py-2.5 px-3">Project Type</th>
              <th className="py-2.5 px-3">Deployment Stage</th>
              <th className="py-2.5 px-3">Health Status</th>
              <th className="py-2.5 px-3">Infrastructure Specs</th>
              <th className="py-2.5 px-3">Target Open</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={`divide-y text-xs ${isDark ? 'divide-[#2e2e2e]' : 'divide-[#e1dfdd]'}`}>
            {stores.length === 0 ? (
              <tr>
                <td colSpan={8} className={`py-12 text-center ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                  No stores match the active filter criteria.
                </td>
              </tr>
            ) : (
              stores.map((store) => {
                const isSelected = selectedStore?.storeId === store.storeId;
                return (
                  <tr
                    key={store.storeId}
                    onClick={() => onSelectStore(store)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? isDark
                          ? 'bg-[#0078D4]/15 hover:bg-[#0078D4]/20'
                          : 'bg-[#eff6fc] hover:bg-[#deecf9]'
                        : isDark
                        ? 'hover:bg-[#292929]'
                        : 'hover:bg-[#f3f2f1]'
                    }`}
                  >
                    {/* Store # & Banner */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className={`font-mono font-bold text-sm ${isDark ? 'text-[#f5f5f5]' : 'text-[#242424]'}`}>
                          #{store.storeNumber}
                        </span>
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                          isDark ? 'bg-[#292929] text-[#479ef5] border-[#3d3d3d]' : 'bg-[#f3f2f1] text-[#0078D4] border-[#e1dfdd]'
                        }`}>
                          {store.bannerCode}
                        </span>
                        <span className={`text-[10px] ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                          {store.countryCode === 'CA' ? '🇨🇦' : '🇺🇸'}
                        </span>
                      </div>
                      <div className={`font-medium mt-0.5 ${isDark ? 'text-[#d2d0ce]' : 'text-[#323130]'}`}>
                        {store.storeName}
                      </div>
                    </td>

                    {/* Mall Property & Location */}
                    <td className="py-3 px-4">
                      <div className={`font-medium ${isDark ? 'text-[#f5f5f5]' : 'text-[#242424]'}`}>
                        {store.mall ? store.mall.propertyName : 'Street / Strip Plaza'}
                      </div>
                      <div className={`text-[11px] flex items-center gap-1 mt-0.5 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                        <MapPin className="w-3 h-3 opacity-75" />
                        {store.city}, {store.stateProvince}
                      </div>
                      {store.mall?.unionLaborRequired && (
                        <div className={`text-[10px] font-medium flex items-center gap-1 mt-0.5 ${isDark ? 'text-amber-400' : 'text-[#ca5010]'}`}>
                          Alert: Union Labor Mandated
                        </div>
                      )}
                    </td>

                    {/* Project Type */}
                    <td className="py-3 px-4">
                      <span className={`font-medium ${isDark ? 'text-[#d2d0ce]' : 'text-[#323130]'}`}>
                        {store.projectType}
                      </span>
                      <div className={`text-[11px] ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                        {store.salesSqft?.toLocaleString()} sq ft sales
                      </div>
                    </td>

                    {/* Stage */}
                    <td className="py-3 px-4">
                      {getStageBadge(store.operationalStatus)}
                      <div className={`text-[10px] mt-1 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
                        POS: {store.posStagingStatus} ({store.posTerminalCount} lanes)
                      </div>
                    </td>

                    {/* Health Status */}
                    <td className="py-3 px-4">
                      {getHealthBadge(store.overallHealth)}
                    </td>

                    {/* Technical Infrastructure Snapshot */}
                    <td className="py-3 px-4">
                      <div className="flex flex-col gap-1 text-[11px]">
                        {/* Power Poles */}
                        {store.powerPoles && (
                          <div className="flex items-center gap-1.5">
                            <Zap className={`w-3 h-3 ${isDark ? 'text-amber-400' : 'text-[#d83b01]'}`} />
                            <span className={isDark ? 'text-[#d2d0ce]' : 'text-[#323130]'}>
                              Wiremold 25DTP-4: <strong>{store.powerPoles.installedCount}/{store.powerPoles.totalRequired}</strong>
                            </span>
                          </div>
                        )}
                        {/* Cabling */}
                        {store.cabling && (
                          <div className="flex items-center gap-1.5">
                            <Cable className={`w-3 h-3 ${isDark ? 'text-[#479ef5]' : 'text-[#0078D4]'}`} />
                            <span className={isDark ? 'text-[#d2d0ce]' : 'text-[#323130]'}>
                              Cat6 Drops: <strong>{store.cabling.totalDataDrops}</strong> (
                              {store.cabling.flukeCertified ? (
                                <span className={`font-semibold ${isDark ? 'text-emerald-400' : 'text-[#107c10]'}`}>Fluke Pass</span>
                              ) : (
                                <span className={isDark ? 'text-amber-400' : 'text-[#ca5010]'}>Pending Cert</span>
                              )}
                              )
                            </span>
                          </div>
                        )}
                        {/* Circuits */}
                        {store.circuits && store.circuits.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <Server className={`w-3 h-3 ${isDark ? 'text-emerald-400' : 'text-[#107c10]'}`} />
                            <span className={isDark ? 'text-[#d2d0ce]' : 'text-[#323130]'}>
                              WAN: <strong>{store.circuits.length} Circuits</strong> (
                              {store.circuits[0].orderStatus.includes('Turned Up') ? (
                                <span className={`font-semibold ${isDark ? 'text-emerald-400' : 'text-[#107c10]'}`}>Active</span>
                              ) : (
                                <span className={isDark ? 'text-[#479ef5]' : 'text-[#0078D4]'}>FOC Confirmed</span>
                              )}
                              )
                            </span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Target Open */}
                    <td className="py-3 px-4">
                      <div className={`font-mono font-medium ${isDark ? 'text-[#f5f5f5]' : 'text-[#242424]'}`}>
                        {store.targetOpenDate || store.openingDate}
                      </div>
                      {store.targetOpenDate && (
                        <div className={`text-[10px] font-medium ${isDark ? 'text-[#479ef5]' : 'text-[#0078D4]'}`}>
                          Scheduled Turn-over
                        </div>
                      )}
                    </td>

                    {/* Action Button */}
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectStore(store);
                        }}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          isDark
                            ? 'bg-[#292929] hover:bg-[#333333] text-[#f5f5f5] border-[#3d3d3d]'
                            : 'bg-[#ffffff] hover:bg-[#f3f2f1] text-[#242424] border-[#e1dfdd]'
                        }`}
                      >
                        <span>Details</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </td>

                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Info */}
      <div className={`p-3 border-t flex items-center justify-between text-xs ${
        isDark ? 'bg-[#141414] border-[#2e2e2e] text-[#a19f9d]' : 'bg-[#faf9f8] border-[#e1dfdd] text-[#605e5c]'
      }`}>
        <div>
          Showing <strong className={isDark ? 'text-[#ffffff]' : 'text-[#242424]'}>{stores.length}</strong> storefronts
        </div>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#107c10]" /> On Track
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#d83b01]" /> At Risk
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#a4262c]" /> Critical Blocker
          </span>
        </div>
      </div>

    </div>
  );
};
