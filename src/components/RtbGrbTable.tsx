import React from 'react';
import { AppSettings } from '../types/settings';
import { FormulaConfig } from '../types/formula';
import { isFormulaCellActive } from '../utils/formulaStorage';
import { formatRuleExpression } from '../utils/formulaEngine';

interface RtbGrbTableProps {
  rtbtl?: number | null;
  grbtl?: number | null;
  manualGrbtl?: string;
  manualRtbtl?: string;
  onChangeGrbtl?: (val: string) => void;
  onChangeRtbtl?: (val: string) => void;
  settings?: AppSettings;
  formulas?: FormulaConfig;
}

function sanitizeDecimal(raw: string): string {
  let cleaned = raw.replace(/,/g, '.').replace(/[^\d.-]/g, '');
  const isNeg = cleaned.startsWith('-');
  cleaned = cleaned.replace(/-/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  return (isNeg ? '-' : '') + cleaned.slice(0, 10);
}

function formatFormulaValue(value?: number | null): string {
  if (value === null || value === undefined) return '0';
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(value);
}

export const RtbGrbTable: React.FC<RtbGrbTableProps> = ({
  rtbtl = null,
  grbtl = null,
  manualGrbtl = '',
  manualRtbtl = '',
  onChangeGrbtl,
  onChangeRtbtl,
  settings,
  formulas,
}) => {
  const grbtlLabel = settings?.summary.grbtlLabel || 'GRBTL';
  const rtbtlLabel = settings?.summary.rtbtlLabel || 'RTBTL';
  const tableTitle = settings?.tableNames?.rtbGrb || `${grbtlLabel} & ${rtbtlLabel}`;
  const isGrbtlLocked = grbtl !== null || isFormulaCellActive(formulas, 'grbtl');
  const isRtbtlLocked = rtbtl !== null || isFormulaCellActive(formulas, 'rtbtl');

  const grbtlTooltip =
    isGrbtlLocked && formulas && settings
      ? `Otomatis (Formula): ${formatRuleExpression(formulas, 'grbtl', settings)}`
      : isGrbtlLocked
        ? 'Dihitung otomatis oleh formula (ubah di Pengaturan)'
        : undefined;
  const rtbtlTooltip =
    isRtbtlLocked && formulas && settings
      ? `Otomatis (Formula): ${formatRuleExpression(formulas, 'rtbtl', settings)}`
      : isRtbtlLocked
        ? 'Dihitung otomatis oleh formula (ubah di Pengaturan)'
        : undefined;

  return (
    <div className="max-w-md">
      <div className="mb-1.5">
        <span className="text-sm font-medium text-slate-700">{tableTitle}</span>
      </div>

      <div className="rounded-lg overflow-hidden border border-slate-900">
        <table className="w-full border-collapse">
          <tbody>
            <tr>
              <th
                scope="row"
                className="w-[38%] py-2.5 px-3 text-left text-[13px] font-medium bg-[#c6c6c6] text-slate-950 border-b border-r border-slate-900"
              >
                {grbtlLabel}
              </th>
              <td
                title={grbtlTooltip}
                className={`border-b border-slate-900 ${
                  isGrbtlLocked ? 'py-2.5 px-3 bg-teal-50 cursor-not-allowed select-none' : 'p-0 bg-[#dcdcdc]'
                }`}
              >
                {isGrbtlLocked ? (
                  <div
                    aria-disabled="true"
                    className="text-right text-sm font-mono font-semibold tabular-nums text-teal-900 pointer-events-none select-none"
                  >
                    {grbtl !== null ? formatFormulaValue(grbtl) : '0'}
                  </div>
                ) : (
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={grbtlLabel}
                    placeholder="0"
                    value={manualGrbtl}
                    onChange={(e) => onChangeGrbtl?.(sanitizeDecimal(e.target.value))}
                    className="w-full h-10 px-3 text-right text-sm font-mono font-medium tabular-nums text-slate-950 bg-transparent hover:bg-white/60 focus:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700"
                  />
                )}
              </td>
            </tr>
            <tr>
              <th
                scope="row"
                className="w-[38%] py-2.5 px-3 text-left text-[13px] font-medium bg-[#c6c6c6] text-slate-950 border-r border-slate-900"
              >
                {rtbtlLabel}
              </th>
              <td
                title={rtbtlTooltip}
                className={
                  isRtbtlLocked
                    ? 'py-2.5 px-3 bg-teal-50 cursor-not-allowed select-none'
                    : 'p-0 bg-[#dcdcdc]'
                }
              >
                {isRtbtlLocked ? (
                  <div
                    aria-disabled="true"
                    className="text-right text-sm font-mono font-semibold tabular-nums text-teal-900 pointer-events-none select-none"
                  >
                    {rtbtl !== null ? formatFormulaValue(rtbtl) : '0'}
                  </div>
                ) : (
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={rtbtlLabel}
                    placeholder="0"
                    value={manualRtbtl}
                    onChange={(e) => onChangeRtbtl?.(sanitizeDecimal(e.target.value))}
                    className="w-full h-10 px-3 text-right text-sm font-mono font-medium tabular-nums text-slate-950 bg-transparent hover:bg-white/60 focus:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700"
                  />
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="mt-1.5 text-xs text-slate-500">
        {isGrbtlLocked || isRtbtlLocked
          ? 'Sel berwarna hijau dihitung otomatis oleh formula dari Pengaturan.'
          : 'Kosongkan formula di Pengaturan agar sel bisa diisi manual.'}
      </p>
    </div>
  );
};
