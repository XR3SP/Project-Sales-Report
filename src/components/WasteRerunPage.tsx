import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { getTodayISO } from '../utils/salesStorage';
import {
  buildWasteRerunMonthReport,
  exportWasteRerunToExcel,
  getYogurtColumnHeaders,
  loadWasteRerunConfig,
} from '../utils/wasteRerunExport';

interface WasteRerunPageProps {
  entries: SalesEntry[];
  settings: AppSettings;
  onOpenInputSales: () => void;
  onNotify: (message: string) => void;
}

function shiftMonth(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isInteger(y) || !Number.isInteger(m)) {
    return getTodayISO().slice(0, 7);
  }
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function safeHex(raw: string, fallback: string): string {
  const cleaned = raw.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(cleaned) ? cleaned : fallback;
}

function formatQty(value: number | null, decimals: 0 | 2 | 3, showZero = false): string {
  if (value === null) return '';
  if (value === 0) return showZero ? '0' : '';
  return value.toFixed(decimals);
}

export const WasteRerunPage: React.FC<WasteRerunPageProps> = ({
  entries,
  settings,
  onOpenInputSales,
  onNotify,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    if (entries.length > 0) {
      const latest = [...entries].sort((a, b) => b.date.localeCompare(a.date))[0];
      if (latest?.date && /^\d{4}-\d{2}/.test(latest.date)) {
        return latest.date.slice(0, 7);
      }
    }
    return getTodayISO().slice(0, 7);
  });

  const [exporting, setExporting] = useState<boolean>(false);

  const wr = settings.excelExport.wasteRerun;
  const outletDisplay = (settings.outletName?.trim() || 'OUTLET').toUpperCase();
  const decimals = wr.numberDecimals ?? 3;
  const colHeaders = useMemo(() => getYogurtColumnHeaders(settings), [settings]);

  const report = useMemo(
    () => buildWasteRerunMonthReport(entries, selectedMonth),
    [entries, selectedMonth]
  );

  const headerHex = safeHex(wr.headerColor, '#70AD47');
  const totalHex = safeHex(wr.totalColor, '#548235');
  const totalTextHex = safeHex(wr.totalTextColor, '#FFFFFF');
  const dynamicCss = `
    .wr-hdr-bg { background-color: ${headerHex}; color: #000000; }
    .wr-tot-bg { background-color: ${totalHex}; color: ${totalTextHex}; }
  `;

  const totalLeftAll =
    report.monthlyLeftTotals.black +
    report.monthlyLeftTotals.white +
    report.monthlyLeftTotals.extra;

  const totalRightAll =
    report.monthlyRightTotals.black +
    report.monthlyRightTotals.white +
    report.monthlyRightTotals.extra;

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const legacyCfg = loadWasteRerunConfig();
      await exportWasteRerunToExcel(
        report,
        {
          ...legacyCfg,
          outletName: outletDisplay,
          leftTitle: wr.leftTitle || legacyCfg.leftTitle || 'RERUN YOGURT',
          rightTitle: wr.rightTitle || legacyCfg.rightTitle || 'RERUN YOGURT',
        },
        settings
      );
      onNotify(
        `Berhasil mengunduh file Excel ${settings.pageLabels?.wasteRerunTabLabel || 'Waste & Rerun'} (${report.periodLabel}).`
      );
    } catch {
      onNotify('Gagal mengekspor file Excel. Silakan coba lagi.');
    } finally {
      setExporting(false);
    }
  };

  const renderSpreadsheetBlock = (side: 'left' | 'right', title: string) => (
    <div className="min-w-[460px] flex-1">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="wr-hdr-bg">
            <th
              rowSpan={2}
              className="border border-dotted border-slate-900 py-2 px-2 text-center font-medium w-28"
            >
              {wr.tglHeader || 'TGL'}
            </th>
            <th
              rowSpan={2}
              className="border border-dotted border-slate-900 py-2 px-2 text-center font-medium w-24"
            >
              {wr.hariHeader || 'HARI'}
            </th>
            <th
              colSpan={3}
              className="border border-dotted border-slate-900 py-1.5 px-2 text-center text-sm font-bold"
            >
              {title}
            </th>
          </tr>
          <tr className="wr-hdr-bg">
            <th className="border border-dotted border-slate-900 py-1 px-2 text-center font-medium text-[11px]">
              {colHeaders.black}
            </th>
            <th className="border border-dotted border-slate-900 py-1 px-2 text-center font-medium text-[11px]">
              {colHeaders.white}
            </th>
            <th className="border border-dotted border-slate-900 py-1 px-2 text-center font-medium text-[11px]">
              {colHeaders.extra}
            </th>
          </tr>
        </thead>
        <tbody>
          {report.weeks.map((week) => {
            const weekTotals = side === 'left' ? week.leftTotals : week.rightTotals;
            return (
              <React.Fragment key={`${side}-w-${week.weekIndex}`}>
                {week.days.map((day) => {
                  const vals = side === 'left' ? day.left : day.right;
                  return (
                    <tr
                      key={`${side}-${day.dateISO}`}
                      className="bg-white hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="border border-dotted border-slate-700 py-1.5 px-2 text-center font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {day.tglLabel}
                      </td>
                      <td className="border border-dotted border-slate-700 py-1.5 px-2 text-center font-bold text-slate-900 whitespace-nowrap">
                        {day.hariLabel}
                      </td>
                      <td className="border border-dotted border-slate-700 py-1.5 px-2 text-center font-mono tabular-nums text-slate-900">
                        {formatQty(vals.black, decimals)}
                      </td>
                      <td className="border border-dotted border-slate-700 py-1.5 px-2 text-center font-mono tabular-nums text-slate-900">
                        {formatQty(vals.white, decimals)}
                      </td>
                      <td className="border border-dotted border-slate-700 py-1.5 px-2 text-center font-mono tabular-nums text-slate-900">
                        {formatQty(vals.extra, decimals)}
                      </td>
                    </tr>
                  );
                })}
                <tr className="wr-hdr-bg font-medium">
                  <td className="border border-dotted border-slate-900 py-1.5 px-2 text-center">
                    {wr.weekLabel || 'WEEK'}
                  </td>
                  <td className="border border-dotted border-slate-900 py-1.5 px-2 text-center" />
                  <td className="border border-dotted border-slate-900 py-1.5 px-2 text-center font-mono tabular-nums">
                    {formatQty(weekTotals.black, decimals, true)}
                  </td>
                  <td className="border border-dotted border-slate-900 py-1.5 px-2 text-center font-mono tabular-nums">
                    {formatQty(weekTotals.white, decimals, true)}
                  </td>
                  <td className="border border-dotted border-slate-900 py-1.5 px-2 text-center font-mono tabular-nums">
                    {formatQty(weekTotals.extra, decimals, true)}
                  </td>
                </tr>
              </React.Fragment>
            );
          })}
          {wr.showMonthlyTotal && report.weeks.length > 0 && (
            <tr className="wr-tot-bg font-semibold">
              <td className="border border-dotted border-slate-900 py-1.5 px-2 text-center">
                {wr.totalLabel || 'TOTAL'}
              </td>
              <td className="border border-dotted border-slate-900 py-1.5 px-2 text-center" />
              <td className="border border-dotted border-slate-900 py-1.5 px-2 text-center font-mono tabular-nums">
                {formatQty(
                  side === 'left'
                    ? report.monthlyLeftTotals.black
                    : report.monthlyRightTotals.black,
                  decimals,
                  true
                )}
              </td>
              <td className="border border-dotted border-slate-900 py-1.5 px-2 text-center font-mono tabular-nums">
                {formatQty(
                  side === 'left'
                    ? report.monthlyLeftTotals.white
                    : report.monthlyRightTotals.white,
                  decimals,
                  true
                )}
              </td>
              <td className="border border-dotted border-slate-900 py-1.5 px-2 text-center font-mono tabular-nums">
                {formatQty(
                  side === 'left'
                    ? report.monthlyLeftTotals.extra
                    : report.monthlyRightTotals.extra,
                  decimals,
                  true
                )}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6">
      <style>{dynamicCss}</style>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {settings.pageLabels?.wasteRerunTabLabel || 'Waste & Rerun'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Data diambil otomatis dari kolom <strong>Rerun</strong> di Input Sales: selain Kamis
            &amp; Minggu masuk ke tabel kiri, sedangkan Kamis &amp; Minggu masuk ke tabel kanan.
            Judul, nama outlet, dan warna diatur di Pengaturan.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportExcel}
          disabled={exporting}
          className="h-10 px-4 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          {exporting ? 'Menyiapkan Excel...' : 'Export Excel (.xlsx)'}
        </button>
      </div>

      {/* Period selector only (outlet & labels managed in Pengaturan) */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="w-full sm:w-72">
          <label htmlFor="wr-month" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Periode Bulan
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
              aria-label="Bulan sebelumnya"
              className="w-9 h-9 inline-flex items-center justify-center bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-slate-700 cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              id="wr-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
              className="flex-1 min-w-0 h-9 px-2.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            />
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
              aria-label="Bulan berikutnya"
              className="w-9 h-9 inline-flex items-center justify-center bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-slate-700 cursor-pointer shrink-0"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="text-xs sm:text-sm text-slate-600">
          <span className="font-semibold text-slate-900">
            {wr.outletPrefix || 'NAMA OUTLET :'}
          </span>{' '}
          <span className="uppercase font-medium text-slate-800">{outletDisplay}</span>
        </div>
      </section>

      {/* Summary Metrics Strip */}
      <section
        aria-label="Ringkasan Waste dan Rerun"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Tabel Kiri (Selain Kamis &amp; Minggu)
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {totalLeftAll.toFixed(decimals)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {colHeaders.black}: {report.monthlyLeftTotals.black.toFixed(decimals)} ·{' '}
            {colHeaders.white}: {report.monthlyLeftTotals.white.toFixed(decimals)}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Tabel Kanan (Khusus Kamis &amp; Minggu)
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {totalRightAll.toFixed(decimals)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {colHeaders.black}: {report.monthlyRightTotals.black.toFixed(decimals)} ·{' '}
            {colHeaders.white}: {report.monthlyRightTotals.white.toFixed(decimals)}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Hari Terdata dari Input Sales</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-teal-800">
            {report.entryDayCount}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">
              dari {report.daysInMonth} hari
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Periode {report.periodLabel}</p>
        </div>
      </section>

      {/* Empty period notice */}
      {report.entryDayCount === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Belum ada data Input Sales pada {report.periodLabel}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Isi kolom <strong>Rerun</strong> di halaman Input Sales untuk periode ini agar angka
                otomatis masuk ke tabel kiri (selain Kamis &amp; Minggu) dan tabel kanan (Kamis &amp;
                Minggu).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenInputSales}
            className="h-9 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Buka Input Sales
          </button>
        </div>
      )}

      {/* Spreadsheet Preview */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="space-y-1 text-xs sm:text-sm">
          <div className="flex items-center gap-2 font-bold italic text-slate-900">
            <span className="w-32 text-right text-slate-700">
              {wr.outletPrefix || 'NAMA OUTLET :'}
            </span>
            <span>{outletDisplay}</span>
          </div>
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <span className="w-32 text-right italic text-slate-700">
              {wr.periodPrefix || 'PERIODE :'}
            </span>
            <span>{report.periodLabel}</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="flex flex-col xl:flex-row gap-6 items-start">
            {renderSpreadsheetBlock('left', wr.leftTitle || 'RERUN YOGURT')}
            {wr.showRightTable &&
              renderSpreadsheetBlock('right', wr.rightTitle || 'RERUN YOGURT')}
          </div>
        </div>
      </section>
    </div>
  );
};
