import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExcelBorderStyle, ExcelExportPersentaseSettings, ExcelFontName } from '../types/settings';

interface PersentaseExcelEditorProps {
  persentase: ExcelExportPersentaseSettings;
  outletDisplay: string;
  onUpdatePersentase: (
    updater: (prev: ExcelExportPersentaseSettings) => ExcelExportPersentaseSettings
  ) => void;
  onActiveCellChange: (info: string) => void;
  onResizingLabelChange: (label: string | null) => void;
}

const PCT_COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'] as const;

const FALLBACK_WIDTHS: Record<string, number> = {
  A: 12,
  B: 15,
  C: 15,
  D: 9,
  E: 4,
  F: 12,
  G: 15,
  H: 15,
  I: 9,
  J: 4,
  K: 12,
  L: 15,
  M: 15,
  N: 9,
};

function excelWidthToPx(excelWidth: number): number {
  const safe = Math.min(40, Math.max(2.5, Number.isFinite(excelWidth) ? excelWidth : 12));
  return Math.round(safe * 8 + 8);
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

function getEffectiveColWidth(ex: ExcelExportPersentaseSettings, letter: string): number {
  const w = ex.colWidths?.[letter];
  if (typeof w === 'number' && Number.isFinite(w) && w >= 2.5) return w;
  return FALLBACK_WIDTHS[letter] ?? 12;
}

const cellInputCls =
  'w-full min-w-0 bg-transparent text-inherit font-inherit text-left border border-transparent hover:border-black/30 focus:border-teal-700 focus:bg-white/90 focus:text-black rounded-[2px] px-0.5 leading-tight focus-visible:outline-none';

export const PersentaseExcelEditor: React.FC<PersentaseExcelEditorProps> = ({
  persentase,
  onUpdatePersentase,
  onActiveCellChange,
  onResizingLabelChange,
}) => {
  const ex = persentase;
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ letter: string; startX: number; startWidth: number } | null>(null);

  const update = (patch: Partial<ExcelExportPersentaseSettings>) => {
    onUpdatePersentase((prev) => ({
      ...prev,
      ...patch,
    }));
  };

  const updateColWidth = (letter: string, width: number) => {
    const clamped = Math.round(clampNum(width, 2.5, 40, FALLBACK_WIDTHS[letter] ?? 12) * 2) / 2;
    onUpdatePersentase((prev) => ({
      ...prev,
      colWidths: {
        ...prev.colWidths,
        [letter]: clamped,
      },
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
      const clamped = clampNum(nextWidth, 2.5, 40, drag.startWidth);
      dragCallbacksRef.current.updateColWidth(drag.letter, clamped);
      dragCallbacksRef.current.onResizingLabelChange(`${drag.letter}: ${clamped}`);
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

  const dynamicCss = useMemo(() => {
    const colRules = PCT_COLS.map((letter) => {
      const px = excelWidthToPx(getEffectiveColWidth(ex, letter));
      return `.xls-pc-${letter} { width: ${px}px; min-width: ${px}px; max-width: ${px}px; }`;
    }).join('\n');

    return `
    .xls-pct-table {
      font-family: ${safeFontFamily(ex.fontName)};
      font-size: ${Math.max(10, clampNum(ex.fontSize, 8, 14, 11) + 1)}px;
    }
    .xls-pct-bdr { border: ${safeBorderCss(ex.borderStyle)}; }
    .xls-pct-hdr { background-color: ${safeHex(ex.headerColor, '#A6A6A6')}; color: #000000; }
    .xls-pct-date { background-color: ${safeHex(ex.dateColor, '#FFFF00')}; color: #000000; }
    .xls-pct-row { height: ${Math.max(22, clampNum(ex.rowHeight, 14, 34, 19) + 4)}px; }
    ${colRules}
  `;
  }, [ex]);

  const groups = [
    { label: '1', currDate: '01/12/2026', prevDate: '01/11/2026', sales: ['1.622.000', '3.485.000', '-53%'], tkt: ['13', '20', '-35%'], apt: ['124.769', '174.250', '-28%'], reg: ['5', '2', '150%'], large: ['4', '5', '-20%'] },
    { label: '11', currDate: '11/12/2026', prevDate: '11/11/2026', sales: ['31.713.772', '28.075.100', '13%'], tkt: ['238', '227', '5%'], apt: ['133.251', '123.679', '8%'], reg: ['60', '64', '-6%'], large: ['81', '103', '-21%'] },
    { label: '21', currDate: '21/12/2026', prevDate: '21/11/2026', sales: ['65.414.343', '58.725.650', '11%'], tkt: ['443', '472', '-6%'], apt: ['147.662', '124.419', '19%'], reg: ['210', '135', '56%'], large: ['171', '210', '-19%'] },
  ];

  const metricRows: {
    key: 'salesLabel' | 'tktLabel' | 'aptLabel' | 'regLabel' | 'largeLabel';
    excelRow: number;
    value: string;
    field: 'sales' | 'tkt' | 'apt' | 'reg' | 'large';
  }[] = [
    { key: 'salesLabel', excelRow: 5, value: ex.salesLabel, field: 'sales' },
    { key: 'tktLabel', excelRow: 6, value: ex.tktLabel, field: 'tkt' },
    { key: 'aptLabel', excelRow: 7, value: ex.aptLabel, field: 'apt' },
    { key: 'regLabel', excelRow: 8, value: ex.regLabel, field: 'reg' },
    { key: 'largeLabel', excelRow: 9, value: ex.largeLabel, field: 'large' },
  ];

  return (
    <div className="overflow-x-auto bg-white">
      <style>{dynamicCss}</style>
      <table className="xls-pct-table w-max border-collapse table-fixed">
        <thead>
          <tr className="bg-slate-200/90 text-slate-700 select-none">
            <th className="sticky left-0 z-30 w-9 min-w-[36px] max-w-[36px] bg-slate-200 border-r border-b border-slate-400 text-[10px] text-slate-400 font-normal">
              ◢
            </th>
            {PCT_COLS.map((letter) => {
              const effW = getEffectiveColWidth(ex, letter);
              const isGap = letter === 'E' || letter === 'J';
              return (
                <th
                  key={`pltr-${letter}`}
                  className={`xls-pc-${letter} relative border-r border-b border-slate-400 p-0 font-semibold text-center ${
                    isGap ? 'bg-slate-300/70' : 'bg-slate-200/90'
                  }`}
                >
                  <div className="flex flex-col items-center justify-center py-0.5 leading-none">
                    <span className="text-[10px]">{letter}</span>
                    <input
                      type="number"
                      min={2.5}
                      max={40}
                      step={0.5}
                      aria-label={`Lebar kolom ${letter}`}
                      value={effW}
                      onFocus={() => onActiveCellChange(`Kolom ${letter} — Lebar Excel`)}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        if (Number.isFinite(n)) updateColWidth(letter, n);
                      }}
                      className="w-10 text-[9px] text-center font-mono bg-transparent hover:bg-white focus:bg-white rounded text-slate-600 focus:text-slate-900 focus:outline-none mt-0.5"
                    />
                  </div>
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Seret lebar kolom ${letter}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      dragRef.current = { letter, startX: e.clientX, startWidth: effW };
                      setDragging(true);
                      onResizingLabelChange(`${letter}: ${effW}`);
                    }}
                    className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-teal-600/70"
                  />
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {/* Row 1 spacer */}
          <tr className="h-3">
            <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[9px] text-slate-400">
              1
            </td>
            {PCT_COLS.map((l) => (
              <td
                key={`r1-${l}`}
                className={ex.showGridLines ? 'border-r border-b border-slate-200' : ''}
              />
            ))}
          </tr>

          {/* Row 2: PERIODE : | December */}
          <tr className="xls-pct-row">
            <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
              2
            </td>
            <td className={`font-bold px-1 ${ex.showGridLines ? 'border-r border-b border-slate-200' : ''}`}>
              <input
                type="text"
                maxLength={25}
                aria-label="Awalan Periode"
                value={ex.periodPrefix}
                onFocus={() => onActiveCellChange('A2 — Awalan Periode')}
                onChange={(e) => update({ periodPrefix: e.target.value })}
                className={`${cellInputCls} font-bold`}
              />
            </td>
            <td className={`font-bold px-1.5 text-slate-700 ${ex.showGridLines ? 'border-r border-b border-slate-200' : ''}`}>
              December
            </td>
            {PCT_COLS.slice(2).map((l) => (
              <td
                key={`r2-${l}`}
                className={ex.showGridLines ? 'border-r border-b border-slate-200' : ''}
              />
            ))}
          </tr>

          {/* Row 3: Header Row (BULAN INI | BULAN LALU | %) */}
          <tr className="xls-pct-row">
            <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
              3
            </td>
            {groups.map((g, gi) => (
              <React.Fragment key={`r3-${g.label}`}>
                {gi > 0 && (
                  <td className={ex.showGridLines ? 'border-r border-b border-slate-200 bg-slate-50/50' : ''} />
                )}
                <td className="xls-pct-hdr xls-pct-bdr" />
                <td className="xls-pct-hdr xls-pct-bdr p-0.5">
                  {gi === 0 ? (
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Header Bulan Ini"
                      value={ex.currentMonthHeader}
                      onFocus={() => onActiveCellChange('B3 / G3 / L3 — Header Bulan Ini')}
                      onChange={(e) => update({ currentMonthHeader: e.target.value })}
                      className={cellInputCls}
                    />
                  ) : (
                    <span className="px-0.5">{ex.currentMonthHeader}</span>
                  )}
                </td>
                <td className="xls-pct-hdr xls-pct-bdr p-0.5">
                  {gi === 0 ? (
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Header Bulan Lalu"
                      value={ex.prevMonthHeader}
                      onFocus={() => onActiveCellChange('C3 / H3 / M3 — Header Bulan Lalu')}
                      onChange={(e) => update({ prevMonthHeader: e.target.value })}
                      className={cellInputCls}
                    />
                  ) : (
                    <span className="px-0.5">{ex.prevMonthHeader}</span>
                  )}
                </td>
                <td className="xls-pct-hdr xls-pct-bdr p-0.5">
                  {gi === 0 ? (
                    <input
                      type="text"
                      maxLength={10}
                      aria-label="Header Persen"
                      value={ex.pctHeader}
                      onFocus={() => onActiveCellChange('D3 / I3 / N3 — Header Persen')}
                      onChange={(e) => update({ pctHeader: e.target.value })}
                      className={cellInputCls}
                    />
                  ) : (
                    <span className="px-0.5">{ex.pctHeader}</span>
                  )}
                </td>
              </React.Fragment>
            ))}
          </tr>

          {/* Row 4: TANGGAL row (yellow) */}
          <tr className="xls-pct-row">
            <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
              4
            </td>
            {groups.map((g, gi) => (
              <React.Fragment key={`r4-${g.label}`}>
                {gi > 0 && (
                  <td className={ex.showGridLines ? 'border-r border-b border-slate-200 bg-slate-50/50' : ''} />
                )}
                <td className="xls-pct-date xls-pct-bdr p-0.5">
                  {gi === 0 ? (
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Label TANGGAL"
                      value={ex.tanggalLabel}
                      onFocus={() => onActiveCellChange('A4 / F4 / K4 — Label TANGGAL')}
                      onChange={(e) => update({ tanggalLabel: e.target.value })}
                      className={cellInputCls}
                    />
                  ) : (
                    <span className="px-0.5">{ex.tanggalLabel}</span>
                  )}
                </td>
                <td className="xls-pct-date xls-pct-bdr px-1 text-right font-mono tabular-nums whitespace-nowrap">
                  {g.currDate}
                </td>
                <td className="xls-pct-date xls-pct-bdr px-1 text-right font-mono tabular-nums whitespace-nowrap">
                  {g.prevDate}
                </td>
                <td className="bg-white xls-pct-bdr" />
              </React.Fragment>
            ))}
          </tr>

          {/* Rows 5..9: SALES, TKT, APT, REG, LARGE */}
          {metricRows.map((m) => (
            <tr key={m.key} className="xls-pct-row bg-white">
              <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                {m.excelRow}
              </td>
              {groups.map((g, gi) => (
                <React.Fragment key={`${m.key}-${g.label}`}>
                  {gi > 0 && (
                    <td className={ex.showGridLines ? 'border-r border-b border-slate-200 bg-slate-50/50' : ''} />
                  )}
                  <td className="xls-pct-bdr p-0.5">
                    {gi === 0 ? (
                      <input
                        type="text"
                        maxLength={20}
                        aria-label={`Label ${m.value}`}
                        value={m.value}
                        onFocus={() => onActiveCellChange(`A${m.excelRow} — Label Baris ${m.value}`)}
                        onChange={(e) =>
                          update({ [m.key]: e.target.value } as Partial<ExcelExportPersentaseSettings>)
                        }
                        className={cellInputCls}
                      />
                    ) : (
                      <span className="px-0.5">{m.value}</span>
                    )}
                  </td>
                  <td className="xls-pct-bdr px-1 text-right font-mono tabular-nums">
                    {g[m.field][0]}
                  </td>
                  <td className="xls-pct-bdr px-1 text-right font-mono tabular-nums">
                    {g[m.field][1]}
                  </td>
                  <td className="xls-pct-bdr px-1 text-right font-mono tabular-nums">
                    {g[m.field][2]}
                  </td>
                </React.Fragment>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
