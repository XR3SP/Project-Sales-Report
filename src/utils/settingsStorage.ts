import {
  ADDITIONAL_CUP_ROWS,
  CARD_BANK_METHODS,
  CARD_FOOD_METHODS,
  CUP_ROWS,
  GRAMASI_ROWS,
  GramasiRowKey,
  STANDARD_CUP_ROWS,
  VOUCHER_METHODS,
} from '../types/sales';
import {
  AppSettings,
  CellMode,
  ColumnSpan,
  CustomPageConfig,
  CustomTableConfig,
  CustomTableRowSetting,
  DynamicProductRowSetting,
  ExcelBorderStyle,
  ExcelExportSettings,
  ExcelFileNamingSettings,
  ExcelFileReportKey,
  ExcelFontName,
  LayoutBandConfig,
  LayoutTableId,
  MonitoringLabelsSetting,
  PageLabelsSetting,
  PaymentOptionSetting,
  ProductTone,
  SalesBotolSettings,
  SimpleProductSetting,
  TableNamesSetting,
} from '../types/settings';
import { createDefaultExcelFileNaming, DEFAULT_EXCEL_FILE_ORDER } from './excelFileName';

const SETTINGS_STORAGE_KEY = 'laporan_penjualan_settings_v1';
const VALID_TONES: ProductTone[] = ['neutral', 'magenta', 'green', 'red'];
const VALID_SPANS: ColumnSpan[] = [3, 4, 5, 6, 7, 8, 12];

export const BUILTIN_TABLE_IDS: LayoutTableId[] = [
  'cups',
  'additional',
  'smoothies_collagen',
  'yogulato',
  'gramasi_upper',
  'gramasi_stock',
  'summary',
  'rtb_grb',
  'voucher',
  'card',
];

export function getColSpanClass(span: ColumnSpan): string {
  switch (span) {
    case 3:
      return 'lg:col-span-3';
    case 4:
      return 'lg:col-span-4';
    case 5:
      return 'lg:col-span-5';
    case 6:
      return 'lg:col-span-6';
    case 7:
      return 'lg:col-span-7';
    case 8:
      return 'lg:col-span-8';
    case 12:
    default:
      return 'lg:col-span-12';
  }
}

export function createDefaultLayout(): LayoutBandConfig[] {
  return [
    {
      id: 'band_1',
      columns: [
        { id: 'col_1a', span: 4, tables: ['cups', 'additional'] },
        { id: 'col_1b', span: 4, tables: ['smoothies_collagen'] },
        { id: 'col_1c', span: 4, tables: ['yogulato'] },
      ],
    },
    {
      id: 'band_2',
      columns: [{ id: 'col_2a', span: 12, tables: ['gramasi_upper', 'gramasi_stock'] }],
    },
    {
      id: 'band_3',
      columns: [
        { id: 'col_3a', span: 5, tables: ['summary'] },
        { id: 'col_3b', span: 7, tables: ['rtb_grb'] },
      ],
    },
    {
      id: 'band_4',
      columns: [
        { id: 'col_4a', span: 5, tables: ['voucher'] },
        { id: 'col_4b', span: 7, tables: ['card'] },
      ],
    },
  ];
}

export function syncCupRowsRecord(
  cupRowList: DynamicProductRowSetting[],
  additionalRows: DynamicProductRowSetting[],
  existing: AppSettings['cups']['rows'] = {}
): AppSettings['cups']['rows'] {
  const next: AppSettings['cups']['rows'] = { ...existing };
  for (const row of [...cupRowList, ...additionalRows]) {
    if (!row.key) continue;
    next[row.key] = {
      label: row.label,
      gramasi: row.gramasi,
    };
  }
  return next;
}

export function createDefaultPageLabels(): PageLabelsSetting {
  return {
    settingsHeading: 'Pengaturan Form & Formula',
    inputTabLabel: 'Input Sales',
    monitoringTabLabel: 'Monitoring Produksi',
    salesBotolTabLabel: 'Sales & Botol Use',
    wasteRerunTabLabel: 'Waste & Rerun',
    persentaseTabLabel: 'Persentase',
    dsaTabLabel: 'Monthly Report Operational',
    excelTabLabel: 'Tampilan Excel',
    fileNamesTabLabel: 'Nama File Excel',
    formCardTitle: 'Form Sales Report',
    dateLabel: 'Tanggal',
    noteLabel: 'Catatan / Shift',
  };
}

export function createDefaultSalesBotolSettings(): SalesBotolSettings {
  return {
    outletName: 'CANGGU',
    outletPrefix: 'Outlet :',
    periodPrefix: 'Periode :',
    tglHeader: 'Tgl',
    grossSalesHeader: 'Gross Sales',
    botolGroupHeader: 'Botol Use',
    blackHeader: 'Black Sakura',
    whiteHeader: 'White Zero',
    otherHeader: 'Pinklicious',
    rtbtlHeader: 'RTBTL',
    totalLabel: 'TOTAL',
    headerColor: '#F7B046',
  };
}

export function createDefaultExcelExportSettings(): ExcelExportSettings {
  return {
    monitoring: {
      sheetName: 'Monitoring Produksi',
      fileNamePrefix: 'MONITORING-PRODUKSI',
      titleText: 'FORM DAILY MONITORING PRODUKSI & PEMAKAIAN YOUGURT SS',
      showTitleRow: true,
      showGridLines: true,
      showTotalRow: true,
      showRerunPctRow: true,
      showMenuSection: true,
      bulanPrefix: 'BULAN :',
      storePrefix: 'STORE :',
      hariTglHeader: 'Hari/Tgl',
      totalRowLabel: 'Total',
      menuTitle: 'MENU',
      menuTotalLabel: 'TOTAL',
      smoothiesRowLabel: 'Smoothies FRUIT',
      collagenRowLabel: 'Collagen Drink',
      fontName: 'Calibri',
      fontSize: 9,
      titleFontSize: 12,
      borderStyle: 'thin',
      headerColWidth: 22,
      dataColWidth: 9.5,
      colWidths: {},
      rowHeight: 17,
      colors: {
        bannerOrange: '#ED7D31',
        fisikCyan: '#00B0F0',
        penjualanGreen: '#92D050',
        stockBsGrey: '#BFBFBF',
        menuAltGrey: '#AEAAAA',
        totalYellow: '#FFFF00',
        stockYellowSoft: '#FFF200',
        pinkHeader: '#FF9999',
        alertRed: '#FF0000',
        blackHeader: '#000000',
      },
    },
    wasteRerun: {
      sheetName: 'Sheet1',
      fileNamePrefix: 'WASTE-RERUN',
      outletPrefix: 'NAMA OUTLET :',
      periodPrefix: 'PERIODE :',
      tglHeader: 'TGL',
      hariHeader: 'HARI',
      leftTitle: 'RERUN YOGURT',
      rightTitle: 'RERUN YOGURT',
      blackHeader: 'BLACK SAKURA',
      whiteHeader: 'WHITE ZERO',
      extraHeader: '?',
      weekLabel: 'WEEK',
      totalLabel: 'TOTAL',
      showGridLines: true,
      showRightTable: true,
      showMonthlyTotal: true,
      fontName: 'Calibri',
      fontSize: 10,
      rowHeight: 18,
      borderStyle: 'dotted',
      headerColor: '#70AD47',
      totalColor: '#548235',
      totalTextColor: '#FFFFFF',
      numberDecimals: 3,
      colWidths: {
        A: 14,
        B: 13,
        C: 15,
        D: 15,
        E: 12,
        F: 5,
        G: 14,
        H: 13,
        I: 15,
        J: 15,
        K: 12,
      },
    },
    persentase: {
      sheetName: 'MASTER',
      formulaSheetName: 'FORMULA',
      fileNamePrefix: 'PERSENTASE',
      periodPrefix: 'PERIODE :',
      currentMonthHeader: 'BULAN INI',
      prevMonthHeader: 'BULAN LALU',
      pctHeader: '%',
      tanggalLabel: 'TANGGAL',
      salesLabel: 'SALES',
      tktLabel: 'TKT',
      aptLabel: 'APT',
      regLabel: 'REG',
      largeLabel: 'LARGE',
      showGridLines: true,
      showFormulaSheet: true,
      fontName: 'Calibri',
      fontSize: 11,
      rowHeight: 19,
      borderStyle: 'thin',
      headerColor: '#A6A6A6',
      dateColor: '#FFFF00',
      colWidths: {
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
      },
    },
    dsa: {
      sheet1Name: 'DSA',
      sheet2Name: 'TARGET BONUS',
      sheet3Name: 'SUMMARY REPORT',
      fileNamePrefix: 'MONTHLY-REPORT-OPERATIONAL',
      titleSheet1: 'TABEL DAILY SALES REPORT',
      titleSheet3: 'Daily Summary Report Sales Sour Sally',
      monthlyTarget: 0,
      bonusDailyPct: 0.75,
      bonusMonthlyPct: 1,
      minTargetDays: 27,
      showGridLines: true,
      fontName: 'Calibri',
      fontSize: 9,
      rowHeight: 17,
      borderStyle: 'thin',
      colors: {
        headerYellow: '#FFFF99',
        accentOrange: '#FF9900',
        weekAmber: '#FFB633',
        dateGreen: '#00FF00',
        weekendYellow: '#FFFF00',
        targetTeal: '#33CCCC',
        targetOlive: '#808000',
        totalBlue: '#153D64',
        summaryMint: '#CCFFCC',
        settlementRed: '#FF0000',
        summaryGold: '#FFCC00',
        deliveryGreen: '#4EA72E',
      },
      colWidths1: {},
      colWidths2: {},
      colWidths3: {},
    },
    fileNaming: createDefaultExcelFileNaming(),
  };
}

export function createDefaultMonitoringLabels(): MonitoringLabelsSetting {
  return {
    pageTitle: 'Monitoring Produksi & Pemakaian Yogurt',
    excelTitle: 'FORM DAILY MONITORING PRODUKSI & PEMAKAIAN YOUGURT SS',
    tabColumnHeader: 'Bagian Tabel',
    colHeader: 'Kolom Harian',
    hariTglHeader: 'Hari/Tgl',
    fxRowLabel: 'Formula Kolom (fx)',
    totalRowLabel: 'Total',
    menuTitle: 'MENU',
    menuTotalLabel: 'TOTAL',
    smoothiesRowLabel: 'Smoothies FRUIT',
    collagenRowLabel: 'Collagen Drink',
    bannerProduksi: 'WAJIB DI ISI ( UNTUK STORE YANG PRODUKSI SENDIRI DI OUTLET )',
    bannerHasilJadi: 'PERHITUNGAN HASIL JADI',
    bannerWajib1: 'WAJIB DI ISI',
    bannerWajib2: 'WAJIB DI ISI',
    bannerSelisih: 'SELISIH',
    bannerBahanBaku: 'Penggunaan Bahan Baku',
    bannerSatuanGr: 'WAJIB DI ISI ( SATUAN GR )',
    variantBs: 'BS',
    variantWz: 'WZ/WS',
    variantOther: '?',
    subBtl: 'BTL',
    subGram: 'GRAM',
    subStock: 'Stock',
    subMasuk: 'Masuk',
    subTerpakai: 'Terpakai',
    groups: {
      produksiBatch: 'PRODUKSI / BACTH',
      transferInBtl: 'TRANSFER IN (BTL)',
      transferOutBtl: 'TRANSFER OUT (BTL)',
      transferInGram: 'TRANSFER IN',
      produksiFisik: 'PRODUKSI SESUAI FISIK',
      perhitunganSistem: 'PERHITUNGAN SISTEM',
      penjualan: 'penjualan',
      stockAktualBs: 'Stock Aktual BS',
      stockAktualWz: 'stock Aktual WZ/WS',
      stockAktualOther: 'stock Aktual PINK',
      totalStock: 'TOTAL STOCK KONVERSI KE GRAM',
      rerunQty: 'OUT RERUN',
      selisihPenjualan: 'SELISIH PENJUALAN',
      aktualVsSistemQty: 'AKTUAL VS SISTEM',
      konversiBotol: 'TOTAL STOCK AKTUAL KONVERSI BOTOL',
      aktualVsSistemPct: '% aktul vs sistem',
      totalVsUsage: 'TOTAL VS USAGE',
      variance: 'variance',
    },
    rawMaterials: {
      bubuk_yogurt: 'Bubuk Frozen Yogurt',
      bubuk_stevia: 'Bubuk Stevia',
      light_cream: 'Light Cream Powder',
      pasta_charcoal: 'Pasta Carcoal',
      pasta_strawberry: 'Pasta Strawberry',
      susu_fresh_milk: 'Susu Fresh Milk Diamond',
      air_galon: 'AIR GALON/AIR CLUB',
    },
  };
}

export function createDefaultSettings(): AppSettings {
  const cupRowList: DynamicProductRowSetting[] = STANDARD_CUP_ROWS.map((row) => ({
    key: row.key,
    label: row.label,
    gramasi: '',
    tone: row.tone,
  }));

  const additionalRows: DynamicProductRowSetting[] = ADDITIONAL_CUP_ROWS.map((row) => ({
    key: row.key,
    label: row.label,
    gramasi: '',
    tone: row.tone,
  }));

  const cupRows = syncCupRowsRecord(cupRowList, additionalRows);

  const smoothiesCollagenRows: SimpleProductSetting[] = Array.from({ length: 8 }, (_, idx) => ({
    label: idx < 2 ? `Smoothies ${idx + 1}` : `Collagen ${idx - 1}`,
    gramasi: '',
  }));

  const yogulatoRows: string[] = Array.from({ length: 4 }, (_, idx) => `Yogulato ${idx + 1}`);

  const gramasiRows: Record<GramasiRowKey, string> = {
    black: 'BLACK',
    white: 'WHITE',
    extra: '',
  };
  for (const row of GRAMASI_ROWS) {
    gramasiRows[row.key] = row.label;
  }

  const voucherOptions: PaymentOptionSetting[] = VOUCHER_METHODS.filter(
    (m) => m !== 'LAINNYA'
  ).map((m) => ({ id: m, label: m }));

  const cardBankOptions: PaymentOptionSetting[] = CARD_BANK_METHODS.map((m) => ({
    id: m,
    label: m,
  }));

  const cardFoodOptions: PaymentOptionSetting[] = CARD_FOOD_METHODS.map((m) => ({
    id: m,
    label: m,
  }));

  return {
    cups: {
      header: 'CUPS',
      gramasiHeader: 'GR',
      columns: {
        black: 'BLACK',
        white: 'WHITE',
        other: '?',
      },
      rows: cupRows,
      rowList: cupRowList,
    },
    additional: {
      header: 'ADDITIONAL',
      qtyHeader: 'QUANTITY',
      gramasiHeader: 'GR',
      rows: additionalRows,
    },
    extraMenu: {
      smoothiesCollagenHeader: 'SMOOTHIES & COLLAGEN',
      smoothiesCollagenNormalHeader: 'NORMAL',
      smoothiesCollagenFoodHeader: 'GO/GRABFOOD',
      smoothiesCollagenGramasiHeader: 'GR',
      smoothiesCollagenRows,
      yogulato100Header: 'YOGULATO 100ML',
      yogulato330Header: 'YOGULATO 330ML',
      yogulatoNormalHeader: 'NORMAL',
      yogulatoGofoodHeader: 'GOFOOD',
      yogulatoGrabfoodHeader: 'GRABFOOD',
      yogulatoRows,
    },
    gramasi: {
      rows: gramasiRows,
      upperHeaders: {
        yogurt: 'YOGURT',
        gramasi: 'GRAMASI',
        botol: 'BOTOL',
        waste: 'WASTE',
        rerun: 'RERUN',
        total: 'JUMLAH',
      },
      stockHeaders: {
        yogurt: 'YOGURT',
        stock: 'STOCK',
        masuk: 'MASUK',
        sisa: 'SISA',
        terpakai: 'TERPAKAI',
        waste: 'WASTE',
        gramasi: 'GRAMASI',
        total: 'TOTAL',
      },
    },
    summary: {
      salesHeader: 'SALES',
      totalHeader: 'TOTAL',
      grossSales: 'GROSS SALES',
      tiket: 'TIKET',
      cash: 'CASH',
      cardEdc: 'CARD EDC',
      nettSales: 'Nett Sales',
      grbtlLabel: 'GRBTL',
      rtbtlLabel: 'RTBTL',
    },
    payments: {
      voucherHeader: 'VOUCHER',
      voucherTotalLabel: 'TOTAL VOUCHER',
      cardHeader: 'CARD',
      cardBankGroupLabel: 'Bank & E-Wallet',
      cardFoodGroupLabel: 'Online Food',
      cardTotalLabel: 'TOTAL CARD',
      otherLabel: 'LAINNYA',
      voucherOptions,
      cardBankOptions,
      cardFoodOptions,
    },
    outletName: 'CANGGU',
    tableNames: {
      yogulato: 'YOGULATO',
      gramasiUpper: 'GRAMASI',
      gramasiStock: 'STOK YOGURT',
      summary: 'RINGKASAN SALES',
      rtbGrb: 'GRBTL & RTBTL',
    },
    pageLabels: createDefaultPageLabels(),
    monitoringLabels: createDefaultMonitoringLabels(),
    salesBotol: createDefaultSalesBotolSettings(),
    excelExport: createDefaultExcelExportSettings(),
    cellModes: {
      grbtl: 'formula',
      rtbtl: 'formula',
    },
    customTables: [],
    customPages: [],
    layout: createDefaultLayout(),
  };
}

export function getCellMode(settings: AppSettings, cellId: string): CellMode {
  const mode = settings.cellModes?.[cellId];
  if (mode === 'input' || mode === 'formula') return mode;
  if (cellId === 'grbtl' || cellId === 'rtbtl') return 'formula';
  return 'input';
}

export function getTableName(settings: AppSettings, tid: LayoutTableId): string {
  switch (tid) {
    case 'cups':
      return settings.cups.header || 'CUPS';
    case 'additional':
      return settings.additional.header || 'ADDITIONAL';
    case 'smoothies_collagen':
      return settings.extraMenu.smoothiesCollagenHeader || 'SMOOTHIES & COLLAGEN';
    case 'yogulato':
      return settings.tableNames?.yogulato || 'YOGULATO';
    case 'gramasi_upper':
      return settings.tableNames?.gramasiUpper || 'GRAMASI';
    case 'gramasi_stock':
      return settings.tableNames?.gramasiStock || 'STOK YOGURT';
    case 'summary':
      return settings.tableNames?.summary || 'RINGKASAN SALES';
    case 'rtb_grb':
      return (
        settings.tableNames?.rtbGrb ||
        `${settings.summary.grbtlLabel || 'GRBTL'} & ${settings.summary.rtbtlLabel || 'RTBTL'}`
      );
    case 'voucher':
      return settings.payments.voucherHeader || 'VOUCHER';
    case 'card':
      return settings.payments.cardHeader || 'CARD';
    default:
      return settings.customTables.find((t) => t.id === tid)?.title || 'TABEL BARU';
  }
}

function asString(val: unknown, fallback: string): string {
  return typeof val === 'string' ? val : fallback;
}

function asNonEmptyString(val: unknown, fallback: string): string {
  return typeof val === 'string' && val.trim().length > 0 ? val : fallback;
}

function asHexColor(val: unknown, fallback: string): string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())
    ? val.trim().toUpperCase()
    : fallback;
}

function asBool(val: unknown, fallback: boolean): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

function asClampedNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function asFontName(val: unknown, fallback: ExcelFontName): ExcelFontName {
  return val === 'Calibri' || val === 'Arial' || val === 'Tahoma' ? val : fallback;
}

function asBorderStyle(val: unknown, fallback: ExcelBorderStyle): ExcelBorderStyle {
  return val === 'thin' || val === 'dotted' || val === 'medium' ? val : fallback;
}

function asTone(val: unknown, fallback: ProductTone = 'neutral'): ProductTone {
  return VALID_TONES.includes(val as ProductTone) ? (val as ProductTone) : fallback;
}

function mergeSimpleList(
  rawList: unknown,
  defaults: SimpleProductSetting[]
): SimpleProductSetting[] {
  if (!Array.isArray(rawList)) return defaults.map((d) => ({ ...d }));
  return rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((src, idx) => ({
      label: asNonEmptyString(src.label, defaults[idx]?.label || `Item ${idx + 1}`),
      gramasi: asString(src.gramasi, ''),
    }));
}

function mergeLabelList(rawList: unknown, defaults: string[]): string[] {
  if (!Array.isArray(rawList)) return [...defaults];
  return rawList
    .map((item, idx) => {
      const fb = defaults[idx] || `Yogulato ${idx + 1}`;
      if (typeof item === 'string') return item.trim() || fb;
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        return asNonEmptyString(obj.label, fb);
      }
      return fb;
    })
    .filter((s) => s.length > 0);
}

function mergeDynamicProductList(
  rawList: unknown,
  fallbackList: DynamicProductRowSetting[]
): DynamicProductRowSetting[] {
  if (!Array.isArray(rawList)) return fallbackList.map((r) => ({ ...r }));
  return rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const key =
        typeof item.key === 'string' && item.key.trim() ? item.key.trim() : `custom_${idx + 1}`;
      const def = fallbackList.find((d) => d.key === key);
      return {
        key,
        label: asNonEmptyString(item.label, def?.label || `Produk ${idx + 1}`),
        gramasi: asString(item.gramasi, def?.gramasi || ''),
        tone: asTone(item.tone, def?.tone || 'neutral'),
      };
    });
}

function mergePaymentOptions(
  rawList: unknown,
  fallbackOptions: PaymentOptionSetting[],
  legacyMap?: Record<string, unknown>
): PaymentOptionSetting[] {
  if (Array.isArray(rawList)) {
    return rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => {
        const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
        const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim() : id;
        return { id: id || label, label: label || id };
      })
      .filter((opt) => opt.id.length > 0);
  }
  if (legacyMap) {
    return fallbackOptions.map((def) => ({
      id: def.id,
      label: asNonEmptyString(legacyMap[def.id], def.label),
    }));
  }
  return fallbackOptions.map((opt) => ({ ...opt }));
}

function mergeCustomTables(rawList: unknown): CustomTableConfig[] {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const rawId = typeof item.id === 'string' ? item.id.trim() : '';
      const id = (rawId.startsWith('custom_') ? rawId : `custom_tbl_${idx + 1}`) as `custom_${string}`;
      const cols = Array.isArray(item.columns)
        ? item.columns
            .filter((c): c is string => typeof c === 'string')
            .map((c) => c.trim() || 'QTY')
            .slice(0, 12)
        : ['QUANTITY'];
      const rows: CustomTableRowSetting[] = Array.isArray(item.rows)
        ? item.rows
            .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
            .map((r, rIdx) => ({
              id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `row_${idx}_${rIdx}`,
              label: asString(r.label, ''),
              gramasi: asString(r.gramasi, ''),
            }))
        : [];
      return {
        id,
        title: asNonEmptyString(item.title, `TABEL BARU ${idx + 1}`),
        columns: cols.length > 0 ? cols : ['QUANTITY'],
        hasGramasi: Boolean(item.hasGramasi),
        gramasiHeader: asNonEmptyString(item.gramasiHeader, 'GR'),
        rows,
      };
    });
}

function mergeCustomPages(
  rawPages: unknown,
  customTables: CustomTableConfig[]
): CustomPageConfig[] {
  if (!Array.isArray(rawPages)) return [];
  const validCustomIds = new Set<LayoutTableId>(customTables.map((t) => t.id));
  const assignedTableIds = new Set<LayoutTableId>();

  return rawPages
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, pIdx) => {
      const rawId = typeof item.id === 'string' ? item.id.trim() : '';
      const id = (rawId.startsWith('page_') ? rawId : `page_${pIdx + 1}`) as `page_${string}`;
      const title = asNonEmptyString(item.title, `Halaman ${pIdx + 1}`);
      const rawLayout = Array.isArray(item.layout) ? item.layout : [];
      const bands: LayoutBandConfig[] = [];

      rawLayout.forEach((b, bIdx) => {
        if (!b || typeof b !== 'object') return;
        const bObj = b as Record<string, unknown>;
        if (!Array.isArray(bObj.columns)) return;
        const cols = bObj.columns
          .map((c, cIdx) => {
            if (!c || typeof c !== 'object') return null;
            const cObj = c as Record<string, unknown>;
            const rawSpan = Number(cObj.span);
            const span: ColumnSpan = VALID_SPANS.includes(rawSpan as ColumnSpan)
              ? (rawSpan as ColumnSpan)
              : 12;
            const tables = Array.isArray(cObj.tables)
              ? cObj.tables
                  .filter(
                    (tid): tid is LayoutTableId =>
                      typeof tid === 'string' && validCustomIds.has(tid as LayoutTableId)
                  )
                  .filter((tid) => {
                    if (assignedTableIds.has(tid)) return false;
                    assignedTableIds.add(tid);
                    return true;
                  })
              : [];
            if (tables.length === 0) return null;
            return {
              id:
                typeof cObj.id === 'string' && cObj.id.trim()
                  ? cObj.id.trim()
                  : `pcol_${pIdx}_${bIdx}_${cIdx}`,
              span,
              tables,
            };
          })
          .filter((col): col is NonNullable<typeof col> => col !== null);

        if (cols.length > 0) {
          bands.push({
            id:
              typeof bObj.id === 'string' && bObj.id.trim()
                ? bObj.id.trim()
                : `pband_${pIdx}_${bIdx}`,
            columns: cols,
          });
        }
      });

      return { id, title, layout: bands };
    });
}

export function normalizeLayout(
  rawLayout: unknown,
  customTables: CustomTableConfig[],
  excludedTableIds: Set<LayoutTableId> = new Set()
): LayoutBandConfig[] {
  const inputCustomTables = customTables.filter((t) => !excludedTableIds.has(t.id));
  const validIds = new Set<LayoutTableId>([
    ...BUILTIN_TABLE_IDS,
    ...inputCustomTables.map((t) => t.id),
  ]);

  if (!Array.isArray(rawLayout) || rawLayout.length === 0) {
    const def = createDefaultLayout();
    if (inputCustomTables.length > 0) {
      def.push({
        id: 'band_custom',
        columns: inputCustomTables.map((t) => ({
          id: `col_${t.id}`,
          span: 6 as ColumnSpan,
          tables: [t.id],
        })),
      });
    }
    return def;
  }

  const seen = new Set<LayoutTableId>();
  const bands: LayoutBandConfig[] = [];

  rawLayout.forEach((b, bIdx) => {
    if (!b || typeof b !== 'object') return;
    const bObj = b as Record<string, unknown>;
    if (!Array.isArray(bObj.columns)) return;
    const cols = bObj.columns
      .map((c, cIdx) => {
        if (!c || typeof c !== 'object') return null;
        const cObj = c as Record<string, unknown>;
        const rawSpan = Number(cObj.span);
        const span: ColumnSpan = VALID_SPANS.includes(rawSpan as ColumnSpan)
          ? (rawSpan as ColumnSpan)
          : 6;
        const tables = Array.isArray(cObj.tables)
          ? cObj.tables
              .filter((tid): tid is LayoutTableId => typeof tid === 'string' && validIds.has(tid as LayoutTableId))
              .filter((tid) => {
                if (seen.has(tid)) return false;
                seen.add(tid);
                return true;
              })
          : [];
        if (tables.length === 0) return null;
        return {
          id: typeof cObj.id === 'string' && cObj.id.trim() ? cObj.id.trim() : `col_${bIdx}_${cIdx}`,
          span,
          tables,
        };
      })
      .filter((col): col is NonNullable<typeof col> => col !== null);

    if (cols.length > 0) {
      bands.push({
        id: typeof bObj.id === 'string' && bObj.id.trim() ? bObj.id.trim() : `band_${bIdx}`,
        columns: cols,
      });
    }
  });

  // Tambahkan tabel yang belum masuk ke tata letak agar tidak pernah hilang
  const missing: LayoutTableId[] = [];
  validIds.forEach((id) => {
    if (!seen.has(id)) missing.push(id);
  });

  if (missing.length > 0) {
    missing.forEach((tid, idx) => {
      const span: ColumnSpan =
        tid === 'gramasi_upper' || tid === 'gramasi_stock' ? 12 : 6;
      bands.push({
        id: `band_missing_${idx}_${tid}`,
        columns: [{ id: `col_missing_${idx}_${tid}`, span, tables: [tid] }],
      });
    });
  }

  return bands.length > 0 ? bands : createDefaultLayout();
}

export function mergeSettings(raw: unknown): AppSettings {
  const def = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return def;
  const src = raw as Record<string, unknown>;

  const cupsSrc = (src.cups && typeof src.cups === 'object'
    ? src.cups
    : {}) as Record<string, unknown>;
  const cupsColsSrc = (cupsSrc.columns && typeof cupsSrc.columns === 'object'
    ? cupsSrc.columns
    : {}) as Record<string, unknown>;
  const cupsRowsSrc = (cupsSrc.rows && typeof cupsSrc.rows === 'object'
    ? cupsSrc.rows
    : {}) as Record<string, unknown>;

  const legacyCupRowsRecord: AppSettings['cups']['rows'] = {};
  for (const row of CUP_ROWS) {
    const dRow = def.cups.rows[row.key];
    const rSrc = (cupsRowsSrc[row.key] && typeof cupsRowsSrc[row.key] === 'object'
      ? cupsRowsSrc[row.key]
      : {}) as Record<string, unknown>;
    let gramasiVal = '';
    if (typeof rSrc.gramasi === 'string') {
      gramasiVal = rSrc.gramasi;
    } else if (rSrc.gramasi && typeof rSrc.gramasi === 'object') {
      const gObj = rSrc.gramasi as Record<string, unknown>;
      gramasiVal =
        asString(gObj.black, '') ||
        asString(gObj.white, '') ||
        asString(gObj.other, '');
    }
    legacyCupRowsRecord[row.key] = {
      label: asNonEmptyString(rSrc.label, dRow.label),
      gramasi: gramasiVal,
    };
  }

  const defaultStandardList: DynamicProductRowSetting[] = STANDARD_CUP_ROWS.map((r) => ({
    key: r.key,
    label: legacyCupRowsRecord[r.key]?.label || r.label,
    gramasi: legacyCupRowsRecord[r.key]?.gramasi || '',
    tone: r.tone,
  }));

  const defaultAdditionalList: DynamicProductRowSetting[] = ADDITIONAL_CUP_ROWS.map((r) => ({
    key: r.key,
    label: legacyCupRowsRecord[r.key]?.label || r.label,
    gramasi: legacyCupRowsRecord[r.key]?.gramasi || '',
    tone: r.tone,
  }));

  const cupRowList = mergeDynamicProductList(cupsSrc.rowList, defaultStandardList);

  const addSrc = (src.additional && typeof src.additional === 'object'
    ? src.additional
    : {}) as Record<string, unknown>;
  const additionalRows = mergeDynamicProductList(addSrc.rows, defaultAdditionalList);

  const syncedCupRows = syncCupRowsRecord(cupRowList, additionalRows, legacyCupRowsRecord);

  const extraSrc = (src.extraMenu && typeof src.extraMenu === 'object'
    ? src.extraMenu
    : {}) as Record<string, unknown>;

  const gramasiSrc = (src.gramasi && typeof src.gramasi === 'object'
    ? src.gramasi
    : {}) as Record<string, unknown>;
  const gramasiRowsSrc = (gramasiSrc.rows && typeof gramasiSrc.rows === 'object'
    ? gramasiSrc.rows
    : {}) as Record<string, unknown>;
  const upperSrc = (gramasiSrc.upperHeaders && typeof gramasiSrc.upperHeaders === 'object'
    ? gramasiSrc.upperHeaders
    : {}) as Record<string, unknown>;
  const stockSrc = (gramasiSrc.stockHeaders && typeof gramasiSrc.stockHeaders === 'object'
    ? gramasiSrc.stockHeaders
    : {}) as Record<string, unknown>;

  const summarySrc = (src.summary && typeof src.summary === 'object'
    ? src.summary
    : {}) as Record<string, unknown>;

  const paySrc = (src.payments && typeof src.payments === 'object'
    ? src.payments
    : {}) as Record<string, unknown>;
  const legacyVMethods =
    paySrc.voucherMethods && typeof paySrc.voucherMethods === 'object'
      ? (paySrc.voucherMethods as Record<string, unknown>)
      : undefined;
  const legacyCMethods =
    paySrc.cardMethods && typeof paySrc.cardMethods === 'object'
      ? (paySrc.cardMethods as Record<string, unknown>)
      : undefined;

  const tblNamesSrc = (src.tableNames && typeof src.tableNames === 'object'
    ? src.tableNames
    : {}) as Record<string, unknown>;
  const tableNames: TableNamesSetting = {
    yogulato: asNonEmptyString(tblNamesSrc.yogulato, def.tableNames.yogulato),
    gramasiUpper: asNonEmptyString(tblNamesSrc.gramasiUpper, def.tableNames.gramasiUpper),
    gramasiStock: asNonEmptyString(tblNamesSrc.gramasiStock, def.tableNames.gramasiStock),
    summary: asNonEmptyString(tblNamesSrc.summary, def.tableNames.summary),
    rtbGrb: asNonEmptyString(tblNamesSrc.rtbGrb, def.tableNames.rtbGrb),
  };

  const cellModes: Record<string, CellMode> = { ...def.cellModes };
  if (src.cellModes && typeof src.cellModes === 'object') {
    for (const [k, v] of Object.entries(src.cellModes as Record<string, unknown>)) {
      if (v === 'input' || v === 'formula') {
        cellModes[k] = v;
      }
    }
  }

  const customTables = mergeCustomTables(src.customTables);
  const customPages = mergeCustomPages(src.customPages, customTables);
  const pageOwnedIds = new Set<LayoutTableId>();
  for (const page of customPages) {
    for (const band of page.layout) {
      for (const col of band.columns) {
        for (const tid of col.tables) {
          pageOwnedIds.add(tid);
        }
      }
    }
  }
  const layout = normalizeLayout(src.layout, customTables, pageOwnedIds);

  const pageLabelsSrc = (src.pageLabels && typeof src.pageLabels === 'object'
    ? src.pageLabels
    : {}) as Record<string, unknown>;
  const pageLabels: PageLabelsSetting = {
    settingsHeading: asNonEmptyString(
      pageLabelsSrc.settingsHeading,
      def.pageLabels.settingsHeading
    ),
    inputTabLabel: asNonEmptyString(pageLabelsSrc.inputTabLabel, def.pageLabels.inputTabLabel),
    monitoringTabLabel: asNonEmptyString(
      pageLabelsSrc.monitoringTabLabel,
      def.pageLabels.monitoringTabLabel
    ),
    salesBotolTabLabel: asNonEmptyString(
      pageLabelsSrc.salesBotolTabLabel,
      def.pageLabels.salesBotolTabLabel
    ),
    wasteRerunTabLabel: asNonEmptyString(
      pageLabelsSrc.wasteRerunTabLabel,
      def.pageLabels.wasteRerunTabLabel
    ),
    persentaseTabLabel: asNonEmptyString(
      pageLabelsSrc.persentaseTabLabel,
      def.pageLabels.persentaseTabLabel
    ),
    dsaTabLabel: (() => {
      const raw = asNonEmptyString(pageLabelsSrc.dsaTabLabel, def.pageLabels.dsaTabLabel);
      return raw.trim().toUpperCase() === 'DSA' ? 'Monthly Report Operational' : raw;
    })(),
    excelTabLabel: asNonEmptyString(pageLabelsSrc.excelTabLabel, def.pageLabels.excelTabLabel),
    fileNamesTabLabel: asNonEmptyString(
      pageLabelsSrc.fileNamesTabLabel,
      def.pageLabels.fileNamesTabLabel
    ),
    formCardTitle: asNonEmptyString(pageLabelsSrc.formCardTitle, def.pageLabels.formCardTitle),
    dateLabel: asNonEmptyString(pageLabelsSrc.dateLabel, def.pageLabels.dateLabel),
    noteLabel: asNonEmptyString(pageLabelsSrc.noteLabel, def.pageLabels.noteLabel),
  };

  const monLabelsSrc = (src.monitoringLabels && typeof src.monitoringLabels === 'object'
    ? src.monitoringLabels
    : {}) as Record<string, unknown>;
  const monGroupsSrc = (monLabelsSrc.groups && typeof monLabelsSrc.groups === 'object'
    ? monLabelsSrc.groups
    : {}) as Record<string, unknown>;
  const monRmSrc = (monLabelsSrc.rawMaterials && typeof monLabelsSrc.rawMaterials === 'object'
    ? monLabelsSrc.rawMaterials
    : {}) as Record<string, unknown>;

  const monitoringLabels: MonitoringLabelsSetting = {
    pageTitle: asNonEmptyString(monLabelsSrc.pageTitle, def.monitoringLabels.pageTitle),
    excelTitle: asNonEmptyString(monLabelsSrc.excelTitle, def.monitoringLabels.excelTitle),
    tabColumnHeader: asNonEmptyString(
      monLabelsSrc.tabColumnHeader,
      def.monitoringLabels.tabColumnHeader
    ),
    colHeader: asNonEmptyString(monLabelsSrc.colHeader, def.monitoringLabels.colHeader),
    hariTglHeader: asNonEmptyString(
      monLabelsSrc.hariTglHeader,
      def.monitoringLabels.hariTglHeader
    ),
    fxRowLabel: asNonEmptyString(monLabelsSrc.fxRowLabel, def.monitoringLabels.fxRowLabel),
    totalRowLabel: asNonEmptyString(
      monLabelsSrc.totalRowLabel,
      def.monitoringLabels.totalRowLabel
    ),
    menuTitle: asNonEmptyString(monLabelsSrc.menuTitle, def.monitoringLabels.menuTitle),
    menuTotalLabel: asNonEmptyString(
      monLabelsSrc.menuTotalLabel,
      def.monitoringLabels.menuTotalLabel
    ),
    smoothiesRowLabel: asNonEmptyString(
      monLabelsSrc.smoothiesRowLabel,
      def.monitoringLabels.smoothiesRowLabel
    ),
    collagenRowLabel: asNonEmptyString(
      monLabelsSrc.collagenRowLabel,
      def.monitoringLabels.collagenRowLabel
    ),
    bannerProduksi: asNonEmptyString(
      monLabelsSrc.bannerProduksi,
      def.monitoringLabels.bannerProduksi
    ),
    bannerHasilJadi: asNonEmptyString(
      monLabelsSrc.bannerHasilJadi,
      def.monitoringLabels.bannerHasilJadi
    ),
    bannerWajib1: asNonEmptyString(monLabelsSrc.bannerWajib1, def.monitoringLabels.bannerWajib1),
    bannerWajib2: asNonEmptyString(monLabelsSrc.bannerWajib2, def.monitoringLabels.bannerWajib2),
    bannerSelisih: asNonEmptyString(
      monLabelsSrc.bannerSelisih,
      def.monitoringLabels.bannerSelisih
    ),
    bannerBahanBaku: asNonEmptyString(
      monLabelsSrc.bannerBahanBaku,
      def.monitoringLabels.bannerBahanBaku
    ),
    bannerSatuanGr: asNonEmptyString(
      monLabelsSrc.bannerSatuanGr,
      def.monitoringLabels.bannerSatuanGr
    ),
    variantBs: asNonEmptyString(monLabelsSrc.variantBs, def.monitoringLabels.variantBs),
    variantWz: asNonEmptyString(monLabelsSrc.variantWz, def.monitoringLabels.variantWz),
    variantOther: asNonEmptyString(monLabelsSrc.variantOther, def.monitoringLabels.variantOther),
    subBtl: asNonEmptyString(monLabelsSrc.subBtl, def.monitoringLabels.subBtl),
    subGram: asNonEmptyString(monLabelsSrc.subGram, def.monitoringLabels.subGram),
    subStock: asNonEmptyString(monLabelsSrc.subStock, def.monitoringLabels.subStock),
    subMasuk: asNonEmptyString(monLabelsSrc.subMasuk, def.monitoringLabels.subMasuk),
    subTerpakai: asNonEmptyString(monLabelsSrc.subTerpakai, def.monitoringLabels.subTerpakai),
    groups: {
      produksiBatch: asNonEmptyString(
        monGroupsSrc.produksiBatch,
        def.monitoringLabels.groups.produksiBatch
      ),
      transferInBtl: asNonEmptyString(
        monGroupsSrc.transferInBtl,
        def.monitoringLabels.groups.transferInBtl
      ),
      transferOutBtl: asNonEmptyString(
        monGroupsSrc.transferOutBtl,
        def.monitoringLabels.groups.transferOutBtl
      ),
      transferInGram: asNonEmptyString(
        monGroupsSrc.transferInGram,
        def.monitoringLabels.groups.transferInGram
      ),
      produksiFisik: asNonEmptyString(
        monGroupsSrc.produksiFisik,
        def.monitoringLabels.groups.produksiFisik
      ),
      perhitunganSistem: asNonEmptyString(
        monGroupsSrc.perhitunganSistem,
        def.monitoringLabels.groups.perhitunganSistem
      ),
      penjualan: asNonEmptyString(monGroupsSrc.penjualan, def.monitoringLabels.groups.penjualan),
      stockAktualBs: asNonEmptyString(
        monGroupsSrc.stockAktualBs,
        def.monitoringLabels.groups.stockAktualBs
      ),
      stockAktualWz: asNonEmptyString(
        monGroupsSrc.stockAktualWz,
        def.monitoringLabels.groups.stockAktualWz
      ),
      stockAktualOther: asNonEmptyString(
        monGroupsSrc.stockAktualOther,
        def.monitoringLabels.groups.stockAktualOther
      ),
      totalStock: asNonEmptyString(monGroupsSrc.totalStock, def.monitoringLabels.groups.totalStock),
      rerunQty: asNonEmptyString(monGroupsSrc.rerunQty, def.monitoringLabels.groups.rerunQty),
      selisihPenjualan: asNonEmptyString(
        monGroupsSrc.selisihPenjualan,
        def.monitoringLabels.groups.selisihPenjualan
      ),
      aktualVsSistemQty: asNonEmptyString(
        monGroupsSrc.aktualVsSistemQty,
        def.monitoringLabels.groups.aktualVsSistemQty
      ),
      konversiBotol: asNonEmptyString(
        monGroupsSrc.konversiBotol,
        def.monitoringLabels.groups.konversiBotol
      ),
      aktualVsSistemPct: asNonEmptyString(
        monGroupsSrc.aktualVsSistemPct,
        def.monitoringLabels.groups.aktualVsSistemPct
      ),
      totalVsUsage: asNonEmptyString(
        monGroupsSrc.totalVsUsage,
        def.monitoringLabels.groups.totalVsUsage
      ),
      variance: asNonEmptyString(monGroupsSrc.variance, def.monitoringLabels.groups.variance),
    },
    rawMaterials: {
      bubuk_yogurt: asNonEmptyString(
        monRmSrc.bubuk_yogurt,
        def.monitoringLabels.rawMaterials.bubuk_yogurt
      ),
      bubuk_stevia: asNonEmptyString(
        monRmSrc.bubuk_stevia,
        def.monitoringLabels.rawMaterials.bubuk_stevia
      ),
      light_cream: asNonEmptyString(
        monRmSrc.light_cream,
        def.monitoringLabels.rawMaterials.light_cream
      ),
      pasta_charcoal: asNonEmptyString(
        monRmSrc.pasta_charcoal,
        def.monitoringLabels.rawMaterials.pasta_charcoal
      ),
      pasta_strawberry: asNonEmptyString(
        monRmSrc.pasta_strawberry,
        def.monitoringLabels.rawMaterials.pasta_strawberry
      ),
      susu_fresh_milk: asNonEmptyString(
        monRmSrc.susu_fresh_milk,
        def.monitoringLabels.rawMaterials.susu_fresh_milk
      ),
      air_galon: asNonEmptyString(monRmSrc.air_galon, def.monitoringLabels.rawMaterials.air_galon),
    },
  };

  const exSrc = (src.excelExport && typeof src.excelExport === 'object'
    ? src.excelExport
    : {}) as Record<string, unknown>;
  const exMonSrc = (exSrc.monitoring && typeof exSrc.monitoring === 'object'
    ? exSrc.monitoring
    : {}) as Record<string, unknown>;
  const exMonColSrc = (exMonSrc.colors && typeof exMonSrc.colors === 'object'
    ? exMonSrc.colors
    : {}) as Record<string, unknown>;
  const exWrSrc = (exSrc.wasteRerun && typeof exSrc.wasteRerun === 'object'
    ? exSrc.wasteRerun
    : {}) as Record<string, unknown>;
  const defEx = def.excelExport;
  const rawDec = Number(exWrSrc.numberDecimals);
  const numberDecimals: 0 | 2 | 3 = rawDec === 0 || rawDec === 2 || rawDec === 3 ? rawDec : 3;

  const excelExport: ExcelExportSettings = {
    monitoring: {
      sheetName: asNonEmptyString(exMonSrc.sheetName, defEx.monitoring.sheetName),
      fileNamePrefix: asNonEmptyString(exMonSrc.fileNamePrefix, defEx.monitoring.fileNamePrefix),
      titleText: asNonEmptyString(exMonSrc.titleText, monitoringLabels.excelTitle),
      showTitleRow: asBool(exMonSrc.showTitleRow, defEx.monitoring.showTitleRow),
      showGridLines: asBool(exMonSrc.showGridLines, defEx.monitoring.showGridLines),
      showTotalRow: asBool(exMonSrc.showTotalRow, defEx.monitoring.showTotalRow),
      showRerunPctRow: asBool(exMonSrc.showRerunPctRow, defEx.monitoring.showRerunPctRow),
      showMenuSection: asBool(exMonSrc.showMenuSection, defEx.monitoring.showMenuSection),
      bulanPrefix: asNonEmptyString(exMonSrc.bulanPrefix, defEx.monitoring.bulanPrefix),
      storePrefix: asNonEmptyString(exMonSrc.storePrefix, defEx.monitoring.storePrefix),
      hariTglHeader: asNonEmptyString(exMonSrc.hariTglHeader, monitoringLabels.hariTglHeader),
      totalRowLabel: asNonEmptyString(exMonSrc.totalRowLabel, monitoringLabels.totalRowLabel),
      menuTitle: asNonEmptyString(exMonSrc.menuTitle, monitoringLabels.menuTitle),
      menuTotalLabel: asNonEmptyString(exMonSrc.menuTotalLabel, monitoringLabels.menuTotalLabel),
      smoothiesRowLabel: asNonEmptyString(
        exMonSrc.smoothiesRowLabel,
        monitoringLabels.smoothiesRowLabel
      ),
      collagenRowLabel: asNonEmptyString(
        exMonSrc.collagenRowLabel,
        monitoringLabels.collagenRowLabel
      ),
      fontName: asFontName(exMonSrc.fontName, defEx.monitoring.fontName),
      fontSize: asClampedNumber(exMonSrc.fontSize, 8, 12, defEx.monitoring.fontSize),
      titleFontSize: asClampedNumber(exMonSrc.titleFontSize, 10, 16, defEx.monitoring.titleFontSize),
      borderStyle: asBorderStyle(exMonSrc.borderStyle, defEx.monitoring.borderStyle),
      headerColWidth: asClampedNumber(
        exMonSrc.headerColWidth,
        14,
        45,
        defEx.monitoring.headerColWidth
      ),
      dataColWidth: asClampedNumber(exMonSrc.dataColWidth, 5, 30, defEx.monitoring.dataColWidth),
      colWidths: (() => {
        const result: Record<number, number> = {};
        if (exMonSrc.colWidths && typeof exMonSrc.colWidths === 'object') {
          for (const [k, v] of Object.entries(exMonSrc.colWidths as Record<string, unknown>)) {
            const idx = Number(k);
            if (Number.isInteger(idx) && idx >= 1 && idx <= 78) {
              const num = Number(v);
              if (Number.isFinite(num)) {
                result[idx] = Math.round(Math.min(50, Math.max(2.5, num)) * 2) / 2;
              }
            }
          }
        }
        return result;
      })(),
      rowHeight: asClampedNumber(exMonSrc.rowHeight, 14, 34, defEx.monitoring.rowHeight),
      colors: {
        bannerOrange: asHexColor(exMonColSrc.bannerOrange, defEx.monitoring.colors.bannerOrange),
        fisikCyan: asHexColor(exMonColSrc.fisikCyan, defEx.monitoring.colors.fisikCyan),
        penjualanGreen: asHexColor(
          exMonColSrc.penjualanGreen,
          defEx.monitoring.colors.penjualanGreen
        ),
        stockBsGrey: asHexColor(exMonColSrc.stockBsGrey, defEx.monitoring.colors.stockBsGrey),
        menuAltGrey: asHexColor(exMonColSrc.menuAltGrey, defEx.monitoring.colors.menuAltGrey),
        totalYellow: asHexColor(exMonColSrc.totalYellow, defEx.monitoring.colors.totalYellow),
        stockYellowSoft: asHexColor(
          exMonColSrc.stockYellowSoft,
          defEx.monitoring.colors.stockYellowSoft
        ),
        pinkHeader: asHexColor(exMonColSrc.pinkHeader, defEx.monitoring.colors.pinkHeader),
        alertRed: asHexColor(exMonColSrc.alertRed, defEx.monitoring.colors.alertRed),
        blackHeader: asHexColor(exMonColSrc.blackHeader, defEx.monitoring.colors.blackHeader),
      },
    },
    wasteRerun: {
      sheetName: asNonEmptyString(exWrSrc.sheetName, defEx.wasteRerun.sheetName),
      fileNamePrefix: asNonEmptyString(exWrSrc.fileNamePrefix, defEx.wasteRerun.fileNamePrefix),
      outletPrefix: asNonEmptyString(exWrSrc.outletPrefix, defEx.wasteRerun.outletPrefix),
      periodPrefix: asNonEmptyString(exWrSrc.periodPrefix, defEx.wasteRerun.periodPrefix),
      tglHeader: asNonEmptyString(exWrSrc.tglHeader, defEx.wasteRerun.tglHeader),
      hariHeader: asNonEmptyString(exWrSrc.hariHeader, defEx.wasteRerun.hariHeader),
      leftTitle: asNonEmptyString(exWrSrc.leftTitle, defEx.wasteRerun.leftTitle),
      rightTitle: asNonEmptyString(exWrSrc.rightTitle, defEx.wasteRerun.rightTitle),
      blackHeader: asNonEmptyString(exWrSrc.blackHeader, defEx.wasteRerun.blackHeader),
      whiteHeader: asNonEmptyString(exWrSrc.whiteHeader, defEx.wasteRerun.whiteHeader),
      extraHeader: asNonEmptyString(exWrSrc.extraHeader, defEx.wasteRerun.extraHeader),
      weekLabel: asNonEmptyString(exWrSrc.weekLabel, defEx.wasteRerun.weekLabel),
      totalLabel: asNonEmptyString(exWrSrc.totalLabel, defEx.wasteRerun.totalLabel),
      showGridLines: asBool(exWrSrc.showGridLines, defEx.wasteRerun.showGridLines),
      showRightTable: asBool(exWrSrc.showRightTable, defEx.wasteRerun.showRightTable),
      showMonthlyTotal: asBool(exWrSrc.showMonthlyTotal, defEx.wasteRerun.showMonthlyTotal),
      fontName: asFontName(exWrSrc.fontName, defEx.wasteRerun.fontName),
      fontSize: asClampedNumber(exWrSrc.fontSize, 8, 13, defEx.wasteRerun.fontSize),
      rowHeight: asClampedNumber(exWrSrc.rowHeight, 14, 34, defEx.wasteRerun.rowHeight),
      borderStyle: asBorderStyle(exWrSrc.borderStyle, defEx.wasteRerun.borderStyle),
      headerColor: asHexColor(exWrSrc.headerColor, defEx.wasteRerun.headerColor),
      totalColor: asHexColor(exWrSrc.totalColor, defEx.wasteRerun.totalColor),
      totalTextColor: asHexColor(exWrSrc.totalTextColor, defEx.wasteRerun.totalTextColor),
      numberDecimals,
      colWidths: (() => {
        const result: Record<string, number> = { ...defEx.wasteRerun.colWidths };
        if (exWrSrc.colWidths && typeof exWrSrc.colWidths === 'object') {
          for (const [k, v] of Object.entries(exWrSrc.colWidths as Record<string, unknown>)) {
            if (/^[A-K]$/.test(k)) {
              const num = Number(v);
              if (Number.isFinite(num)) {
                result[k] = Math.round(Math.min(40, Math.max(2.5, num)) * 2) / 2;
              }
            }
          }
        }
        return result;
      })(),
    },
    persentase: (() => {
      const exPctSrc = (exSrc.persentase && typeof exSrc.persentase === 'object'
        ? exSrc.persentase
        : {}) as Record<string, unknown>;
      const defPct = defEx.persentase;
      return {
        sheetName: asNonEmptyString(exPctSrc.sheetName, defPct.sheetName),
        formulaSheetName: asNonEmptyString(exPctSrc.formulaSheetName, defPct.formulaSheetName),
        fileNamePrefix: asNonEmptyString(exPctSrc.fileNamePrefix, defPct.fileNamePrefix),
        periodPrefix: asNonEmptyString(exPctSrc.periodPrefix, defPct.periodPrefix),
        currentMonthHeader: asNonEmptyString(
          exPctSrc.currentMonthHeader,
          defPct.currentMonthHeader
        ),
        prevMonthHeader: asNonEmptyString(exPctSrc.prevMonthHeader, defPct.prevMonthHeader),
        pctHeader: asNonEmptyString(exPctSrc.pctHeader, defPct.pctHeader),
        tanggalLabel: asNonEmptyString(exPctSrc.tanggalLabel, defPct.tanggalLabel),
        salesLabel: asNonEmptyString(exPctSrc.salesLabel, defPct.salesLabel),
        tktLabel: asNonEmptyString(exPctSrc.tktLabel, defPct.tktLabel),
        aptLabel: asNonEmptyString(exPctSrc.aptLabel, defPct.aptLabel),
        regLabel: asNonEmptyString(exPctSrc.regLabel, defPct.regLabel),
        largeLabel: asNonEmptyString(exPctSrc.largeLabel, defPct.largeLabel),
        showGridLines: asBool(exPctSrc.showGridLines, defPct.showGridLines),
        showFormulaSheet: asBool(exPctSrc.showFormulaSheet, defPct.showFormulaSheet),
        fontName: asFontName(exPctSrc.fontName, defPct.fontName),
        fontSize: asClampedNumber(exPctSrc.fontSize, 8, 14, defPct.fontSize),
        rowHeight: asClampedNumber(exPctSrc.rowHeight, 14, 34, defPct.rowHeight),
        borderStyle: asBorderStyle(exPctSrc.borderStyle, defPct.borderStyle),
        headerColor: asHexColor(exPctSrc.headerColor, defPct.headerColor),
        dateColor: asHexColor(exPctSrc.dateColor, defPct.dateColor),
        colWidths: (() => {
          const result: Record<string, number> = { ...defPct.colWidths };
          if (exPctSrc.colWidths && typeof exPctSrc.colWidths === 'object') {
            for (const [k, v] of Object.entries(exPctSrc.colWidths as Record<string, unknown>)) {
              if (/^[A-N]$/.test(k)) {
                const num = Number(v);
                if (Number.isFinite(num)) {
                  result[k] = Math.round(Math.min(40, Math.max(2.5, num)) * 2) / 2;
                }
              }
            }
          }
          return result;
        })(),
      };
    })(),
    dsa: (() => {
      const exDsaSrc = (exSrc.dsa && typeof exSrc.dsa === 'object'
        ? exSrc.dsa
        : {}) as Record<string, unknown>;
      const exDsaColSrc = (exDsaSrc.colors && typeof exDsaSrc.colors === 'object'
        ? exDsaSrc.colors
        : {}) as Record<string, unknown>;
      const defDsa = defEx.dsa;
      const numTarget = Number(exDsaSrc.monthlyTarget);
      return {
        sheet1Name: asNonEmptyString(exDsaSrc.sheet1Name, defDsa.sheet1Name),
        sheet2Name: asNonEmptyString(exDsaSrc.sheet2Name, defDsa.sheet2Name),
        sheet3Name: asNonEmptyString(exDsaSrc.sheet3Name, defDsa.sheet3Name),
        fileNamePrefix: (() => {
          const raw = asNonEmptyString(exDsaSrc.fileNamePrefix, defDsa.fileNamePrefix);
          return raw.trim().toUpperCase() === 'DSA' ? 'MONTHLY-REPORT-OPERATIONAL' : raw;
        })(),
        titleSheet1: asNonEmptyString(exDsaSrc.titleSheet1, defDsa.titleSheet1),
        titleSheet3: asNonEmptyString(exDsaSrc.titleSheet3, defDsa.titleSheet3),
        monthlyTarget:
          Number.isFinite(numTarget) && numTarget >= 0 ? Math.round(numTarget) : defDsa.monthlyTarget,
        bonusDailyPct: asClampedNumber(exDsaSrc.bonusDailyPct, 0, 100, defDsa.bonusDailyPct),
        bonusMonthlyPct: asClampedNumber(exDsaSrc.bonusMonthlyPct, 0, 100, defDsa.bonusMonthlyPct),
        minTargetDays: asClampedNumber(exDsaSrc.minTargetDays, 1, 31, defDsa.minTargetDays),
        showGridLines: asBool(exDsaSrc.showGridLines, defDsa.showGridLines),
        fontName: asFontName(exDsaSrc.fontName, defDsa.fontName),
        fontSize: asClampedNumber(exDsaSrc.fontSize, 8, 12, defDsa.fontSize),
        rowHeight: asClampedNumber(exDsaSrc.rowHeight, 14, 32, defDsa.rowHeight),
        borderStyle: asBorderStyle(exDsaSrc.borderStyle, defDsa.borderStyle),
        colors: (() => {
          const isOldDefaults =
            String(exDsaColSrc.headerYellow ?? '').toUpperCase() === '#FFFF00' &&
            String(exDsaColSrc.accentOrange ?? '').toUpperCase() === '#FFC000' &&
            String(exDsaColSrc.targetTeal ?? '').toUpperCase() === '#00B0F0' &&
            String(exDsaColSrc.totalBlue ?? '').toUpperCase() === '#BDD7EE';
          if (isOldDefaults) return { ...defDsa.colors };
          return {
            headerYellow: asHexColor(exDsaColSrc.headerYellow, defDsa.colors.headerYellow),
            accentOrange: asHexColor(exDsaColSrc.accentOrange, defDsa.colors.accentOrange),
            weekAmber: asHexColor(exDsaColSrc.weekAmber, defDsa.colors.weekAmber),
            dateGreen: asHexColor(exDsaColSrc.dateGreen, defDsa.colors.dateGreen),
            weekendYellow: asHexColor(exDsaColSrc.weekendYellow, defDsa.colors.weekendYellow),
            targetTeal: asHexColor(exDsaColSrc.targetTeal, defDsa.colors.targetTeal),
            targetOlive: asHexColor(exDsaColSrc.targetOlive, defDsa.colors.targetOlive),
            totalBlue: asHexColor(exDsaColSrc.totalBlue, defDsa.colors.totalBlue),
            summaryMint: asHexColor(exDsaColSrc.summaryMint, defDsa.colors.summaryMint),
            settlementRed: asHexColor(exDsaColSrc.settlementRed, defDsa.colors.settlementRed),
            summaryGold: asHexColor(exDsaColSrc.summaryGold, defDsa.colors.summaryGold),
            deliveryGreen: asHexColor(exDsaColSrc.deliveryGreen, defDsa.colors.deliveryGreen),
          };
        })(),
        colWidths1: (() => {
          const result: Record<string, number> = {};
          if (exDsaSrc.colWidths1 && typeof exDsaSrc.colWidths1 === 'object') {
            for (const [k, v] of Object.entries(exDsaSrc.colWidths1 as Record<string, unknown>)) {
              const num = Number(v);
              if (/^[A-Z]{1,2}$/.test(k) && Number.isFinite(num)) {
                result[k] = Math.round(Math.min(40, Math.max(4, num)) * 2) / 2;
              }
            }
          }
          return result;
        })(),
        colWidths2: (() => {
          const result: Record<string, number> = {};
          if (exDsaSrc.colWidths2 && typeof exDsaSrc.colWidths2 === 'object') {
            for (const [k, v] of Object.entries(exDsaSrc.colWidths2 as Record<string, unknown>)) {
              const num = Number(v);
              if (/^[A-Z]{1,2}$/.test(k) && Number.isFinite(num)) {
                result[k] = Math.round(Math.min(40, Math.max(4, num)) * 2) / 2;
              }
            }
          }
          return result;
        })(),
        colWidths3: (() => {
          const result: Record<string, number> = {};
          if (exDsaSrc.colWidths3 && typeof exDsaSrc.colWidths3 === 'object') {
            for (const [k, v] of Object.entries(exDsaSrc.colWidths3 as Record<string, unknown>)) {
              const num = Number(v);
              if (/^[A-Z]{1,2}$/.test(k) && Number.isFinite(num)) {
                result[k] = Math.round(Math.min(40, Math.max(4, num)) * 2) / 2;
              }
            }
          }
          return result;
        })(),
      };
    })(),
    fileNaming: ((): ExcelFileNamingSettings => {
      const defFn = createDefaultExcelFileNaming();
      const fnSrc =
        exSrc.fileNaming && typeof exSrc.fileNaming === 'object'
          ? (exSrc.fileNaming as Record<string, unknown>)
          : {};
      const validKeys = new Set<ExcelFileReportKey>(DEFAULT_EXCEL_FILE_ORDER);
      const rawOrder = Array.isArray(fnSrc.order) ? fnSrc.order : [];
      const seen = new Set<ExcelFileReportKey>();
      const order: ExcelFileReportKey[] = [];
      for (const item of rawOrder) {
        const key = String(item) as ExcelFileReportKey;
        if (validKeys.has(key) && !seen.has(key)) {
          seen.add(key);
          order.push(key);
        }
      }
      for (const key of DEFAULT_EXCEL_FILE_ORDER) {
        if (!seen.has(key)) order.push(key);
      }

      const pSrc =
        fnSrc.prefixes && typeof fnSrc.prefixes === 'object'
          ? (fnSrc.prefixes as Record<string, unknown>)
          : {};
      const rawMonPrefix = asNonEmptyString(
        pSrc.monitoring ?? exMonSrc.fileNamePrefix,
        defFn.prefixes.monitoring
      );
      const rawWrPrefix = asNonEmptyString(
        pSrc.wasteRerun ?? exWrSrc.fileNamePrefix,
        defFn.prefixes.wasteRerun
      );
      const rawPctPrefix = asNonEmptyString(
        pSrc.persentase ?? (exSrc.persentase as Record<string, unknown> | undefined)?.fileNamePrefix,
        defFn.prefixes.persentase
      );
      const rawDsaPrefix = (() => {
        const v = asNonEmptyString(
          pSrc.dsa ?? (exSrc.dsa as Record<string, unknown> | undefined)?.fileNamePrefix,
          defFn.prefixes.dsa
        );
        return v.trim().toUpperCase() === 'DSA' ? 'MONTHLY-REPORT-OPERATIONAL' : v;
      })();

      const sepRaw = String(fnSrc.separator ?? defFn.separator);
      const separator: ExcelFileNamingSettings['separator'] =
        sepRaw === ' - ' || sepRaw === '-' || sepRaw === '_' ? sepRaw : defFn.separator;

      return {
        order,
        prefixes: {
          monitoring: rawMonPrefix,
          salesBotol: asNonEmptyString(pSrc.salesBotol, defFn.prefixes.salesBotol),
          wasteRerun: rawWrPrefix,
          persentase: rawPctPrefix,
          dsa: rawDsaPrefix,
        },
        includeOrderNumber:
          typeof fnSrc.includeOrderNumber === 'boolean'
            ? fnSrc.includeOrderNumber
            : defFn.includeOrderNumber,
        includeOutlet:
          typeof fnSrc.includeOutlet === 'boolean' ? fnSrc.includeOutlet : defFn.includeOutlet,
        includePeriod:
          typeof fnSrc.includePeriod === 'boolean' ? fnSrc.includePeriod : defFn.includePeriod,
        separator,
      };
    })(),
  };

  const unifiedOutletName = (() => {
    const direct = asString(src.outletName, '').trim();
    if (direct) return direct.toUpperCase();
    const sbObj =
      src.salesBotol && typeof src.salesBotol === 'object'
        ? (src.salesBotol as Record<string, unknown>)
        : null;
    const fromSb = sbObj ? asString(sbObj.outletName, '').trim() : '';
    if (fromSb) return fromSb.toUpperCase();
    const tryLegacy = (key: string, field: string): string => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return '';
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        return typeof parsed[field] === 'string' ? parsed[field].trim() : '';
      } catch {
        return '';
      }
    };
    const fromLegacySb = tryLegacy('laporan_penjualan_sales_botol_cfg_v1', 'outletName');
    if (fromLegacySb) return fromLegacySb.toUpperCase();
    const fromLegacyWr = tryLegacy('laporan_penjualan_waste_rerun_cfg_v2', 'outletName');
    if (fromLegacyWr) return fromLegacyWr.toUpperCase();
    const fromLegacyMon = tryLegacy('laporan_penjualan_monitoring_cfg_v1', 'storeName');
    if (fromLegacyMon) return fromLegacyMon.toUpperCase();
    return def.outletName;
  })();

  return {
    outletName: unifiedOutletName,
    cups: {
      header: asNonEmptyString(cupsSrc.header, def.cups.header),
      gramasiHeader: asNonEmptyString(cupsSrc.gramasiHeader, def.cups.gramasiHeader),
      columns: {
        black: asNonEmptyString(cupsColsSrc.black, def.cups.columns.black),
        white: asNonEmptyString(cupsColsSrc.white, def.cups.columns.white),
        other: asNonEmptyString(cupsColsSrc.other, def.cups.columns.other),
      },
      rows: syncedCupRows,
      rowList: cupRowList,
    },
    additional: {
      header: asNonEmptyString(addSrc.header, def.additional.header),
      qtyHeader: asNonEmptyString(addSrc.qtyHeader, def.additional.qtyHeader),
      gramasiHeader: asNonEmptyString(addSrc.gramasiHeader, def.additional.gramasiHeader),
      rows: additionalRows,
    },
    extraMenu: {
      smoothiesCollagenHeader: asNonEmptyString(
        extraSrc.smoothiesCollagenHeader,
        def.extraMenu.smoothiesCollagenHeader
      ),
      smoothiesCollagenNormalHeader: asNonEmptyString(
        extraSrc.smoothiesCollagenNormalHeader,
        def.extraMenu.smoothiesCollagenNormalHeader
      ),
      smoothiesCollagenFoodHeader: asNonEmptyString(
        extraSrc.smoothiesCollagenFoodHeader,
        def.extraMenu.smoothiesCollagenFoodHeader
      ),
      smoothiesCollagenGramasiHeader: asNonEmptyString(
        extraSrc.smoothiesCollagenGramasiHeader,
        def.extraMenu.smoothiesCollagenGramasiHeader
      ),
      smoothiesCollagenRows: mergeSimpleList(
        extraSrc.smoothiesCollagenRows,
        def.extraMenu.smoothiesCollagenRows
      ),
      yogulato100Header: asNonEmptyString(
        extraSrc.yogulato100Header,
        def.extraMenu.yogulato100Header
      ),
      yogulato330Header: asNonEmptyString(
        extraSrc.yogulato330Header,
        def.extraMenu.yogulato330Header
      ),
      yogulatoNormalHeader: asNonEmptyString(
        extraSrc.yogulatoNormalHeader,
        def.extraMenu.yogulatoNormalHeader
      ),
      yogulatoGofoodHeader: asNonEmptyString(
        extraSrc.yogulatoGofoodHeader,
        def.extraMenu.yogulatoGofoodHeader
      ),
      yogulatoGrabfoodHeader: asNonEmptyString(
        extraSrc.yogulatoGrabfoodHeader,
        def.extraMenu.yogulatoGrabfoodHeader
      ),
      yogulatoRows: mergeLabelList(
        extraSrc.yogulatoRows ?? extraSrc.yogulato100Rows ?? extraSrc.yogulato330Rows,
        def.extraMenu.yogulatoRows
      ),
    },
    gramasi: {
      rows: {
        black: asString(gramasiRowsSrc.black, def.gramasi.rows.black),
        white: asString(gramasiRowsSrc.white, def.gramasi.rows.white),
        extra: asString(gramasiRowsSrc.extra, def.gramasi.rows.extra),
      },
      upperHeaders: {
        yogurt: asNonEmptyString(upperSrc.yogurt, def.gramasi.upperHeaders.yogurt),
        gramasi: asNonEmptyString(upperSrc.gramasi, def.gramasi.upperHeaders.gramasi),
        botol: asNonEmptyString(upperSrc.botol, def.gramasi.upperHeaders.botol),
        waste: asNonEmptyString(upperSrc.waste, def.gramasi.upperHeaders.waste),
        rerun: asNonEmptyString(upperSrc.rerun, def.gramasi.upperHeaders.rerun),
        total: asNonEmptyString(upperSrc.total, def.gramasi.upperHeaders.total),
      },
      stockHeaders: {
        yogurt: asNonEmptyString(stockSrc.yogurt, def.gramasi.stockHeaders.yogurt),
        stock: asNonEmptyString(stockSrc.stock, def.gramasi.stockHeaders.stock),
        masuk: asNonEmptyString(stockSrc.masuk, def.gramasi.stockHeaders.masuk),
        sisa: asNonEmptyString(stockSrc.sisa, def.gramasi.stockHeaders.sisa),
        terpakai: asNonEmptyString(stockSrc.terpakai, def.gramasi.stockHeaders.terpakai),
        waste: asNonEmptyString(stockSrc.waste, def.gramasi.stockHeaders.waste),
        gramasi: asNonEmptyString(stockSrc.gramasi, def.gramasi.stockHeaders.gramasi),
        total: asNonEmptyString(stockSrc.total, def.gramasi.stockHeaders.total),
      },
    },
    summary: {
      salesHeader: asNonEmptyString(summarySrc.salesHeader, def.summary.salesHeader),
      totalHeader: asNonEmptyString(summarySrc.totalHeader, def.summary.totalHeader),
      grossSales: asNonEmptyString(summarySrc.grossSales, def.summary.grossSales),
      tiket: asNonEmptyString(summarySrc.tiket, def.summary.tiket),
      cash: asNonEmptyString(summarySrc.cash, def.summary.cash),
      cardEdc: asNonEmptyString(summarySrc.cardEdc, def.summary.cardEdc),
      nettSales: asNonEmptyString(summarySrc.nettSales, def.summary.nettSales),
      grbtlLabel: asNonEmptyString(summarySrc.grbtlLabel, def.summary.grbtlLabel),
      rtbtlLabel: asNonEmptyString(summarySrc.rtbtlLabel, def.summary.rtbtlLabel),
    },
    payments: {
      voucherHeader: asNonEmptyString(paySrc.voucherHeader, def.payments.voucherHeader),
      voucherTotalLabel: asNonEmptyString(
        paySrc.voucherTotalLabel,
        def.payments.voucherTotalLabel
      ),
      cardHeader: asNonEmptyString(paySrc.cardHeader, def.payments.cardHeader),
      cardBankGroupLabel: asNonEmptyString(
        paySrc.cardBankGroupLabel,
        def.payments.cardBankGroupLabel
      ),
      cardFoodGroupLabel: asNonEmptyString(
        paySrc.cardFoodGroupLabel,
        def.payments.cardFoodGroupLabel
      ),
      cardTotalLabel: asNonEmptyString(paySrc.cardTotalLabel, def.payments.cardTotalLabel),
      otherLabel: asNonEmptyString(
        paySrc.otherLabel,
        (legacyVMethods?.LAINNYA as string) || def.payments.otherLabel
      ),
      voucherOptions: mergePaymentOptions(
        paySrc.voucherOptions,
        def.payments.voucherOptions,
        legacyVMethods
      ),
      cardBankOptions: mergePaymentOptions(
        paySrc.cardBankOptions,
        def.payments.cardBankOptions,
        legacyCMethods
      ),
      cardFoodOptions: mergePaymentOptions(
        paySrc.cardFoodOptions,
        def.payments.cardFoodOptions,
        legacyCMethods
      ),
    },
    tableNames,
    pageLabels,
    monitoringLabels,
    salesBotol: (() => {
      const defSb = def.salesBotol;
      let sbSrc = (src.salesBotol && typeof src.salesBotol === 'object'
        ? src.salesBotol
        : null) as Record<string, unknown> | null;
      if (!sbSrc) {
        try {
          const legacyRaw = localStorage.getItem('laporan_penjualan_sales_botol_cfg_v1');
          if (legacyRaw) {
            const parsed = JSON.parse(legacyRaw);
            if (parsed && typeof parsed === 'object') {
              sbSrc = parsed as Record<string, unknown>;
            }
          }
        } catch {
          // ignore
        }
      }
      const s = sbSrc ?? {};
      return {
        outletName: unifiedOutletName,
        outletPrefix: asNonEmptyString(s.outletPrefix, defSb.outletPrefix),
        periodPrefix: asNonEmptyString(s.periodPrefix, defSb.periodPrefix),
        tglHeader: asNonEmptyString(s.tglHeader, defSb.tglHeader),
        grossSalesHeader: asNonEmptyString(s.grossSalesHeader, defSb.grossSalesHeader),
        botolGroupHeader: asNonEmptyString(s.botolGroupHeader, defSb.botolGroupHeader),
        blackHeader: asNonEmptyString(s.blackHeader, defSb.blackHeader),
        whiteHeader: asNonEmptyString(s.whiteHeader, defSb.whiteHeader),
        otherHeader: asNonEmptyString(s.otherHeader, defSb.otherHeader),
        rtbtlHeader: asNonEmptyString(s.rtbtlHeader, defSb.rtbtlHeader),
        totalLabel: asNonEmptyString(s.totalLabel, defSb.totalLabel),
        headerColor: asHexColor(s.headerColor, defSb.headerColor),
      };
    })(),
    excelExport,
    cellModes,
    customTables,
    customPages,
    layout,
  };
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return createDefaultSettings();
    return mergeSettings(JSON.parse(raw));
  } catch {
    return createDefaultSettings();
  }
}

export function saveSettings(settings: AppSettings): boolean {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function isCardFoodMethod(method: string, settings: AppSettings): boolean {
  return settings.payments.cardFoodOptions.some((o) => o.id === method);
}

export function isCardBankMethod(method: string, settings: AppSettings): boolean {
  return settings.payments.cardBankOptions.some((o) => o.id === method);
}

export function resolvePaymentLabel(
  method: string,
  customLabel: string,
  settings: AppSettings,
  type: 'voucher' | 'card'
): string {
  if (method === 'LAINNYA') {
    return customLabel.trim() || settings.payments.otherLabel || 'Lainnya';
  }
  if (type === 'voucher') {
    const found = settings.payments.voucherOptions.find((o) => o.id === method);
    return found?.label.trim() || method;
  }
  const foundBank = settings.payments.cardBankOptions.find((o) => o.id === method);
  if (foundBank) return foundBank.label.trim() || method;
  const foundFood = settings.payments.cardFoodOptions.find((o) => o.id === method);
  if (foundFood) return foundFood.label.trim() || method;
  return method;
}
