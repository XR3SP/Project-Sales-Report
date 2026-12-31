import React from 'react';
import { RotateCcw } from 'lucide-react';
import { SalesBotolSettings } from '../types/settings';
import { createDefaultSalesBotolSettings } from '../utils/settingsStorage';

interface SalesBotolSettingsEditorProps {
  outletName: string;
  onUpdateOutletName: (name: string) => void;
  salesBotol: SalesBotolSettings;
  onUpdateSalesBotol: (updater: (prev: SalesBotolSettings) => SalesBotolSettings) => void;
}

function safeHex(raw: string, fallback: string): string {
  const cleaned = raw.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(cleaned) ? cleaned : fallback;
}

const headerInputCls =
  'w-full min-w-0 h-7 px-1 text-center font-bold bg-transparent text-black border border-transparent hover:border-black/30 focus:border-black focus:bg-white/85 rounded-[2px] transition-colors focus-visible:outline-none';

const metaInputCls =
  'w-full min-w-0 h-7 px-1.5 text-left font-bold italic bg-transparent text-black border border-transparent hover:border-slate-400 focus:border-teal-700 focus:bg-white rounded-[2px] transition-colors focus-visible:outline-none';

export const SalesBotolSettingsEditor: React.FC<SalesBotolSettingsEditorProps> = ({
  outletName,
  onUpdateOutletName,
  salesBotol,
  onUpdateSalesBotol,
}) => {
  const sb = salesBotol;
  const headerHex = safeHex(sb.headerColor, '#F7B046');
  const dynamicCss = `.sb-cfg-hdr { background-color: ${headerHex}; color: #000000; }`;

  const update = (patch: Partial<SalesBotolSettings>) => {
    onUpdateSalesBotol((prev) => ({
      ...prev,
      ...patch,
    }));
  };

  return (
    <div className="space-y-4">
      <style>{dynamicCss}</style>

      {/* Compact color & reset toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="color"
            aria-label="Warna header dan baris total"
            value={headerHex}
            onChange={(e) => update({ headerColor: safeHex(e.target.value, sb.headerColor) })}
            className="w-6 h-6 rounded border border-slate-300 p-0 cursor-pointer bg-white shrink-0"
          />
          <span>Warna Header &amp; Total</span>
          <span className="font-mono text-[11px] text-slate-500">{headerHex}</span>
        </label>

        <button
          type="button"
          onClick={() => update(createDefaultSalesBotolSettings())}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset Format
        </button>
      </div>

      {/* Inline-editable mirror of the exported Sales & Botol Use weekly table */}
      <div className="overflow-x-auto border border-slate-300 rounded-lg bg-white p-4 sm:p-5">
        <div className="w-full max-w-2xl font-serif text-[13px] text-black space-y-3">
          {/* Editable Outlet & Periode header */}
          <div className="space-y-1">
            <div className="grid grid-cols-[110px_1fr] gap-2 items-center max-w-sm">
              <input
                type="text"
                maxLength={25}
                aria-label="Label awalan Outlet"
                value={sb.outletPrefix}
                onChange={(e) => update({ outletPrefix: e.target.value })}
                className={metaInputCls}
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
            <div className="grid grid-cols-[110px_1fr] gap-2 items-center max-w-sm">
              <input
                type="text"
                maxLength={25}
                aria-label="Label awalan Periode"
                value={sb.periodPrefix}
                onChange={(e) => update({ periodPrefix: e.target.value })}
                className={metaInputCls}
              />
              <span className="px-1.5 font-bold italic text-slate-500 select-none">
                DESEMBER
              </span>
            </div>
          </div>

          <table className="w-full min-w-[560px] border-collapse table-fixed">
            <thead>
              <tr className="sb-cfg-hdr">
                <th rowSpan={2} className="w-[12%] border border-black p-1 text-center">
                  <input
                    type="text"
                    maxLength={20}
                    aria-label="Header kolom Tanggal"
                    value={sb.tglHeader}
                    onChange={(e) => update({ tglHeader: e.target.value })}
                    className={headerInputCls}
                  />
                </th>
                <th rowSpan={2} className="w-[20%] border border-black p-1 text-center">
                  <input
                    type="text"
                    maxLength={30}
                    aria-label="Header kolom Gross Sales"
                    value={sb.grossSalesHeader}
                    onChange={(e) => update({ grossSalesHeader: e.target.value })}
                    className={headerInputCls}
                  />
                </th>
                <th colSpan={3} className="w-[48%] border border-black p-1 text-center">
                  <input
                    type="text"
                    maxLength={30}
                    aria-label="Header grup Botol Use"
                    value={sb.botolGroupHeader}
                    onChange={(e) => update({ botolGroupHeader: e.target.value })}
                    className={headerInputCls}
                  />
                </th>
                <th rowSpan={2} className="w-[20%] border border-black p-1 text-center">
                  <input
                    type="text"
                    maxLength={25}
                    aria-label="Header kolom RTBTL"
                    value={sb.rtbtlHeader}
                    onChange={(e) => update({ rtbtlHeader: e.target.value })}
                    className={headerInputCls}
                  />
                </th>
              </tr>
              <tr className="sb-cfg-hdr">
                <th className="border border-black p-1 text-center">
                  <input
                    type="text"
                    maxLength={25}
                    aria-label="Header varian botol 1"
                    value={sb.blackHeader}
                    onChange={(e) => update({ blackHeader: e.target.value })}
                    className={headerInputCls}
                  />
                </th>
                <th className="border border-black p-1 text-center">
                  <input
                    type="text"
                    maxLength={25}
                    aria-label="Header varian botol 2"
                    value={sb.whiteHeader}
                    onChange={(e) => update({ whiteHeader: e.target.value })}
                    className={headerInputCls}
                  />
                </th>
                <th className="border border-black p-1 text-center">
                  <input
                    type="text"
                    maxLength={25}
                    aria-label="Header varian botol 3"
                    value={sb.otherHeader}
                    onChange={(e) => update({ otherHeader: e.target.value })}
                    className={headerInputCls}
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-white text-slate-600">
                <td className="border border-black py-1 px-2 text-center font-bold text-black">1</td>
                <td className="border border-black py-1 px-2 text-center tabular-nums">1.622.000</td>
                <td className="border border-black py-1 px-2 text-center tabular-nums">3</td>
                <td className="border border-black py-1 px-2 text-center tabular-nums" />
                <td className="border border-black py-1 px-2 text-center tabular-nums" />
                <td className="border border-black py-1 px-2 text-center tabular-nums">648.800</td>
              </tr>
              <tr className="bg-white text-slate-600">
                <td className="border border-black py-1 px-2 text-center font-bold text-black">2</td>
                <td className="border border-black py-1 px-2 text-center tabular-nums">4.549.000</td>
                <td className="border border-black py-1 px-2 text-center tabular-nums">7</td>
                <td className="border border-black py-1 px-2 text-center tabular-nums" />
                <td className="border border-black py-1 px-2 text-center tabular-nums" />
                <td className="border border-black py-1 px-2 text-center tabular-nums">649.857</td>
              </tr>
              <tr className="sb-cfg-hdr">
                <td className="border border-black p-1 text-center">
                  <input
                    type="text"
                    maxLength={20}
                    aria-label="Label baris TOTAL"
                    value={sb.totalLabel}
                    onChange={(e) => update({ totalLabel: e.target.value })}
                    className={headerInputCls}
                  />
                </td>
                <td className="border border-black py-1 px-2 text-center tabular-nums">6.171.000</td>
                <td className="border border-black py-1 px-2 text-center tabular-nums">10</td>
                <td className="border border-black py-1 px-2 text-center tabular-nums">0</td>
                <td className="border border-black py-1 px-2 text-center tabular-nums">0</td>
                <td className="border border-black py-1 px-2 text-center tabular-nums">1.298.657</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
