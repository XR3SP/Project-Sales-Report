import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet } from 'lucide-react';
import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { FormulaConfig } from '../types/formula';
import { getTodayISO } from '../utils/salesStorage';
import {
  DSA_SHEET3_COLS,
  DSA_SHEET3_NOTES,
  DsaDayRow,
  buildDsaMonthReport,
  exportDsaToExcel,
  formatDsaDec,
  formatDsaInt,
  formatDsaPct,
  formatDsaRp,
} from '../utils/dsaExport';

interface DsaPageProps {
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

export const DsaPage: React.FC<DsaPageProps> = ({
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
  const [activeSheet, setActiveSheet] = useState<1 | 2 | 3>(1);
  const [exporting, setExporting] = useState(false);

  const ex = settings.excelExport.dsa;
  const outletDisplay = (settings.outletName?.trim() || 'OUTLET').toUpperCase();

  const report = useMemo(
    () => buildDsaMonthReport(entries, selectedMonth, settings, formulas),
    [entries, selectedMonth, settings, formulas]
  );

  const cYellow = safeHex(ex.colors.headerYellow, '#FFFF99');
  const cOrange = safeHex(ex.colors.accentOrange, '#FF9900');
  const cWeek = safeHex(ex.colors.weekAmber, '#FFB633');
  const cGreen = safeHex(ex.colors.dateGreen, '#00FF00');
  const cWeekend = safeHex(ex.colors.weekendYellow, '#FFFF00');
  const cTeal = safeHex(ex.colors.targetTeal, '#33CCCC');
  const cOlive = safeHex(ex.colors.targetOlive, '#808000');
  const cNavy = safeHex(ex.colors.totalBlue, '#153D64');
  const cMint = safeHex(ex.colors.summaryMint, '#CCFFCC');
  const cRed = safeHex(ex.colors.settlementRed, '#FF0000');
  const cGold = safeHex(ex.colors.summaryGold, '#FFCC00');
  const cDeliv = safeHex(ex.colors.deliveryGreen, '#4EA72E');

  const dynamicCss = `
    .dsa-y { background-color: ${cYellow}; color: #000000; }
    .dsa-o { background-color: ${cOrange}; color: #000000; }
    .dsa-wk-row { background-color: ${cWeek}; color: #000000; }
    .dsa-g { background-color: ${cGreen}; color: #000000; }
    .dsa-wk { background-color: ${cWeekend}; color: #000000; }
    .dsa-teal { background-color: ${cTeal}; color: #000000; }
    .dsa-olive { background-color: ${cOlive}; color: #FFFFFF; }
    .dsa-navy { background-color: ${cNavy}; color: #FFFFFF; }
    .dsa-mint { background-color: ${cMint}; color: #000000; }
    .dsa-red { background-color: ${cRed}; color: #FFFFFF; }
    .dsa-gold { background-color: ${cGold}; color: #000000; }
    .dsa-deliv { background-color: ${cDeliv}; color: #FFFFFF; }
    .dsa-grey { background-color: #F2F2F2; color: #000000; }
    .dsa-blk { background-color: #000000; color: #FFFFFF; }
    .dsa-vtext { writing-mode: vertical-rl; transform: rotate(180deg); }
  `;

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportDsaToExcel(report, settings);
      onNotify(
        `Berhasil mengunduh file Excel ${settings.pageLabels?.dsaTabLabel || 'Monthly Report Operational'} 3 Sheet (${report.periodLabel}).`
      );
    } catch {
      onNotify('Gagal mengekspor file Excel Monthly Report Operational. Silakan coba lagi.');
    } finally {
      setExporting(false);
    }
  };

  const renderS1Row = (r: DsaDayRow, label: string, rowCls: string, isTotal = false, isWeekend = false) => (
    <tr key={`${isTotal ? 'tot' : 'd'}-${label}-${r.day}`} className={rowCls}>
      <td
        className={`sticky left-0 z-10 border border-black px-1.5 py-0.5 text-center font-semibold whitespace-nowrap ${
          isTotal ? rowCls : isWeekend ? 'dsa-wk-row' : 'bg-white text-black'
        }`}
      >
        {label}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.targetHarian, true)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.targetTicket, true)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.grossSales, isTotal)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.nettSales, isTotal)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.tickets, isTotal)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.apt, isTotal)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaDec(r.prodUseBs, 2)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaDec(r.prodUseWs, 2)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaDec(r.botolBs, 2)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaDec(r.botolWs, 2)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaDec(r.rerunBotolBs, 2)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaDec(r.rerunBotolWs, 2)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaDec(r.rerunProdBs, 2)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaDec(r.rerunProdWs, 2)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.grbtl, isTotal)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.rtbtl, isTotal)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.dubayChewy)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.bumblebeeBs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.bumblebeeWs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.richeBs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.richeWs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.regularBs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.regularWs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.largeBs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.largeWs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.lykoneRedBs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.lykoneRedWs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.lykoneGreenBs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.lykoneGreenWs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold">
        {formatDsaInt(r.totalLykoneBs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold">
        {formatDsaInt(r.totalLykoneWs)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.thpBs250)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.thpBs500)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.thpWs250)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.thpWs500)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold">
        {formatDsaInt(r.totalThp)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.smoothieStrawberry)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.smoothiePeach)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold">
        {formatDsaInt(r.totalSmoothies)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.colMango)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.colMangoLongan)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.colKiwee)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.colKiweeLongan)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.colDragon)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.colDragonLychee)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold">
        {formatDsaInt(r.totalCollagen)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.y330Cookie)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.y330Ichi)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.y330Matcha)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.y330Plain)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.y100Cookie)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.y100Ichi)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.y100Matcha)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.y100Plain)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold">
        {formatDsaInt(r.totalYogulato)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.topCrunch)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.topFruit)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.topSauce)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.pristineBundling)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.pristineNormal)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold">
        {formatDsaInt(r.totalPristine)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.goRestoBtl)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.goRestoTkt)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.goRestoCup)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.goRestoTrans)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.grabBtl)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.grabTkt)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.grabCup)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.grabTrans)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.shopeeBtl)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.shopeeTkt)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.shopeeCup)}
      </td>
      <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap">
        {formatDsaInt(r.shopeeTrans)}
      </td>
    </tr>
  );

  const s3FieldOrder: (keyof DsaDayRow)[] = [
    'day', 'tickets', 'grossSales', 'nettSales', 's3Ptu', 's3GrabDineOut', 's3GoDineIn',
    's3BankSaqu', 's3QrisQpon', 's3VTiktok', 's3VUltra25', 's3VUltra50', 's3VUltra100', 's3TotalVoucher',
    's3Cash', 's3Bca', 's3Bni', 's3Bri', 's3Btn', 's3Mandiri', 's3Gopay', 's3Dana',
    's3ShopeePay', 's3Ovo', 's3ShopeeFood', 's3GoResto', 's3GrabFood', 's3TotalCard',
    's3TotalSales', 's3Selisih',
  ];

  const minDays = Math.max(1, ex.minTargetDays || 27);

  return (
    <div className="space-y-6">
      <style>{dynamicCss}</style>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {settings.pageLabels?.dsaTabLabel || 'Monthly Report Operational'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Rekap otomatis 3 lembar (3 sheet Excel) dari data Input Sales: Laporan Harian, Target
            Bonus, dan Summary Report Settlement. Nama outlet, target, bonus, dan tampilan Excel
            diatur di Pengaturan.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="h-10 px-4 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          {exporting ? 'Menyiapkan Excel...' : 'Export Excel (3 Sheet .xlsx)'}
        </button>
      </div>

      {/* Period selector only (outlet & targets managed in Pengaturan) */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="w-full sm:w-72">
          <label htmlFor="dsa-month" className="block text-xs font-semibold text-slate-700 mb-1.5">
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
              id="dsa-month"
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
            Periode: <strong>{report.periodLabel}</strong>
          </span>
        </div>
      </section>

      {/* Summary KPI Strip */}
      <section
        aria-label="Ringkasan DSA"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total Gross Sales</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatDsaRp(report.totals.grossSales, false)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Reg Lykone: {formatDsaInt(report.regLykoneTotal, true)} · Large Riche:{' '}
            {formatDsaInt(report.largeRicheTotal, true)}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total Nett Sales</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatDsaRp(report.totals.nettSales, false)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {report.monthlyTarget > 0
              ? `Run Rate: ${formatDsaPct(report.currentRunRate)} dari ${formatDsaRp(report.monthlyTarget, false)}`
              : `Estimasi Bonus ${ex.bonusMonthlyPct}%: ${formatDsaRp(report.monthlyBonusAmount, false)}`}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total Ticket &amp; Hari Terdata</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-teal-800">
            {formatDsaInt(report.totals.tickets, true)}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">
              tiket · {report.entryDayCount}/{report.daysInMonth} hari
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Target tercapai: {report.daysMetTarget} hari (minimal {minDays} hari)
          </p>
        </div>
      </section>

      {report.entryDayCount === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Belum ada data Input Sales pada {report.periodLabel}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Simpan laporan harian di halaman Input Sales agar ketiga sheet DSA terisi otomatis.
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

      {/* 3-Sheet Switcher & Live Spreadsheet Preview */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-1.5 p-3 bg-slate-100 border-b border-slate-200">
          {([
            { id: 1 as const, label: `Sheet 1: ${ex.sheet1Name || 'DSA'}` },
            { id: 2 as const, label: `Sheet 2: ${ex.sheet2Name || 'TARGET BONUS'}` },
            { id: 3 as const, label: `Sheet 3: ${ex.sheet3Name || 'SUMMARY REPORT'}` },
          ]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSheet(tab.id)}
              className={`h-8 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeSheet === tab.id
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* SHEET 1 */}
        {activeSheet === 1 && (
          <div className="p-4 space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-slate-900">
                {ex.titleSheet1 || 'TABEL DAILY SALES REPORT'}
              </h2>
              <div className="flex flex-wrap items-start justify-between gap-6">
                <table className="border-collapse text-xs w-full sm:w-96">
                  <tbody>
                    <tr>
                      <td className="dsa-y border border-black px-2 py-0.5 font-bold text-right whitespace-nowrap w-40">
                        PERIODE :
                      </td>
                      <td className="dsa-y border border-black px-2 py-0.5 font-bold text-center whitespace-nowrap">
                        {report.periodLabel}
                      </td>
                    </tr>
                    <tr>
                      <td className="dsa-y border border-black px-2 py-0.5 font-bold text-right whitespace-nowrap">
                        OUTLET :
                      </td>
                      <td className="dsa-y border border-black px-2 py-0.5 font-bold text-center whitespace-nowrap uppercase">
                        {outletDisplay}
                      </td>
                    </tr>
                    <tr>
                      <td className="dsa-y border border-black px-2 py-0.5 font-bold text-right whitespace-nowrap">
                        SALES TARGET (RP)
                      </td>
                      <td className="dsa-blk border border-black px-2 py-0.5 font-bold font-mono tabular-nums whitespace-nowrap">
                        <div className="flex items-center justify-between gap-3">
                          <span>Rp</span>
                          <span>{report.monthlyTarget > 0 ? formatDsaInt(report.monthlyTarget, true) : '-'}</span>
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td className="dsa-y border border-black px-2 py-0.5 font-bold text-right whitespace-nowrap">
                        CURRENT RUN RATE
                      </td>
                      <td className="dsa-y border border-black px-2 py-0.5 font-bold font-mono tabular-nums text-right whitespace-nowrap">
                        {report.monthlyTarget > 0 ? formatDsaPct(report.currentRunRate) : '0,00%'}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <table className="text-xs w-56 text-slate-900">
                  <tbody>
                    <tr>
                      <td className="py-0.5 pr-4 font-bold">Sales</td>
                      <td className="py-0.5 text-right font-mono tabular-nums font-bold">
                        {formatDsaInt(report.totals.grossSales, true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 font-bold">TKT</td>
                      <td className="py-0.5 text-right font-mono tabular-nums font-bold">
                        {formatDsaInt(report.totals.tickets, true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 font-bold">Reg Lykone</td>
                      <td className="py-0.5 text-right font-mono tabular-nums font-bold">
                        {formatDsaInt(report.regLykoneTotal, true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 font-bold">Large Riche</td>
                      <td className="py-0.5 text-right font-mono tabular-nums font-bold">
                        {formatDsaInt(report.largeRicheTotal, true)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="overflow-x-auto border border-black rounded-sm">
              <table className="w-max border-collapse text-[11px]">
                <thead>
                  <tr>
                    <th rowSpan={3} className="sticky left-0 z-20 dsa-g border border-black px-1.5 py-2 font-bold w-9">
                      <span className="dsa-vtext inline-block">DATE</span>
                    </th>
                    <th colSpan={4} className="dsa-g border border-black px-2 py-1 font-bold text-center whitespace-nowrap">
                      {report.periodLabel}
                    </th>
                    <th className="dsa-o border border-black px-2 py-1 font-bold text-right font-mono tabular-nums whitespace-nowrap">
                      80.000
                    </th>
                    <th className="bg-white border border-black px-2 py-1" />
                    <th colSpan={10} className="bg-white border border-black px-2 py-1" />
                    <th colSpan={45} className="dsa-y border border-black px-2 py-1 font-bold text-center whitespace-nowrap">
                      SOLD PRODUCT (PRODUK YANG TERJUAL)
                    </th>
                    <th colSpan={12} className="bg-white border border-black px-2 py-1" />
                  </tr>
                  <tr>
                    <th rowSpan={2} className="dsa-y border border-black px-2 py-1 font-bold whitespace-nowrap">
                      TARGET<br />HARIAN
                    </th>
                    <th rowSpan={2} className="dsa-y border border-black px-2 py-1 font-bold whitespace-nowrap">
                      TARGET<br />TICKET
                    </th>
                    <th rowSpan={2} className="dsa-y border border-black px-2 py-1 font-bold whitespace-nowrap">
                      GROSS SLS POS
                    </th>
                    <th rowSpan={2} className="dsa-y border border-black px-2 py-1 font-bold whitespace-nowrap">
                      NET SLS - POS
                    </th>
                    <th rowSpan={2} className="dsa-y border border-black px-2 py-1 font-bold whitespace-nowrap">
                      TICKETS
                    </th>
                    <th rowSpan={2} className="dsa-y border border-black px-2 py-1 font-bold whitespace-nowrap">
                      APT
                    </th>
                    <th colSpan={2} className="dsa-y border border-black px-2 py-1 font-bold">
                      PRODUCT USE
                    </th>
                    <th colSpan={2} className="dsa-y border border-black px-2 py-1 font-bold">
                      BOTTLE USED
                    </th>
                    <th colSpan={2} className="dsa-y border border-black px-2 py-1 font-bold">
                      RERUN BOTOL
                    </th>
                    <th colSpan={2} className="dsa-y border border-black px-2 py-1 font-bold">
                      RERUN PRODUCT
                    </th>
                    <th colSpan={2} className="dsa-y border border-black px-2 py-1 font-bold">
                      RATIO
                    </th>
                    <th colSpan={45} className="dsa-o border border-black px-2 py-1 font-bold">
                      SOLD PRODUCT (PRODUK YANG TERJUAL)
                    </th>
                    <th colSpan={4} className="dsa-y border border-black px-2 py-1 font-bold">
                      Go Resto
                    </th>
                    <th colSpan={4} className="dsa-y border border-black px-2 py-1 font-bold">
                      GRAB
                    </th>
                    <th colSpan={4} className="dsa-y border border-black px-2 py-1 font-bold">
                      SHOPEE FOOD
                    </th>
                  </tr>
                  <tr>
                    {[
                      'BS', 'WS/WZ', 'BS', 'WS/WZ', 'BS', 'WZ/WS', 'BS', 'WZ/WS', 'GRBTL', 'RTBTL',
                      'DUBAY CHEWY',
                      'BB BS', 'BB WS', 'RCH BS', 'RCH WS', 'REG BS', 'REG WS', 'LRG BS', 'LRG WS',
                      'LYK-R BS', 'LYK-R WS', 'LYK-G BS', 'LYK-G WS', 'TTL LYK BS', 'TTL LYK WS',
                      'THP BS250', 'THP BS500', 'THP WS250', 'THP WS500', 'TTL THP',
                      'STRW', 'PEACH', 'TTL SMT',
                      'MANGO', 'MGO-LNG', 'KIWEE', 'KIW-LNG', 'DRAGON', 'DRG-LYC', 'TTL COL',
                      '330 COOKIE', '330 ICHI', '330 MATCHA', '330 PLAIN',
                      '100 COOKIE', '100 ICHI', '100 MATCHA', '100 PLAIN', 'TTL YGL',
                      'CRUNCH', 'FRUIT', 'SAUCE',
                      'PRS BND', 'PRS NRM', 'TTL PRS',
                      'BTL', 'TKT', 'CUP', 'TRANS',
                      'BTL', 'TKT', 'CUP', 'TRANS',
                      'BTL', 'TKT', 'CUP', 'TRANS',
                    ].map((hdr, idx) => (
                      <th
                        key={`${hdr}-${idx}`}
                        className={`border border-black px-1.5 py-1 font-bold whitespace-nowrap ${
                          idx === 8 || idx === 9 ? 'dsa-y' : 'dsa-o'
                        }`}
                      >
                        {hdr}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.weeks.map((week) => (
                    <React.Fragment key={`w-${week.weekIndex}`}>
                      {week.days.map((d) =>
                        renderS1Row(d, String(d.day), d.isWeekend ? 'dsa-wk-row' : 'bg-white', false, d.isWeekend)
                      )}
                      {renderS1Row(week.totals, week.label, 'dsa-navy font-bold', true)}
                    </React.Fragment>
                  ))}
                  {renderS1Row(report.totals, 'TTL', 'dsa-navy font-bold', true)}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SHEET 2 */}
        {activeSheet === 2 && (
          <div className="p-4 space-y-4">
            <div className="text-xs space-y-0.5 text-slate-900">
              <p>
                <span className="font-bold">TARGET MONTH :</span> {report.periodLabel}
              </p>
              <p>
                <span className="font-bold">OUTLET :</span> {outletDisplay}
              </p>
            </div>

            <div className="overflow-x-auto border border-black rounded-sm">
              <table className="w-max min-w-full border-collapse text-[11px]">
                <thead>
                  <tr className="dsa-teal">
                    {[
                      'TGL', 'HARI', 'S/T', 'PER', 'TARGET', 'NET', `V/X (${ex.bonusDailyPct}%)`,
                      `BONUS (${ex.bonusDailyPct}%)`, 'Column2', '1,25%', 'RP', '1,25%',
                      'CURRENT RATE', 'T NET', 'ACHIEV', 'BANDING', 'SELISIH', 'SEL RUP',
                    ].map((h, i) => (
                      <th
                        key={`${h}-${i}`}
                        className={`border border-black px-2 py-1.5 font-bold whitespace-nowrap ${
                          i === 6 || i === 8 ? 'dsa-olive' : 'dsa-teal'
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.days.map((d) => (
                    <React.Fragment key={`s2-${d.day}`}>
                      <tr className="bg-white">
                        <td
                          rowSpan={2}
                          className={`border border-black px-2 py-0.5 text-center font-bold ${
                            d.isWeekend ? 'dsa-wk' : 'bg-white'
                          }`}
                        >
                          {d.day}
                        </td>
                        <td
                          rowSpan={2}
                          className={`border border-black px-2 py-0.5 text-center font-bold whitespace-nowrap ${
                            d.isWeekend ? 'dsa-wk' : 'bg-white'
                          }`}
                        >
                          {d.dayName}
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-center font-semibold">
                          SEST
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums">
                          {formatDsaPct(d.targetPct)}
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums">
                          {formatDsaInt(d.targetHarian, true)}
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums">
                          {formatDsaInt(d.nettSales, true)}
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-center font-bold">
                          {d.bonusMet ? 'V' : 'X'}
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums">
                          {formatDsaInt(d.bonusDaily, true)}
                        </td>
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                      </tr>
                      <tr className="bg-slate-50/70">
                        <td className="border border-black px-1.5 py-0.5 text-center font-semibold">
                          TEST
                        </td>
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums font-semibold">
                          {formatDsaInt(d.mtdNett, true)}
                        </td>
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5" />
                        <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums font-semibold">
                          {formatDsaInt(d.mtdNett, true)}
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums">
                          {formatDsaPct(d.achiev)}
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums">
                          {formatDsaPct(d.banding)}
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums">
                          {formatDsaPct(d.selisihPct)}
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-right font-mono tabular-nums">
                          {formatDsaInt(d.selisihRupiah, true)}
                        </td>
                      </tr>
                    </React.Fragment>
                  ))}
                  <tr className="dsa-grey font-bold">
                    <td colSpan={3} className="border border-black px-2 py-1 text-center">
                      TOTAL
                    </td>
                    <td className="border border-black px-1.5 py-1 text-right font-mono tabular-nums">
                      100,00%
                    </td>
                    <td className="border border-black px-1.5 py-1 text-right font-mono tabular-nums">
                      {formatDsaInt(report.monthlyTarget, true)}
                    </td>
                    <td className="border border-black px-1.5 py-1 text-right font-mono tabular-nums">
                      {formatDsaInt(report.totals.nettSales, true)}
                    </td>
                    <td className="border border-black px-1.5 py-1" />
                    <td className="border border-black px-1.5 py-1 text-right font-mono tabular-nums">
                      {formatDsaInt(report.totalDailyBonus, true)}
                    </td>
                    <td colSpan={5} className="border border-black px-1.5 py-1 text-right text-[10px]">
                      Bonus {ex.bonusMonthlyPct}%: {formatDsaRp(report.monthlyBonusAmount, false)}
                    </td>
                    <td className="border border-black px-1.5 py-1 text-right font-mono tabular-nums">
                      {formatDsaInt(report.totals.nettSales, true)}
                    </td>
                    <td className="border border-black px-1.5 py-1 text-right font-mono tabular-nums">
                      {formatDsaPct(report.currentRunRate)}
                    </td>
                    <td className="border border-black px-1.5 py-1 text-right font-mono tabular-nums">
                      100,00%
                    </td>
                    <td className="border border-black px-1.5 py-1 text-right font-mono tabular-nums">
                      {formatDsaPct(report.currentRunRate - 1)}
                    </td>
                    <td className="border border-black px-1.5 py-1 text-right font-mono tabular-nums">
                      {formatDsaInt(report.totals.nettSales - report.monthlyTarget, true)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="text-[11px] text-slate-700 space-y-0.5 leading-snug bg-slate-50 border border-slate-200 rounded-lg p-3">
              <p className="font-bold">NOTE :</p>
              <p>BONUS DIHITUNG BERDASARKAN PENJUALAN NETT SALES</p>
              <p>
                UNTUK MENCAPAI BONUS HARIAN OUTLET HARUS MENCAPAI TARGET HARIAN MINIMAL {minDays}{' '}
                HRI
              </p>
              <p>
                APABILA TARGET HARIAN HANYA TERCAPAI {minDays - 1} HARI MAKA BONUS HARIAN NYA HANGUS
              </p>
              <p>
                APABILA TARGET HARIAN TIDAK TERCAPAI SELAMA {minDays} HARI TETAPI TOTAL PENJUALANNYA
                MELAMPUI TARGET SEBULAN OUTLET MASIH MENDAPATKAN BONUS SEBESAR {ex.bonusMonthlyPct}%
                DARI TOTAL PENJUALANNYA.
              </p>
              <p className="pt-1 font-semibold">
                V = TANDA TERCAPAI · X = TANDA TIDAK TERCAPAI · SEST = SINGLE ESTIMATE · TEST =
                TOTAL AGAIN ESTIMATE
              </p>
            </div>
          </div>
        )}

        {/* SHEET 3 */}
        {activeSheet === 3 && (
          <div className="p-4 space-y-4">
            <div className="text-xs space-y-0.5 text-slate-900">
              <h2 className="text-base font-bold">
                {ex.titleSheet3 || 'Daily Summary Report Sales Sour Sally'}
              </h2>
              <p>
                <span className="font-semibold">Nama Outlet :</span> {outletDisplay}
              </p>
              <p>
                <span className="font-semibold">Periode Bulan :</span> {report.periodLabel}
              </p>
            </div>

            <div className="overflow-x-auto border border-black rounded-sm">
              <table className="w-max border-collapse text-[11px]">
                <thead>
                  <tr>
                    <th colSpan={14} className="dsa-mint border border-black px-2 py-1 font-bold text-center">
                      SUMMARY REPORT
                    </th>
                    <th colSpan={14} className="dsa-red border border-black px-2 py-1 font-bold text-center">
                      Diisi Berdasarkan SETTLEMENT MASING MASING EDC DAN APLIKASI
                    </th>
                    <th rowSpan={2} className="dsa-gold border border-black px-2 py-1 font-bold text-center whitespace-nowrap">
                      Total Sales
                    </th>
                    <th rowSpan={2} className="dsa-gold border border-black px-2 py-1 font-bold text-center whitespace-nowrap">
                      Selisih Total dengan Gross Sales
                    </th>
                  </tr>
                  <tr>
                    {DSA_SHEET3_COLS.slice(0, 28).map((c, idx) => {
                      const cNum = idx + 1;
                      const isDelivery = cNum >= 25 && cNum <= 27;
                      return (
                        <th
                          key={c.key}
                          className={`border border-black px-2 py-1 font-bold whitespace-nowrap ${
                            isDelivery ? 'dsa-deliv' : cNum <= 13 ? 'dsa-wk' : 'dsa-gold'
                          }`}
                        >
                          {c.label}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {report.days.map((d) => (
                    <tr key={`s3-${d.day}`} className="bg-white hover:bg-slate-50">
                      {s3FieldOrder.map((field) => {
                        if (field === 'day') {
                          return (
                            <td
                              key={`${d.day}-${field}`}
                              className="sticky left-0 z-10 bg-white border border-black px-1.5 py-0.5 text-center font-semibold"
                            >
                              {d.day}
                            </td>
                          );
                        }
                        if (field === 'tickets') {
                          return (
                            <td
                              key={`${d.day}-${field}`}
                              className="border border-black px-1.5 py-0.5 text-center font-mono tabular-nums"
                            >
                              {d.tickets > 0 ? d.tickets : '-'}
                            </td>
                          );
                        }
                        return (
                          <td
                            key={`${d.day}-${field}`}
                            className={`border border-black px-1.5 py-0.5 text-right font-mono tabular-nums whitespace-nowrap ${
                              field === 's3TotalVoucher' ||
                              field === 's3TotalCard' ||
                              field === 's3TotalSales'
                                ? 'font-semibold'
                                : ''
                            }`}
                          >
                            {formatDsaRp(d[field] as number)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="dsa-grey font-bold">
                    {s3FieldOrder.map((field) => {
                      if (field === 'day') {
                        return (
                          <td
                            key={`ttl-${field}`}
                            className="sticky left-0 z-10 dsa-grey border border-black px-1.5 py-1 text-center"
                          >
                            TTL
                          </td>
                        );
                      }
                      if (field === 'tickets') {
                        return (
                          <td
                            key={`ttl-${field}`}
                            className="border border-black px-1.5 py-1 text-center font-mono tabular-nums"
                          >
                            {formatDsaInt(report.totals.tickets, true)}
                          </td>
                        );
                      }
                      return (
                        <td
                          key={`ttl-${field}`}
                          className="border border-black px-1.5 py-1 text-right font-mono tabular-nums whitespace-nowrap"
                        >
                          {formatDsaRp(report.totals[field] as number, false)}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="text-[11px] italic text-slate-600 space-y-0.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
              {DSA_SHEET3_NOTES.map((note) => (
                <p key={note}>{note}</p>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
