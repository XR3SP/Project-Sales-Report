import React from 'react';
import { RotateCcw } from 'lucide-react';
import { ExcelExportWasteRerunSettings } from '../types/settings';
import { createDefaultExcelExportSettings } from '../utils/settingsStorage';

interface WasteRerunSettingsEditorProps {
  outletName: string;
  onUpdateOutletName: (name: string) => void;
  wasteRerun: ExcelExportWasteRerunSettings;
  onUpdateWasteRerun: (
    updater: (prev: ExcelExportWasteRerunSettings) => ExcelExportWasteRerunSettings
  ) => void;
}

function safeHex(raw: string, fallback: string): string {
  const cleaned = raw.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(cleaned) ? cleaned : fallback;
}

const headerInputCls =
  'w-full min-w-0 h-7 px-1 text-center font-bold bg-transparent text-black border border-transparent hover:border-black/30 focus:border-black focus:bg-white/85 rounded-[2px] transition-colors focus-visible:outline-none';

const totalInputCls =
  'w-full min-w-0 h-7 px-1 text-center font-bold bg-transparent border border-transparent hover:border-white/40 focus:border-white focus:bg-white/90 focus:text-black rounded-[2px] transition-colors focus-visible:outline-none';

const metaInputCls =
  'w-full min-w-0 h-7 px-1.5 text-left font-bold italic bg-transparent text-black border border-transparent hover:border-slate-400 focus:border-teal-700 focus:bg-white rounded-[2px] transition-colors focus-visible:outline-none';

function formatSampleNum(value: number | null, decimals: 0 | 2 | 3, showZero = false): string {
  if (value === null) return '';
  if (value === 0) return showZero ? '0' : '';
  return value.toFixed(decimals);
}

const SAMPLE_DAYS = [
  { tgl: '01-Dec-2026', hari: 'SENIN', right: false, b: 0.5, w: 0.25, e: null as number | null },
  { tgl: '02-Dec-2026', hari: 'SELASA', right: false, b: null as number | null, w: 0.15, e: null as number | null },
  { tgl: '04-Dec-2026', hari: 'KAMIS', right: true, b: 0.4, w: null as number | null, e: 0.1 },
];

export const WasteRerunSettingsEditor: React.FC<WasteRerunSettingsEditorProps> = ({
  outletName,
  onUpdateOutletName,
  wasteRerun,
  onUpdateWasteRerun,
}) => {
  const wr = wasteRerun;
  const headerHex = safeHex(wr.headerColor, '#70AD47');
  const totalHex = safeHex(wr.totalColor, '#548235');
  const totalTextHex = safeHex(wr.totalTextColor, '#FFFFFF');

  const dynamicCss = `
    .wr-cfg-hdr { background-color: ${headerHex}; color: #000000; }
    .wr-cfg-tot { background-color: ${totalHex}; color: ${totalTextHex}; }
    .wr-cfg-tot-inp { color: ${totalTextHex}; }
  `;

  const update = (patch: Partial<ExcelExportWasteRerunSettings>) => {
    onUpdateWasteRerun((prev) => ({
      ...prev,
      ...patch,
    }));
  };

  const renderEditableBlock = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    const titleVal = isLeft ? wr.leftTitle : wr.rightTitle;
    const sampleB = isLeft ? 0.5 : 0.4;
    const sampleW = isLeft ? 0.4 : 0;
    const sampleE = isLeft ? 0 : 0.1;

    return (
      <div className="min-w-[440px] flex-1">
        <table className="w-full border-collapse text-xs table-fixed">
          <thead>
            <tr className="wr-cfg-hdr">
              <th rowSpan={2} className="w-[22%] border border-dotted border-black p-1 text-center">
                <input
                  type="text"
                  maxLength={20}
                  aria-label={`Header kolom Tanggal (${isLeft ? 'kiri' : 'kanan'})`}
                  value={wr.tglHeader}
                  onChange={(e) => update({ tglHeader: e.target.value })}
                  className={headerInputCls}
                />
              </th>
              <th rowSpan={2} className="w-[18%] border border-dotted border-black p-1 text-center">
                <input
                  type="text"
                  maxLength={20}
                  aria-label={`Header kolom Hari (${isLeft ? 'kiri' : 'kanan'})`}
                  value={wr.hariHeader}
                  onChange={(e) => update({ hariHeader: e.target.value })}
                  className={headerInputCls}
                />
              </th>
              <th colSpan={3} className="w-[60%] border border-dotted border-black p-1 text-center">
                <input
                  type="text"
                  maxLength={40}
                  aria-label={isLeft ? 'Judul tabel kiri' : 'Judul tabel kanan'}
                  value={titleVal}
                  onChange={(e) =>
                    update(
                      isLeft
                        ? { leftTitle: e.target.value.toUpperCase() }
                        : { rightTitle: e.target.value.toUpperCase() }
                    )
                  }
                  className={`${headerInputCls} uppercase text-[13px]`}
                />
              </th>
            </tr>
            <tr className="wr-cfg-hdr">
              <th className="w-[22%] border border-dotted border-black p-1 text-center">
                <input
                  type="text"
                  maxLength={25}
                  aria-label="Header varian 1"
                  value={wr.blackHeader}
                  onChange={(e) => update({ blackHeader: e.target.value })}
                  className={`${headerInputCls} text-[11px]`}
                />
              </th>
              <th className="w-[22%] border border-dotted border-black p-1 text-center">
                <input
                  type="text"
                  maxLength={25}
                  aria-label="Header varian 2"
                  value={wr.whiteHeader}
                  onChange={(e) => update({ whiteHeader: e.target.value })}
                  className={`${headerInputCls} text-[11px]`}
                />
              </th>
              <th className="w-[16%] border border-dotted border-black p-1 text-center">
                <input
                  type="text"
                  maxLength={25}
                  aria-label="Header varian 3"
                  value={wr.extraHeader}
                  onChange={(e) => update({ extraHeader: e.target.value })}
                  className={`${headerInputCls} text-[11px]`}
                />
              </th>
            </tr>
          </thead>
          <tbody>
            {SAMPLE_DAYS.map((d) => {
              const showVals = isLeft ? !d.right : d.right;
              return (
                <tr key={`${side}-${d.tgl}`} className="bg-white text-slate-600">
                  <td className="border border-dotted border-slate-700 py-1.5 px-2 text-center font-mono tabular-nums whitespace-nowrap">
                    {d.tgl}
                  </td>
                  <td className="border border-dotted border-slate-700 py-1.5 px-2 text-center font-bold text-slate-900 whitespace-nowrap">
                    {d.hari}
                  </td>
                  <td className="border border-dotted border-slate-700 py-1.5 px-2 text-center font-mono tabular-nums">
                    {showVals ? formatSampleNum(d.b, wr.numberDecimals) : ''}
                  </td>
                  <td className="border border-dotted border-slate-700 py-1.5 px-2 text-center font-mono tabular-nums">
                    {showVals ? formatSampleNum(d.w, wr.numberDecimals) : ''}
                  </td>
                  <td className="border border-dotted border-slate-700 py-1.5 px-2 text-center font-mono tabular-nums">
                    {showVals ? formatSampleNum(d.e, wr.numberDecimals) : ''}
                  </td>
                </tr>
              );
            })}
            <tr className="wr-cfg-hdr font-semibold">
              <td className="border border-dotted border-black p-1 text-center">
                <input
                  type="text"
                  maxLength={20}
                  aria-label="Label baris minggu"
                  value={wr.weekLabel}
                  onChange={(e) => update({ weekLabel: e.target.value })}
                  className={headerInputCls}
                />
              </td>
              <td className="border border-dotted border-black py-1.5 px-2" />
              <td className="border border-dotted border-black py-1.5 px-2 text-center font-mono tabular-nums">
                {formatSampleNum(sampleB, wr.numberDecimals, true)}
              </td>
              <td className="border border-dotted border-black py-1.5 px-2 text-center font-mono tabular-nums">
                {formatSampleNum(sampleW, wr.numberDecimals, true)}
              </td>
              <td className="border border-dotted border-black py-1.5 px-2 text-center font-mono tabular-nums">
                {formatSampleNum(sampleE, wr.numberDecimals, true)}
              </td>
            </tr>
            {wr.showMonthlyTotal && (
              <tr className="wr-cfg-tot font-semibold">
                <td className="border border-dotted border-black p-1 text-center">
                  <input
                    type="text"
                    maxLength={20}
                    aria-label="Label baris total bulanan"
                    value={wr.totalLabel}
                    onChange={(e) => update({ totalLabel: e.target.value })}
                    className={`${totalInputCls} wr-cfg-tot-inp`}
                  />
                </td>
                <td className="border border-dotted border-black py-1.5 px-2" />
                <td className="border border-dotted border-black py-1.5 px-2 text-center font-mono tabular-nums">
                  {formatSampleNum(sampleB, wr.numberDecimals, true)}
                </td>
                <td className="border border-dotted border-black py-1.5 px-2 text-center font-mono tabular-nums">
                  {formatSampleNum(sampleW, wr.numberDecimals, true)}
                </td>
                <td className="border border-dotted border-black py-1.5 px-2 text-center font-mono tabular-nums">
                  {formatSampleNum(sampleE, wr.numberDecimals, true)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <style>{dynamicCss}</style>

      {/* Compact color, options & reset toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="color"
              aria-label="Warna header dan baris minggu"
              value={headerHex}
              onChange={(e) => update({ headerColor: safeHex(e.target.value, wr.headerColor) })}
              className="w-6 h-6 rounded border border-slate-300 p-0 cursor-pointer bg-white shrink-0"
            />
            <span>Header &amp; Minggu</span>
          </label>

          <label className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="color"
              aria-label="Warna latar baris total"
              value={totalHex}
              onChange={(e) => update({ totalColor: safeHex(e.target.value, wr.totalColor) })}
              className="w-6 h-6 rounded border border-slate-300 p-0 cursor-pointer bg-white shrink-0"
            />
            <span>Latar Total</span>
          </label>

          <label className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="color"
              aria-label="Warna teks baris total"
              value={totalTextHex}
              onChange={(e) =>
                update({ totalTextColor: safeHex(e.target.value, wr.totalTextColor) })
              }
              className="w-6 h-6 rounded border border-slate-300 p-0 cursor-pointer bg-white shrink-0"
            />
            <span>Teks Total</span>
          </label>

          <label className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700">
            <span>Desimal</span>
            <select
              aria-label="Jumlah angka desimal"
              value={wr.numberDecimals}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (n === 0 || n === 2 || n === 3) {
                  update({ numberDecimals: n });
                }
              }}
              className="h-6 px-1.5 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-700"
            >
              <option value={0}>0</option>
              <option value={2}>0,00</option>
              <option value={3}>0,000</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={wr.showRightTable}
              onChange={(e) => update({ showRightTable: e.target.checked })}
              className="w-3.5 h-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span>Tabel Kanan</span>
          </label>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={wr.showMonthlyTotal}
              onChange={(e) => update({ showMonthlyTotal: e.target.checked })}
              className="w-3.5 h-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span>Total Bulanan</span>
          </label>
        </div>

        <button
          type="button"
          onClick={() => update(createDefaultExcelExportSettings().wasteRerun)}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset Format
        </button>
      </div>

      {/* Inline-editable mirror of Waste & Rerun tables */}
      <div className="overflow-x-auto border border-slate-300 rounded-lg bg-white p-4 sm:p-5 space-y-4">
        <div className="space-y-1 text-[13px] max-w-md">
          <div className="grid grid-cols-[150px_1fr] gap-2 items-center">
            <input
              type="text"
              maxLength={30}
              aria-label="Label awalan Outlet"
              value={wr.outletPrefix}
              onChange={(e) => update({ outletPrefix: e.target.value })}
              className={`${metaInputCls} text-right`}
            />
            <input
              type="text"
              maxLength={50}
              aria-label="Nama Outlet (dipakai semua laporan)"
              value={outletName}
              onChange={(e) => onUpdateOutletName(e.target.value.toUpperCase())}
              placeholder="CANGGU"
              className={`${metaInputCls} uppercase`}
            />
          </div>
          <div className="grid grid-cols-[150px_1fr] gap-2 items-center">
            <input
              type="text"
              maxLength={30}
              aria-label="Label awalan Periode"
              value={wr.periodPrefix}
              onChange={(e) => update({ periodPrefix: e.target.value })}
              className={`${metaInputCls} text-right`}
            />
            <span className="px-1.5 font-bold text-slate-500 select-none">December 2026</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="flex flex-col xl:flex-row gap-6 items-start">
            {renderEditableBlock('left')}
            {wr.showRightTable && renderEditableBlock('right')}
          </div>
        </div>
      </div>
    </div>
  );
};
