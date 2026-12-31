import type ExcelJS from 'exceljs';
import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { buildExcelExportFileName } from './excelFileName';

const EN_MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface PersentaseMetrics {
  sales: number;
  tkt: number;
  apt: number;
  reg: number;
  large: number;
}

export interface PersentaseDayCard {
  day: number;
  currentDateLabel: string;
  prevDateLabel: string;
  currentDateISO: string;
  prevDateISO: string | null;
  hasCurrentEntry: boolean;
  hasPrevEntry: boolean;
  currentDaily: PersentaseMetrics;
  prevDaily: PersentaseMetrics;
  currentMtd: PersentaseMetrics;
  prevMtd: PersentaseMetrics;
  pct: {
    sales: number | null;
    tkt: number | null;
    apt: number | null;
    reg: number | null;
    large: number | null;
  };
}

export interface PersentaseMonthReport {
  monthKey: string;
  prevMonthKey: string;
  periodLabel: string;
  prevPeriodLabel: string;
  daysInMonth: number;
  prevDaysInMonth: number;
  currentEntryDayCount: number;
  prevEntryDayCount: number;
  days: PersentaseDayCard[];
  columns: PersentaseDayCard[][]; // [1..10, 11..20, 21..end]
  latestMtd: PersentaseMetrics;
  latestPrevMtd: PersentaseMetrics;
  latestPct: PersentaseDayCard['pct'];
}

export function getPrevMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) return monthKey;
  const dt = new Date(y, m - 2, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthName(monthKey: string): string {
  const [, mStr] = monthKey.split('-');
  const mIdx = Number(mStr) - 1;
  if (!Number.isInteger(mIdx) || mIdx < 0 || mIdx > 11) return monthKey;
  return EN_MONTHS_FULL[mIdx];
}

function formatSlashDate(year: number, month: number, day: number): string {
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

function sumCupRow(
  entry: SalesEntry,
  key: string
): number {
  const cell = entry.cups?.[key];
  if (!cell) return 0;
  return (cell.black || 0) + (cell.white || 0) + (cell.other || 0);
}

function findRegAndLargeKeys(settings: AppSettings): { regKeys: string[]; largeKeys: string[] } {
  const regKeys = new Set<string>(['regular']);
  const largeKeys = new Set<string>(['large']);
  for (const row of settings.cups?.rowList ?? []) {
    const lbl = row.label.trim().toUpperCase();
    if (lbl === 'REGULAR' || lbl === 'REG') {
      regKeys.add(row.key);
    }
    if (lbl === 'LARGE' || lbl === 'LRG') {
      largeKeys.add(row.key);
    }
  }
  return {
    regKeys: Array.from(regKeys),
    largeKeys: Array.from(largeKeys),
  };
}

function calcPct(curr: number, prev: number): number | null {
  if (!Number.isFinite(prev) || prev === 0) return null;
  return (curr - prev) / prev;
}

export function buildPersentaseMonthReport(
  entries: SalesEntry[],
  monthKey: string,
  settings: AppSettings
): PersentaseMonthReport {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const prevMonthKey = getPrevMonthKey(monthKey);
  const [pyStr, pmStr] = prevMonthKey.split('-');
  const pYear = Number(pyStr);
  const pMonth = Number(pmStr);

  const emptyMetrics = (): PersentaseMetrics => ({ sales: 0, tkt: 0, apt: 0, reg: 0, large: 0 });
  const emptyPct = () => ({ sales: null, tkt: null, apt: null, reg: null, large: null });

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return {
      monthKey,
      prevMonthKey,
      periodLabel: monthKey,
      prevPeriodLabel: prevMonthKey,
      daysInMonth: 0,
      prevDaysInMonth: 0,
      currentEntryDayCount: 0,
      prevEntryDayCount: 0,
      days: [],
      columns: [[], [], []],
      latestMtd: emptyMetrics(),
      latestPrevMtd: emptyMetrics(),
      latestPct: emptyPct(),
    };
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const prevDaysInMonth = new Date(pYear, pMonth, 0).getDate();
  const { regKeys, largeKeys } = findRegAndLargeKeys(settings);

  const aggregateMonth = (prefix: string) => {
    const map = new Map<string, PersentaseMetrics>();
    for (const entry of entries) {
      if (!entry.date || !entry.date.startsWith(prefix)) continue;
      let bucket = map.get(entry.date);
      if (!bucket) {
        bucket = emptyMetrics();
        map.set(entry.date, bucket);
      }
      bucket.sales += entry.summary?.grossSales ?? 0;
      bucket.tkt += entry.summary?.tiket ?? 0;
      for (const rk of regKeys) {
        bucket.reg += sumCupRow(entry, rk);
      }
      for (const lk of largeKeys) {
        bucket.large += sumCupRow(entry, lk);
      }
    }
    for (const bucket of map.values()) {
      bucket.apt = bucket.tkt > 0 ? Math.round(bucket.sales / bucket.tkt) : 0;
    }
    return map;
  };

  const currPrefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
  const prevPrefix = `${String(pYear).padStart(4, '0')}-${String(pMonth).padStart(2, '0')}`;

  const currByDate = aggregateMonth(currPrefix);
  const prevByDate = aggregateMonth(prevPrefix);

  let runCurrSales = 0;
  let runCurrTkt = 0;
  let runCurrReg = 0;
  let runCurrLarge = 0;

  let runPrevSales = 0;
  let runPrevTkt = 0;
  let runPrevReg = 0;
  let runPrevLarge = 0;

  let currentEntryDayCount = 0;
  let prevEntryDayCount = 0;
  const days: PersentaseDayCard[] = [];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const currISO = `${currPrefix}-${String(day).padStart(2, '0')}`;
    const currDayBucket = currByDate.get(currISO);
    const hasCurrentEntry = Boolean(currDayBucket);
    if (hasCurrentEntry) currentEntryDayCount += 1;

    const currentDaily = currDayBucket ?? emptyMetrics();
    runCurrSales += currentDaily.sales;
    runCurrTkt += currentDaily.tkt;
    runCurrReg += currentDaily.reg;
    runCurrLarge += currentDaily.large;

    const hasPrevDayInCal = day <= prevDaysInMonth;
    const prevISO = hasPrevDayInCal ? `${prevPrefix}-${String(day).padStart(2, '0')}` : null;
    const prevDayBucket = prevISO ? prevByDate.get(prevISO) : undefined;
    const hasPrevEntry = Boolean(prevDayBucket);
    if (hasPrevEntry) prevEntryDayCount += 1;

    const prevDaily = prevDayBucket ?? emptyMetrics();
    if (hasPrevDayInCal) {
      runPrevSales += prevDaily.sales;
      runPrevTkt += prevDaily.tkt;
      runPrevReg += prevDaily.reg;
      runPrevLarge += prevDaily.large;
    }

    const currentMtd: PersentaseMetrics = {
      sales: Math.round(runCurrSales),
      tkt: Math.round(runCurrTkt),
      apt: runCurrTkt > 0 ? Math.round(runCurrSales / runCurrTkt) : 0,
      reg: Math.round(runCurrReg),
      large: Math.round(runCurrLarge),
    };

    const prevMtd: PersentaseMetrics = {
      sales: Math.round(runPrevSales),
      tkt: Math.round(runPrevTkt),
      apt: runPrevTkt > 0 ? Math.round(runPrevSales / runPrevTkt) : 0,
      reg: Math.round(runPrevReg),
      large: Math.round(runPrevLarge),
    };

    days.push({
      day,
      currentDateLabel: formatSlashDate(year, month, day),
      prevDateLabel: hasPrevDayInCal ? formatSlashDate(pYear, pMonth, day) : '-',
      currentDateISO: currISO,
      prevDateISO: prevISO,
      hasCurrentEntry,
      hasPrevEntry,
      currentDaily,
      prevDaily,
      currentMtd,
      prevMtd,
      pct: {
        sales: calcPct(currentMtd.sales, prevMtd.sales),
        tkt: calcPct(currentMtd.tkt, prevMtd.tkt),
        apt: calcPct(currentMtd.apt, prevMtd.apt),
        reg: calcPct(currentMtd.reg, prevMtd.reg),
        large: calcPct(currentMtd.large, prevMtd.large),
      },
    });
  }

  const col1 = days.slice(0, 10);
  const col2 = days.slice(10, 20);
  const col3 = days.slice(20);
  const lastDay = days[days.length - 1];

  return {
    monthKey,
    prevMonthKey,
    periodLabel: formatMonthName(monthKey),
    prevPeriodLabel: formatMonthName(prevMonthKey),
    daysInMonth,
    prevDaysInMonth,
    currentEntryDayCount,
    prevEntryDayCount,
    days,
    columns: [col1, col2, col3],
    latestMtd: lastDay ? lastDay.currentMtd : emptyMetrics(),
    latestPrevMtd: lastDay ? lastDay.prevMtd : emptyMetrics(),
    latestPct: lastDay ? lastDay.pct : emptyPct(),
  };
}

export function formatDotIntPct(value: number, showZero = true): string {
  if (!Number.isFinite(value)) return showZero ? '0' : '';
  if (value === 0) return showZero ? '0' : '';
  return Math.round(value).toLocaleString('id-ID');
}

export function formatPercentDelta(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '0%';
  return `${Math.round(value * 100)}%`;
}

function toArgb(hex: string, fallback: string): string {
  const cleaned = hex?.trim().replace('#', '').toUpperCase();
  return /^[0-9A-F]{6}$/.test(cleaned) ? `FF${cleaned}` : fallback;
}

function safeSheetName(name: string, fallback: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31);
  return cleaned || fallback;
}

function escapeSheetRef(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

function colIndexToLetter(col1: number): string {
  let n = col1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

export async function exportPersentaseToExcel(
  report: PersentaseMonthReport,
  settings: AppSettings
): Promise<void> {
  const ex = settings.excelExport.persentase;
  const masterName = safeSheetName(ex.sheetName || 'MASTER', 'MASTER');
  const rawFormulaName = safeSheetName(ex.formulaSheetName || 'FORMULA', 'FORMULA');
  const formulaSheetName =
    rawFormulaName.toUpperCase() === masterName.toUpperCase() ? 'FORMULA' : rawFormulaName;
  const showFormulaSheet = ex.showFormulaSheet ?? true;

  const ExcelJS = (await import('exceljs')).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Laporan Penjualan';
  workbook.created = new Date();

  const fontName = ex.fontName || 'Calibri';
  const fontSize = ex.fontSize || 11;
  const rowH = ex.rowHeight || 19;
  const borderStyle = ex.borderStyle || 'thin';

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: borderStyle, color: { argb: 'FF000000' } },
    left: { style: borderStyle, color: { argb: 'FF000000' } },
    bottom: { style: borderStyle, color: { argb: 'FF000000' } },
    right: { style: borderStyle, color: { argb: 'FF000000' } },
  };
  const headerFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: toArgb(ex.headerColor, 'FFA6A6A6') },
  };
  const dateFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: toArgb(ex.dateColor, 'FFFFFF00') },
  };
  const whiteFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFFFFF' },
  };

  const sheet = workbook.addWorksheet(masterName, {
    views: [{ showGridLines: ex.showGridLines ?? true }],
  });

  const colLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'];
  const fallbackWidths: Record<string, number> = {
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
  sheet.columns = colLetters.map((ltr) => {
    const custom = ex.colWidths?.[ltr];
    const width =
      typeof custom === 'number' && Number.isFinite(custom) && custom >= 2.5
        ? custom
        : fallbackWidths[ltr];
    return { width };
  });

  // Build Sheet 2 (FORMULA) when enabled so MASTER formulas reference it directly
  if (showFormulaSheet) {
    const fSheet = workbook.addWorksheet(formulaSheetName, {
      views: [{ showGridLines: true }],
    });
    fSheet.columns = [
      { width: 14 }, // A: Date curr
      { width: 16 }, // B: Sales curr
      { width: 10 }, // C: TKT curr
      { width: 10 }, // D: REG curr
      { width: 10 }, // E: LARGE curr
      { width: 4 },  // F: spacer
      { width: 14 }, // G: Date prev
      { width: 16 }, // H: Sales prev
      { width: 10 }, // I: TKT prev
      { width: 10 }, // J: REG prev
      { width: 10 }, // K: LARGE prev
    ];

    const fHdr = [
      `${ex.tanggalLabel || 'TANGGAL'} (${report.periodLabel})`,
      ex.salesLabel || 'SALES',
      ex.tktLabel || 'TKT',
      ex.regLabel || 'REG',
      ex.largeLabel || 'LARGE',
      '',
      `${ex.tanggalLabel || 'TANGGAL'} (${report.prevPeriodLabel})`,
      ex.salesLabel || 'SALES',
      ex.tktLabel || 'TKT',
      ex.regLabel || 'REG',
      ex.largeLabel || 'LARGE',
    ];
    const fRow1 = fSheet.getRow(1);
    fRow1.height = 20;
    fHdr.forEach((lbl, idx) => {
      if (idx === 5) return;
      const cell = fSheet.getCell(1, idx + 1);
      cell.value = lbl;
      cell.font = { name: fontName, size: fontSize, bold: true };
      cell.fill = headerFill;
      cell.border = thinBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    report.days.forEach((d, idx) => {
      const r = idx + 2;
      fSheet.getRow(r).height = 18;
      const writeSide = (
        startCol: number,
        dateLabel: string,
        daily: PersentaseMetrics
      ) => {
        const cDate = fSheet.getCell(r, startCol);
        cDate.value = dateLabel;
        cDate.font = { name: fontName, size: fontSize };
        cDate.alignment = { horizontal: 'center', vertical: 'middle' };
        cDate.border = thinBorder;

        const vals = [daily.sales, daily.tkt, daily.reg, daily.large];
        vals.forEach((v, vIdx) => {
          const cell = fSheet.getCell(r, startCol + 1 + vIdx);
          cell.value = v;
          cell.font = { name: fontName, size: fontSize };
          cell.numFmt = '#,##0';
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.border = thinBorder;
        });
      };

      writeSide(1, d.currentDateLabel, d.currentDaily);
      writeSide(7, d.prevDateLabel, d.prevDaily);
    });
  }

  // MASTER sheet top spacing & PERIODE :
  sheet.getRow(1).height = 10;
  sheet.getRow(2).height = 22;

  const periodLbl = sheet.getCell('A2');
  periodLbl.value = ex.periodPrefix || 'PERIODE :';
  periodLbl.font = { name: fontName, size: fontSize, bold: true };
  periodLbl.alignment = { horizontal: 'left', vertical: 'middle' };

  const periodVal = sheet.getCell('B2');
  periodVal.value = report.periodLabel;
  periodVal.font = { name: fontName, size: fontSize, bold: true };
  periodVal.alignment = { horizontal: 'left', vertical: 'middle' };

  const fRef = escapeSheetRef(formulaSheetName);
  const colStarts = [1, 6, 11]; // A, F, K

  report.columns.forEach((colDays, groupIdx) => {
    const startCol = colStarts[groupIdx];
    const cLabel = startCol;
    const cCurr = startCol + 1;
    const cPrev = startCol + 2;
    const cPct = startCol + 3;

    const lCurr = colIndexToLetter(cCurr);
    const lPrev = colIndexToLetter(cPrev);

    colDays.forEach((d, idxInCol) => {
      const rHdr = 3 + idxInCol * 8;
      const rDate = rHdr + 1;
      const rSales = rHdr + 2;
      const rTkt = rHdr + 3;
      const rApt = rHdr + 4;
      const rReg = rHdr + 5;
      const rLarge = rHdr + 6;
      const rSpacer = rHdr + 7;

      sheet.getRow(rHdr).height = rowH;
      sheet.getRow(rDate).height = rowH;
      sheet.getRow(rSales).height = rowH;
      sheet.getRow(rTkt).height = rowH;
      sheet.getRow(rApt).height = rowH;
      sheet.getRow(rReg).height = rowH;
      sheet.getRow(rLarge).height = rowH;
      sheet.getRow(rSpacer).height = 8;

      // Header row (grey)
      const hdrTexts = [
        '',
        ex.currentMonthHeader || 'BULAN INI',
        ex.prevMonthHeader || 'BULAN LALU',
        ex.pctHeader || '%',
      ];
      hdrTexts.forEach((txt, offset) => {
        const cell = sheet.getCell(rHdr, startCol + offset);
        cell.value = txt;
        cell.font = { name: fontName, size: fontSize, bold: false };
        cell.alignment = { horizontal: 'left', vertical: 'middle' };
        cell.fill = headerFill;
        cell.border = thinBorder;
      });

      // TANGGAL row (yellow for first 3, white for %)
      const cTglLbl = sheet.getCell(rDate, cLabel);
      cTglLbl.value = ex.tanggalLabel || 'TANGGAL';
      cTglLbl.font = { name: fontName, size: fontSize, bold: false };
      cTglLbl.alignment = { horizontal: 'left', vertical: 'middle' };
      cTglLbl.fill = dateFill;
      cTglLbl.border = thinBorder;

      const cTglCurr = sheet.getCell(rDate, cCurr);
      cTglCurr.value = d.currentDateLabel;
      cTglCurr.font = { name: fontName, size: fontSize, bold: false };
      cTglCurr.alignment = { horizontal: 'right', vertical: 'middle' };
      cTglCurr.fill = dateFill;
      cTglCurr.border = thinBorder;

      const cTglPrev = sheet.getCell(rDate, cPrev);
      cTglPrev.value = d.prevDateLabel;
      cTglPrev.font = { name: fontName, size: fontSize, bold: false };
      cTglPrev.alignment = { horizontal: 'right', vertical: 'middle' };
      cTglPrev.fill = dateFill;
      cTglPrev.border = thinBorder;

      const cTglPct = sheet.getCell(rDate, cPct);
      cTglPct.value = null;
      cTglPct.fill = whiteFill;
      cTglPct.border = thinBorder;

      const fRowEnd = d.day + 1;

      const writeMetricRow = (
        rNum: number,
        label: string,
        currVal: number,
        prevVal: number,
        pctVal: number | null,
        currFormula?: string,
        prevFormula?: string
      ) => {
        const lblCell = sheet.getCell(rNum, cLabel);
        lblCell.value = label;
        lblCell.font = { name: fontName, size: fontSize };
        lblCell.alignment = { horizontal: 'left', vertical: 'middle' };
        lblCell.fill = whiteFill;
        lblCell.border = thinBorder;

        const currCell = sheet.getCell(rNum, cCurr);
        currCell.value = currFormula ? { formula: currFormula, result: currVal } : currVal;
        currCell.font = { name: fontName, size: fontSize };
        currCell.alignment = { horizontal: 'right', vertical: 'middle' };
        currCell.numFmt = '#,##0';
        currCell.fill = whiteFill;
        currCell.border = thinBorder;

        const prevCell = sheet.getCell(rNum, cPrev);
        prevCell.value = prevFormula ? { formula: prevFormula, result: prevVal } : prevVal;
        prevCell.font = { name: fontName, size: fontSize };
        prevCell.alignment = { horizontal: 'right', vertical: 'middle' };
        prevCell.numFmt = '#,##0';
        prevCell.fill = whiteFill;
        prevCell.border = thinBorder;

        const pctCell = sheet.getCell(rNum, cPct);
        pctCell.value = {
          formula: `IFERROR((${lCurr}${rNum}-${lPrev}${rNum})/${lPrev}${rNum},0)`,
          result: pctVal ?? 0,
        };
        pctCell.font = { name: fontName, size: fontSize };
        pctCell.alignment = { horizontal: 'right', vertical: 'middle' };
        pctCell.numFmt = '0%';
        pctCell.fill = whiteFill;
        pctCell.border = thinBorder;
      };

      writeMetricRow(
        rSales,
        ex.salesLabel || 'SALES',
        d.currentMtd.sales,
        d.prevMtd.sales,
        d.pct.sales,
        showFormulaSheet ? `SUM(${fRef}!B$2:B${fRowEnd})` : undefined,
        showFormulaSheet ? `SUM(${fRef}!H$2:H${fRowEnd})` : undefined
      );
      writeMetricRow(
        rTkt,
        ex.tktLabel || 'TKT',
        d.currentMtd.tkt,
        d.prevMtd.tkt,
        d.pct.tkt,
        showFormulaSheet ? `SUM(${fRef}!C$2:C${fRowEnd})` : undefined,
        showFormulaSheet ? `SUM(${fRef}!I$2:I${fRowEnd})` : undefined
      );
      writeMetricRow(
        rApt,
        ex.aptLabel || 'APT',
        d.currentMtd.apt,
        d.prevMtd.apt,
        d.pct.apt,
        `IFERROR(${lCurr}${rSales}/${lCurr}${rTkt},0)`,
        `IFERROR(${lPrev}${rSales}/${lPrev}${rTkt},0)`
      );
      writeMetricRow(
        rReg,
        ex.regLabel || 'REG',
        d.currentMtd.reg,
        d.prevMtd.reg,
        d.pct.reg,
        showFormulaSheet ? `SUM(${fRef}!D$2:D${fRowEnd})` : undefined,
        showFormulaSheet ? `SUM(${fRef}!J$2:J${fRowEnd})` : undefined
      );
      writeMetricRow(
        rLarge,
        ex.largeLabel || 'LARGE',
        d.currentMtd.large,
        d.prevMtd.large,
        d.pct.large,
        showFormulaSheet ? `SUM(${fRef}!E$2:E${fRowEnd})` : undefined,
        showFormulaSheet ? `SUM(${fRef}!K$2:K${fRowEnd})` : undefined
      );
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const outletLabel = settings.outletName?.trim() || 'OUTLET';
  link.href = url;
  link.download = buildExcelExportFileName('persentase', settings, outletLabel, report.monthKey);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
