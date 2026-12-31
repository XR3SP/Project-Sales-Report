import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet } from 'lucide-react';
import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { getTodayISO } from '../utils/salesStorage';
import {
  PersentaseDayCard,
  buildPersentaseMonthReport,
  exportPersentaseToExcel,
  formatDotIntPct,
  formatPercentDelta,
} from '../utils/persentaseExport';

interface PersentasePageProps {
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

export const PersentasePage: React.FC<PersentasePageProps> = ({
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

  const [exporting, setExporting] = useState(false);

  const ex = settings.excelExport.persentase;
  const outletDisplay = (settings.outletName?.trim() || 'OUTLET').toUpperCase();

  const report = useMemo(
    () => buildPersentaseMonthReport(entries, selectedMonth, settings),
    [entries, selectedMonth, settings]
  );

  const headerHex = safeHex(ex.headerColor, '#A6A6A6');
  const dateHex = safeHex(ex.dateColor, '#FFFF00');
  const dynamicCss = `
    .pct-hdr-bg { background-color: ${headerHex}; color: #000000; }
    .pct-date-bg { background-color: ${dateHex}; color: #000000; }
  `;

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportPersentaseToExcel(report, settings);
      onNotify(
        `Berhasil mengunduh file Excel ${settings.pageLabels?.persentaseTabLabel || 'Persentase'} (${report.periodLabel}).`
      );
    } catch {
      onNotify('Gagal mengekspor file Excel Persentase. Silakan coba lagi.');
    } finally {
      setExporting(false);
    }
  };

  const renderCard = (d: PersentaseDayCard) => (
    <table key={d.currentDateISO} className="w-full border-collapse text-xs table-fixed">
      <thead>
        <tr className="pct-hdr-bg">
          <th className="w-[24%] border border-black py-1 px-1.5 text-left font-medium" />
          <th className="w-[29%] border border-black py-1 px-1.5 text-left font-medium truncate">
            {ex.currentMonthHeader || 'BULAN INI'}
          </th>
          <th className="w-[29%] border border-black py-1 px-1.5 text-left font-medium truncate">
            {ex.prevMonthHeader || 'BULAN LALU'}
          </th>
          <th className="w-[18%] border border-black py-1 px-1.5 text-left font-medium">
            {ex.pctHeader || '%'}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="pct-date-bg border border-black py-1 px-1.5 text-left font-medium truncate">
            {ex.tanggalLabel || 'TANGGAL'}
          </td>
          <td className="pct-date-bg border border-black py-1 px-1.5 text-right font-mono tabular-nums whitespace-nowrap">
            {d.currentDateLabel}
          </td>
          <td className="pct-date-bg border border-black py-1 px-1.5 text-right font-mono tabular-nums whitespace-nowrap">
            {d.prevDateLabel}
          </td>
          <td className="bg-white border border-black py-1 px-1.5" />
        </tr>
        <tr className="bg-white">
          <td className="border border-black py-0.5 px-1.5 text-left font-medium">
            {ex.salesLabel || 'SALES'}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatDotIntPct(d.currentMtd.sales)}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatDotIntPct(d.prevMtd.sales)}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatPercentDelta(d.pct.sales)}
          </td>
        </tr>
        <tr className="bg-white">
          <td className="border border-black py-0.5 px-1.5 text-left font-medium">
            {ex.tktLabel || 'TKT'}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatDotIntPct(d.currentMtd.tkt)}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatDotIntPct(d.prevMtd.tkt)}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatPercentDelta(d.pct.tkt)}
          </td>
        </tr>
        <tr className="bg-white">
          <td className="border border-black py-0.5 px-1.5 text-left font-medium">
            {ex.aptLabel || 'APT'}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatDotIntPct(d.currentMtd.apt)}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatDotIntPct(d.prevMtd.apt)}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatPercentDelta(d.pct.apt)}
          </td>
        </tr>
        <tr className="bg-white">
          <td className="border border-black py-0.5 px-1.5 text-left font-medium">
            {ex.regLabel || 'REG'}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatDotIntPct(d.currentMtd.reg)}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatDotIntPct(d.prevMtd.reg)}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatPercentDelta(d.pct.reg)}
          </td>
        </tr>
        <tr className="bg-white">
          <td className="border border-black py-0.5 px-1.5 text-left font-medium">
            {ex.largeLabel || 'LARGE'}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatDotIntPct(d.currentMtd.large)}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatDotIntPct(d.prevMtd.large)}
          </td>
          <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums">
            {formatPercentDelta(d.pct.large)}
          </td>
        </tr>
      </tbody>
    </table>
  );

  return (
    <div className="space-y-6">
      <style>{dynamicCss}</style>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {settings.pageLabels?.persentaseTabLabel || 'Persentase'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Perbandingan kumulatif (Month-to-Date) <strong>{ex.salesLabel || 'SALES'}</strong>,{' '}
            <strong>{ex.tktLabel || 'TKT'}</strong>, <strong>{ex.aptLabel || 'APT'}</strong>,{' '}
            <strong>{ex.regLabel || 'REG'}</strong>, dan{' '}
            <strong>{ex.largeLabel || 'LARGE'}</strong> terhadap bulan sebelumnya. Label, outlet,
            dan tampilan Excel diatur di Pengaturan.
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
          <label htmlFor="pct-month" className="block text-xs font-semibold text-slate-700 mb-1.5">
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
              id="pct-month"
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
          <span className="font-semibold text-slate-900">Outlet :</span>{' '}
          <span className="uppercase font-medium text-slate-800">{outletDisplay}</span>
          <span className="mx-2 text-slate-300">|</span>
          <span>
            Bandingkan <strong>{report.periodLabel}</strong> vs{' '}
            <strong>{report.prevPeriodLabel}</strong>
          </span>
        </div>
      </section>

      {/* Summary KPI Strip */}
      <section
        aria-label="Ringkasan Persentase"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Kumulatif {ex.salesLabel || 'SALES'} ({report.periodLabel})
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatDotIntPct(report.latestMtd.sales)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {report.prevPeriodLabel}: {formatDotIntPct(report.latestPrevMtd.sales)} (
            {formatPercentDelta(report.latestPct.sales)})
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Kumulatif {ex.tktLabel || 'TKT'} &amp; {ex.aptLabel || 'APT'}
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatDotIntPct(report.latestMtd.tkt)}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">
              {ex.aptLabel || 'APT'} {formatDotIntPct(report.latestMtd.apt)}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {ex.regLabel || 'REG'}: {formatDotIntPct(report.latestMtd.reg)} ·{' '}
            {ex.largeLabel || 'LARGE'}: {formatDotIntPct(report.latestMtd.large)}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Hari Terdata dari Input Sales</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-teal-800">
            {report.currentEntryDayCount}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">
              dari {report.daysInMonth} hari
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {report.prevPeriodLabel}: {report.prevEntryDayCount} hari terdata
          </p>
        </div>
      </section>

      {/* Empty month notice */}
      {report.currentEntryDayCount === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Belum ada data Input Sales pada {report.periodLabel}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Isi Gross Sales, Tiket, serta jumlah Regular &amp; Large di halaman Input Sales agar
                tabel persentase otomatis terisi.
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

      {/* Exact 3-Column Cumulative Daily Card Grid matching 5. PERSENTASE SSC.xlsx */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-3 text-sm font-bold text-black">
          <span>{ex.periodPrefix || 'PERIODE :'}</span>
          <span>{report.periodLabel}</span>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 min-w-[960px] lg:min-w-0 items-start">
            {report.columns.map((colDays, colIdx) => (
              <div key={`pct-col-${colIdx}`} className="space-y-4">
                {colDays.map((day) => renderCard(day))}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
