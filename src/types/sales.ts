export type CupColumnKey = 'black' | 'white' | 'other';

export interface CupVariantRow {
  key: string;
  label: string;
  merged: boolean;
  tone: 'neutral' | 'magenta' | 'green' | 'red';
}

export const CUP_COLUMNS: { key: CupColumnKey; label: string }[] = [
  { key: 'black', label: 'BLACK' },
  { key: 'white', label: 'WHITE' },
  { key: 'other', label: '?' },
];

export const CUP_ROWS: CupVariantRow[] = [
  { key: 'dubai_chewy', label: 'Dubai Chewy', merged: true, tone: 'magenta' },
  { key: 'regular', label: 'REGULAR', merged: false, tone: 'neutral' },
  { key: 'large', label: 'LARGE', merged: false, tone: 'neutral' },
  { key: 'riche', label: 'RICHE', merged: false, tone: 'neutral' },
  { key: 'thp_250', label: 'THP 250 GR', merged: false, tone: 'neutral' },
  { key: 'thp_500', label: 'THP 500 GR', merged: false, tone: 'neutral' },
  { key: 'bumblebee', label: 'BUMBLEBEE', merged: false, tone: 'neutral' },
  { key: 'cone_green', label: 'Cone Green', merged: false, tone: 'green' },
  { key: 'cone_red', label: 'Cone Red', merged: false, tone: 'red' },
  { key: 'pristine', label: 'PRISTINE', merged: true, tone: 'neutral' },
];

export const ADDITIONAL_CUP_ROWS: CupVariantRow[] = CUP_ROWS.filter((r) => r.merged);
export const STANDARD_CUP_ROWS: CupVariantRow[] = CUP_ROWS.filter((r) => !r.merged);

export type CupValues = Record<string, { black: number; white: number; other: number }>;

export const VOUCHER_METHODS = [
  'GRAB DINE OUT',
  'QPON',
  'TIKTOK',
  'VOUCHER SS',
  'ULTRA',
  'SAQU',
  'LAINNYA',
] as const;

export const CARD_BANK_METHODS = [
  'BCA',
  'MANDIRI',
] as const;

export const CARD_FOOD_METHODS = [
  'GO FOOD',
  'GRAB FOOD',
  'SHOPEE FOOD',
] as const;

export const CARD_METHODS = [
  ...CARD_BANK_METHODS,
  ...CARD_FOOD_METHODS,
  'LAINNYA',
] as const;

export type VoucherMethodOption = (typeof VOUCHER_METHODS)[number];
export type CardMethodOption = (typeof CARD_METHODS)[number];

export interface VoucherRow {
  id: string;
  method: string;
  customLabel: string;
  amount: number;
}

export interface CardRow {
  id: string;
  method: string;
  customLabel: string;
  amount: number;
  extra: string; // Optional secondary field for Online Food rows (e.g. Jml order / Ket.)
}

export interface SalesSummaryFigures {
  grossSales: number;
  tiket: number;
  discount: number;
  cash: number;
  cardEdc: number;
}

export type GramasiRowKey = 'black' | 'white' | 'extra';

export interface GramasiRowMeta {
  key: GramasiRowKey;
  label: string;
  tone: 'black' | 'white' | 'neutral';
}

export const GRAMASI_ROWS: GramasiRowMeta[] = [
  { key: 'black', label: 'BLACK', tone: 'black' },
  { key: 'white', label: 'WHITE', tone: 'white' },
  { key: 'extra', label: '', tone: 'neutral' },
];

export interface GramasiTableRow {
  gramasi: string;
  botol: string;
  waste: string;
  rerun: string;
}

export interface YogurtStockRow {
  stock: string;
  masuk: string;
  sisa: string;
  terpakai: string;
  waste: string;
  gramasi: string;
}

export interface GramasiData {
  gramasiTable: Record<GramasiRowKey, GramasiTableRow>;
  stockTable: Record<GramasiRowKey, YogurtStockRow>;
}

export type YogulatoGroupKey = 'yogulato100' | 'yogulato330';
export type YogulatoChannelKey = 'normal' | 'gofood' | 'grabfood';
export type SmoothiesCollagenChannelKey = 'normal' | 'goGrabfood';

export interface SmoothiesCollagenItem {
  label: string;
  normal: number;
  goGrabfood: number;
}

export interface YogulatoMenuItem {
  label: string;
  normal: number;
  gofood: number;
  grabfood: number;
}

export interface ExtraMenuData {
  smoothiesCollagen: SmoothiesCollagenItem[]; // 8 baris (2 Smoothies + 6 Collagen)
  yogulato100: YogulatoMenuItem[]; // 4 baris (100 ml: normal, gofood, grabfood)
  yogulato330: YogulatoMenuItem[]; // 4 baris (330 ml: normal, gofood, grabfood)
}

export interface SalesEntry {
  id: string;
  date: string; // YYYY-MM-DD
  cups: CupValues;
  totalUnits: number;
  summary: SalesSummaryFigures;
  vouchers: VoucherRow[];
  cards: CardRow[];
  totalVoucher: number;
  totalCard: number;
  voucherCardTotal: number;
  edcDiff: number; // cardEdc - (totalVoucher + totalCard)
  nettSales: number; // grossSales - discount
  gramasi?: GramasiData;
  extraMenu?: ExtraMenuData;
  customTables?: Record<string, Record<string, number[]>>;
  grbtl?: number;
  rtbtl?: number;
  note: string;
  createdAt: string;
}

export type SortField = 'date' | 'totalUnits' | 'grossSales' | 'nettSales' | 'voucherCardTotal';
export type SortDirection = 'asc' | 'desc';
export type DateRangeFilter = 'all' | 'today' | '7days' | 'month';
export type EdcStatusFilter = 'all' | 'matched' | 'mismatch';
