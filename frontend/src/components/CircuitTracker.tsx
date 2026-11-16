import type { StoreDeployment } from '../types/store';
import { Radio, Clock, ShieldCheck } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface CircuitTrackerProps {
  stores: StoreDeployment[];
  onSelectStore: (store: StoreDeployment) => void;
}

export const CircuitTracker: React.FC<CircuitTrackerProps> = ({ stores, onSelectStore }) => {
  const { isDark } = useTheme();
  // Flatten all circuits with store reference
  const allCircuits = stores.flatMap((store) =>
    store.circuits.map((circuit) => ({
      ...circuit,
      storeNumber: store.storeNumber,
      storeName: store.storeName,
      bannerCode: store.bannerCode,
      countryCode: store.countryCode,
      city: store.city,
      stateProvince: store.stateProvince,
      parentStore: store,
    }))
  );

  const getStatusBadge = (status: string) => {
    if (status.includes('Active') || status.includes('Turned Up')) {
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-emerald-400' : 'text-[#107c10]'}`}>
          <span className="w-2 h-2 rounded-full bg-[#107c10]" />
          Turned Up (Active)
        </span>
      );
    }
    if (status.includes('FOC Confirmed')) {
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-[#479ef5]' : 'text-[#0078D4]'}`}>
          <span className="w-2 h-2 rounded-full bg-[#0078D4]" />
          FOC Confirmed
        </span>
      );
    }
    if (status.includes('Jeopardy') || status.includes('Delay')) {
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-rose-400' : 'text-[#a4262c]'}`}>
          <span className="w-2 h-2 rounded-full bg-[#a4262c]" />
          Carrier Jeopardy
        </span>
      );
    }
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-amber-400' : 'text-[#ca5010]'}`}>
        <span className="w-2 h-2 rounded-full bg-[#d83b01]" />
        {status}
      </span>
    );
  };

  return (
    <div className={`border rounded overflow-hidden ${isDark ? 'bg-[#1f1f1f] border-[#2e2e2e] text-[#f5f5f5]' : 'bg-[#ffffff] border-[#e1dfdd] text-[#242424]'}`}>
      {/* Top Banner */}
      <div className={`p-3.5 border-b flex items-center justify-between gap-4 ${isDark ? 'bg-[#141414] border-[#2e2e2e]' : 'bg-[#faf9f8] border-[#e1dfdd]'}`}>
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Radio className={`w-4 h-4 ${isDark ? 'text-[#479ef5]' : 'text-[#0078D4]'}`} />
            Dual-WAN Telecom Circuit & Demarc Readiness Matrix
          </h3>
          <p className={`text-[11px] mt-0.5 ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>
            Tracking Primary DIA Fiber, Secondary LTE Failover, Carrier FOC dates, and Demarc extensions.
          </p>
        </div>
        <div className={`text-xs font-mono font-medium px-3 py-1.5 rounded border tabular-nums shrink-0 ${
          isDark ? 'bg-[#1f1f1f] border-[#2e2e2e] text-[#d2d0ce]' : 'bg-[#ffffff] border-[#e1dfdd] text-[#323130]'
        }`}>
          Total Circuits: <strong className={isDark ? 'text-[#ffffff]' : 'text-[#242424]'}>{allCircuits.length}</strong>
        </div>
      </div>

      {/* Circuits Table (Fluent DetailsList-style) */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className={`border-b text-[11px] font-semibold tracking-wide ${
              isDark ? 'border-[#2e2e2e] bg-[#141414] text-[#a19f9d]' : 'border-[#e1dfdd] bg-[#faf9f8] text-[#605e5c]'
            }`}>
              <th className="py-2.5 px-3">Store Location</th>
              <th className="py-2.5 px-3">Circuit Role</th>
              <th className="py-2.5 px-3">Carrier & Service</th>
              <th className="py-2.5 px-3">Bandwidth</th>
              <th className="py-2.5 px-3">Order / Turn-Up Status</th>
              <th className="py-2.5 px-3">Demarc Extension</th>
              <th className="py-2.5 px-3">Key Dates</th>
              <th className="py-2.5 px-3">Jeopardy / Notes</th>
            </tr>
          </thead>
          <tbody className={`divide-y text-xs ${isDark ? 'divide-[#2e2e2e]' : 'divide-[#e1dfdd]'}`}>
            {allCircuits.map((circuit, idx) => (
              <tr
                key={idx}
                onClick={() => onSelectStore(circuit.parentStore)}
                className={`cursor-pointer transition-colors ${isDark ? 'hover:bg-[#292929]' : 'hover:bg-[#f3f2f1]'}`}
              >
                <td className="py-3 px-4">
                  <div className="flex items-center gap-1.5">
                    <span className={`font-mono font-bold ${isDark ? 'text-[#f5f5f5]' : 'text-[#242424]'}`}>#{circuit.storeNumber}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold border ${
                      isDark ? 'bg-[#292929] text-[#479ef5] border-[#3d3d3d]' : 'bg-[#f3f2f1] text-[#0078D4] border-[#e1dfdd]'
                    }`}>
                      {circuit.bannerCode}
                    </span>
                    <span className="text-xs">{circuit.countryCode === 'CA' ? '🇨🇦' : '🇺🇸'}</span>
                  </div>
                  <div className={`font-medium mt-0.5 ${isDark ? 'text-[#d2d0ce]' : 'text-[#323130]'}`}>{circuit.storeName}</div>
                  <div className={`text-[11px] ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>{circuit.city}, {circuit.stateProvince}</div>
                </td>

                <td className="py-3 px-4">
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                      circuit.role === 'Primary WAN'
                        ? isDark
                          ? 'bg-[#0078D4]/15 text-[#479ef5] border-[#0078D4]/30'
                          : 'bg-[#eff6fc] text-[#0078D4] border-[#c7e0f4]'
                        : isDark
                        ? 'bg-[#292929] text-[#d2d0ce] border-[#3d3d3d]'
                        : 'bg-[#f3f2f1] text-[#323130] border-[#e1dfdd]'
                    }`}
                  >
                    {circuit.role}
                  </span>
                </td>

                <td className="py-3 px-4">
                  <div className={`font-semibold ${isDark ? 'text-[#f5f5f5]' : 'text-[#242424]'}`}>{circuit.carrierName}</div>
                  <div className={`text-[11px] ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>{circuit.serviceType}</div>
                </td>

                <td className={`py-3 px-4 font-mono ${isDark ? 'text-[#d2d0ce]' : 'text-[#323130]'}`}>
                  <span className={`font-bold ${isDark ? 'text-emerald-400' : 'text-[#107c10]'}`}>{circuit.bandwidthDownMbps}</span> ↓ /{' '}
                  <span className={`font-bold ${isDark ? 'text-[#479ef5]' : 'text-[#0078D4]'}`}>{circuit.bandwidthUpMbps}</span> ↑ Mbps
                </td>

                <td className="py-3 px-4">{getStatusBadge(circuit.orderStatus)}</td>

                <td className="py-3 px-4">
                  {circuit.demarcExtended ? (
                    <span className={`inline-flex items-center gap-1 text-xs font-medium ${isDark ? 'text-emerald-400' : 'text-[#107c10]'}`}>
                      <ShieldCheck className="w-3.5 h-3.5" /> Completed
                    </span>
                  ) : (
                    <span className={`inline-flex items-center gap-1 text-xs font-medium ${isDark ? 'text-amber-400' : 'text-[#ca5010]'}`}>
                      <Clock className="w-3.5 h-3.5" /> Required
                    </span>
                  )}
                </td>

                <td className="py-3 px-4 font-mono text-xs">
                  {circuit.focDate && (
                    <div className={isDark ? 'text-[#d2d0ce]' : 'text-[#323130]'}>
                      <span className={`text-[10px] ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>FOC: </span>{circuit.focDate}
                    </div>
                  )}
                  {circuit.turnupDate && (
                    <div className={isDark ? 'text-emerald-400' : 'text-[#107c10]'}>
                      <span className={`text-[10px] ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>Turn-up: </span>{circuit.turnupDate}
                    </div>
                  )}
                </td>

                <td className="py-3 px-4">
                  {circuit.jeopardyReason ? (
                    <span className={`font-medium text-xs flex items-center gap-1 ${isDark ? 'text-rose-400' : 'text-[#a4262c]'}`}>
                      Alert: {circuit.jeopardyReason}
                    </span>
                  ) : (
                    <span className={`text-xs ${isDark ? 'text-[#a19f9d]' : 'text-[#605e5c]'}`}>—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
