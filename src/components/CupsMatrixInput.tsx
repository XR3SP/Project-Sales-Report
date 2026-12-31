import React from 'react';
import {
  CUP_COLUMNS,
  CupColumnKey,
  CupValues,
} from '../types/sales';
import { AppSettings, ProductTone } from '../types/settings';
import { sanitizeDigits } from '../utils/salesStorage';

interface CupsMatrixInputProps {
  value: CupValues;
  onChange: (next: CupValues) => void;
  settings: AppSettings;
  error?: string;
}

function getRowLabelClass(tone?: ProductTone): string {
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

export const CupsMatrixInput: React.FC<CupsMatrixInputProps> = ({
  value,
  onChange,
  settings,
  error,
}) => {
  const rows = settings.cups.rowList;

  const handleCellChange = (rowKey: string, colKey: CupColumnKey, rawValue: string) => {
    const digits = sanitizeDigits(rawValue).slice(0, 6);
    const num = digits ? Number(digits) : 0;
    onChange({
      ...value,
      [rowKey]: {
        ...(value[rowKey] ?? { black: 0, white: 0, other: 0 }),
        [colKey]: num,
      },
    });
  };

  return (
    <div>
      <div
        className={`rounded-lg overflow-hidden border ${
          error ? 'border-red-500' : 'border-slate-900'
        }`}
      >
        <table className="w-full border-collapse table-fixed">
          <thead>
            <tr>
              <th className="w-[38%] py-2 px-2.5 text-center text-xs font-semibold tracking-wide bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                {settings.cups.header}
              </th>
              <th className="py-2 px-2 text-center text-xs font-semibold tracking-wide bg-black text-white border-b border-r border-slate-900">
                {settings.cups.columns.black}
              </th>
              <th className="py-2 px-2 text-center text-xs font-semibold tracking-wide bg-white text-slate-950 border-b border-r border-slate-900">
                {settings.cups.columns.white}
              </th>
              <th className="py-2 px-2 text-center text-xs font-semibold tracking-wide bg-[#b4b4b4] text-slate-950 border-b border-slate-900">
                {settings.cups.columns.other}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="py-4 px-3 text-center text-xs text-slate-500 bg-slate-50"
                >
                  Belum ada baris. Tambahkan melalui halaman Pengaturan.
                </td>
              </tr>
            ) : (
              rows.map((row, rowIndex) => {
                const isLastRow = rowIndex === rows.length - 1;
                const rowValue = value[row.key] ?? { black: 0, white: 0, other: 0 };
                const labelClass = getRowLabelClass(row.tone);

                return (
                  <tr key={row.key}>
                    <th
                      scope="row"
                      className={`py-1.5 px-2.5 text-left text-[13px] leading-tight border-r border-slate-900 truncate ${
                        isLastRow ? '' : 'border-b'
                      } ${labelClass}`}
                      title={row.label}
                    >
                      {row.label}
                    </th>
                    {CUP_COLUMNS.map((col, colIndex) => {
                      const isLastCol = colIndex === CUP_COLUMNS.length - 1;
                      const cellValue = rowValue[col.key];
                      const colLabel = settings.cups.columns[col.key] || col.label;
                      return (
                        <td
                          key={col.key}
                          className={`p-0 bg-[#d4d4d4] border-slate-900 ${
                            isLastRow ? '' : 'border-b'
                          } ${isLastCol ? '' : 'border-r'}`}
                        >
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`${row.label} ${colLabel}`}
                            value={cellValue > 0 ? String(cellValue) : ''}
                            placeholder=""
                            onChange={(e) => handleCellChange(row.key, col.key, e.target.value)}
                            className="w-full h-9 px-1 text-center text-sm font-mono font-medium tabular-nums text-slate-950 bg-transparent hover:bg-white/60 focus:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700"
                          />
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
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
};
