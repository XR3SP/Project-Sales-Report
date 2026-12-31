import { GRAMASI_ROWS, SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { StocklistConfig, StocklistItem } from '../types/stocklist';
import {
  StockOpnameCategory,
  StockOpnameDataMap,
  StockOpnameItem,
  StockOpnameMonth,
  StockOpnameSourceRef,
  normalizeStockOpnameCategory,
} from '../types/stockOpname';
import { parseDecimal } from './formulaEngine';
import { generateId, getTodayISO } from './salesStorage';
import { evaluateStocklistRuleOnEntry } from './stocklistStorage';

const STOCK_OPNAME_STORAGE_KEY = 'laporan_penjualan_stock_opname_v1';

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isInteger(year) || !Number.isInteger(month)) {
    return getCurrentMonthKey();
  }
  const dt = new Date(year, month - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabelID(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  if (!Number.isInteger(year) || monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${MONTH_NAMES_ID[monthIdx]} ${year}`;
}

export function createEmptyOpnameMonth(monthKey: string): StockOpnameMonth {
  const today = getTodayISO();
  const opnameDate = today.startsWith(monthKey) ? today : `${monthKey}-01`;
  return {
    month: monthKey,
    opnameDate,
    pic: '',
    note: '',
    items: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyOpnameItem(
  category: StockOpnameCategory = 'TOPPING & BAHAN'
): StockOpnameItem {
  return {
    id: generateId('so'),
    name: '',
    category,
    unit: category === 'YOGURT' ? 'BOTOL' : 'PCS',
    stokSistem: 0,
    stokFisik: '',
    hargaSatuan: 0,
    note: '',
  };
}

function toSafeNumber(val: unknown): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : 0;
}

function normalizeSourceRef(raw: unknown): StockOpnameSourceRef | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const kind = obj.kind;
  if (
    (kind === 'yogurt_stock' || kind === 'cup' || kind === 'additional') &&
    typeof obj.key === 'string' &&
    obj.key.trim() !== ''
  ) {
    return { kind, key: obj.key };
  }
  return undefined;
}

function normalizeItem(raw: unknown): StockOpnameItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const category = normalizeStockOpnameCategory(obj.category);
  const stokFisik =
    typeof obj.stokFisik === 'string'
      ? obj.stokFisik
      : typeof obj.stokFisik === 'number' && Number.isFinite(obj.stokFisik)
        ? String(obj.stokFisik)
        : '';

  const stokSistem =
    obj.stokSistem !== undefined
      ? toSafeNumber(obj.stokSistem)
      : roundClean(
          toSafeNumber(obj.stokAwal) +
            toSafeNumber(obj.stokMasuk) -
            toSafeNumber(obj.pemakaianSistem)
        );

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : generateId('so'),
    stocklistItemId:
      typeof obj.stocklistItemId === 'string' && obj.stocklistItemId.trim()
        ? obj.stocklistItemId
        : undefined,
    code: typeof obj.code === 'string' ? obj.code.toUpperCase() : '',
    name: typeof obj.name === 'string' ? obj.name : '',
    category,
    unit:
      typeof obj.unit === 'string' && obj.unit.trim() ? obj.unit.trim().toUpperCase() : 'PCS',
    stokSistem,
    stokFisik,
    hargaSatuan: Math.max(0, toSafeNumber(obj.hargaSatuan)),
    note: typeof obj.note === 'string' ? obj.note : '',
    sourceRef: normalizeSourceRef(obj.sourceRef),
  };
}

export function loadStockOpnameData(): StockOpnameDataMap {
  try {
    const raw = localStorage.getItem(STOCK_OPNAME_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};

    const result: StockOpnameDataMap = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}$/.test(key) || !val || typeof val !== 'object') continue;
      const obj = val as Record<string, unknown>;
      const items = Array.isArray(obj.items)
        ? obj.items.map(normalizeItem).filter((it): it is StockOpnameItem => it !== null)
        : [];
      result[key] = {
        month: key,
        opnameDate:
          typeof obj.opnameDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.opnameDate)
            ? obj.opnameDate
            : `${key}-01`,
        pic: typeof obj.pic === 'string' ? obj.pic : '',
        note: typeof obj.note === 'string' ? obj.note : '',
        items,
        updatedAt:
          typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function saveStockOpnameData(data: StockOpnameDataMap): boolean {
  try {
    localStorage.setItem(STOCK_OPNAME_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export interface OpnameItemComputed {
  stokSistem: number;
  baseStock: number | null;
  baseMonth: string | null;
  masukDelta: number;
  keluarDelta: number;
  isFirstOpname: boolean;
  isCounted: boolean;
  stokFisikNum: number | null;
  selisih: number | null;
  nilaiSelisih: number | null;
  status: 'uncounted' | 'matched' | 'short' | 'over';
  tooltip: string;
}

function roundClean(num: number): number {
  const rounded = Math.round(num * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function formatShortQty(num: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(num);
}

function getEndOfMonthISO(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isInteger(year) || !Number.isInteger(month)) return `${monthKey}-31`;
  const lastDay = new Date(year, month, 0).getDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

function getItemMatchKey(item: StockOpnameItem): string | null {
  if (item.stocklistItemId) {
    return `sl:${item.stocklistItemId}`;
  }
  if (item.code && item.code.trim()) {
    return `code:${item.code.trim().toUpperCase()}`;
  }
  if (item.sourceRef) {
    return `ref:${item.sourceRef.kind}:${item.sourceRef.key}`;
  }
  const trimmed = item.name.trim().toLowerCase();
  return trimmed ? `name:${trimmed}` : null;
}

function findLinkedStocklistItem(
  item: StockOpnameItem,
  stocklist?: StocklistConfig
): StocklistItem | undefined {
  if (!stocklist || stocklist.items.length === 0) return undefined;
  if (item.stocklistItemId) {
    const byId = stocklist.items.find((s) => s.id === item.stocklistItemId);
    if (byId) return byId;
  }
  if (item.code && item.code.trim()) {
    const targetCode = item.code.trim().toUpperCase();
    const byCode = stocklist.items.find((s) => s.code.trim().toUpperCase() === targetCode);
    if (byCode) return byCode;
  }
  const targetName = item.name.trim().toLowerCase();
  if (targetName) {
    return stocklist.items.find((s) => s.name.trim().toLowerCase() === targetName);
  }
  return undefined;
}

function getEntryDeltasForItem(
  item: StockOpnameItem,
  entries: SalesEntry[],
  afterDateExclusive: string | null,
  upToDateInclusive: string,
  stocklist?: StocklistConfig,
  settings?: AppSettings
): { masuk: number; keluar: number; hasMovementSource: boolean } {
  const slItem = findLinkedStocklistItem(item, stocklist);

  if (slItem && slItem.rules.length > 0 && settings) {
    let masuk = 0;
    let keluar = 0;
    for (const entry of entries) {
      if (entry.date > upToDateInclusive) continue;
      if (afterDateExclusive && entry.date <= afterDateExclusive) continue;
      for (const rule of slItem.rules) {
        const delta = evaluateStocklistRuleOnEntry(rule, entry, settings);
        if (rule.direction === 'in') masuk += delta;
        else keluar += delta;
      }
    }
    return { masuk: roundClean(masuk), keluar: roundClean(keluar), hasMovementSource: true };
  }

  if (!item.sourceRef) return { masuk: 0, keluar: 0, hasMovementSource: false };

  let masuk = 0;
  let keluar = 0;

  for (const entry of entries) {
    if (entry.date > upToDateInclusive) continue;
    if (afterDateExclusive && entry.date <= afterDateExclusive) continue;

    if (item.sourceRef.kind === 'yogurt_stock') {
      const rowKey = item.sourceRef.key as 'black' | 'white' | 'extra';
      const st = entry.gramasi?.stockTable?.[rowKey];
      if (st) {
        masuk += parseDecimal(st.masuk, 0);
        keluar += parseDecimal(st.terpakai, 0) + parseDecimal(st.waste, 0);
      }
    } else if (item.sourceRef.kind === 'cup') {
      const cell = entry.cups?.[item.sourceRef.key];
      if (cell) {
        keluar += (cell.black ?? 0) + (cell.white ?? 0) + (cell.other ?? 0);
      }
    } else if (item.sourceRef.kind === 'additional') {
      const cell = entry.cups?.[item.sourceRef.key];
      if (cell) {
        keluar += cell.black ?? 0;
      }
    }
  }

  return { masuk: roundClean(masuk), keluar: roundClean(keluar), hasMovementSource: true };
}

function computeSingleItemInternal(
  item: StockOpnameItem,
  monthKey: string,
  allData: StockOpnameDataMap,
  entries: SalesEntry[],
  cache: Map<string, OpnameItemComputed>,
  stocklist?: StocklistConfig,
  settings?: AppSettings
): OpnameItemComputed {
  const cacheKey = `${monthKey}::${item.id}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const trimmedFisik = item.stokFisik.trim();
  const isCounted = trimmedFisik !== '' && trimmedFisik !== '-';
  const stokFisikNum = isCounted ? parseDecimal(trimmedFisik, 0) : null;

  // Find the most recent prior month containing this same item
  const matchKey = getItemMatchKey(item);
  let prevMonthKey: string | null = null;
  let prevItem: StockOpnameItem | null = null;

  if (matchKey) {
    const priorMonths = Object.keys(allData)
      .filter((k) => k < monthKey && /^\d{4}-\d{2}$/.test(k))
      .sort((a, b) => b.localeCompare(a));

    for (const pm of priorMonths) {
      const found = allData[pm]?.items.find((cand) => getItemMatchKey(cand) === matchKey);
      if (found) {
        prevMonthKey = pm;
        prevItem = found;
        break;
      }
    }
  }

  let result: OpnameItemComputed;

  if (!prevMonthKey || !prevItem) {
    // First opname ever for this item: physical count sets the opening baseline
    const openingBaseline = isCounted && stokFisikNum !== null ? roundClean(stokFisikNum) : 0;
    result = {
      stokSistem: openingBaseline,
      baseStock: null,
      baseMonth: null,
      masukDelta: 0,
      keluarDelta: 0,
      isFirstOpname: true,
      isCounted,
      stokFisikNum,
      selisih: isCounted ? 0 : null,
      nilaiSelisih: isCounted && item.hargaSatuan > 0 ? 0 : null,
      status: isCounted ? 'matched' : 'uncounted',
      tooltip: isCounted
        ? 'Opname pertama — stok fisik ini otomatis menjadi basis awal bulan berikutnya.'
        : 'Opname pertama — isi Stok Fisik untuk menentukan basis awal stok sistem.',
    };
  } else {
    const prevComputed = computeSingleItemInternal(
      prevItem,
      prevMonthKey,
      allData,
      entries,
      cache,
      stocklist,
      settings
    );
    const baseStock =
      prevComputed.isCounted && prevComputed.stokFisikNum !== null
        ? prevComputed.stokFisikNum
        : prevComputed.stokSistem;

    const prevMonthObj = allData[prevMonthKey];
    const afterDate =
      prevMonthObj?.opnameDate && prevMonthObj.opnameDate.startsWith(prevMonthKey)
        ? prevMonthObj.opnameDate
        : getEndOfMonthISO(prevMonthKey);
    const upToDate = getEndOfMonthISO(monthKey);

    const { masuk, keluar, hasMovementSource } = getEntryDeltasForItem(
      item,
      entries,
      afterDate,
      upToDate,
      stocklist,
      settings
    );
    const stokSistem = roundClean(baseStock + masuk - keluar);

    const selisih = isCounted && stokFisikNum !== null ? roundClean(stokFisikNum - stokSistem) : null;
    const nilaiSelisih =
      selisih !== null && item.hargaSatuan > 0 ? Math.round(selisih * item.hargaSatuan) : null;
    const status =
      selisih === null ? 'uncounted' : selisih === 0 ? 'matched' : selisih < 0 ? 'short' : 'over';

    const prevLabel = formatMonthLabelID(prevMonthKey);
    const tooltip = hasMovementSource
      ? `Basis ${prevLabel}: ${formatShortQty(baseStock)} + Masuk: ${formatShortQty(masuk)} − Keluar: ${formatShortQty(keluar)} = ${formatShortQty(stokSistem)}`
      : `Basis ${prevLabel}: ${formatShortQty(baseStock)} (belum ada aturan Input Sales di Stocklist)`;

    result = {
      stokSistem,
      baseStock,
      baseMonth: prevMonthKey,
      masukDelta: masuk,
      keluarDelta: keluar,
      isFirstOpname: false,
      isCounted,
      stokFisikNum,
      selisih,
      nilaiSelisih,
      status,
      tooltip,
    };
  }

  cache.set(cacheKey, result);
  return result;
}

export function computeMonthOpnameMap(
  month: StockOpnameMonth,
  allData: StockOpnameDataMap,
  entries: SalesEntry[],
  stocklist?: StocklistConfig,
  settings?: AppSettings
): Record<string, OpnameItemComputed> {
  const cache = new Map<string, OpnameItemComputed>();
  const dataWithCurrent: StockOpnameDataMap = {
    ...allData,
    [month.month]: month,
  };
  const map: Record<string, OpnameItemComputed> = {};
  for (const item of month.items) {
    map[item.id] = computeSingleItemInternal(
      item,
      month.month,
      dataWithCurrent,
      entries,
      cache,
      stocklist,
      settings
    );
  }
  return map;
}

export interface StocklistRemainingStockInfo {
  sisaStok: number | null;
  hasBaseline: boolean;
  baseMonth: string | null;
  tooltip: string;
}

export function computeStocklistRemainingMap(
  stocklistItems: StocklistItem[],
  allOpnameData: StockOpnameDataMap,
  entries: SalesEntry[],
  settings: AppSettings
): Record<string, StocklistRemainingStockInfo> {
  const sortedMonthsDesc = Object.keys(allOpnameData)
    .filter((k) => /^\d{4}-\d{2}$/.test(k))
    .sort((a, b) => b.localeCompare(a));

  const map: Record<string, StocklistRemainingStockInfo> = {};

  for (const slItem of stocklistItems) {
    const slCode = slItem.code.trim().toUpperCase();
    const slName = slItem.name.trim().toLowerCase();

    let baselineMonthKey: string | null = null;
    let baselineItem: StockOpnameItem | null = null;
    let baselineQty: number | null = null;

    for (const mk of sortedMonthsDesc) {
      const m = allOpnameData[mk];
      if (!m) continue;
      const found = m.items.find(
        (it) =>
          it.stocklistItemId === slItem.id ||
          (slCode !== '' && (it.code ?? '').trim().toUpperCase() === slCode) ||
          (slName !== '' && it.name.trim().toLowerCase() === slName)
      );
      if (!found) continue;
      const trimmed = found.stokFisik.trim();
      if (trimmed !== '' && trimmed !== '-') {
        baselineMonthKey = mk;
        baselineItem = found;
        baselineQty = parseDecimal(trimmed, 0);
        break;
      }
    }

    let afterDate: string | null = null;
    if (baselineMonthKey) {
      const mObj = allOpnameData[baselineMonthKey];
      afterDate =
        mObj?.opnameDate && mObj.opnameDate.startsWith(baselineMonthKey)
          ? mObj.opnameDate
          : getEndOfMonthISO(baselineMonthKey);
    }

    let masuk = 0;
    let keluar = 0;
    const hasRules = slItem.rules.length > 0;
    if (hasRules) {
      for (const entry of entries) {
        if (afterDate && entry.date <= afterDate) continue;
        for (const rule of slItem.rules) {
          const delta = evaluateStocklistRuleOnEntry(rule, entry, settings);
          if (rule.direction === 'in') masuk += delta;
          else keluar += delta;
        }
      }
    }
    masuk = roundClean(masuk);
    keluar = roundClean(keluar);

    if (baselineQty !== null && baselineMonthKey && baselineItem) {
      const sisaStok = roundClean(baselineQty + masuk - keluar);
      const label = formatMonthLabelID(baselineMonthKey);
      map[slItem.id] = {
        sisaStok,
        hasBaseline: true,
        baseMonth: baselineMonthKey,
        tooltip: hasRules
          ? `Opname ${label}: ${formatShortQty(baselineQty)} + Masuk: ${formatShortQty(masuk)} − Keluar: ${formatShortQty(keluar)} = ${formatShortQty(sisaStok)}`
          : `Opname ${label}: ${formatShortQty(baselineQty)}`,
      };
    } else {
      const sisaStok = roundClean(masuk - keluar);
      map[slItem.id] = {
        sisaStok,
        hasBaseline: false,
        baseMonth: null,
        tooltip: hasRules
          ? `Basis awal: 0 + Masuk: ${formatShortQty(masuk)} − Keluar: ${formatShortQty(keluar)} = ${formatShortQty(sisaStok)}`
          : 'Belum ada aturan Input Sales (basis awal: 0).',
      };
    }
  }

  return map;
}

export function computeOpnameItem(item: StockOpnameItem): OpnameItemComputed {
  const stokSistem = roundClean(item.stokSistem);
  const trimmedFisik = item.stokFisik.trim();
  if (trimmedFisik === '' || trimmedFisik === '-') {
    return {
      stokSistem,
      baseStock: null,
      baseMonth: null,
      masukDelta: 0,
      keluarDelta: 0,
      isFirstOpname: true,
      isCounted: false,
      stokFisikNum: null,
      selisih: null,
      nilaiSelisih: null,
      status: 'uncounted',
      tooltip: '',
    };
  }
  const stokFisikNum = parseDecimal(trimmedFisik, 0);
  const selisih = roundClean(stokFisikNum - stokSistem);
  const nilaiSelisih =
    item.hargaSatuan > 0 ? Math.round(selisih * item.hargaSatuan) : null;
  const status =
    selisih === 0 ? 'matched' : selisih < 0 ? 'short' : 'over';

  return {
    stokSistem,
    baseStock: null,
    baseMonth: null,
    masukDelta: 0,
    keluarDelta: 0,
    isFirstOpname: false,
    isCounted: true,
    stokFisikNum,
    selisih,
    nilaiSelisih,
    status,
    tooltip: '',
  };
}

export function createStarterItemsFromSettings(settings: AppSettings): StockOpnameItem[] {
  const items: StockOpnameItem[] = [];

  // Yogurt stock rows
  for (const row of GRAMASI_ROWS) {
    const rawLabel = settings.gramasi.rows[row.key]?.trim();
    if (!rawLabel && row.key === 'extra') continue;
    const label = rawLabel || row.key.toUpperCase();
    items.push({
      id: generateId('so'),
      name: `Yogurt ${label}`,
      category: 'YOGURT',
      unit: 'BOTOL',
      stokSistem: 0,
      stokFisik: '',
      hargaSatuan: 0,
      note: '',
      sourceRef: { kind: 'yogurt_stock', key: row.key },
    });
  }

  // Cup rows
  for (const cup of settings.cups.rowList) {
    const label = cup.label?.trim();
    if (!label) continue;
    items.push({
      id: generateId('so'),
      name: label,
      category: 'CUP & KEMASAN',
      unit: 'PCS',
      stokSistem: 0,
      stokFisik: '',
      hargaSatuan: 0,
      note: '',
      sourceRef: { kind: 'cup', key: cup.key },
    });
  }

  // Additional rows
  for (const add of settings.additional.rows) {
    const label = add.label?.trim();
    if (!label) continue;
    items.push({
      id: generateId('so'),
      name: label,
      category: 'TOPPING & BAHAN',
      unit: 'PCS',
      stokSistem: 0,
      stokFisik: '',
      hargaSatuan: 0,
      note: '',
      sourceRef: { kind: 'additional', key: add.key },
    });
  }

  return items;
}

export function rolloverItemsFromPreviousMonth(
  prevMonth: StockOpnameMonth
): StockOpnameItem[] {
  return prevMonth.items.map((item) => ({
    ...item,
    id: generateId('so'),
    stokSistem: 0,
    stokFisik: '',
    note: '',
  }));
}

export function syncOpnameItemsWithStocklist(
  currentItems: StockOpnameItem[],
  stocklistItems: StocklistItem[]
): { items: StockOpnameItem[]; addedCount: number } {
  const next = [...currentItems];
  let addedCount = 0;

  for (const sl of stocklistItems) {
    const slCodeUpper = sl.code.trim().toUpperCase();
    const slUnitUpper = sl.unit.trim().toUpperCase() || 'PCS';
    const existingIdx = next.findIndex(
      (it) =>
        it.stocklistItemId === sl.id ||
        (slCodeUpper !== '' && (it.code ?? '').trim().toUpperCase() === slCodeUpper) ||
        (sl.name.trim() !== '' && it.name.trim().toLowerCase() === sl.name.trim().toLowerCase())
    );
    if (existingIdx >= 0) {
      next[existingIdx] = {
        ...next[existingIdx],
        stocklistItemId: sl.id,
        code: slCodeUpper,
        name: sl.name,
        category: sl.category,
        unit: slUnitUpper,
        hargaSatuan: sl.hargaSatuan > 0 ? sl.hargaSatuan : next[existingIdx].hargaSatuan,
      };
    } else {
      next.push({
        id: generateId('so'),
        stocklistItemId: sl.id,
        code: slCodeUpper,
        name: sl.name,
        category: sl.category,
        unit: slUnitUpper,
        stokSistem: 0,
        stokFisik: '',
        hargaSatuan: sl.hargaSatuan,
        note: sl.note,
      });
      addedCount += 1;
    }
  }

  return { items: next, addedCount };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportStockOpnameToCsv(
  month: StockOpnameMonth,
  computedMap: Record<string, OpnameItemComputed>
): void {
  const headers = [
    'Bulan',
    'Tanggal Opname',
    'Petugas',
    'Kode Barang',
    'Nama Item',
    'Kategori',
    'Satuan',
    'Stok Sistem',
    'Stok Fisik',
    'Selisih',
    'Status',
    'Harga Satuan',
    'Nilai Selisih',
    'Catatan',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const item of month.items) {
    const c = computedMap[item.id] ?? computeOpnameItem(item);
    const statusText =
      c.status === 'matched'
        ? 'Sesuai'
        : c.status === 'short'
          ? 'Kurang'
          : c.status === 'over'
            ? 'Lebih'
            : 'Belum dihitung';
    lines.push(
      [
        month.month,
        month.opnameDate,
        month.pic,
        item.code ?? '',
        item.name,
        item.category,
        item.unit,
        c.isFirstOpname && !c.isCounted ? '' : c.stokSistem,
        c.isCounted ? item.stokFisik : '',
        c.selisih ?? '',
        statusText,
        item.hargaSatuan || '',
        c.nilaiSelisih ?? '',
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
  a.download = `stock-opname-${month.month}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
