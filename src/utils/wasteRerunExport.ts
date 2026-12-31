import type ExcelJS from 'exceljs';
import { GramasiRowKey, SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { parseDecimal } from './formulaEngine';
import { buildExcelExportFileName } from './excelFileName';

export interface WasteRerunConfig {
  outletName: string;
  leftTitle: string;
  rightTitle: string;
}

const WASTE_RERUN_CONFIG_KEY = 'laporan_penjualan_waste_rerun_cfg_v2';
const LEGACY_CONFIG_KEY = 'laporan_penjualan_waste_rerun_cfg_v1';

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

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

const ID_DAYS_UPPER = [
  'MINGGU',
  'SENIN',
  'SELASA',
  'RABU',
  'KAMIS',
  'JUMAT',
  'SABTU',
];

export function loadWasteRerunConfig(): WasteRerunConfig {
  try {
    const raw =
      localStorage.getItem(WASTE_RERUN_CONFIG_KEY) ??
      localStorage.getItem(LEGACY_CONFIG_KEY);
    if (!raw) {
      return {
        outletName: 'SS SEMINYAK',
        leftTitle: 'RERUN YOGURT',
        rightTitle: 'RERUN YOGURT',
      };
    }
    const obj = JSON.parse(raw) as Partial<WasteRerunConfig>;
    const isFromV2 = Boolean(localStorage.getItem(WASTE_RERUN_CONFIG_KEY));
    return {
      outletName:
        typeof obj.outletName === 'string' && obj.outletName.trim()
          ? obj.outletName.toUpperCase()
          : 'SS SEMINYAK',
      leftTitle:
        typeof obj.leftTitle === 'string' && obj.leftTitle.trim()
          ? obj.leftTitle.toUpperCase()
          : 'RERUN YOGURT',
      rightTitle:
        isFromV2 && typeof obj.rightTitle === 'string' && obj.rightTitle.trim()
          ? obj.rightTitle.toUpperCase()
          : 'RERUN YOGURT',
    };
  } catch {
    return {
      outletName: 'SS SEMINYAK',
      leftTitle: 'RERUN YOGURT',
      rightTitle: 'RERUN YOGURT',
    };
  }
}

export function saveWasteRerunConfig(config: WasteRerunConfig): void {
  try {
    localStorage.setItem(WASTE_RERUN_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export interface YogurtTriplet {
  black: number | null;
  white: number | null;
  extra: number | null;
}

export interface YogurtTripletTotals {
  black: number;
  white: number;
  extra: number;
}

export interface WasteRerunDayRow {
  dateISO: string;
  tglLabel: string;
  hariLabel: string;
  isThuOrSun: boolean;
  hasEntry: boolean;
  left: YogurtTriplet;
  right: YogurtTriplet;
}

export interface WasteRerunWeekGroup {
  weekIndex: number;
  days: WasteRerunDayRow[];
  leftTotals: YogurtTripletTotals;
  rightTotals: YogurtTripletTotals;
}

export interface WasteRerunMonthReport {
  monthKey: string;
  periodLabel: string;
  daysInMonth: number;
  entryDayCount: number;
  weeks: WasteRerunWeekGroup[];
  monthlyLeftTotals: YogurtTripletTotals;
  monthlyRightTotals: YogurtTripletTotals;
}

function roundThree(num: number): number {
  const rounded = Math.round(num * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatPeriodLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const mIdx = Number(mStr) - 1;
  if (!Number.isInteger(year) || mIdx < 0 || mIdx > 11) return monthKey;
  return `${EN_MONTHS_FULL[mIdx]} ${year}`;
}

export function getYogurtColumnHeaders(settings: AppSettings): {
  black: string;
  white: string;
  extra: string;
} {
  const wr = settings.excelExport?.wasteRerun;
  const b = settings.gramasi.rows.black?.trim();
  const w = settings.gramasi.rows.white?.trim();
  const e = settings.gramasi.rows.extra?.trim();
  return {
    black:
      wr?.blackHeader?.trim() ||
      (!b || b.toUpperCase() === 'BLACK' ? 'BLACK SAKURA' : b.toUpperCase()),
    white:
      wr?.whiteHeader?.trim() ||
      (!w || w.toUpperCase() === 'WHITE' ? 'WHITE ZERO' : w.toUpperCase()),
    extra: wr?.extraHeader?.trim() || (e ? e.toUpperCase() : '?'),
  };
}

export function buildWasteRerunMonthReport(
  entries: SalesEntry[],
  monthKey: string
): WasteRerunMonthReport {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return {
      monthKey,
      periodLabel: monthKey,
      daysInMonth: 0,
      entryDayCount: 0,
      weeks: [],
      monthlyLeftTotals: { black: 0, white: 0, extra: 0 },
      monthlyRightTotals: { black: 0, white: 0, extra: 0 },
    };
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const monthPrefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;

  // Aggregate Input Sales Rerun data per date
  const byDate = new Map<
    string,
    {
      rerun: Record<GramasiRowKey, number>;
      hasRerun: Record<GramasiRowKey, boolean>;
    }
  >();

  for (const entry of entries) {
    if (!entry.date || !entry.date.startsWith(monthPrefix)) continue;
    let bucket = byDate.get(entry.date);
    if (!bucket) {
      bucket = {
        rerun: { black: 0, white: 0, extra: 0 },
        hasRerun: { black: false, white: false, extra: false },
      };
      byDate.set(entry.date, bucket);
    }

    const rowKeys: GramasiRowKey[] = ['black', 'white', 'extra'];
    for (const rk of rowKeys) {
      const rerunRaw = entry.gramasi?.gramasiTable?.[rk]?.rerun ?? '';
      if (rerunRaw.trim() !== '' && rerunRaw.trim() !== '-') {
        const val = parseDecimal(rerunRaw, 0);
        if (val !== 0) {
          bucket.rerun[rk] += val;
          bucket.hasRerun[rk] = true;
        }
      }
    }
  }

  const weeks: WasteRerunWeekGroup[] = [];
  let currentDays: WasteRerunDayRow[] = [];
  let weekLeft: YogurtTripletTotals = { black: 0, white: 0, extra: 0 };
  let weekRight: YogurtTripletTotals = { black: 0, white: 0, extra: 0 };
  const monthlyLeftTotals: YogurtTripletTotals = { black: 0, white: 0, extra: 0 };
  const monthlyRightTotals: YogurtTripletTotals = { black: 0, white: 0, extra: 0 };
  let weekIdx = 1;
  let entryDayCount = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dt = new Date(year, month - 1, day);
    const dayOfWeek = dt.getDay(); // 0 = MINGGU, 4 = KAMIS
    const isThuOrSun = dayOfWeek === 4 || dayOfWeek === 0;
    const dateISO = `${monthPrefix}-${String(day).padStart(2, '0')}`;
    const tglLabel = `${String(day).padStart(2, '0')}-${EN_MONTHS_SHORT[month - 1]}-${year}`;
    const hariLabel = ID_DAYS_UPPER[dayOfWeek];

    const bucket = byDate.get(dateISO);
    if (bucket) entryDayCount += 1;

    const valBlack = bucket?.hasRerun.black ? roundThree(bucket.rerun.black) : null;
    const valWhite = bucket?.hasRerun.white ? roundThree(bucket.rerun.white) : null;
    const valExtra = bucket?.hasRerun.extra ? roundThree(bucket.rerun.extra) : null;

    // Rule: Kamis & Minggu -> Right table; other days -> Left table
    const left: YogurtTriplet = isThuOrSun
      ? { black: null, white: null, extra: null }
      : { black: valBlack, white: valWhite, extra: valExtra };

    const right: YogurtTriplet = isThuOrSun
      ? { black: valBlack, white: valWhite, extra: valExtra }
      : { black: null, white: null, extra: null };

    if (left.black !== null) weekLeft.black = roundThree(weekLeft.black + left.black);
    if (left.white !== null) weekLeft.white = roundThree(weekLeft.white + left.white);
    if (left.extra !== null) weekLeft.extra = roundThree(weekLeft.extra + left.extra);

    if (right.black !== null) weekRight.black = roundThree(weekRight.black + right.black);
    if (right.white !== null) weekRight.white = roundThree(weekRight.white + right.white);
    if (right.extra !== null) weekRight.extra = roundThree(weekRight.extra + right.extra);

    currentDays.push({
      dateISO,
      tglLabel,
      hariLabel,
      isThuOrSun,
      hasEntry: Boolean(bucket),
      left,
      right,
    });

    const isSunday = dayOfWeek === 0;
    const isLastDay = day === daysInMonth;

    if (isSunday || isLastDay) {
      monthlyLeftTotals.black = roundThree(monthlyLeftTotals.black + weekLeft.black);
      monthlyLeftTotals.white = roundThree(monthlyLeftTotals.white + weekLeft.white);
      monthlyLeftTotals.extra = roundThree(monthlyLeftTotals.extra + weekLeft.extra);

      monthlyRightTotals.black = roundThree(monthlyRightTotals.black + weekRight.black);
      monthlyRightTotals.white = roundThree(monthlyRightTotals.white + weekRight.white);
      monthlyRightTotals.extra = roundThree(monthlyRightTotals.extra + weekRight.extra);

      weeks.push({
        weekIndex: weekIdx,
        days: currentDays,
        leftTotals: weekLeft,
        rightTotals: weekRight,
      });

      weekIdx += 1;
      currentDays = [];
      weekLeft = { black: 0, white: 0, extra: 0 };
      weekRight = { black: 0, white: 0, extra: 0 };
    }
  }

  return {
    monthKey,
    periodLabel: formatPeriodLabel(monthKey),
    daysInMonth,
    entryDayCount,
    weeks,
    monthlyLeftTotals,
    monthlyRightTotals,
  };
}

export function formatWasteRerunQty(value: number | null, showZero = false): string {
  if (value === null) return '';
  if (value === 0) return showZero ? '0' : '';
  return value.toFixed(3);
}

function toArgb(hex: string, fallbackArgb: string): string {
  const cleaned = hex?.trim().replace('#', '').toUpperCase();
  if (/^[0-9A-F]{6}$/.test(cleaned)) {
    return `FF${cleaned}`;
  }
  return fallbackArgb;
}

function safeSheetName(name: string, fallback: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31);
  return cleaned || fallback;
}

export async function exportWasteRerunToExcel(
  report: WasteRerunMonthReport,
  config: WasteRerunConfig,
  settings: AppSettings
): Promise<void> {
  const ex = settings.excelExport?.wasteRerun;
  const sheetName = safeSheetName(ex?.sheetName ?? 'Sheet1', 'Sheet1');
  const outletPrefix = ex?.outletPrefix?.trim() || 'NAMA OUTLET :';
  const periodPrefix = ex?.periodPrefix?.trim() || 'PERIODE :';
  const tglHeader = ex?.tglHeader?.trim() || 'TGL';
  const hariHeader = ex?.hariHeader?.trim() || 'HARI';
  const weekLabel = ex?.weekLabel?.trim() || 'WEEK';
  const totalLabel = ex?.totalLabel?.trim() || 'TOTAL';
  const showGridLines = ex?.showGridLines ?? true;
  const showRightTable = ex?.showRightTable ?? true;
  const showMonthlyTotal = ex?.showMonthlyTotal ?? true;
  const fontName = ex?.fontName || 'Calibri';
  const fontSize = ex?.fontSize || 10;
  const borderStyle = ex?.borderStyle || 'dotted';
  const decimals = ex?.numberDecimals ?? 3;

  const QTY_NUM_FMT =
    decimals === 0 ? '#,##0;-#,##0;0' : decimals === 2 ? '#,##0.00;-#,##0.00;0' : '#,##0.000;-#,##0.000;0';

  const headerFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: toArgb(ex?.headerColor ?? '#70AD47', 'FF70AD47') },
  };
  const totalFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: toArgb(ex?.totalColor ?? '#548235', 'FF548235') },
  };
  const totalTextArgb = toArgb(ex?.totalTextColor ?? '#FFFFFF', 'FFFFFFFF');

  const cellBorder: Partial<ExcelJS.Borders> = {
    top: { style: borderStyle, color: { argb: 'FF000000' } },
    left: { style: borderStyle, color: { argb: 'FF000000' } },
    bottom: { style: borderStyle, color: { argb: 'FF000000' } },
    right: { style: borderStyle, color: { argb: 'FF000000' } },
  };

  const colLabels = getYogurtColumnHeaders(settings);
  const ExcelJS = (await import('exceljs')).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Laporan Penjualan';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ showGridLines }],
  });

  // Column widths matching the Excel layout (editable per column)
  const cw = ex?.colWidths ?? {};
  const colW = (letter: string, fallback: number): number => {
    const val = cw[letter];
    return typeof val === 'number' && Number.isFinite(val) && val >= 2 ? val : fallback;
  };
  sheet.columns = showRightTable
    ? [
        { width: colW('A', 14) }, // A: TGL
        { width: colW('B', 13) }, // B: HARI
        { width: colW('C', 15) }, // C: BLACK SAKURA
        { width: colW('D', 15) }, // D: WHITE ZERO
        { width: colW('E', 12) }, // E: ?
        { width: colW('F', 5) },  // F: spacer
        { width: colW('G', 14) }, // G: TGL
        { width: colW('H', 13) }, // H: HARI
        { width: colW('I', 15) }, // I: BLACK SAKURA
        { width: colW('J', 15) }, // J: WHITE ZERO
        { width: colW('K', 12) }, // K: ?
      ]
    : [
        { width: colW('A', 14) }, // A: TGL
        { width: colW('B', 13) }, // B: HARI
        { width: colW('C', 15) }, // C: BLACK SAKURA
        { width: colW('D', 15) }, // D: WHITE ZERO
        { width: colW('E', 12) }, // E: ?
      ];

  sheet.getRow(1).height = 10;

  // Row 2: NAMA OUTLET
  sheet.mergeCells('A2:B2');
  const outletLabelCell = sheet.getCell('A2');
  outletLabelCell.value = outletPrefix;
  outletLabelCell.font = { name: fontName, size: fontSize + 1, bold: true, italic: true };
  outletLabelCell.alignment = { horizontal: 'right', vertical: 'middle' };

  const resolvedOutlet = (settings.outletName?.trim() || config.outletName.trim() || 'OUTLET').toUpperCase();
  sheet.mergeCells('C2:E2');
  const outletValCell = sheet.getCell('C2');
  outletValCell.value = resolvedOutlet;
  outletValCell.font = { name: fontName, size: fontSize + 1, bold: true, italic: true };
  outletValCell.alignment = { horizontal: 'left', vertical: 'middle' };

  // Row 3: PERIODE
  sheet.mergeCells('A3:B3');
  const periodLabelCell = sheet.getCell('A3');
  periodLabelCell.value = periodPrefix;
  periodLabelCell.font = { name: fontName, size: fontSize + 1, bold: true, italic: true };
  periodLabelCell.alignment = { horizontal: 'right', vertical: 'middle' };

  sheet.mergeCells('C3:E3');
  const periodValCell = sheet.getCell('C3');
  periodValCell.value = report.periodLabel;
  periodValCell.font = { name: fontName, size: fontSize + 1, bold: true };
  periodValCell.alignment = { horizontal: 'left', vertical: 'middle' };

  sheet.getRow(4).height = 10;

  sheet.getRow(5).height = 22;
  sheet.getRow(6).height = 20;

  const setupHeaderBlock = (
    cTgl: string,
    cHari: string,
    cCol1: string,
    cCol2: string,
    cCol3: string,
    title: string
  ) => {
    sheet.mergeCells(`${cTgl}5:${cTgl}6`);
    sheet.mergeCells(`${cHari}5:${cHari}6`);
    sheet.mergeCells(`${cCol1}5:${cCol3}5`);

    const tglCell = sheet.getCell(`${cTgl}5`);
    tglCell.value = tglHeader;
    tglCell.font = { name: fontName, size: fontSize + 1, bold: false };
    tglCell.alignment = { horizontal: 'center', vertical: 'middle' };

    const hariCell = sheet.getCell(`${cHari}5`);
    hariCell.value = hariHeader;
    hariCell.font = { name: fontName, size: fontSize + 1, bold: false };
    hariCell.alignment = { horizontal: 'center', vertical: 'middle' };

    const titleCell = sheet.getCell(`${cCol1}5`);
    titleCell.value = title;
    titleCell.font = { name: fontName, size: fontSize + 2, bold: true };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    const sub1 = sheet.getCell(`${cCol1}6`);
    sub1.value = colLabels.black;
    sub1.font = { name: fontName, size: fontSize, bold: false };
    sub1.alignment = { horizontal: 'center', vertical: 'middle' };

    const sub2 = sheet.getCell(`${cCol2}6`);
    sub2.value = colLabels.white;
    sub2.font = { name: fontName, size: fontSize, bold: false };
    sub2.alignment = { horizontal: 'center', vertical: 'middle' };

    const sub3 = sheet.getCell(`${cCol3}6`);
    sub3.value = colLabels.extra;
    sub3.font = { name: fontName, size: fontSize, bold: false };
    sub3.alignment = { horizontal: 'center', vertical: 'middle' };

    for (const r of [5, 6]) {
      for (const col of [cTgl, cHari, cCol1, cCol2, cCol3]) {
        const cell = sheet.getCell(`${col}${r}`);
        cell.fill = headerFill;
        cell.border = cellBorder;
      }
    }
  };

  setupHeaderBlock(
    'A',
    'B',
    'C',
    'D',
    'E',
    ex?.leftTitle?.trim() || config.leftTitle || 'RERUN YOGURT'
  );
  if (showRightTable) {
    setupHeaderBlock(
      'G',
      'H',
      'I',
      'J',
      'K',
      ex?.rightTitle?.trim() || config.rightTitle || 'RERUN YOGURT'
    );
  }

  let currentRow = 7;
  const weekRowNumbers: number[] = [];
  const dataRowHeight = ex?.rowHeight || 18;

  for (const week of report.weeks) {
    const weekStartRow = currentRow;

    for (const day of week.days) {
      const r = sheet.getRow(currentRow);
      r.height = dataRowHeight;

      const aCell = sheet.getCell(`A${currentRow}`);
      aCell.value = day.tglLabel;
      aCell.font = { name: fontName, size: fontSize };
      aCell.alignment = { horizontal: 'center', vertical: 'middle' };
      aCell.border = cellBorder;

      const bCell = sheet.getCell(`B${currentRow}`);
      bCell.value = day.hariLabel;
      bCell.font = { name: fontName, size: fontSize, bold: true };
      bCell.alignment = { horizontal: 'center', vertical: 'middle' };
      bCell.border = cellBorder;

      const setQtyCell = (col: string, val: number | null) => {
        const cell = sheet.getCell(`${col}${currentRow}`);
        cell.value = val !== null && val !== 0 ? val : null;
        cell.font = { name: fontName, size: fontSize };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.numFmt = QTY_NUM_FMT;
        cell.border = cellBorder;
      };

      setQtyCell('C', day.left.black);
      setQtyCell('D', day.left.white);
      setQtyCell('E', day.left.extra);

      if (showRightTable) {
        const gCell = sheet.getCell(`G${currentRow}`);
        gCell.value = day.tglLabel;
        gCell.font = { name: fontName, size: fontSize };
        gCell.alignment = { horizontal: 'center', vertical: 'middle' };
        gCell.border = cellBorder;

        const hCell = sheet.getCell(`H${currentRow}`);
        hCell.value = day.hariLabel;
        hCell.font = { name: fontName, size: fontSize, bold: true };
        hCell.alignment = { horizontal: 'center', vertical: 'middle' };
        hCell.border = cellBorder;

        setQtyCell('I', day.right.black);
        setQtyCell('J', day.right.white);
        setQtyCell('K', day.right.extra);
      }

      currentRow += 1;
    }

    const weekEndRow = currentRow - 1;
    weekRowNumbers.push(currentRow);
    sheet.getRow(currentRow).height = 19;

    const setWeekLabel = (col: string, text: string) => {
      const cell = sheet.getCell(`${col}${currentRow}`);
      cell.value = text;
      cell.font = { name: fontName, size: fontSize };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.fill = headerFill;
      cell.border = cellBorder;
    };

    const setWeekSum = (col: string, expected: number) => {
      const cell = sheet.getCell(`${col}${currentRow}`);
      cell.value = {
        formula: `SUM(${col}${weekStartRow}:${col}${weekEndRow})`,
        result: expected,
      };
      cell.font = { name: fontName, size: fontSize };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.numFmt = QTY_NUM_FMT;
      cell.fill = headerFill;
      cell.border = cellBorder;
    };

    setWeekLabel('A', weekLabel);
    setWeekLabel('B', '');
    setWeekSum('C', week.leftTotals.black);
    setWeekSum('D', week.leftTotals.white);
    setWeekSum('E', week.leftTotals.extra);

    if (showRightTable) {
      setWeekLabel('G', weekLabel);
      setWeekLabel('H', '');
      setWeekSum('I', week.rightTotals.black);
      setWeekSum('J', week.rightTotals.white);
      setWeekSum('K', week.rightTotals.extra);
    }

    currentRow += 1;
  }

  // Monthly TOTAL row
  if (showMonthlyTotal && weekRowNumbers.length > 0) {
    sheet.getRow(currentRow).height = 20;

    const setTotalLabel = (col: string, text: string) => {
      const cell = sheet.getCell(`${col}${currentRow}`);
      cell.value = text;
      cell.font = { name: fontName, size: fontSize, bold: true, color: { argb: totalTextArgb } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.fill = totalFill;
      cell.border = cellBorder;
    };

    const setTotalSum = (col: string, expected: number) => {
      const cell = sheet.getCell(`${col}${currentRow}`);
      cell.value = {
        formula: `SUM(${weekRowNumbers.map((r) => `${col}${r}`).join(',')})`,
        result: expected,
      };
      cell.font = { name: fontName, size: fontSize, bold: true, color: { argb: totalTextArgb } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.numFmt = QTY_NUM_FMT;
      cell.fill = totalFill;
      cell.border = cellBorder;
    };

    setTotalLabel('A', totalLabel);
    setTotalLabel('B', '');
    setTotalSum('C', report.monthlyLeftTotals.black);
    setTotalSum('D', report.monthlyLeftTotals.white);
    setTotalSum('E', report.monthlyLeftTotals.extra);

    if (showRightTable) {
      setTotalLabel('G', totalLabel);
      setTotalLabel('H', '');
      setTotalSum('I', report.monthlyRightTotals.black);
      setTotalSum('J', report.monthlyRightTotals.white);
      setTotalSum('K', report.monthlyRightTotals.extra);
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExcelExportFileName('wasteRerun', settings, resolvedOutlet, report.monthKey);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
