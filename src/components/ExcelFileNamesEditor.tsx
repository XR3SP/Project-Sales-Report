import React from 'react';
import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import {
  ExcelFileNamingSettings,
  ExcelFileReportKey,
  PageLabelsSetting,
} from '../types/settings';
import {
  createDefaultExcelFileNaming,
  DEFAULT_EXCEL_FILE_ORDER,
  EXCEL_REPORT_META,
  formatExcelExportFileName,
} from '../utils/excelFileName';

interface ExcelFileNamesEditorProps {
  outletName: string;
  pageLabels: PageLabelsSetting;
  fileNaming: ExcelFileNamingSettings;
  onUpdateFileNaming: (updater: (prev: ExcelFileNamingSettings) => ExcelFileNamingSettings) => void;
  onSyncLegacyPrefix?: (reportKey: ExcelFileReportKey, value: string) => void;
}

const SAMPLE_MONTH = '2026-12';

export const ExcelFileNamesEditor: React.FC<ExcelFileNamesEditorProps> = ({
  outletName,
  pageLabels,
  fileNaming,
  onUpdateFileNaming,
  onSyncLegacyPrefix,
}) => {
  const orderList: ExcelFileReportKey[] =
    Array.isArray(fileNaming.order) && fileNaming.order.length > 0
      ? fileNaming.order
      : DEFAULT_EXCEL_FILE_ORDER;

  const getReportLabel = (key: ExcelFileReportKey): string => {
    switch (key) {
      case 'monitoring':
        return pageLabels.monitoringTabLabel || EXCEL_REPORT_META.monitoring.label;
      case 'salesBotol':
        return pageLabels.salesBotolTabLabel || EXCEL_REPORT_META.salesBotol.label;
      case 'wasteRerun':
        return pageLabels.wasteRerunTabLabel || EXCEL_REPORT_META.wasteRerun.label;
      case 'persentase':
        return pageLabels.persentaseTabLabel || EXCEL_REPORT_META.persentase.label;
      case 'dsa':
        return pageLabels.dsaTabLabel || EXCEL_REPORT_META.dsa.label;
    }
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= orderList.length) return;
    onUpdateFileNaming((prev) => {
      const nextOrder = [...(prev.order?.length ? prev.order : DEFAULT_EXCEL_FILE_ORDER)];
      const [moved] = nextOrder.splice(index, 1);
      nextOrder.splice(target, 0, moved);
      return { ...prev, order: nextOrder };
    });
  };

  const updatePrefix = (key: ExcelFileReportKey, value: string) => {
    onUpdateFileNaming((prev) => ({
      ...prev,
      prefixes: {
        ...prev.prefixes,
        [key]: value,
      },
    }));
    onSyncLegacyPrefix?.(key, value);
  };

  const handleReset = () => {
    const def = createDefaultExcelFileNaming();
    onUpdateFileNaming(() => def);
    DEFAULT_EXCEL_FILE_ORDER.forEach((key) => {
      onSyncLegacyPrefix?.(key, def.prefixes[key]);
    });
  };

  const sampleOutlet = outletName.trim() || 'OUTLET';

  return (
    <div className="space-y-4">
      {/* Compact toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={fileNaming.includeOrderNumber}
              onChange={(e) =>
                onUpdateFileNaming((prev) => ({
                  ...prev,
                  includeOrderNumber: e.target.checked,
                }))
              }
              className="w-3.5 h-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span>Sertakan Nomor Urut (1. 2. 3.)</span>
          </label>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={fileNaming.includeOutlet}
              onChange={(e) =>
                onUpdateFileNaming((prev) => ({
                  ...prev,
                  includeOutlet: e.target.checked,
                }))
              }
              className="w-3.5 h-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span>Sertakan Outlet</span>
          </label>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={fileNaming.includePeriod}
              onChange={(e) =>
                onUpdateFileNaming((prev) => ({
                  ...prev,
                  includePeriod: e.target.checked,
                }))
              }
              className="w-3.5 h-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span>Sertakan Bulan</span>
          </label>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700">
            <span>Pemisah</span>
            <select
              aria-label="Pemisah nama file"
              value={fileNaming.separator}
              onChange={(e) => {
                const v = e.target.value as ExcelFileNamingSettings['separator'];
                onUpdateFileNaming((prev) => ({ ...prev, separator: v }));
              }}
              className="h-6 px-1.5 text-xs bg-white border border-slate-300 rounded text-slate-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-700"
            >
              <option value="-">-</option>
              <option value=" - ">spasi - spasi</option>
              <option value="_">_</option>
            </select>
          </label>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset Default
        </button>
      </div>

      {/* Ordering & Filename Table */}
      <div className="overflow-x-auto border border-slate-300 rounded-lg bg-white">
        <table className="w-full min-w-[720px] border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
              <th className="w-28 py-2.5 px-3 text-center font-semibold border-r border-slate-200">
                Urutan
              </th>
              <th className="w-56 py-2.5 px-3 text-left font-semibold border-r border-slate-200">
                Halaman / Laporan
              </th>
              <th className="py-2.5 px-3 text-left font-semibold border-r border-slate-200">
                Nama File Excel
              </th>
              <th className="w-80 py-2.5 px-3 text-left font-semibold">
                Pratinjau Hasil Export
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {orderList.map((key, idx) => {
              const previewName = formatExcelExportFileName(
                key,
                fileNaming,
                sampleOutlet,
                SAMPLE_MONTH
              );
              const val = fileNaming.prefixes?.[key] ?? EXCEL_REPORT_META[key].defaultPrefix;
              return (
                <tr key={key} className="hover:bg-slate-50/70">
                  <td className="py-2 px-3 border-r border-slate-200">
                    <div className="flex items-center justify-center gap-1">
                      <span className="w-6 h-6 inline-flex items-center justify-center rounded bg-slate-900 text-white font-mono text-[11px] font-bold">
                        {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Naikkan urutan ${getReportLabel(key)}`}
                        className="w-6 h-6 inline-flex items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, 1)}
                        disabled={idx === orderList.length - 1}
                        aria-label={`Turunkan urutan ${getReportLabel(key)}`}
                        className="w-6 h-6 inline-flex items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>

                  <td className="py-2 px-3 font-semibold text-slate-800 border-r border-slate-200">
                    {getReportLabel(key)}
                  </td>

                  <td className="py-2 px-3 border-r border-slate-200">
                    <input
                      type="text"
                      maxLength={80}
                      aria-label={`Nama file Excel ${getReportLabel(key)}`}
                      value={val}
                      onChange={(e) => updatePrefix(key, e.target.value)}
                      placeholder={EXCEL_REPORT_META[key].defaultPrefix}
                      className="w-full h-8 px-2.5 text-xs font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                    />
                  </td>

                  <td className="py-2 px-3 font-mono text-[11px] text-emerald-800 break-all">
                    {previewName}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-slate-500">
        Gunakan panah atas/bawah untuk mengatur urutan file, lalu centang{' '}
        <strong>Sertakan Nomor Urut</strong> jika ingin file otomatis diawali angka{' '}
        <span className="font-mono">1.</span>, <span className="font-mono">2.</span>, dan
        seterusnya saat diexport.
      </p>
    </div>
  );
};
