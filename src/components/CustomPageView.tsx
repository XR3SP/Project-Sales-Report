import React, { useMemo } from 'react';
import { CalendarDays } from 'lucide-react';
import { SalesEntry } from '../types/sales';
import { AppSettings, CustomPageConfig, LayoutTableId } from '../types/settings';
import { FormulaConfig } from '../types/formula';
import {
  CustomPagePeriodMode,
  CustomPageSavedState,
  createEmptyCustomPageState,
} from '../utils/customPageStorage';
import { getColSpanClass } from '../utils/settingsStorage';
import { getTodayISO, formatDateID } from '../utils/salesStorage';
import {
  aggregateEntriesToContext,
  evaluateAllFormulas,
  parseDecimal,
} from '../utils/formulaEngine';
import { CustomTableInput } from './CustomTableInput';

interface CustomPageViewProps {
  page: CustomPageConfig;
  settings: AppSettings;
  formulas: FormulaConfig;
  entries: SalesEntry[];
  savedState: CustomPageSavedState | undefined;
  onUpdateState: (next: CustomPageSavedState) => void;
  onOpenSettings: () => void;
}

export const CustomPageView: React.FC<CustomPageViewProps> = ({
  page,
  settings,
  formulas,
  entries,
  savedState,
  onUpdateState,
  onOpenSettings,
}) => {
  const today = getTodayISO();
  const state = savedState ?? createEmptyCustomPageState(today);

  const filteredEntries = useMemo(() => {
    if (state.periodMode === 'all') return entries;
    if (state.periodMode === 'today') return entries.filter((e) => e.date === today);
    if (state.periodMode === 'date') {
      const target = state.selectedDate || today;
      return entries.filter((e) => e.date === target);
    }
    if (state.periodMode === 'month') {
      const prefix = today.slice(0, 7);
      return entries.filter((e) => e.date.startsWith(prefix));
    }
    // 7days
    const now = new Date();
    const sevenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const startISO = `${sevenDaysAgo.getFullYear()}-${String(
      sevenDaysAgo.getMonth() + 1
    ).padStart(2, '0')}-${String(sevenDaysAgo.getDate()).padStart(2, '0')}`;
    return entries.filter((e) => e.date >= startISO && e.date <= today);
  }, [entries, state.periodMode, state.selectedDate, today]);

  const context = useMemo(() => {
    const agg = aggregateEntriesToContext(filteredEntries, settings);
    // Merge manual non-formula inputs saved on this custom page so formulas can reference them too
    const mergedCustomTables: Record<string, Record<string, number[]>> = {
      ...(agg.customTables ?? {}),
    };
    for (const [tid, rows] of Object.entries(state.tables)) {
      if (!mergedCustomTables[tid]) mergedCustomTables[tid] = {};
      for (const [rid, rawArr] of Object.entries(rows)) {
        mergedCustomTables[tid][rid] = rawArr.map((str) => parseDecimal(str, 0));
      }
    }
    return {
      ...agg,
      customTables: mergedCustomTables,
    };
  }, [filteredEntries, settings, state.tables]);

  const computedValues = useMemo(
    () => evaluateAllFormulas(formulas, context, settings).values,
    [formulas, context, settings]
  );

  const handlePeriodChange = (periodMode: CustomPagePeriodMode) => {
    onUpdateState({
      ...state,
      periodMode,
      selectedDate: state.selectedDate || today,
    });
  };

  const handleDateChange = (selectedDate: string) => {
    onUpdateState({
      ...state,
      selectedDate,
    });
  };

  const handleUpdateTableRaw = (tableId: string, nextRows: Record<string, string[]>) => {
    onUpdateState({
      ...state,
      tables: {
        ...state.tables,
        [tableId]: nextRows,
      },
    });
  };

  const renderTable = (tableId: LayoutTableId) => {
    const cfg = settings.customTables.find((t) => t.id === tableId);
    if (!cfg) return null;
    const rawTable = state.tables[cfg.id] ?? {};
    const numTable: Record<string, number[]> = {};
    for (const [rid, arr] of Object.entries(rawTable)) {
      numTable[rid] = arr.map((s) => parseDecimal(s, 0));
    }
    return (
      <CustomTableInput
        config={cfg}
        values={numTable}
        rawValues={rawTable}
        onChangeRaw={(nextRows) => handleUpdateTableRaw(cfg.id, nextRows)}
        formulas={formulas}
        computedValues={computedValues}
        settings={settings}
        allowDecimal
      />
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {page.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Sel berformula otomatis mengambil data dari Rekap Harian dan terkunci. Sel kosong bisa
            diisi manual langsung di sini.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Atur Kolom &amp; Formula
        </button>
      </div>

      {/* Sumber Data Rekap Harian */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDays className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
          <span className="text-xs sm:text-sm font-medium text-slate-700">
            Sumber Rekap Harian:
          </span>
          <select
            aria-label="Filter periode rekap harian"
            value={state.periodMode}
            onChange={(e) => handlePeriodChange(e.target.value as CustomPagePeriodMode)}
            className="h-8 px-2.5 text-xs sm:text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <option value="all">Semua Laporan</option>
            <option value="date">Per Tanggal</option>
            <option value="today">Hari Ini</option>
            <option value="7days">7 Hari Terakhir</option>
            <option value="month">Bulan Ini</option>
          </select>

          {state.periodMode === 'date' && (
            <input
              type="date"
              aria-label="Pilih tanggal rekap harian"
              value={state.selectedDate || today}
              onChange={(e) => handleDateChange(e.target.value)}
              className="h-8 px-2.5 text-xs sm:text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            />
          )}
        </div>

        <div className="text-xs text-slate-500">
          {filteredEntries.length} laporan harian
          {state.periodMode === 'date' && state.selectedDate
            ? ` (${formatDateID(state.selectedDate)})`
            : ''}
        </div>
      </div>

      {/* Page Tables */}
      {page.layout.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl py-16 px-6 text-center">
          <p className="text-sm text-slate-600">
            Belum ada tabel pada halaman ini. Buka <strong>Pengaturan</strong> untuk menambahkan
            tabel, mengatur jumlah kolom, dan mengisi formula per sel.
          </p>
        </div>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
          {page.layout.map((band, bandIdx) => (
            <div
              key={band.id}
              className={`grid grid-cols-1 lg:grid-cols-12 gap-5 items-start ${
                bandIdx > 0 ? 'pt-6 border-t border-slate-200' : ''
              }`}
            >
              {band.columns.map((col) => (
                <div key={col.id} className={`${getColSpanClass(col.span)} space-y-4`}>
                  {col.tables.map((tid) => (
                    <React.Fragment key={tid}>{renderTable(tid)}</React.Fragment>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </section>
      )}
    </div>
  );
};
