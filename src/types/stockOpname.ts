export type StockOpnameCategory =
  | 'YOGURT'
  | 'CUP & KEMASAN'
  | 'TOPPING & BAHAN'
  | 'LAINNYA';

export const STOCK_OPNAME_CATEGORIES: StockOpnameCategory[] = [
  'YOGURT',
  'CUP & KEMASAN',
  'TOPPING & BAHAN',
  'LAINNYA',
];

export function normalizeStockOpnameCategory(raw: unknown): StockOpnameCategory {
  if (typeof raw !== 'string') return 'LAINNYA';
  const upper = raw.trim().toUpperCase();
  if (STOCK_OPNAME_CATEGORIES.includes(upper as StockOpnameCategory)) {
    return upper as StockOpnameCategory;
  }
  return 'LAINNYA';
}

export const STOCK_OPNAME_UNITS = [
  'PCS',
  'BOTOL',
  'GRAM',
  'KG',
  'ML',
  'LITER',
  'PACK',
  'CUP',
  'DUS',
];

export interface StockOpnameSourceRef {
  kind: 'yogurt_stock' | 'cup' | 'additional';
  key: string;
}

export interface StockOpnameItem {
  id: string;
  stocklistItemId?: string;
  code?: string;
  name: string;
  category: StockOpnameCategory;
  unit: string;
  stokSistem: number;
  stokFisik: string; // string so empty '' means "belum dihitung" (distinct from 0)
  hargaSatuan: number;
  note: string;
  sourceRef?: StockOpnameSourceRef;
}

export interface StockOpnameMonth {
  month: string; // YYYY-MM
  opnameDate: string; // YYYY-MM-DD
  pic: string;
  note: string;
  items: StockOpnameItem[];
  updatedAt: string;
}

export type StockOpnameDataMap = Record<string, StockOpnameMonth>;
