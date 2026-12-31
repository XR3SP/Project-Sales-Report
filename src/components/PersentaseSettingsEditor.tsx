import React from 'react';
import { RotateCcw } from 'lucide-react';
import { ExcelExportPersentaseSettings } from '../types/settings';
import { createDefaultExcelExportSettings } from '../utils/settingsStorage';

interface PersentaseSettingsEditorProps {
  outletName: string;
  onUpdateOutletName: (name: string) => void;
  persentase: ExcelExportPersentaseSettings;
  onUpdatePersentase: (
    updater: (prev: ExcelExportPersentaseSettings) => ExcelExportPersentaseSettings
  ) => void;
}

function safeHex(raw: string, fallback: string): string {
  const cleaned = raw.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(cleaned) ? cleaned : fallback;
}

const cellInputCls =
  'w-full min-w-0 h-7 px-1 text-left font-medium bg-transparent text-black border border-transparent hover:border-black/30 focus:border-black focus:bg-white/85 rounded-[2px] transition-colors focus-visible:outline-none';

const metaInputCls =
  'w-full min-w-0 h-7 px-1.5 text-left font-bold bg-transparent text-black border border-transparent hover:border-slate-400 focus:border-teal-700 focus:bg-white rounded-[2px] transition-colors focus-visible:outline-none';

export const PersentaseSettingsEditor: React.FC<PersentaseSettingsEditorProps> = ({
  outletName,
  onUpdateOutletName,
  persentase,
  onUpdatePersentase,
}) => {
  const ex = persentase;
  const headerHex = safeHex(ex.headerColor, '#A6A6A6');
  const dateHex = safeHex(ex.dateColor, '#FFFF00');

  const dynamicCss = `
    .pct-cfg-hdr { background-color: ${headerHex}; color: #000000; }
    .pct-cfg-date { background-color: ${dateHex}; color: #000000; }
  `;

  const update = (patch: Partial<ExcelExportPersentaseSettings>) => {
    onUpdatePersentase((prev) => ({
      ...prev,
      ...patch,
    }));
  };

  return (
    <div className="space-y-4">
      <style>{dynamicCss}</style>

      {/* Compact color, option & reset toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="color"
              aria-label="Warna header tabel"
              value={headerHex}
              onChange={(e) => update({ headerColor: safeHex(e.target.value, ex.headerColor) })}
              className="w-6 h-6 rounded border border-slate-300 p-0 cursor-pointer bg-white shrink-0"
            />
            <span>Header Tabel</span>
          </label>

          <label className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="color"
              aria-label="Warna baris tanggal"
              value={dateHex}
              onChange={(e) => update({ dateColor: safeHex(e.target.value, ex.dateColor) })}
              className="w-6 h-6 rounded border border-slate-300 p-0 cursor-pointer bg-white shrink-0"
            />
            <span>Baris Tanggal</span>
          </label>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={ex.showFormulaSheet}
              onChange={(e) => update({ showFormulaSheet: e.target.checked })}
              className="w-3.5 h-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span>Sertakan Sheet FORMULA</span>
          </label>
        </div>

        <button
          type="button"
          onClick={() => update(createDefaultExcelExportSettings().persentase)}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset Format
        </button>
      </div>

      {/* Inline-editable mirror of the Persentase card */}
      <div className="overflow-x-auto border border-slate-300 rounded-lg bg-white p-4 sm:p-5 space-y-4">
        <div className="space-y-1.5 text-[13px] max-w-md">
          <div className="grid grid-cols-[120px_1fr] gap-2 items-center">
            <span className="text-xs font-semibold text-slate-600">Nama Outlet</span>
            <input
              type="text"
              maxLength={50}
              aria-label="Nama Outlet (dipakai semua laporan)"
              value={outletName}
              onChange={(e) => onUpdateOutletName(e.target.value.toUpperCase())}
              placeholder="CANGGU"
              className={`${metaInputCls} uppercase border-slate-200`}
            />
          </div>
          <div className="grid grid-cols-[120px_1fr] gap-2 items-center">
            <input
              type="text"
              maxLength={25}
              aria-label="Label awalan Periode"
              value={ex.periodPrefix}
              onChange={(e) => update({ periodPrefix: e.target.value })}
              className={metaInputCls}
            />
            <span className="px-1.5 font-bold text-slate-500 select-none">December</span>
          </div>
        </div>

        <div className="w-full max-w-md">
          <table className="w-full border-collapse text-xs table-fixed">
            <thead>
              <tr className="pct-cfg-hdr">
                <th className="w-[24%] border border-black p-1" />
                <th className="w-[29%] border border-black p-1">
                  <input
                    type="text"
                    maxLength={20}
                    aria-label="Header kolom Bulan Ini"
                    value={ex.currentMonthHeader}
                    onChange={(e) => update({ currentMonthHeader: e.target.value })}
                    className={cellInputCls}
                  />
                </th>
                <th className="w-[29%] border border-black p-1">
                  <input
                    type="text"
                    maxLength={20}
                    aria-label="Header kolom Bulan Lalu"
                    value={ex.prevMonthHeader}
                    onChange={(e) => update({ prevMonthHeader: e.target.value })}
                    className={cellInputCls}
                  />
                </th>
                <th className="w-[18%] border border-black p-1">
                  <input
                    type="text"
                    maxLength={10}
                    aria-label="Header kolom Persen"
                    value={ex.pctHeader}
                    onChange={(e) => update({ pctHeader: e.target.value })}
                    className={cellInputCls}
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="pct-cfg-date border border-black p-1">
                  <input
                    type="text"
                    maxLength={20}
                    aria-label="Label baris Tanggal"
                    value={ex.tanggalLabel}
                    onChange={(e) => update({ tanggalLabel: e.target.value })}
                    className={cellInputCls}
                  />
                </td>
                <td className="pct-cfg-date border border-black py-1 px-2 text-right font-mono tabular-nums">
                  01/12/2026
                </td>
                <td className="pct-cfg-date border border-black py-1 px-2 text-right font-mono tabular-nums">
                  01/11/2026
                </td>
                <td className="bg-white border border-black py-1 px-2" />
              </tr>
              {[
                { key: 'salesLabel', lbl: ex.salesLabel, c: '1.622.000', p: '3.485.000', d: '-53%' },
                { key: 'tktLabel', lbl: ex.tktLabel, c: '13', p: '20', d: '-35%' },
                { key: 'aptLabel', lbl: ex.aptLabel, c: '124.769', p: '174.250', d: '-28%' },
                { key: 'regLabel', lbl: ex.regLabel, c: '5', p: '2', d: '150%' },
                { key: 'largeLabel', lbl: ex.largeLabel, c: '4', p: '5', d: '-20%' },
              ].map((row) => (
                <tr key={row.key} className="bg-white text-slate-700">
                  <td className="border border-black p-1">
                    <input
                      type="text"
                      maxLength={20}
                      aria-label={`Label baris ${row.lbl}`}
                      value={row.lbl}
                      onChange={(e) =>
                        update({
                          [row.key]: e.target.value,
                        } as Partial<ExcelExportPersentaseSettings>)
                      }
                      className={cellInputCls}
                    />
                  </td>
                  <td className="border border-black py-1 px-2 text-right font-mono tabular-nums">
                    {row.c}
                  </td>
                  <td className="border border-black py-1 px-2 text-right font-mono tabular-nums">
                    {row.p}
                  </td>
                  <td className="border border-black py-1 px-2 text-right font-mono tabular-nums">
                    {row.d}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
