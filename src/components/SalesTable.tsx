import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pencil,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CUP_COLUMNS,
  CupVariantRow,
  DateRangeFilter,
  EdcStatusFilter,
  GRAMASI_ROWS,
  SalesEntry,
  SortDirection,
  SortField,
} from '../types/sales';
import {
  formatDateID,
  formatNumber,
  formatRupiah,
} from '../utils/salesStorage';
import { AppSettings } from '../types/settings';
import { resolvePaymentLabel } from '../utils/settingsStorage';

interface SalesTableProps {
  entries: SalesEntry[];
  totalEntriesCount: number;
  settings: AppSettings;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  edcFilter: EdcStatusFilter;
  onEdcFilterChange: (value: EdcStatusFilter) => void;
  dateFilter: DateRangeFilter;
  onDateFilterChange: (value: DateRangeFilter) => void;
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  editingId: string | null;
  onEdit: (entry: SalesEntry) => void;
  onDelete: (id: string) => void;
  onClearFilters: () => void;
  onFocusForm: () => void;
}

function getRowLabelClass(tone: CupVariantRow['tone']): string {
  switch (tone) {
    case 'magenta':
      return 'bg-[#b332a4] text-white';
    case 'green':
      return 'bg-[#3ab016] text-slate-950 font-semibold';
    case 'red':
      return 'bg-[#ef0d0d] text-slate-950 font-semibold';
    default:
      return 'bg-[#b4b4b4] text-slate-950 font-medium';
  }
}

export const SalesTable: React.FC<SalesTableProps> = ({
  entries,
  totalEntriesCount,
  settings,
  searchQuery,
  onSearchChange,
  edcFilter,
  onEdcFilterChange,
  dateFilter,
  onDateFilterChange,
  sortField,
  sortDirection,
  onSort,
  editingId,
  onEdit,
  onDelete,
  onClearFilters,
  onFocusForm,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const totals = entries.reduce(
    (acc, item) => ({
      units: acc.units + item.totalUnits,
      gross: acc.gross + item.summary.grossSales,
      cash: acc.cash + item.summary.cash,
      voucherCard: acc.voucherCard + item.voucherCardTotal,
      nett: acc.nett + item.nettSales,
    }),
    { units: 0, gross: 0, cash: 0, voucherCard: 0, nett: 0 }
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' || edcFilter !== 'all' || dateFilter !== 'all';

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
    );
  };

  return (
    <section
      id="riwayat"
      aria-labelledby="table-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="p-6 pb-4 border-b border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 id="table-heading" className="text-lg font-semibold tracking-tight text-slate-900">
              Riwayat Laporan
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {entries.length} dari {totalEntriesCount} laporan ditampilkan
            </p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <select
              aria-label="Filter rentang tanggal"
              value={dateFilter}
              onChange={(e) => onDateFilterChange(e.target.value as DateRangeFilter)}
              className="h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <option value="all">Semua Tanggal</option>
              <option value="today">Hari Ini</option>
              <option value="7days">7 Hari Terakhir</option>
              <option value="month">Bulan Ini</option>
            </select>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={entries.length === 0}
              className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Cetak
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row gap-3 no-print">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari tanggal, produk, metode voucher/card, atau catatan..."
              aria-label="Cari laporan penjualan"
              className="w-full h-10 pl-9 pr-9 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:border-teal-700"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
            role="tablist"
            aria-label="Filter status cek EDC"
          >
            <button
              type="button"
              role="tab"
              aria-selected={edcFilter === 'all'}
              onClick={() => onEdcFilterChange('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                edcFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={edcFilter === 'matched'}
              onClick={() => onEdcFilterChange('matched')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                edcFilter === 'matched'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EDC Sesuai
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={edcFilter === 'mismatch'}
              onClick={() => onEdcFilterChange('mismatch')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                edcFilter === 'mismatch'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ada Selisih
            </button>
          </div>
        </div>
      </div>

      {totalEntriesCount === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="text-base font-medium text-slate-900">Belum ada laporan penjualan</p>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            Isi tabel CUPS, Ringkasan Sales, serta rincian Voucher dan Card pada form di atas untuk
            mulai mencatat laporan harian.
          </p>
          <button
            type="button"
            onClick={onFocusForm}
            className="mt-5 h-10 px-4 inline-flex items-center justify-center text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            Isi Laporan Pertama
          </button>
        </div>
      ) : entries.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-base font-medium text-slate-900">Tidak ada laporan yang cocok</p>
          <p className="mt-1.5 text-sm text-slate-500">
            Coba ubah kata kunci pencarian, rentang tanggal, atau filter status EDC.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-4 h-9 px-3.5 inline-flex items-center justify-center text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70">
                <th className="py-3 pl-6 pr-3 text-xs font-semibold text-slate-600 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('date')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                  >
                    Tanggal
                    {renderSortIcon('date')}
                  </button>
                </th>
                <th className="py-3 px-3 text-xs font-semibold text-slate-600 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('totalUnits')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                  >
                    Unit
                    {renderSortIcon('totalUnits')}
                  </button>
                </th>
                <th className="py-3 px-3 text-xs font-semibold text-slate-600 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('grossSales')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                  >
                    Gross Sales
                    {renderSortIcon('grossSales')}
                  </button>
                </th>
                <th className="py-3 px-3 text-xs font-semibold text-slate-600 text-right whitespace-nowrap">
                  Cash
                </th>
                <th className="py-3 px-3 text-xs font-semibold text-slate-600 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('voucherCardTotal')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                  >
                    Voucher + Card
                    {renderSortIcon('voucherCardTotal')}
                  </button>
                </th>
                <th className="py-3 px-3 text-xs font-semibold text-slate-600 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('nettSales')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                  >
                    Nett Sales
                    {renderSortIcon('nettSales')}
                  </button>
                </th>
                <th className="py-3 px-3 text-xs font-semibold text-slate-600 whitespace-nowrap">
                  Cek EDC
                </th>
                <th className="py-3 pl-3 pr-6 text-xs font-semibold text-slate-600 text-right whitespace-nowrap no-print">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((entry) => {
                const isBeingEdited = editingId === entry.id;
                const isConfirmingDelete = confirmDeleteId === entry.id;
                const isExpanded = expandedId === entry.id;
                const isMatched = entry.edcDiff === 0;

                return (
                  <React.Fragment key={entry.id}>
                    <tr
                      className={`transition-colors ${
                        isBeingEdited ? 'bg-teal-50/50' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3 pl-6 pr-3 align-top">
                        <div className="text-xs font-mono font-medium tabular-nums text-slate-900 whitespace-nowrap">
                          {formatDateID(entry.date)}
                        </div>
                        {entry.note && (
                          <div className="mt-0.5 text-xs text-slate-500 max-w-[180px] truncate" title={entry.note}>
                            {entry.note}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-sm font-mono tabular-nums text-slate-800 text-right whitespace-nowrap align-top">
                        {formatNumber(entry.totalUnits)}
                      </td>
                      <td className="py-3 px-3 text-sm font-mono tabular-nums text-slate-700 text-right whitespace-nowrap align-top">
                        {formatRupiah(entry.summary.grossSales)}
                      </td>
                      <td className="py-3 px-3 text-sm font-mono tabular-nums text-slate-700 text-right whitespace-nowrap align-top">
                        {formatRupiah(entry.summary.cash)}
                      </td>
                      <td className="py-3 px-3 text-sm font-mono tabular-nums text-slate-800 text-right whitespace-nowrap align-top">
                        {formatRupiah(entry.voucherCardTotal)}
                      </td>
                      <td className="py-3 px-3 text-sm font-mono font-semibold tabular-nums text-slate-900 text-right whitespace-nowrap align-top">
                        {formatRupiah(entry.nettSales)}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        {isMatched ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            Sesuai
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 font-mono tabular-nums">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            {entry.edcDiff > 0 ? '+' : ''}
                            {formatRupiah(entry.edcDiff)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap align-top no-print">
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(entry.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded transition-colors cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                              aria-label={isExpanded ? 'Tutup rincian' : 'Lihat rincian'}
                              title={isExpanded ? 'Tutup rincian' : 'Lihat rincian'}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEdit(entry)}
                              aria-label={`Ubah laporan tanggal ${formatDateID(entry.date)}`}
                              title="Ubah"
                              className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(entry.id)}
                              aria-label={`Hapus laporan tanggal ${formatDateID(entry.date)}`}
                              title="Hapus"
                              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/75">
                        <td colSpan={8} className="px-6 py-5">
                          <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-600">
                            <span>
                              {settings.summary.tiket}: <strong className="font-mono tabular-nums text-slate-900">{formatNumber(entry.summary.tiket)}</strong>
                            </span>
                            <span>
                              {settings.summary.cardEdc}: <strong className="font-mono tabular-nums text-slate-900">{formatRupiah(entry.summary.cardEdc)}</strong>
                            </span>
                            <span>
                              Total {settings.payments.voucherHeader}: <strong className="font-mono tabular-nums text-slate-900">{formatRupiah(entry.totalVoucher)}</strong>
                            </span>
                            <span>
                              Total {settings.payments.cardHeader}: <strong className="font-mono tabular-nums text-slate-900">{formatRupiah(entry.totalCard)}</strong>
                            </span>
                          </div>

                          {/* Baris 1: CUPS + Menu Tambahan */}
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                            {/* CUPS + ADDITIONAL */}
                            <div className="lg:col-span-4 space-y-4">
                              <div className="rounded-lg overflow-hidden border border-slate-900">
                                <table className="w-full border-collapse table-fixed">
                                  <thead>
                                    <tr>
                                      <th className="w-[40%] py-1.5 px-2 text-center text-[11px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                                        {settings.cups.header}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[11px] font-semibold bg-black text-white border-b border-r border-slate-900">
                                        {settings.cups.columns.black}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[11px] font-semibold bg-white text-slate-950 border-b border-r border-slate-900">
                                        {settings.cups.columns.white}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[11px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-slate-900">
                                        {settings.cups.columns.other}
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {settings.cups.rowList.map((row, rowIdx) => {
                                      const isLastRow = rowIdx === settings.cups.rowList.length - 1;
                                      const cell = entry.cups[row.key] ?? { black: 0, white: 0, other: 0 };
                                      return (
                                        <tr key={row.key}>
                                          <th
                                            scope="row"
                                            className={`py-1 px-2 text-left text-xs border-r border-slate-900 truncate ${
                                              isLastRow ? '' : 'border-b'
                                            } ${getRowLabelClass(row.tone || 'neutral')}`}
                                          >
                                            {row.label}
                                          </th>
                                          {CUP_COLUMNS.map((col, idx) => (
                                            <td
                                              key={col.key}
                                              className={`py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] text-slate-950 border-slate-900 ${
                                                isLastRow ? '' : 'border-b'
                                              } ${idx < CUP_COLUMNS.length - 1 ? 'border-r' : ''}`}
                                            >
                                              {cell[col.key] > 0 ? formatNumber(cell[col.key]) : '-'}
                                            </td>
                                          ))}
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>

                              {settings.additional.rows.length > 0 && (
                                <div className="overflow-x-auto rounded-lg border border-slate-900 bg-white">
                                  <table className="w-full border-collapse table-fixed">
                                    <thead>
                                      <tr>
                                        <th className="w-[62%] py-1 px-2 text-left text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                                          {settings.additional.header}
                                        </th>
                                        <th className="w-[38%] py-1 px-1 text-center text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-slate-900">
                                          {settings.additional.qtyHeader}
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {settings.additional.rows.map((row, idx) => {
                                        const isLastRow = idx === settings.additional.rows.length - 1;
                                        const qty = entry.cups[row.key]?.black ?? 0;
                                        return (
                                          <tr key={row.key}>
                                            <th
                                              scope="row"
                                              className={`py-1 px-2 text-left text-xs border-r border-slate-900 truncate ${
                                                isLastRow ? '' : 'border-b'
                                              } ${getRowLabelClass(row.tone || 'neutral')}`}
                                            >
                                              {row.label}
                                            </th>
                                            <td
                                              className={`py-1 px-2 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] text-slate-950 border-slate-900 ${
                                                isLastRow ? '' : 'border-b'
                                              }`}
                                            >
                                              {qty > 0 ? formatNumber(qty) : '-'}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>

                            {/* Menu Tambahan */}
                            {entry.extraMenu && (
                              <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                                <div className="md:col-span-6">
                                  <div className="overflow-x-auto rounded-lg border border-slate-900 bg-white">
                                    <table className="w-full min-w-[280px] border-collapse table-fixed">
                                      <thead>
                                        <tr>
                                          <th className="w-[46%] py-1 px-2 text-left text-[10px] font-semibold whitespace-nowrap border-b border-r border-slate-900 bg-[#e9c8ef] text-slate-950">
                                            {settings.extraMenu.smoothiesCollagenHeader}
                                          </th>
                                          <th className="w-[22%] py-1 px-1 text-center text-[10px] font-semibold whitespace-nowrap border-b border-r border-slate-900 bg-[#e9c8ef] text-slate-950">
                                            {settings.extraMenu.smoothiesCollagenNormalHeader}
                                          </th>
                                          <th className="w-[32%] py-1 px-1 text-center text-[10px] font-semibold whitespace-nowrap border-b border-slate-900 bg-[#e9c8ef] text-slate-950">
                                            {settings.extraMenu.smoothiesCollagenFoodHeader}
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {settings.extraMenu.smoothiesCollagenRows.map((rowSet, idx) => {
                                          const item = entry.extraMenu!.smoothiesCollagen[idx] ?? {
                                            label: '',
                                            normal: 0,
                                            goGrabfood: 0,
                                          };
                                          return (
                                            <tr key={`sc-${idx}`}>
                                              <td className="py-1 px-2 text-xs text-slate-800 border-b border-r border-slate-900 truncate">
                                                {rowSet.label || item.label || `Menu ${idx + 1}`}
                                              </td>
                                              <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-r border-slate-900">
                                                {item.normal > 0 ? formatNumber(item.normal) : '-'}
                                              </td>
                                              <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-slate-900">
                                                {item.goGrabfood > 0
                                                  ? formatNumber(item.goGrabfood)
                                                  : '-'}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>

                                <div className="md:col-span-6 space-y-4">
                                  {[
                                    {
                                      title: settings.extraMenu.yogulato100Header,
                                      defaults: settings.extraMenu.yogulatoRows,
                                      header: 'bg-[#fae184]',
                                      items: entry.extraMenu.yogulato100,
                                    },
                                    {
                                      title: settings.extraMenu.yogulato330Header,
                                      defaults: settings.extraMenu.yogulatoRows,
                                      header: 'bg-[#fed7aa]',
                                      items: entry.extraMenu.yogulato330,
                                    },
                                  ].map((group) => (
                                    <div
                                      key={group.title}
                                      className="overflow-x-auto rounded-lg border border-slate-900 bg-white"
                                    >
                                      <table className="w-full min-w-[300px] border-collapse table-fixed">
                                        <thead>
                                          <tr>
                                            <th
                                              className={`w-[37%] py-1 px-2 text-left text-[10px] font-semibold whitespace-nowrap border-b border-r border-slate-900 text-slate-950 ${group.header}`}
                                            >
                                              {group.title}
                                            </th>
                                            <th
                                              className={`w-[21%] py-1 px-1 text-center text-[10px] font-semibold whitespace-nowrap border-b border-r border-slate-900 text-slate-950 ${group.header}`}
                                            >
                                              {settings.extraMenu.yogulatoNormalHeader}
                                            </th>
                                            <th
                                              className={`w-[21%] py-1 px-1 text-center text-[10px] font-semibold whitespace-nowrap border-b border-r border-slate-900 text-slate-950 ${group.header}`}
                                            >
                                              {settings.extraMenu.yogulatoGofoodHeader}
                                            </th>
                                            <th
                                              className={`w-[21%] py-1 px-1 text-center text-[10px] font-semibold whitespace-nowrap border-b border-slate-900 text-slate-950 ${group.header}`}
                                            >
                                              {settings.extraMenu.yogulatoGrabfoodHeader}
                                            </th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {group.defaults.map((label, idx) => {
                                            const item = group.items[idx] ?? {
                                              label: '',
                                              normal: 0,
                                              gofood: 0,
                                              grabfood: 0,
                                            };
                                            return (
                                              <tr key={`${group.title}-${idx}`}>
                                                <td className="py-1 px-2 text-xs text-slate-800 border-b border-r border-slate-900 truncate">
                                                  {label || item.label || `${group.title} ${idx + 1}`}
                                                </td>
                                                <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-r border-slate-900">
                                                  {item.normal > 0 ? formatNumber(item.normal) : '-'}
                                                </td>
                                                <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-r border-slate-900">
                                                  {item.gofood > 0 ? formatNumber(item.gofood) : '-'}
                                                </td>
                                                <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-slate-900">
                                                  {item.grabfood > 0 ? formatNumber(item.grabfood) : '-'}
                                                </td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Baris 2: GRAMASI & Stok Yogurt */}
                          {entry.gramasi && (
                            <div className="mt-5 space-y-4">
                              <div className="overflow-x-auto rounded-lg border border-slate-900 bg-white">
                                <table className="w-full border-collapse table-fixed min-w-[380px]">
                                  <thead>
                                    <tr>
                                      <th className="py-1.5 px-1.5 text-center text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                                        {settings.gramasi.upperHeaders.yogurt}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                                        {settings.gramasi.upperHeaders.gramasi}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                                        {settings.gramasi.upperHeaders.botol}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                                        {settings.gramasi.upperHeaders.waste}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-slate-900">
                                        {settings.gramasi.upperHeaders.rerun}
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {GRAMASI_ROWS.map((row) => {
                                      const g = entry.gramasi!.gramasiTable[row.key];
                                      return (
                                        <tr key={row.key}>
                                          <th
                                            scope="row"
                                            className={`py-1 px-1.5 text-center text-[10px] border-b border-r border-slate-900 ${
                                              row.tone === 'black'
                                                ? 'bg-black text-white font-semibold'
                                                : row.tone === 'white'
                                                  ? 'bg-white text-slate-950 font-semibold'
                                                  : 'bg-[#b4b4b4] text-slate-950'
                                            }`}
                                          >
                                            {settings.gramasi.rows[row.key]}
                                          </th>
                                          <td className="py-1 px-1 text-center text-xs font-mono font-medium tabular-nums text-red-700 bg-[#e5e5e5] border-b border-r border-slate-900">
                                            {g.gramasi || '-'}
                                          </td>
                                          <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-r border-slate-900">
                                            {g.botol || '-'}
                                          </td>
                                          <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-r border-slate-900">
                                            {g.waste || '-'}
                                          </td>
                                          <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-slate-900">
                                            {g.rerun || '-'}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>

                              <div className="overflow-x-auto rounded-lg border border-slate-900 bg-white">
                                <table className="w-full border-collapse table-fixed min-w-[460px]">
                                  <thead>
                                    <tr>
                                      <th className="py-1.5 px-1.5 text-center text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                                        {settings.gramasi.stockHeaders.yogurt}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                                        {settings.gramasi.stockHeaders.stock}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                                        {settings.gramasi.stockHeaders.masuk}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[10px] font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                                        {settings.gramasi.stockHeaders.sisa}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[10px] font-bold bg-[#ffff00] text-slate-950 border-b border-r border-slate-900">
                                        {settings.gramasi.stockHeaders.terpakai}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[10px] font-bold bg-[#f87171] text-slate-950 border-b border-r border-slate-900">
                                        {settings.gramasi.stockHeaders.waste}
                                      </th>
                                      <th className="py-1.5 px-1 text-center text-[10px] font-bold bg-[#f87171] text-slate-950 border-b border-slate-900">
                                        {settings.gramasi.stockHeaders.gramasi}
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {GRAMASI_ROWS.map((row) => {
                                      const s = entry.gramasi!.stockTable[row.key];
                                      return (
                                        <tr key={row.key}>
                                          <th
                                            scope="row"
                                            className={`py-1 px-1.5 text-center text-[10px] border-b border-r border-slate-900 ${
                                              row.tone === 'black'
                                                ? 'bg-black text-white font-semibold'
                                                : row.tone === 'white'
                                                  ? 'bg-white text-slate-950 font-semibold'
                                                  : 'bg-[#b4b4b4] text-slate-950'
                                            }`}
                                          >
                                            {settings.gramasi.rows[row.key]}
                                          </th>
                                          <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-r border-slate-900">
                                            {s.stock || '-'}
                                          </td>
                                          <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-r border-slate-900">
                                            {s.masuk || '-'}
                                          </td>
                                          <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#e5e5e5] border-b border-r border-slate-900">
                                            {s.sisa || '-'}
                                          </td>
                                          <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#fef08a] border-b border-r border-slate-900">
                                            {s.terpakai || '-'}
                                          </td>
                                          <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#fca5a5] border-b border-r border-slate-900">
                                            {s.waste || '-'}
                                          </td>
                                          <td className="py-1 px-1 text-center text-xs font-mono tabular-nums bg-[#fca5a5] border-b border-slate-900">
                                            {s.gramasi || '-'}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {/* Baris 2: VOUCHER + CARD Detail */}
                          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                            {/* VOUCHER Detail */}
                            <div className="lg:col-span-5 rounded-lg overflow-hidden border border-slate-900 bg-white">
                              <div className="py-1.5 px-2.5 text-center text-[11px] font-semibold bg-[#f5a3a3] text-slate-950 border-b border-slate-900">
                                {settings.payments.voucherHeader}
                              </div>
                              {entry.vouchers.length === 0 ? (
                                <p className="py-3 px-2.5 text-xs text-slate-400 text-center">Tidak ada</p>
                              ) : (
                                <ul className="divide-y divide-slate-200">
                                  {entry.vouchers.map((v) => (
                                    <li
                                      key={v.id}
                                      className="py-1.5 px-2.5 flex items-center justify-between gap-2 text-xs"
                                    >
                                      <span className="text-slate-700 truncate">
                                        {resolvePaymentLabel(v.method, v.customLabel, settings, 'voucher')}
                                      </span>
                                      <span className="font-mono tabular-nums text-slate-900 shrink-0">
                                        {formatRupiah(v.amount)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              <div className="py-1.5 px-2.5 flex items-center justify-between text-xs font-semibold bg-rose-50 border-t border-slate-900">
                                <span>Total</span>
                                <span className="font-mono tabular-nums">{formatRupiah(entry.totalVoucher)}</span>
                              </div>
                            </div>

                            {/* CARD Detail */}
                            <div className="lg:col-span-7 rounded-lg overflow-hidden border border-slate-900 bg-white">
                              <div className="py-1.5 px-2.5 text-center text-[11px] font-semibold bg-[#fae184] text-slate-950 border-b border-slate-900">
                                {settings.payments.cardHeader}
                              </div>
                              {entry.cards.length === 0 ? (
                                <p className="py-3 px-2.5 text-xs text-slate-400 text-center">Tidak ada</p>
                              ) : (
                                <ul className="divide-y divide-slate-200">
                                  {entry.cards.map((c) => (
                                    <li
                                      key={c.id}
                                      className="py-1.5 px-2.5 flex items-center justify-between gap-2 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <span className="text-slate-800 font-medium">
                                          {resolvePaymentLabel(c.method, c.customLabel, settings, 'card')}
                                        </span>
                                        {c.extra && (
                                          <span className="ml-1.5 text-slate-500">({c.extra})</span>
                                        )}
                                      </div>
                                      <span className="font-mono tabular-nums text-slate-900 shrink-0">
                                        {formatRupiah(c.amount)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              <div className="py-1.5 px-2.5 flex items-center justify-between text-xs font-semibold bg-amber-50 border-t border-slate-900">
                                <span>Total</span>
                                <span className="font-mono tabular-nums">{formatRupiah(entry.totalCard)}</span>
                              </div>
                            </div>
                          </div>

                          {/* Tabel Kustom (bila ada) */}
                          {entry.customTables &&
                            settings.customTables.some((t) => entry.customTables?.[t.id]) && (
                              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                                {settings.customTables.map((cfg) => {
                                  const tblData = entry.customTables?.[cfg.id];
                                  if (!tblData) return null;
                                  return (
                                    <div
                                      key={cfg.id}
                                      className="overflow-x-auto rounded-lg border border-slate-900 bg-white"
                                    >
                                      <table className="w-full min-w-[240px] border-collapse table-fixed">
                                        <thead>
                                          <tr>
                                            <th className="w-[46%] py-1.5 px-2 text-left text-[10px] font-semibold bg-[#ccebd8] text-slate-950 border-b border-r border-slate-900 truncate">
                                              {cfg.title}
                                            </th>
                                            {cfg.columns.map((colHeader, ci) => (
                                              <th
                                                key={`${cfg.id}-hdr-${ci}`}
                                                className={`py-1.5 px-1 text-center text-[10px] font-semibold bg-[#ccebd8] text-slate-950 border-b truncate ${
                                                  ci < cfg.columns.length - 1
                                                    ? 'border-r border-slate-900'
                                                    : 'border-slate-900'
                                                }`}
                                              >
                                                {colHeader}
                                              </th>
                                            ))}
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {cfg.rows.map((row, ri) => {
                                            const vals = tblData[row.id] ?? [];
                                            const isLast = ri === cfg.rows.length - 1;
                                            return (
                                              <tr key={row.id}>
                                                <th
                                                  scope="row"
                                                  className={`py-1 px-2 text-left text-[11px] font-medium bg-[#e5e5e5] text-slate-950 border-r border-slate-900 truncate ${
                                                    isLast ? '' : 'border-b'
                                                  }`}
                                                >
                                                  {row.label}
                                                </th>
                                                {cfg.columns.map((_, ci) => (
                                                  <td
                                                    key={`${row.id}-v-${ci}`}
                                                    className={`py-1 px-1 text-center text-xs font-mono tabular-nums bg-white text-slate-900 border-slate-900 ${
                                                      isLast ? '' : 'border-b'
                                                    } ${ci < cfg.columns.length - 1 ? 'border-r' : ''}`}
                                                  >
                                                    {vals[ci] ? formatNumber(vals[ci]) : '-'}
                                                  </td>
                                                ))}
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50/70">
                <td className="py-3 pl-6 pr-3 text-xs font-semibold text-slate-700">
                  Total ({entries.length} laporan)
                </td>
                <td className="py-3 px-3 text-sm font-mono font-semibold tabular-nums text-slate-900 text-right whitespace-nowrap">
                  {formatNumber(totals.units)}
                </td>
                <td className="py-3 px-3 text-sm font-mono font-semibold tabular-nums text-slate-900 text-right whitespace-nowrap">
                  {formatRupiah(totals.gross)}
                </td>
                <td className="py-3 px-3 text-sm font-mono font-semibold tabular-nums text-slate-900 text-right whitespace-nowrap">
                  {formatRupiah(totals.cash)}
                </td>
                <td className="py-3 px-3 text-sm font-mono font-semibold tabular-nums text-slate-900 text-right whitespace-nowrap">
                  {formatRupiah(totals.voucherCard)}
                </td>
                <td className="py-3 px-3 text-sm font-mono font-semibold tabular-nums text-slate-900 text-right whitespace-nowrap">
                  {formatRupiah(totals.nett)}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
};
