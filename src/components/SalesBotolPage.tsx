import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet } from 'lucide-react';
import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { FormulaConfig } from '../types/formula';
import { getTodayISO } from '../utils/salesStorage';
import {
  buildSalesBotolMonthReport,
  exportSalesBotolToExcel,
  formatBotolCell,
  formatDotInt,
} from '../utils/salesBotolExport';

interface SalesBotolPageProps {
  entries: SalesEntry[];
  settings: AppSettings;
  formulas: FormulaConfig;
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

export const SalesBotolPage: React.FC<SalesBotolPageProps> = ({
  entries,
  settings,
  formulas,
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

  const [exporting, setExporting] = useState(false);

  const config = settings.salesBotol;
  const outletDisplay = (settings.outletName?.trim() || config.outletName.trim() || 'OUTLET').toUpperCase();

  const report = useMemo(
    () => buildSalesBotolMonthReport(entries, selectedMonth, settings, formulas),
    [entries, selectedMonth, settings, formulas]
  );

  const totalBotolAll =
    Math.round(
      (report.monthlyTotals.botolBlack +
        report.monthlyTotals.botolWhite +
        report.monthlyTotals.botolOther) *
        1000
    ) / 1000;

  const headerHex = safeHex(config.headerColor, '#F7B046');
  const dynamicCss = `.sb-hdr-bg { background-color: ${headerHex}; color: #000000; }`;

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportSalesBotolToExcel(report, config, outletDisplay, settings);
      onNotify(
        `Berhasil mengunduh Excel ${settings.pageLabels?.salesBotolTabLabel || 'Sales & Botol Use'} (${report.periodLabelUpper}).`
      );
    } catch {
      onNotify('Gagal mengekspor file Excel. Silakan coba lagi.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <style>{dynamicCss}</style>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {settings.pageLabels?.salesBotolTabLabel || 'Sales & Botol Use'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Rekap mingguan 7 hari otomatis dari <strong>Gross Sales</strong>,{' '}
            <strong>Botol</strong>, dan <strong>{config.rtbtlHeader || 'RTBTL'}</strong> di Input
            Sales. Nama kolom, outlet, dan warna diatur di Pengaturan.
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

      {/* Period selector only (all editable labels/colors moved to Pengaturan) */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="w-full sm:w-72">
          <label htmlFor="sb-month" className="block text-xs font-semibold text-slate-700 mb-1.5">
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
              id="sb-month"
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
          <span className="font-semibold text-slate-900">{config.outletPrefix || 'Outlet :'}</span>{' '}
          <span className="uppercase font-medium text-slate-800">{outletDisplay}</span>
        </div>
      </section>

      {/* Summary Metrics Strip */}
      <section
        aria-label="Ringkasan Sales dan Botol Use"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Total {config.grossSalesHeader || 'Gross Sales'}
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatDotInt(report.monthlyTotals.grossSales, true)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Periode {report.periodLabelUpper}</p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Total {config.botolGroupHeader || 'Botol Use'}
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatBotolCell(totalBotolAll, true)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {config.blackHeader}: {formatBotolCell(report.monthlyTotals.botolBlack, true)} ·{' '}
            {config.whiteHeader}: {formatBotolCell(report.monthlyTotals.botolWhite, true)} ·{' '}
            {config.otherHeader}: {formatBotolCell(report.monthlyTotals.botolOther, true)}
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
          <p className="mt-1 text-xs text-slate-500">{report.weeks.length} blok mingguan</p>
        </div>
      </section>

      {/* Empty Month Notice */}
      {report.entryDayCount === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Belum ada data Input Sales pada {report.periodLabelUpper}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Isi Gross Sales, jumlah Botol, dan {config.rtbtlHeader || 'RTBTL'} di halaman Input
                Sales agar tabel mingguan otomatis terisi.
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

      {/* Exact Weekly Blocks Preview matching the Excel screenshot */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
        <div className="overflow-x-auto space-y-8">
          {report.weeks.map((week) => (
            <div
              key={`sb-w-${week.weekIndex}`}
              className="w-full max-w-2xl font-serif text-[13px] text-black"
            >
              <div className="mb-2.5 leading-snug font-bold italic">
                <div className="grid grid-cols-[78px_1fr] gap-2">
                  <span>{config.outletPrefix || 'Outlet :'}</span>
                  <span>{outletDisplay}</span>
                </div>
                <div className="grid grid-cols-[78px_1fr] gap-2">
                  <span>{config.periodPrefix || 'Periode :'}</span>
                  <span>{report.periodLabelUpper}</span>
                </div>
              </div>

              <table className="w-full min-w-[560px] border-collapse table-fixed">
                <thead>
                  <tr className="sb-hdr-bg font-bold">
                    <th rowSpan={2} className="w-[10%] border border-black py-1 px-2 text-center">
                      {config.tglHeader || 'Tgl'}
                    </th>
                    <th rowSpan={2} className="w-[20%] border border-black py-1 px-2 text-center">
                      {config.grossSalesHeader || 'Gross Sales'}
                    </th>
                    <th colSpan={3} className="w-[50%] border border-black py-1 px-2 text-center">
                      {config.botolGroupHeader || 'Botol Use'}
                    </th>
                    <th rowSpan={2} className="w-[20%] border border-black py-1 px-2 text-center">
                      {config.rtbtlHeader || 'RTBTL'}
                    </th>
                  </tr>
                  <tr className="sb-hdr-bg font-bold">
                    <th className="w-[17%] border border-black py-1 px-1.5 text-center">
                      {config.blackHeader || 'Black Sakura'}
                    </th>
                    <th className="w-[17%] border border-black py-1 px-1.5 text-center">
                      {config.whiteHeader || 'White Zero'}
                    </th>
                    <th className="w-[16%] border border-black py-1 px-1.5 text-center">
                      {config.otherHeader || 'Pinklicious'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {week.days.map((d) => (
                    <tr key={d.dateISO} className="bg-white hover:bg-slate-50/70">
                      <td className="border border-black py-0.5 px-2 text-center font-bold tabular-nums">
                        {d.day}
                      </td>
                      <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                        {formatDotInt(d.grossSales)}
                      </td>
                      <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                        {formatBotolCell(d.botolBlack)}
                      </td>
                      <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                        {formatBotolCell(d.botolWhite)}
                      </td>
                      <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                        {formatBotolCell(d.botolOther)}
                      </td>
                      <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                        {formatDotInt(d.rtbtl)}
                      </td>
                    </tr>
                  ))}
                  <tr className="sb-hdr-bg">
                    <td className="border border-black py-0.5 px-2 text-center font-bold">
                      {config.totalLabel || 'TOTAL'}
                    </td>
                    <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                      {formatDotInt(week.totals.grossSales, true)}
                    </td>
                    <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                      {formatBotolCell(week.totals.botolBlack, true)}
                    </td>
                    <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                      {formatBotolCell(week.totals.botolWhite, true)}
                    </td>
                    <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                      {formatBotolCell(week.totals.botolOther, true)}
                    </td>
                    <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                      {formatDotInt(week.totals.rtbtl, true)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
