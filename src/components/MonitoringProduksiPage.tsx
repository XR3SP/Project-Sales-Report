import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { FormulaConfig, makeMonitoringCellId } from '../types/formula';
import {
  MONITORING_RAW_MATERIALS,
  MonitoringConfig,
  MonitoringDataMap,
  MonitoringDayManualInput,
  RawMaterialKey,
  StockBtlGramPair,
  TotalVsUsageInputs,
  YogurtVariantTriplet,
} from '../types/monitoring';
import {
  MonitoringDayRow,
  buildMonitoringMonthReport,
  createEmptyMonitoringDayInput,
  loadMonitoringConfig,
  loadMonitoringData,
  saveMonitoringData,
} from '../utils/monitoringStorage';
import { exportMonitoringToExcel } from '../utils/monitoringExport';
import { formatRuleExpression } from '../utils/formulaEngine';
import { getTodayISO } from '../utils/salesStorage';

interface MonitoringProduksiPageProps {
  entries: SalesEntry[];
  settings: AppSettings;
  formulas: FormulaConfig;
  onOpenInputSales: () => void;
  onNotify: (message: string) => void;
  activeOutletId?: string;
  cloudMonitoringData?: MonitoringDataMap;
  cloudMonitoringConfig?: MonitoringConfig | null;
  onCloudMonitoringDataChange?: (next: MonitoringDataMap) => void;
}

const cellInputClass =
  'w-16 h-6 px-1 text-[11px] text-right font-mono tabular-nums bg-transparent hover:bg-white/70 focus:bg-white border border-transparent focus:border-teal-700 rounded-xs focus:outline-none text-black';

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

function sanitizeNumInput(raw: string): string {
  let cleaned = raw.replace(/,/g, '.').replace(/[^\d.-]/g, '');
  const isNeg = cleaned.startsWith('-');
  cleaned = cleaned.replace(/-/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  return (isNeg ? '-' : '') + cleaned.slice(0, 12);
}

function fmtNum(val: number): string {
  if (val === 0) return '0';
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(val);
}

function fmtDecimal2(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

type TripletFieldKey =
  | 'produksiBatch'
  | 'transferInBtl'
  | 'transferOutBtl'
  | 'transferInGram'
  | 'produksiFisik'
  | 'perhitunganSistem'
  | 'totalStock'
  | 'rerunQty'
  | 'selisihPenjualan'
  | 'aktualVsSistemQty'
  | 'konversiBotol'
  | 'aktualVsSistemPct'
  | 'variance';

type StockPairFieldKey = 'stockAktualBs' | 'stockAktualWz' | 'stockAktualOther';

export const MonitoringProduksiPage: React.FC<MonitoringProduksiPageProps> = ({
  entries,
  settings,
  formulas,
  onOpenInputSales,
  onNotify,
  activeOutletId,
  cloudMonitoringData,
  cloudMonitoringConfig,
  onCloudMonitoringDataChange,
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

  const [config, setConfig] = useState<MonitoringConfig>(
    () => cloudMonitoringConfig ?? loadMonitoringConfig()
  );
  const [manualData, setManualData] = useState<MonitoringDataMap>(
    () => cloudMonitoringData ?? loadMonitoringData()
  );
  const [weekFilter, setWeekFilter] = useState<number>(0); // 0 = all weeks
  const [exporting, setExporting] = useState<boolean>(false);

  const outletDisplay = (settings.outletName?.trim() || config.storeName.trim() || 'OUTLET').toUpperCase();

  useEffect(() => {
    if (cloudMonitoringConfig) {
      setConfig(cloudMonitoringConfig);
    }
  }, [cloudMonitoringConfig]);

  useEffect(() => {
    if (cloudMonitoringData) {
      setManualData(cloudMonitoringData);
    }
  }, [activeOutletId, cloudMonitoringData]);

  useEffect(() => {
    saveMonitoringData(manualData);
    if (onCloudMonitoringDataChange && manualData !== cloudMonitoringData) {
      onCloudMonitoringDataChange(manualData);
    }
  }, [manualData, onCloudMonitoringDataChange, cloudMonitoringData]);

  const ml = settings.monitoringLabels;

  const vLabels = useMemo(() => {
    const b = settings.gramasi.rows.black?.trim().toUpperCase();
    const w = settings.gramasi.rows.white?.trim().toUpperCase();
    const o = settings.gramasi.rows.extra?.trim().toUpperCase();
    return {
      bs: ml?.variantBs?.trim() || (!b || b === 'BLACK' ? 'BS' : b),
      wz: ml?.variantWz?.trim() || (!w || w === 'WHITE' ? 'WZ/WS' : w),
      other: ml?.variantOther?.trim() || o || '?',
    };
  }, [settings.gramasi.rows, ml]);

  const report = useMemo(
    () => buildMonitoringMonthReport(entries, selectedMonth, manualData, settings, formulas),
    [entries, selectedMonth, manualData, settings, formulas]
  );

  const visibleWeeks = useMemo(
    () =>
      weekFilter === 0
        ? report.weeks
        : report.weeks.filter((w) => w.weekIndex === weekFilter),
    [report.weeks, weekFilter]
  );

  const updateTripletField = (
    dateISO: string,
    field: TripletFieldKey,
    subKey: keyof YogurtVariantTriplet,
    value: string
  ) => {
    setManualData((prev) => {
      const existing: MonitoringDayManualInput =
        prev[dateISO] ?? createEmptyMonitoringDayInput();
      return {
        ...prev,
        [dateISO]: {
          ...existing,
          [field]: {
            ...existing[field],
            [subKey]: sanitizeNumInput(value),
          },
        },
      };
    });
  };

  const updateUsage6Field = (
    dateISO: string,
    subKey: keyof TotalVsUsageInputs,
    value: string
  ) => {
    setManualData((prev) => {
      const existing: MonitoringDayManualInput =
        prev[dateISO] ?? createEmptyMonitoringDayInput();
      return {
        ...prev,
        [dateISO]: {
          ...existing,
          totalVsUsage: {
            ...existing.totalVsUsage,
            [subKey]: sanitizeNumInput(value),
          },
        },
      };
    });
  };

  const updateStockPairField = (
    dateISO: string,
    field: StockPairFieldKey,
    subKey: keyof StockBtlGramPair,
    value: string
  ) => {
    setManualData((prev) => {
      const existing: MonitoringDayManualInput =
        prev[dateISO] ?? createEmptyMonitoringDayInput();
      const currentPair = existing[field] ?? { btl: '', gram: '' };
      return {
        ...prev,
        [dateISO]: {
          ...existing,
          [field]: {
            ...currentPair,
            [subKey]: sanitizeNumInput(value),
          },
        },
      };
    });
  };

  const updateRawMaterialField = (
    dateISO: string,
    rmKey: RawMaterialKey,
    flowKey: 'stock' | 'masuk' | 'terpakai',
    value: string
  ) => {
    setManualData((prev) => {
      const existing: MonitoringDayManualInput =
        prev[dateISO] ?? createEmptyMonitoringDayInput();
      return {
        ...prev,
        [dateISO]: {
          ...existing,
          rawMaterials: {
            ...existing.rawMaterials,
            [rmKey]: {
              ...existing.rawMaterials[rmKey],
              [flowKey]: sanitizeNumInput(value),
            },
          },
        },
      };
    });
  };

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportMonitoringToExcel(report, config, settings);
      onNotify(`Berhasil mengunduh file Excel Monitoring (${report.monthLabelUpper}).`);
    } catch {
      onNotify('Gagal mengekspor file Excel Monitoring. Silakan coba lagi.');
    } finally {
      setExporting(false);
    }
  };

  const renderStandardSubHeaders = (prefix: string, rowSpan = 2) => (
    <>
      <th
        rowSpan={rowSpan}
        className="bg-black text-white border border-black py-1 px-1.5 text-center font-bold min-w-[58px]"
      >
        {vLabels.bs}
      </th>
      <th
        rowSpan={rowSpan}
        className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[58px]"
      >
        {vLabels.wz}
      </th>
      <th
        key={`${prefix}-ot`}
        rowSpan={rowSpan}
        className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[54px]"
      >
        {vLabels.other}
      </th>
    </>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {ml?.pageTitle || 'Monitoring Produksi & Pemakaian Yogurt'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tampilan, warna, dan urutan kolom disamakan dengan format sheet monitoring produksi.
            Penjualan dan stok aktual ditarik otomatis dari{' '}
            <strong>{settings.pageLabels?.inputTabLabel || 'Input Sales'}</strong>.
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

      {/* Filter & Store Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <p className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Store / Outlet
            </p>
            <div className="w-full h-9 px-3 flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-xs sm:text-sm font-semibold uppercase text-slate-900 truncate">
                {outletDisplay}
              </span>
              <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                Dari Pengaturan
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="mon-month"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Bulan Periode
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedMonth((m) => shiftMonth(m, -1));
                  setWeekFilter(0);
                }}
                aria-label="Bulan sebelumnya"
                className="w-9 h-9 inline-flex items-center justify-center bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-slate-700 cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <input
                id="mon-month"
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedMonth(e.target.value);
                    setWeekFilter(0);
                  }
                }}
                className="flex-1 min-w-0 h-9 px-2.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              />
              <button
                type="button"
                onClick={() => {
                  setSelectedMonth((m) => shiftMonth(m, 1));
                  setWeekFilter(0);
                }}
                aria-label="Bulan berikutnya"
                className="w-9 h-9 inline-flex items-center justify-center bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-slate-700 cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="mon-week"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Tampilkan Minggu
            </label>
            <select
              id="mon-week"
              value={weekFilter}
              onChange={(e) => setWeekFilter(Number(e.target.value))}
              className="w-full h-9 px-2.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <option value={0}>Semua Minggu ({report.weeks.length} minggu)</option>
              {report.weeks.map((w) => (
                <option key={w.weekIndex} value={w.weekIndex}>
                  Minggu {w.weekIndex}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Summary KPI Strip */}
      <section
        aria-label="Ringkasan Monitoring Produksi"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Total Penjualan {vLabels.bs} (Gram)
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {fmtNum(report.monthlyPenjualanTotals.bs)}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">gr</span>
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Total Penjualan {vLabels.wz} (Gram)
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {fmtNum(report.monthlyPenjualanTotals.wz)}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">gr</span>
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
        </div>
      </section>

      {report.entryDayCount === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet
              className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Belum ada data Input Sales pada {report.monthLabelUpper}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Penjualan menu gramasi dan stok aktual akan terisi otomatis setelah laporan harian
                disimpan di Input Sales.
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

      {/* Weekly Blocks */}
      {visibleWeeks.map((week) => {
        const sumResolvedTriplet = (fieldKey: string) =>
          week.days.reduce(
            (acc, d) => {
              const t = d.resolvedTriplets[fieldKey];
              acc.bs += t?.bs ?? 0;
              acc.wz += t?.wz ?? 0;
              acc.other += t?.other ?? 0;
              return acc;
            },
            { bs: 0, wz: 0, other: 0 }
          );

        const sumResolvedStock = (variant: 'bs' | 'wz' | 'other') =>
          week.days.reduce(
            (acc, d) => {
              const p = d.resolvedStockAktual[variant];
              acc.btl += p?.btl ?? 0;
              acc.gram += p?.gram ?? 0;
              return acc;
            },
            { btl: 0, gram: 0 }
          );

        const totBatch = sumResolvedTriplet('produksiBatch');
        const totTrInBtl = sumResolvedTriplet('transferInBtl');
        const totTrOutBtl = sumResolvedTriplet('transferOutBtl');
        const totTrInGram = sumResolvedTriplet('transferInGram');
        const totFisik = sumResolvedTriplet('produksiFisik');
        const totSistem = sumResolvedTriplet('perhitunganSistem');
        const totStockBs = sumResolvedStock('bs');
        const totStockWz = sumResolvedStock('wz');
        const totStockOther = sumResolvedStock('other');
        const totTotalStock = sumResolvedTriplet('totalStock');
        const totRerun = sumResolvedTriplet('rerunQty');
        const totSelisih = sumResolvedTriplet('selisihPenjualan');
        const totAktQty = sumResolvedTriplet('aktualVsSistemQty');
        const totKonvBtl = sumResolvedTriplet('konversiBotol');
        const totAktPct = sumResolvedTriplet('aktualVsSistemPct');
        const totUsage = week.days.reduce(
          (acc, d) => {
            acc.bs += d.resolvedUsage.bs;
            acc.bsPct += d.resolvedUsage.bsPct;
            acc.wz += d.resolvedUsage.wz;
            acc.wzPct += d.resolvedUsage.wzPct;
            acc.other += d.resolvedUsage.other;
            acc.otherPct += d.resolvedUsage.otherPct;
            return acc;
          },
          { bs: 0, bsPct: 0, wz: 0, wzPct: 0, other: 0, otherPct: 0 }
        );
        const totVariance = sumResolvedTriplet('variance');

        const rerunPctBs =
          totSistem.bs > 0 ? Math.round((totRerun.bs / totSistem.bs) * 100) : 0;
        const rerunPctWz =
          totSistem.wz > 0 ? Math.round((totRerun.wz / totSistem.wz) * 100) : 0;
        const rerunPctOther =
          totSistem.other > 0 ? Math.round((totRerun.other / totSistem.other) * 100) : 0;

        const renderEditableTripletCells = (
          day: MonitoringDayRow,
          field: TripletFieldKey,
          values: YogurtVariantTriplet,
          bgClass = 'bg-white',
          formatMode: 'normal' | 'decimal2' | 'pct' = 'normal'
        ) => {
          const keys: (keyof YogurtVariantTriplet)[] = ['bs', 'wz', 'other'];
          return keys.map((k) => {
            const cid = makeMonitoringCellId(field, k);
            const isFx = Boolean(day.formulaCells[cid]);
            const resolvedVal = day.resolvedTriplets[field]?.[k] ?? 0;
            const formattedVal =
              formatMode === 'decimal2'
                ? fmtDecimal2(resolvedVal)
                : formatMode === 'pct'
                  ? `${fmtNum(resolvedVal)}%`
                  : fmtNum(resolvedVal);
            return (
              <td
                key={`${field}-${k}`}
                className={`border border-black p-0.5 ${bgClass} ${
                  isFx && day.dateISO ? 'ring-1 ring-inset ring-teal-700' : ''
                }`}
              >
                {day.dateISO ? (
                  isFx ? (
                    <div
                      title={`Formula aktif: ${formatRuleExpression(formulas, cid, settings)}`}
                      className="w-16 h-6 px-1 text-[11px] flex items-center justify-end font-mono tabular-nums font-semibold text-black"
                    >
                      {formattedVal}
                    </div>
                  ) : (
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`${field} ${k} ${day.dateISO}`}
                      value={values[k]}
                      placeholder={formatMode === 'decimal2' ? '0,00' : '0'}
                      onChange={(e) =>
                        updateTripletField(day.dateISO!, field, k, e.target.value)
                      }
                      className={cellInputClass}
                    />
                  )
                ) : (
                  <div className="h-6 px-1 text-[11px] flex items-center justify-end font-mono text-black">
                    {formatMode === 'decimal2' ? '0,00' : '0'}
                  </div>
                )}
              </td>
            );
          });
        };

        const renderTotalTripletCells = (
          totals: { bs: number; wz: number; other: number },
          bgClass = 'bg-white text-black',
          formatMode: 'normal' | 'decimal2' | 'pct' = 'normal'
        ) => {
          const fmt = (v: number) =>
            formatMode === 'decimal2'
              ? fmtDecimal2(v)
              : formatMode === 'pct'
                ? `${fmtNum(v)}%`
                : fmtNum(v);
          return (
            <>
              <td
                className={`border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold ${bgClass}`}
              >
                {fmt(totals.bs)}
              </td>
              <td
                className={`border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold ${bgClass}`}
              >
                {fmt(totals.wz)}
              </td>
              <td
                className={`border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold ${bgClass}`}
              >
                {fmt(totals.other)}
              </td>
            </>
          );
        };

        return (
          <section
            key={`week-${week.weekIndex}`}
            className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5"
          >
            {/* Week Header Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-semibold text-slate-900">
                <span>Minggu {week.weekIndex}</span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-600 font-medium">
                  BULAN: {report.monthLabelUpper}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-600 font-medium">
                  STORE: {outletDisplay}
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ClipboardCheck className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>Format sesuai PDF (78 kolom)</span>
              </div>
            </div>

            {/* TOP MONITORING TABLE (78 Columns exact PDF order & colors) */}
            <div className="overflow-x-auto border border-slate-300 rounded-lg bg-white">
              <table className="w-max border-collapse text-[11px]">
                <thead>
                  {/* ROW 1: Top Banners */}
                  <tr>
                    <th className="sticky left-0 z-20 bg-white text-black py-1 px-2.5 text-left font-bold min-w-[165px] border-r border-slate-200">
                      BULAN : {report.monthLabelUpper}
                    </th>
                    <th
                      colSpan={9}
                      className="bg-[#ED7D31] text-black border border-black py-1 px-2 text-center font-bold"
                    >
                      {ml?.bannerProduksi || 'WAJIB DI ISI ( UNTUK STORE YANG PRODUKSI SENDIRI DI OUTLET )'}
                    </th>
                    {/* Col 11: Gap 1 */}
                    <th className="w-4 bg-white border-0" aria-hidden="true" />
                    <th
                      colSpan={9}
                      className="bg-white text-black border border-black py-1 px-2 text-center font-bold"
                    >
                      {ml?.bannerHasilJadi || 'PERHITUNGAN HASIL JADI'}
                    </th>
                    <th colSpan={3} className="bg-white border-0" aria-hidden="true" />
                    <th
                      colSpan={6}
                      className="bg-[#ED7D31] text-black border border-black py-1 px-2 text-center font-bold"
                    >
                      {ml?.bannerWajib1 || 'WAJIB DI ISI'}
                    </th>
                    <th colSpan={3} className="bg-white border-0" aria-hidden="true" />
                    <th
                      colSpan={3}
                      className="bg-[#ED7D31] text-black border border-black py-1 px-2 text-center font-bold"
                    >
                      {ml?.bannerWajib2 || 'WAJIB DI ISI'}
                    </th>
                    <th
                      colSpan={6}
                      className="bg-white text-black border border-black py-1 px-2 text-center font-bold"
                    >
                      {ml?.bannerSelisih || 'SELISIH'}
                    </th>
                    <th colSpan={3} className="bg-white border-0" aria-hidden="true" />
                    {/* Col 45: Gap 2 */}
                    <th className="w-4 bg-white border-0" aria-hidden="true" />
                    <th colSpan={12} className="bg-white border-0" aria-hidden="true" />
                    <th
                      colSpan={21}
                      className="bg-white text-black border border-black py-1 px-2 text-center font-bold"
                    >
                      {ml?.bannerBahanBaku || 'Penggunaan Bahan Baku'}
                    </th>
                  </tr>

                  {/* ROW 2: Store Name + Group Titles */}
                  <tr>
                    <th className="sticky left-0 z-20 bg-white text-black py-1 px-2.5 text-left font-bold border-r border-slate-200">
                      STORE : {outletDisplay}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.produksiBatch || 'PRODUKSI / BACTH'}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.transferInBtl || 'TRANSFER IN (BTL)'}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.transferOutBtl || 'TRANSFER OUT (BTL)'}
                    </th>
                    {/* Col 11: Gap 1 */}
                    <th className="w-4 bg-white border-0" aria-hidden="true" />
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.transferInGram || 'TRANSFER IN'}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.produksiFisik || 'PRODUKSI SESUAI FISIK'}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.perhitunganSistem || 'PERHITUNGAN SISTEM'}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.penjualan || 'penjualan'}
                    </th>
                    <th colSpan={2} className="bg-black text-white border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.stockAktualBs || `Stock Aktual ${vLabels.bs}`}
                    </th>
                    <th colSpan={2} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.stockAktualWz || `stock Aktual ${vLabels.wz}`}
                    </th>
                    <th colSpan={2} className="bg-[#FF9999] text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.stockAktualOther || `stock Aktual ${vLabels.other === '?' ? 'PINK' : vLabels.other}`}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold leading-tight">
                      {ml?.groups.totalStock || 'TOTAL STOCK KONVERSI KE GRAM'}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.rerunQty || 'OUT RERUN'}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.selisihPenjualan || 'SELISIH PENJUALAN'}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.aktualVsSistemQty || 'AKTUAL VS SISTEM'}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold leading-tight">
                      {ml?.groups.konversiBotol || 'TOTAL STOCK AKTUAL KONVERSI BOTOL'}
                    </th>
                    {/* Col 45: Gap 2 */}
                    <th className="w-4 bg-white border-0" aria-hidden="true" />
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.aktualVsSistemPct || '% aktul vs sistem'}
                    </th>
                    <th colSpan={6} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.totalVsUsage || 'TOTAL VS USAGE'}
                    </th>
                    <th colSpan={3} className="bg-white text-black border border-black py-1 px-2 text-center font-bold">
                      {ml?.groups.variance || 'variance'}
                    </th>
                    {MONITORING_RAW_MATERIALS.map((rm) => {
                      const cls =
                        rm.headerTone === 'black'
                          ? 'bg-black text-white'
                          : rm.headerTone === 'pink'
                            ? 'bg-[#FF9999] text-black'
                            : 'bg-white text-black';
                      return (
                        <th
                          key={rm.key}
                          colSpan={3}
                          className={`${cls} border border-black py-1 px-2 text-center font-bold`}
                        >
                          {ml?.rawMaterials?.[rm.key] || rm.label}
                        </th>
                      );
                    })}
                  </tr>

                  {/* ROW 3: Subheaders + WAJIB DI ISI (SATUAN GR) */}
                  <tr>
                    <th
                      rowSpan={2}
                      className="sticky left-0 z-20 bg-white text-black border border-black py-1.5 px-2.5 text-center font-bold"
                    >
                      {ml?.hariTglHeader || 'Hari/Tgl'}
                    </th>
                    {renderStandardSubHeaders('batch')}
                    {renderStandardSubHeaders('trinbtl')}
                    {renderStandardSubHeaders('troutbtl')}
                    {/* Col 11: Gap 1 */}
                    <th rowSpan={2} className="w-4 bg-white border-0" aria-hidden="true" />
                    {renderStandardSubHeaders('tringr')}
                    {/* Cols 15..17: Orange banner above BS / WZ / ? */}
                    <th
                      colSpan={3}
                      className="bg-[#ED7D31] text-black border border-black py-0.5 px-1.5 text-center text-[10px] font-bold"
                    >
                      {ml?.bannerSatuanGr || 'WAJIB DI ISI ( SATUAN GR )'}
                    </th>
                    {renderStandardSubHeaders('sistem')}
                    {renderStandardSubHeaders('penj')}

                    {/* Cols 24..29: Stock Aktual BTL | GRAM */}
                    {[0, 1, 2].map((idx) => (
                      <React.Fragment key={`sa-sub-${idx}`}>
                        <th className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[54px]">
                          {ml?.subBtl || 'BTL'}
                        </th>
                        <th className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[58px]">
                          {ml?.subGram || 'GRAM'}
                        </th>
                      </React.Fragment>
                    ))}

                    {/* Cols 30..32: TOTAL STOCK KONVERSI KE GRAM (has Extra Row 4 Red 0|0|0) */}
                    {renderStandardSubHeaders('totstk', 1)}
                    {renderStandardSubHeaders('rerun')}
                    {renderStandardSubHeaders('selisih')}
                    {renderStandardSubHeaders('aktqty')}
                    {/* Cols 42..44: KONVERSI BOTOL (has Extra Row 4 0,00) */}
                    {renderStandardSubHeaders('konvbtl', 1)}
                    {/* Col 45: Gap 2 */}
                    <th rowSpan={2} className="w-4 bg-white border-0" aria-hidden="true" />
                    {renderStandardSubHeaders('aktpct')}

                    {/* Cols 49..54: TOTAL VS USAGE (6 cols) */}
                    <th
                      rowSpan={2}
                      className="bg-black text-white border border-black py-1 px-1.5 text-center font-bold min-w-[58px]"
                    >
                      {vLabels.bs}
                    </th>
                    <th
                      rowSpan={2}
                      className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[46px]"
                    >
                      %
                    </th>
                    <th
                      rowSpan={2}
                      className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[58px]"
                    >
                      {vLabels.wz}
                    </th>
                    <th
                      rowSpan={2}
                      className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[46px]"
                    >
                      %
                    </th>
                    <th
                      rowSpan={2}
                      className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[54px]"
                    >
                      {vLabels.other}
                    </th>
                    <th
                      rowSpan={2}
                      className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[46px]"
                    >
                      %
                    </th>

                    {renderStandardSubHeaders('variance')}

                    {/* Cols 58..78: Bahan Baku (Stock yellow + Masuk + Terpakai) */}
                    {MONITORING_RAW_MATERIALS.map((rm) => (
                      <React.Fragment key={`rm-sub-${rm.key}`}>
                        <th className="bg-[#FFF200] text-black border border-black py-1 px-1.5 text-center font-bold min-w-[58px]">
                          {ml?.subStock || 'Stock'}
                        </th>
                        <th
                          rowSpan={2}
                          className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[58px]"
                        >
                          {ml?.subMasuk || 'Masuk'}
                        </th>
                        <th
                          rowSpan={2}
                          className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold min-w-[58px]"
                        >
                          {ml?.subTerpakai || 'Terpakai'}
                        </th>
                      </React.Fragment>
                    ))}
                  </tr>

                  {/* ROW 4: Extra Header Row (BS/WZ/? under Fisik, RED Stock cells, 0|0|0, 0,00) */}
                  <tr>
                    {/* Under PRODUKSI SESUAI FISIK */}
                    <th className="bg-black text-white border border-black py-0.5 px-1.5 text-center font-bold min-w-[58px]">
                      {vLabels.bs}
                    </th>
                    <th className="bg-white text-black border border-black py-0.5 px-1.5 text-center font-bold min-w-[58px]">
                      {vLabels.wz}
                    </th>
                    <th className="bg-white text-black border border-black py-0.5 px-1.5 text-center font-bold min-w-[54px]">
                      {vLabels.other}
                    </th>

                    {/* 6 Red Stock Aktual cells */}
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <th
                        key={`red-sa-${i}`}
                        className="bg-[#FF0000] border border-black h-5"
                        aria-hidden="true"
                      />
                    ))}

                    {/* 3 Red cells under TOTAL STOCK KONVERSI KE GRAM */}
                    {[0, 1, 2].map((i) => (
                      <th
                        key={`red-ts-${i}`}
                        className="bg-[#FF0000] text-white border border-black py-0.5 px-1.5 text-right font-mono text-[10px] font-bold"
                      >
                        0
                      </th>
                    ))}

                    {/* 3 cells under KONVERSI BOTOL */}
                    {[0, 1, 2].map((i) => (
                      <th
                        key={`kb-00-${i}`}
                        className="bg-white text-black border border-black py-0.5 px-1.5 text-right font-mono text-[10px] font-semibold"
                      >
                        0,00
                      </th>
                    ))}

                    {/* 7 Red cells under Raw Materials Stock */}
                    {MONITORING_RAW_MATERIALS.map((rm) => (
                      <th
                        key={`red-rm-${rm.key}`}
                        className="bg-[#FF0000] border border-black h-5"
                        aria-hidden="true"
                      />
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {week.days.map((day) => {
                    const m = day.manual;
                    const renderStockAktualCells = (
                      field: StockPairFieldKey,
                      overridePair: StockBtlGramPair | undefined,
                      salesPair: { btl: number; gram: number },
                      resolvedPair: { btl: number; gram: number },
                      bgColorClass: string
                    ) => {
                      const btlVal =
                        overridePair && overridePair.btl.trim() !== ''
                          ? overridePair.btl
                          : salesPair.btl > 0
                            ? String(salesPair.btl)
                            : '';
                      const gramVal =
                        overridePair && overridePair.gram.trim() !== ''
                          ? overridePair.gram
                          : salesPair.gram > 0
                            ? String(salesPair.gram)
                            : '';

                      const cidBtl = makeMonitoringCellId(field, 'btl');
                      const cidGram = makeMonitoringCellId(field, 'gram');
                      const isFxBtl = Boolean(day.formulaCells[cidBtl]);
                      const isFxGram = Boolean(day.formulaCells[cidGram]);

                      return (
                        <>
                          <td
                            className={`border border-black p-0.5 ${bgColorClass} ${
                              isFxBtl && day.dateISO ? 'ring-1 ring-inset ring-teal-700' : ''
                            }`}
                          >
                            {day.dateISO ? (
                              isFxBtl ? (
                                <div
                                  title={`Formula aktif: ${formatRuleExpression(
                                    formulas,
                                    cidBtl,
                                    settings
                                  )}`}
                                  className="w-14 h-6 px-1 text-[11px] flex items-center justify-end font-mono tabular-nums font-semibold text-black"
                                >
                                  {fmtNum(resolvedPair.btl)}
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={btlVal}
                                  placeholder="0"
                                  onChange={(e) =>
                                    updateStockPairField(
                                      day.dateISO!,
                                      field,
                                      'btl',
                                      e.target.value
                                    )
                                  }
                                  className="w-14 h-6 px-1 text-[11px] text-right font-mono tabular-nums bg-transparent hover:bg-white/70 focus:bg-white border border-transparent focus:border-teal-700 rounded-xs focus:outline-none text-black"
                                />
                              )
                            ) : (
                              <div className="h-6 px-1 text-[11px] flex items-center justify-end font-mono text-black">
                                0
                              </div>
                            )}
                          </td>
                          <td
                            className={`border border-black p-0.5 ${bgColorClass} ${
                              isFxGram && day.dateISO ? 'ring-1 ring-inset ring-teal-700' : ''
                            }`}
                          >
                            {day.dateISO ? (
                              isFxGram ? (
                                <div
                                  title={`Formula aktif: ${formatRuleExpression(
                                    formulas,
                                    cidGram,
                                    settings
                                  )}`}
                                  className="w-16 h-6 px-1 text-[11px] flex items-center justify-end font-mono tabular-nums font-semibold text-black"
                                >
                                  {fmtNum(resolvedPair.gram)}
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={gramVal}
                                  placeholder="0"
                                  onChange={(e) =>
                                    updateStockPairField(
                                      day.dateISO!,
                                      field,
                                      'gram',
                                      e.target.value
                                    )
                                  }
                                  className={cellInputClass}
                                />
                              )
                            ) : (
                              <div className="h-6 px-1 text-[11px] flex items-center justify-end font-mono text-black">
                                0
                              </div>
                            )}
                          </td>
                        </>
                      );
                    };

                    const usageKeys: {
                      k: keyof TotalVsUsageInputs;
                      isPct: boolean;
                    }[] = [
                      { k: 'bs', isPct: false },
                      { k: 'bsPct', isPct: true },
                      { k: 'wz', isPct: false },
                      { k: 'wzPct', isPct: true },
                      { k: 'other', isPct: false },
                      { k: 'otherPct', isPct: true },
                    ];

                    return (
                      <tr key={day.displayLabel}>
                        <td className="sticky left-0 z-10 bg-white border border-black py-1 px-2.5 font-bold text-black whitespace-nowrap">
                          {day.displayLabel}
                        </td>
                        {renderEditableTripletCells(day, 'produksiBatch', m.produksiBatch)}
                        {renderEditableTripletCells(day, 'transferInBtl', m.transferInBtl)}
                        {renderEditableTripletCells(day, 'transferOutBtl', m.transferOutBtl)}

                        {/* Gap 1 */}
                        <td className="w-4 bg-white border-0" aria-hidden="true" />

                        {renderEditableTripletCells(day, 'transferInGram', m.transferInGram)}
                        {renderEditableTripletCells(
                          day,
                          'produksiFisik',
                          m.produksiFisik,
                          'bg-[#00B0F0]'
                        )}
                        {renderEditableTripletCells(
                          day,
                          'perhitunganSistem',
                          m.perhitunganSistem
                        )}

                        {/* PENJUALAN (#92D050 green) */}
                        {(['bs', 'wz', 'other'] as const).map((subKey) => {
                          const cid = makeMonitoringCellId('penjualan', subKey);
                          const isFx = Boolean(day.formulaCells[cid]);
                          return (
                            <td
                              key={`penj-${subKey}`}
                              title={
                                isFx
                                  ? `Formula aktif: ${formatRuleExpression(
                                      formulas,
                                      cid,
                                      settings
                                    )}`
                                  : 'Otomatis dari Input Sales'
                              }
                              className={`border border-black py-1 px-2 text-right font-mono tabular-nums font-semibold bg-[#92D050] text-black ${
                                isFx && day.dateISO ? 'ring-1 ring-inset ring-teal-900' : ''
                              }`}
                            >
                              {fmtNum(day.penjualanGram[subKey])}
                            </td>
                          );
                        })}

                        {/* Stock Aktual BS (#BFBFBF grey), WZ/WS & PINK (white) */}
                        {renderStockAktualCells(
                          'stockAktualBs',
                          m.stockAktualBs,
                          day.salesStockAktualBs,
                          day.resolvedStockAktual.bs,
                          'bg-[#BFBFBF]'
                        )}
                        {renderStockAktualCells(
                          'stockAktualWz',
                          m.stockAktualWz,
                          day.salesStockAktualWz,
                          day.resolvedStockAktual.wz,
                          'bg-white'
                        )}
                        {renderStockAktualCells(
                          'stockAktualOther',
                          m.stockAktualOther,
                          day.salesStockAktualOther,
                          day.resolvedStockAktual.other,
                          'bg-white'
                        )}

                        {/* TOTAL STOCK KONVERSI KE GRAM (#FFFF00 yellow) */}
                        {renderEditableTripletCells(
                          day,
                          'totalStock',
                          m.totalStock,
                          'bg-[#FFFF00]'
                        )}
                        {renderEditableTripletCells(day, 'rerunQty', m.rerunQty)}
                        {renderEditableTripletCells(
                          day,
                          'selisihPenjualan',
                          m.selisihPenjualan
                        )}
                        {renderEditableTripletCells(
                          day,
                          'aktualVsSistemQty',
                          m.aktualVsSistemQty
                        )}
                        {renderEditableTripletCells(
                          day,
                          'konversiBotol',
                          m.konversiBotol,
                          'bg-white',
                          'decimal2'
                        )}

                        {/* Gap 2 */}
                        <td className="w-4 bg-white border-0" aria-hidden="true" />

                        {renderEditableTripletCells(
                          day,
                          'aktualVsSistemPct',
                          m.aktualVsSistemPct,
                          'bg-white',
                          'pct'
                        )}

                        {/* TOTAL VS USAGE (6 cols) */}
                        {usageKeys.map(({ k, isPct }) => {
                          const cid = makeMonitoringCellId('totalVsUsage', k);
                          const isFx = Boolean(day.formulaCells[cid]);
                          const resolvedVal = day.resolvedUsage[k] ?? 0;
                          return (
                            <td
                              key={`usage-${k}`}
                              className={`border border-black p-0.5 bg-white ${
                                isFx && day.dateISO ? 'ring-1 ring-inset ring-teal-700' : ''
                              }`}
                            >
                              {day.dateISO ? (
                                isFx ? (
                                  <div
                                    title={`Formula aktif: ${formatRuleExpression(
                                      formulas,
                                      cid,
                                      settings
                                    )}`}
                                    className="w-14 h-6 px-1 text-[11px] flex items-center justify-end font-mono tabular-nums font-semibold text-black"
                                  >
                                    {isPct ? `${fmtNum(resolvedVal)}%` : fmtNum(resolvedVal)}
                                  </div>
                                ) : (
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={m.totalVsUsage?.[k] ?? ''}
                                    placeholder={isPct ? '0%' : '0'}
                                    onChange={(e) =>
                                      updateUsage6Field(day.dateISO!, k, e.target.value)
                                    }
                                    className="w-14 h-6 px-1 text-[11px] text-right font-mono tabular-nums bg-transparent hover:bg-slate-50 focus:bg-white border border-transparent focus:border-teal-700 rounded-xs focus:outline-none text-black"
                                  />
                                )
                              ) : (
                                <div className="h-6 px-1 text-[11px] flex items-center justify-end font-mono text-black">
                                  {isPct ? '0%' : '0'}
                                </div>
                              )}
                            </td>
                          );
                        })}

                        {renderEditableTripletCells(day, 'variance', m.variance)}

                        {/* 7 Raw Materials: Stock | Masuk | Terpakai */}
                        {MONITORING_RAW_MATERIALS.map((rm) => {
                          const cell = m.rawMaterials[rm.key];
                          const resRm = day.resolvedRawMaterials[rm.key];
                          const flows: ('stock' | 'masuk' | 'terpakai')[] = [
                            'stock',
                            'masuk',
                            'terpakai',
                          ];
                          return (
                            <React.Fragment key={`${day.displayLabel}-${rm.key}`}>
                              {flows.map((flowKey) => {
                                const cid = makeMonitoringCellId(`rm_${rm.key}`, flowKey);
                                const isFx = Boolean(day.formulaCells[cid]);
                                return (
                                  <td
                                    key={`${rm.key}-${flowKey}`}
                                    className={`border border-black p-0.5 bg-white ${
                                      isFx && day.dateISO
                                        ? 'ring-1 ring-inset ring-teal-700'
                                        : ''
                                    }`}
                                  >
                                    {day.dateISO ? (
                                      isFx ? (
                                        <div
                                          title={`Formula aktif: ${formatRuleExpression(
                                            formulas,
                                            cid,
                                            settings
                                          )}`}
                                          className="w-16 h-6 px-1 text-[11px] flex items-center justify-end font-mono tabular-nums font-semibold text-black"
                                        >
                                          {fmtNum(resRm?.[flowKey] ?? 0)}
                                        </div>
                                      ) : (
                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          value={cell?.[flowKey] ?? ''}
                                          placeholder="0"
                                          onChange={(e) =>
                                            updateRawMaterialField(
                                              day.dateISO!,
                                              rm.key,
                                              flowKey,
                                              e.target.value
                                            )
                                          }
                                          className={cellInputClass}
                                        />
                                      )
                                    ) : (
                                      <div className="h-6 px-1 text-[11px] flex items-center justify-end font-mono text-black">
                                        0
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </React.Fragment>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot>
                  {/* Main Total Row with Exact PDF Column Colors */}
                  <tr>
                    <td className="sticky left-0 z-10 bg-white border border-black py-1 px-2.5 font-bold text-black">
                      {ml?.totalRowLabel || 'Total'}
                    </td>
                    {renderTotalTripletCells(totBatch, 'bg-[#FFF200] text-black')}
                    {renderTotalTripletCells(totTrInBtl, 'bg-[#FFF200] text-black')}
                    {renderTotalTripletCells(totTrOutBtl, 'bg-[#FFF200] text-black')}

                    {/* Gap 1 */}
                    <td className="w-4 bg-white border-0" aria-hidden="true" />

                    {renderTotalTripletCells(totTrInGram, 'bg-[#FFFF00] text-black')}
                    {renderTotalTripletCells(totFisik, 'bg-[#00B0F0] text-black')}
                    {renderTotalTripletCells(totSistem, 'bg-[#00B0F0] text-black')}
                    {renderTotalTripletCells(week.penjualanTotals, 'bg-white text-black')}

                    {/* Stock Aktual Totals */}
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-[#BFBFBF] text-black">
                      {fmtNum(totStockBs.btl)}
                    </td>
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-[#BFBFBF] text-black">
                      {fmtNum(totStockBs.gram)}
                    </td>
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-white text-black">
                      {fmtNum(totStockWz.btl)}
                    </td>
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-white text-black">
                      {fmtNum(totStockWz.gram)}
                    </td>
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-white text-black">
                      {fmtNum(totStockOther.btl)}
                    </td>
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-white text-black">
                      {fmtNum(totStockOther.gram)}
                    </td>

                    {renderTotalTripletCells(totTotalStock, 'bg-[#ED7D31] text-black')}
                    {renderTotalTripletCells(totRerun, 'bg-[#FFFF00] text-black')}
                    {renderTotalTripletCells(totSelisih, 'bg-white text-black')}
                    {renderTotalTripletCells(totAktQty, 'bg-white text-black')}
                    {renderTotalTripletCells(totKonvBtl, 'bg-white text-black', 'decimal2')}

                    {/* Gap 2 */}
                    <td className="w-4 bg-white border-0" aria-hidden="true" />

                    {renderTotalTripletCells(totAktPct, 'bg-white text-black', 'pct')}

                    {/* TOTAL VS USAGE 6 cols */}
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-white text-black">
                      {fmtNum(totUsage.bs)}
                    </td>
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-[#FFF200] text-black">
                      {fmtNum(totUsage.bsPct)}%
                    </td>
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-white text-black">
                      {fmtNum(totUsage.wz)}
                    </td>
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-[#FFF200] text-black">
                      {fmtNum(totUsage.wzPct)}%
                    </td>
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-white text-black">
                      {fmtNum(totUsage.other)}
                    </td>
                    <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-[#FFF200] text-black">
                      {fmtNum(totUsage.otherPct)}%
                    </td>

                    {renderTotalTripletCells(totVariance, 'bg-white text-black')}

                    {MONITORING_RAW_MATERIALS.map((rm) => {
                      const sumStock = week.days.reduce(
                        (s, d) => s + (d.resolvedRawMaterials[rm.key]?.stock ?? 0),
                        0
                      );
                      const sumMasuk = week.days.reduce(
                        (s, d) => s + (d.resolvedRawMaterials[rm.key]?.masuk ?? 0),
                        0
                      );
                      const sumTerpakai = week.days.reduce(
                        (s, d) => s + (d.resolvedRawMaterials[rm.key]?.terpakai ?? 0),
                        0
                      );
                      return (
                        <React.Fragment key={`tot-rm-${rm.key}`}>
                          <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-[#ED7D31] text-black">
                            {fmtNum(sumStock)}
                          </td>
                          <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-[#FFF200] text-black">
                            {fmtNum(sumMasuk)}
                          </td>
                          <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums font-bold bg-[#FFF200] text-black">
                            {fmtNum(sumTerpakai)}
                          </td>
                        </React.Fragment>
                      );
                    })}
                  </tr>

                  {/* Cyan % Sub-row under OUT RERUN (exact PDF detail) */}
                  <tr>
                    <td colSpan={32} className="border-0 bg-white h-6" aria-hidden="true" />
                    <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums font-bold bg-[#00B0F0] text-black">
                      {rerunPctBs}%
                    </td>
                    <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums font-bold bg-[#00B0F0] text-black">
                      {rerunPctWz}%
                    </td>
                    <td className="border border-black py-0.5 px-1.5 text-right font-mono tabular-nums font-bold bg-[#00B0F0] text-black">
                      {rerunPctOther}
                    </td>
                    <td colSpan={43} className="border-0 bg-white h-6" aria-hidden="true" />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* BOTTOM DAILY MENU GRAMASI BREAKDOWN */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-700">
                Rincian Penjualan Menu &amp; Gramasi (Minggu {week.weekIndex})
              </h3>
              <div className="overflow-x-auto border border-slate-300 rounded-lg bg-white">
                <table className="w-max border-collapse text-[11px]">
                  <thead>
                    <tr>
                      <th
                        rowSpan={2}
                        className="sticky left-0 z-20 bg-white text-black border border-black py-1.5 px-3 text-center font-bold min-w-[140px]"
                      >
                        {ml?.menuTitle || 'MENU'}
                      </th>
                      {week.days.map((day, dIdx) => {
                        const dayBg = dIdx % 2 === 0 ? 'bg-[#92D050]' : 'bg-[#AEAAAA]';
                        return (
                          <th
                            key={`m-hdr-${day.displayLabel}`}
                            colSpan={6}
                            className={`${dayBg} text-black border border-black py-1 px-2 text-center font-bold`}
                          >
                            {day.hariLabel === 'JUMAT' ? "JUM'AT" : day.hariLabel}
                          </th>
                        );
                      })}
                    </tr>
                    <tr>
                      {week.days.map((day) => (
                        <React.Fragment key={`m-sub-${day.displayLabel}`}>
                          <th className="bg-black text-white border border-black py-1 px-1.5 text-center font-bold">
                            {vLabels.bs}
                          </th>
                          <th className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold">
                            {vLabels.wz}
                          </th>
                          <th className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold">
                            {vLabels.other}
                          </th>
                          <th className="bg-black text-white border border-black py-1 px-1.5 text-center font-bold">
                            {vLabels.bs}
                          </th>
                          <th className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold">
                            {vLabels.wz}
                          </th>
                          <th className="bg-white text-black border border-black py-1 px-1.5 text-center font-bold">
                            {vLabels.other}
                          </th>
                        </React.Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.menuHeaders.map((mh, mIdx) => (
                      <tr key={mh.key}>
                        <td className="sticky left-0 z-10 bg-white border border-black py-1 px-2.5 font-bold text-black whitespace-nowrap">
                          {mh.label}
                        </td>
                        {week.days.map((day) => {
                          const mb = day.menuBreakdown[mIdx];
                          return (
                            <React.Fragment key={`${mh.key}-${day.displayLabel}`}>
                              <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums bg-white text-black">
                                {mb?.qtyBs || 0}
                              </td>
                              <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums bg-white text-black">
                                {mb?.qtyWz || 0}
                              </td>
                              <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums bg-white text-black">
                                {mb?.qtyOther || 0}
                              </td>
                              <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums bg-white text-black">
                                {fmtNum(mb?.gramBs || 0)}
                              </td>
                              <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums bg-white text-black">
                                {fmtNum(mb?.gramWz || 0)}
                              </td>
                              <td className="border border-black py-1 px-1.5 text-right font-mono tabular-nums bg-white text-black">
                                {fmtNum(mb?.gramOther || 0)}
                              </td>
                            </React.Fragment>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="text-black font-bold">
                      <td className="sticky left-0 z-10 bg-[#92D050] border border-black py-1.5 px-2.5">
                        {ml?.menuTotalLabel || 'TOTAL'}
                      </td>
                      {week.days.map((day, dIdx) => {
                        const qBs = day.menuBreakdown.reduce((s, m) => s + m.qtyBs, 0);
                        const qWz = day.menuBreakdown.reduce((s, m) => s + m.qtyWz, 0);
                        const qOt = day.menuBreakdown.reduce((s, m) => s + m.qtyOther, 0);
                        const dayGramBg = dIdx % 2 === 0 ? 'bg-[#92D050]' : 'bg-[#AEAAAA]';
                        return (
                          <React.Fragment key={`m-tot-${day.displayLabel}`}>
                            <td className="border border-black py-1.5 px-1.5 text-right font-mono tabular-nums bg-white">
                              {qBs}
                            </td>
                            <td className="border border-black py-1.5 px-1.5 text-right font-mono tabular-nums bg-white">
                              {qWz}
                            </td>
                            <td className="border border-black py-1.5 px-1.5 text-right font-mono tabular-nums bg-white">
                              {qOt}
                            </td>
                            <td
                              className={`border border-black py-1.5 px-1.5 text-right font-mono tabular-nums ${dayGramBg}`}
                            >
                              {fmtNum(day.penjualanGram.bs)}
                            </td>
                            <td
                              className={`border border-black py-1.5 px-1.5 text-right font-mono tabular-nums ${dayGramBg}`}
                            >
                              {fmtNum(day.penjualanGram.wz)}
                            </td>
                            <td
                              className={`border border-black py-1.5 px-1.5 text-right font-mono tabular-nums ${dayGramBg}`}
                            >
                              {fmtNum(day.penjualanGram.other)}
                            </td>
                          </React.Fragment>
                        );
                      })}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
};
