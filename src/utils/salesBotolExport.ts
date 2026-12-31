import type ExcelJS from 'exceljs';
import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { FormulaConfig } from '../types/formula';
import { isFormulaCellActive } from './formulaStorage';
import {
  aggregateEntriesToContext,
  evaluateAllFormulas,
  parseDecimal,
} from './formulaEngine';
import { buildExcelExportFileName } from './excelFileName';

export interface SalesBotolConfig {
  outletName: string;
  outletPrefix: string;
  periodPrefix: string;
  tglHeader: string;
  grossSalesHeader: string;
  botolGroupHeader: string;
  blackHeader: string;
  whiteHeader: string;
  otherHeader: string;
  rtbtlHeader: string;
  totalLabel: string;
  headerColor: string;
}

const STORAGE_KEY = 'laporan_penjualan_sales_botol_cfg_v1';

const ID_MONTHS_UPPER = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
];

export function createDefaultSalesBotolConfig(settings?: AppSettings): SalesBotolConfig {
  const b = settings?.gramasi.rows.black?.trim();
  const w = settings?.gramasi.rows.white?.trim();
  const e = settings?.gramasi.rows.extra?.trim();
  return {
    outletName: 'CANGGU',
    outletPrefix: 'Outlet :',
    periodPrefix: 'Periode :',
    tglHeader: 'Tgl',
    grossSalesHeader: 'Gross Sales',
    botolGroupHeader: 'Botol Use',
    blackHeader: !b || b.toUpperCase() === 'BLACK' ? 'Black Sakura' : b,
    whiteHeader: !w || w.toUpperCase() === 'WHITE' ? 'White Zero' : w,
    otherHeader: e ? e : 'Pinklicious',
    rtbtlHeader: settings?.summary.rtbtlLabel?.trim() || 'RTBTL',
    totalLabel: 'TOTAL',
    headerColor: '#F7B046',
  };
}

function asStr(val: unknown, fallback: string): string {
  return typeof val === 'string' ? val : fallback;
}

function asHex(val: unknown, fallback: string): string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())
    ? val.trim().toUpperCase()
    : fallback;
}

export function loadSalesBotolConfig(settings?: AppSettings): SalesBotolConfig {
  const def = createDefaultSalesBotolConfig(settings);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const obj = JSON.parse(raw) as Record<string, unknown>;
    return {
      outletName: asStr(obj.outletName, def.outletName),
      outletPrefix: asStr(obj.outletPrefix, def.outletPrefix),
      periodPrefix: asStr(obj.periodPrefix, def.periodPrefix),
      tglHeader: asStr(obj.tglHeader, def.tglHeader),
      grossSalesHeader: asStr(obj.grossSalesHeader, def.grossSalesHeader),
      botolGroupHeader: asStr(obj.botolGroupHeader, def.botolGroupHeader),
      blackHeader: asStr(obj.blackHeader, def.blackHeader),
      whiteHeader: asStr(obj.whiteHeader, def.whiteHeader),
      otherHeader: asStr(obj.otherHeader, def.otherHeader),
      rtbtlHeader: asStr(obj.rtbtlHeader, def.rtbtlHeader),
      totalLabel: asStr(obj.totalLabel, def.totalLabel),
      headerColor: asHex(obj.headerColor, def.headerColor),
    };
  } catch {
    return def;
  }
}

export function saveSalesBotolConfig(config: SalesBotolConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export interface SalesBotolDayRow {
  day: number;
  dateISO: string;
  hasEntry: boolean;
  grossSales: number;
  botolBlack: number;
  botolWhite: number;
  botolOther: number;
  rtbtl: number;
}

export interface SalesBotolTotals {
  grossSales: number;
  botolBlack: number;
  botolWhite: number;
  botolOther: number;
  rtbtl: number;
}

export interface SalesBotolWeekBlock {
  weekIndex: number;
  startDay: number;
  endDay: number;
  days: SalesBotolDayRow[];
  totals: SalesBotolTotals;
}

export interface SalesBotolMonthReport {
  monthKey: string;
  periodLabelUpper: string;
  daysInMonth: number;
  entryDayCount: number;
  weeks: SalesBotolWeekBlock[];
  monthlyTotals: SalesBotolTotals;
}

export function formatIndonesianMonthUpper(monthKey: string): string {
  const [, mStr] = monthKey.split('-');
  const mIdx = Number(mStr) - 1;
  if (!Number.isInteger(mIdx) || mIdx < 0 || mIdx > 11) return monthKey.toUpperCase();
  return ID_MONTHS_UPPER[mIdx];
}

export function formatDotInt(value: number, showZero = false): string {
  if (!Number.isFinite(value) || value === 0) return showZero ? '0' : '';
  return Math.round(value).toLocaleString('id-ID');
}

export function formatBotolCell(value: number, showZero = false): string {
  if (!Number.isFinite(value) || value === 0) return showZero ? '0' : '';
  if (Number.isInteger(value)) return value.toLocaleString('id-ID');
  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

export function buildSalesBotolMonthReport(
  entries: SalesEntry[],
  monthKey: string,
  settings: AppSettings,
  formulas: FormulaConfig
): SalesBotolMonthReport {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return {
      monthKey,
      periodLabelUpper: monthKey.toUpperCase(),
      daysInMonth: 0,
      entryDayCount: 0,
      weeks: [],
      monthlyTotals: { grossSales: 0, botolBlack: 0, botolWhite: 0, botolOther: 0, rtbtl: 0 },
    };
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const monthPrefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;

  // Group all entries by YYYY-MM-DD
  const byDate = new Map<string, SalesEntry[]>();
  for (const entry of entries) {
    if (!entry.date || !entry.date.startsWith(monthPrefix)) continue;
    const arr = byDate.get(entry.date);
    if (arr) {
      arr.push(entry);
    } else {
      byDate.set(entry.date, [entry]);
    }
  }

  const hasRtbtlFormula = isFormulaCellActive(formulas, 'rtbtl');
  const allDays: SalesBotolDayRow[] = [];
  let entryDayCount = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateISO = `${monthPrefix}-${String(day).padStart(2, '0')}`;
    const dayEntries = byDate.get(dateISO) ?? [];
    const hasEntry = dayEntries.length > 0;
    if (hasEntry) entryDayCount += 1;

    let grossSales = 0;
    let botolBlack = 0;
    let botolWhite = 0;
    let botolOther = 0;
    let savedRtbtl = 0;

    for (const entry of dayEntries) {
      grossSales += entry.summary?.grossSales ?? 0;
      botolBlack += parseDecimal(entry.gramasi?.gramasiTable?.black?.botol, 0);
      botolWhite += parseDecimal(entry.gramasi?.gramasiTable?.white?.botol, 0);
      botolOther += parseDecimal(entry.gramasi?.gramasiTable?.extra?.botol, 0);
      savedRtbtl += entry.rtbtl ?? 0;
    }

    let rtbtl = 0;
    if (hasEntry) {
      if (hasRtbtlFormula) {
        const ctx = aggregateEntriesToContext(dayEntries, settings);
        const evaluated = evaluateAllFormulas(formulas, ctx, settings);
        const computedVal = evaluated.values.rtbtl;
        if (typeof computedVal === 'number' && Number.isFinite(computedVal) && computedVal !== 0) {
          rtbtl = computedVal;
        }
      }
      if (rtbtl === 0 && savedRtbtl !== 0) {
        rtbtl = savedRtbtl;
      }
      const totalBotol = botolBlack + botolWhite + botolOther;
      if (rtbtl === 0 && grossSales > 0 && totalBotol > 0) {
        rtbtl = grossSales / totalBotol;
      }
    }

    allDays.push({
      day,
      dateISO,
      hasEntry,
      grossSales: Math.round(grossSales),
      botolBlack: Math.round(botolBlack * 1000) / 1000,
      botolWhite: Math.round(botolWhite * 1000) / 1000,
      botolOther: Math.round(botolOther * 1000) / 1000,
      rtbtl: Math.round(rtbtl),
    });
  }

  // Split into fixed 7-day blocks: 1-7, 8-14, 15-21, 22-28, 29-end
  const weeks: SalesBotolWeekBlock[] = [];
  const monthlyTotals: SalesBotolTotals = {
    grossSales: 0,
    botolBlack: 0,
    botolWhite: 0,
    botolOther: 0,
    rtbtl: 0,
  };

  for (let i = 0; i < allDays.length; i += 7) {
    const slice = allDays.slice(i, i + 7);
    const totals = slice.reduce<SalesBotolTotals>(
      (acc, d) => ({
        grossSales: acc.grossSales + d.grossSales,
        botolBlack: Math.round((acc.botolBlack + d.botolBlack) * 1000) / 1000,
        botolWhite: Math.round((acc.botolWhite + d.botolWhite) * 1000) / 1000,
        botolOther: Math.round((acc.botolOther + d.botolOther) * 1000) / 1000,
        rtbtl: acc.rtbtl + d.rtbtl,
      }),
      { grossSales: 0, botolBlack: 0, botolWhite: 0, botolOther: 0, rtbtl: 0 }
    );

    monthlyTotals.grossSales += totals.grossSales;
    monthlyTotals.botolBlack = Math.round((monthlyTotals.botolBlack + totals.botolBlack) * 1000) / 1000;
    monthlyTotals.botolWhite = Math.round((monthlyTotals.botolWhite + totals.botolWhite) * 1000) / 1000;
    monthlyTotals.botolOther = Math.round((monthlyTotals.botolOther + totals.botolOther) * 1000) / 1000;
    monthlyTotals.rtbtl += totals.rtbtl;

    weeks.push({
      weekIndex: weeks.length + 1,
      startDay: slice[0].day,
      endDay: slice[slice.length - 1].day,
      days: slice,
      totals,
    });
  }

  return {
    monthKey,
    periodLabelUpper: formatIndonesianMonthUpper(monthKey),
    daysInMonth,
    entryDayCount,
    weeks,
    monthlyTotals,
  };
}

function toArgb(hex: string, fallback: string): string {
  const cleaned = hex.trim().replace('#', '').toUpperCase();
  return /^[0-9A-F]{6}$/.test(cleaned) ? `FF${cleaned}` : fallback;
}

export async function exportSalesBotolToExcel(
  report: SalesBotolMonthReport,
  config: SalesBotolConfig,
  outletNameOverride?: string,
  appSettings?: AppSettings
): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Laporan Penjualan';
  workbook.created = new Date();

  const sheetName = `${report.periodLabelUpper.slice(0, 20)} ${report.monthKey.slice(0, 4)}`.trim();
  const sheet = workbook.addWorksheet(sheetName || 'Sales & Botol Use', {
    views: [{ showGridLines: true }],
  });

  const fontName = 'Times New Roman';
  const headerArgb = toArgb(config.headerColor, 'FFF7B046');
  const headerFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: headerArgb },
  };
  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FF000000' } },
    left: { style: 'thin', color: { argb: 'FF000000' } },
    bottom: { style: 'thin', color: { argb: 'FF000000' } },
    right: { style: 'thin', color: { argb: 'FF000000' } },
  };

  sheet.columns = [
    { width: 9 },  // A: Tgl
    { width: 15 }, // B: Gross Sales
    { width: 14 }, // C: Black Sakura
    { width: 13 }, // D: White Zero
    { width: 13 }, // E: Pinklicious
    { width: 15 }, // F: RTBTL
  ];

  const outletText =
    (outletNameOverride?.trim() || config.outletName.trim() || 'OUTLET').toUpperCase();
  const periodText = report.periodLabelUpper;
  let r = 1;

  for (const week of report.weeks) {
    // Row: Outlet : | CANGGU
    sheet.getRow(r).height = 17;
    const outletLbl = sheet.getCell(r, 1);
    outletLbl.value = config.outletPrefix || 'Outlet :';
    outletLbl.font = { name: fontName, size: 11, bold: true, italic: true };
    outletLbl.alignment = { horizontal: 'left', vertical: 'middle' };

    const outletVal = sheet.getCell(r, 2);
    outletVal.value = outletText;
    outletVal.font = { name: fontName, size: 11, bold: true, italic: true };
    outletVal.alignment = { horizontal: 'left', vertical: 'middle' };
    r += 1;

    // Row: Periode : | DESEMBER
    sheet.getRow(r).height = 17;
    const periodLbl = sheet.getCell(r, 1);
    periodLbl.value = config.periodPrefix || 'Periode :';
    periodLbl.font = { name: fontName, size: 11, bold: true, italic: true };
    periodLbl.alignment = { horizontal: 'left', vertical: 'middle' };

    const periodVal = sheet.getCell(r, 2);
    periodVal.value = periodText;
    periodVal.font = { name: fontName, size: 11, bold: true, italic: true };
    periodVal.alignment = { horizontal: 'left', vertical: 'middle' };
    r += 1;

    // Blank spacer row
    sheet.getRow(r).height = 10;
    r += 1;

    // Header rows (2 rows tall)
    const rHdrTop = r;
    const rHdrSub = r + 1;
    sheet.getRow(rHdrTop).height = 18;
    sheet.getRow(rHdrSub).height = 18;

    sheet.mergeCells(rHdrTop, 1, rHdrSub, 1);
    sheet.mergeCells(rHdrTop, 2, rHdrSub, 2);
    sheet.mergeCells(rHdrTop, 3, rHdrTop, 5);
    sheet.mergeCells(rHdrTop, 6, rHdrSub, 6);

    const setHdr = (row: number, col: number, text: string) => {
      const c = sheet.getCell(row, col);
      c.value = text;
      c.font = { name: fontName, size: 11, bold: true };
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    };

    setHdr(rHdrTop, 1, config.tglHeader || 'Tgl');
    setHdr(rHdrTop, 2, config.grossSalesHeader || 'Gross Sales');
    setHdr(rHdrTop, 3, config.botolGroupHeader || 'Botol Use');
    setHdr(rHdrSub, 3, config.blackHeader || 'Black Sakura');
    setHdr(rHdrSub, 4, config.whiteHeader || 'White Zero');
    setHdr(rHdrSub, 5, config.otherHeader || 'Pinklicious');
    setHdr(rHdrTop, 6, config.rtbtlHeader || 'RTBTL');

    for (const rr of [rHdrTop, rHdrSub]) {
      for (let cc = 1; cc <= 6; cc += 1) {
        const cell = sheet.getCell(rr, cc);
        cell.fill = headerFill;
        cell.border = thinBorder;
      }
    }

    r += 2;
    const dataStart = r;

    for (const d of week.days) {
      sheet.getRow(r).height = 17;

      const cTgl = sheet.getCell(r, 1);
      cTgl.value = d.day;
      cTgl.font = { name: fontName, size: 11, bold: true };
      cTgl.alignment = { horizontal: 'center', vertical: 'middle' };
      cTgl.border = thinBorder;

      const cGross = sheet.getCell(r, 2);
      cGross.value = d.grossSales > 0 ? d.grossSales : null;
      cGross.font = { name: fontName, size: 11 };
      cGross.alignment = { horizontal: 'center', vertical: 'middle' };
      cGross.numFmt = '#,##0';
      cGross.border = thinBorder;

      const cBlack = sheet.getCell(r, 3);
      cBlack.value = d.botolBlack > 0 ? d.botolBlack : null;
      cBlack.font = { name: fontName, size: 11 };
      cBlack.alignment = { horizontal: 'center', vertical: 'middle' };
      cBlack.numFmt = Number.isInteger(d.botolBlack) ? '#,##0' : '#,##0.##';
      cBlack.border = thinBorder;

      const cWhite = sheet.getCell(r, 4);
      cWhite.value = d.botolWhite > 0 ? d.botolWhite : null;
      cWhite.font = { name: fontName, size: 11 };
      cWhite.alignment = { horizontal: 'center', vertical: 'middle' };
      cWhite.numFmt = Number.isInteger(d.botolWhite) ? '#,##0' : '#,##0.##';
      cWhite.border = thinBorder;

      const cOther = sheet.getCell(r, 5);
      cOther.value = d.botolOther > 0 ? d.botolOther : null;
      cOther.font = { name: fontName, size: 11 };
      cOther.alignment = { horizontal: 'center', vertical: 'middle' };
      cOther.numFmt = Number.isInteger(d.botolOther) ? '#,##0' : '#,##0.##';
      cOther.border = thinBorder;

      const cRtbtl = sheet.getCell(r, 6);
      cRtbtl.value = d.rtbtl > 0 ? d.rtbtl : null;
      cRtbtl.font = { name: fontName, size: 11 };
      cRtbtl.alignment = { horizontal: 'center', vertical: 'middle' };
      cRtbtl.numFmt = '#,##0';
      cRtbtl.border = thinBorder;

      r += 1;
    }

    const dataEnd = r - 1;
    sheet.getRow(r).height = 18;

    const cTotLbl = sheet.getCell(r, 1);
    cTotLbl.value = config.totalLabel || 'TOTAL';
    cTotLbl.font = { name: fontName, size: 11, bold: true };
    cTotLbl.alignment = { horizontal: 'center', vertical: 'middle' };
    cTotLbl.fill = headerFill;
    cTotLbl.border = thinBorder;

    const setSum = (col: number, colLetter: string, expected: number, isDecimal = false) => {
      const cell = sheet.getCell(r, col);
      cell.value = {
        formula: `SUM(${colLetter}${dataStart}:${colLetter}${dataEnd})`,
        result: expected,
      };
      cell.font = { name: fontName, size: 11 };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.numFmt = isDecimal ? '#,##0.##' : '#,##0';
      cell.fill = headerFill;
      cell.border = thinBorder;
    };

    setSum(2, 'B', week.totals.grossSales);
    setSum(3, 'C', week.totals.botolBlack, !Number.isInteger(week.totals.botolBlack));
    setSum(4, 'D', week.totals.botolWhite, !Number.isInteger(week.totals.botolWhite));
    setSum(5, 'E', week.totals.botolOther, !Number.isInteger(week.totals.botolOther));
    setSum(6, 'F', week.totals.rtbtl);

    r += 2; // blank row before next weekly block
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = appSettings
    ? buildExcelExportFileName('salesBotol', appSettings, outletText, report.monthKey)
    : `SALES-BOTOL-RTBTL-${outletText.replace(/[^a-zA-Z0-9_-]+/g, '_')}-${report.monthKey}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
