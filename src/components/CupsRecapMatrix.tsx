import React from 'react';
import {
  CUP_COLUMNS,
  SalesEntry,
} from '../types/sales';
import {
  aggregateCups,
  formatNumber,
  getCupRowTotal,
} from '../utils/salesStorage';
import { AppSettings, ProductTone } from '../types/settings';

interface CupsRecapMatrixProps {
  entries: SalesEntry[];
  settings: AppSettings;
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

export const CupsRecapMatrix: React.FC<CupsRecapMatrixProps> = ({ entries, settings }) => {
  const aggregated = aggregateCups(entries);
  const cupRows = settings.cups.rowList;

  const colSums = {
    black: cupRows.reduce((s, r) => s + (aggregated[r.key]?.black ?? 0), 0),
    white: cupRows.reduce((s, r) => s + (aggregated[r.key]?.white ?? 0), 0),
    other: cupRows.reduce((s, r) => s + (aggregated[r.key]?.other ?? 0), 0),
  };
  const cupsGrandTotal = colSums.black + colSums.white + colSums.other;

  return (
    <section
      id="rekap-cups"
      aria-labelledby="recap-cups-heading"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 id="recap-cups-heading" className="text-lg font-semibold tracking-tight text-slate-900">
            Rekap Total {settings.cups.header}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Akumulasi produk {settings.cups.header} dari {entries.length} laporan yang ditampilkan.
          </p>
        </div>
        <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap shrink-0">
          {formatNumber(cupsGrandTotal)} unit
        </span>
      </div>

      <div className="mt-5 overflow-x-auto">
        <div className="rounded-lg overflow-hidden border border-slate-900">
          <table className="w-full border-collapse table-fixed min-w-[420px]">
            <thead>
              <tr>
                <th className="w-[34%] py-2 px-3 text-center text-xs font-semibold tracking-wide bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {settings.cups.header}
                </th>
                <th className="py-2 px-2 text-center text-xs font-semibold tracking-wide bg-black text-white border-b border-r border-slate-900">
                  {settings.cups.columns.black}
                </th>
                <th className="py-2 px-2 text-center text-xs font-semibold tracking-wide bg-white text-slate-950 border-b border-r border-slate-900">
                  {settings.cups.columns.white}
                </th>
                <th className="py-2 px-2 text-center text-xs font-semibold tracking-wide bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {settings.cups.columns.other}
                </th>
                <th className="w-[16%] py-2 px-2 text-center text-xs font-semibold tracking-wide bg-slate-800 text-white border-b border-slate-900">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {cupRows.map((row) => {
                const cell = aggregated[row.key] ?? { black: 0, white: 0, other: 0 };
                const rowTotal = getCupRowTotal(aggregated, row.key, false);
                const labelClass = getRowLabelClass(row.tone);

                return (
                  <tr key={row.key}>
                    <th
                      scope="row"
                      className={`py-2 px-3 text-left text-[13px] leading-tight border-b border-r border-slate-900 truncate ${labelClass}`}
                      title={row.label}
                    >
                      {row.label}
                    </th>
                    {CUP_COLUMNS.map((col) => {
                      const count = cell[col.key];
                      return (
                        <td
                          key={col.key}
                          className="py-2 px-2 text-center text-sm font-mono font-medium tabular-nums bg-[#e5e5e5] text-slate-950 border-b border-r border-slate-900"
                        >
                          {count > 0 ? formatNumber(count) : <span className="text-slate-400">0</span>}
                        </td>
                      );
                    })}
                    <td className="py-2 px-2 text-center text-sm font-mono font-semibold tabular-nums bg-slate-100 text-slate-900 border-b border-slate-900">
                      {formatNumber(rowTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-200">
                <td className="py-2 px-3 text-xs font-semibold text-slate-900 border-r border-slate-900">
                  Total Per Kolom
                </td>
                <td className="py-2 px-2 text-center text-xs font-mono font-semibold tabular-nums text-slate-900 border-r border-slate-900">
                  {formatNumber(colSums.black)}
                </td>
                <td className="py-2 px-2 text-center text-xs font-mono font-semibold tabular-nums text-slate-900 border-r border-slate-900">
                  {formatNumber(colSums.white)}
                </td>
                <td className="py-2 px-2 text-center text-xs font-mono font-semibold tabular-nums text-slate-900 border-r border-slate-900">
                  {formatNumber(colSums.other)}
                </td>
                <td className="py-2 px-2 text-center text-xs font-mono font-bold tabular-nums text-white bg-slate-900">
                  {formatNumber(cupsGrandTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
};

export const AdditionalRecapMatrix: React.FC<CupsRecapMatrixProps> = ({ entries, settings }) => {
  const additionalRows = settings.additional.rows;
  if (additionalRows.length === 0) return null;

  const aggregated = aggregateCups(entries);
  const additionalTotal = additionalRows.reduce((s, r) => s + (aggregated[r.key]?.black ?? 0), 0);

  return (
    <section
      id="rekap-additional"
      aria-labelledby="recap-additional-heading"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2
            id="recap-additional-heading"
            className="text-lg font-semibold tracking-tight text-slate-900"
          >
            Rekap Total {settings.additional.header}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Akumulasi item {settings.additional.header} dari {entries.length} laporan yang
            ditampilkan.
          </p>
        </div>
        <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap shrink-0">
          {formatNumber(additionalTotal)} unit
        </span>
      </div>

      <div className="mt-5 overflow-x-auto">
        <div className="rounded-lg overflow-hidden border border-slate-900">
          <table className="w-full border-collapse table-fixed">
            <thead>
              <tr>
                <th className="w-[66%] py-2 px-3 text-left text-xs font-semibold tracking-wide bg-[#b4b4b4] text-slate-950 border-b border-r border-slate-900">
                  {settings.additional.header}
                </th>
                <th className="w-[34%] py-2 px-2 text-center text-xs font-semibold tracking-wide bg-[#b4b4b4] text-slate-950 border-b border-slate-900">
                  {settings.additional.qtyHeader}
                </th>
              </tr>
            </thead>
            <tbody>
              {additionalRows.map((row) => {
                const count = aggregated[row.key]?.black ?? 0;
                const labelClass = getRowLabelClass(row.tone);
                return (
                  <tr key={row.key}>
                    <th
                      scope="row"
                      className={`py-2 px-3 text-left text-[13px] leading-tight border-b border-r border-slate-900 truncate ${labelClass}`}
                      title={row.label}
                    >
                      {row.label}
                    </th>
                    <td className="py-2 px-2 text-center text-sm font-mono font-medium tabular-nums bg-[#e5e5e5] text-slate-950 border-b border-slate-900">
                      {count > 0 ? formatNumber(count) : <span className="text-slate-400">0</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-200">
                <td className="py-2 px-3 text-xs font-semibold text-slate-900 border-r border-slate-900">
                  Total {settings.additional.header}
                </td>
                <td className="py-2 px-2 text-center text-xs font-mono font-bold tabular-nums text-white bg-slate-900">
                  {formatNumber(additionalTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
};
