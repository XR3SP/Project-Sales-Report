import { StockOpnameCategory } from './stockOpname';

export type StocklistMovementDirection = 'out' | 'in';

export type StocklistRuleSourceKind =
  | 'cup'
  | 'additional'
  | 'smoothies_collagen'
  | 'yogulato100'
  | 'yogulato330'
  | 'stock_cell'
  | 'gramasi_cell'
  | 'custom_cell';

export interface StocklistMovementRule {
  id: string;
  direction: StocklistMovementDirection;
  kind: StocklistRuleSourceKind;
  tableId?: string;
  rowKey?: string;
  rowIndex?: number;
  column?: string;
  qtyPerUnit: number;
}

export interface StocklistUnitDetail {
  id: string;
  unit: string;
  conversionFactor: number;
  baseUnit: string;
  basePrice: number;
  sku: string;
  cubicationCm3: number;
  weightKg: number;
  defaultStock: boolean;
  defaultPurchase: boolean;
  defaultBase: boolean;
  defaultTransfer: boolean;
  defaultSales: boolean;
}

export interface StocklistItem {
  id: string;
  code: string;
  name: string;
  category: StockOpnameCategory;
  subCategory?: string;
  bomName?: string;
  requestable?: boolean;
  purchasable?: boolean;
  saleable?: boolean;
  vat?: boolean;
  luxuryItem?: boolean;
  receiptTolerancePct?: number;
  refTaxCode?: string;
  unit: string;
  stokSaatIni?: string;
  hargaSatuan: number;
  note: string;
  unitDetails?: StocklistUnitDetail[];
  rules: StocklistMovementRule[];
}

export interface StocklistConfig {
  units: string[];
  items: StocklistItem[];
}
