import React from 'react';
import { CupValues } from '../types/sales';
import { AppSettings, ProductTone } from '../types/settings';
import { sanitizeDigits } from '../utils/salesStorage';

interface AdditionalTableInputProps {
  value: CupValues;
  onChangeRow: (rowKey: string, qty: number) => void;
  settings: AppSettings;
}

function getLabelClass(tone?: ProductTone): string {
  switch (tone) {
    case 'magenta':
      return 'bg-[#b332a4] text-white font-medium';
    case 'green':
      return 'bg-[#3ab016] text-slate-950 font-semibold';
    case 'red':
      return 'bg-[#ef0d0d] text-slate-950 font-semibold';
    default:
      return 'bg-[#b4b4b4] text-slate-950 font-medium';
  }
}

export const AdditionalTableInput: React.FC<AdditionalTableInputProps> = ({
  value,
  onChangeRow,
  settings,
}) => {
  const rows = settings.additional.rows;
  if (rows.length === 0) return null;

  return (
    <div className="rounded-lg overflow-hidden border border-slate-900 bg-white">
      <table className="w-full border-collapse table-fixed">
        <thead>
          <tr>
            <th className="w-[60%] py-2 px-2.5 text-left text-[11px] font-semibold tracking-wide bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
              {settings.additional.header}
            </th>
            <th className="w-[40%] py-2 px-2 text-center text-[11px] font-semibold tracking-wide bg-[#b4b4b4] text-slate-950 border-b border-slate-900">
              {settings.additional.qtyHeader}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const isLastRow = index === rows.length - 1;
            const qty = value[row.key]?.black ?? 0;
            return (
              <tr key={row.key}>
                <th
                  scope="row"
                  className={`h-9 px-2.5 text-left text-[13px] leading-tight border-r border-slate-900 truncate ${
                    isLastRow ? '' : 'border-b'
                  } ${getLabelClass(row.tone)}`}
                  title={row.label}
                >
                  {row.label}
                </th>
                <td
                  className={`p-0 bg-[#d4d4d4] border-slate-900 ${
                    isLastRow ? '' : 'border-b'
                  }`}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`${row.label} ${settings.additional.qtyHeader}`}
                    value={qty > 0 ? String(qty) : ''}
                    placeholder=""
                    onChange={(e) => {
                      const digits = sanitizeDigits(e.target.value).slice(0, 6);
                      onChangeRow(row.key, digits ? Number(digits) : 0);
                    }}
                    className="w-full h-9 px-2 text-center text-sm font-mono font-medium tabular-nums text-slate-950 bg-transparent hover:bg-white/60 focus:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700"
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
