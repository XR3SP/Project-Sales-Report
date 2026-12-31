export type YogurtVariantTriplet = {
  bs: string;
  wz: string;
  other: string;
};

export type TotalVsUsageInputs = {
  bs: string;
  bsPct: string;
  wz: string;
  wzPct: string;
  other: string;
  otherPct: string;
};

export type StockBtlGramPair = {
  btl: string;
  gram: string;
};

export interface RawMaterialFlow {
  stock: string;
  masuk: string;
  terpakai: string;
}

export const MONITORING_RAW_MATERIALS = [
  { key: 'bubuk_yogurt', label: 'Bubuk Frozen Yogurt', headerTone: 'white' },
  { key: 'bubuk_stevia', label: 'Bubuk Stevia', headerTone: 'white' },
  { key: 'light_cream', label: 'Light Cream Powder', headerTone: 'white' },
  { key: 'pasta_charcoal', label: 'Pasta Carcoal', headerTone: 'black' },
  { key: 'pasta_strawberry', label: 'Pasta Strawberry', headerTone: 'pink' },
  { key: 'susu_fresh_milk', label: 'Susu Fresh Milk Diamond', headerTone: 'white' },
  { key: 'air_galon', label: 'AIR GALON/AIR CLUB', headerTone: 'white' },
] as const;

export type RawMaterialKey = (typeof MONITORING_RAW_MATERIALS)[number]['key'];

export interface MonitoringDayManualInput {
  produksiBatch: YogurtVariantTriplet;
  transferInBtl: YogurtVariantTriplet;
  transferOutBtl: YogurtVariantTriplet;
  transferInGram: YogurtVariantTriplet;
  produksiFisik: YogurtVariantTriplet;
  perhitunganSistem: YogurtVariantTriplet;
  stockAktualBs?: StockBtlGramPair;
  stockAktualWz?: StockBtlGramPair;
  stockAktualOther?: StockBtlGramPair;
  totalStock: YogurtVariantTriplet;
  rerunQty: YogurtVariantTriplet;
  selisihPenjualan: YogurtVariantTriplet;
  aktualVsSistemQty: YogurtVariantTriplet;
  konversiBotol: YogurtVariantTriplet;
  aktualVsSistemPct: YogurtVariantTriplet;
  totalVsUsage: TotalVsUsageInputs;
  variance: YogurtVariantTriplet;
  rawMaterials: Record<RawMaterialKey, RawMaterialFlow>;
}

export type MonitoringDataMap = Record<string, MonitoringDayManualInput>; // key: YYYY-MM-DD

export interface MonitoringConfig {
  storeName: string;
}
