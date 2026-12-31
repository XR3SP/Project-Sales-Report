import React from 'react';
import { AppSettings, CustomTableConfig } from '../types/settings';
import { FormulaConfig, makeCustomCellId } from '../types/formula';
import { isFormulaCellActive } from '../utils/formulaStorage';
import {
  ComputedFormulaValues,
  formatFormulaNumber,
  formatRuleExpression,
} from '../utils/formulaEngine';
import { sanitizeDigits } from '../utils/salesStorage';

interface CustomTableInputProps {
  config: CustomTableConfig;
  values: Record<string, number[]>;
  rawValues?: Record<string, string[]>;
  onChange?: (next: Record<string, number[]>) => void;
  onChangeRaw?: (next: Record<string, string[]>) => void;
  formulas?: FormulaConfig;
  computedValues?: ComputedFormulaValues;
  settings?: AppSettings;
  allowDecimal?: boolean;
}

function sanitizeDecimal(raw: string): string {
  let cleaned = raw.replace(/,/g, '.').replace(/[^\d.-]/g, '');
  const isNeg = cleaned.startsWith('-');
  cleaned = cleaned.replace(/-/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  return (isNeg ? '-' : '') + cleaned.slice(0, 12);
}

export const CustomTableInput: React.FC<CustomTableInputProps> = ({
  config,
  values,
  rawValues,
  onChange,
  onChangeRaw,
  formulas,
  computedValues = {},
  settings,
  allowDecimal = false,
}) => {
  const colCount = Math.max(1, config.columns.length);

  const handleCellChange = (rowId: string, colIndex: number, rawInput: string) => {
    if (allowDecimal && onChangeRaw) {
      const cleaned = sanitizeDecimal(rawInput);
      const prevRow = Array.from({ length: colCount }, (_, i) => rawValues?.[rowId]?.[i] ?? '');
      prevRow[colIndex] = cleaned;
      onChangeRaw({
        ...(rawValues ?? {}),
        [rowId]: prevRow,
      });
      return;
    }

    if (onChange) {
      const digits = sanitizeDigits(rawInput).slice(0, 10);
      const num = digits ? Number(digits) : 0;
      const prevRow = Array.from({ length: colCount }, (_, i) => values[rowId]?.[i] ?? 0);
      prevRow[colIndex] = num;
      onChange({
        ...values,
        [rowId]: prevRow,
      });
    }
  };

  const minWidthClass =
    colCount >= 8
      ? 'min-w-[820px]'
      : colCount >= 5
        ? 'min-w-[600px]'
        : colCount >= 4
          ? 'min-w-[460px]'
          : 'min-w-[260px]';

  const labelWidthClass =
    colCount === 1
      ? 'w-[58%]'
      : colCount === 2
        ? 'w-[46%]'
        : colCount === 3
          ? 'w-[37%]'
          : 'w-[180px]';

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-900 bg-white">
      <table className={`w-full ${minWidthClass} border-collapse table-fixed`}>
        <thead>
          <tr>
            <th
              className={`${labelWidthClass} py-2 px-2.5 text-left text-[11px] font-semibold tracking-wide bg-[#ccebd8] text-slate-950 border-b border-r border-slate-900 truncate`}
              title={config.title}
            >
              {config.title}
            </th>
            {config.columns.map((colHeader, idx) => (
              <th
                key={`${config.id}-col-${idx}`}
                className={`py-2 px-1 text-center text-[11px] font-semibold tracking-wide bg-[#ccebd8] text-slate-950 border-b truncate ${
                  idx < config.columns.length - 1 ? 'border-r border-slate-900' : 'border-slate-900'
                }`}
                title={colHeader}
              >
                {colHeader}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {config.rows.length === 0 ? (
            <tr>
              <td
                colSpan={colCount + 1}
                className="py-4 px-3 text-center text-xs text-slate-500 bg-slate-50"
              >
                Belum ada baris. Tambahkan melalui halaman Pengaturan.
              </td>
            </tr>
          ) : (
            config.rows.map((row, rowIndex) => {
              const isLastRow = rowIndex === config.rows.length - 1;
              const rowValues = values[row.id] ?? [];
              const displayLabel = row.label || `Item ${rowIndex + 1}`;
              return (
                <tr key={row.id}>
                  <th
                    scope="row"
                    className={`h-9 px-2.5 text-left text-[13px] font-medium text-slate-950 bg-[#e5e5e5] border-r border-slate-900 truncate ${
                      isLastRow ? '' : 'border-b'
                    }`}
                    title={displayLabel}
                  >
                    {displayLabel}
                  </th>
                  {config.columns.map((colHeader, colIdx) => {
                    const cellId = makeCustomCellId(config.id, row.id, colIdx);
                    const hasFormula = isFormulaCellActive(formulas, cellId);
                    const computedVal = computedValues[cellId];
                    const isLocked = hasFormula || computedVal !== undefined;

                    const cellDisplayText = allowDecimal
                      ? rawValues?.[row.id]?.[colIdx] ?? ''
                      : rowValues[colIdx] > 0
                        ? String(rowValues[colIdx])
                        : '';

                    const formulaTooltip =
                      isLocked && formulas && settings
                        ? `Otomatis (Formula): ${formatRuleExpression(formulas, cellId, settings)}`
                        : isLocked
                          ? 'Dihitung otomatis oleh formula'
                          : undefined;

                    return (
                      <td
                        key={`${row.id}-c-${colIdx}`}
                        title={formulaTooltip}
                        className={`p-0 border-slate-900 ${
                          isLocked ? 'bg-teal-50 cursor-not-allowed select-none' : 'bg-[#d4d4d4]'
                        } ${isLastRow ? '' : 'border-b'} ${
                          colIdx < config.columns.length - 1 ? 'border-r' : ''
                        }`}
                      >
                        {isLocked ? (
                          <div
                            aria-disabled="true"
                            className="w-full h-9 px-1.5 flex items-center justify-center text-sm font-mono font-semibold tabular-nums text-teal-900 pointer-events-none select-none truncate"
                          >
                            {computedVal !== undefined ? formatFormulaNumber(computedVal) : '0'}
                          </div>
                        ) : (
                          <input
                            type="text"
                            inputMode={allowDecimal ? 'decimal' : 'numeric'}
                            aria-label={`${displayLabel} ${colHeader}`}
                            value={cellDisplayText}
                            placeholder=""
                            onChange={(e) => handleCellChange(row.id, colIdx, e.target.value)}
                            className="w-full h-9 px-1 text-center text-sm font-mono font-medium tabular-nums text-slate-950 bg-transparent hover:bg-white/60 focus:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700"
                          />
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};
