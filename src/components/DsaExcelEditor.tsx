import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExcelBorderStyle, ExcelExportDsaSettings, ExcelFontName } from '../types/settings';
import {
  DSA_SHEET1_ALL_COLS,
  DSA_SHEET1_PREVIEW_COLS,
  DSA_SHEET2_COLS,
  DSA_SHEET3_COLS,
} from '../utils/dsaExport';

interface DsaExcelEditorProps {
  dsa: ExcelExportDsaSettings;
  outletDisplay: string;
  onUpdateDsa: (updater: (prev: ExcelExportDsaSettings) => ExcelExportDsaSettings) => void;
  onActiveCellChange: (info: string) => void;
  onResizingLabelChange: (label: string | null) => void;
}

function safeHex(raw: string, fallback: string): string {
  const trimmed = raw.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function safeFontFamily(font: ExcelFontName): string {
  if (font === 'Arial') return 'Arial, Helvetica, sans-serif';
  if (font === 'Tahoma') return 'Tahoma, Geneva, sans-serif';
  return 'Calibri, "Segoe UI", Arial, sans-serif';
}

function safeBorderCss(style: ExcelBorderStyle): string {
  if (style === 'dotted') return '1px dotted #000000';
  if (style === 'medium') return '2px solid #000000';
  return '1px solid #000000';
}

function clampNum(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function excelWidthToPx(excelWidth: number): number {
  const safe = Math.min(40, Math.max(4, Number.isFinite(excelWidth) ? excelWidth : 12));
  return Math.round(safe * 8 + 8);
}

function getEffectiveColWidth(
  map: Record<string, number> | undefined,
  letter: string,
  fallback: number
): number {
  const w = map?.[letter];
  if (typeof w === 'number' && Number.isFinite(w) && w >= 4) return w;
  return fallback;
}

const cellInputCls =
  'w-full min-w-0 bg-transparent text-inherit font-bold text-left border border-transparent hover:border-black/30 focus:border-teal-700 focus:bg-white/90 focus:text-black rounded-[2px] px-1 leading-tight focus-visible:outline-none';

export const DsaExcelEditor: React.FC<DsaExcelEditorProps> = ({
  dsa,
  outletDisplay,
  onUpdateDsa,
  onActiveCellChange,
  onResizingLabelChange,
}) => {
  const [sheetView, setSheetView] = useState<1 | 2 | 3>(1);
  const [showAllS1Cols, setShowAllS1Cols] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{
    sheet: 1 | 2 | 3;
    letter: string;
    startX: number;
    startWidth: number;
  } | null>(null);

  const update = (patch: Partial<ExcelExportDsaSettings>) => {
    onUpdateDsa((prev) => ({
      ...prev,
      ...patch,
    }));
  };

  const updateColWidth = (sheet: 1 | 2 | 3, letter: string, width: number) => {
    const clamped = Math.round(clampNum(width, 4, 40, 12) * 2) / 2;
    const field = sheet === 1 ? 'colWidths1' : sheet === 2 ? 'colWidths2' : 'colWidths3';
    onUpdateDsa((prev) => ({
      ...prev,
      [field]: {
        ...(prev[field] ?? {}),
        [letter]: clamped,
      },
    }));
  };

  const resetSheetWidths = (sheet: 1 | 2 | 3) => {
    const field = sheet === 1 ? 'colWidths1' : sheet === 2 ? 'colWidths2' : 'colWidths3';
    onUpdateDsa((prev) => ({
      ...prev,
      [field]: {},
    }));
  };

  const dragCallbacksRef = useRef({ updateColWidth, onResizingLabelChange });
  dragCallbacksRef.current = { updateColWidth, onResizingLabelChange };

  useEffect(() => {
    if (!dragging) return;
    const handleMove = (ev: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const nextWidth = Math.round((drag.startWidth + (ev.clientX - drag.startX) / 8) * 2) / 2;
      const clamped = clampNum(nextWidth, 4, 40, drag.startWidth);
      dragCallbacksRef.current.updateColWidth(drag.sheet, drag.letter, clamped);
      dragCallbacksRef.current.onResizingLabelChange(`S${drag.sheet} ${drag.letter}: ${clamped}`);
    };
    const handleUp = () => {
      dragRef.current = null;
      setDragging(false);
      dragCallbacksRef.current.onResizingLabelChange(null);
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [dragging]);

  const col1Css = useMemo(
    () =>
      DSA_SHEET1_PREVIEW_COLS.map((c) => {
        const px = excelWidthToPx(getEffectiveColWidth(dsa.colWidths1, c.letter, c.defaultWidth));
        return `.xls-dsa-c1-${c.letter} { width: ${px}px; min-width: ${px}px; max-width: ${px}px; }`;
      }).join('\n'),
    [dsa.colWidths1]
  );

  const col2Css = useMemo(
    () =>
      DSA_SHEET2_COLS.map((c) => {
        const px = excelWidthToPx(getEffectiveColWidth(dsa.colWidths2, c.letter, c.defaultWidth));
        return `.xls-dsa-c2-${c.letter} { width: ${px}px; min-width: ${px}px; max-width: ${px}px; }`;
      }).join('\n'),
    [dsa.colWidths2]
  );

  const col3Css = useMemo(
    () =>
      DSA_SHEET3_COLS.map((c) => {
        const px = excelWidthToPx(getEffectiveColWidth(dsa.colWidths3, c.letter, c.defaultWidth));
        return `.xls-dsa-c3-${c.letter} { width: ${px}px; min-width: ${px}px; max-width: ${px}px; }`;
      }).join('\n'),
    [dsa.colWidths3]
  );

  const dynamicCss = useMemo(
    () => `
    .xls-dsa-tbl {
      font-family: ${safeFontFamily(dsa.fontName)};
      font-size: ${Math.max(10, clampNum(dsa.fontSize, 8, 13, 9) + 1)}px;
    }
    .xls-dsa-bdr { border: ${safeBorderCss(dsa.borderStyle)}; }
    .xls-dsa-row { height: ${Math.max(20, clampNum(dsa.rowHeight, 14, 34, 17) + 4)}px; }
    .xls-dsa-y { background-color: ${safeHex(dsa.colors.headerYellow, '#FFFF99')}; color: #000000; }
    .xls-dsa-o { background-color: ${safeHex(dsa.colors.accentOrange, '#FF9900')}; color: #000000; }
    .xls-dsa-wk-row { background-color: ${safeHex(dsa.colors.weekAmber, '#FFB633')}; color: #000000; }
    .xls-dsa-g { background-color: ${safeHex(dsa.colors.dateGreen, '#00FF00')}; color: #000000; }
    .xls-dsa-wk { background-color: ${safeHex(dsa.colors.weekendYellow, '#FFFF00')}; color: #000000; }
    .xls-dsa-t { background-color: ${safeHex(dsa.colors.targetTeal, '#33CCCC')}; color: #000000; }
    .xls-dsa-ol { background-color: ${safeHex(dsa.colors.targetOlive, '#808000')}; color: #FFFFFF; }
    .xls-dsa-n { background-color: ${safeHex(dsa.colors.totalBlue, '#153D64')}; color: #FFFFFF; }
    .xls-dsa-mint { background-color: ${safeHex(dsa.colors.summaryMint, '#CCFFCC')}; color: #000000; }
    .xls-dsa-red { background-color: ${safeHex(dsa.colors.settlementRed, '#FF0000')}; color: #FFFFFF; }
    .xls-dsa-gold { background-color: ${safeHex(dsa.colors.summaryGold, '#FFCC00')}; color: #000000; }
    .xls-dsa-deliv { background-color: ${safeHex(dsa.colors.deliveryGreen, '#4EA72E')}; color: #FFFFFF; }
    .xls-dsa-grey { background-color: #F2F2F2; color: #000000; }
    .xls-dsa-blk { background-color: #000000; color: #FFFFFF; }
    .xls-dsa-vtext { writing-mode: vertical-rl; transform: rotate(180deg); }
    ${col1Css}
    ${col2Css}
    ${col3Css}
  `,
    [dsa.fontName, dsa.fontSize, dsa.borderStyle, dsa.rowHeight, dsa.colors, col1Css, col2Css, col3Css]
  );

  const s1OverrideCount = Object.keys(dsa.colWidths1 ?? {}).length;
  const s2OverrideCount = Object.keys(dsa.colWidths2 ?? {}).length;
  const s3OverrideCount = Object.keys(dsa.colWidths3 ?? {}).length;
  const activeOverrideCount =
    sheetView === 1 ? s1OverrideCount : sheetView === 2 ? s2OverrideCount : s3OverrideCount;

  return (
    <div className="bg-white">
      <style>{dynamicCss}</style>

      {/* Sheet Switcher inside Excel Preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500 mr-1">Pratinjau Lembar:</span>
          {([
            { id: 1 as const, label: `1. ${dsa.sheet1Name || 'DSA'}` },
            { id: 2 as const, label: `2. ${dsa.sheet2Name || 'TARGET BONUS'}` },
            { id: 3 as const, label: `3. ${dsa.sheet3Name || 'SUMMARY REPORT'}` },
          ]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSheetView(tab.id)}
              className={`h-7 px-2.5 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                sheetView === tab.id
                  ? 'bg-emerald-700 text-white'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {sheetView === 1 && (
            <button
              type="button"
              onClick={() => setShowAllS1Cols((v) => !v)}
              className="h-7 px-2.5 rounded text-[11px] font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 cursor-pointer"
            >
              {showAllS1Cols ? 'Tutup Daftar 74 Kolom' : 'Atur Semua 74 Kolom'}
            </button>
          )}
          {activeOverrideCount > 0 && (
            <button
              type="button"
              onClick={() => resetSheetWidths(sheetView)}
              className="h-7 px-2.5 rounded text-[11px] font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 cursor-pointer"
            >
              Reset Lebar Sheet {sheetView}
            </button>
          )}
        </div>
      </div>

      {/* SHEET 1 PREVIEW WITH DRAGGABLE COLUMN WIDTHS */}
      {sheetView === 1 && (
        <div className="p-3 overflow-x-auto space-y-3">
          <div className="space-y-1.5">
            <input
              type="text"
              maxLength={80}
              aria-label="Judul Sheet 1 DSA"
              value={dsa.titleSheet1}
              onFocus={() => onActiveCellChange('Sheet 1 A1 — Judul Laporan')}
              onChange={(e) => update({ titleSheet1: e.target.value })}
              className={`${cellInputCls} text-sm max-w-md`}
            />
            <div className="flex flex-wrap items-start gap-8 text-xs">
              <table className="border-collapse w-80">
                <tbody>
                  <tr>
                    <td className="xls-dsa-y xls-dsa-bdr px-2 py-0.5 font-bold text-right w-36">
                      PERIODE :
                    </td>
                    <td className="xls-dsa-y xls-dsa-bdr px-2 py-0.5 font-bold text-center">
                      December 2026
                    </td>
                  </tr>
                  <tr>
                    <td className="xls-dsa-y xls-dsa-bdr px-2 py-0.5 font-bold text-right">
                      OUTLET :
                    </td>
                    <td className="xls-dsa-y xls-dsa-bdr px-2 py-0.5 font-bold text-center uppercase">
                      {outletDisplay}
                    </td>
                  </tr>
                  <tr>
                    <td className="xls-dsa-y xls-dsa-bdr px-2 py-0.5 font-bold text-right">
                      SALES TARGET (RP)
                    </td>
                    <td className="xls-dsa-blk xls-dsa-bdr px-2 py-0.5 font-bold font-mono">
                      <div className="flex items-center justify-between">
                        <span>Rp</span>
                        <span>-</span>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className="xls-dsa-y xls-dsa-bdr px-2 py-0.5 font-bold text-right">
                      CURRENT RUN RATE
                    </td>
                    <td className="xls-dsa-y xls-dsa-bdr px-2 py-0.5 font-bold font-mono text-right">
                      0,00%
                    </td>
                  </tr>
                </tbody>
              </table>

              <table className="w-48 text-slate-900">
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

          <table className="xls-dsa-tbl w-max border-collapse table-fixed">
            <thead>
              <tr className="bg-slate-200/90 text-slate-700 select-none">
                <th className="sticky left-0 z-30 w-9 min-w-[36px] max-w-[36px] bg-slate-200 border-r border-b border-slate-400 text-[10px] text-slate-400 font-normal">
                  ◢
                </th>
                {DSA_SHEET1_PREVIEW_COLS.map((c) => {
                  const effW = getEffectiveColWidth(dsa.colWidths1, c.letter, c.defaultWidth);
                  return (
                    <th
                      key={`dsa1-l-${c.letter}`}
                      className={`xls-dsa-c1-${c.letter} relative border-r border-b border-slate-400 p-0 font-semibold text-center bg-slate-200/90`}
                    >
                      <div className="flex flex-col items-center justify-center py-0.5 leading-none">
                        <span className="text-[10px]">{c.letter}</span>
                        <input
                          type="number"
                          min={4}
                          max={40}
                          step={0.5}
                          aria-label={`Lebar kolom ${c.letter} Sheet 1`}
                          value={effW}
                          onFocus={() =>
                            onActiveCellChange(`Sheet 1 Kolom ${c.letter} — ${c.label}`)
                          }
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isFinite(n)) updateColWidth(1, c.letter, n);
                          }}
                          className="w-10 text-[9px] text-center font-mono bg-transparent hover:bg-white focus:bg-white rounded text-slate-600 focus:text-slate-900 focus:outline-none mt-0.5"
                        />
                      </div>
                      <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Seret lebar kolom ${c.letter} Sheet 1`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          dragRef.current = {
                            sheet: 1,
                            letter: c.letter,
                            startX: e.clientX,
                            startWidth: effW,
                          };
                          setDragging(true);
                          onResizingLabelChange(`S1 ${c.letter}: ${effW}`);
                        }}
                        className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-teal-600/70"
                      />
                    </th>
                  );
                })}
              </tr>
              <tr className="xls-dsa-row">
                <th className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-[10px] text-slate-500 font-normal">
                  7
                </th>
                <th rowSpan={3} className="xls-dsa-g xls-dsa-bdr px-1 py-1.5">
                  <span className="xls-dsa-vtext inline-block">DATE</span>
                </th>
                <th colSpan={4} className="xls-dsa-g xls-dsa-bdr px-2 text-center">
                  December 2026
                </th>
                <th className="xls-dsa-o xls-dsa-bdr px-2 text-right font-mono">80.000</th>
                <th className="bg-white xls-dsa-bdr px-2" />
                <th colSpan={4} className="bg-white xls-dsa-bdr px-2" />
              </tr>
              <tr className="xls-dsa-row">
                <th className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-[10px] text-slate-500 font-normal">
                  8
                </th>
                <th rowSpan={2} className="xls-dsa-y xls-dsa-bdr px-1 leading-tight">
                  TARGET HARIAN
                </th>
                <th rowSpan={2} className="xls-dsa-y xls-dsa-bdr px-1 leading-tight">
                  TARGET TICKET
                </th>
                <th rowSpan={2} className="xls-dsa-y xls-dsa-bdr px-1 leading-tight">
                  GROSS SLS POS
                </th>
                <th rowSpan={2} className="xls-dsa-y xls-dsa-bdr px-1 leading-tight">
                  NET SLS - POS
                </th>
                <th rowSpan={2} className="xls-dsa-y xls-dsa-bdr px-1 leading-tight">
                  TICKETS
                </th>
                <th rowSpan={2} className="xls-dsa-y xls-dsa-bdr px-1 leading-tight">
                  APT
                </th>
                <th colSpan={2} className="xls-dsa-y xls-dsa-bdr px-1">
                  PRODUCT USE
                </th>
                <th colSpan={2} className="xls-dsa-y xls-dsa-bdr px-1">
                  BOTTLE USED
                </th>
              </tr>
              <tr className="xls-dsa-row">
                <th className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-[10px] text-slate-500 font-normal">
                  9
                </th>
                {['BS', 'WS/WZ', 'BS', 'WS/WZ'].map((h, i) => (
                  <th key={`${h}-${i}`} className="xls-dsa-bdr px-1 xls-dsa-o">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="xls-dsa-row bg-white">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                  10
                </td>
                <td className="bg-white xls-dsa-bdr text-center font-bold">1</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">0</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">0</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">3.432.500</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">3.120.455</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">30</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">114.417</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">2.480</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">1.200</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">4</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">2</td>
              </tr>
              <tr className="xls-dsa-row xls-dsa-wk-row">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                  14
                </td>
                <td className="xls-dsa-bdr text-center font-bold">5</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">0</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">0</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">3.276.000</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">2.978.181</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">24</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">136.500</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono" colSpan={4}>
                  Weekend (Sabtu / Minggu)
                </td>
              </tr>
              <tr className="xls-dsa-row xls-dsa-n font-bold">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500 font-normal">
                  16
                </td>
                <td className="xls-dsa-bdr text-center">WEEK</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">0</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">0</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">17.785.240</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">16.168.400</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">147</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">120.988</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono" colSpan={4}>
                  Subtotal Mingguan (=SUM)
                </td>
              </tr>
              <tr className="xls-dsa-row xls-dsa-n font-bold">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500 font-normal">
                  45
                </td>
                <td className="xls-dsa-bdr text-center">TTL</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">0</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">0</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">21.982.640</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">19.984.218</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">188</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono">116.929</td>
                <td className="xls-dsa-bdr px-1 text-right font-mono" colSpan={4}>
                  Total Bulanan (=SUM)
                </td>
              </tr>
            </tbody>
          </table>

          {showAllS1Cols && (
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/70 space-y-2">
              <p className="text-[11px] font-semibold text-slate-700">
                Lebar Seluruh 74 Kolom Sheet 1 (A – BV)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2 max-h-64 overflow-y-auto pr-1">
                {DSA_SHEET1_ALL_COLS.map((c) => {
                  const effW = getEffectiveColWidth(dsa.colWidths1, c.letter, c.defaultWidth);
                  return (
                    <label
                      key={`all-s1-${c.letter}`}
                      className="flex flex-col gap-0.5 bg-white border border-slate-200 rounded px-2 py-1 text-[10px]"
                    >
                      <span className="font-semibold text-slate-700 truncate" title={c.label}>
                        {c.letter} · {c.label}
                      </span>
                      <input
                        type="number"
                        min={4}
                        max={40}
                        step={0.5}
                        value={effW}
                        onFocus={() =>
                          onActiveCellChange(`Sheet 1 Kolom ${c.letter} — ${c.label}`)
                        }
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          if (Number.isFinite(n)) updateColWidth(1, c.letter, n);
                        }}
                        className="h-6 px-1.5 font-mono text-[11px] bg-slate-50 border border-slate-300 rounded text-slate-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-700"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-500">
            Seret garis batas antar huruf kolom atau ubah angkanya untuk mengatur lebar kolom Sheet
            1. Klik <strong>Atur Semua 74 Kolom</strong> untuk mengubah kolom produk L sampai BV.
          </p>
        </div>
      )}

      {/* SHEET 2 PREVIEW WITH DRAGGABLE COLUMN WIDTHS */}
      {sheetView === 2 && (
        <div className="overflow-x-auto bg-white">
          <div className="p-3 pb-2 text-xs text-slate-700">
            <strong>TARGET MONTH :</strong> December 2026 · <strong>OUTLET :</strong>{' '}
            {outletDisplay}
          </div>
          <table className="xls-dsa-tbl w-max border-collapse table-fixed">
            <thead>
              <tr className="bg-slate-200/90 text-slate-700 select-none">
                <th className="sticky left-0 z-30 w-9 min-w-[36px] max-w-[36px] bg-slate-200 border-r border-b border-slate-400 text-[10px] text-slate-400 font-normal">
                  ◢
                </th>
                {DSA_SHEET2_COLS.map((c) => {
                  const effW = getEffectiveColWidth(dsa.colWidths2, c.letter, c.defaultWidth);
                  return (
                    <th
                      key={`dsa2-l-${c.letter}`}
                      className={`xls-dsa-c2-${c.letter} relative border-r border-b border-slate-400 p-0 font-semibold text-center bg-slate-200/90`}
                    >
                      <div className="flex flex-col items-center justify-center py-0.5 leading-none">
                        <span className="text-[10px]">{c.letter}</span>
                        <input
                          type="number"
                          min={4}
                          max={40}
                          step={0.5}
                          aria-label={`Lebar kolom ${c.letter} Sheet 2`}
                          value={effW}
                          onFocus={() =>
                            onActiveCellChange(`Sheet 2 Kolom ${c.letter} — ${c.label}`)
                          }
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isFinite(n)) updateColWidth(2, c.letter, n);
                          }}
                          className="w-10 text-[9px] text-center font-mono bg-transparent hover:bg-white focus:bg-white rounded text-slate-600 focus:text-slate-900 focus:outline-none mt-0.5"
                        />
                      </div>
                      <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Seret lebar kolom ${c.letter} Sheet 2`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          dragRef.current = {
                            sheet: 2,
                            letter: c.letter,
                            startX: e.clientX,
                            startWidth: effW,
                          };
                          setDragging(true);
                          onResizingLabelChange(`S2 ${c.letter}: ${effW}`);
                        }}
                        className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-teal-600/70"
                      />
                    </th>
                  );
                })}
              </tr>
              <tr className="xls-dsa-row">
                <th className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-[10px] text-slate-500 font-normal">
                  7
                </th>
                {DSA_SHEET2_COLS.map((c, i) => (
                  <th
                    key={`h2-${c.letter}`}
                    className={`xls-dsa-bdr px-1 leading-tight ${
                      i === 6 || i === 8 ? 'xls-dsa-ol' : 'xls-dsa-t'
                    }`}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="xls-dsa-row bg-white">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                  8
                </td>
                <td rowSpan={2} className="xls-dsa-bdr text-center font-bold">
                  1
                </td>
                <td rowSpan={2} className="xls-dsa-bdr text-center font-bold px-1">
                  SELASA
                </td>
                <td className="xls-dsa-bdr text-center px-1">SEST</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">3,23%</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">0</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">3.120.455</td>
                <td className="xls-dsa-bdr text-center font-bold">X</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">0</td>
                <td className="xls-dsa-bdr" colSpan={10} />
              </tr>
              <tr className="xls-dsa-row bg-slate-50">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                  9
                </td>
                <td className="xls-dsa-bdr text-center px-1">TEST</td>
                <td className="xls-dsa-bdr" colSpan={2} />
                <td className="xls-dsa-bdr text-right px-1 font-mono">3.120.455</td>
                <td className="xls-dsa-bdr" colSpan={7} />
                <td className="xls-dsa-bdr text-right px-1 font-mono">3.120.455</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">0,00%</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">3,23%</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">-3,23%</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">3.120.455</td>
              </tr>
              <tr className="xls-dsa-row bg-white">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                  16
                </td>
                <td rowSpan={2} className="xls-dsa-wk xls-dsa-bdr text-center font-bold">
                  5
                </td>
                <td rowSpan={2} className="xls-dsa-wk xls-dsa-bdr text-center font-bold px-1">
                  SABTU
                </td>
                <td className="xls-dsa-bdr text-center px-1">SEST</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">3,23%</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">0</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">2.978.181</td>
                <td className="xls-dsa-bdr text-center font-bold">X</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">0</td>
                <td className="xls-dsa-bdr" colSpan={10} />
              </tr>
              <tr className="xls-dsa-row bg-slate-50">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                  17
                </td>
                <td className="xls-dsa-bdr text-center px-1">TEST</td>
                <td className="xls-dsa-bdr" colSpan={15} />
              </tr>
              <tr className="xls-dsa-row xls-dsa-grey font-bold">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500 font-normal">
                  70
                </td>
                <td colSpan={3} className="xls-dsa-bdr text-center">
                  TOTAL
                </td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">100,00%</td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">
                  {Math.round(dsa.monthlyTarget || 0).toLocaleString('id-ID')}
                </td>
                <td className="xls-dsa-bdr text-right px-1 font-mono">19.984.218</td>
                <td className="xls-dsa-bdr" />
                <td className="xls-dsa-bdr text-right px-1 font-mono">199.842</td>
                <td className="xls-dsa-bdr" colSpan={10} />
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* SHEET 3 PREVIEW WITH DRAGGABLE COLUMN WIDTHS */}
      {sheetView === 3 && (
        <div className="overflow-x-auto bg-white">
          <div className="p-3 pb-2 max-w-md space-y-1 text-xs">
            <input
              type="text"
              maxLength={80}
              aria-label="Judul Sheet 3 Summary Report"
              value={dsa.titleSheet3}
              onFocus={() => onActiveCellChange('Sheet 3 A2 — Judul Summary Report')}
              onChange={(e) => update({ titleSheet3: e.target.value })}
              className={`${cellInputCls} text-sm`}
            />
            <p className="px-1 text-slate-600">
              Nama Outlet : <strong>{outletDisplay}</strong> · Periode Bulan :{' '}
              <strong>December 2026</strong>
            </p>
          </div>

          <table className="xls-dsa-tbl w-max border-collapse table-fixed">
            <thead>
              <tr className="bg-slate-200/90 text-slate-700 select-none">
                <th className="sticky left-0 z-30 w-9 min-w-[36px] max-w-[36px] bg-slate-200 border-r border-b border-slate-400 text-[10px] text-slate-400 font-normal">
                  ◢
                </th>
                {DSA_SHEET3_COLS.map((c) => {
                  const effW = getEffectiveColWidth(dsa.colWidths3, c.letter, c.defaultWidth);
                  return (
                    <th
                      key={`dsa-l-${c.letter}`}
                      className={`xls-dsa-c3-${c.letter} relative border-r border-b border-slate-400 p-0 font-semibold text-center bg-slate-200/90`}
                    >
                      <div className="flex flex-col items-center justify-center py-0.5 leading-none">
                        <span className="text-[10px]">{c.letter}</span>
                        <input
                          type="number"
                          min={4}
                          max={40}
                          step={0.5}
                          aria-label={`Lebar kolom ${c.letter} Sheet 3`}
                          value={effW}
                          onFocus={() =>
                            onActiveCellChange(`Sheet 3 Kolom ${c.letter} — ${c.label}`)
                          }
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isFinite(n)) updateColWidth(3, c.letter, n);
                          }}
                          className="w-10 text-[9px] text-center font-mono bg-transparent hover:bg-white focus:bg-white rounded text-slate-600 focus:text-slate-900 focus:outline-none mt-0.5"
                        />
                      </div>
                      <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Seret lebar kolom ${c.letter}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          dragRef.current = {
                            sheet: 3,
                            letter: c.letter,
                            startX: e.clientX,
                            startWidth: effW,
                          };
                          setDragging(true);
                          onResizingLabelChange(`S3 ${c.letter}: ${effW}`);
                        }}
                        className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-teal-600/70"
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              <tr className="xls-dsa-row">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                  6
                </td>
                <td colSpan={14} className="xls-dsa-mint xls-dsa-bdr text-center font-bold">
                  SUMMARY REPORT
                </td>
                <td colSpan={14} className="xls-dsa-red xls-dsa-bdr text-center font-bold">
                  Diisi Berdasarkan SETTLEMENT MASING MASING EDC DAN APLIKASI
                </td>
                <td rowSpan={2} className="xls-dsa-gold xls-dsa-bdr text-center font-bold px-1">
                  Total Sales
                </td>
                <td rowSpan={2} className="xls-dsa-gold xls-dsa-bdr text-center font-bold px-1">
                  Selisih Total dengan Gross Sales
                </td>
              </tr>
              <tr className="xls-dsa-row">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                  7
                </td>
                {DSA_SHEET3_COLS.slice(0, 28).map((c, idx) => {
                  const cNum = idx + 1;
                  const isDelivery = cNum >= 25 && cNum <= 27;
                  return (
                    <td
                      key={`h3-${c.key}`}
                      className={`xls-dsa-bdr text-center font-bold px-1 leading-tight ${
                        isDelivery ? 'xls-dsa-deliv' : cNum <= 13 ? 'xls-dsa-wk' : 'xls-dsa-gold'
                      }`}
                    >
                      {c.label}
                    </td>
                  );
                })}
              </tr>
              <tr className="xls-dsa-row bg-white">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                  8
                </td>
                {DSA_SHEET3_COLS.map((c, idx) => (
                  <td
                    key={`s3-smp-${c.key}`}
                    className="xls-dsa-bdr px-1 text-right font-mono text-[10px]"
                  >
                    {idx === 0
                      ? '1'
                      : idx === 1
                        ? '30'
                        : idx === 2
                          ? '3.432.500'
                          : idx === 3
                            ? '3.120.455'
                            : '-'}
                  </td>
                ))}
              </tr>
              <tr className="xls-dsa-row xls-dsa-grey font-bold">
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500 font-normal">
                  39
                </td>
                {DSA_SHEET3_COLS.map((c, idx) => (
                  <td
                    key={`s3-tot-${c.key}`}
                    className="xls-dsa-bdr px-1 text-right font-mono text-[10px]"
                  >
                    {idx === 0 ? 'TTL' : idx === 1 ? '188' : '=SUM'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
