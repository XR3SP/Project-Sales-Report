import React from 'react';
import {
  GRAMASI_ROWS,
  GramasiData,
  GramasiRowKey,
  GramasiRowMeta,
  GramasiTableRow,
  YogurtStockRow,
} from '../types/sales';

import { AppSettings } from '../types/settings';
import { FormulaConfig } from '../types/formula';
import { isFormulaCellActive } from '../utils/formulaStorage';
import {
  ComputedFormulaValues,
  formatComputedInputString,
  formatRuleExpression,
} from '../utils/formulaEngine';

interface GramasiSectionProps {
  value: GramasiData;
  onChange: (next: GramasiData) => void;
  settings: AppSettings;
  formulas?: FormulaConfig;
  computedValues?: ComputedFormulaValues;
}

function getYogurtLabelClass(tone: GramasiRowMeta['tone']): string {
  switch (tone) {
    case 'black':
      return 'bg-black text-white font-semibold';
    case 'white':
      return 'bg-white text-slate-950 font-semibold';
    default:
      return 'bg-[#b4b4b4] text-slate-950 font-medium';
  }
}

function sanitizeDecimalInput(raw: string): string {
  let cleaned = raw.replace(/,/g, '.').replace(/[^\d.-]/g, '');
  const isNegative = cleaned.startsWith('-');
  cleaned = cleaned.replace(/-/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  return (isNegative ? '-' : '') + cleaned.slice(0, 10);
}

function parseFieldNumber(raw: string): number {
  if (!raw.trim() || raw === '-' || raw === '.') return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatTotalDisplay(sum: number): string {
  if (sum === 0) return '0';
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(sum);
}

export const GramasiUpperTable: React.FC<GramasiSectionProps> = ({
  value,
  onChange,
  settings,
  formulas,
  computedValues = {},
}) => {
  const gSet = settings.gramasi;

  const getGramasiDisplay = (rowKey: GramasiRowKey, field: keyof GramasiTableRow) => {
    const tid = `gramasi_${rowKey}_${field}`;
    const isComputed = computedValues[tid] !== undefined;
    const isLocked = isComputed || isFormulaCellActive(formulas, tid);
    const tooltip =
      isLocked && formulas
        ? `Otomatis (Formula): ${formatRuleExpression(formulas, tid, settings)}`
        : isLocked
          ? 'Dihitung otomatis oleh Formula'
          : undefined;
    return {
      isComputed,
      isLocked,
      tooltip,
      text: isComputed
        ? formatComputedInputString(computedValues[tid])
        : value.gramasiTable[rowKey][field],
    };
  };

  const handleGramasiCell = (
    rowKey: GramasiRowKey,
    field: keyof GramasiTableRow,
    raw: string
  ) => {
    const cleaned = sanitizeDecimalInput(raw);
    onChange({
      ...value,
      gramasiTable: {
        ...value.gramasiTable,
        [rowKey]: {
          ...value.gramasiTable[rowKey],
          [field]: cleaned,
        },
      },
    });
  };

  const gramasiTotals = {
    gramasi: GRAMASI_ROWS.reduce(
      (s, r) => s + parseFieldNumber(getGramasiDisplay(r.key, 'gramasi').text),
      0
    ),
    botol: GRAMASI_ROWS.reduce(
      (s, r) => s + parseFieldNumber(getGramasiDisplay(r.key, 'botol').text),
      0
    ),
    waste: GRAMASI_ROWS.reduce(
      (s, r) => s + parseFieldNumber(getGramasiDisplay(r.key, 'waste').text),
      0
    ),
  };

  const renderUpperCell = (
    rowKey: GramasiRowKey,
    field: keyof GramasiTableRow,
    cell: { isComputed: boolean; isLocked: boolean; tooltip?: string; text: string },
    ariaLabel: string,
    hasRightBorder: boolean,
    inputExtraClass: string,
    placeholder: string
  ) => {
    const borderClass = hasRightBorder ? 'border-b border-r border-slate-900' : 'border-b border-slate-900';
    if (cell.isLocked) {
      return (
        <td
          title={cell.tooltip}
          className={`p-0 ${borderClass} bg-teal-50 cursor-not-allowed select-none`}
        >
          <div
            aria-label={ariaLabel}
            aria-disabled="true"
            className="w-full h-9 px-2 flex items-center justify-center text-sm font-mono font-semibold tabular-nums text-teal-900 pointer-events-none select-none"
          >
            {cell.isComputed ? cell.text : '0'}
          </div>
        </td>
      );
    }

    return (
      <td className={`p-0 ${borderClass} bg-[#c8c8c8]`}>
        <input
          type="text"
          inputMode="decimal"
          aria-label={ariaLabel}
          value={cell.text}
          placeholder={placeholder}
          onChange={(e) => handleGramasiCell(rowKey, field, e.target.value)}
          className={`w-full h-9 px-2 text-center text-sm font-mono tabular-nums bg-transparent hover:bg-white/50 focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700 ${inputExtraClass}`}
        />
      </td>
    );
  };

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[440px]">
        <div className="mb-1.5 text-sm font-medium text-slate-700">
          {settings.tableNames?.gramasiUpper || 'GRAMASI'}
        </div>
        <div className="overflow-hidden border border-slate-900 rounded-lg">
          <table className="w-full border-collapse table-fixed">
            <thead>
              <tr>
                <th className="w-[20%] py-2 px-2 text-center text-xs font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {gSet.upperHeaders.yogurt}
                </th>
                <th className="w-[20%] py-2 px-2 text-center text-xs font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {gSet.upperHeaders.gramasi}
                </th>
                <th className="w-[20%] py-2 px-2 text-center text-xs font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {gSet.upperHeaders.botol}
                </th>
                <th className="w-[20%] py-2 px-2 text-center text-xs font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {gSet.upperHeaders.waste}
                </th>
                <th className="w-[20%] py-2 px-2 text-center text-xs font-semibold bg-[#b4b4b4] text-slate-950 border-b border-slate-900">
                  {gSet.upperHeaders.rerun}
                </th>
              </tr>
            </thead>
            <tbody>
              {GRAMASI_ROWS.map((row) => {
                const rowLabel = gSet.rows[row.key];
                const gCell = getGramasiDisplay(row.key, 'gramasi');
                const bCell = getGramasiDisplay(row.key, 'botol');
                const wCell = getGramasiDisplay(row.key, 'waste');
                const rCell = getGramasiDisplay(row.key, 'rerun');
                return (
                  <tr key={row.key}>
                    <th
                      scope="row"
                      className={`h-9 px-2 text-center text-xs border-b border-r border-slate-900 ${getYogurtLabelClass(
                        row.tone
                      )}`}
                    >
                      {rowLabel || <span className="sr-only">Varian tambahan</span>}
                    </th>
                    {renderUpperCell(
                      row.key,
                      'gramasi',
                      gCell,
                      `Gramasi ${row.label || 'baris 3'}`,
                      true,
                      'font-medium text-red-700 placeholder:text-red-700/70',
                      '0'
                    )}
                    {renderUpperCell(
                      row.key,
                      'botol',
                      bCell,
                      `Botol ${row.label || 'baris 3'}`,
                      true,
                      'text-slate-950 placeholder:text-slate-600',
                      '0'
                    )}
                    {renderUpperCell(
                      row.key,
                      'waste',
                      wCell,
                      `Waste ${row.label || 'baris 3'}`,
                      true,
                      'text-slate-950 placeholder:text-slate-600',
                      '0'
                    )}
                    {renderUpperCell(
                      row.key,
                      'rerun',
                      rCell,
                      `Rerun ${row.label || 'baris 3'}`,
                      false,
                      'text-slate-950',
                      ''
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th
                  scope="row"
                  className="py-2 px-2 text-center text-xs font-semibold bg-[#b4b4b4] text-slate-950 border-r border-slate-900"
                >
                  {gSet.upperHeaders.total}
                </th>
                <td className="py-2 px-2 text-center text-sm font-mono font-semibold tabular-nums bg-[#b4b4b4] text-slate-950 border-r border-slate-900">
                  {formatTotalDisplay(gramasiTotals.gramasi)}
                </td>
                <td className="py-2 px-2 text-center text-sm font-mono font-semibold tabular-nums bg-[#b4b4b4] text-slate-950 border-r border-slate-900">
                  {formatTotalDisplay(gramasiTotals.botol)}
                </td>
                <td className="py-2 px-2 text-center text-sm font-mono font-semibold tabular-nums bg-[#b4b4b4] text-slate-950 border-r border-slate-900">
                  {formatTotalDisplay(gramasiTotals.waste)}
                </td>
                <td className="bg-slate-100" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};

export const GramasiStockTable: React.FC<GramasiSectionProps> = ({
  value,
  onChange,
  settings,
  formulas,
  computedValues = {},
}) => {
  const gSet = settings.gramasi;

  const getStockDisplay = (
    rowKey: GramasiRowKey,
    field: 'stock' | 'masuk' | 'sisa' | 'terpakai' | 'waste' | 'gramasi'
  ) => {
    const cellKey = `stock_${rowKey}_${field}`;
    const isComputed = computedValues[cellKey] !== undefined;
    const isLocked = isComputed || isFormulaCellActive(formulas, cellKey);
    const tooltip =
      isLocked && formulas
        ? `Otomatis (Formula): ${formatRuleExpression(formulas, cellKey, settings)}`
        : isLocked
          ? 'Dihitung otomatis oleh Formula'
          : undefined;
    return {
      isComputed,
      isLocked,
      tooltip,
      text: isComputed
        ? formatComputedInputString(computedValues[cellKey])
        : value.stockTable[rowKey][field],
    };
  };

  const handleStockCell = (
    rowKey: GramasiRowKey,
    field: keyof YogurtStockRow,
    raw: string
  ) => {
    const cleaned = sanitizeDecimalInput(raw);
    onChange({
      ...value,
      stockTable: {
        ...value.stockTable,
        [rowKey]: {
          ...value.stockTable[rowKey],
          [field]: cleaned,
        },
      },
    });
  };

  const stockTotals = {
    stock: GRAMASI_ROWS.reduce(
      (s, r) => s + parseFieldNumber(getStockDisplay(r.key, 'stock').text),
      0
    ),
    masuk: GRAMASI_ROWS.reduce(
      (s, r) => s + parseFieldNumber(getStockDisplay(r.key, 'masuk').text),
      0
    ),
    sisa: GRAMASI_ROWS.reduce(
      (s, r) => s + parseFieldNumber(getStockDisplay(r.key, 'sisa').text),
      0
    ),
    terpakai: GRAMASI_ROWS.reduce(
      (s, r) => s + parseFieldNumber(getStockDisplay(r.key, 'terpakai').text),
      0
    ),
    waste: GRAMASI_ROWS.reduce(
      (s, r) => s + parseFieldNumber(getStockDisplay(r.key, 'waste').text),
      0
    ),
    gramasi: GRAMASI_ROWS.reduce(
      (s, r) => s + parseFieldNumber(getStockDisplay(r.key, 'gramasi').text),
      0
    ),
  };

  const renderStockCell = (
    rowKey: GramasiRowKey,
    field: keyof YogurtStockRow,
    cell: { isComputed: boolean; isLocked: boolean; tooltip?: string; text: string },
    ariaLabel: string,
    hasRightBorder: boolean,
    lockedBgClass: string,
    lockedTextClass: string,
    normalBgClass: string,
    inputExtraClass: string,
    placeholder: string
  ) => {
    const borderClass = hasRightBorder ? 'border-b border-r border-slate-900' : 'border-b border-slate-900';
    if (cell.isLocked) {
      return (
        <td
          title={cell.tooltip}
          className={`p-0 ${borderClass} ${lockedBgClass} cursor-not-allowed select-none`}
        >
          <div
            aria-label={ariaLabel}
            aria-disabled="true"
            className={`w-full h-9 px-2 flex items-center justify-center text-sm font-mono tabular-nums pointer-events-none select-none ${lockedTextClass}`}
          >
            {cell.isComputed ? cell.text : '0'}
          </div>
        </td>
      );
    }

    return (
      <td className={`p-0 ${borderClass} ${normalBgClass}`}>
        <input
          type="text"
          inputMode="decimal"
          aria-label={ariaLabel}
          value={cell.text}
          placeholder={placeholder}
          onChange={(e) => handleStockCell(rowKey, field, e.target.value)}
          className={`w-full h-9 px-2 text-center text-sm font-mono tabular-nums bg-transparent focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700 ${inputExtraClass}`}
        />
      </td>
    );
  };

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[600px]">
        <div className="mb-1.5 text-sm font-medium text-slate-700">
          {settings.tableNames?.gramasiStock || 'STOK YOGURT'}
        </div>
        <div className="overflow-hidden border border-slate-900 rounded-lg">
          <table className="w-full border-collapse table-fixed">
            <thead>
              <tr>
                <th className="w-[15%] py-2 px-2 text-center text-xs font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {gSet.stockHeaders.yogurt}
                </th>
                <th className="py-2 px-2 text-center text-xs font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {gSet.stockHeaders.stock}
                </th>
                <th className="py-2 px-2 text-center text-xs font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {gSet.stockHeaders.masuk}
                </th>
                <th className="py-2 px-2 text-center text-xs font-semibold bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {gSet.stockHeaders.sisa}
                </th>
                <th className="py-2 px-2 text-center text-xs font-bold bg-[#ffff00] text-slate-950 border-b border-r border-slate-900">
                  {gSet.stockHeaders.terpakai}
                </th>
                <th className="py-2 px-2 text-center text-xs font-bold bg-[#f87171] text-slate-950 border-b border-r border-slate-900">
                  {gSet.stockHeaders.waste}
                </th>
                <th className="py-2 px-2 text-center text-xs font-bold bg-[#f87171] text-slate-950 border-b border-slate-900">
                  {gSet.stockHeaders.gramasi}
                </th>
              </tr>
            </thead>
            <tbody>
              {GRAMASI_ROWS.map((row) => {
                const rowLabel = gSet.rows[row.key];
                const sCell = getStockDisplay(row.key, 'stock');
                const mCell = getStockDisplay(row.key, 'masuk');
                const siCell = getStockDisplay(row.key, 'sisa');
                const tCell = getStockDisplay(row.key, 'terpakai');
                const wCell = getStockDisplay(row.key, 'waste');
                const gCell = getStockDisplay(row.key, 'gramasi');
                return (
                  <tr key={row.key}>
                    <th
                      scope="row"
                      className={`h-9 px-2 text-center text-xs border-b border-r border-slate-900 ${getYogurtLabelClass(
                        row.tone
                      )}`}
                    >
                      {rowLabel || <span className="sr-only">Varian tambahan</span>}
                    </th>
                    {renderStockCell(
                      row.key,
                      'stock',
                      sCell,
                      `Stock ${row.label || 'baris 3'}`,
                      true,
                      'bg-teal-50',
                      'text-teal-900 font-semibold',
                      'bg-[#c8c8c8]',
                      'text-slate-950 hover:bg-white/50',
                      ''
                    )}
                    {renderStockCell(
                      row.key,
                      'masuk',
                      mCell,
                      `Masuk ${row.label || 'baris 3'}`,
                      true,
                      'bg-teal-50',
                      'text-teal-900 font-semibold',
                      'bg-[#c8c8c8]',
                      'text-slate-950 hover:bg-white/50',
                      ''
                    )}
                    {renderStockCell(
                      row.key,
                      'sisa',
                      siCell,
                      `Sisa ${row.label || 'baris 3'}`,
                      true,
                      'bg-teal-50',
                      'text-teal-900 font-semibold',
                      'bg-[#c8c8c8]',
                      'text-slate-950 hover:bg-white/50',
                      ''
                    )}
                    {renderStockCell(
                      row.key,
                      'terpakai',
                      tCell,
                      `Terpakai ${row.label || 'baris 3'}`,
                      true,
                      'bg-[#ffff00]',
                      'text-slate-950 font-bold',
                      'bg-[#ffff00]',
                      'font-medium text-slate-950 placeholder:text-slate-700 hover:bg-white/40',
                      '0'
                    )}
                    {renderStockCell(
                      row.key,
                      'waste',
                      wCell,
                      `Waste stok ${row.label || 'baris 3'}`,
                      true,
                      'bg-[#f87171]',
                      'text-slate-950 font-bold',
                      'bg-[#f87171]',
                      'font-medium text-slate-950 placeholder:text-slate-800 hover:bg-white/40',
                      '0'
                    )}
                    {renderStockCell(
                      row.key,
                      'gramasi',
                      gCell,
                      `Gramasi stok ${row.label || 'baris 3'}`,
                      false,
                      'bg-[#f87171]',
                      'text-slate-950 font-bold',
                      'bg-[#f87171]',
                      'font-medium text-slate-950 placeholder:text-slate-800 hover:bg-white/40',
                      '0'
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#5eb238]">
                <th
                  scope="row"
                  className="py-2 px-2 text-center text-xs font-bold text-slate-950 border-r border-slate-900"
                >
                  {gSet.stockHeaders.total}
                </th>
                <td className="py-2 px-2 text-center text-sm font-mono font-semibold tabular-nums text-slate-950 border-r border-slate-900">
                  {formatTotalDisplay(stockTotals.stock)}
                </td>
                <td className="py-2 px-2 text-center text-sm font-mono font-semibold tabular-nums text-slate-950 border-r border-slate-900">
                  {formatTotalDisplay(stockTotals.masuk)}
                </td>
                <td className="py-2 px-2 text-center text-sm font-mono font-semibold tabular-nums text-slate-950 border-r border-slate-900">
                  {formatTotalDisplay(stockTotals.sisa)}
                </td>
                <td className="py-2 px-2 text-center text-sm font-mono font-semibold tabular-nums text-slate-950 border-r border-slate-900">
                  {formatTotalDisplay(stockTotals.terpakai)}
                </td>
                <td className="py-2 px-2 text-center text-sm font-mono font-semibold tabular-nums text-slate-950 border-r border-slate-900">
                  {formatTotalDisplay(stockTotals.waste)}
                </td>
                <td className="py-2 px-2 text-center text-sm font-mono font-semibold tabular-nums text-slate-950">
                  {formatTotalDisplay(stockTotals.gramasi)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};

export const GramasiSection: React.FC<GramasiSectionProps> = (props) => {
  return (
    <div id="bagian-gramasi" className="space-y-6">
      <GramasiUpperTable {...props} />
      <GramasiStockTable {...props} />
    </div>
  );
};

