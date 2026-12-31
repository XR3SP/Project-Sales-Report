import type ExcelJS from 'exceljs';
import {
  MONITORING_RAW_MATERIALS,
  MonitoringConfig,
} from '../types/monitoring';
import { AppSettings } from '../types/settings';
import {
  MonitoringDayRow,
  MonitoringMonthReport,
  MonitoringNumericTriplet,
} from './monitoringStorage';
import { createDefaultExcelExportSettings } from './settingsStorage';
import { buildExcelExportFileName } from './excelFileName';

function toArgb(hex: string, fallbackArgb: string): string {
  const cleaned = hex?.trim().replace('#', '').toUpperCase();
  if (/^[0-9A-F]{6}$/.test(cleaned)) {
    return `FF${cleaned}`;
  }
  return fallbackArgb;
}

function solidFill(argb: string): ExcelJS.Fill {
  return {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb },
  };
}

function getVariantLabels(settings: AppSettings): { bs: string; wz: string; other: string } {
  const ml = settings.monitoringLabels;
  const b = settings.gramasi.rows.black?.trim().toUpperCase();
  const w = settings.gramasi.rows.white?.trim().toUpperCase();
  const o = settings.gramasi.rows.extra?.trim().toUpperCase();
  return {
    bs: ml?.variantBs?.trim() || (!b || b === 'BLACK' ? 'BS' : b),
    wz: ml?.variantWz?.trim() || (!w || w === 'WHITE' ? 'WZ/WS' : w),
    other: ml?.variantOther?.trim() || o || '?',
  };
}

function safeSheetName(name: string, fallback: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31);
  return cleaned || fallback;
}

export async function exportMonitoringToExcel(
  report: MonitoringMonthReport,
  config: MonitoringConfig,
  settings: AppSettings
): Promise<void> {
  const ml = settings.monitoringLabels;
  const ex = settings.excelExport?.monitoring ?? createDefaultExcelExportSettings().monitoring;
  const vLabels = getVariantLabels(settings);

  const fontName = ex.fontName || 'Calibri';
  const baseFontSize = ex.fontSize || 9;
  const titleFontSize = ex.titleFontSize || 12;
  const borderStyle = ex.borderStyle || 'thin';
  const rowH = ex.rowHeight || 17;

  const THIN_BORDER: Partial<ExcelJS.Borders> = {
    top: { style: borderStyle, color: { argb: 'FF000000' } },
    left: { style: borderStyle, color: { argb: 'FF000000' } },
    bottom: { style: borderStyle, color: { argb: 'FF000000' } },
    right: { style: borderStyle, color: { argb: 'FF000000' } },
  };

  const C = {
    ORANGE: toArgb(ex.colors.bannerOrange, 'FFED7D31'),
    CYAN: toArgb(ex.colors.fisikCyan, 'FF00B0F0'),
    GREEN: toArgb(ex.colors.penjualanGreen, 'FF92D050'),
    GREY_BS: toArgb(ex.colors.stockBsGrey, 'FFBFBFBF'),
    GREY_MENU: toArgb(ex.colors.menuAltGrey, 'FFAEAAAA'),
    YELLOW: toArgb(ex.colors.totalYellow, 'FFFFFF00'),
    YELLOW_SOFT: toArgb(ex.colors.stockYellowSoft, 'FFFFF200'),
    PINK: toArgb(ex.colors.pinkHeader, 'FFFF9999'),
    RED: toArgb(ex.colors.alertRed, 'FFFF0000'),
    BLACK: toArgb(ex.colors.blackHeader, 'FF000000'),
    WHITE: 'FFFFFFFF',
    TEXT_DARK: 'FF000000',
  };

  const ExcelJS = (await import('exceljs')).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Laporan Penjualan';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(safeSheetName(ex.sheetName, 'Monitoring Produksi'), {
    views: [{ showGridLines: ex.showGridLines }],
  });

  // Title Row (spans above main columns)
  let rowCursor = 1;
  if (ex.showTitleRow) {
    sheet.mergeCells(1, 1, 1, 44);
    const titleCell = sheet.getCell(1, 1);
    titleCell.value =
      ex.titleText ||
      ml?.excelTitle ||
      'FORM DAILY MONITORING PRODUKSI & PEMAKAIAN YOUGURT SS';
    titleCell.font = { name: fontName, size: titleFontSize, bold: true };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = Math.max(20, titleFontSize + 10);
    rowCursor = 3;
  }

  // Set column widths across all 78 columns (Cols 11 and 45 are blank gap columns)
  const firstColW = ex.headerColWidth || 22;
  const dataColW = ex.dataColWidth || 9.5;
  const colOverrides = ex.colWidths ?? {};
  for (let c = 1; c <= 78; c += 1) {
    const customW = colOverrides[c];
    if (typeof customW === 'number' && Number.isFinite(customW) && customW >= 2) {
      sheet.getColumn(c).width = customW;
    } else if (c === 1) {
      sheet.getColumn(c).width = firstColW;
    } else if (c === 11 || c === 45) {
      sheet.getColumn(c).width = 3.5;
    } else {
      sheet.getColumn(c).width = dataColW;
    }
  }

  for (const week of report.weeks) {
    const rTop = rowCursor;
    const rGroup = rowCursor + 1;
    const rSub = rowCursor + 2;
    const rExtra = rowCursor + 3;

    sheet.getRow(rTop).height = Math.max(18, rowH + 3);
    sheet.getRow(rGroup).height = Math.max(24, rowH + 11);
    sheet.getRow(rSub).height = Math.max(18, rowH + 3);
    sheet.getRow(rExtra).height = rowH;

    // Col 1: BULAN & STORE & Hari/Tgl
    const bulanCell = sheet.getCell(rTop, 1);
    bulanCell.value = `${ex.bulanPrefix || 'BULAN :'} ${report.monthLabelUpper}`;
    bulanCell.font = { name: fontName, size: baseFontSize + 1, bold: true };

    const resolvedStore = (settings.outletName?.trim() || config.storeName.trim() || 'OUTLET').toUpperCase();
    const storeCell = sheet.getCell(rGroup, 1);
    storeCell.value = `${ex.storePrefix || 'STORE :'} ${resolvedStore}`;
    storeCell.font = { name: fontName, size: baseFontSize + 1, bold: true };

    sheet.mergeCells(rSub, 1, rExtra, 1);
    const hariCell = sheet.getCell(rSub, 1);
    hariCell.value = ex.hariTglHeader || ml?.hariTglHeader || 'Hari/Tgl';
    hariCell.font = { name: fontName, size: baseFontSize + 1, bold: true };
    hariCell.alignment = { horizontal: 'center', vertical: 'middle' };
    hariCell.fill = solidFill(C.WHITE);
    sheet.getCell(rSub, 1).border = THIN_BORDER;
    sheet.getCell(rExtra, 1).border = THIN_BORDER;

    const addTopBanner = (
      startCol: number,
      endCol: number,
      text: string,
      fillArgb: string
    ) => {
      sheet.mergeCells(rTop, startCol, rTop, endCol);
      const cell = sheet.getCell(rTop, startCol);
      cell.value = text;
      cell.font = { name: fontName, size: baseFontSize, bold: true, color: { argb: C.TEXT_DARK } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      for (let c = startCol; c <= endCol; c += 1) {
        const sc = sheet.getCell(rTop, c);
        sc.fill = solidFill(fillArgb);
        sc.border = THIN_BORDER;
      }
    };

    // Row 1 Top Banners
    addTopBanner(
      2,
      10,
      ml?.bannerProduksi || 'WAJIB DI ISI ( UNTUK STORE YANG PRODUKSI SENDIRI DI OUTLET )',
      C.ORANGE
    );
    addTopBanner(12, 20, ml?.bannerHasilJadi || 'PERHITUNGAN HASIL JADI', C.WHITE);
    addTopBanner(24, 29, ml?.bannerWajib1 || 'WAJIB DI ISI', C.ORANGE);
    addTopBanner(33, 35, ml?.bannerWajib2 || 'WAJIB DI ISI', C.ORANGE);
    addTopBanner(36, 41, ml?.bannerSelisih || 'SELISIH', C.WHITE);
    addTopBanner(58, 78, ml?.bannerBahanBaku || 'Penggunaan Bahan Baku', C.WHITE);

    const setBlackBsHeader = (row: number, col: number, label: string) => {
      const c = sheet.getCell(row, col);
      c.value = label;
      c.font = { name: fontName, size: baseFontSize, bold: true, color: { argb: C.WHITE } };
      c.alignment = { horizontal: 'center', vertical: 'middle' };
      c.fill = solidFill(C.BLACK);
      c.border = THIN_BORDER;
    };

    const setWhiteSubHeader = (row: number, col: number, label: string) => {
      const c = sheet.getCell(row, col);
      c.value = label;
      c.font = { name: fontName, size: baseFontSize, bold: true, color: { argb: C.TEXT_DARK } };
      c.alignment = { horizontal: 'center', vertical: 'middle' };
      c.fill = solidFill(C.WHITE);
      c.border = THIN_BORDER;
    };

    const addStandardTripletHeader = (
      startCol: number,
      title: string,
      extraRowValues?: [string | number, string | number, string | number],
      extraRowFill?: string
    ) => {
      sheet.mergeCells(rGroup, startCol, rGroup, startCol + 2);
      const top = sheet.getCell(rGroup, startCol);
      top.value = title;
      top.font = { name: fontName, size: baseFontSize, bold: true, color: { argb: C.TEXT_DARK } };
      top.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      for (let i = 0; i < 3; i += 1) {
        sheet.getCell(rGroup, startCol + i).fill = solidFill(C.WHITE);
        sheet.getCell(rGroup, startCol + i).border = THIN_BORDER;
      }

      if (extraRowValues || extraRowFill) {
        setBlackBsHeader(rSub, startCol, vLabels.bs);
        setWhiteSubHeader(rSub, startCol + 1, vLabels.wz);
        setWhiteSubHeader(rSub, startCol + 2, vLabels.other);

        for (let i = 0; i < 3; i += 1) {
          const ec = sheet.getCell(rExtra, startCol + i);
          if (extraRowValues) ec.value = extraRowValues[i];
          ec.font = {
            name: fontName,
            size: Math.max(8, baseFontSize - 1),
            bold: true,
            color: { argb: extraRowFill === C.RED ? C.WHITE : C.TEXT_DARK },
          };
          ec.alignment = { horizontal: 'right', vertical: 'middle' };
          ec.fill = solidFill(extraRowFill ?? C.WHITE);
          ec.border = THIN_BORDER;
        }
      } else {
        [vLabels.bs, vLabels.wz, vLabels.other].forEach((lbl, i) => {
          sheet.mergeCells(rSub, startCol + i, rExtra, startCol + i);
          if (i === 0) {
            setBlackBsHeader(rSub, startCol + i, lbl);
          } else {
            setWhiteSubHeader(rSub, startCol + i, lbl);
          }
          sheet.getCell(rExtra, startCol + i).border = THIN_BORDER;
        });
      }
    };

    // Cols 2..10
    addStandardTripletHeader(2, ml?.groups.produksiBatch || 'PRODUKSI / BACTH');
    addStandardTripletHeader(5, ml?.groups.transferInBtl || 'TRANSFER IN (BTL)');
    addStandardTripletHeader(8, ml?.groups.transferOutBtl || 'TRANSFER OUT (BTL)');

    // Cols 12..14
    addStandardTripletHeader(12, ml?.groups.transferInGram || 'TRANSFER IN');

    // Cols 15..17
    sheet.mergeCells(rGroup, 15, rGroup, 17);
    const pFisikHdr = sheet.getCell(rGroup, 15);
    pFisikHdr.value = ml?.groups.produksiFisik || 'PRODUKSI SESUAI FISIK';
    pFisikHdr.font = { name: fontName, size: baseFontSize, bold: true };
    pFisikHdr.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    for (let i = 0; i < 3; i += 1) {
      sheet.getCell(rGroup, 15 + i).fill = solidFill(C.WHITE);
      sheet.getCell(rGroup, 15 + i).border = THIN_BORDER;
    }
    sheet.mergeCells(rSub, 15, rSub, 17);
    const pFisikWarn = sheet.getCell(rSub, 15);
    pFisikWarn.value = ml?.bannerSatuanGr || 'WAJIB DI ISI ( SATUAN GR )';
    pFisikWarn.font = {
      name: fontName,
      size: Math.max(8, baseFontSize - 1),
      bold: true,
      color: { argb: C.TEXT_DARK },
    };
    pFisikWarn.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let i = 0; i < 3; i += 1) {
      sheet.getCell(rSub, 15 + i).fill = solidFill(C.ORANGE);
      sheet.getCell(rSub, 15 + i).border = THIN_BORDER;
    }
    setBlackBsHeader(rExtra, 15, vLabels.bs);
    setWhiteSubHeader(rExtra, 16, vLabels.wz);
    setWhiteSubHeader(rExtra, 17, vLabels.other);

    // Cols 18..23
    addStandardTripletHeader(18, ml?.groups.perhitunganSistem || 'PERHITUNGAN SISTEM');
    addStandardTripletHeader(21, ml?.groups.penjualan || 'penjualan');

    // Cols 24..29: Stock Aktual
    const addStockAktualHeader = (
      startCol: number,
      title: string,
      fillArgb: string,
      textArgb: string
    ) => {
      sheet.mergeCells(rGroup, startCol, rGroup, startCol + 1);
      const top = sheet.getCell(rGroup, startCol);
      top.value = title;
      top.font = { name: fontName, size: baseFontSize, bold: true, color: { argb: textArgb } };
      top.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      for (let i = 0; i < 2; i += 1) {
        sheet.getCell(rGroup, startCol + i).fill = solidFill(fillArgb);
        sheet.getCell(rGroup, startCol + i).border = THIN_BORDER;
      }
      setWhiteSubHeader(rSub, startCol, ml?.subBtl || 'BTL');
      setWhiteSubHeader(rSub, startCol + 1, ml?.subGram || 'GRAM');

      for (let i = 0; i < 2; i += 1) {
        const rc = sheet.getCell(rExtra, startCol + i);
        rc.fill = solidFill(C.RED);
        rc.border = THIN_BORDER;
      }
    };

    addStockAktualHeader(24, ml?.groups.stockAktualBs || `Stock Aktual ${vLabels.bs}`, C.BLACK, C.WHITE);
    addStockAktualHeader(26, ml?.groups.stockAktualWz || `stock Aktual ${vLabels.wz}`, C.WHITE, C.TEXT_DARK);
    addStockAktualHeader(
      28,
      ml?.groups.stockAktualOther ||
        `stock Aktual ${vLabels.other === '?' ? 'PINK' : vLabels.other}`,
      C.PINK,
      C.TEXT_DARK
    );

    // Cols 30..44
    addStandardTripletHeader(
      30,
      ml?.groups.totalStock || 'TOTAL STOCK KONVERSI KE GRAM',
      [0, 0, 0],
      C.RED
    );
    addStandardTripletHeader(33, ml?.groups.rerunQty || 'OUT RERUN');
    addStandardTripletHeader(36, ml?.groups.selisihPenjualan || 'SELISIH PENJUALAN');
    addStandardTripletHeader(39, ml?.groups.aktualVsSistemQty || 'AKTUAL VS SISTEM');
    addStandardTripletHeader(
      42,
      ml?.groups.konversiBotol || 'TOTAL STOCK AKTUAL KONVERSI BOTOL',
      [0, 0, 0],
      C.WHITE
    );
    for (let i = 0; i < 3; i += 1) {
      sheet.getCell(rExtra, 42 + i).numFmt = '0.00';
    }

    // Cols 46..48
    addStandardTripletHeader(46, ml?.groups.aktualVsSistemPct || '% aktul vs sistem');

    // Cols 49..54
    sheet.mergeCells(rGroup, 49, rGroup, 54);
    const usageTop = sheet.getCell(rGroup, 49);
    usageTop.value = ml?.groups.totalVsUsage || 'TOTAL VS USAGE';
    usageTop.font = { name: fontName, size: baseFontSize, bold: true };
    usageTop.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let i = 0; i < 6; i += 1) {
      sheet.getCell(rGroup, 49 + i).fill = solidFill(C.WHITE);
      sheet.getCell(rGroup, 49 + i).border = THIN_BORDER;
    }
    const usageSubs = [vLabels.bs, '%', vLabels.wz, '%', vLabels.other, '%'];
    usageSubs.forEach((lbl, i) => {
      sheet.mergeCells(rSub, 49 + i, rExtra, 49 + i);
      if (i === 0) {
        setBlackBsHeader(rSub, 49 + i, lbl);
      } else {
        setWhiteSubHeader(rSub, 49 + i, lbl);
      }
      sheet.getCell(rExtra, 49 + i).border = THIN_BORDER;
    });

    // Cols 55..57
    addStandardTripletHeader(55, ml?.groups.variance || 'variance');

    // Cols 58..78: 7 Raw Materials
    MONITORING_RAW_MATERIALS.forEach((rm, idx) => {
      const startCol = 58 + idx * 3;
      sheet.mergeCells(rGroup, startCol, rGroup, startCol + 2);
      const rmHdr = sheet.getCell(rGroup, startCol);
      rmHdr.value = ml?.rawMaterials?.[rm.key] || rm.label;
      const hdrFill =
        rm.headerTone === 'black' ? C.BLACK : rm.headerTone === 'pink' ? C.PINK : C.WHITE;
      const hdrText = rm.headerTone === 'black' ? C.WHITE : C.TEXT_DARK;
      rmHdr.font = { name: fontName, size: baseFontSize, bold: true, color: { argb: hdrText } };
      rmHdr.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      for (let i = 0; i < 3; i += 1) {
        sheet.getCell(rGroup, startCol + i).fill = solidFill(hdrFill);
        sheet.getCell(rGroup, startCol + i).border = THIN_BORDER;
      }

      const cStockSub = sheet.getCell(rSub, startCol);
      cStockSub.value = ml?.subStock || 'Stock';
      cStockSub.font = { name: fontName, size: baseFontSize, bold: true };
      cStockSub.alignment = { horizontal: 'center', vertical: 'middle' };
      cStockSub.fill = solidFill(C.YELLOW_SOFT);
      cStockSub.border = THIN_BORDER;

      sheet.mergeCells(rSub, startCol + 1, rExtra, startCol + 1);
      setWhiteSubHeader(rSub, startCol + 1, ml?.subMasuk || 'Masuk');
      sheet.getCell(rExtra, startCol + 1).border = THIN_BORDER;

      sheet.mergeCells(rSub, startCol + 2, rExtra, startCol + 2);
      setWhiteSubHeader(rSub, startCol + 2, ml?.subTerpakai || 'Terpakai');
      sheet.getCell(rExtra, startCol + 2).border = THIN_BORDER;

      const cStockRed = sheet.getCell(rExtra, startCol);
      cStockRed.fill = solidFill(C.RED);
      cStockRed.border = THIN_BORDER;
    });

    const dataStartRow = rExtra + 1;
    let rIdx = dataStartRow;

    const writeTripletObj = (
      rowNum: number,
      startCol: number,
      trip: MonitoringNumericTriplet | undefined,
      fillArgb = C.WHITE,
      numFmt?: string
    ) => {
      const vals = [trip?.bs ?? 0, trip?.wz ?? 0, trip?.other ?? 0];
      vals.forEach((val, idx) => {
        const cell = sheet.getCell(rowNum, startCol + idx);
        cell.value = val;
        cell.font = { name: fontName, size: baseFontSize };
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.fill = solidFill(fillArgb);
        cell.border = THIN_BORDER;
        if (numFmt) cell.numFmt = numFmt;
      });
    };

    const writeDayRow = (day: MonitoringDayRow) => {
      sheet.getRow(rIdx).height = rowH;
      const dCell = sheet.getCell(rIdx, 1);
      dCell.value = day.displayLabel;
      dCell.font = { name: fontName, size: baseFontSize, bold: true };
      dCell.alignment = { horizontal: 'left', vertical: 'middle' };
      dCell.fill = solidFill(C.WHITE);
      dCell.border = THIN_BORDER;

      const rt = day.resolvedTriplets;
      writeTripletObj(rIdx, 2, rt.produksiBatch);
      writeTripletObj(rIdx, 5, rt.transferInBtl);
      writeTripletObj(rIdx, 8, rt.transferOutBtl);
      writeTripletObj(rIdx, 12, rt.transferInGram);
      writeTripletObj(rIdx, 15, rt.produksiFisik, C.CYAN);
      writeTripletObj(rIdx, 18, rt.perhitunganSistem);
      writeTripletObj(rIdx, 21, rt.penjualan, C.GREEN);

      const bsAct = day.resolvedStockAktual.bs;
      const wzAct = day.resolvedStockAktual.wz;
      const otAct = day.resolvedStockAktual.other;

      [
        { v: bsAct.btl, fill: C.GREY_BS },
        { v: bsAct.gram, fill: C.GREY_BS },
        { v: wzAct.btl, fill: C.WHITE },
        { v: wzAct.gram, fill: C.WHITE },
        { v: otAct.btl, fill: C.WHITE },
        { v: otAct.gram, fill: C.WHITE },
      ].forEach((item, idx) => {
        const c = sheet.getCell(rIdx, 24 + idx);
        c.value = item.v;
        c.font = { name: fontName, size: baseFontSize };
        c.alignment = { horizontal: 'right', vertical: 'middle' };
        c.fill = solidFill(item.fill);
        c.border = THIN_BORDER;
      });

      writeTripletObj(rIdx, 30, rt.totalStock, C.YELLOW);
      writeTripletObj(rIdx, 33, rt.rerunQty);
      writeTripletObj(rIdx, 36, rt.selisihPenjualan);
      writeTripletObj(rIdx, 39, rt.aktualVsSistemQty);
      writeTripletObj(rIdx, 42, rt.konversiBotol, C.WHITE, '0.00');
      writeTripletObj(rIdx, 46, rt.aktualVsSistemPct, C.WHITE, '0.0"%"');

      const ru = day.resolvedUsage;
      [
        { v: ru.bs, isPct: false },
        { v: ru.bsPct, isPct: true },
        { v: ru.wz, isPct: false },
        { v: ru.wzPct, isPct: true },
        { v: ru.other, isPct: false },
        { v: ru.otherPct, isPct: true },
      ].forEach((item, idx) => {
        const cell = sheet.getCell(rIdx, 49 + idx);
        cell.value = item.v;
        cell.font = { name: fontName, size: baseFontSize };
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.fill = solidFill(C.WHITE);
        cell.border = THIN_BORDER;
        if (item.isPct) cell.numFmt = '0"%"';
      });

      writeTripletObj(rIdx, 55, rt.variance);

      MONITORING_RAW_MATERIALS.forEach((rm, idx) => {
        const startCol = 58 + idx * 3;
        const rmData = day.resolvedRawMaterials[rm.key];
        [rmData?.stock ?? 0, rmData?.masuk ?? 0, rmData?.terpakai ?? 0].forEach((val, offset) => {
          const c = sheet.getCell(rIdx, startCol + offset);
          c.value = val;
          c.font = { name: fontName, size: baseFontSize };
          c.alignment = { horizontal: 'right', vertical: 'middle' };
          c.fill = solidFill(C.WHITE);
          c.border = THIN_BORDER;
        });
      });
    };

    for (const day of week.days) {
      writeDayRow(day);
      rIdx += 1;
    }

    const dataEndRow = rIdx - 1;
    let totalRowNum = -1;

    if (ex.showTotalRow) {
      totalRowNum = rIdx;
      sheet.getRow(rIdx).height = Math.max(18, rowH + 1);
      const totalLabel = sheet.getCell(rIdx, 1);
      totalLabel.value = ex.totalRowLabel || ml?.totalRowLabel || 'Total';
      totalLabel.font = { name: fontName, size: baseFontSize, bold: true };
      totalLabel.fill = solidFill(C.WHITE);
      totalLabel.border = THIN_BORDER;

      const getTotalFillForCol = (col: number): string => {
        if (col >= 2 && col <= 10) return C.YELLOW_SOFT;
        if (col >= 12 && col <= 14) return C.YELLOW;
        if (col >= 15 && col <= 20) return C.CYAN;
        if (col >= 21 && col <= 23) return C.WHITE;
        if (col === 24 || col === 25) return C.GREY_BS;
        if (col >= 26 && col <= 29) return C.WHITE;
        if (col >= 30 && col <= 32) return C.ORANGE;
        if (col >= 33 && col <= 35) return C.YELLOW;
        if (col >= 36 && col <= 48) return C.WHITE;
        if (col === 50 || col === 52 || col === 54) return C.YELLOW_SOFT;
        if (col >= 49 && col <= 57) return C.WHITE;
        if (col >= 58 && col <= 78) {
          const offset = (col - 58) % 3;
          return offset === 0 ? C.ORANGE : C.YELLOW_SOFT;
        }
        return C.WHITE;
      };

      for (let c = 2; c <= 78; c += 1) {
        if (c === 11 || c === 45) continue;
        const colLetter = sheet.getColumn(c).letter;
        const tCell = sheet.getCell(rIdx, c);
        tCell.value = { formula: `SUM(${colLetter}${dataStartRow}:${colLetter}${dataEndRow})` };
        tCell.font = { name: fontName, size: baseFontSize, bold: true };
        tCell.alignment = { horizontal: 'right', vertical: 'middle' };
        tCell.fill = solidFill(getTotalFillForCol(c));
        tCell.border = THIN_BORDER;
        if (c >= 42 && c <= 44) tCell.numFmt = '0.00';
        if (c >= 46 && c <= 48) tCell.numFmt = '0.0"%"';
        if (c === 50 || c === 52 || c === 54) tCell.numFmt = '0"%"';
      }
      rIdx += 1;
    }

    if (ex.showRerunPctRow && totalRowNum > 0) {
      sheet.getRow(rIdx).height = Math.max(16, rowH - 1);
      [33, 34, 35].forEach((c, idx) => {
        const colRerun = sheet.getColumn(c).letter;
        const colSistem = sheet.getColumn(18 + idx).letter;
        const cell = sheet.getCell(rIdx, c);
        cell.value = {
          formula: `IF(${colSistem}${totalRowNum}=0,0,${colRerun}${totalRowNum}/${colSistem}${totalRowNum})`,
        };
        cell.font = { name: fontName, size: baseFontSize, bold: true };
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.fill = solidFill(C.CYAN);
        cell.border = THIN_BORDER;
        cell.numFmt = '0%';
      });
      rIdx += 1;
    }

    if (ex.showMenuSection) {
      sheet.getRow(rIdx).height = Math.max(18, rowH + 1);
      const mTitleCell = sheet.getCell(rIdx, 1);
      mTitleCell.value = ex.menuTitle || ml?.menuTitle || 'MENU';
      mTitleCell.font = { name: fontName, size: baseFontSize, bold: true };
      mTitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
      mTitleCell.fill = solidFill(C.WHITE);
      mTitleCell.border = THIN_BORDER;

      const subMenuRow = rIdx + 1;
      sheet.getRow(subMenuRow).height = rowH;
      sheet.getCell(subMenuRow, 1).fill = solidFill(C.WHITE);
      sheet.getCell(subMenuRow, 1).border = THIN_BORDER;

      week.days.forEach((day, dIdx) => {
        const baseCol = 2 + dIdx * 6;
        const dayColor = dIdx % 2 === 0 ? C.GREEN : C.GREY_MENU;
        sheet.mergeCells(rIdx, baseCol, rIdx, baseCol + 5);
        const dayHdr = sheet.getCell(rIdx, baseCol);
        dayHdr.value = day.hariLabel === 'JUMAT' ? "JUM'AT" : day.hariLabel;
        dayHdr.font = { name: fontName, size: baseFontSize, bold: true, color: { argb: C.TEXT_DARK } };
        dayHdr.alignment = { horizontal: 'center', vertical: 'middle' };
        for (let i = 0; i < 6; i += 1) {
          sheet.getCell(rIdx, baseCol + i).border = THIN_BORDER;
          sheet.getCell(rIdx, baseCol + i).fill = solidFill(dayColor);
        }

        const subLabels = [
          vLabels.bs,
          vLabels.wz,
          vLabels.other,
          vLabels.bs,
          vLabels.wz,
          vLabels.other,
        ];
        subLabels.forEach((lbl, i) => {
          const sc = sheet.getCell(subMenuRow, baseCol + i);
          const isBsCol = i === 0 || i === 3;
          sc.value = lbl;
          sc.font = {
            name: fontName,
            size: Math.max(8, baseFontSize - 1),
            bold: true,
            color: { argb: isBsCol ? C.WHITE : C.TEXT_DARK },
          };
          sc.alignment = { horizontal: 'center', vertical: 'middle' };
          sc.fill = solidFill(isBsCol ? C.BLACK : C.WHITE);
          sc.border = THIN_BORDER;
        });
      });

      const menuDataStart = subMenuRow + 1;
      let mRow = menuDataStart;

      report.menuHeaders.forEach((mh, mIdx) => {
        sheet.getRow(mRow).height = rowH;
        const mc = sheet.getCell(mRow, 1);
        mc.value = mh.label;
        mc.font = { name: fontName, size: baseFontSize, bold: true };
        mc.fill = solidFill(C.WHITE);
        mc.border = THIN_BORDER;

        week.days.forEach((day, dIdx) => {
          const baseCol = 2 + dIdx * 6;
          const item = day.menuBreakdown[mIdx];
          const vals = item
            ? [item.qtyBs, item.qtyWz, item.qtyOther, item.gramBs, item.gramWz, item.gramOther]
            : [0, 0, 0, 0, 0, 0];
          vals.forEach((v, i) => {
            const cell = sheet.getCell(mRow, baseCol + i);
            cell.value = v;
            cell.font = { name: fontName, size: baseFontSize };
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
            cell.fill = solidFill(C.WHITE);
            cell.border = THIN_BORDER;
          });
        });

        mRow += 1;
      });

      const menuDataEnd = mRow - 1;
      sheet.getRow(mRow).height = Math.max(18, rowH + 1);
      const mTotLbl = sheet.getCell(mRow, 1);
      mTotLbl.value = ex.menuTotalLabel || ml?.menuTotalLabel || 'TOTAL';
      mTotLbl.font = { name: fontName, size: baseFontSize, bold: true };
      mTotLbl.fill = solidFill(C.GREEN);
      mTotLbl.border = THIN_BORDER;

      week.days.forEach((_, dIdx) => {
        const baseCol = 2 + dIdx * 6;
        const dayGramColor = dIdx % 2 === 0 ? C.GREEN : C.GREY_MENU;
        for (let i = 0; i < 6; i += 1) {
          const c = baseCol + i;
          const colLetter = sheet.getColumn(c).letter;
          const tc = sheet.getCell(mRow, c);
          tc.value = { formula: `SUM(${colLetter}${menuDataStart}:${colLetter}${menuDataEnd})` };
          tc.font = { name: fontName, size: baseFontSize, bold: true };
          tc.alignment = { horizontal: 'right', vertical: 'middle' };
          tc.fill = solidFill(i >= 3 ? dayGramColor : C.WHITE);
          tc.border = THIN_BORDER;
        }
      });

      rIdx = mRow + 1;
    }

    rowCursor = rIdx + 2;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const storeLabel = settings.outletName?.trim() || config.storeName.trim() || 'OUTLET';
  link.href = url;
  link.download = buildExcelExportFileName('monitoring', settings, storeLabel, report.monthKey);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
