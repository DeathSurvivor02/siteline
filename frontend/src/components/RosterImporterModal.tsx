import React, { useState, useRef, type DragEvent } from 'react';
import { 
  X, 
  UploadCloud, 
  FileSpreadsheet, 
  CheckCircle, 
  AlertCircle, 
  AlertTriangle,
  ArrowRight,
  RefreshCw
} from 'lucide-react';
import type { StoreDeployment } from '../types/store';
import { useTheme } from '../context/ThemeContext';

interface RosterImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess?: (newStores: Partial<StoreDeployment>[]) => void;
  existingStores?: StoreDeployment[];
}

interface ParsedRowResult {
  store: Partial<StoreDeployment>;
  isValid: boolean;
  isDuplicate: boolean;
  errors: string[];
}

export const RosterImporterModal: React.FC<RosterImporterModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
  existingStores = [],
}) => {
  const { isDark } = useTheme();
  const [fileName, setFileName] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [parsedResults, setParsedResults] = useState<ParsedRowResult[]>([]);
  const [previewMode, setPreviewMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const existingStoreNumbers = new Set(existingStores.map(s => s.storeNumber.trim()));

  const processFile = (file: File) => {
    setErrorMessage(null);
    setIsProcessing(true);
    setFileName(file.name);
    setParsedResults([]);
    setPreviewMode(false);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);

        if (lines.length < 2) {
          setErrorMessage('File must contain a header row and at least one store record.');
          setIsProcessing(false);
          return;
        }

        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        const idxNumber = headers.indexOf('store_number');
        const idxBanner = headers.indexOf('banner_code');
        const idxName = headers.indexOf('store_name');
        const idxMall = headers.indexOf('mall_code');
        const idxCity = headers.indexOf('city');
        const idxState = headers.indexOf('state_province');
        const idxCountry = headers.indexOf('country_code');
        const idxGross = headers.indexOf('gross_sqft');
        const idxSales = headers.indexOf('sales_sqft');
        const idxStatus = headers.indexOf('operational_status');
        const idxHealth = headers.indexOf('overall_health');
        const idxTargetOpen = headers.indexOf('target_open_date');

        if (idxNumber === -1 || idxBanner === -1 || idxName === -1) {
          setErrorMessage('Invalid schema: Missing required columns (store_number, banner_code, store_name).');
          setIsProcessing(false);
          return;
        }

        const results: ParsedRowResult[] = [];

        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
          if (cols.length < 3) continue;

          const storeNumber = cols[idxNumber];
          const bannerCode = cols[idxBanner]?.toUpperCase() as any;
          const storeName = cols[idxName];
          const rowErrors: string[] = [];

          if (!storeNumber) rowErrors.push('Missing Store Number');
          if (!bannerCode) rowErrors.push('Missing Banner Code');
          if (!storeName) rowErrors.push('Missing Store Name');

          const isDuplicate = existingStoreNumbers.has(storeNumber);
          if (isDuplicate) {
            rowErrors.push('Duplicate store # in existing fleet');
          }

          const storeRecord: Partial<StoreDeployment> = {
            storeId: 8000 + i,
            storeNumber,
            bannerCode,
            bannerName: bannerCode,
            storeName,
            city: idxCity >= 0 ? cols[idxCity] : 'Toronto',
            stateProvince: idxState >= 0 ? cols[idxState] : 'ON',
            countryCode: (idxCountry >= 0 ? cols[idxCountry].toUpperCase() : 'CA') as any,
            grossSqft: idxGross >= 0 ? parseInt(cols[idxGross], 10) || 7500 : 7500,
            salesSqft: idxSales >= 0 ? parseInt(cols[idxSales], 10) || 6000 : 6000,
            operationalStatus: idxStatus >= 0 ? (cols[idxStatus] as any) : 'Site Survey',
            overallHealth: idxHealth >= 0 ? (cols[idxHealth] as any) : 'On Track',
            targetOpenDate: idxTargetOpen >= 0 ? cols[idxTargetOpen] : '2026-12-01',
            openingDate: idxTargetOpen >= 0 ? cols[idxTargetOpen] : '2026-12-01',
            mall: idxMall >= 0 ? {
              mallId: 500 + i,
              mallCode: cols[idxMall],
              propertyName: `${cols[idxCity] || 'Regional'} Center`,
              landlordCompany: 'YM Commercial REIT',
              propertyType: 'Enclosed Regional Mall',
              city: cols[idxCity] || 'Toronto',
              stateProvince: cols[idxState] || 'ON',
              countryCode: 'CA',
              unionLaborRequired: false,
              coiRequired: true,
              nightWorkOnly: false,
              deliveryWindow: '07:00 - 10:00',
              minGeneralLiabilityCad: 5000000,
              badgingFeePerTech: 25,
            } : undefined,
            weeklyProgress: {
              fiscalYear: 2026,
              fiscalWeek: 42,
              completionPct: 100,
              weeklyStatus: 'Completed & Certified',
              summaryNote: 'Imported via corporate roster spreadsheet',
            }
          };

          results.push({
            store: storeRecord,
            isValid: rowErrors.length === 0,
            isDuplicate,
            errors: rowErrors,
          });
        }

        if (results.length === 0) {
          setErrorMessage('No valid storefront rows found in CSV file.');
          setIsProcessing(false);
          return;
        }

        setParsedResults(results);
        setIsProcessing(false);
        setPreviewMode(true);
      } catch (err: any) {
        setErrorMessage(`Failed to process CSV file: ${err?.message || 'Unknown error'}`);
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      setErrorMessage('Failed to read file.');
      setIsProcessing(false);
    };

    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  // Drag-and-drop handlers (P2 Requirement)
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const validStores = parsedResults.filter(r => r.isValid).map(r => r.store);
  const duplicateCount = parsedResults.filter(r => r.isDuplicate).length;
  const invalidCount = parsedResults.filter(r => !r.isValid && !r.isDuplicate).length;

  const handleApplyImport = () => {
    if (validStores.length > 0 && onImportSuccess) {
      onImportSuccess(validStores);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className={`border rounded-2xl w-full max-w-2xl flex flex-col shadow-2xl overflow-hidden text-xs transition-colors ${
          isDark ? 'bg-[#121A2A] border-slate-700/80 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className={`p-5 border-b flex items-center justify-between ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-600/10 text-blue-500">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">
                Import YM Inc. Store Roster
              </h3>
              <p className="text-xs text-slate-400">
                Upload official corporate spreadsheet (.csv format) with validation
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <input
            type="file"
            accept=".csv,text/csv"
            ref={fileInputRef}
            className="hidden"
            onChange={handleFileChange}
          />

          {/* Store ID Convention Callout */}
          <div className={`p-3.5 rounded-xl border space-y-1 ${isDark ? 'bg-blue-950/30 border-blue-900/50' : 'bg-blue-50 border-blue-200'}`}>
            <div className="font-semibold text-blue-400 flex items-center gap-1.5">
              <span>YM Inc. Store ID Numbering Rules:</span>
            </div>
            <ul className="text-slate-400 text-[11px] list-disc list-inside space-y-0.5">
              <li><strong>US Stores (CR, R21, M):</strong> Strictly in the <span className="font-mono text-emerald-400">6000s</span> range (e.g. 6001, 6004, 6012).</li>
              <li><strong>Canadian Stores (UP, BN, SS, LC):</strong> 4-digit codes starting with <span className="font-mono text-emerald-400">6</span> (e.g. 6101, 6142, 6302).</li>
            </ul>
          </div>

          {/* Upload Dropzone with Drag & Drop */}
          <div 
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
              isDragging
                ? 'border-blue-500 bg-blue-500/10 scale-[0.99]'
                : isDark
                ? 'border-slate-700/80 hover:border-blue-500 bg-slate-900/40 hover:bg-slate-900/80'
                : 'border-slate-300 hover:border-blue-500 bg-slate-50 hover:bg-white'
            }`}
          >
            <FileSpreadsheet className="w-10 h-10 text-slate-500 group-hover:text-blue-400" />
            <div>
              <span className="font-semibold">Drag & drop store roster spreadsheet, or browse</span>
              <p className="text-[11px] text-slate-400 mt-0.5">Accepts standard comma-delimited CSV</p>
            </div>
            <button
              type="button"
              className="mt-2 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 cursor-pointer"
            >
              Select File
            </button>
          </div>

          {/* Processing Animation */}
          {isProcessing && (
            <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-center text-blue-400 animate-pulse flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Parsing columns and validating store numbers against database schema...</span>
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Validation Error</p>
                <p className="text-[11px] opacity-90 mt-0.5">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Validation & Parsing Preview (P2 Requirement) */}
          {previewMode && parsedResults.length > 0 && (
            <div className="space-y-3">
              {/* Summary Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-center">
                  <span className="text-xl font-bold">{validStores.length}</span>
                  <p className="text-[10px] uppercase font-semibold">Valid Rows</p>
                </div>
                <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 text-center">
                  <span className="text-xl font-bold">{duplicateCount}</span>
                  <p className="text-[10px] uppercase font-semibold">Duplicates</p>
                </div>
                <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 text-center">
                  <span className="text-xl font-bold">{invalidCount}</span>
                  <p className="text-[10px] uppercase font-semibold">Errors</p>
                </div>
              </div>

              {/* Preview Table of First 5 Rows */}
              <div className="border border-slate-800 rounded-xl overflow-hidden">
                <div className="p-2.5 bg-slate-900/80 border-b border-slate-800 font-semibold text-slate-300 flex items-center justify-between">
                  <span>Parsed Record Preview ({parsedResults.length} total)</span>
                  <span className="text-[11px] text-slate-500">Showing first 5</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2 px-3">Store #</th>
                        <th className="py-2 px-3">Banner</th>
                        <th className="py-2 px-3">Name</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Validation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {parsedResults.slice(0, 5).map((r, idx) => (
                        <tr key={idx} className={r.isValid ? '' : 'bg-rose-950/20'}>
                          <td className="py-2 px-3 font-mono font-bold text-blue-400">
                            {r.store.storeNumber}
                          </td>
                          <td className="py-2 px-3">{r.store.bannerCode}</td>
                          <td className="py-2 px-3">{r.store.storeName}</td>
                          <td className="py-2 px-3">{r.store.operationalStatus}</td>
                          <td className="py-2 px-3">
                            {r.isValid ? (
                              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                                <CheckCircle className="w-3 h-3" /> Ready
                              </span>
                            ) : r.isDuplicate ? (
                              <span className="text-amber-400 font-semibold flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> Duplicate
                              </span>
                            ) : (
                              <span className="text-rose-400 font-semibold flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" /> {r.errors[0]}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className={`p-4 border-t flex items-center justify-between ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
          <span className="text-[11px] text-slate-500">
            {fileName ? `File: ${fileName}` : 'No file selected'}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleApplyImport}
              disabled={validStores.length === 0}
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <span>Sync {validStores.length} Stores to Platform</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
