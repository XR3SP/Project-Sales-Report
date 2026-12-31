import { GramasiRowKey } from './sales';

export type ProductTone = 'neutral' | 'magenta' | 'green' | 'red';

export interface CupRowSetting {
  label: string;
  gramasi: string;
}

export interface DynamicProductRowSetting {
  key: string;
  label: string;
  gramasi: string;
  tone?: ProductTone;
}

export interface SimpleProductSetting {
  label: string;
  gramasi: string;
}

export interface PaymentOptionSetting {
  id: string;
  label: string;
}

export type LayoutTableId =
  | 'cups'
  | 'additional'
  | 'smoothies_collagen'
  | 'yogulato'
  | 'gramasi_upper'
  | 'gramasi_stock'
  | 'summary'
  | 'rtb_grb'
  | 'voucher'
  | 'card'
  | `custom_${string}`;

export type ColumnSpan = 3 | 4 | 5 | 6 | 7 | 8 | 12;

export interface LayoutColumnConfig {
  id: string;
  span: ColumnSpan;
  tables: LayoutTableId[];
}

export interface LayoutBandConfig {
  id: string;
  columns: LayoutColumnConfig[];
}

export interface CustomTableRowSetting {
  id: string;
  label: string;
  gramasi: string;
}

export interface CustomTableConfig {
  id: `custom_${string}`;
  title: string;
  columns: string[]; // 1..12 header kolom nilai
  hasGramasi: boolean;
  gramasiHeader?: string;
  rows: CustomTableRowSetting[];
}

export interface CustomPageConfig {
  id: `page_${string}`;
  title: string;
  layout: LayoutBandConfig[];
}

export type CellMode = 'input' | 'formula';

export interface TableNamesSetting {
  yogulato: string;
  gramasiUpper: string;
  gramasiStock: string;
  summary: string;
  rtbGrb: string;
}

export interface PageLabelsSetting {
  settingsHeading: string;
  inputTabLabel: string;
  monitoringTabLabel: string;
  salesBotolTabLabel: string;
  wasteRerunTabLabel: string;
  persentaseTabLabel: string;
  dsaTabLabel: string;
  excelTabLabel: string;
  fileNamesTabLabel: string;
  formCardTitle: string;
  dateLabel: string;
  noteLabel: string;
}

export type ExcelBorderStyle = 'thin' | 'dotted' | 'medium';
export type ExcelFontName = 'Calibri' | 'Arial' | 'Tahoma';

export interface ExcelExportMonitoringSettings {
  sheetName: string;
  fileNamePrefix: string;
  titleText: string;
  showTitleRow: boolean;
  showGridLines: boolean;
  showTotalRow: boolean;
  showRerunPctRow: boolean;
  showMenuSection: boolean;
  bulanPrefix: string;
  storePrefix: string;
  hariTglHeader: string;
  totalRowLabel: string;
  menuTitle: string;
  menuTotalLabel: string;
  smoothiesRowLabel: string;
  collagenRowLabel: string;
  fontName: ExcelFontName;
  fontSize: number;
  titleFontSize: number;
  borderStyle: ExcelBorderStyle;
  headerColWidth: number;
  dataColWidth: number;
  colWidths: Record<number, number>;
  rowHeight: number;
  colors: {
    bannerOrange: string;
    fisikCyan: string;
    penjualanGreen: string;
    stockBsGrey: string;
    menuAltGrey: string;
    totalYellow: string;
    stockYellowSoft: string;
    pinkHeader: string;
    alertRed: string;
    blackHeader: string;
  };
}

export interface ExcelExportWasteRerunSettings {
  sheetName: string;
  fileNamePrefix: string;
  outletPrefix: string;
  periodPrefix: string;
  tglHeader: string;
  hariHeader: string;
  leftTitle: string;
  rightTitle: string;
  blackHeader: string;
  whiteHeader: string;
  extraHeader: string;
  weekLabel: string;
  totalLabel: string;
  showGridLines: boolean;
  showRightTable: boolean;
  showMonthlyTotal: boolean;
  fontName: ExcelFontName;
  fontSize: number;
  rowHeight: number;
  borderStyle: ExcelBorderStyle;
  headerColor: string;
  totalColor: string;
  totalTextColor: string;
  numberDecimals: 0 | 2 | 3;
  colWidths: Record<string, number>;
}

export interface ExcelExportPersentaseSettings {
  sheetName: string;
  formulaSheetName: string;
  fileNamePrefix: string;
  periodPrefix: string;
  currentMonthHeader: string;
  prevMonthHeader: string;
  pctHeader: string;
  tanggalLabel: string;
  salesLabel: string;
  tktLabel: string;
  aptLabel: string;
  regLabel: string;
  largeLabel: string;
  showGridLines: boolean;
  showFormulaSheet: boolean;
  fontName: ExcelFontName;
  fontSize: number;
  rowHeight: number;
  borderStyle: ExcelBorderStyle;
  headerColor: string;
  dateColor: string;
  colWidths: Record<string, number>;
}

export interface ExcelExportDsaSettings {
  sheet1Name: string;
  sheet2Name: string;
  sheet3Name: string;
  fileNamePrefix: string;
  titleSheet1: string;
  titleSheet3: string;
  monthlyTarget: number;
  bonusDailyPct: number;
  bonusMonthlyPct: number;
  minTargetDays: number;
  showGridLines: boolean;
  fontName: ExcelFontName;
  fontSize: number;
  rowHeight: number;
  borderStyle: ExcelBorderStyle;
  colors: {
    headerYellow: string;
    accentOrange: string;
    weekAmber: string;
    dateGreen: string;
    weekendYellow: string;
    targetTeal: string;
    targetOlive: string;
    totalBlue: string;
    summaryMint: string;
    settlementRed: string;
    summaryGold: string;
    deliveryGreen: string;
  };
  colWidths1?: Record<string, number>;
  colWidths2?: Record<string, number>;
  colWidths3: Record<string, number>;
}

export type ExcelFileReportKey =
  | 'monitoring'
  | 'salesBotol'
  | 'wasteRerun'
  | 'persentase'
  | 'dsa';

export interface ExcelFileNamingSettings {
  order: ExcelFileReportKey[];
  prefixes: Record<ExcelFileReportKey, string>;
  includeOrderNumber: boolean;
  includeOutlet: boolean;
  includePeriod: boolean;
  separator: ' - ' | '-' | '_';
}

export interface ExcelExportSettings {
  monitoring: ExcelExportMonitoringSettings;
  wasteRerun: ExcelExportWasteRerunSettings;
  persentase: ExcelExportPersentaseSettings;
  dsa: ExcelExportDsaSettings;
  fileNaming: ExcelFileNamingSettings;
}

export interface SalesBotolSettings {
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

export interface MonitoringLabelsSetting {
  pageTitle: string;
  excelTitle: string;
  tabColumnHeader: string;
  colHeader: string;
  hariTglHeader: string;
  fxRowLabel: string;
  totalRowLabel: string;
  menuTitle: string;
  menuTotalLabel: string;
  smoothiesRowLabel: string;
  collagenRowLabel: string;
  bannerProduksi: string;
  bannerHasilJadi: string;
  bannerWajib1: string;
  bannerWajib2: string;
  bannerSelisih: string;
  bannerBahanBaku: string;
  bannerSatuanGr: string;
  variantBs: string;
  variantWz: string;
  variantOther: string;
  subBtl: string;
  subGram: string;
  subStock: string;
  subMasuk: string;
  subTerpakai: string;
  groups: {
    produksiBatch: string;
    transferInBtl: string;
    transferOutBtl: string;
    transferInGram: string;
    produksiFisik: string;
    perhitunganSistem: string;
    penjualan: string;
    stockAktualBs: string;
    stockAktualWz: string;
    stockAktualOther: string;
    totalStock: string;
    rerunQty: string;
    selisihPenjualan: string;
    aktualVsSistemQty: string;
    konversiBotol: string;
    aktualVsSistemPct: string;
    totalVsUsage: string;
    variance: string;
  };
  rawMaterials: {
    bubuk_yogurt: string;
    bubuk_stevia: string;
    light_cream: string;
    pasta_charcoal: string;
    pasta_strawberry: string;
    susu_fresh_milk: string;
    air_galon: string;
  };
}

export interface AppSettings {
  cups: {
    header: string;
    gramasiHeader: string;
    columns: {
      black: string;
      white: string;
      other: string;
    };
    rows: Record<string, CupRowSetting>; // disinkronkan otomatis untuk kompatibilitas formula & riwayat
    rowList: DynamicProductRowSetting[]; // daftar dinamis baris tabel CUPS (3 kolom)
  };
  additional: {
    header: string;
    qtyHeader: string;
    gramasiHeader: string;
    rows: DynamicProductRowSetting[]; // daftar dinamis baris tabel ADDITIONAL (quantity)
  };
  extraMenu: {
    smoothiesCollagenHeader: string;
    smoothiesCollagenNormalHeader: string;
    smoothiesCollagenFoodHeader: string;
    smoothiesCollagenGramasiHeader: string;
    smoothiesCollagenRows: SimpleProductSetting[]; // daftar dinamis Smoothies & Collagen
    yogulato100Header: string;
    yogulato330Header: string;
    yogulatoNormalHeader: string;
    yogulatoGofoodHeader: string;
    yogulatoGrabfoodHeader: string;
    yogulatoRows: string[]; // daftar dinamis bersama untuk 100ML & 330ML
  };
  gramasi: {
    rows: Record<GramasiRowKey, string>;
    upperHeaders: {
      yogurt: string;
      gramasi: string;
      botol: string;
      waste: string;
      rerun: string;
      total: string;
    };
    stockHeaders: {
      yogurt: string;
      stock: string;
      masuk: string;
      sisa: string;
      terpakai: string;
      waste: string;
      gramasi: string;
      total: string;
    };
  };
  summary: {
    salesHeader: string;
    totalHeader: string;
    grossSales: string;
    tiket: string;
    cash: string;
    cardEdc: string;
    nettSales: string;
    grbtlLabel: string;
    rtbtlLabel: string;
  };
  payments: {
    voucherHeader: string;
    voucherTotalLabel: string;
    cardHeader: string;
    cardBankGroupLabel: string;
    cardFoodGroupLabel: string;
    cardTotalLabel: string;
    otherLabel: string;
    voucherOptions: PaymentOptionSetting[];
    cardBankOptions: PaymentOptionSetting[];
    cardFoodOptions: PaymentOptionSetting[];
  };
  outletName: string;
  tableNames: TableNamesSetting;
  pageLabels: PageLabelsSetting;
  monitoringLabels: MonitoringLabelsSetting;
  salesBotol: SalesBotolSettings;
  excelExport: ExcelExportSettings;
  cellModes: Record<string, CellMode>;
  customTables: CustomTableConfig[];
  customPages: CustomPageConfig[];
  layout: LayoutBandConfig[];
}
