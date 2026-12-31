import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Palette, RotateCcw } from 'lucide-react';
import {
  AppSettings,
  ExcelBorderStyle,
  ExcelExportMonitoringSettings,
  ExcelExportSettings,
  ExcelExportWasteRerunSettings,
  ExcelFontName,
  MonitoringLabelsSetting,
} from '../types/settings';
import { SalesEntry } from '../types/sales';
import { FormulaConfig } from '../types/formula';
import { MONITORING_RAW_MATERIALS } from '../types/monitoring';
import { createDefaultExcelExportSettings } from '../utils/settingsStorage';
import {
  buildMonitoringMonthReport,
  loadMonitoringConfig,
  loadMonitoringData,
} from '../utils/monitoringStorage';
import { exportMonitoringToExcel } from '../utils/monitoringExport';
import {
  buildWasteRerunMonthReport,
  exportWasteRerunToExcel,
  loadWasteRerunConfig,
} from '../utils/wasteRerunExport';
import {
  buildPersentaseMonthReport,
  exportPersentaseToExcel,
} from '../utils/persentaseExport';
import { buildDsaMonthReport, exportDsaToExcel } from '../utils/dsaExport';
import { getTodayISO } from '../utils/salesStorage';

const loadPersentaseExcelEditor = () =>
  import('./PersentaseExcelEditor').then((m) => ({ default: m.PersentaseExcelEditor }));
const loadDsaExcelEditor = () =>
  import('./DsaExcelEditor').then((m) => ({ default: m.DsaExcelEditor }));

const PersentaseExcelEditor = lazy(loadPersentaseExcelEditor);
const DsaExcelEditor = lazy(loadDsaExcelEditor);

interface ExcelExportSettingsEditorProps {
  settings: AppSettings;
  formulas: FormulaConfig;
  entries: SalesEntry[];
  onUpdateExcelExport: (updater: (prev: ExcelExportSettings) => ExcelExportSettings) => void;
  onUpdateMonitoringLabels: (
    updater: (prev: MonitoringLabelsSetting) => MonitoringLabelsSetting
  ) => void;
}

const MON_COLOR_FIELDS: {
  key: keyof ExcelExportMonitoringSettings['colors'];
  label: string;
}[] = [
  { key: 'bannerOrange', label: 'Banner Oranye' },
  { key: 'fisikCyan', label: 'Produksi Fisik' },
  { key: 'penjualanGreen', label: 'Penjualan / Menu' },
  { key: 'stockBsGrey', label: 'Stok BS Abu' },
  { key: 'menuAltGrey', label: 'Menu Abu' },
  { key: 'totalYellow', label: 'Total Kuning' },
  { key: 'stockYellowSoft', label: 'Header Stock' },
  { key: 'pinkHeader', label: 'Header Pink' },
  { key: 'alertRed', label: 'Baris Merah' },
  { key: 'blackHeader', label: 'Header Hitam' },
];

const WR_COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'] as const;

const SAMPLE_DAYS_MON = [
  { label: 'SENIN, 1 Des', short: 'SENIN' },
  { label: 'SELASA, 2 Des', short: 'SELASA' },
];

const SAMPLE_MENU_DAYS = ['SENIN', 'SELASA', 'RABU', 'KAMIS', "JUM'AT", 'SABTU', 'MINGGU'];

const SAMPLE_DAYS_WR = [
  { tgl: '01-Dec-2026', hari: 'SENIN', right: false },
  { tgl: '02-Dec-2026', hari: 'SELASA', right: false },
  { tgl: '03-Dec-2026', hari: 'RABU', right: false },
  { tgl: '04-Dec-2026', hari: 'KAMIS', right: true },
  { tgl: '05-Dec-2026', hari: 'JUMAT', right: false },
  { tgl: '06-Dec-2026', hari: 'SABTU', right: false },
  { tgl: '07-Dec-2026', hari: 'MINGGU', right: true },
];

function colIndexToLetter(col1Based: number): string {
  let n = col1Based;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function excelWidthToPx(excelWidth: number): number {
  const safe = Math.min(50, Math.max(2.5, Number.isFinite(excelWidth) ? excelWidth : 9.5));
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

function getEffectiveMonColWidth(mon: ExcelExportMonitoringSettings, col1: number): number {
  const override = mon.colWidths?.[col1];
  if (typeof override === 'number' && Number.isFinite(override) && override >= 2.5) {
    return override;
  }
  if (col1 === 1) return mon.headerColWidth || 22;
  if (col1 === 11 || col1 === 45) return 3.5;
  return mon.dataColWidth || 9.5;
}

function getEffectiveWrColWidth(wr: ExcelExportWasteRerunSettings, letter: string): number {
  const override = wr.colWidths?.[letter];
  if (typeof override === 'number' && Number.isFinite(override) && override >= 2.5) {
    return override;
  }
  if (letter === 'F') return 5;
  if (letter === 'A' || letter === 'G') return 14;
  if (letter === 'B' || letter === 'H') return 13;
  if (letter === 'E' || letter === 'K') return 12;
  return 15;
}

const cellInputLight =
  'w-full min-w-0 bg-transparent text-inherit font-inherit text-center border border-transparent hover:border-black/30 focus:border-teal-700 focus:bg-white/90 focus:text-black rounded-[2px] px-0.5 leading-tight focus-visible:outline-none';

const cellInputLeft =
  'w-full min-w-0 bg-transparent text-inherit font-inherit text-left border border-transparent hover:border-black/30 focus:border-teal-700 focus:bg-white/90 focus:text-black rounded-[2px] px-1 leading-tight focus-visible:outline-none';

const cellInputDark =
  'w-full min-w-0 bg-transparent text-inherit font-inherit text-center border border-transparent hover:border-white/50 focus:border-white focus:bg-slate-800 focus:text-white rounded-[2px] px-0.5 leading-tight focus-visible:outline-none';

const ribbonInputCls =
  'h-7 px-2 text-xs bg-white border border-slate-300 rounded text-slate-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-700 focus-visible:border-teal-700';

export const ExcelExportSettingsEditor: React.FC<ExcelExportSettingsEditorProps> = ({
  settings,
  formulas,
  entries,
  onUpdateExcelExport,
  onUpdateMonitoringLabels,
}) => {
  const [target, setTarget] = useState<'monitoring' | 'waste_rerun' | 'persentase' | 'dsa'>('monitoring');
  const [exporting, setExporting] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const [activeCellInfo, setActiveCellInfo] = useState<string>('');
  const [resizingLabel, setResizingLabel] = useState<string | null>(null);

  const dragRef = useRef<{
    kind: 'mon' | 'wr';
    key: number | string;
    startX: number;
    startWidth: number;
  } | null>(null);

  const mon = settings.excelExport.monitoring;
  const wr = settings.excelExport.wasteRerun;
  const pct = settings.excelExport.persentase;
  const dsa = settings.excelExport.dsa;
  const ml = settings.monitoringLabels;

  const updatePct = (
    updater: (
      prev: ExcelExportSettings['persentase']
    ) => ExcelExportSettings['persentase']
  ) => {
    onUpdateExcelExport((prev) => ({
      ...prev,
      persentase: updater(prev.persentase),
    }));
  };

  const updateDsa = (
    updater: (
      prev: ExcelExportSettings['dsa']
    ) => ExcelExportSettings['dsa']
  ) => {
    onUpdateExcelExport((prev) => ({
      ...prev,
      dsa: updater(prev.dsa),
    }));
  };

  const monOverrideCount = Object.keys(mon.colWidths ?? {}).length;

  const outletDisplay = (settings.outletName?.trim() || 'OUTLET').toUpperCase();

  const updateMon = (patch: Partial<ExcelExportMonitoringSettings>) => {
    onUpdateExcelExport((prev) => ({
      ...prev,
      monitoring: {
        ...prev.monitoring,
        ...patch,
      },
    }));
  };

  const updateMonColWidth = (col1: number, width: number) => {
    const rounded = Math.round(clampNum(width, 2.5, 50, 9.5) * 2) / 2;
    onUpdateExcelExport((prev) => ({
      ...prev,
      monitoring: {
        ...prev.monitoring,
        ...(col1 === 1 ? { headerColWidth: rounded } : {}),
        colWidths: {
          ...(prev.monitoring.colWidths ?? {}),
          [col1]: rounded,
        },
      },
    }));
  };

  const resetAllMonColWidths = () => {
    onUpdateExcelExport((prev) => ({
      ...prev,
      monitoring: {
        ...prev.monitoring,
        colWidths: {},
      },
    }));
  };

  const updateMonColor = (
    key: keyof ExcelExportMonitoringSettings['colors'],
    value: string
  ) => {
    onUpdateExcelExport((prev) => ({
      ...prev,
      monitoring: {
        ...prev.monitoring,
        colors: {
          ...prev.monitoring.colors,
          [key]: safeHex(value, prev.monitoring.colors[key]),
        },
      },
    }));
  };

  const updateWr = (patch: Partial<ExcelExportWasteRerunSettings>) => {
    onUpdateExcelExport((prev) => ({
      ...prev,
      wasteRerun: {
        ...prev.wasteRerun,
        ...patch,
      },
    }));
  };

  const updateWrColWidth = (letter: string, width: number) => {
    const rounded = Math.round(clampNum(width, 2.5, 40, 14) * 2) / 2;
    onUpdateExcelExport((prev) => ({
      ...prev,
      wasteRerun: {
        ...prev.wasteRerun,
        colWidths: {
          ...(prev.wasteRerun.colWidths ?? {}),
          [letter]: rounded,
        },
      },
    }));
  };

  const updateGroupLabel = (key: keyof MonitoringLabelsSetting['groups'], value: string) => {
    onUpdateMonitoringLabels((prev) => ({
      ...prev,
      groups: {
        ...prev.groups,
        [key]: value,
      },
    }));
  };

  const updateRawMaterialLabel = (
    key: keyof MonitoringLabelsSetting['rawMaterials'],
    value: string
  ) => {
    onUpdateMonitoringLabels((prev) => ({
      ...prev,
      rawMaterials: {
        ...prev.rawMaterials,
        [key]: value,
      },
    }));
  };

  const resizeCallbacksRef = useRef({ updateMonColWidth, updateWrColWidth });
  resizeCallbacksRef.current = { updateMonColWidth, updateWrColWidth };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const nextW = Math.round(clampNum(drag.startWidth + dx / 8, 2.5, 50, drag.startWidth) * 2) / 2;
      if (drag.kind === 'mon') {
        const colIdx = Number(drag.key);
        resizeCallbacksRef.current.updateMonColWidth(colIdx, nextW);
        setResizingLabel(`${colIndexToLetter(colIdx)} : ${nextW}`);
      } else {
        const letter = String(drag.key);
        resizeCallbacksRef.current.updateWrColWidth(letter, nextW);
        setResizingLabel(`${letter} : ${nextW}`);
      }
    };

    const handlePointerUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        setResizingLabel(null);
        document.body.classList.remove('select-none', 'cursor-col-resize');
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      document.body.classList.remove('select-none', 'cursor-col-resize');
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPersentaseExcelEditor();
      void loadDsaExcelEditor();
    }, 200);
    return () => window.clearTimeout(timer);
  }, []);

  const startResize = (
    e: React.PointerEvent,
    kind: 'mon' | 'wr',
    key: number | string,
    startWidth: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      kind,
      key,
      startX: e.clientX,
      startWidth,
    };
    setResizingLabel(
      kind === 'mon' ? `${colIndexToLetter(Number(key))} : ${startWidth}` : `${key} : ${startWidth}`
    );
    document.body.classList.add('select-none', 'cursor-col-resize');
  };

  const handleResetTarget = () => {
    const def = createDefaultExcelExportSettings();
    if (target === 'monitoring') {
      updateMon(def.monitoring);
    } else if (target === 'waste_rerun') {
      updateWr(def.wasteRerun);
    } else if (target === 'persentase') {
      updatePct(() => def.persentase);
    } else {
      updateDsa(() => def.dsa);
    }
  };

  const handleTestExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const monthKey =
        entries.length > 0
          ? [...entries].sort((a, b) => b.date.localeCompare(a.date))[0].date.slice(0, 7)
          : getTodayISO().slice(0, 7);

      if (target === 'monitoring') {
        const cfg = loadMonitoringConfig();
        const manual = loadMonitoringData();
        const report = buildMonitoringMonthReport(entries, monthKey, manual, settings, formulas);
        await exportMonitoringToExcel(report, cfg, settings);
      } else if (target === 'waste_rerun') {
        const cfg = loadWasteRerunConfig();
        const report = buildWasteRerunMonthReport(entries, monthKey);
        await exportWasteRerunToExcel(report, cfg, settings);
      } else if (target === 'persentase') {
        const report = buildPersentaseMonthReport(entries, monthKey, settings);
        await exportPersentaseToExcel(report, settings);
      } else {
        const report = buildDsaMonthReport(entries, monthKey, settings, formulas);
        await exportDsaToExcel(report, settings);
      }
    } finally {
      setExporting(false);
    }
  };

  const vLabels = useMemo(() => {
    const b = settings.gramasi.rows.black?.trim().toUpperCase();
    const w = settings.gramasi.rows.white?.trim().toUpperCase();
    const o = settings.gramasi.rows.extra?.trim().toUpperCase();
    return {
      bs: ml.variantBs || (!b || b === 'BLACK' ? 'BS' : b),
      wz: ml.variantWz || (!w || w === 'WHITE' ? 'WZ/WS' : w),
      other: ml.variantOther || o || '?',
    };
  }, [ml.variantBs, ml.variantWz, ml.variantOther, settings.gramasi.rows]);

  // Scoped dynamic stylesheet generated strictly from validated hex/enums/clamped numbers
  const dynamicCss = useMemo(() => {
    const lines: string[] = [];
    if (target === 'monitoring') {
      const ff = safeFontFamily(mon.fontName);
      const fs = Math.round(clampNum(mon.fontSize, 8, 12, 9) * 1.15);
      const tfs = Math.round(clampNum(mon.titleFontSize, 10, 16, 12) * 1.15);
      const rh = Math.round(clampNum(mon.rowHeight, 14, 34, 17) * 1.25);
      const bdr = safeBorderCss(mon.borderStyle);

      lines.push(`.xls-mon-table { font-family: ${ff}; font-size: ${fs}px; }`);
      lines.push(`.xls-mon-title { font-family: ${ff}; font-size: ${tfs}px; }`);
      lines.push(`.xls-mon-bdr { border: ${bdr}; }`);
      lines.push(`.xls-mon-row { height: ${rh}px; }`);
      lines.push(`.xls-mon-hdr-top { height: ${Math.max(24, rh + 6)}px; }`);
      lines.push(`.xls-mon-hdr-grp { height: ${Math.max(36, rh + 16)}px; }`);
      lines.push(`.xls-mon-hdr-sub { height: ${Math.max(24, rh + 4)}px; }`);

      lines.push(`.xls-c-orange { background-color: ${safeHex(mon.colors.bannerOrange, '#ED7D31')}; color: #000000; }`);
      lines.push(`.xls-c-cyan { background-color: ${safeHex(mon.colors.fisikCyan, '#00B0F0')}; color: #000000; }`);
      lines.push(`.xls-c-green { background-color: ${safeHex(mon.colors.penjualanGreen, '#92D050')}; color: #000000; }`);
      lines.push(`.xls-c-grey-bs { background-color: ${safeHex(mon.colors.stockBsGrey, '#BFBFBF')}; color: #000000; }`);
      lines.push(`.xls-c-grey-menu { background-color: ${safeHex(mon.colors.menuAltGrey, '#AEAAAA')}; color: #000000; }`);
      lines.push(`.xls-c-yellow { background-color: ${safeHex(mon.colors.totalYellow, '#FFFF00')}; color: #000000; }`);
      lines.push(`.xls-c-yellow-soft { background-color: ${safeHex(mon.colors.stockYellowSoft, '#FFF200')}; color: #000000; }`);
      lines.push(`.xls-c-pink { background-color: ${safeHex(mon.colors.pinkHeader, '#FF9999')}; color: #000000; }`);
      lines.push(`.xls-c-red { background-color: ${safeHex(mon.colors.alertRed, '#FF0000')}; color: #FFFFFF; }`);
      lines.push(`.xls-c-black { background-color: ${safeHex(mon.colors.blackHeader, '#000000')}; color: #FFFFFF; }`);

      for (let c = 1; c <= 78; c += 1) {
        const px = excelWidthToPx(getEffectiveMonColWidth(mon, c));
        lines.push(`.xls-mc-${c} { width: ${px}px; min-width: ${px}px; max-width: ${px}px; }`);
      }
    } else {
      const ff = safeFontFamily(wr.fontName);
      const fs = Math.round(clampNum(wr.fontSize, 8, 13, 10) * 1.15);
      const rh = Math.round(clampNum(wr.rowHeight, 14, 34, 18) * 1.3);
      const bdr = safeBorderCss(wr.borderStyle);
      const hCol = safeHex(wr.headerColor, '#70AD47');
      const tCol = safeHex(wr.totalColor, '#548235');
      const tTxt = safeHex(wr.totalTextColor, '#FFFFFF');

      lines.push(`.xls-wr-table { font-family: ${ff}; font-size: ${fs}px; }`);
      lines.push(`.xls-wr-bdr { border: ${bdr}; }`);
      lines.push(`.xls-wr-row { height: ${rh}px; }`);
      lines.push(`.xls-wr-hdr { background-color: ${hCol}; color: #000000; }`);
      lines.push(`.xls-wr-tot { background-color: ${tCol}; color: ${tTxt}; }`);

      for (const letter of WR_COLS) {
        const px = excelWidthToPx(getEffectiveWrColWidth(wr, letter));
        lines.push(`.xls-wc-${letter} { width: ${px}px; min-width: ${px}px; max-width: ${px}px; }`);
      }
    }
    return lines.join('\n');
  }, [target, mon, wr]);

  const block1Triplets: {
    key: keyof MonitoringLabelsSetting['groups'];
    label: string;
  }[] = [
    { key: 'produksiBatch', label: ml.groups.produksiBatch },
    { key: 'transferInBtl', label: ml.groups.transferInBtl },
    { key: 'transferOutBtl', label: ml.groups.transferOutBtl },
  ];

  const getMonTotalCls = (col: number): string => {
    if (col >= 2 && col <= 10) return 'xls-c-yellow-soft';
    if (col >= 12 && col <= 14) return 'xls-c-yellow';
    if (col >= 15 && col <= 20) return 'xls-c-cyan';
    if (col >= 21 && col <= 23) return 'bg-white';
    if (col === 24 || col === 25) return 'xls-c-grey-bs';
    if (col >= 26 && col <= 29) return 'bg-white';
    if (col >= 30 && col <= 32) return 'xls-c-orange';
    if (col >= 33 && col <= 35) return 'xls-c-yellow';
    if (col >= 36 && col <= 48) return 'bg-white';
    if (col === 50 || col === 52 || col === 54) return 'xls-c-yellow-soft';
    if (col >= 49 && col <= 57) return 'bg-white';
    if (col >= 58 && col <= 78) {
      return (col - 58) % 3 === 0 ? 'xls-c-orange' : 'xls-c-yellow-soft';
    }
    return 'bg-white';
  };

  const renderMonTripletSub = (
    prefix: string,
    useExtraRow: boolean
  ): React.ReactNode => {
    const items: { field: 'variantBs' | 'variantWz' | 'variantOther'; dark: boolean }[] = [
      { field: 'variantBs', dark: true },
      { field: 'variantWz', dark: false },
      { field: 'variantOther', dark: false },
    ];
    return (
      <React.Fragment key={`msub-${prefix}`}>
        {items.map((item) => (
          <th
            key={`msub-${prefix}-${item.field}`}
            rowSpan={useExtraRow ? 1 : 2}
            className={`xls-mon-bdr p-0 font-bold text-center align-middle ${
              item.dark ? 'xls-c-black' : 'bg-white text-black'
            }`}
          >
            <input
              type="text"
              maxLength={20}
              aria-label={`Subheader ${item.field} ${prefix}`}
              value={ml[item.field]}
              onFocus={() => setActiveCellInfo(`Subheader Varian (${prefix})`)}
              onChange={(e) =>
                onUpdateMonitoringLabels((prev) => ({ ...prev, [item.field]: e.target.value }))
              }
              className={item.dark ? cellInputDark : cellInputLight}
            />
          </th>
        ))}
      </React.Fragment>
    );
  };

  const sampleWrNum =
    wr.numberDecimals === 0 ? '1' : wr.numberDecimals === 2 ? '1,00' : '1,000';

  const activeWrCols = wr.showRightTable ? WR_COLS : (['A', 'B', 'C', 'D', 'E'] as const);

  return (
    <div className="space-y-3">
      <style>{dynamicCss}</style>

      {/* Top Target Selector & Main Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200 gap-1">
          <button
            type="button"
            onClick={() => setTarget('monitoring')}
            className={`h-8 px-3.5 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              target === 'monitoring'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {settings.pageLabels.monitoringTabLabel || 'Monitoring Produksi'}
          </button>
          <button
            type="button"
            onClick={() => setTarget('waste_rerun')}
            className={`h-8 px-3.5 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              target === 'waste_rerun'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {settings.pageLabels.wasteRerunTabLabel || 'Waste & Rerun'}
          </button>
          <button
            type="button"
            onClick={() => setTarget('persentase')}
            className={`h-8 px-3.5 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              target === 'persentase'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {settings.pageLabels.persentaseTabLabel || 'Persentase'}
          </button>
          <button
            type="button"
            onClick={() => setTarget('dsa')}
            className={`h-8 px-3.5 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              target === 'dsa'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {settings.pageLabels.dsaTabLabel || 'Monthly Report Operational'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowColors((prev) => !prev)}
            className={`h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              showColors
                ? 'bg-teal-50 text-teal-900 border-teal-300'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Palette className="w-3.5 h-3.5" aria-hidden="true" />
            Warna
          </button>
          <button
            type="button"
            onClick={handleResetTarget}
            className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Format
          </button>
          <button
            type="button"
            onClick={handleTestExport}
            disabled={exporting}
            className="h-8 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {exporting ? 'Menyiapkan...' : 'Uji Download (.xlsx)'}
          </button>
        </div>
      </div>

      {/* Compact Excel Ribbon Bar */}
      <div className="border border-slate-200 rounded-lg bg-slate-50 px-3 py-2.5 space-y-2.5">
        {target === 'monitoring' ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">File</span>
              <input
                type="text"
                maxLength={40}
                value={mon.fileNamePrefix}
                onChange={(e) => updateMon({ fileNamePrefix: e.target.value })}
                className={`${ribbonInputCls} w-40 font-mono`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Huruf</span>
              <select
                value={mon.fontName}
                onChange={(e) => updateMon({ fontName: e.target.value as ExcelFontName })}
                className={`${ribbonInputCls} w-24`}
              >
                <option value="Calibri">Calibri</option>
                <option value="Arial">Arial</option>
                <option value="Tahoma">Tahoma</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Isi</span>
              <input
                type="number"
                min={8}
                max={12}
                value={mon.fontSize}
                onChange={(e) =>
                  updateMon({ fontSize: clampNum(Number(e.target.value), 8, 12, 9) })
                }
                className={`${ribbonInputCls} w-14 font-mono text-center`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Judul</span>
              <input
                type="number"
                min={10}
                max={16}
                value={mon.titleFontSize}
                onChange={(e) =>
                  updateMon({ titleFontSize: clampNum(Number(e.target.value), 10, 16, 12) })
                }
                className={`${ribbonInputCls} w-14 font-mono text-center`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Garis</span>
              <select
                value={mon.borderStyle}
                onChange={(e) => updateMon({ borderStyle: e.target.value as ExcelBorderStyle })}
                className={`${ribbonInputCls} w-24`}
              >
                <option value="thin">Tipis</option>
                <option value="medium">Tebal</option>
                <option value="dotted">Titik-titik</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Tinggi</span>
              <input
                type="number"
                min={14}
                max={34}
                value={mon.rowHeight}
                onChange={(e) =>
                  updateMon({ rowHeight: clampNum(Number(e.target.value), 14, 34, 17) })
                }
                className={`${ribbonInputCls} w-14 font-mono text-center`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Lebar Umum</span>
              <input
                type="number"
                min={5}
                max={30}
                step={0.5}
                value={mon.dataColWidth}
                onChange={(e) =>
                  updateMon({ dataColWidth: clampNum(Number(e.target.value), 5, 30, 9.5) })
                }
                className={`${ribbonInputCls} w-16 font-mono text-center`}
              />
            </label>
            {monOverrideCount > 0 && (
              <button
                type="button"
                onClick={resetAllMonColWidths}
                className="h-7 px-2 text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded cursor-pointer"
              >
                Samakan Lebar ({monOverrideCount} diubah)
              </button>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-1 border-l border-slate-200">
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mon.showTitleRow}
                  onChange={(e) => updateMon({ showTitleRow: e.target.checked })}
                  className="accent-teal-700 cursor-pointer"
                />
                <span>Judul</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mon.showGridLines}
                  onChange={(e) => updateMon({ showGridLines: e.target.checked })}
                  className="accent-teal-700 cursor-pointer"
                />
                <span>Grid</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mon.showTotalRow}
                  onChange={(e) => updateMon({ showTotalRow: e.target.checked })}
                  className="accent-teal-700 cursor-pointer"
                />
                <span>Total</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mon.showRerunPctRow}
                  onChange={(e) => updateMon({ showRerunPctRow: e.target.checked })}
                  className="accent-teal-700 cursor-pointer"
                />
                <span>% Rerun</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mon.showMenuSection}
                  onChange={(e) => updateMon({ showMenuSection: e.target.checked })}
                  className="accent-teal-700 cursor-pointer"
                />
                <span>Menu Bawah</span>
              </label>
            </div>
          </div>
        ) : target === 'persentase' ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">File</span>
              <input
                type="text"
                maxLength={40}
                value={pct.fileNamePrefix}
                onChange={(e) => updatePct((prev) => ({ ...prev, fileNamePrefix: e.target.value }))}
                className={`${ribbonInputCls} w-36 font-mono`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Huruf</span>
              <select
                value={pct.fontName}
                onChange={(e) =>
                  updatePct((prev) => ({ ...prev, fontName: e.target.value as ExcelFontName }))
                }
                className={`${ribbonInputCls} w-24`}
              >
                <option value="Calibri">Calibri</option>
                <option value="Arial">Arial</option>
                <option value="Tahoma">Tahoma</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Ukuran</span>
              <input
                type="number"
                min={8}
                max={14}
                value={pct.fontSize}
                onChange={(e) =>
                  updatePct((prev) => ({
                    ...prev,
                    fontSize: clampNum(Number(e.target.value), 8, 14, 11),
                  }))
                }
                className={`${ribbonInputCls} w-14 font-mono text-center`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Garis</span>
              <select
                value={pct.borderStyle}
                onChange={(e) =>
                  updatePct((prev) => ({
                    ...prev,
                    borderStyle: e.target.value as ExcelBorderStyle,
                  }))
                }
                className={`${ribbonInputCls} w-24`}
              >
                <option value="thin">Tipis</option>
                <option value="dotted">Titik-titik</option>
                <option value="medium">Tebal</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Tinggi</span>
              <input
                type="number"
                min={14}
                max={34}
                value={pct.rowHeight}
                onChange={(e) =>
                  updatePct((prev) => ({
                    ...prev,
                    rowHeight: clampNum(Number(e.target.value), 14, 34, 19),
                  }))
                }
                className={`${ribbonInputCls} w-14 font-mono text-center`}
              />
            </label>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-1 border-l border-slate-200">
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={pct.showGridLines}
                  onChange={(e) =>
                    updatePct((prev) => ({ ...prev, showGridLines: e.target.checked }))
                  }
                  className="accent-teal-700 cursor-pointer"
                />
                <span>Grid</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={pct.showFormulaSheet}
                  onChange={(e) =>
                    updatePct((prev) => ({ ...prev, showFormulaSheet: e.target.checked }))
                  }
                  className="accent-teal-700 cursor-pointer"
                />
                <span>Sheet FORMULA</span>
              </label>
            </div>
          </div>
        ) : target === 'dsa' ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">File</span>
              <input
                type="text"
                maxLength={40}
                value={dsa.fileNamePrefix}
                onChange={(e) => updateDsa((prev) => ({ ...prev, fileNamePrefix: e.target.value }))}
                className={`${ribbonInputCls} w-28 font-mono`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Huruf</span>
              <select
                value={dsa.fontName}
                onChange={(e) =>
                  updateDsa((prev) => ({ ...prev, fontName: e.target.value as ExcelFontName }))
                }
                className={`${ribbonInputCls} w-24`}
              >
                <option value="Calibri">Calibri</option>
                <option value="Arial">Arial</option>
                <option value="Tahoma">Tahoma</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Ukuran</span>
              <input
                type="number"
                min={8}
                max={13}
                value={dsa.fontSize}
                onChange={(e) =>
                  updateDsa((prev) => ({
                    ...prev,
                    fontSize: clampNum(Number(e.target.value), 8, 13, 9),
                  }))
                }
                className={`${ribbonInputCls} w-14 font-mono text-center`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Garis</span>
              <select
                value={dsa.borderStyle}
                onChange={(e) =>
                  updateDsa((prev) => ({
                    ...prev,
                    borderStyle: e.target.value as ExcelBorderStyle,
                  }))
                }
                className={`${ribbonInputCls} w-24`}
              >
                <option value="thin">Tipis</option>
                <option value="dotted">Titik-titik</option>
                <option value="medium">Tebal</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Tinggi</span>
              <input
                type="number"
                min={14}
                max={34}
                value={dsa.rowHeight}
                onChange={(e) =>
                  updateDsa((prev) => ({
                    ...prev,
                    rowHeight: clampNum(Number(e.target.value), 14, 34, 17),
                  }))
                }
                className={`${ribbonInputCls} w-14 font-mono text-center`}
              />
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer select-none pl-1 border-l border-slate-200">
              <input
                type="checkbox"
                checked={dsa.showGridLines}
                onChange={(e) =>
                  updateDsa((prev) => ({ ...prev, showGridLines: e.target.checked }))
                }
                className="accent-teal-700 cursor-pointer"
              />
              <span>Grid</span>
            </label>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">File</span>
              <input
                type="text"
                maxLength={40}
                value={wr.fileNamePrefix}
                onChange={(e) => updateWr({ fileNamePrefix: e.target.value })}
                className={`${ribbonInputCls} w-36 font-mono`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Huruf</span>
              <select
                value={wr.fontName}
                onChange={(e) => updateWr({ fontName: e.target.value as ExcelFontName })}
                className={`${ribbonInputCls} w-24`}
              >
                <option value="Calibri">Calibri</option>
                <option value="Arial">Arial</option>
                <option value="Tahoma">Tahoma</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Ukuran</span>
              <input
                type="number"
                min={8}
                max={13}
                value={wr.fontSize}
                onChange={(e) =>
                  updateWr({ fontSize: clampNum(Number(e.target.value), 8, 13, 10) })
                }
                className={`${ribbonInputCls} w-14 font-mono text-center`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Garis</span>
              <select
                value={wr.borderStyle}
                onChange={(e) => updateWr({ borderStyle: e.target.value as ExcelBorderStyle })}
                className={`${ribbonInputCls} w-24`}
              >
                <option value="dotted">Titik-titik</option>
                <option value="thin">Tipis</option>
                <option value="medium">Tebal</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Tinggi</span>
              <input
                type="number"
                min={14}
                max={34}
                value={wr.rowHeight}
                onChange={(e) =>
                  updateWr({ rowHeight: clampNum(Number(e.target.value), 14, 34, 18) })
                }
                className={`${ribbonInputCls} w-14 font-mono text-center`}
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">Desimal</span>
              <select
                value={wr.numberDecimals}
                onChange={(e) =>
                  updateWr({ numberDecimals: Number(e.target.value) as 0 | 2 | 3 })
                }
                className={`${ribbonInputCls} w-20`}
              >
                <option value={0}>0</option>
                <option value={2}>0,00</option>
                <option value={3}>0,000</option>
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-1 border-l border-slate-200">
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={wr.showGridLines}
                  onChange={(e) => updateWr({ showGridLines: e.target.checked })}
                  className="accent-teal-700 cursor-pointer"
                />
                <span>Grid</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={wr.showRightTable}
                  onChange={(e) => updateWr({ showRightTable: e.target.checked })}
                  className="accent-teal-700 cursor-pointer"
                />
                <span>Tabel Kanan</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={wr.showMonthlyTotal}
                  onChange={(e) => updateWr({ showMonthlyTotal: e.target.checked })}
                  className="accent-teal-700 cursor-pointer"
                />
                <span>Total Bulanan</span>
              </label>
            </div>
          </div>
        )}

        {/* Expandable Color Swatch Strip */}
        {showColors && (
          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-2">
            {target === 'monitoring' ? (
              MON_COLOR_FIELDS.map((cf) => (
                <label
                  key={cf.key}
                  className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-md hover:border-slate-400 cursor-pointer"
                >
                  <input
                    type="color"
                    aria-label={cf.label}
                    value={mon.colors[cf.key]}
                    onChange={(e) => updateMonColor(cf.key, e.target.value)}
                    className="w-5 h-5 rounded border border-slate-300 p-0 cursor-pointer bg-white"
                  />
                  <span className="text-[11px] font-medium text-slate-700">{cf.label}</span>
                </label>
              ))
            ) : target === 'persentase' ? (
              <>
                <label className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-md hover:border-slate-400 cursor-pointer">
                  <input
                    type="color"
                    aria-label="Warna header tabel Persentase"
                    value={pct.headerColor}
                    onChange={(e) =>
                      updatePct((prev) => ({
                        ...prev,
                        headerColor: safeHex(e.target.value, prev.headerColor),
                      }))
                    }
                    className="w-5 h-5 rounded border border-slate-300 p-0 cursor-pointer bg-white"
                  />
                  <span className="text-[11px] font-medium text-slate-700">Header Tabel</span>
                </label>
                <label className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-md hover:border-slate-400 cursor-pointer">
                  <input
                    type="color"
                    aria-label="Warna baris tanggal Persentase"
                    value={pct.dateColor}
                    onChange={(e) =>
                      updatePct((prev) => ({
                        ...prev,
                        dateColor: safeHex(e.target.value, prev.dateColor),
                      }))
                    }
                    className="w-5 h-5 rounded border border-slate-300 p-0 cursor-pointer bg-white"
                  />
                  <span className="text-[11px] font-medium text-slate-700">Baris Tanggal</span>
                </label>
              </>
            ) : target === 'dsa' ? (
              <>
                {([
                  { key: 'headerYellow', label: 'S1 Kuning Muda' },
                  { key: 'accentOrange', label: 'S1 Oranye Produk' },
                  { key: 'weekAmber', label: 'S1 Weekend (Sabtu/Minggu)' },
                  { key: 'dateGreen', label: 'S1 Tanggal Hijau' },
                  { key: 'totalBlue', label: 'S1 Week & TTL (Navy)' },
                  { key: 'targetTeal', label: 'S2 Header Toska' },
                  { key: 'targetOlive', label: 'S2 Kolom V/X' },
                  { key: 'weekendYellow', label: 'S2 Weekend / S3 Kuning' },
                  { key: 'summaryMint', label: 'S3 Banner Mint' },
                  { key: 'settlementRed', label: 'S3 Banner Merah' },
                  { key: 'summaryGold', label: 'S3 Emas Bank' },
                  { key: 'deliveryGreen', label: 'S3 Hijau Online' },
                ] as { key: keyof ExcelExportSettings['dsa']['colors']; label: string }[]).map(
                  (cf) => (
                    <label
                      key={cf.key}
                      className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-md hover:border-slate-400 cursor-pointer"
                    >
                      <input
                        type="color"
                        aria-label={cf.label}
                        value={safeHex(dsa.colors[cf.key], '#FFFF99')}
                        onChange={(e) =>
                          updateDsa((prev) => ({
                            ...prev,
                            colors: {
                              ...prev.colors,
                              [cf.key]: safeHex(e.target.value, prev.colors[cf.key]),
                            },
                          }))
                        }
                        className="w-5 h-5 rounded border border-slate-300 p-0 cursor-pointer bg-white"
                      />
                      <span className="text-[11px] font-medium text-slate-700">{cf.label}</span>
                    </label>
                  )
                )}
              </>
            ) : (
              <>
                <label className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-md hover:border-slate-400 cursor-pointer">
                  <input
                    type="color"
                    aria-label="Warna header dan subtotal minggu"
                    value={wr.headerColor}
                    onChange={(e) => updateWr({ headerColor: safeHex(e.target.value, wr.headerColor) })}
                    className="w-5 h-5 rounded border border-slate-300 p-0 cursor-pointer bg-white"
                  />
                  <span className="text-[11px] font-medium text-slate-700">Header &amp; Minggu</span>
                </label>
                <label className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-md hover:border-slate-400 cursor-pointer">
                  <input
                    type="color"
                    aria-label="Warna latar Total bulanan"
                    value={wr.totalColor}
                    onChange={(e) => updateWr({ totalColor: safeHex(e.target.value, wr.totalColor) })}
                    className="w-5 h-5 rounded border border-slate-300 p-0 cursor-pointer bg-white"
                  />
                  <span className="text-[11px] font-medium text-slate-700">Latar Total</span>
                </label>
                <label className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-md hover:border-slate-400 cursor-pointer">
                  <input
                    type="color"
                    aria-label="Warna teks Total bulanan"
                    value={wr.totalTextColor}
                    onChange={(e) =>
                      updateWr({ totalTextColor: safeHex(e.target.value, wr.totalTextColor) })
                    }
                    className="w-5 h-5 rounded border border-slate-300 p-0 cursor-pointer bg-white"
                  />
                  <span className="text-[11px] font-medium text-slate-700">Teks Total</span>
                </label>
              </>
            )}
          </div>
        )}
      </div>

      {/* Live Excel Frame */}
      <div className="border border-slate-300 rounded-lg overflow-hidden bg-white shadow-xs">
        {/* Mini Formula / Status Strip */}
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-100 border-b border-slate-300 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-serif italic font-bold text-slate-500 px-1.5 border-r border-slate-300">
              fx
            </span>
            <span className="text-slate-600 truncate">
              {resizingLabel
                ? `Lebar kolom ${resizingLabel}`
                : activeCellInfo ||
                  'Klik teks di dalam tabel untuk edit nama. Seret garis kanan huruf kolom atau ubah angka lebarnya.'}
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-500 shrink-0 hidden sm:inline">
            {target === 'monitoring'
              ? `${mon.fileNamePrefix || 'MONITORING-PRODUKSI'}-${outletDisplay}-YYYY-MM.xlsx`
              : target === 'persentase'
                ? `${pct.fileNamePrefix || 'PERSENTASE'}-${outletDisplay}-YYYY-MM.xlsx`
                : target === 'dsa'
                  ? `${dsa.fileNamePrefix || 'MONTHLY-REPORT-OPERATIONAL'}-${outletDisplay}-YYYY-MM.xlsx`
                  : `${wr.fileNamePrefix || 'WASTE-RERUN'}-${outletDisplay}-YYYY-MM.xlsx`}
          </span>
        </div>

        {/* Scrollable Spreadsheet Grid */}
        {target === 'monitoring' ? (
          <div className="overflow-x-auto bg-white">
            <table
              className={`xls-mon-table w-max border-collapse table-fixed ${
                mon.showGridLines ? 'bg-white' : ''
              }`}
            >
              <thead>
                {/* Excel Column Letters & Width Controls */}
                <tr className="bg-slate-200/90 text-slate-700 select-none">
                  <th className="sticky left-0 z-30 w-9 min-w-[36px] max-w-[36px] bg-slate-200 border-r border-b border-slate-400 text-[10px] text-slate-400 font-normal">
                    ◢
                  </th>
                  {Array.from({ length: 78 }, (_, idx) => {
                    const col1 = idx + 1;
                    const letter = colIndexToLetter(col1);
                    const effW = getEffectiveMonColWidth(mon, col1);
                    const isGap = col1 === 11 || col1 === 45;
                    const isOverridden = mon.colWidths?.[col1] !== undefined;
                    return (
                      <th
                        key={`mltr-${col1}`}
                        className={`xls-mc-${col1} relative border-r border-b border-slate-400 p-0 font-semibold text-center ${
                          col1 === 1
                            ? 'sticky left-9 z-30 bg-slate-200'
                            : isGap
                              ? 'bg-slate-300/70'
                              : isOverridden
                                ? 'bg-teal-100/90'
                                : 'bg-slate-100'
                        }`}
                      >
                        <div className="flex flex-col items-center justify-center py-0.5 pr-1 leading-none">
                          <span className="text-[10px] text-slate-700">{letter}</span>
                          <input
                            type="number"
                            min={2.5}
                            max={50}
                            step={0.5}
                            aria-label={`Lebar kolom ${letter}`}
                            title={`Lebar kolom ${letter} (satuan Excel)`}
                            value={effW}
                            onFocus={() => setActiveCellInfo(`Lebar kolom ${letter} = ${effW}`)}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v) && v >= 2.5) {
                                updateMonColWidth(col1, v);
                              }
                            }}
                            className="w-full max-w-[44px] h-4 mt-0.5 text-[9px] font-mono font-normal text-center text-slate-600 bg-transparent hover:bg-white/80 focus:bg-white focus:text-black rounded-[2px] border border-transparent focus:border-teal-700 focus-visible:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                        </div>
                        <div
                          onPointerDown={(e) => startResize(e, 'mon', col1, effW)}
                          title={`Seret untuk ubah lebar kolom ${letter}`}
                          className="w-2 absolute top-0 right-0 bottom-0 cursor-col-resize hover:bg-teal-600/70 active:bg-teal-700 transition-colors"
                        />
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody>
                {/* Row 1: Title Row */}
                {mon.showTitleRow && (
                  <tr className="xls-mon-hdr-top">
                    <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                      1
                    </td>
                    <td
                      colSpan={44}
                      className={`xls-mon-title font-bold text-center p-0.5 ${
                        mon.showGridLines ? 'border-b border-r border-slate-200' : ''
                      }`}
                    >
                      <input
                        type="text"
                        maxLength={100}
                        aria-label="Judul Utama Excel"
                        value={mon.titleText}
                        onFocus={() => setActiveCellInfo('A1:AR1 — Judul Utama')}
                        onChange={(e) => updateMon({ titleText: e.target.value })}
                        className={`${cellInputLight} font-bold`}
                      />
                    </td>
                    <td
                      colSpan={34}
                      className={mon.showGridLines ? 'border-b border-slate-200 bg-white' : 'bg-white'}
                    />
                  </tr>
                )}

                {/* Row 2: Blank spacer */}
                {mon.showTitleRow && (
                  <tr className="h-3">
                    <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[9px] text-slate-400">
                      2
                    </td>
                    <td
                      colSpan={78}
                      className={mon.showGridLines ? 'border-b border-slate-200' : ''}
                    />
                  </tr>
                )}

                {/* rTop: BULAN & Top Banners */}
                <tr className="xls-mon-hdr-top">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                    {mon.showTitleRow ? 3 : 1}
                  </td>
                  <td
                    className={`xls-mc-1 sticky left-9 z-20 bg-white font-bold px-1 ${
                      mon.showGridLines ? 'border-r border-b border-slate-200' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        maxLength={20}
                        aria-label="Awalan Bulan"
                        value={mon.bulanPrefix}
                        onFocus={() => setActiveCellInfo('A3 — Awalan Bulan')}
                        onChange={(e) => updateMon({ bulanPrefix: e.target.value })}
                        className={`${cellInputLeft} w-16 font-bold`}
                      />
                      <span className="truncate text-slate-500 font-semibold">DESEMBER</span>
                    </div>
                  </td>
                  <td colSpan={9} className="xls-c-orange xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={80}
                      aria-label="Banner Produksi"
                      value={ml.bannerProduksi}
                      onFocus={() => setActiveCellInfo('B3:J3 — Banner Produksi')}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({
                          ...prev,
                          bannerProduksi: e.target.value,
                        }))
                      }
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'} />
                  <td colSpan={9} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={60}
                      aria-label="Banner Perhitungan Hasil Jadi"
                      value={ml.bannerHasilJadi}
                      onFocus={() => setActiveCellInfo('L3:T3 — Banner Hasil Jadi')}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({
                          ...prev,
                          bannerHasilJadi: e.target.value,
                        }))
                      }
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'} />
                  <td colSpan={6} className="xls-c-orange xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Banner Wajib Diisi 1"
                      value={ml.bannerWajib1}
                      onFocus={() => setActiveCellInfo('X3:AC3 — Banner Wajib Diisi')}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({
                          ...prev,
                          bannerWajib1: e.target.value,
                        }))
                      }
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'} />
                  <td colSpan={3} className="xls-c-orange xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Banner Wajib Diisi 2"
                      value={ml.bannerWajib2}
                      onFocus={() => setActiveCellInfo('AG3:AI3 — Banner Wajib Diisi')}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({
                          ...prev,
                          bannerWajib2: e.target.value,
                        }))
                      }
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={6} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Banner Selisih"
                      value={ml.bannerSelisih}
                      onFocus={() => setActiveCellInfo('AJ3:AO3 — Banner Selisih')}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({
                          ...prev,
                          bannerSelisih: e.target.value,
                        }))
                      }
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={16} className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'} />
                  <td colSpan={21} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={60}
                      aria-label="Banner Penggunaan Bahan Baku"
                      value={ml.bannerBahanBaku}
                      onFocus={() => setActiveCellInfo('BF3:BZ3 — Banner Bahan Baku')}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({
                          ...prev,
                          bannerBahanBaku: e.target.value,
                        }))
                      }
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                </tr>

                {/* rGroup: STORE & Group Headers */}
                <tr className="xls-mon-hdr-grp">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                    {mon.showTitleRow ? 4 : 2}
                  </td>
                  <td
                    className={`xls-mc-1 sticky left-9 z-20 bg-white font-bold px-1 ${
                      mon.showGridLines ? 'border-r border-b border-slate-200' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        maxLength={20}
                        aria-label="Awalan Store"
                        value={mon.storePrefix}
                        onFocus={() => setActiveCellInfo('A4 — Awalan Store')}
                        onChange={(e) => updateMon({ storePrefix: e.target.value })}
                        className={`${cellInputLeft} w-14 font-bold`}
                      />
                      <span className="truncate text-slate-500 font-semibold">
                        {outletDisplay}
                      </span>
                    </div>
                  </td>
                  {block1Triplets.map((grp) => (
                    <td
                      key={`mg-${grp.key}`}
                      colSpan={3}
                      className="bg-white xls-mon-bdr font-bold p-0.5 text-center align-middle"
                    >
                      <input
                        type="text"
                        maxLength={45}
                        aria-label={`Header ${grp.key}`}
                        value={grp.label}
                        onFocus={() => setActiveCellInfo(`Header Grup: ${grp.label}`)}
                        onChange={(e) => updateGroupLabel(grp.key, e.target.value)}
                        className={`${cellInputLight} font-bold`}
                      />
                    </td>
                  ))}
                  <td className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'} />
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={45}
                      aria-label="Header transferInGram"
                      value={ml.groups.transferInGram}
                      onFocus={() => setActiveCellInfo('L4:N4 — TRANSFER IN')}
                      onChange={(e) => updateGroupLabel('transferInGram', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={45}
                      aria-label="Header produksiFisik"
                      value={ml.groups.produksiFisik}
                      onFocus={() => setActiveCellInfo('O4:Q4 — PRODUKSI SESUAI FISIK')}
                      onChange={(e) => updateGroupLabel('produksiFisik', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={45}
                      aria-label="Header perhitunganSistem"
                      value={ml.groups.perhitunganSistem}
                      onFocus={() => setActiveCellInfo('R4:T4 — PERHITUNGAN SISTEM')}
                      onChange={(e) => updateGroupLabel('perhitunganSistem', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={45}
                      aria-label="Header penjualan"
                      value={ml.groups.penjualan}
                      onFocus={() => setActiveCellInfo('U4:W4 — penjualan')}
                      onChange={(e) => updateGroupLabel('penjualan', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={2} className="xls-c-black xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Header stockAktualBs"
                      value={ml.groups.stockAktualBs}
                      onFocus={() => setActiveCellInfo('X4:Y4 — Stock Aktual BS')}
                      onChange={(e) => updateGroupLabel('stockAktualBs', e.target.value)}
                      className={`${cellInputDark} font-bold`}
                    />
                  </td>
                  <td colSpan={2} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Header stockAktualWz"
                      value={ml.groups.stockAktualWz}
                      onFocus={() => setActiveCellInfo('Z4:AA4 — stock Aktual WZ/WS')}
                      onChange={(e) => updateGroupLabel('stockAktualWz', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={2} className="xls-c-pink xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Header stockAktualOther"
                      value={ml.groups.stockAktualOther}
                      onFocus={() => setActiveCellInfo('AB4:AC4 — stock Aktual PINK')}
                      onChange={(e) => updateGroupLabel('stockAktualOther', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={50}
                      aria-label="Header totalStock"
                      value={ml.groups.totalStock}
                      onFocus={() => setActiveCellInfo('AD4:AF4 — TOTAL STOCK')}
                      onChange={(e) => updateGroupLabel('totalStock', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={45}
                      aria-label="Header rerunQty"
                      value={ml.groups.rerunQty}
                      onFocus={() => setActiveCellInfo('AG4:AI4 — OUT RERUN')}
                      onChange={(e) => updateGroupLabel('rerunQty', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={45}
                      aria-label="Header selisihPenjualan"
                      value={ml.groups.selisihPenjualan}
                      onFocus={() => setActiveCellInfo('AJ4:AL4 — SELISIH PENJUALAN')}
                      onChange={(e) => updateGroupLabel('selisihPenjualan', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={45}
                      aria-label="Header aktualVsSistemQty"
                      value={ml.groups.aktualVsSistemQty}
                      onFocus={() => setActiveCellInfo('AM4:AO4 — AKTUAL VS SISTEM')}
                      onChange={(e) => updateGroupLabel('aktualVsSistemQty', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={50}
                      aria-label="Header konversiBotol"
                      value={ml.groups.konversiBotol}
                      onFocus={() => setActiveCellInfo('AP4:AR4 — KONVERSI BOTOL')}
                      onChange={(e) => updateGroupLabel('konversiBotol', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'} />
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={45}
                      aria-label="Header aktualVsSistemPct"
                      value={ml.groups.aktualVsSistemPct}
                      onFocus={() => setActiveCellInfo('AT4:AV4 — % aktul vs sistem')}
                      onChange={(e) => updateGroupLabel('aktualVsSistemPct', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={6} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={45}
                      aria-label="Header totalVsUsage"
                      value={ml.groups.totalVsUsage}
                      onFocus={() => setActiveCellInfo('AW4:BB4 — TOTAL VS USAGE')}
                      onChange={(e) => updateGroupLabel('totalVsUsage', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  <td colSpan={3} className="bg-white xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={45}
                      aria-label="Header variance"
                      value={ml.groups.variance}
                      onFocus={() => setActiveCellInfo('BC4:BE4 — variance')}
                      onChange={(e) => updateGroupLabel('variance', e.target.value)}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  {MONITORING_RAW_MATERIALS.map((rm) => {
                    const isDark = rm.headerTone === 'black';
                    const cls = isDark
                      ? 'xls-c-black'
                      : rm.headerTone === 'pink'
                        ? 'xls-c-pink'
                        : 'bg-white text-black';
                    return (
                      <td
                        key={`mrm-${rm.key}`}
                        colSpan={3}
                        className={`${cls} xls-mon-bdr font-bold p-0.5 text-center`}
                      >
                        <input
                          type="text"
                          maxLength={45}
                          aria-label={`Header bahan baku ${rm.label}`}
                          value={ml.rawMaterials[rm.key]}
                          onFocus={() => setActiveCellInfo(`Bahan Baku: ${ml.rawMaterials[rm.key]}`)}
                          onChange={(e) => updateRawMaterialLabel(rm.key, e.target.value)}
                          className={`${isDark ? cellInputDark : cellInputLight} font-bold`}
                        />
                      </td>
                    );
                  })}
                </tr>

                {/* rSub: Hari/Tgl + Subheaders */}
                <tr className="xls-mon-hdr-sub">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                    {mon.showTitleRow ? 5 : 3}
                  </td>
                  <td
                    rowSpan={2}
                    className="xls-mc-1 sticky left-9 z-20 bg-white xls-mon-bdr font-bold text-center align-middle p-1"
                  >
                    <input
                      type="text"
                      maxLength={25}
                      aria-label="Header Kolom Tanggal"
                      value={mon.hariTglHeader}
                      onFocus={() => setActiveCellInfo('A5:A6 — Header Kolom Tanggal')}
                      onChange={(e) => updateMon({ hariTglHeader: e.target.value })}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  {renderMonTripletSub('batch', false)}
                  {renderMonTripletSub('tinbtl', false)}
                  {renderMonTripletSub('toutbtl', false)}
                  <td rowSpan={2} className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'} />
                  {renderMonTripletSub('tingr', false)}
                  <td colSpan={3} className="xls-c-orange xls-mon-bdr font-bold p-0.5 text-center">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Banner satuan GR"
                      value={ml.bannerSatuanGr}
                      onFocus={() => setActiveCellInfo('O5:Q5 — Satuan GR')}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({
                          ...prev,
                          bannerSatuanGr: e.target.value,
                        }))
                      }
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  {renderMonTripletSub('sistem', false)}
                  {renderMonTripletSub('sales', false)}
                  {(['bs', 'wz', 'other'] as const).map((k) => (
                    <React.Fragment key={`mstksub-${k}`}>
                      <td className="bg-white xls-mon-bdr font-bold p-0 text-center">
                        <input
                          type="text"
                          maxLength={15}
                          aria-label={`Subheader BTL ${k}`}
                          value={ml.subBtl}
                          onFocus={() => setActiveCellInfo('Subheader BTL')}
                          onChange={(e) =>
                            onUpdateMonitoringLabels((prev) => ({
                              ...prev,
                              subBtl: e.target.value,
                            }))
                          }
                          className={cellInputLight}
                        />
                      </td>
                      <td className="bg-white xls-mon-bdr font-bold p-0 text-center">
                        <input
                          type="text"
                          maxLength={15}
                          aria-label={`Subheader GRAM ${k}`}
                          value={ml.subGram}
                          onFocus={() => setActiveCellInfo('Subheader GRAM')}
                          onChange={(e) =>
                            onUpdateMonitoringLabels((prev) => ({
                              ...prev,
                              subGram: e.target.value,
                            }))
                          }
                          className={cellInputLight}
                        />
                      </td>
                    </React.Fragment>
                  ))}
                  {renderMonTripletSub('totstk', true)}
                  {renderMonTripletSub('rerun', false)}
                  {renderMonTripletSub('selisih', false)}
                  {renderMonTripletSub('aktvssis', false)}
                  {renderMonTripletSub('konvbtl', true)}
                  <td rowSpan={2} className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'} />
                  {renderMonTripletSub('aktvssispct', false)}
                  {[
                    { field: 'variantBs' as const, dark: true },
                    { field: null, dark: false },
                    { field: 'variantWz' as const, dark: false },
                    { field: null, dark: false },
                    { field: 'variantOther' as const, dark: false },
                    { field: null, dark: false },
                  ].map((u, idx) => (
                    <td
                      key={`musage-${idx}`}
                      rowSpan={2}
                      className={`xls-mon-bdr font-bold p-0 text-center align-middle ${
                        u.dark ? 'xls-c-black' : 'bg-white text-black'
                      }`}
                    >
                      {u.field ? (
                        <input
                          type="text"
                          maxLength={20}
                          aria-label={`Subheader usage ${u.field}`}
                          value={ml[u.field]}
                          onFocus={() => setActiveCellInfo(`Subheader TOTAL VS USAGE`)}
                          onChange={(e) => {
                            const f = u.field!;
                            onUpdateMonitoringLabels((prev) => ({
                              ...prev,
                              [f]: e.target.value,
                            }));
                          }}
                          className={u.dark ? cellInputDark : cellInputLight}
                        />
                      ) : (
                        '%'
                      )}
                    </td>
                  ))}
                  {renderMonTripletSub('var', false)}
                  {MONITORING_RAW_MATERIALS.map((rm) => (
                    <React.Fragment key={`mrmsub-${rm.key}`}>
                      <td className="xls-c-yellow-soft xls-mon-bdr font-bold p-0 text-center">
                        <input
                          type="text"
                          maxLength={15}
                          aria-label={`Subheader Stock ${rm.key}`}
                          value={ml.subStock}
                          onFocus={() => setActiveCellInfo('Subheader Stock')}
                          onChange={(e) =>
                            onUpdateMonitoringLabels((prev) => ({
                              ...prev,
                              subStock: e.target.value,
                            }))
                          }
                          className={cellInputLight}
                        />
                      </td>
                      <td
                        rowSpan={2}
                        className="bg-white xls-mon-bdr font-bold p-0 text-center align-middle"
                      >
                        <input
                          type="text"
                          maxLength={15}
                          aria-label={`Subheader Masuk ${rm.key}`}
                          value={ml.subMasuk}
                          onFocus={() => setActiveCellInfo('Subheader Masuk')}
                          onChange={(e) =>
                            onUpdateMonitoringLabels((prev) => ({
                              ...prev,
                              subMasuk: e.target.value,
                            }))
                          }
                          className={cellInputLight}
                        />
                      </td>
                      <td
                        rowSpan={2}
                        className="bg-white xls-mon-bdr font-bold p-0 text-center align-middle"
                      >
                        <input
                          type="text"
                          maxLength={15}
                          aria-label={`Subheader Terpakai ${rm.key}`}
                          value={ml.subTerpakai}
                          onFocus={() => setActiveCellInfo('Subheader Terpakai')}
                          onChange={(e) =>
                            onUpdateMonitoringLabels((prev) => ({
                              ...prev,
                              subTerpakai: e.target.value,
                            }))
                          }
                          className={cellInputLight}
                        />
                      </td>
                    </React.Fragment>
                  ))}
                </tr>

                {/* rExtra */}
                <tr className="xls-mon-row">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                    {mon.showTitleRow ? 6 : 4}
                  </td>
                  {/* Produksi Fisik variant row */}
                  <td className="xls-c-black xls-mon-bdr font-bold text-center">{vLabels.bs}</td>
                  <td className="bg-white xls-mon-bdr font-bold text-center">{vLabels.wz}</td>
                  <td className="bg-white xls-mon-bdr font-bold text-center">{vLabels.other}</td>
                  {/* Stock Aktual 6 red cells */}
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <td key={`mred-stk-${i}`} className="xls-c-red xls-mon-bdr" />
                  ))}
                  {/* Total Stock 3 red cells with 0 */}
                  {[0, 1, 2].map((i) => (
                    <td key={`mred-tot-${i}`} className="xls-c-red xls-mon-bdr font-bold text-right px-1">
                      0
                    </td>
                  ))}
                  {/* Konversi Botol 3 white cells with 0.00 */}
                  {[0, 1, 2].map((i) => (
                    <td key={`mkonv-${i}`} className="bg-white xls-mon-bdr font-bold text-right px-1">
                      0.00
                    </td>
                  ))}
                  {/* Raw Materials Stock red cells */}
                  {MONITORING_RAW_MATERIALS.map((rm) => (
                    <td key={`mred-rm-${rm.key}`} className="xls-c-red xls-mon-bdr" />
                  ))}
                </tr>

                {/* Sample Day Rows */}
                {SAMPLE_DAYS_MON.map((day, dIdx) => (
                  <tr key={day.label} className="xls-mon-row">
                    <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                      {(mon.showTitleRow ? 7 : 5) + dIdx}
                    </td>
                    <td className="xls-mc-1 sticky left-9 z-20 bg-white xls-mon-bdr font-bold px-1.5 text-left truncate">
                      {day.label}
                    </td>
                    {/* 2..10 */}
                    {Array.from({ length: 9 }, (_, i) => (
                      <td key={`d1-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                        0
                      </td>
                    ))}
                    <td className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'} />
                    {/* 12..14 */}
                    {[0, 1, 2].map((i) => (
                      <td key={`d2-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                        0
                      </td>
                    ))}
                    {/* 15..17 Produksi Fisik */}
                    {[0, 1, 2].map((i) => (
                      <td key={`dfis-${i}`} className="xls-c-cyan xls-mon-bdr text-right px-1">
                        0
                      </td>
                    ))}
                    {/* 18..20 Sistem */}
                    {[0, 1, 2].map((i) => (
                      <td key={`dsis-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                        0
                      </td>
                    ))}
                    {/* 21..23 Penjualan */}
                    {[0, 1, 2].map((i) => (
                      <td key={`dsal-${i}`} className="xls-c-green xls-mon-bdr text-right px-1">
                        0
                      </td>
                    ))}
                    {/* 24..25 Stock BS Grey */}
                    {[0, 1].map((i) => (
                      <td key={`dbs-${i}`} className="xls-c-grey-bs xls-mon-bdr text-right px-1">
                        0
                      </td>
                    ))}
                    {/* 26..29 Stock WZ/Other White */}
                    {[0, 1, 2, 3].map((i) => (
                      <td key={`dwz-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                        0
                      </td>
                    ))}
                    {/* 30..32 Total Stock Yellow */}
                    {[0, 1, 2].map((i) => (
                      <td key={`dtot-${i}`} className="xls-c-yellow xls-mon-bdr text-right px-1">
                        0
                      </td>
                    ))}
                    {/* 33..41 */}
                    {Array.from({ length: 9 }, (_, i) => (
                      <td key={`d3-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                        0
                      </td>
                    ))}
                    {/* 42..44 Konversi Botol */}
                    {[0, 1, 2].map((i) => (
                      <td key={`dkb-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                        0.00
                      </td>
                    ))}
                    <td className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'} />
                    {/* 46..48 % aktul vs sistem */}
                    {[0, 1, 2].map((i) => (
                      <td key={`dpct-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                        0.0%
                      </td>
                    ))}
                    {/* 49..54 usage */}
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <td key={`du-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                        {i % 2 === 1 ? '0%' : '0'}
                      </td>
                    ))}
                    {/* 55..57 variance + 58..78 raw materials */}
                    {Array.from({ length: 24 }, (_, i) => (
                      <td key={`drm-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                        0
                      </td>
                    ))}
                  </tr>
                ))}

                {/* Total Row */}
                {mon.showTotalRow && (
                  <tr className="xls-mon-row font-bold">
                    <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500 font-normal">
                      {mon.showTitleRow ? 9 : 7}
                    </td>
                    <td className="xls-mc-1 sticky left-9 z-20 bg-white xls-mon-bdr px-0.5 text-left">
                      <input
                        type="text"
                        maxLength={25}
                        aria-label="Label Baris Total Atas"
                        value={mon.totalRowLabel}
                        onFocus={() => setActiveCellInfo('Label Baris Total')}
                        onChange={(e) => updateMon({ totalRowLabel: e.target.value })}
                        className={`${cellInputLeft} font-bold`}
                      />
                    </td>
                    {Array.from({ length: 77 }, (_, idx) => {
                      const col = idx + 2;
                      if (col === 11 || col === 45) {
                        return (
                          <td
                            key={`mtot-${col}`}
                            className={mon.showGridLines ? 'border-r border-b border-slate-200 bg-white' : 'bg-white'}
                          />
                        );
                      }
                      const txt =
                        col >= 42 && col <= 44
                          ? '0.00'
                          : col >= 46 && col <= 48
                            ? '0.0%'
                            : col === 50 || col === 52 || col === 54
                              ? '0%'
                              : '0';
                      return (
                        <td
                          key={`mtot-${col}`}
                          className={`${getMonTotalCls(col)} xls-mon-bdr text-right px-1`}
                        >
                          {txt}
                        </td>
                      );
                    })}
                  </tr>
                )}

                {/* % Out Rerun Row */}
                {mon.showRerunPctRow && mon.showTotalRow && (
                  <tr className="xls-mon-row font-bold">
                    <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500 font-normal">
                      {mon.showTitleRow ? 10 : 8}
                    </td>
                    <td className="xls-mc-1 sticky left-9 z-20 bg-white border-r border-b border-slate-200 text-[9px] text-slate-400 px-1 italic font-normal">
                      % Out Rerun
                    </td>
                    <td colSpan={31} className={mon.showGridLines ? 'border-b border-slate-200 bg-white' : 'bg-white'} />
                    {[0, 1, 2].map((i) => (
                      <td key={`mrpct-${i}`} className="xls-c-cyan xls-mon-bdr text-right px-1">
                        0%
                      </td>
                    ))}
                    <td colSpan={43} className={mon.showGridLines ? 'border-b border-slate-200 bg-white' : 'bg-white'} />
                  </tr>
                )}

                {/* Bottom Menu Section */}
                {mon.showMenuSection && (
                  <>
                    <tr className="h-3">
                      <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300" />
                      <td colSpan={78} className={mon.showGridLines ? 'border-b border-slate-200' : ''} />
                    </tr>
                    <tr className="xls-mon-row font-bold">
                      <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500 font-normal">
                        M1
                      </td>
                      <td className="xls-mc-1 sticky left-9 z-20 bg-white xls-mon-bdr p-0.5 text-center">
                        <input
                          type="text"
                          maxLength={25}
                          aria-label="Judul Menu Bawah"
                          value={mon.menuTitle}
                          onFocus={() => setActiveCellInfo('Judul Tabel Menu Bawah')}
                          onChange={(e) => updateMon({ menuTitle: e.target.value })}
                          className={`${cellInputLight} font-bold`}
                        />
                      </td>
                      {SAMPLE_MENU_DAYS.map((day, dIdx) => (
                        <td
                          key={`mmd-${day}`}
                          colSpan={6}
                          className={`${
                            dIdx % 2 === 0 ? 'xls-c-green' : 'xls-c-grey-menu'
                          } xls-mon-bdr text-center`}
                        >
                          {day}
                        </td>
                      ))}
                      <td colSpan={35} className="bg-white" />
                    </tr>
                    <tr className="xls-mon-row font-bold">
                      <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500 font-normal">
                        M2
                      </td>
                      <td className="xls-mc-1 sticky left-9 z-20 bg-white xls-mon-bdr" />
                      {SAMPLE_MENU_DAYS.map((day) => (
                        <React.Fragment key={`mmds-${day}`}>
                          <td className="xls-c-black xls-mon-bdr text-center">{vLabels.bs}</td>
                          <td className="bg-white xls-mon-bdr text-center">{vLabels.wz}</td>
                          <td className="bg-white xls-mon-bdr text-center">{vLabels.other}</td>
                          <td className="xls-c-black xls-mon-bdr text-center">{vLabels.bs}</td>
                          <td className="bg-white xls-mon-bdr text-center">{vLabels.wz}</td>
                          <td className="bg-white xls-mon-bdr text-center">{vLabels.other}</td>
                        </React.Fragment>
                      ))}
                      <td colSpan={35} className="bg-white" />
                    </tr>
                    <tr className="xls-mon-row">
                      <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                        M3
                      </td>
                      <td className="xls-mc-1 sticky left-9 z-20 bg-white xls-mon-bdr font-bold px-1">
                        <input
                          type="text"
                          maxLength={40}
                          aria-label="Baris Ringkasan Smoothies"
                          value={mon.smoothiesRowLabel}
                          onFocus={() => setActiveCellInfo('Baris Ringkasan Smoothies')}
                          onChange={(e) => updateMon({ smoothiesRowLabel: e.target.value })}
                          className={`${cellInputLeft} font-bold`}
                        />
                      </td>
                      {Array.from({ length: 42 }, (_, i) => (
                        <td key={`msmr-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                          0
                        </td>
                      ))}
                      <td colSpan={35} className="bg-white" />
                    </tr>
                    <tr className="xls-mon-row">
                      <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                        M4
                      </td>
                      <td className="xls-mc-1 sticky left-9 z-20 bg-white xls-mon-bdr font-bold px-1">
                        <input
                          type="text"
                          maxLength={40}
                          aria-label="Baris Ringkasan Collagen"
                          value={mon.collagenRowLabel}
                          onFocus={() => setActiveCellInfo('Baris Ringkasan Collagen')}
                          onChange={(e) => updateMon({ collagenRowLabel: e.target.value })}
                          className={`${cellInputLeft} font-bold`}
                        />
                      </td>
                      {Array.from({ length: 42 }, (_, i) => (
                        <td key={`mclr-${i}`} className="bg-white xls-mon-bdr text-right px-1">
                          0
                        </td>
                      ))}
                      <td colSpan={35} className="bg-white" />
                    </tr>
                    <tr className="xls-mon-row font-bold">
                      <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500 font-normal">
                        M5
                      </td>
                      <td className="xls-mc-1 sticky left-9 z-20 xls-c-green xls-mon-bdr px-0.5">
                        <input
                          type="text"
                          maxLength={25}
                          aria-label="Label Total Menu Bawah"
                          value={mon.menuTotalLabel}
                          onFocus={() => setActiveCellInfo('Label Total Menu Bawah')}
                          onChange={(e) => updateMon({ menuTotalLabel: e.target.value })}
                          className={`${cellInputLeft} font-bold`}
                        />
                      </td>
                      {SAMPLE_MENU_DAYS.map((day, dIdx) => (
                        <React.Fragment key={`mmdtot-${day}`}>
                          <td className="bg-white xls-mon-bdr text-right px-1">0</td>
                          <td className="bg-white xls-mon-bdr text-right px-1">0</td>
                          <td className="bg-white xls-mon-bdr text-right px-1">0</td>
                          <td
                            className={`${
                              dIdx % 2 === 0 ? 'xls-c-green' : 'xls-c-grey-menu'
                            } xls-mon-bdr text-right px-1`}
                          >
                            0
                          </td>
                          <td
                            className={`${
                              dIdx % 2 === 0 ? 'xls-c-green' : 'xls-c-grey-menu'
                            } xls-mon-bdr text-right px-1`}
                          >
                            0
                          </td>
                          <td
                            className={`${
                              dIdx % 2 === 0 ? 'xls-c-green' : 'xls-c-grey-menu'
                            } xls-mon-bdr text-right px-1`}
                          >
                            0
                          </td>
                        </React.Fragment>
                      ))}
                      <td colSpan={35} className="bg-white" />
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        ) : target === 'waste_rerun' ? (
          <div className="overflow-x-auto bg-white">
            <table className="xls-wr-table w-max border-collapse table-fixed">
              <thead>
                <tr className="bg-slate-200/90 text-slate-700 select-none">
                  <th className="sticky left-0 z-30 w-9 min-w-[36px] max-w-[36px] bg-slate-200 border-r border-b border-slate-400 text-[10px] text-slate-400 font-normal">
                    ◢
                  </th>
                  {activeWrCols.map((letter) => {
                    const effW = getEffectiveWrColWidth(wr, letter);
                    const isSpacer = letter === 'F';
                    return (
                      <th
                        key={`wltr-${letter}`}
                        className={`xls-wc-${letter} relative border-r border-b border-slate-400 p-0 font-semibold text-center ${
                          isSpacer ? 'bg-slate-300/70' : 'bg-slate-100'
                        }`}
                      >
                        <div className="flex flex-col items-center justify-center py-0.5 pr-1 leading-none">
                          <span className="text-[10px] text-slate-700">{letter}</span>
                          <input
                            type="number"
                            min={2.5}
                            max={40}
                            step={0.5}
                            aria-label={`Lebar kolom ${letter}`}
                            title={`Lebar kolom ${letter} (satuan Excel)`}
                            value={effW}
                            onFocus={() => setActiveCellInfo(`Lebar kolom ${letter} = ${effW}`)}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v) && v >= 2.5) {
                                updateWrColWidth(letter, v);
                              }
                            }}
                            className="w-full max-w-[48px] h-4 mt-0.5 text-[9px] font-mono font-normal text-center text-slate-600 bg-transparent hover:bg-white/80 focus:bg-white focus:text-black rounded-[2px] border border-transparent focus:border-teal-700 focus-visible:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                        </div>
                        <div
                          onPointerDown={(e) => startResize(e, 'wr', letter, effW)}
                          title={`Seret untuk ubah lebar kolom ${letter}`}
                          className="w-2 absolute top-0 right-0 bottom-0 cursor-col-resize hover:bg-teal-600/70 active:bg-teal-700 transition-colors"
                        />
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody>
                {/* Row 1 spacer */}
                <tr className="h-2.5">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[9px] text-slate-400">
                    1
                  </td>
                  <td
                    colSpan={activeWrCols.length}
                    className={wr.showGridLines ? 'border-b border-slate-200' : ''}
                  />
                </tr>

                {/* Row 2: NAMA OUTLET */}
                <tr className="xls-wr-row">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                    2
                  </td>
                  <td
                    colSpan={2}
                    className={`font-bold italic text-right px-1 ${
                      wr.showGridLines ? 'border-r border-b border-slate-200' : ''
                    }`}
                  >
                    <input
                      type="text"
                      maxLength={30}
                      aria-label="Awalan Nama Outlet"
                      value={wr.outletPrefix}
                      onFocus={() => setActiveCellInfo('A2:B2 — Awalan Nama Outlet')}
                      onChange={(e) => updateWr({ outletPrefix: e.target.value })}
                      className={`${cellInputLight} text-right font-bold italic`}
                    />
                  </td>
                  <td
                    colSpan={3}
                    className={`font-bold italic text-left px-1.5 text-slate-700 ${
                      wr.showGridLines ? 'border-r border-b border-slate-200' : ''
                    }`}
                  >
                    {outletDisplay}
                  </td>
                  {wr.showRightTable && (
                    <td colSpan={6} className={wr.showGridLines ? 'border-b border-slate-200' : ''} />
                  )}
                </tr>

                {/* Row 3: PERIODE */}
                <tr className="xls-wr-row">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                    3
                  </td>
                  <td
                    colSpan={2}
                    className={`font-bold italic text-right px-1 ${
                      wr.showGridLines ? 'border-r border-b border-slate-200' : ''
                    }`}
                  >
                    <input
                      type="text"
                      maxLength={30}
                      aria-label="Awalan Periode"
                      value={wr.periodPrefix}
                      onFocus={() => setActiveCellInfo('A3:B3 — Awalan Periode')}
                      onChange={(e) => updateWr({ periodPrefix: e.target.value })}
                      className={`${cellInputLight} text-right font-bold italic`}
                    />
                  </td>
                  <td
                    colSpan={3}
                    className={`font-bold text-left px-1.5 text-slate-700 ${
                      wr.showGridLines ? 'border-r border-b border-slate-200' : ''
                    }`}
                  >
                    December 2026
                  </td>
                  {wr.showRightTable && (
                    <td colSpan={6} className={wr.showGridLines ? 'border-b border-slate-200' : ''} />
                  )}
                </tr>

                {/* Row 4 spacer */}
                <tr className="h-2.5">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[9px] text-slate-400">
                    4
                  </td>
                  <td
                    colSpan={activeWrCols.length}
                    className={wr.showGridLines ? 'border-b border-slate-200' : ''}
                  />
                </tr>

                {/* Row 5: Header Top */}
                <tr className="xls-wr-row">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                    5
                  </td>
                  <td rowSpan={2} className="xls-wr-hdr xls-wr-bdr text-center align-middle p-0.5">
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Header Kolom Tanggal"
                      value={wr.tglHeader}
                      onFocus={() => setActiveCellInfo('A5:A6 — Header Tanggal')}
                      onChange={(e) => updateWr({ tglHeader: e.target.value })}
                      className={cellInputLight}
                    />
                  </td>
                  <td rowSpan={2} className="xls-wr-hdr xls-wr-bdr text-center align-middle p-0.5">
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Header Kolom Hari"
                      value={wr.hariHeader}
                      onFocus={() => setActiveCellInfo('B5:B6 — Header Hari')}
                      onChange={(e) => updateWr({ hariHeader: e.target.value })}
                      className={cellInputLight}
                    />
                  </td>
                  <td colSpan={3} className="xls-wr-hdr xls-wr-bdr text-center font-bold p-0.5">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Judul Tabel Kiri Waste Rerun"
                      value={wr.leftTitle}
                      onFocus={() => setActiveCellInfo('C5:E5 — Judul Tabel Kiri')}
                      onChange={(e) => updateWr({ leftTitle: e.target.value })}
                      className={`${cellInputLight} font-bold`}
                    />
                  </td>
                  {wr.showRightTable && (
                    <>
                      <td
                        rowSpan={wr.showMonthlyTotal ? 11 : 10}
                        className="bg-white border-r border-slate-200"
                      />
                      <td rowSpan={2} className="xls-wr-hdr xls-wr-bdr text-center align-middle p-0.5">
                        <input
                          type="text"
                          maxLength={20}
                          aria-label="Header Kolom Tanggal Kanan"
                          value={wr.tglHeader}
                          onFocus={() => setActiveCellInfo('G5:G6 — Header Tanggal')}
                          onChange={(e) => updateWr({ tglHeader: e.target.value })}
                          className={cellInputLight}
                        />
                      </td>
                      <td rowSpan={2} className="xls-wr-hdr xls-wr-bdr text-center align-middle p-0.5">
                        <input
                          type="text"
                          maxLength={20}
                          aria-label="Header Kolom Hari Kanan"
                          value={wr.hariHeader}
                          onFocus={() => setActiveCellInfo('H5:H6 — Header Hari')}
                          onChange={(e) => updateWr({ hariHeader: e.target.value })}
                          className={cellInputLight}
                        />
                      </td>
                      <td colSpan={3} className="xls-wr-hdr xls-wr-bdr text-center font-bold p-0.5">
                        <input
                          type="text"
                          maxLength={40}
                          aria-label="Judul Tabel Kanan Waste Rerun"
                          value={wr.rightTitle}
                          onFocus={() => setActiveCellInfo('I5:K5 — Judul Tabel Kanan')}
                          onChange={(e) => updateWr({ rightTitle: e.target.value })}
                          className={`${cellInputLight} font-bold`}
                        />
                      </td>
                    </>
                  )}
                </tr>

                {/* Row 6: Variant Subheaders */}
                <tr className="xls-wr-row">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                    6
                  </td>
                  <td className="xls-wr-hdr xls-wr-bdr text-center p-0.5">
                    <input
                      type="text"
                      maxLength={25}
                      aria-label="Nama Kolom Varian 1"
                      value={wr.blackHeader}
                      onFocus={() => setActiveCellInfo('C6 / I6 — Nama Varian 1')}
                      onChange={(e) => updateWr({ blackHeader: e.target.value })}
                      className={cellInputLight}
                    />
                  </td>
                  <td className="xls-wr-hdr xls-wr-bdr text-center p-0.5">
                    <input
                      type="text"
                      maxLength={25}
                      aria-label="Nama Kolom Varian 2"
                      value={wr.whiteHeader}
                      onFocus={() => setActiveCellInfo('D6 / J6 — Nama Varian 2')}
                      onChange={(e) => updateWr({ whiteHeader: e.target.value })}
                      className={cellInputLight}
                    />
                  </td>
                  <td className="xls-wr-hdr xls-wr-bdr text-center p-0.5">
                    <input
                      type="text"
                      maxLength={25}
                      aria-label="Nama Kolom Varian 3"
                      value={wr.extraHeader}
                      onFocus={() => setActiveCellInfo('E6 / K6 — Nama Varian 3')}
                      onChange={(e) => updateWr({ extraHeader: e.target.value })}
                      className={cellInputLight}
                    />
                  </td>
                  {wr.showRightTable && (
                    <>
                      <td className="xls-wr-hdr xls-wr-bdr text-center p-0.5">
                        <input
                          type="text"
                          maxLength={25}
                          aria-label="Nama Kolom Varian 1 Kanan"
                          value={wr.blackHeader}
                          onFocus={() => setActiveCellInfo('I6 — Nama Varian 1')}
                          onChange={(e) => updateWr({ blackHeader: e.target.value })}
                          className={cellInputLight}
                        />
                      </td>
                      <td className="xls-wr-hdr xls-wr-bdr text-center p-0.5">
                        <input
                          type="text"
                          maxLength={25}
                          aria-label="Nama Kolom Varian 2 Kanan"
                          value={wr.whiteHeader}
                          onFocus={() => setActiveCellInfo('J6 — Nama Varian 2')}
                          onChange={(e) => updateWr({ whiteHeader: e.target.value })}
                          className={cellInputLight}
                        />
                      </td>
                      <td className="xls-wr-hdr xls-wr-bdr text-center p-0.5">
                        <input
                          type="text"
                          maxLength={25}
                          aria-label="Nama Kolom Varian 3 Kanan"
                          value={wr.extraHeader}
                          onFocus={() => setActiveCellInfo('K6 — Nama Varian 3')}
                          onChange={(e) => updateWr({ extraHeader: e.target.value })}
                          className={cellInputLight}
                        />
                      </td>
                    </>
                  )}
                </tr>

                {/* Sample Week Days */}
                {SAMPLE_DAYS_WR.map((d, i) => (
                  <tr key={d.tgl} className="xls-wr-row">
                    <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                      {7 + i}
                    </td>
                    <td className="xls-wr-bdr text-center">{d.tgl}</td>
                    <td className="xls-wr-bdr text-center font-bold">{d.hari}</td>
                    <td className="xls-wr-bdr text-center">{!d.right ? sampleWrNum : ''}</td>
                    <td className="xls-wr-bdr text-center">{!d.right ? '' : ''}</td>
                    <td className="xls-wr-bdr text-center">{!d.right ? '' : ''}</td>
                    {wr.showRightTable && (
                      <>
                        <td className="xls-wr-bdr text-center">{d.tgl}</td>
                        <td className="xls-wr-bdr text-center font-bold">{d.hari}</td>
                        <td className="xls-wr-bdr text-center">{d.right ? sampleWrNum : ''}</td>
                        <td className="xls-wr-bdr text-center" />
                        <td className="xls-wr-bdr text-center" />
                      </>
                    )}
                  </tr>
                ))}

                {/* WEEK subtotal row */}
                <tr className="xls-wr-row">
                  <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500">
                    14
                  </td>
                  <td className="xls-wr-hdr xls-wr-bdr text-center p-0.5">
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Label Subtotal Mingguan"
                      value={wr.weekLabel}
                      onFocus={() => setActiveCellInfo('A14 / G14 — Label Subtotal Minggu')}
                      onChange={(e) => updateWr({ weekLabel: e.target.value })}
                      className={cellInputLight}
                    />
                  </td>
                  <td className="xls-wr-hdr xls-wr-bdr" />
                  <td className="xls-wr-hdr xls-wr-bdr text-center font-mono">
                    {wr.numberDecimals === 0 ? '5' : wr.numberDecimals === 2 ? '5,00' : '5,000'}
                  </td>
                  <td className="xls-wr-hdr xls-wr-bdr text-center font-mono">0</td>
                  <td className="xls-wr-hdr xls-wr-bdr text-center font-mono">0</td>
                  {wr.showRightTable && (
                    <>
                      <td className="xls-wr-hdr xls-wr-bdr text-center">{wr.weekLabel}</td>
                      <td className="xls-wr-hdr xls-wr-bdr" />
                      <td className="xls-wr-hdr xls-wr-bdr text-center font-mono">
                        {wr.numberDecimals === 0 ? '2' : wr.numberDecimals === 2 ? '2,00' : '2,000'}
                      </td>
                      <td className="xls-wr-hdr xls-wr-bdr text-center font-mono">0</td>
                      <td className="xls-wr-hdr xls-wr-bdr text-center font-mono">0</td>
                    </>
                  )}
                </tr>

                {/* Monthly TOTAL row */}
                {wr.showMonthlyTotal && (
                  <tr className="xls-wr-row font-bold">
                    <td className="sticky left-0 z-20 bg-slate-100 border-r border-b border-slate-300 text-center text-[10px] text-slate-500 font-normal">
                      15
                    </td>
                    <td className="xls-wr-tot xls-wr-bdr text-center p-0.5">
                      <input
                        type="text"
                        maxLength={20}
                        aria-label="Label Total Bulanan"
                        value={wr.totalLabel}
                        onFocus={() => setActiveCellInfo('A15 / G15 — Label Total Bulanan')}
                        onChange={(e) => updateWr({ totalLabel: e.target.value })}
                        className="w-full min-w-0 bg-transparent text-inherit font-bold text-center border border-transparent hover:border-white/40 focus:border-white focus:bg-black/20 rounded-[2px] px-0.5 focus-visible:outline-none"
                      />
                    </td>
                    <td className="xls-wr-tot xls-wr-bdr" />
                    <td className="xls-wr-tot xls-wr-bdr text-center font-mono">
                      =SUM
                    </td>
                    <td className="xls-wr-tot xls-wr-bdr text-center font-mono">0</td>
                    <td className="xls-wr-tot xls-wr-bdr text-center font-mono">0</td>
                    {wr.showRightTable && (
                      <>
                        <td className="xls-wr-tot xls-wr-bdr text-center">{wr.totalLabel}</td>
                        <td className="xls-wr-tot xls-wr-bdr" />
                        <td className="xls-wr-tot xls-wr-bdr text-center font-mono">=SUM</td>
                        <td className="xls-wr-tot xls-wr-bdr text-center font-mono">0</td>
                        <td className="xls-wr-tot xls-wr-bdr text-center font-mono">0</td>
                      </>
                    )}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : null}
        {target === 'persentase' && (
          <Suspense
            fallback={<div className="py-8 text-center text-xs text-slate-500">Memuat tampilan...</div>}
          >
            <PersentaseExcelEditor
              persentase={pct}
              outletDisplay={outletDisplay}
              onUpdatePersentase={updatePct}
              onActiveCellChange={setActiveCellInfo}
              onResizingLabelChange={setResizingLabel}
            />
          </Suspense>
        )}
        {target === 'dsa' && (
          <Suspense
            fallback={<div className="py-8 text-center text-xs text-slate-500">Memuat tampilan...</div>}
          >
            <DsaExcelEditor
              dsa={dsa}
              outletDisplay={outletDisplay}
              onUpdateDsa={updateDsa}
              onActiveCellChange={setActiveCellInfo}
              onResizingLabelChange={setResizingLabel}
            />
          </Suspense>
        )}

        {/* Excel Bottom Sheet Tab Strip */}
        <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 bg-slate-100 border-t border-slate-300">
          {target === 'dsa' ? (
            <>
              <div className="inline-flex items-center bg-white border border-t-0 border-slate-300 border-b-2 border-b-emerald-700 rounded-b-sm px-2 py-0.5 shadow-xs">
                <input
                  type="text"
                  maxLength={31}
                  aria-label="Nama tab sheet 1 DSA"
                  value={dsa.sheet1Name}
                  onFocus={() => setActiveCellInfo('Nama Tab Sheet 1 (.xlsx)')}
                  onChange={(e) => updateDsa((prev) => ({ ...prev, sheet1Name: e.target.value }))}
                  className="w-28 text-xs font-semibold text-emerald-800 bg-transparent focus:outline-none text-center"
                />
              </div>
              <div className="inline-flex items-center bg-slate-50 border border-t-0 border-slate-300 rounded-b-sm px-2 py-0.5">
                <input
                  type="text"
                  maxLength={31}
                  aria-label="Nama tab sheet 2 TARGET BONUS"
                  value={dsa.sheet2Name}
                  onFocus={() => setActiveCellInfo('Nama Tab Sheet 2 (.xlsx)')}
                  onChange={(e) => updateDsa((prev) => ({ ...prev, sheet2Name: e.target.value }))}
                  className="w-32 text-xs font-medium text-slate-700 bg-transparent focus:outline-none text-center"
                />
              </div>
              <div className="inline-flex items-center bg-slate-50 border border-t-0 border-slate-300 rounded-b-sm px-2 py-0.5">
                <input
                  type="text"
                  maxLength={31}
                  aria-label="Nama tab sheet 3 SUMMARY REPORT"
                  value={dsa.sheet3Name}
                  onFocus={() => setActiveCellInfo('Nama Tab Sheet 3 (.xlsx)')}
                  onChange={(e) => updateDsa((prev) => ({ ...prev, sheet3Name: e.target.value }))}
                  className="w-36 text-xs font-medium text-slate-700 bg-transparent focus:outline-none text-center"
                />
              </div>
            </>
          ) : (
            <div className="inline-flex items-center bg-white border border-t-0 border-slate-300 border-b-2 border-b-emerald-700 rounded-b-sm px-2 py-0.5 shadow-xs">
              <input
                type="text"
                maxLength={31}
                aria-label="Nama tab sheet Excel"
                title="Ubah nama tab sheet pada file .xlsx"
                value={
                  target === 'monitoring'
                    ? mon.sheetName
                    : target === 'persentase'
                      ? pct.sheetName
                      : wr.sheetName
                }
                onFocus={() => setActiveCellInfo('Nama Tab Sheet (.xlsx)')}
                onChange={(e) =>
                  target === 'monitoring'
                    ? updateMon({ sheetName: e.target.value })
                    : target === 'persentase'
                      ? updatePct((prev) => ({ ...prev, sheetName: e.target.value }))
                      : updateWr({ sheetName: e.target.value })
                }
                className="w-40 text-xs font-semibold text-emerald-800 bg-transparent focus:outline-none text-center"
              />
            </div>
          )}
          {target === 'persentase' && pct.showFormulaSheet && (
            <div className="inline-flex items-center bg-slate-50 border border-t-0 border-slate-300 rounded-b-sm px-2 py-0.5">
              <input
                type="text"
                maxLength={31}
                aria-label="Nama tab sheet FORMULA"
                title="Ubah nama tab sheet FORMULA pada file .xlsx"
                value={pct.formulaSheetName}
                onFocus={() => setActiveCellInfo('Nama Tab Sheet Data FORMULA (.xlsx)')}
                onChange={(e) =>
                  updatePct((prev) => ({ ...prev, formulaSheetName: e.target.value }))
                }
                className="w-32 text-xs font-medium text-slate-600 bg-transparent focus:outline-none text-center"
              />
            </div>
          )}
          <span className="text-[10px] text-slate-500">Klik nama tab untuk mengganti nama sheet Excel</span>
        </div>
      </div>
    </div>
  );
};
