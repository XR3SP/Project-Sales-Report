import {
  CUP_COLUMNS,
  CupColumnKey,
  GRAMASI_ROWS,
  GramasiRowKey,
  SalesEntry,
} from '../types/sales';
import { AppSettings } from '../types/settings';
import { normalizeStockOpnameCategory } from '../types/stockOpname';
import {
  StocklistConfig,
  StocklistItem,
  StocklistMovementDirection,
  StocklistMovementRule,
  StocklistRuleSourceKind,
  StocklistUnitDetail,
} from '../types/stocklist';
import { parseDecimal } from './formulaEngine';
import { generateId } from './salesStorage';

const STOCKLIST_STORAGE_KEY = 'laporan_penjualan_stocklist_v1';

export const DEFAULT_STOCKLIST_UNITS = [
  'PCS',
  'BOTOL',
  'CUP',
  'GRAM',
  'KG',
  'ML',
  'LITER',
  'PACK',
  'DUS',
];

const VALID_RULE_KINDS: StocklistRuleSourceKind[] = [
  'cup',
  'additional',
  'smoothies_collagen',
  'yogulato100',
  'yogulato330',
  'stock_cell',
  'gramasi_cell',
  'custom_cell',
];

export function createDefaultStocklistConfig(): StocklistConfig {
  return {
    units: [...DEFAULT_STOCKLIST_UNITS],
    items: [],
  };
}

export function createDefaultUnitDetail(
  unit: string,
  basePrice = 0,
  sku = '',
  baseUnit?: string,
  isPrimary = true
): StocklistUnitDetail {
  const cleanUnit = (unit.trim() || 'PCS').toUpperCase();
  return {
    id: generateId('slu'),
    unit: cleanUnit,
    conversionFactor: 1,
    baseUnit: (baseUnit ?? cleanUnit).trim().toUpperCase() || cleanUnit,
    basePrice: Number.isFinite(basePrice) ? Math.max(0, basePrice) : 0,
    sku: sku.trim().toUpperCase(),
    cubicationCm3: 0,
    weightKg: 0,
    defaultStock: isPrimary,
    defaultPurchase: isPrimary,
    defaultBase: isPrimary,
    defaultTransfer: isPrimary,
    defaultSales: isPrimary,
  };
}

export function createDefaultMovementRule(
  kind: StocklistRuleSourceKind = 'cup',
  direction: StocklistMovementDirection = 'out',
  firstCustomTableId?: string
): StocklistMovementRule {
  const id = generateId('slr');
  switch (kind) {
    case 'cup':
      return {
        id,
        direction,
        kind: 'cup',
        rowKey: 'riche',
        column: 'all',
        qtyPerUnit: 1,
      };
    case 'additional':
      return {
        id,
        direction,
        kind: 'additional',
        rowKey: '__all__',
        column: 'black',
        qtyPerUnit: 1,
      };
    case 'smoothies_collagen':
      return {
        id,
        direction,
        kind: 'smoothies_collagen',
        rowIndex: -1,
        column: 'all',
        qtyPerUnit: 1,
      };
    case 'yogulato100':
    case 'yogulato330':
      return {
        id,
        direction,
        kind,
        rowIndex: -1,
        column: 'all',
        qtyPerUnit: 1,
      };
    case 'stock_cell':
      return {
        id,
        direction,
        kind: 'stock_cell',
        rowKey: 'black',
        column: direction === 'in' ? 'masuk' : 'terpakai_waste',
        qtyPerUnit: 1,
      };
    case 'gramasi_cell':
      return {
        id,
        direction,
        kind: 'gramasi_cell',
        rowKey: 'black',
        column: 'botol',
        qtyPerUnit: 1,
      };
    case 'custom_cell':
      return {
        id,
        direction,
        kind: 'custom_cell',
        tableId: firstCustomTableId || '',
        rowKey: '__all__',
        column: 'all',
        qtyPerUnit: 1,
      };
  }
}

function normalizeRule(raw: unknown): StocklistMovementRule | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const kind = VALID_RULE_KINDS.includes(obj.kind as StocklistRuleSourceKind)
    ? (obj.kind as StocklistRuleSourceKind)
    : null;
  if (!kind) return null;
  const direction: StocklistMovementDirection = obj.direction === 'in' ? 'in' : 'out';
  const qty = typeof obj.qtyPerUnit === 'number' && Number.isFinite(obj.qtyPerUnit)
    ? Math.max(0, obj.qtyPerUnit)
    : 1;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : generateId('slr'),
    direction,
    kind,
    tableId: typeof obj.tableId === 'string' ? obj.tableId : undefined,
    rowKey: typeof obj.rowKey === 'string' ? obj.rowKey : undefined,
    rowIndex:
      typeof obj.rowIndex === 'number' && Number.isFinite(obj.rowIndex)
        ? obj.rowIndex
        : undefined,
    column: typeof obj.column === 'string' ? obj.column : undefined,
    qtyPerUnit: qty,
  };
}

function normalizeUnitDetail(
  raw: unknown,
  fallbackUnit: string,
  fallbackBaseUnit: string,
  isFirst: boolean
): StocklistUnitDetail | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const unit = (
    typeof obj.unit === 'string' && obj.unit.trim() ? obj.unit.trim() : fallbackUnit
  ).toUpperCase();
  const baseUnit = (
    typeof obj.baseUnit === 'string' && obj.baseUnit.trim()
      ? obj.baseUnit.trim()
      : fallbackBaseUnit || unit
  ).toUpperCase();
  const num = (v: unknown, def: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : def;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : generateId('slu'),
    unit,
    conversionFactor:
      typeof obj.conversionFactor === 'number' &&
      Number.isFinite(obj.conversionFactor) &&
      obj.conversionFactor > 0
        ? obj.conversionFactor
        : 1,
    baseUnit,
    basePrice: num(obj.basePrice, 0),
    sku: typeof obj.sku === 'string' ? obj.sku.toUpperCase() : '',
    cubicationCm3: num(obj.cubicationCm3, 0),
    weightKg: num(obj.weightKg, 0),
    defaultStock: typeof obj.defaultStock === 'boolean' ? obj.defaultStock : isFirst,
    defaultPurchase: typeof obj.defaultPurchase === 'boolean' ? obj.defaultPurchase : false,
    defaultBase: typeof obj.defaultBase === 'boolean' ? obj.defaultBase : isFirst,
    defaultTransfer: typeof obj.defaultTransfer === 'boolean' ? obj.defaultTransfer : false,
    defaultSales: typeof obj.defaultSales === 'boolean' ? obj.defaultSales : false,
  };
}

function normalizeItem(raw: unknown, fallbackUnit: string): StocklistItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const category = normalizeStockOpnameCategory(obj.category);
  const unit = (
    typeof obj.unit === 'string' && obj.unit.trim() ? obj.unit.trim() : fallbackUnit
  ).toUpperCase();
  const code = typeof obj.code === 'string' ? obj.code.toUpperCase() : '';
  const harga =
    typeof obj.hargaSatuan === 'number' && Number.isFinite(obj.hargaSatuan)
      ? Math.max(0, obj.hargaSatuan)
      : 0;
  const rules = Array.isArray(obj.rules)
    ? obj.rules.map(normalizeRule).filter((r): r is StocklistMovementRule => r !== null)
    : [];

  const parsedUnitDetails = Array.isArray(obj.unitDetails)
    ? obj.unitDetails
        .map((ud, idx) => normalizeUnitDetail(ud, unit, unit, idx === 0))
        .filter((ud): ud is StocklistUnitDetail => ud !== null)
    : [];

  const unitDetails =
    parsedUnitDetails.length > 0
      ? parsedUnitDetails
      : [createDefaultUnitDetail(unit, harga, code, unit, true)];

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : generateId('sl'),
    code,
    name: typeof obj.name === 'string' ? obj.name : '',
    category,
    subCategory:
      typeof obj.subCategory === 'string' && obj.subCategory.trim()
        ? obj.subCategory.trim().toUpperCase()
        : category,
    bomName: typeof obj.bomName === 'string' ? obj.bomName : '',
    requestable: typeof obj.requestable === 'boolean' ? obj.requestable : true,
    purchasable: typeof obj.purchasable === 'boolean' ? obj.purchasable : true,
    saleable: typeof obj.saleable === 'boolean' ? obj.saleable : true,
    vat: typeof obj.vat === 'boolean' ? obj.vat : true,
    luxuryItem: typeof obj.luxuryItem === 'boolean' ? obj.luxuryItem : false,
    receiptTolerancePct:
      typeof obj.receiptTolerancePct === 'number' &&
      Number.isFinite(obj.receiptTolerancePct)
        ? Math.max(0, obj.receiptTolerancePct)
        : 0,
    refTaxCode: typeof obj.refTaxCode === 'string' ? obj.refTaxCode : '',
    unit,
    stokSaatIni:
      typeof obj.stokSaatIni === 'string'
        ? obj.stokSaatIni
        : typeof obj.stokSaatIni === 'number' && Number.isFinite(obj.stokSaatIni)
          ? String(obj.stokSaatIni)
          : '',
    hargaSatuan: harga,
    note: typeof obj.note === 'string' ? obj.note : '',
    unitDetails,
    rules,
  };
}

export function loadStocklistConfig(): StocklistConfig {
  try {
    const raw = localStorage.getItem(STOCKLIST_STORAGE_KEY);
    if (!raw) return createDefaultStocklistConfig();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return createDefaultStocklistConfig();
    const obj = parsed as Record<string, unknown>;

    const rawUnits = Array.isArray(obj.units)
      ? obj.units
          .filter((u): u is string => typeof u === 'string' && u.trim() !== '')
          .map((u) => u.trim().toUpperCase())
      : [...DEFAULT_STOCKLIST_UNITS];
    const units = Array.from(new Set(rawUnits));
    if (units.length === 0) units.push(...DEFAULT_STOCKLIST_UNITS);

    const items = Array.isArray(obj.items)
      ? obj.items
          .map((it) => normalizeItem(it, units[0]))
          .filter((it): it is StocklistItem => it !== null)
      : [];

    return { units, items };
  } catch {
    return createDefaultStocklistConfig();
  }
}

export function saveStocklistConfig(config: StocklistConfig): boolean {
  try {
    localStorage.setItem(STOCKLIST_STORAGE_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}

export function generateNextItemCode(
  prefix: string,
  existingCodes: string[]
): string {
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4) || 'BRG';
  const used = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
  for (let i = 1; i < 999; i += 1) {
    const cand = `${cleanPrefix}-${String(i).padStart(2, '0')}`;
    if (!used.has(cand)) return cand;
  }
  return `${cleanPrefix}-${Date.now().toString().slice(-4)}`;
}

export function createStarterStocklistFromSettings(
  settings: AppSettings,
  existingItems: StocklistItem[] = []
): StocklistItem[] {
  const existingCodes = existingItems.map((i) => i.code);
  const existingNames = new Set(existingItems.map((i) => i.name.trim().toLowerCase()));
  const created: StocklistItem[] = [];

  const pushIfNew = (item: StocklistItem) => {
    if (existingNames.has(item.name.trim().toLowerCase())) return;
    existingCodes.push(item.code);
    existingNames.add(item.name.trim().toLowerCase());
    created.push(item);
  };

  // Yogurt stock rows
  for (const row of GRAMASI_ROWS) {
    const rawLabel = settings.gramasi.rows[row.key]?.trim();
    if (!rawLabel && row.key === 'extra') continue;
    const label = rawLabel || row.key.toUpperCase();
    const name = `Yogurt ${label}`;
    const code = generateNextItemCode('YOG', existingCodes);
    pushIfNew({
      id: generateId('sl'),
      code,
      name,
      category: 'YOGURT',
      subCategory: 'YOGURT',
      bomName: '',
      requestable: true,
      purchasable: true,
      saleable: true,
      vat: true,
      luxuryItem: false,
      receiptTolerancePct: 0,
      refTaxCode: '',
      unit: 'BOTOL',
      hargaSatuan: 0,
      note: '',
      unitDetails: [createDefaultUnitDetail('BOTOL', 0, code, 'BOTOL', true)],
      rules: [
        {
          id: generateId('slr'),
          direction: 'in',
          kind: 'stock_cell',
          rowKey: row.key,
          column: 'masuk',
          qtyPerUnit: 1,
        },
        {
          id: generateId('slr'),
          direction: 'out',
          kind: 'stock_cell',
          rowKey: row.key,
          column: 'terpakai_waste',
          qtyPerUnit: 1,
        },
      ],
    });
  }

  // CUPS rows
  for (const cup of settings.cups.rowList) {
    const label = cup.label?.trim();
    if (!label) continue;
    const code = generateNextItemCode('CUP', existingCodes);
    const rules: StocklistMovementRule[] = [
      {
        id: generateId('slr'),
        direction: 'out',
        kind: 'cup',
        rowKey: cup.key,
        column: 'all',
        qtyPerUnit: 1,
      },
    ];
    pushIfNew({
      id: generateId('sl'),
      code,
      name: label,
      category: 'CUP & KEMASAN',
      subCategory: 'CUP & KEMASAN',
      bomName: '',
      requestable: true,
      purchasable: true,
      saleable: true,
      vat: true,
      luxuryItem: false,
      receiptTolerancePct: 0,
      refTaxCode: '',
      unit: 'PCS',
      hargaSatuan: 0,
      note: '',
      unitDetails: [createDefaultUnitDetail('PCS', 0, code, 'PCS', true)],
      rules,
    });
  }

  // Additional rows
  for (const add of settings.additional.rows) {
    const label = add.label?.trim();
    if (!label) continue;
    const code = generateNextItemCode('ADD', existingCodes);
    pushIfNew({
      id: generateId('sl'),
      code,
      name: label,
      category: 'TOPPING & BAHAN',
      subCategory: 'TOPPING & BAHAN',
      bomName: '',
      requestable: true,
      purchasable: true,
      saleable: true,
      vat: true,
      luxuryItem: false,
      receiptTolerancePct: 0,
      refTaxCode: '',
      unit: 'PCS',
      hargaSatuan: 0,
      note: '',
      unitDetails: [createDefaultUnitDetail('PCS', 0, code, 'PCS', true)],
      rules: [
        {
          id: generateId('slr'),
          direction: 'out',
          kind: 'additional',
          rowKey: add.key,
          column: 'black',
          qtyPerUnit: 1,
        },
      ],
    });
  }

  return created;
}

export function evaluateStocklistRuleOnEntry(
  rule: StocklistMovementRule,
  entry: SalesEntry,
  settings: AppSettings
): number {
  let raw = 0;

  switch (rule.kind) {
    case 'cup': {
      const rowKey = rule.rowKey || '__all__';
      const col = rule.column || 'all';
      const rows =
        rowKey === '__all__'
          ? settings.cups.rowList.map((r) => r.key)
          : [rowKey];
      for (const rk of rows) {
        const cell = entry.cups?.[rk];
        if (!cell) continue;
        if (col === 'all') {
          raw += (cell.black ?? 0) + (cell.white ?? 0) + (cell.other ?? 0);
        } else {
          raw += cell[col as CupColumnKey] ?? 0;
        }
      }
      break;
    }
    case 'additional': {
      const rowKey = rule.rowKey || '__all__';
      const rows =
        rowKey === '__all__'
          ? settings.additional.rows.map((r) => r.key)
          : [rowKey];
      for (const rk of rows) {
        const cell = entry.cups?.[rk];
        if (cell) raw += cell.black ?? 0;
      }
      break;
    }
    case 'smoothies_collagen': {
      const list = entry.extraMenu?.smoothiesCollagen ?? [];
      const idx = rule.rowIndex ?? -1;
      const col = rule.column || 'all';
      const indices = idx === -1 ? list.map((_, i) => i) : [idx];
      for (const i of indices) {
        const item = list[i];
        if (!item) continue;
        if (col === 'normal') raw += item.normal ?? 0;
        else if (col === 'goGrabfood') raw += item.goGrabfood ?? 0;
        else raw += (item.normal ?? 0) + (item.goGrabfood ?? 0);
      }
      break;
    }
    case 'yogulato100':
    case 'yogulato330': {
      const list = entry.extraMenu?.[rule.kind] ?? [];
      const idx = rule.rowIndex ?? -1;
      const col = rule.column || 'all';
      const indices = idx === -1 ? list.map((_, i) => i) : [idx];
      for (const i of indices) {
        const item = list[i];
        if (!item) continue;
        if (col === 'normal') raw += item.normal ?? 0;
        else if (col === 'gofood') raw += item.gofood ?? 0;
        else if (col === 'grabfood') raw += item.grabfood ?? 0;
        else raw += (item.normal ?? 0) + (item.gofood ?? 0) + (item.grabfood ?? 0);
      }
      break;
    }
    case 'stock_cell': {
      const rowKeys: GramasiRowKey[] =
        rule.rowKey === '__all__'
          ? GRAMASI_ROWS.map((r) => r.key)
          : [(rule.rowKey || 'black') as GramasiRowKey];
      const col = rule.column || 'terpakai_waste';
      for (const rk of rowKeys) {
        const st = entry.gramasi?.stockTable?.[rk];
        if (!st) continue;
        if (col === 'terpakai_waste') {
          raw += parseDecimal(st.terpakai, 0) + parseDecimal(st.waste, 0);
        } else if (
          col === 'stock' ||
          col === 'masuk' ||
          col === 'sisa' ||
          col === 'terpakai' ||
          col === 'waste' ||
          col === 'gramasi'
        ) {
          raw += parseDecimal(st[col], 0);
        }
      }
      break;
    }
    case 'gramasi_cell': {
      const rowKeys: GramasiRowKey[] =
        rule.rowKey === '__all__'
          ? GRAMASI_ROWS.map((r) => r.key)
          : [(rule.rowKey || 'black') as GramasiRowKey];
      const col = rule.column || 'botol';
      for (const rk of rowKeys) {
        const gr = entry.gramasi?.gramasiTable?.[rk];
        if (!gr) continue;
        if (col === 'gramasi' || col === 'botol' || col === 'waste' || col === 'rerun') {
          raw += parseDecimal(gr[col], 0);
        }
      }
      break;
    }
    case 'custom_cell': {
      const tbl = settings.customTables.find((t) => t.id === rule.tableId);
      const tVals = rule.tableId ? entry.customTables?.[rule.tableId] : undefined;
      if (!tbl || !tVals) break;
      const rowIds =
        !rule.rowKey || rule.rowKey === '__all__'
          ? tbl.rows.map((r) => r.id)
          : [rule.rowKey];
      const isAllCols = !rule.column || rule.column === 'all';
      const colIdx = Number(rule.column ?? 0);
      for (const rId of rowIds) {
        const arr = tVals[rId];
        if (!arr) continue;
        if (isAllCols) {
          for (let c = 0; c < tbl.columns.length; c += 1) {
            raw += arr[c] ?? 0;
          }
        } else if (Number.isInteger(colIdx) && colIdx >= 0) {
          raw += arr[colIdx] ?? 0;
        }
      }
      break;
    }
  }

  return raw * (Number.isFinite(rule.qtyPerUnit) ? rule.qtyPerUnit : 1);
}

export function describeStocklistRule(
  rule: StocklistMovementRule,
  settings: AppSettings
): string {
  const dirPrefix = rule.direction === 'in' ? '+ Masuk:' : '− Keluar:';
  let source = '';

  switch (rule.kind) {
    case 'cup': {
      const rKey = rule.rowKey || '__all__';
      const rowLabel =
        rKey === '__all__'
          ? `Semua ${settings.cups.header}`
          : settings.cups.rowList.find((r) => r.key === rKey)?.label || rKey;
      const colLabel =
        !rule.column || rule.column === 'all'
          ? 'Semua Kolom'
          : settings.cups.columns[rule.column as CupColumnKey] ||
            CUP_COLUMNS.find((c) => c.key === rule.column)?.label ||
            rule.column;
      source = `${rowLabel} [${colLabel}]`;
      break;
    }
    case 'additional': {
      const rKey = rule.rowKey || '__all__';
      const rowLabel =
        rKey === '__all__'
          ? `Semua ${settings.additional.header}`
          : settings.additional.rows.find((r) => r.key === rKey)?.label || rKey;
      source = `${settings.additional.header}: ${rowLabel}`;
      break;
    }
    case 'smoothies_collagen': {
      const idx = rule.rowIndex ?? -1;
      const menuLabel =
        idx === -1
          ? `Semua ${settings.extraMenu.smoothiesCollagenHeader}`
          : settings.extraMenu.smoothiesCollagenRows[idx]?.label || `Menu ${idx + 1}`;
      const colLabel =
        rule.column === 'normal'
          ? settings.extraMenu.smoothiesCollagenNormalHeader
          : rule.column === 'goGrabfood'
            ? settings.extraMenu.smoothiesCollagenFoodHeader
            : 'Semua';
      source = `${menuLabel} [${colLabel}]`;
      break;
    }
    case 'yogulato100':
    case 'yogulato330': {
      const sub =
        rule.kind === 'yogulato100'
          ? settings.extraMenu.yogulato100Header
          : settings.extraMenu.yogulato330Header;
      const idx = rule.rowIndex ?? -1;
      const menuLabel =
        idx === -1
          ? 'Semua Menu'
          : settings.extraMenu.yogulatoRows[idx] || `Menu ${idx + 1}`;
      source = `${sub}: ${menuLabel}`;
      break;
    }
    case 'stock_cell': {
      const rLabel =
        rule.rowKey === '__all__'
          ? 'Semua Baris'
          : settings.gramasi.rows[(rule.rowKey || 'black') as GramasiRowKey] ||
            rule.rowKey ||
            'BLACK';
      const col = rule.column || 'terpakai_waste';
      const cLabel =
        col === 'terpakai_waste'
          ? 'Terpakai + Waste'
          : settings.gramasi.stockHeaders[
              col as keyof AppSettings['gramasi']['stockHeaders']
            ] || col.toUpperCase();
      source = `Stok Yogurt (${rLabel} · ${cLabel})`;
      break;
    }
    case 'gramasi_cell': {
      const rLabel =
        rule.rowKey === '__all__'
          ? 'Semua Baris'
          : settings.gramasi.rows[(rule.rowKey || 'black') as GramasiRowKey] ||
            rule.rowKey ||
            'BLACK';
      const col = rule.column || 'botol';
      const cLabel =
        settings.gramasi.upperHeaders[
          col as keyof AppSettings['gramasi']['upperHeaders']
        ] || col.toUpperCase();
      source = `Gramasi (${rLabel} · ${cLabel})`;
      break;
    }
    case 'custom_cell': {
      const tbl = settings.customTables.find((t) => t.id === rule.tableId);
      if (!tbl) {
        source = 'Tabel Kustom';
        break;
      }
      const rLabel =
        !rule.rowKey || rule.rowKey === '__all__'
          ? 'Semua Baris'
          : tbl.rows.find((r) => r.id === rule.rowKey)?.label || rule.rowKey;
      const cLabel =
        !rule.column || rule.column === 'all'
          ? 'Semua Kolom'
          : tbl.columns[Number(rule.column)] || `KOL ${Number(rule.column) + 1}`;
      source = `${tbl.title}: ${rLabel} [${cLabel}]`;
      break;
    }
  }

  const multSuffix = rule.qtyPerUnit !== 1 ? ` × ${rule.qtyPerUnit}` : '';
  return `${dirPrefix} ${source}${multSuffix}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportStocklistToCsv(
  items: StocklistItem[],
  settings: AppSettings
): void {
  const headers = [
    'Kode Barang',
    'Nama Barang',
    'Kategori',
    'Satuan',
    'Stok Saat Ini',
    'Harga Satuan',
    'Aturan Input Sales',
    'Catatan',
  ];
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const item of items) {
    lines.push(
      [
        item.code,
        item.name,
        item.category,
        item.unit,
        item.stokSaatIni ?? '',
        item.hargaSatuan || '',
        item.rules.map((r) => describeStocklistRule(r, settings)).join(' | '),
        item.note,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'stocklist-barang.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
