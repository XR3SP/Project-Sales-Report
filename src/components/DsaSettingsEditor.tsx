import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { ExcelExportDsaSettings } from '../types/settings';
import { createDefaultExcelExportSettings } from '../utils/settingsStorage';

interface DsaSettingsEditorProps {
  outletName: string;
  onUpdateOutletName: (name: string) => void;
  dsa: ExcelExportDsaSettings;
  onUpdateDsa: (updater: (prev: ExcelExportDsaSettings) => ExcelExportDsaSettings) => void;
}

function safeHex(raw: string, fallback: string): string {
  const cleaned = raw.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(cleaned) ? cleaned : fallback;
}

function formatRpPreview(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '-';
  return new Intl.NumberFormat('id-ID').format(Math.round(val));
}

const cellInputCls =
  'w-full min-w-0 h-7 px-1 text-left font-medium bg-transparent text-black border border-transparent hover:border-black/30 focus:border-black focus:bg-white/85 rounded-[2px] transition-colors focus-visible:outline-none';

const metaInputCls =
  'w-full min-w-0 h-7 px-1.5 text-left font-bold bg-transparent text-black border border-transparent hover:border-slate-400 focus:border-teal-700 focus:bg-white rounded-[2px] transition-colors focus-visible:outline-none';

export const DsaSettingsEditor: React.FC<DsaSettingsEditorProps> = ({
  outletName,
  onUpdateOutletName,
  dsa,
  onUpdateDsa,
}) => {
  const [sheetView, setSheetView] = useState<1 | 2 | 3>(1);

  const update = (patch: Partial<ExcelExportDsaSettings>) => {
    onUpdateDsa((prev) => ({
      ...prev,
      ...patch,
    }));
  };

  const cY = safeHex(dsa.colors.headerYellow, '#FFFF99');
  const cO = safeHex(dsa.colors.accentOrange, '#FF9900');
  const cWk = safeHex(dsa.colors.weekAmber, '#FFB633');
  const cG = safeHex(dsa.colors.dateGreen, '#00FF00');
  const cWkd2 = safeHex(dsa.colors.weekendYellow, '#FFFF00');
  const cT = safeHex(dsa.colors.targetTeal, '#33CCCC');
  const cOl = safeHex(dsa.colors.targetOlive, '#808000');
  const cN = safeHex(dsa.colors.totalBlue, '#153D64');
  const cMint = safeHex(dsa.colors.summaryMint, '#CCFFCC');
  const cRed = safeHex(dsa.colors.settlementRed, '#FF0000');
  const cGold = safeHex(dsa.colors.summaryGold, '#FFCC00');
  const cDeliv = safeHex(dsa.colors.deliveryGreen, '#4EA72E');

  const dynamicCss = `
    .dsa-cfg-y { background-color: ${cY}; color: #000000; }
    .dsa-cfg-o { background-color: ${cO}; color: #000000; }
    .dsa-cfg-wk { background-color: ${cWk}; color: #000000; }
    .dsa-cfg-g { background-color: ${cG}; color: #000000; }
    .dsa-cfg-wk2 { background-color: ${cWkd2}; color: #000000; }
    .dsa-cfg-t { background-color: ${cT}; color: #000000; }
    .dsa-cfg-ol { background-color: ${cOl}; color: #FFFFFF; }
    .dsa-cfg-n { background-color: ${cN}; color: #FFFFFF; }
    .dsa-cfg-mint { background-color: ${cMint}; color: #000000; }
    .dsa-cfg-red { background-color: ${cRed}; color: #FFFFFF; }
    .dsa-cfg-gold { background-color: ${cGold}; color: #000000; }
    .dsa-cfg-deliv { background-color: ${cDeliv}; color: #FFFFFF; }
    .dsa-cfg-grey { background-color: #F2F2F2; color: #000000; }
    .dsa-cfg-blk { background-color: #000000; color: #FFFFFF; }
    .dsa-cfg-vtext { writing-mode: vertical-rl; transform: rotate(180deg); }
  `;

  return (
    <div className="space-y-4">
      <style>{dynamicCss}</style>

      {/* Minimal top toolbar matching Persentase: Target Bulanan + Reset Format */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700">
          <span>Target Bulanan (Rp)</span>
          <input
            type="number"
            min={0}
            step={100000}
            aria-label="Target Bulanan Nett Sales (Rp)"
            value={dsa.monthlyTarget}
            onChange={(e) =>
              update({ monthlyTarget: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-36 h-7 px-2 text-xs font-mono tabular-nums text-right text-slate-900 bg-white border border-slate-300 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          />
        </label>

        <button
          type="button"
          onClick={() => update(createDefaultExcelExportSettings().dsa)}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset Format
        </button>
      </div>

      {/* Inline-editable mirror card (matching PersentaseSettingsEditor style) */}
      <div className="overflow-x-auto border border-slate-300 rounded-lg bg-white p-4 sm:p-5 space-y-4">
        {/* Inline-editable 3-sheet tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-slate-100">
          {([
            { id: 1 as const, value: dsa.sheet1Name, key: 'sheet1Name' as const, ph: 'DSA' },
            { id: 2 as const, value: dsa.sheet2Name, key: 'sheet2Name' as const, ph: 'TARGET BONUS' },
            { id: 3 as const, value: dsa.sheet3Name, key: 'sheet3Name' as const, ph: 'SUMMARY REPORT' },
          ]).map((tab) =>
            sheetView === tab.id ? (
              <div
                key={tab.id}
                className="h-8 px-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
              >
                <span>{tab.id}.</span>
                <input
                  type="text"
                  maxLength={31}
                  aria-label={`Nama Sheet ${tab.id}`}
                  value={tab.value}
                  onChange={(e) =>
                    update({ [tab.key]: e.target.value } as Partial<ExcelExportDsaSettings>)
                  }
                  placeholder={tab.ph}
                  className="h-6 px-1.5 w-32 sm:w-36 text-xs font-semibold bg-emerald-600 border border-emerald-400 rounded text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white"
                />
              </div>
            ) : (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSheetView(tab.id)}
                className="h-8 px-3 rounded-lg text-xs font-medium bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {tab.id}. {tab.value || tab.ph}
              </button>
            )
          )}
          <span className="ml-auto text-[11px] text-slate-500">
            Klik teks di dalam tabel untuk mengedit langsung
          </span>
        </div>

        {/* SHEET 1 INLINE TABLE */}
        {sheetView === 1 && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <input
                type="text"
                maxLength={80}
                aria-label="Judul Sheet 1"
                value={dsa.titleSheet1}
                onChange={(e) => update({ titleSheet1: e.target.value })}
                className={`${metaInputCls} text-sm max-w-md`}
              />

              <div className="flex flex-wrap items-start gap-8 text-xs">
                <table className="border-collapse w-80 sm:w-96">
                  <tbody>
                    <tr>
                      <td className="dsa-cfg-y border border-black px-2 py-1 font-bold text-right w-40">
                        PERIODE :
                      </td>
                      <td className="dsa-cfg-y border border-black px-2 py-1 font-bold text-center">
                        December 2026
                      </td>
                    </tr>
                    <tr>
                      <td className="dsa-cfg-y border border-black px-2 py-1 font-bold text-right">
                        OUTLET :
                      </td>
                      <td className="dsa-cfg-y border border-black p-0.5">
                        <input
                          type="text"
                          maxLength={50}
                          aria-label="Nama Outlet (dipakai semua laporan)"
                          value={outletName}
                          onChange={(e) => onUpdateOutletName(e.target.value.toUpperCase())}
                          placeholder="SS SEMINYAK"
                          className={`${cellInputCls} text-center font-bold uppercase`}
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="dsa-cfg-y border border-black px-2 py-1 font-bold text-right">
                        SALES TARGET (RP)
                      </td>
                      <td className="dsa-cfg-blk border border-black px-2 py-1 font-bold font-mono">
                        <div className="flex items-center justify-between gap-2">
                          <span>Rp</span>
                          <span>{formatRpPreview(dsa.monthlyTarget)}</span>
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td className="dsa-cfg-y border border-black px-2 py-1 font-bold text-right">
                        CURRENT RUN RATE
                      </td>
                      <td className="dsa-cfg-y border border-black px-2 py-1 font-bold font-mono text-right">
                        0,00%
                      </td>
                    </tr>
                  </tbody>
                </table>

                <table className="text-xs w-48 text-slate-900">
                  <tbody>
                    <tr>
                      <td className="py-0.5 pr-4 font-bold">Sales</td>
                      <td className="py-0.5 text-right font-mono font-bold">21.982.640</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 font-bold">TKT</td>
                      <td className="py-0.5 text-right font-mono font-bold">188</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 font-bold">Reg Lykone</td>
                      <td className="py-0.5 text-right font-mono font-bold">109</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-4 font-bold">Large Riche</td>
                      <td className="py-0.5 text-right font-mono font-bold">73</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-max border-collapse text-[11px]">
                <thead>
                  <tr>
                    <th rowSpan={2} className="dsa-cfg-g border border-black px-1.5 py-2 w-8">
                      <span className="dsa-cfg-vtext inline-block">DATE</span>
                    </th>
                    <th colSpan={4} className="dsa-cfg-g border border-black px-2 py-1 text-center font-bold">
                      December 2026
                    </th>
                    <th className="dsa-cfg-o border border-black px-2 py-1 text-right font-mono font-bold">
                      80.000
                    </th>
                    <th className="bg-white border border-black px-2 py-1" />
                  </tr>
                  <tr>
                    {[
                      'TARGET HARIAN',
                      'TARGET TICKET',
                      'GROSS SLS POS',
                      'NET SLS - POS',
                      'TICKETS',
                      'APT',
                    ].map((hdr) => (
                      <th key={hdr} className="dsa-cfg-y border border-black px-2.5 py-1.5 font-bold whitespace-nowrap">
                        {hdr}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-white">
                    <td className="border border-black px-2 py-1 text-center font-bold">1</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">0</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">0</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">3.432.500</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">3.120.455</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">30</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">114.417</td>
                  </tr>
                  <tr className="dsa-cfg-wk">
                    <td className="border border-black px-2 py-1 text-center font-bold">5</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">0</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">0</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">3.276.000</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">2.978.182</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">24</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">136.500</td>
                  </tr>
                  <tr className="dsa-cfg-n font-bold">
                    <td className="border border-black px-2 py-1 text-center">WEEK</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">0</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">0</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">17.785.240</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">16.168.400</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">147</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">120.988</td>
                  </tr>
                  <tr className="dsa-cfg-n font-bold">
                    <td className="border border-black px-2 py-1 text-center">TTL</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">0</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">0</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">21.982.640</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">19.984.218</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">188</td>
                    <td className="border border-black px-2 py-1 text-right font-mono">116.929</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SHEET 2 INLINE TABLE */}
        {sheetView === 2 && (
          <div className="space-y-3 overflow-x-auto">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-900">
              <span>
                <strong>TARGET MONTH :</strong> December 2026
              </span>
              <span className="inline-flex items-center gap-1">
                <strong>MINIMAL HARI TERCAPAI :</strong>
                <input
                  type="number"
                  min={1}
                  max={31}
                  aria-label="Minimal Hari Tercapai Target"
                  value={dsa.minTargetDays}
                  onChange={(e) =>
                    update({
                      minTargetDays: Math.min(31, Math.max(1, Number(e.target.value) || 27)),
                    })
                  }
                  className="w-14 h-6 px-1.5 text-center font-mono font-bold bg-slate-50 border border-slate-300 rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-700"
                />
                <span>hari</span>
              </span>
            </div>

            <table className="w-max border-collapse text-[11px]">
              <thead>
                <tr>
                  <th className="dsa-cfg-t border border-black px-2 py-1 font-bold">TGL</th>
                  <th className="dsa-cfg-t border border-black px-2 py-1 font-bold">HARI</th>
                  <th className="dsa-cfg-t border border-black px-2 py-1 font-bold">KEY</th>
                  <th className="dsa-cfg-t border border-black px-2 py-1 font-bold">TARGET</th>
                  <th className="dsa-cfg-t border border-black px-2 py-1 font-bold">NETT SALES</th>
                  <th className="dsa-cfg-ol border border-black px-2 py-1 font-bold">V / X</th>
                  <th className="dsa-cfg-t border border-black px-1.5 py-1 font-bold">
                    <div className="inline-flex items-center gap-0.5">
                      <span>BONUS HARIAN</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.05}
                        aria-label="Bonus Harian (%)"
                        value={dsa.bonusDailyPct}
                        onChange={(e) =>
                          update({ bonusDailyPct: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-12 h-5 px-1 text-center font-mono bg-white/80 text-black border border-black/30 rounded-[2px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-black"
                      />
                      <span>%</span>
                    </div>
                  </th>
                  <th className="dsa-cfg-t border border-black px-1.5 py-1 font-bold">
                    <div className="inline-flex items-center gap-0.5">
                      <span>TARGET BULANAN</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.05}
                        aria-label="Bonus Target Bulanan (%)"
                        value={dsa.bonusMonthlyPct}
                        onChange={(e) =>
                          update({ bonusMonthlyPct: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-12 h-5 px-1 text-center font-mono bg-white/80 text-black border border-black/30 rounded-[2px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-black"
                      />
                      <span>%</span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="bg-white">
                  <td rowSpan={2} className="border border-black px-2 py-1 text-center font-bold">1</td>
                  <td rowSpan={2} className="border border-black px-2 py-1 text-center font-bold">SELASA</td>
                  <td className="border border-black px-2 py-0.5 text-center">SEST</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">0</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">3.120.455</td>
                  <td className="border border-black px-2 py-0.5 text-center font-bold">X</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">0</td>
                  <td className="border border-black px-2 py-0.5" />
                </tr>
                <tr className="bg-slate-50">
                  <td className="border border-black px-2 py-0.5 text-center">TEST</td>
                  <td className="border border-black px-2 py-0.5" colSpan={5} />
                </tr>
                <tr className="bg-white">
                  <td rowSpan={2} className="dsa-cfg-wk2 border border-black px-2 py-1 text-center font-bold">5</td>
                  <td rowSpan={2} className="dsa-cfg-wk2 border border-black px-2 py-1 text-center font-bold">SABTU</td>
                  <td className="border border-black px-2 py-0.5 text-center">SEST</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">0</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">2.978.181</td>
                  <td className="border border-black px-2 py-0.5 text-center font-bold">X</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">0</td>
                  <td className="border border-black px-2 py-0.5" />
                </tr>
                <tr className="bg-slate-50">
                  <td className="border border-black px-2 py-0.5 text-center">TEST</td>
                  <td className="border border-black px-2 py-0.5" colSpan={5} />
                </tr>
                <tr className="dsa-cfg-grey font-bold">
                  <td colSpan={3} className="border border-black px-2 py-1 text-center">TOTAL</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">
                    {formatRpPreview(dsa.monthlyTarget)}
                  </td>
                  <td className="border border-black px-2 py-1 text-right font-mono">19.984.218</td>
                  <td className="border border-black px-2 py-1" />
                  <td className="border border-black px-2 py-1 text-right font-mono">0</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">0</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* SHEET 3 INLINE TABLE */}
        {sheetView === 3 && (
          <div className="space-y-3 overflow-x-auto">
            <input
              type="text"
              maxLength={80}
              aria-label="Judul Sheet 3"
              value={dsa.titleSheet3}
              onChange={(e) => update({ titleSheet3: e.target.value })}
              className={`${metaInputCls} text-sm max-w-md`}
            />

            <table className="w-max border-collapse text-[11px]">
              <thead>
                <tr>
                  <th colSpan={4} className="dsa-cfg-mint border border-black px-2 py-1 font-bold text-center">
                    SUMMARY REPORT
                  </th>
                  <th colSpan={3} className="dsa-cfg-red border border-black px-2 py-1 font-bold text-center">
                    Diisi Berdasarkan SETTLEMENT MASING MASING EDC DAN APLIKASI
                  </th>
                  <th colSpan={3} className="dsa-cfg-deliv border border-black px-2 py-1 font-bold text-center">
                    ONLINE APPS
                  </th>
                  <th colSpan={2} className="dsa-cfg-gold border border-black px-2 py-1 font-bold text-center">
                    TOTAL &amp; SELISIH
                  </th>
                </tr>
                <tr>
                  <th className="dsa-cfg-wk2 border border-black px-2 py-1 font-bold">Tanggal</th>
                  <th className="dsa-cfg-wk2 border border-black px-2 py-1 font-bold">Ticket</th>
                  <th className="dsa-cfg-wk2 border border-black px-2 py-1 font-bold">Gross Sales</th>
                  <th className="dsa-cfg-wk2 border border-black px-2 py-1 font-bold">TTQ</th>
                  <th className="dsa-cfg-gold border border-black px-2 py-1 font-bold">CASH</th>
                  <th className="dsa-cfg-gold border border-black px-2 py-1 font-bold">BCA</th>
                  <th className="dsa-cfg-gold border border-black px-2 py-1 font-bold">QRIS</th>
                  <th className="dsa-cfg-deliv border border-black px-2 py-1 font-bold">SHOPEE</th>
                  <th className="dsa-cfg-deliv border border-black px-2 py-1 font-bold">GORESTO</th>
                  <th className="dsa-cfg-deliv border border-black px-2 py-1 font-bold">GRABFOOD</th>
                  <th className="dsa-cfg-gold border border-black px-2 py-1 font-bold">Total Sales</th>
                  <th className="dsa-cfg-gold border border-black px-2 py-1 font-bold">Selisih</th>
                </tr>
              </thead>
              <tbody>
                <tr className="bg-white">
                  <td className="border border-black px-2 py-0.5 text-center">1</td>
                  <td className="border border-black px-2 py-0.5 text-center font-mono">30</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">3.432.500</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">3.120.455</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">-</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">2.867.000</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">-</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">-</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">132.000</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">219.000</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">3.432.500</td>
                  <td className="border border-black px-2 py-0.5 text-right font-mono">-</td>
                </tr>
                <tr className="dsa-cfg-grey font-bold">
                  <td className="border border-black px-2 py-1 text-center">TTL</td>
                  <td className="border border-black px-2 py-1 text-center font-mono">188</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">21.982.640</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">19.984.218</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">-</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">15.581.000</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">-</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">-</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">3.469.000</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">2.104.000</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">21.982.640</td>
                  <td className="border border-black px-2 py-1 text-right font-mono">-</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
