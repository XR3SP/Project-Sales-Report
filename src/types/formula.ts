import { GramasiRowKey } from './sales';

export type FormulaGroupKey = 'summary' | 'rtb_grb' | 'gramasi_upper' | 'gramasi_stock';

export type BuiltinFormulaTargetId =
  | 'summary_grossSales'
  | 'summary_tiket'
  | 'summary_cash'
  | 'summary_cardEdc'
  | 'summary_nettSales'
  | 'grbtl'
  | 'rtbtl'
  | 'gramasi_black_gramasi'
  | 'gramasi_white_gramasi'
  | 'gramasi_extra_gramasi'
  | 'gramasi_black_botol'
  | 'gramasi_white_botol'
  | 'gramasi_extra_botol'
  | 'gramasi_black_waste'
  | 'gramasi_white_waste'
  | 'gramasi_extra_waste'
  | 'gramasi_black_rerun'
  | 'gramasi_white_rerun'
  | 'gramasi_extra_rerun'
  | 'stock_black_stock'
  | 'stock_white_stock'
  | 'stock_extra_stock'
  | 'stock_black_masuk'
  | 'stock_white_masuk'
  | 'stock_extra_masuk'
  | 'stock_black_sisa'
  | 'stock_white_sisa'
  | 'stock_extra_sisa'
  | 'stock_black_terpakai'
  | 'stock_white_terpakai'
  | 'stock_extra_terpakai'
  | 'stock_black_waste'
  | 'stock_white_waste'
  | 'stock_extra_waste'
  | 'stock_black_gramasi'
  | 'stock_white_gramasi'
  | 'stock_extra_gramasi';

export type FormulaTargetId = BuiltinFormulaTargetId | string;

export type FormulaOperator = '+' | '-' | '×' | '÷';

export type FormulaSourceKind =
  | 'cup'
  | 'additional'
  | 'smoothies_collagen'
  | 'yogulato100'
  | 'yogulato330'
  | 'gramasi_cell'
  | 'stock_cell'
  | 'monitoring_cell'
  | 'custom_cell'
  | 'sales_field'
  | 'formula_ref'
  | 'constant';

export type GramasiCellField = 'gramasi' | 'botol' | 'waste' | 'rerun';
export type StockCellField = 'stock' | 'masuk' | 'sisa' | 'terpakai' | 'waste' | 'gramasi';
export type SalesRefField =
  | 'grossSales'
  | 'tiket'
  | 'cash'
  | 'cardEdc'
  | 'nettSales'
  | 'totalVoucher'
  | 'totalCard'
  | 'totalUnits'
  | 'totalAdditionalUnits'
  | 'entryCount';

export interface FormulaTerm {
  id: string;
  operator: FormulaOperator;
  kind: FormulaSourceKind;
  tableId?: string;
  rowKey?: string;
  rowIndex?: number;
  column?: string;
  useProductGramasi?: boolean;
  multiplier: string;
  constantValue?: string;
}

export type FormulaResultMode = 'exact' | 'round' | 'floor' | 'ceil' | 'modulo';

export const FORMULA_RESULT_MODES: {
  value: FormulaResultMode;
  label: string;
  hint: string;
}[] = [
  { value: 'exact', label: 'Normal (desimal)', hint: 'contoh: 2700 ÷ 1000 = 2,7' },
  { value: 'round', label: 'Bulatkan terdekat', hint: 'contoh: 2700 ÷ 1000 = 3' },
  { value: 'floor', label: 'Bulatkan ke bawah', hint: 'contoh: 2700 ÷ 1000 = 2' },
  { value: 'ceil', label: 'Bulatkan ke atas', hint: 'contoh: 2100 ÷ 1000 = 3' },
  { value: 'modulo', label: 'Sisa bagi (modulo)', hint: 'contoh: 2700 mod 1000 = 700' },
];

export interface FormulaRule {
  enabled: boolean;
  terms: FormulaTerm[];
  divisor: string;
  resultMode?: FormulaResultMode;
}

export type FormulaConfig = Record<string, FormulaRule>;

export interface FormulaTargetMeta {
  id: BuiltinFormulaTargetId;
  group: FormulaGroupKey;
  rowKey?: GramasiRowKey;
  field?: GramasiCellField | StockCellField;
}

export const FORMULA_GROUPS: { key: FormulaGroupKey; title: string; description: string }[] = [
  {
    key: 'summary',
    title: 'Ringkasan Sales',
    description: 'Target hasil ringkasan Gross Sales, Tiket, Cash, Card EDC, dan Nett Sales.',
  },
  {
    key: 'rtb_grb',
    title: 'GRBTL & RTBTL',
    description: 'Target hasil ringkasan botol di samping Ringkasan Sales.',
  },
  {
    key: 'gramasi_upper',
    title: 'Tabel GRAMASI (Atas)',
    description: 'Kolom Gramasi, Botol, Waste, dan Rerun per varian yogurt.',
  },
  {
    key: 'gramasi_stock',
    title: 'Tabel Stok Yogurt (Bawah)',
    description: 'Kolom Stock, Masuk, Sisa, Terpakai, Waste, dan Gramasi pada tabel stok yogurt.',
  },
];

export const FORMULA_TARGETS: FormulaTargetMeta[] = [
  { id: 'summary_grossSales', group: 'summary' },
  { id: 'summary_tiket', group: 'summary' },
  { id: 'summary_cash', group: 'summary' },
  { id: 'summary_cardEdc', group: 'summary' },
  { id: 'summary_nettSales', group: 'summary' },

  { id: 'grbtl', group: 'rtb_grb' },
  { id: 'rtbtl', group: 'rtb_grb' },

  { id: 'gramasi_black_gramasi', group: 'gramasi_upper', rowKey: 'black', field: 'gramasi' },
  { id: 'gramasi_white_gramasi', group: 'gramasi_upper', rowKey: 'white', field: 'gramasi' },
  { id: 'gramasi_extra_gramasi', group: 'gramasi_upper', rowKey: 'extra', field: 'gramasi' },

  { id: 'gramasi_black_botol', group: 'gramasi_upper', rowKey: 'black', field: 'botol' },
  { id: 'gramasi_white_botol', group: 'gramasi_upper', rowKey: 'white', field: 'botol' },
  { id: 'gramasi_extra_botol', group: 'gramasi_upper', rowKey: 'extra', field: 'botol' },

  { id: 'gramasi_black_waste', group: 'gramasi_upper', rowKey: 'black', field: 'waste' },
  { id: 'gramasi_white_waste', group: 'gramasi_upper', rowKey: 'white', field: 'waste' },
  { id: 'gramasi_extra_waste', group: 'gramasi_upper', rowKey: 'extra', field: 'waste' },

  { id: 'gramasi_black_rerun', group: 'gramasi_upper', rowKey: 'black', field: 'rerun' },
  { id: 'gramasi_white_rerun', group: 'gramasi_upper', rowKey: 'white', field: 'rerun' },
  { id: 'gramasi_extra_rerun', group: 'gramasi_upper', rowKey: 'extra', field: 'rerun' },

  { id: 'stock_black_stock', group: 'gramasi_stock', rowKey: 'black', field: 'stock' },
  { id: 'stock_white_stock', group: 'gramasi_stock', rowKey: 'white', field: 'stock' },
  { id: 'stock_extra_stock', group: 'gramasi_stock', rowKey: 'extra', field: 'stock' },

  { id: 'stock_black_masuk', group: 'gramasi_stock', rowKey: 'black', field: 'masuk' },
  { id: 'stock_white_masuk', group: 'gramasi_stock', rowKey: 'white', field: 'masuk' },
  { id: 'stock_extra_masuk', group: 'gramasi_stock', rowKey: 'extra', field: 'masuk' },

  { id: 'stock_black_sisa', group: 'gramasi_stock', rowKey: 'black', field: 'sisa' },
  { id: 'stock_white_sisa', group: 'gramasi_stock', rowKey: 'white', field: 'sisa' },
  { id: 'stock_extra_sisa', group: 'gramasi_stock', rowKey: 'extra', field: 'sisa' },

  { id: 'stock_black_terpakai', group: 'gramasi_stock', rowKey: 'black', field: 'terpakai' },
  { id: 'stock_white_terpakai', group: 'gramasi_stock', rowKey: 'white', field: 'terpakai' },
  { id: 'stock_extra_terpakai', group: 'gramasi_stock', rowKey: 'extra', field: 'terpakai' },

  { id: 'stock_black_waste', group: 'gramasi_stock', rowKey: 'black', field: 'waste' },
  { id: 'stock_white_waste', group: 'gramasi_stock', rowKey: 'white', field: 'waste' },
  { id: 'stock_extra_waste', group: 'gramasi_stock', rowKey: 'extra', field: 'waste' },

  { id: 'stock_black_gramasi', group: 'gramasi_stock', rowKey: 'black', field: 'gramasi' },
  { id: 'stock_white_gramasi', group: 'gramasi_stock', rowKey: 'white', field: 'gramasi' },
  { id: 'stock_extra_gramasi', group: 'gramasi_stock', rowKey: 'extra', field: 'gramasi' },
];

export const FORMULA_SOURCE_KINDS: { value: FormulaSourceKind; label: string }[] = [
  { value: 'cup', label: 'Produk CUPS' },
  { value: 'additional', label: 'Additional' },
  { value: 'smoothies_collagen', label: 'Smoothies & Collagen' },
  { value: 'yogulato100', label: 'Yogulato 100ML' },
  { value: 'yogulato330', label: 'Yogulato 330ML' },
  { value: 'gramasi_cell', label: 'Tabel GRAMASI (Atas)' },
  { value: 'stock_cell', label: 'Tabel Stok Yogurt (Bawah)' },
  { value: 'monitoring_cell', label: 'Monitoring Produksi' },
  { value: 'custom_cell', label: 'Tabel Kustom / Halaman' },
  { value: 'formula_ref', label: 'Hasil Formula Lain' },
  { value: 'sales_field', label: 'Ringkasan Sales' },
  { value: 'constant', label: 'Angka Tetap' },
];

export type MonitoringGroupKind = 'triplet' | 'stock_pair' | 'usage_6' | 'raw_material';

export interface MonitoringFormulaGroupMeta {
  key: string;
  label: string;
  kind: MonitoringGroupKind;
}

export const MONITORING_FORMULA_GROUPS: MonitoringFormulaGroupMeta[] = [
  { key: 'produksiBatch', label: 'PRODUKSI / BACTH', kind: 'triplet' },
  { key: 'transferInBtl', label: 'TRANSFER IN (BTL)', kind: 'triplet' },
  { key: 'transferOutBtl', label: 'TRANSFER OUT (BTL)', kind: 'triplet' },
  { key: 'transferInGram', label: 'TRANSFER IN', kind: 'triplet' },
  { key: 'produksiFisik', label: 'PRODUKSI SESUAI FISIK', kind: 'triplet' },
  { key: 'perhitunganSistem', label: 'PERHITUNGAN SISTEM', kind: 'triplet' },
  { key: 'penjualan', label: 'penjualan', kind: 'triplet' },
  { key: 'stockAktualBs', label: 'Stock Aktual BS', kind: 'stock_pair' },
  { key: 'stockAktualWz', label: 'stock Aktual WZ/WS', kind: 'stock_pair' },
  { key: 'stockAktualOther', label: 'stock Aktual PINK', kind: 'stock_pair' },
  { key: 'totalStock', label: 'TOTAL STOCK KONVERSI KE GRAM', kind: 'triplet' },
  { key: 'rerunQty', label: 'OUT RERUN', kind: 'triplet' },
  { key: 'selisihPenjualan', label: 'SELISIH PENJUALAN', kind: 'triplet' },
  { key: 'aktualVsSistemQty', label: 'AKTUAL VS SISTEM', kind: 'triplet' },
  { key: 'konversiBotol', label: 'TOTAL STOCK AKTUAL KONVERSI BOTOL', kind: 'triplet' },
  { key: 'aktualVsSistemPct', label: '% aktul vs sistem', kind: 'triplet' },
  { key: 'totalVsUsage', label: 'TOTAL VS USAGE', kind: 'usage_6' },
  { key: 'variance', label: 'variance', kind: 'triplet' },
  { key: 'rm_bubuk_yogurt', label: 'Bahan: Bubuk Frozen Yogurt', kind: 'raw_material' },
  { key: 'rm_bubuk_stevia', label: 'Bahan: Bubuk Stevia', kind: 'raw_material' },
  { key: 'rm_light_cream', label: 'Bahan: Light Cream Powder', kind: 'raw_material' },
  { key: 'rm_pasta_charcoal', label: 'Bahan: Pasta Carcoal', kind: 'raw_material' },
  { key: 'rm_pasta_strawberry', label: 'Bahan: Pasta Strawberry', kind: 'raw_material' },
  { key: 'rm_susu_fresh_milk', label: 'Bahan: Susu Fresh Milk Diamond', kind: 'raw_material' },
  { key: 'rm_air_galon', label: 'Bahan: AIR GALON/AIR CLUB', kind: 'raw_material' },
];

export function makeCustomCellId(tableId: string, rowId: string, colIndex: number): string {
  return `ct:${tableId}:${rowId}:${colIndex}`;
}

export function parseCustomCellId(
  cellId: string
): { tableId: string; rowId: string; colIndex: number } | null {
  if (!cellId.startsWith('ct:')) return null;
  const parts = cellId.split(':');
  if (parts.length !== 4) return null;
  const colIndex = Number(parts[3]);
  if (!parts[1] || !parts[2] || !Number.isInteger(colIndex) || colIndex < 0) return null;
  return {
    tableId: parts[1],
    rowId: parts[2],
    colIndex,
  };
}

export function makeMonitoringCellId(groupKey: string, subKey: string): string {
  return `mon:${groupKey}:${subKey}`;
}

export function parseMonitoringCellId(
  cellId: string
): { groupKey: string; subKey: string } | null {
  if (!cellId.startsWith('mon:')) return null;
  const parts = cellId.split(':');
  if (parts.length !== 3 || !parts[1] || !parts[2]) return null;
  return {
    groupKey: parts[1],
    subKey: parts[2],
  };
}

