import React from 'react';
import { SalesSummaryFigures } from '../types/sales';
import { formatDigitsWithDots, formatRupiah, sanitizeDigits } from '../utils/salesStorage';
import { AppSettings } from '../types/settings';
import { FormulaConfig } from '../types/formula';
import { isFormulaCellActive } from '../utils/formulaStorage';
import {
  ComputedFormulaValues,
  formatFormulaNumber,
  formatRuleExpression,
} from '../utils/formulaEngine';

interface SalesSummaryTableProps {
  value: SalesSummaryFigures;
  onChange: (next: SalesSummaryFigures) => void;
  settings: AppSettings;
  formulas?: FormulaConfig;
  computedValues?: ComputedFormulaValues;
  error?: string;
}

export const SalesSummaryTable: React.FC<SalesSummaryTableProps> = ({
  value,
  onChange,
  settings,
  formulas,
  computedValues = {},
  error,
}) => {
  const sSum = settings.summary;

  const getFieldState = (field: keyof SalesSummaryFigures) => {
    const tid = `summary_${field}`;
    const isComputed = computedValues[tid] !== undefined;
    const isLocked = isComputed || isFormulaCellActive(formulas, tid);
    const numValue = isComputed ? Math.round(computedValues[tid] ?? 0) : value[field];
    return { isComputed, isLocked, numValue };
  };

  const grossState = getFieldState('grossSales');
  const tiketState = getFieldState('tiket');
  const cashState = getFieldState('cash');
  const cardEdcState = getFieldState('cardEdc');

  const isNettComputed = computedValues.summary_nettSales !== undefined;
  const isNettLocked = isNettComputed || isFormulaCellActive(formulas, 'summary_nettSales');
  const nettSales = isNettComputed
    ? Math.round(computedValues.summary_nettSales ?? 0)
    : grossState.numValue;

  const anyLocked =
    grossState.isLocked ||
    tiketState.isLocked ||
    cashState.isLocked ||
    cardEdcState.isLocked ||
    isNettLocked;

  const updateField = (field: keyof SalesSummaryFigures, rawValue: string) => {
    const digits = sanitizeDigits(rawValue).slice(0, 12);
    const num = digits ? Number(digits) : 0;
    onChange({ ...value, [field]: num });
  };

  const renderFieldCell = (
    id: string,
    label: string,
    field: keyof SalesSummaryFigures,
    state: { isComputed: boolean; isLocked: boolean; numValue: number },
    prefix?: string
  ) => {
    if (state.isLocked) {
      const tid = `summary_${field}`;
      const tooltip = formulas
        ? `Otomatis (Formula): ${formatRuleExpression(formulas, tid, settings)}`
        : 'Dihitung otomatis oleh formula (ubah di Pengaturan)';
      return (
        <td
          title={tooltip}
          className="py-2.5 px-3 bg-teal-50 border-b border-slate-900 cursor-not-allowed select-none"
        >
          <div
            aria-disabled="true"
            className="text-right text-sm font-mono font-semibold tabular-nums text-teal-900 pointer-events-none select-none"
          >
            {prefix ? formatRupiah(state.numValue) : formatFormulaNumber(state.numValue)}
          </div>
        </td>
      );
    }

    return (
      <td className="p-0 bg-[#dcdcdc] border-b border-slate-900">
        <div className="relative">
          {prefix && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-xs font-medium text-slate-600"
            >
              {prefix}
            </span>
          )}
          <input
            id={id}
            type="text"
            inputMode="numeric"
            aria-label={label}
            value={value[field] > 0 ? formatDigitsWithDots(String(value[field])) : ''}
            placeholder="0"
            onChange={(e) => updateField(field, e.target.value)}
            className={`w-full h-10 ${
              prefix ? 'pl-8 pr-3' : 'px-3'
            } text-right text-sm font-mono font-medium tabular-nums text-slate-950 bg-transparent hover:bg-white/60 focus:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700`}
          />
        </div>
      </td>
    );
  };

  return (
    <div>
      <div className="mb-1.5">
        <span className="text-sm font-medium text-slate-700">
          {settings.tableNames?.summary || 'Ringkasan Sales'}
        </span>
      </div>

      <div
        className={`rounded-lg overflow-hidden border ${
          error ? 'border-red-500' : 'border-slate-900'
        }`}
      >
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="w-[38%] py-2 px-3 text-center text-xs font-semibold tracking-wide bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                {sSum.salesHeader}
              </th>
              <th className="py-2 px-3 text-center text-xs font-semibold tracking-wide bg-[#b4b4b4] text-slate-950 border-b border-slate-900">
                {sSum.totalHeader}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th
                scope="row"
                className="py-1.5 px-3 text-left text-[13px] font-medium bg-[#c6c6c6] text-slate-950 border-b border-r border-slate-900"
              >
                {grossState.isLocked ? (
                  <span>{sSum.grossSales}</span>
                ) : (
                  <label htmlFor="summary-gross" className="block cursor-pointer">
                    {sSum.grossSales}
                  </label>
                )}
              </th>
              {renderFieldCell('summary-gross', sSum.grossSales, 'grossSales', grossState, 'Rp')}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-1.5 px-3 text-left text-[13px] font-medium bg-[#c6c6c6] text-slate-950 border-b border-r border-slate-900"
              >
                {tiketState.isLocked ? (
                  <span>{sSum.tiket}</span>
                ) : (
                  <label htmlFor="summary-tiket" className="block cursor-pointer">
                    {sSum.tiket}
                  </label>
                )}
              </th>
              {renderFieldCell('summary-tiket', sSum.tiket, 'tiket', tiketState)}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-1.5 px-3 text-left text-[13px] font-medium bg-[#c6c6c6] text-slate-950 border-b border-r border-slate-900"
              >
                {cashState.isLocked ? (
                  <span>{sSum.cash}</span>
                ) : (
                  <label htmlFor="summary-cash" className="block cursor-pointer">
                    {sSum.cash}
                  </label>
                )}
              </th>
              {renderFieldCell('summary-cash', sSum.cash, 'cash', cashState, 'Rp')}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-1.5 px-3 text-left text-[13px] font-medium bg-[#c6c6c6] text-slate-950 border-b border-r border-slate-900"
              >
                {cardEdcState.isLocked ? (
                  <span>{sSum.cardEdc}</span>
                ) : (
                  <label htmlFor="summary-card-edc" className="block cursor-pointer">
                    {sSum.cardEdc}
                  </label>
                )}
              </th>
              {renderFieldCell('summary-card-edc', sSum.cardEdc, 'cardEdc', cardEdcState, 'Rp')}
            </tr>
            <tr className="bg-slate-900 text-white">
              <th
                scope="row"
                className="py-2.5 px-3 text-left text-[13px] font-semibold border-r border-slate-700"
              >
                {sSum.nettSales}
              </th>
              <td
                title={
                  isNettLocked
                    ? formulas
                      ? `Otomatis (Formula): ${formatRuleExpression(
                          formulas,
                          'summary_nettSales',
                          settings
                        )}`
                      : 'Dihitung otomatis oleh formula (ubah di Pengaturan)'
                    : undefined
                }
                aria-disabled={isNettLocked || undefined}
                className={`py-2.5 px-3 text-right text-sm font-mono font-semibold tabular-nums ${
                  isNettLocked
                    ? 'bg-teal-950 text-teal-200 cursor-not-allowed select-none'
                    : ''
                }`}
              >
                <span className={isNettLocked ? 'pointer-events-none select-none' : undefined}>
                  {formatRupiah(nettSales)}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {anyLocked && (
        <p className="mt-1.5 text-xs text-slate-500">
          Sel berwarna hijau dihitung otomatis oleh formula dari Pengaturan.
        </p>
      )}

      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
};
