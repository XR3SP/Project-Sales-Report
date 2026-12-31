import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { FormulaConfig, MONITORING_FORMULA_GROUPS, makeMonitoringCellId } from '../types/formula';
import {
  MONITORING_RAW_MATERIALS,
  MonitoringConfig,
  MonitoringDataMap,
  MonitoringDayManualInput,
  RawMaterialFlow,
  RawMaterialKey,
  StockBtlGramPair,
  TotalVsUsageInputs,
  YogurtVariantTriplet,
} from '../types/monitoring';
import {
  FormulaInputContext,
  aggregateEntriesToContext,
  evaluateFormulaTarget,
  getMonitoringSubOptions,
  parseDecimal,
} from './formulaEngine';

const MONITORING_CONFIG_KEY = 'laporan_penjualan_monitoring_cfg_v1';
const MONITORING_DATA_KEY = 'laporan_penjualan_monitoring_data_v1';

const DEFAULT_CUP_GRAMASI: Record<string, number> = {
  regular: 170,
  large: 200,
  riche: 150,
  thp_250: 250,
  thp_500: 500,
  bumblebee: 120,
  cone_green: 100,
  cone_red: 100,
  dubai_chewy: 150,
  pristine: 0,
};

const MONTH_NAMES_EN_UPPER = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
];

const ID_DAYS_UPPER = [
  'SENIN',
  'SELASA',
  'RABU',
  'KAMIS',
  'JUMAT',
  'SABTU',
  'MINGGU',
];

export function emptyTriplet(): YogurtVariantTriplet {
  return { bs: '', wz: '', other: '' };
}

export function emptyTotalVsUsage(): TotalVsUsageInputs {
  return { bs: '', bsPct: '', wz: '', wzPct: '', other: '', otherPct: '' };
}

export function createEmptyMonitoringDayInput(): MonitoringDayManualInput {
  const rawMaterials = {} as Record<RawMaterialKey, RawMaterialFlow>;
  for (const rm of MONITORING_RAW_MATERIALS) {
    rawMaterials[rm.key] = { stock: '', masuk: '', terpakai: '' };
  }
  return {
    produksiBatch: emptyTriplet(),
    transferInBtl: emptyTriplet(),
    transferOutBtl: emptyTriplet(),
    transferInGram: emptyTriplet(),
    produksiFisik: emptyTriplet(),
    perhitunganSistem: emptyTriplet(),
    totalStock: emptyTriplet(),
    rerunQty: emptyTriplet(),
    selisihPenjualan: emptyTriplet(),
    aktualVsSistemQty: emptyTriplet(),
    konversiBotol: emptyTriplet(),
    aktualVsSistemPct: emptyTriplet(),
    totalVsUsage: emptyTotalVsUsage(),
    variance: emptyTriplet(),
    rawMaterials,
  };
}

function normalizeTriplet(raw: unknown): YogurtVariantTriplet {
  if (!raw || typeof raw !== 'object') return emptyTriplet();
  const o = raw as Record<string, unknown>;
  return {
    bs: typeof o.bs === 'string' ? o.bs : '',
    wz: typeof o.wz === 'string' ? o.wz : '',
    other: typeof o.other === 'string' ? o.other : '',
  };
}

function normalizeTotalVsUsage(raw: unknown): TotalVsUsageInputs {
  if (!raw || typeof raw !== 'object') return emptyTotalVsUsage();
  const o = raw as Record<string, unknown>;
  return {
    bs: typeof o.bs === 'string' ? o.bs : '',
    bsPct: typeof o.bsPct === 'string' ? o.bsPct : '',
    wz: typeof o.wz === 'string' ? o.wz : '',
    wzPct: typeof o.wzPct === 'string' ? o.wzPct : '',
    other: typeof o.other === 'string' ? o.other : '',
    otherPct: typeof o.otherPct === 'string' ? o.otherPct : '',
  };
}

function normalizePair(raw: unknown): StockBtlGramPair | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as Record<string, unknown>;
  return {
    btl: typeof o.btl === 'string' ? o.btl : '',
    gram: typeof o.gram === 'string' ? o.gram : '',
  };
}

export function loadMonitoringConfig(): MonitoringConfig {
  try {
    const raw = localStorage.getItem(MONITORING_CONFIG_KEY);
    if (!raw) return { storeName: 'SEMINYAK' };
    const o = JSON.parse(raw) as Partial<MonitoringConfig>;
    return {
      storeName:
        typeof o.storeName === 'string' && o.storeName.trim()
          ? o.storeName.toUpperCase()
          : 'SEMINYAK',
    };
  } catch {
    return { storeName: 'SEMINYAK' };
  }
}

export function saveMonitoringConfig(cfg: MonitoringConfig): void {
  try {
    localStorage.setItem(MONITORING_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export function loadMonitoringData(): MonitoringDataMap {
  try {
    const raw = localStorage.getItem(MONITORING_DATA_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: MonitoringDataMap = {};
    for (const [dateKey, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !val || typeof val !== 'object') continue;
      const obj = val as Record<string, unknown>;
      const base = createEmptyMonitoringDayInput();
      const rawMatSrc =
        obj.rawMaterials && typeof obj.rawMaterials === 'object'
          ? (obj.rawMaterials as Record<string, unknown>)
          : {};
      for (const rm of MONITORING_RAW_MATERIALS) {
        const cell = rawMatSrc[rm.key];
        if (cell && typeof cell === 'object') {
          const cObj = cell as Record<string, unknown>;
          base.rawMaterials[rm.key] = {
            stock: typeof cObj.stock === 'string' ? cObj.stock : '',
            masuk: typeof cObj.masuk === 'string' ? cObj.masuk : '',
            terpakai: typeof cObj.terpakai === 'string' ? cObj.terpakai : '',
          };
        }
      }
      result[dateKey] = {
        produksiBatch: normalizeTriplet(obj.produksiBatch),
        transferInBtl: normalizeTriplet(obj.transferInBtl),
        transferOutBtl: normalizeTriplet(obj.transferOutBtl),
        transferInGram: normalizeTriplet(obj.transferInGram),
        produksiFisik: normalizeTriplet(obj.produksiFisik),
        perhitunganSistem: normalizeTriplet(obj.perhitunganSistem),
        stockAktualBs: normalizePair(obj.stockAktualBs),
        stockAktualWz: normalizePair(obj.stockAktualWz),
        stockAktualOther: normalizePair(obj.stockAktualOther),
        totalStock: normalizeTriplet(obj.totalStock),
        rerunQty: normalizeTriplet(obj.rerunQty),
        selisihPenjualan: normalizeTriplet(obj.selisihPenjualan),
        aktualVsSistemQty: normalizeTriplet(obj.aktualVsSistemQty),
        konversiBotol: normalizeTriplet(obj.konversiBotol),
        aktualVsSistemPct: normalizeTriplet(obj.aktualVsSistemPct),
        totalVsUsage: normalizeTotalVsUsage(obj.totalVsUsage),
        variance: normalizeTriplet(obj.variance),
        rawMaterials: base.rawMaterials,
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function saveMonitoringData(data: MonitoringDataMap): void {
  try {
    localStorage.setItem(MONITORING_DATA_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export interface MenuGramasiItemDay {
  key: string;
  label: string;
  qtyBs: number;
  qtyWz: number;
  qtyOther: number;
  gramBs: number;
  gramWz: number;
  gramOther: number;
}

export interface MonitoringNumericTriplet {
  bs: number;
  wz: number;
  other: number;
}

export interface MonitoringNumericUsage6 {
  bs: number;
  bsPct: number;
  wz: number;
  wzPct: number;
  other: number;
  otherPct: number;
}

export interface MonitoringDayRow {
  dayIndex: number; // 0 = SENIN .. 6 = MINGGU
  hariLabel: string;
  dateISO: string | null; // null if padding day outside month
  displayLabel: string; // e.g. "SELASA, 01/12/2026" or "SENIN,"
  hasSalesEntry: boolean;
  manual: MonitoringDayManualInput;
  penjualanGram: MonitoringNumericTriplet;
  salesStockAktualBs: { btl: number; gram: number };
  salesStockAktualWz: { btl: number; gram: number };
  salesStockAktualOther: { btl: number; gram: number };
  resolvedTriplets: Record<string, MonitoringNumericTriplet>;
  resolvedUsage: MonitoringNumericUsage6;
  resolvedStockAktual: {
    bs: { btl: number; gram: number };
    wz: { btl: number; gram: number };
    other: { btl: number; gram: number };
  };
  resolvedRawMaterials: Record<RawMaterialKey, { stock: number; masuk: number; terpakai: number }>;
  formulaCells: Record<string, boolean>;
  menuBreakdown: MenuGramasiItemDay[];
}

export interface MonitoringWeekBlock {
  weekIndex: number;
  days: MonitoringDayRow[];
  penjualanTotals: MonitoringNumericTriplet;
}

export interface MonitoringMonthReport {
  monthKey: string;
  monthLabelUpper: string;
  daysInMonth: number;
  entryDayCount: number;
  menuHeaders: { key: string; label: string }[];
  weeks: MonitoringWeekBlock[];
  monthlyPenjualanTotals: MonitoringNumericTriplet;
}

function roundTwo(n: number): number {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}

function getCupGramasiFactor(key: string, settingsGramasi: string): number {
  const parsed = parseDecimal(settingsGramasi, -1);
  if (parsed >= 0) return parsed;
  return DEFAULT_CUP_GRAMASI[key] ?? 0;
}

function buildMenuCatalog(settings: AppSettings): {
  key: string;
  label: string;
  gramasi: number;
  source: 'cup' | 'smoothies' | 'collagen';
  cupKey?: string;
}[] {
  const items: {
    key: string;
    label: string;
    gramasi: number;
    source: 'cup' | 'smoothies' | 'collagen';
    cupKey?: string;
  }[] = [];

  for (const r of settings.cups.rowList) {
    if (!r.label?.trim()) continue;
    items.push({
      key: `cup_${r.key}`,
      label: r.label.trim(),
      gramasi: getCupGramasiFactor(r.key, r.gramasi),
      source: 'cup',
      cupKey: r.key,
    });
  }

  for (const add of settings.additional.rows) {
    if (!add.label?.trim()) continue;
    items.push({
      key: `cup_${add.key}`,
      label: add.label.trim(),
      gramasi: getCupGramasiFactor(add.key, add.gramasi),
      source: 'cup',
      cupKey: add.key,
    });
  }

  // Group Smoothies & Collagen into clean summary rows matching the Monitoring sheet
  const smoothiesFactor = parseDecimal(
    settings.extraMenu.smoothiesCollagenRows[0]?.gramasi,
    130
  );
  const collagenFactor = parseDecimal(
    settings.extraMenu.smoothiesCollagenRows[2]?.gramasi,
    75
  );

  items.push({
    key: 'menu_smoothies',
    label: settings.monitoringLabels?.smoothiesRowLabel?.trim() || 'Smoothies FRUIT',
    gramasi: smoothiesFactor > 0 ? smoothiesFactor : 130,
    source: 'smoothies',
  });
  items.push({
    key: 'menu_collagen',
    label: settings.monitoringLabels?.collagenRowLabel?.trim() || 'Collagen Drink',
    gramasi: collagenFactor > 0 ? collagenFactor : 75,
    source: 'collagen',
  });

  return items;
}

function toGramsFromRerun(raw: string): number {
  if (!raw || !raw.trim() || raw.trim() === '-') return 0;
  const val = parseDecimal(raw, 0);
  if (val === 0) return 0;
  // In Input Sales, rerun is often entered in kg like 3.544 (= 3544g) or directly in grams like 3544
  return Math.abs(val) < 100 && String(raw).includes('.')
    ? Math.round(val * 1000)
    : roundTwo(val);
}

const MONITORING_TRIPLET_FIELDS = [
  'produksiBatch',
  'transferInBtl',
  'transferOutBtl',
  'transferInGram',
  'produksiFisik',
  'perhitunganSistem',
  'penjualan',
  'totalStock',
  'rerunQty',
  'selisihPenjualan',
  'aktualVsSistemQty',
  'konversiBotol',
  'aktualVsSistemPct',
  'variance',
] as const;

type TripletKey = (typeof MONITORING_TRIPLET_FIELDS)[number];

function createEmptyResolvedUsage(): MonitoringNumericUsage6 {
  return { bs: 0, bsPct: 0, wz: 0, wzPct: 0, other: 0, otherPct: 0 };
}

function createEmptyResolvedRaw(): Record<
  RawMaterialKey,
  { stock: number; masuk: number; terpakai: number }
> {
  const out = {} as Record<RawMaterialKey, { stock: number; masuk: number; terpakai: number }>;
  for (const rm of MONITORING_RAW_MATERIALS) {
    out[rm.key] = { stock: 0, masuk: 0, terpakai: 0 };
  }
  return out;
}

function createEmptyResolvedTriplets(): Record<string, MonitoringNumericTriplet> {
  const out: Record<string, MonitoringNumericTriplet> = {};
  for (const key of MONITORING_TRIPLET_FIELDS) {
    out[key] = { bs: 0, wz: 0, other: 0 };
  }
  return out;
}

function computeBaseDayValues(
  dayEntries: SalesEntry[],
  manual: MonitoringDayManualInput,
  settings: AppSettings,
  catalog: ReturnType<typeof buildMenuCatalog>
): {
  menuBreakdown: MenuGramasiItemDay[];
  penjualanGram: MonitoringNumericTriplet;
  salesStockAktualBs: { btl: number; gram: number };
  salesStockAktualWz: { btl: number; gram: number };
  salesStockAktualOther: { btl: number; gram: number };
  monitoringDayMap: Record<string, Record<string, number>>;
} {
  const menuBreakdown: MenuGramasiItemDay[] = catalog.map((c) => ({
    key: c.key,
    label: c.label,
    qtyBs: 0,
    qtyWz: 0,
    qtyOther: 0,
    gramBs: 0,
    gramWz: 0,
    gramOther: 0,
  }));

  const salesStockAktualBs = { btl: 0, gram: 0 };
  const salesStockAktualWz = { btl: 0, gram: 0 };
  const salesStockAktualOther = { btl: 0, gram: 0 };

  for (const entry of dayEntries) {
    catalog.forEach((catItem, idx) => {
      const mb = menuBreakdown[idx];
      if (catItem.source === 'cup' && catItem.cupKey) {
        const cell = entry.cups?.[catItem.cupKey];
        if (cell) {
          const qBs = cell.black ?? 0;
          const qWz = cell.white ?? 0;
          const qOt = cell.other ?? 0;
          mb.qtyBs += qBs;
          mb.qtyWz += qWz;
          mb.qtyOther += qOt;
          mb.gramBs += roundTwo(qBs * catItem.gramasi);
          mb.gramWz += roundTwo(qWz * catItem.gramasi);
          mb.gramOther += roundTwo(qOt * catItem.gramasi);
        }
      } else if (catItem.source === 'smoothies') {
        const rows = entry.extraMenu?.smoothiesCollagen ?? [];
        for (let i = 0; i < Math.min(2, rows.length); i += 1) {
          const r = rows[i];
          const q = (r?.normal ?? 0) + (r?.goGrabfood ?? 0);
          const factor = parseDecimal(
            settings.extraMenu.smoothiesCollagenRows[i]?.gramasi,
            catItem.gramasi
          );
          mb.qtyBs += q;
          mb.gramBs += roundTwo(q * (factor > 0 ? factor : catItem.gramasi));
        }
      } else if (catItem.source === 'collagen') {
        const rows = entry.extraMenu?.smoothiesCollagen ?? [];
        for (let i = 2; i < rows.length; i += 1) {
          const r = rows[i];
          const q = (r?.normal ?? 0) + (r?.goGrabfood ?? 0);
          const factor = parseDecimal(
            settings.extraMenu.smoothiesCollagenRows[i]?.gramasi,
            catItem.gramasi
          );
          mb.qtyBs += q;
          mb.gramBs += roundTwo(q * (factor > 0 ? factor : catItem.gramasi));
        }
      }
    });

    const gTable = entry.gramasi?.gramasiTable;
    if (gTable) {
      salesStockAktualBs.btl = roundTwo(
        salesStockAktualBs.btl + parseDecimal(gTable.black?.botol, 0)
      );
      salesStockAktualBs.gram = roundTwo(
        salesStockAktualBs.gram + toGramsFromRerun(gTable.black?.rerun ?? '')
      );

      salesStockAktualWz.btl = roundTwo(
        salesStockAktualWz.btl + parseDecimal(gTable.white?.botol, 0)
      );
      salesStockAktualWz.gram = roundTwo(
        salesStockAktualWz.gram + toGramsFromRerun(gTable.white?.rerun ?? '')
      );

      salesStockAktualOther.btl = roundTwo(
        salesStockAktualOther.btl + parseDecimal(gTable.extra?.botol, 0)
      );
      salesStockAktualOther.gram = roundTwo(
        salesStockAktualOther.gram + toGramsFromRerun(gTable.extra?.rerun ?? '')
      );
    }
  }

  const penjualanGram: MonitoringNumericTriplet = {
    bs: roundTwo(menuBreakdown.reduce((s, m) => s + m.gramBs, 0)),
    wz: roundTwo(menuBreakdown.reduce((s, m) => s + m.gramWz, 0)),
    other: roundTwo(menuBreakdown.reduce((s, m) => s + m.gramOther, 0)),
  };

  const monitoringDayMap: Record<string, Record<string, number>> = {};

  for (const field of MONITORING_TRIPLET_FIELDS) {
    if (field === 'penjualan') {
      monitoringDayMap[field] = {
        bs: penjualanGram.bs,
        wz: penjualanGram.wz,
        other: penjualanGram.other,
      };
    } else {
      const trip = manual[field as Exclude<TripletKey, 'penjualan'>];
      monitoringDayMap[field] = {
        bs: parseDecimal(trip?.bs, 0),
        wz: parseDecimal(trip?.wz, 0),
        other: parseDecimal(trip?.other, 0),
      };
    }
  }

  const effectivePair = (
    override: StockBtlGramPair | undefined,
    fromSales: { btl: number; gram: number }
  ): { btl: number; gram: number } => ({
    btl: override && override.btl.trim() !== '' ? parseDecimal(override.btl, 0) : fromSales.btl,
    gram: override && override.gram.trim() !== '' ? parseDecimal(override.gram, 0) : fromSales.gram,
  });

  monitoringDayMap.stockAktualBs = effectivePair(manual.stockAktualBs, salesStockAktualBs);
  monitoringDayMap.stockAktualWz = effectivePair(manual.stockAktualWz, salesStockAktualWz);
  monitoringDayMap.stockAktualOther = effectivePair(manual.stockAktualOther, salesStockAktualOther);

  monitoringDayMap.totalVsUsage = {
    bs: parseDecimal(manual.totalVsUsage?.bs, 0),
    bsPct: parseDecimal(manual.totalVsUsage?.bsPct, 0),
    wz: parseDecimal(manual.totalVsUsage?.wz, 0),
    wzPct: parseDecimal(manual.totalVsUsage?.wzPct, 0),
    other: parseDecimal(manual.totalVsUsage?.other, 0),
    otherPct: parseDecimal(manual.totalVsUsage?.otherPct, 0),
  };

  for (const rm of MONITORING_RAW_MATERIALS) {
    const flow = manual.rawMaterials?.[rm.key];
    monitoringDayMap[`rm_${rm.key}`] = {
      stock: parseDecimal(flow?.stock, 0),
      masuk: parseDecimal(flow?.masuk, 0),
      terpakai: parseDecimal(flow?.terpakai, 0),
    };
  }

  return {
    menuBreakdown,
    penjualanGram,
    salesStockAktualBs,
    salesStockAktualWz,
    salesStockAktualOther,
    monitoringDayMap,
  };
}

function evaluateMonitoringDay(
  dayEntries: SalesEntry[],
  manual: MonitoringDayManualInput,
  settings: AppSettings,
  catalog: ReturnType<typeof buildMenuCatalog>,
  formulas: FormulaConfig,
  prevMonitoringDay?: Record<string, Record<string, number>>
): {
  menuBreakdown: MenuGramasiItemDay[];
  penjualanGram: MonitoringNumericTriplet;
  salesStockAktualBs: { btl: number; gram: number };
  salesStockAktualWz: { btl: number; gram: number };
  salesStockAktualOther: { btl: number; gram: number };
  resolvedTriplets: Record<string, MonitoringNumericTriplet>;
  resolvedUsage: MonitoringNumericUsage6;
  resolvedStockAktual: {
    bs: { btl: number; gram: number };
    wz: { btl: number; gram: number };
    other: { btl: number; gram: number };
  };
  resolvedRawMaterials: Record<RawMaterialKey, { stock: number; masuk: number; terpakai: number }>;
  resolvedDayMap: Record<string, Record<string, number>>;
  formulaCells: Record<string, boolean>;
  formulaContext: FormulaInputContext;
} {
  const base = computeBaseDayValues(dayEntries, manual, settings, catalog);
  const salesCtx = aggregateEntriesToContext(dayEntries, settings);
  const formulaContext: FormulaInputContext = {
    ...salesCtx,
    monitoringDay: base.monitoringDayMap,
    prevMonitoringDay,
  };

  const memo = new Map<string, ReturnType<typeof evaluateFormulaTarget>>();
  const resolvedDayMap: Record<string, Record<string, number>> = {};
  const formulaCells: Record<string, boolean> = {};

  for (const grp of MONITORING_FORMULA_GROUPS) {
    const subs = getMonitoringSubOptions(grp.kind, settings);
    resolvedDayMap[grp.key] = {};
    for (const sub of subs) {
      const cid = makeMonitoringCellId(grp.key, sub.key);
      const rule = formulas[cid];
      if (rule && rule.enabled && rule.terms.length > 0) {
        const evalRes = evaluateFormulaTarget(cid, formulas, formulaContext, settings, memo);
        resolvedDayMap[grp.key][sub.key] = evalRes.value;
        formulaCells[cid] = true;
      } else {
        resolvedDayMap[grp.key][sub.key] = base.monitoringDayMap[grp.key]?.[sub.key] ?? 0;
      }
    }
  }

  const resolvedTriplets = createEmptyResolvedTriplets();
  for (const field of MONITORING_TRIPLET_FIELDS) {
    resolvedTriplets[field] = {
      bs: resolvedDayMap[field]?.bs ?? 0,
      wz: resolvedDayMap[field]?.wz ?? 0,
      other: resolvedDayMap[field]?.other ?? 0,
    };
  }

  const resolvedUsage: MonitoringNumericUsage6 = {
    bs: resolvedDayMap.totalVsUsage?.bs ?? 0,
    bsPct: resolvedDayMap.totalVsUsage?.bsPct ?? 0,
    wz: resolvedDayMap.totalVsUsage?.wz ?? 0,
    wzPct: resolvedDayMap.totalVsUsage?.wzPct ?? 0,
    other: resolvedDayMap.totalVsUsage?.other ?? 0,
    otherPct: resolvedDayMap.totalVsUsage?.otherPct ?? 0,
  };

  const resolvedStockAktual = {
    bs: {
      btl: resolvedDayMap.stockAktualBs?.btl ?? base.salesStockAktualBs.btl,
      gram: resolvedDayMap.stockAktualBs?.gram ?? base.salesStockAktualBs.gram,
    },
    wz: {
      btl: resolvedDayMap.stockAktualWz?.btl ?? base.salesStockAktualWz.btl,
      gram: resolvedDayMap.stockAktualWz?.gram ?? base.salesStockAktualWz.gram,
    },
    other: {
      btl: resolvedDayMap.stockAktualOther?.btl ?? base.salesStockAktualOther.btl,
      gram: resolvedDayMap.stockAktualOther?.gram ?? base.salesStockAktualOther.gram,
    },
  };

  const resolvedRawMaterials = createEmptyResolvedRaw();
  for (const rm of MONITORING_RAW_MATERIALS) {
    const gk = `rm_${rm.key}`;
    resolvedRawMaterials[rm.key] = {
      stock: resolvedDayMap[gk]?.stock ?? 0,
      masuk: resolvedDayMap[gk]?.masuk ?? 0,
      terpakai: resolvedDayMap[gk]?.terpakai ?? 0,
    };
  }

  return {
    menuBreakdown: base.menuBreakdown,
    penjualanGram: resolvedTriplets.penjualan,
    salesStockAktualBs: base.salesStockAktualBs,
    salesStockAktualWz: base.salesStockAktualWz,
    salesStockAktualOther: base.salesStockAktualOther,
    resolvedTriplets,
    resolvedUsage,
    resolvedStockAktual,
    resolvedRawMaterials,
    resolvedDayMap,
    formulaCells,
    formulaContext,
  };
}

export function buildMonitoringPreviewContext(
  dateISO: string | undefined,
  entries: SalesEntry[],
  manualData: MonitoringDataMap,
  settings: AppSettings,
  formulas: FormulaConfig
): FormulaInputContext {
  const catalog = buildMenuCatalog(settings);
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    const baseCtx = aggregateEntriesToContext([], settings);
    return { ...baseCtx, monitoringDay: {}, prevMonitoringDay: {} };
  }

  const dt = new Date(`${dateISO}T12:00:00`);
  const prevDt = new Date(dt.getTime() - 86400000);
  const prevISO = `${prevDt.getFullYear()}-${String(prevDt.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(prevDt.getDate()).padStart(2, '0')}`;

  const prevEntries = entries.filter((e) => e.date === prevISO);
  const prevManual = manualData[prevISO] ?? createEmptyMonitoringDayInput();
  const prevEval = evaluateMonitoringDay(prevEntries, prevManual, settings, catalog, formulas);

  const dayEntries = entries.filter((e) => e.date === dateISO);
  const dayManual = manualData[dateISO] ?? createEmptyMonitoringDayInput();
  const dayEval = evaluateMonitoringDay(
    dayEntries,
    dayManual,
    settings,
    catalog,
    formulas,
    prevEval.resolvedDayMap
  );
  return dayEval.formulaContext;
}

export function buildMonitoringMonthReport(
  entries: SalesEntry[],
  monthKey: string,
  manualData: MonitoringDataMap,
  settings: AppSettings,
  formulas: FormulaConfig = {}
): MonitoringMonthReport {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const catalog = buildMenuCatalog(settings);

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return {
      monthKey,
      monthLabelUpper: monthKey,
      daysInMonth: 0,
      entryDayCount: 0,
      menuHeaders: catalog.map((c) => ({ key: c.key, label: c.label })),
      weeks: [],
      monthlyPenjualanTotals: { bs: 0, wz: 0, other: 0 },
    };
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const monthPrefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
  const monthLabelUpper = MONTH_NAMES_EN_UPPER[month - 1] ?? monthKey;

  // Previous calendar day before the 1st of the month so "Kemarin" works on Day 1
  const prevMonthLastDate = new Date(year, month - 1, 0);
  const prevLastISO = `${prevMonthLastDate.getFullYear()}-${String(
    prevMonthLastDate.getMonth() + 1
  ).padStart(2, '0')}-${String(prevMonthLastDate.getDate()).padStart(2, '0')}`;

  const entriesByDate = new Map<string, SalesEntry[]>();
  for (const entry of entries) {
    if (!entry.date) continue;
    if (!entry.date.startsWith(monthPrefix) && entry.date !== prevLastISO) continue;
    const list = entriesByDate.get(entry.date);
    if (list) list.push(entry);
    else entriesByDate.set(entry.date, [entry]);
  }

  let prevResolvedDayMap = evaluateMonitoringDay(
    entriesByDate.get(prevLastISO) ?? [],
    manualData[prevLastISO] ?? createEmptyMonitoringDayInput(),
    settings,
    catalog,
    formulas
  ).resolvedDayMap;

  // Build Monday..Sunday week grid covering the entire month
  const firstDate = new Date(year, month - 1, 1);
  // JS getDay(): 0=Sun..6=Sat -> Monday index: (getDay() + 6) % 7 (0=Mon..6=Sun)
  const firstMondayOffset = (firstDate.getDay() + 6) % 7;

  const weeks: MonitoringWeekBlock[] = [];
  let entryDayCount = 0;
  const monthlyPenjualanTotals: MonitoringNumericTriplet = { bs: 0, wz: 0, other: 0 };

  let dayCursor = 1 - firstMondayOffset;
  let weekIdx = 1;

  while (dayCursor <= daysInMonth) {
    const days: MonitoringDayRow[] = [];
    const weekPenjualanTotals: MonitoringNumericTriplet = { bs: 0, wz: 0, other: 0 };

    for (let dow = 0; dow < 7; dow += 1) {
      const currentDayNum = dayCursor;
      dayCursor += 1;
      const hariLabel = ID_DAYS_UPPER[dow];

      if (currentDayNum < 1 || currentDayNum > daysInMonth) {
        days.push({
          dayIndex: dow,
          hariLabel,
          dateISO: null,
          displayLabel: `${hariLabel},`,
          hasSalesEntry: false,
          manual: createEmptyMonitoringDayInput(),
          penjualanGram: { bs: 0, wz: 0, other: 0 },
          salesStockAktualBs: { btl: 0, gram: 0 },
          salesStockAktualWz: { btl: 0, gram: 0 },
          salesStockAktualOther: { btl: 0, gram: 0 },
          resolvedTriplets: createEmptyResolvedTriplets(),
          resolvedUsage: createEmptyResolvedUsage(),
          resolvedStockAktual: {
            bs: { btl: 0, gram: 0 },
            wz: { btl: 0, gram: 0 },
            other: { btl: 0, gram: 0 },
          },
          resolvedRawMaterials: createEmptyResolvedRaw(),
          formulaCells: {},
          menuBreakdown: catalog.map((c) => ({
            key: c.key,
            label: c.label,
            qtyBs: 0,
            qtyWz: 0,
            qtyOther: 0,
            gramBs: 0,
            gramWz: 0,
            gramOther: 0,
          })),
        });
        continue;
      }

      const dateISO = `${monthPrefix}-${String(currentDayNum).padStart(2, '0')}`;
      const displayLabel = `${hariLabel}, ${String(currentDayNum).padStart(2, '0')}/${String(
        month
      ).padStart(2, '0')}/${year}`;

      const dayEntries = entriesByDate.get(dateISO) ?? [];
      const hasSalesEntry = dayEntries.length > 0;
      if (hasSalesEntry) entryDayCount += 1;

      const dayManual = manualData[dateISO] ?? createEmptyMonitoringDayInput();
      const evaluated = evaluateMonitoringDay(
        dayEntries,
        dayManual,
        settings,
        catalog,
        formulas,
        prevResolvedDayMap
      );
      prevResolvedDayMap = evaluated.resolvedDayMap;

      weekPenjualanTotals.bs = roundTwo(weekPenjualanTotals.bs + evaluated.penjualanGram.bs);
      weekPenjualanTotals.wz = roundTwo(weekPenjualanTotals.wz + evaluated.penjualanGram.wz);
      weekPenjualanTotals.other = roundTwo(
        weekPenjualanTotals.other + evaluated.penjualanGram.other
      );

      monthlyPenjualanTotals.bs = roundTwo(
        monthlyPenjualanTotals.bs + evaluated.penjualanGram.bs
      );
      monthlyPenjualanTotals.wz = roundTwo(
        monthlyPenjualanTotals.wz + evaluated.penjualanGram.wz
      );
      monthlyPenjualanTotals.other = roundTwo(
        monthlyPenjualanTotals.other + evaluated.penjualanGram.other
      );

      days.push({
        dayIndex: dow,
        hariLabel,
        dateISO,
        displayLabel,
        hasSalesEntry,
        manual: dayManual,
        penjualanGram: evaluated.penjualanGram,
        salesStockAktualBs: evaluated.salesStockAktualBs,
        salesStockAktualWz: evaluated.salesStockAktualWz,
        salesStockAktualOther: evaluated.salesStockAktualOther,
        resolvedTriplets: evaluated.resolvedTriplets,
        resolvedUsage: evaluated.resolvedUsage,
        resolvedStockAktual: evaluated.resolvedStockAktual,
        resolvedRawMaterials: evaluated.resolvedRawMaterials,
        formulaCells: evaluated.formulaCells,
        menuBreakdown: evaluated.menuBreakdown,
      });
    }

    weeks.push({
      weekIndex: weekIdx,
      days,
      penjualanTotals: weekPenjualanTotals,
    });
    weekIdx += 1;
  }

  return {
    monthKey,
    monthLabelUpper,
    daysInMonth,
    entryDayCount,
    menuHeaders: catalog.map((c) => ({ key: c.key, label: c.label })),
    weeks,
    monthlyPenjualanTotals,
  };
}

