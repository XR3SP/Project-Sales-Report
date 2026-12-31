import {
  CARD_FOOD_METHODS,
  CUP_COLUMNS,
  CUP_ROWS,
  CardRow,
  CupValues,
  ExtraMenuData,
  GRAMASI_ROWS,
  GramasiData,
  GramasiRowKey,
  GramasiTableRow,
  SalesEntry,
  SmoothiesCollagenItem,
  VoucherRow,
  YogulatoMenuItem,
  YogurtStockRow,
} from '../types/sales';

const STORAGE_KEY = 'laporan_penjualan_v3';

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyGramasi(): GramasiData {
  const emptyGramasiRow = (): GramasiTableRow => ({
    gramasi: '',
    botol: '',
    waste: '',
    rerun: '',
  });
  const emptyStockRow = (): YogurtStockRow => ({
    stock: '',
    masuk: '',
    sisa: '',
    terpakai: '',
    waste: '',
    gramasi: '',
  });
  return {
    gramasiTable: {
      black: emptyGramasiRow(),
      white: emptyGramasiRow(),
      extra: emptyGramasiRow(),
    },
    stockTable: {
      black: emptyStockRow(),
      white: emptyStockRow(),
      extra: emptyStockRow(),
    },
  };
}

export function cloneGramasi(input?: GramasiData): GramasiData {
  const base = createEmptyGramasi();
  if (!input || typeof input !== 'object') return base;
  for (const row of GRAMASI_ROWS) {
    const key: GramasiRowKey = row.key;
    const gSrc = input.gramasiTable?.[key] as unknown as Record<string, unknown> | undefined;
    if (gSrc && typeof gSrc === 'object') {
      base.gramasiTable[key] = {
        gramasi: typeof gSrc.gramasi === 'string' ? gSrc.gramasi : '',
        botol: typeof gSrc.botol === 'string' ? gSrc.botol : '',
        waste: typeof gSrc.waste === 'string' ? gSrc.waste : '',
        rerun: typeof gSrc.rerun === 'string' ? gSrc.rerun : '',
      };
    }
    const sSrc = input.stockTable?.[key] as unknown as Record<string, unknown> | undefined;
    if (sSrc && typeof sSrc === 'object') {
      base.stockTable[key] = {
        stock: typeof sSrc.stock === 'string' ? sSrc.stock : '',
        masuk: typeof sSrc.masuk === 'string' ? sSrc.masuk : '',
        sisa: typeof sSrc.sisa === 'string' ? sSrc.sisa : '',
        terpakai: typeof sSrc.terpakai === 'string' ? sSrc.terpakai : '',
        waste: typeof sSrc.waste === 'string' ? sSrc.waste : '',
        gramasi:
          typeof sSrc.gramasi === 'string'
            ? sSrc.gramasi
            : typeof sSrc.subtotal === 'string'
              ? sSrc.subtotal
              : '',
      };
    }
  }
  return base;
}

function createSmoothiesCollagenList(count: number): SmoothiesCollagenItem[] {
  return Array.from({ length: count }, () => ({
    label: '',
    normal: 0,
    goGrabfood: 0,
  }));
}

function createYogulatoList(count: number): YogulatoMenuItem[] {
  return Array.from({ length: count }, () => ({
    label: '',
    normal: 0,
    gofood: 0,
    grabfood: 0,
  }));
}

export function createEmptyExtraMenu(): ExtraMenuData {
  return {
    smoothiesCollagen: createSmoothiesCollagenList(8),
    yogulato100: createYogulatoList(4),
    yogulato330: createYogulatoList(4),
  };
}

function cloneSmoothiesCollagenItem(raw: unknown): SmoothiesCollagenItem {
  if (!raw || typeof raw !== 'object') {
    return { label: '', normal: 0, goGrabfood: 0 };
  }
  const item = raw as Record<string, unknown>;
  const hasChannel = 'normal' in item || 'goGrabfood' in item;
  return {
    label: typeof item.label === 'string' ? item.label : '',
    normal: hasChannel ? sanitizeCount(item.normal) : sanitizeCount(item.qty),
    goGrabfood: sanitizeCount(item.goGrabfood),
  };
}

function cloneSmoothiesCollagenList(input: Record<string, unknown>): SmoothiesCollagenItem[] {
  if (Array.isArray(input.smoothiesCollagen)) {
    return input.smoothiesCollagen.map((item) => cloneSmoothiesCollagenItem(item));
  }
  const result = createSmoothiesCollagenList(8);
  // Kompatibilitas data lama yang masih memisah smoothies (2) & collagen (6)
  const oldSmoothies = Array.isArray(input.smoothies) ? input.smoothies : [];
  const oldCollagen = Array.isArray(input.collagen) ? input.collagen : [];
  for (let i = 0; i < 2; i += 1) {
    result[i] = cloneSmoothiesCollagenItem(oldSmoothies[i]);
  }
  for (let i = 0; i < 6; i += 1) {
    result[2 + i] = cloneSmoothiesCollagenItem(oldCollagen[i]);
  }
  return result;
}

function cloneYogulatoList(src: unknown, defaultCount: number): YogulatoMenuItem[] {
  if (!Array.isArray(src)) return createYogulatoList(defaultCount);
  return src.map((raw) => {
    const item = raw as Record<string, unknown> | undefined;
    if (!item || typeof item !== 'object') {
      return { label: '', normal: 0, gofood: 0, grabfood: 0 };
    }
    const hasChannel = 'normal' in item || 'gofood' in item || 'grabfood' in item;
    return {
      label: typeof item.label === 'string' ? item.label : '',
      normal: hasChannel ? sanitizeCount(item.normal) : sanitizeCount(item.qty),
      gofood: sanitizeCount(item.gofood),
      grabfood: sanitizeCount(item.grabfood),
    };
  });
}

export function cloneExtraMenu(input?: ExtraMenuData): ExtraMenuData {
  if (!input || typeof input !== 'object') return createEmptyExtraMenu();
  const raw = input as unknown as Record<string, unknown>;
  return {
    smoothiesCollagen: cloneSmoothiesCollagenList(raw),
    yogulato100: cloneYogulatoList(raw.yogulato100, 4),
    yogulato330: cloneYogulatoList(raw.yogulato330, 4),
  };
}

export function getExtraMenuTotal(data?: ExtraMenuData): number {
  if (!data) return 0;
  return (
    data.smoothiesCollagen.reduce((s, i) => s + i.normal + i.goGrabfood, 0) +
    data.yogulato100.reduce((s, i) => s + i.normal + i.gofood + i.grabfood, 0) +
    data.yogulato330.reduce((s, i) => s + i.normal + i.gofood + i.grabfood, 0)
  );
}

export function createEmptyCups(): CupValues {
  const result: CupValues = {};
  for (const row of CUP_ROWS) {
    result[row.key] = { black: 0, white: 0, other: 0 };
  }
  return result;
}

export function createDefaultVoucherRows(): VoucherRow[] {
  const defaults = ['GRAB DINE OUT', 'QPON', 'TIKTOK'];
  return defaults.map((method) => ({
    id: generateId('v'),
    method,
    customLabel: '',
    amount: 0,
  }));
}

export function createDefaultCardRows(): CardRow[] {
  const defaults = ['BCA', 'MANDIRI', 'GO FOOD', 'GRAB FOOD', 'SHOPEE FOOD'];
  return defaults.map((method) => ({
    id: generateId('c'),
    method,
    customLabel: '',
    amount: 0,
    extra: '',
  }));
}

export function isOnlineFoodMethod(method: string): boolean {
  return (CARD_FOOD_METHODS as readonly string[]).includes(method);
}

export function getDisplayMethodLabel(method: string, customLabel: string): string {
  if (method === 'LAINNYA') {
    return customLabel.trim() || 'Lainnya';
  }
  return method;
}

export function sanitizeCount(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

export function cloneCups(cups: CupValues): CupValues {
  const result = createEmptyCups();
  const mergedKeys = new Set(CUP_ROWS.filter((r) => r.merged).map((r) => r.key));
  for (const [key, src] of Object.entries(cups)) {
    if (!src) continue;
    if (mergedKeys.has(key) || key.startsWith('add_')) {
      result[key] = {
        black: sanitizeCount(src.black),
        white: 0,
        other: 0,
      };
    } else {
      result[key] = {
        black: sanitizeCount(src.black),
        white: sanitizeCount(src.white),
        other: sanitizeCount(src.other),
      };
    }
  }
  return result;
}

export function getCupRowTotal(cups: CupValues, rowKey: string, merged: boolean): number {
  const cell = cups[rowKey];
  if (!cell) return 0;
  if (merged) return cell.black;
  return cell.black + cell.white + cell.other;
}

export function getCupColumnTotals(cups: CupValues): {
  black: number;
  white: number;
  other: number;
  mergedOnly: number;
  grandTotal: number;
} {
  let black = 0;
  let white = 0;
  let other = 0;
  let mergedOnly = 0;
  const mergedKeys = new Set(CUP_ROWS.filter((r) => r.merged).map((r) => r.key));

  for (const [key, cell] of Object.entries(cups)) {
    if (!cell) continue;
    if (mergedKeys.has(key) || key.startsWith('add_')) {
      mergedOnly += cell.black;
    } else {
      black += cell.black;
      white += cell.white;
      other += cell.other;
    }
  }

  return {
    black,
    white,
    other,
    mergedOnly,
    grandTotal: black + white + other + mergedOnly,
  };
}

export function getTotalUnits(cups: CupValues): number {
  return getCupColumnTotals(cups).grandTotal;
}

export function aggregateCups(entries: SalesEntry[]): CupValues {
  const total = createEmptyCups();
  const mergedKeys = new Set(CUP_ROWS.filter((r) => r.merged).map((r) => r.key));
  for (const entry of entries) {
    for (const [key, cell] of Object.entries(entry.cups)) {
      if (!cell) continue;
      if (!total[key]) {
        total[key] = { black: 0, white: 0, other: 0 };
      }
      if (mergedKeys.has(key) || key.startsWith('add_')) {
        total[key].black += sanitizeCount(cell.black);
      } else {
        total[key].black += sanitizeCount(cell.black);
        total[key].white += sanitizeCount(cell.white);
        total[key].other += sanitizeCount(cell.other);
      }
    }
  }
  return total;
}

export function summarizeCupsText(cups: CupValues): string {
  const parts: string[] = [];
  for (const row of CUP_ROWS) {
    const rowTotal = getCupRowTotal(cups, row.key, row.merged);
    if (rowTotal > 0) {
      parts.push(`${row.label}: ${rowTotal}`);
    }
  }
  return parts.join(' · ');
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatDateID(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dateObj = new Date(year, month, day);
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dateObj);
}

export function sanitizeDigits(input: string): string {
  return input.replace(/[^\d]/g, '');
}

export function formatDigitsWithDots(digits: string): string {
  if (!digits) return '';
  const num = Number(digits);
  if (!Number.isFinite(num)) return '';
  return new Intl.NumberFormat('id-ID').format(num);
}

export function loadSalesEntries(): SalesEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SalesEntry => {
        if (!item || typeof item !== 'object') return false;
        const rec = item as Record<string, unknown>;
        return (
          typeof rec.id === 'string' &&
          typeof rec.date === 'string' &&
          typeof rec.cups === 'object' &&
          rec.cups !== null &&
          typeof rec.summary === 'object' &&
          rec.summary !== null
        );
      })
      .map((item) => {
        const cleanCups = cloneCups(item.cups);
        const cleanVouchers: VoucherRow[] = Array.isArray(item.vouchers)
          ? item.vouchers.map((v) => ({
              id: typeof v.id === 'string' ? v.id : generateId('v'),
              method: typeof v.method === 'string' ? v.method : 'LAINNYA',
              customLabel: typeof v.customLabel === 'string' ? v.customLabel : '',
              amount: sanitizeCount(v.amount),
            }))
          : [];
        const cleanCards: CardRow[] = Array.isArray(item.cards)
          ? item.cards.map((c) => ({
              id: typeof c.id === 'string' ? c.id : generateId('c'),
              method: typeof c.method === 'string' ? c.method : 'LAINNYA',
              customLabel: typeof c.customLabel === 'string' ? c.customLabel : '',
              amount: sanitizeCount(c.amount),
              extra: typeof c.extra === 'string' ? c.extra : '',
            }))
          : [];

        const summary = {
          grossSales: sanitizeCount(item.summary.grossSales),
          tiket: sanitizeCount(item.summary.tiket),
          discount: sanitizeCount(item.summary.discount),
          cash: sanitizeCount(item.summary.cash),
          cardEdc: sanitizeCount(item.summary.cardEdc),
        };
        const totalVoucher = cleanVouchers.reduce((sum, v) => sum + v.amount, 0);
        const totalCard = cleanCards.reduce((sum, c) => sum + c.amount, 0);
        const voucherCardTotal = totalVoucher + totalCard;
        const edcDiff = summary.cardEdc - voucherCardTotal;
        const nettSales = summary.grossSales - summary.discount;

        return {
          ...item,
          cups: cleanCups,
          totalUnits: getTotalUnits(cleanCups),
          summary,
          vouchers: cleanVouchers,
          cards: cleanCards,
          totalVoucher,
          totalCard,
          voucherCardTotal,
          edcDiff,
          nettSales,
          gramasi: cloneGramasi(item.gramasi),
          extraMenu: cloneExtraMenu(item.extraMenu),
          note: typeof item.note === 'string' ? item.note : '',
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        };
      });
  } catch {
    return [];
  }
}

export function saveSalesEntries(entries: SalesEntry[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

function escapeCsvCell(value: string | number | null): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportEntriesToCsv(entries: SalesEntry[]): void {
  const cupHeaders: string[] = [];
  for (const row of CUP_ROWS) {
    if (row.merged) {
      cupHeaders.push(row.label);
    } else {
      for (const col of CUP_COLUMNS) {
        cupHeaders.push(`${row.label} (${col.label})`);
      }
    }
  }

  const headers = [
    'Tanggal',
    ...cupHeaders,
    'Total Unit',
    'Gross Sales',
    'Tiket',
    'Discount',
    'Cash',
    'Card EDC',
    'Total Voucher',
    'Total Card',
    'Voucher + Card',
    'Selisih EDC',
    'Nett Sales',
    'Rincian Voucher',
    'Rincian Card',
    'Catatan',
  ];

  const rows = entries.map((entry) => {
    const cupCells: string[] = [];
    for (const row of CUP_ROWS) {
      const cell = entry.cups[row.key] ?? { black: 0, white: 0, other: 0 };
      if (row.merged) {
        cupCells.push(String(cell.black));
      } else {
        cupCells.push(String(cell.black), String(cell.white), String(cell.other));
      }
    }

    const voucherDetail = entry.vouchers
      .filter((v) => v.amount > 0)
      .map((v) => `${getDisplayMethodLabel(v.method, v.customLabel)}: ${v.amount}`)
      .join(' | ');

    const cardDetail = entry.cards
      .filter((c) => c.amount > 0)
      .map((c) => {
        const label = getDisplayMethodLabel(c.method, c.customLabel);
        return c.extra.trim() ? `${label}: ${c.amount} (${c.extra.trim()})` : `${label}: ${c.amount}`;
      })
      .join(' | ');

    return [
      escapeCsvCell(entry.date),
      ...cupCells,
      String(entry.totalUnits),
      String(entry.summary.grossSales),
      String(entry.summary.tiket),
      String(entry.summary.discount),
      String(entry.summary.cash),
      String(entry.summary.cardEdc),
      String(entry.totalVoucher),
      String(entry.totalCard),
      String(entry.voucherCardTotal),
      String(entry.edcDiff),
      String(entry.nettSales),
      escapeCsvCell(voucherDetail),
      escapeCsvCell(cardDetail),
      escapeCsvCell(entry.note),
    ];
  });

  const totals = aggregateCups(entries);
  const totalCupCells: string[] = [];
  for (const row of CUP_ROWS) {
    const cell = totals[row.key];
    if (row.merged) {
      totalCupCells.push(String(cell.black));
    } else {
      totalCupCells.push(String(cell.black), String(cell.white), String(cell.other));
    }
  }

  rows.push([
    'TOTAL',
    ...totalCupCells,
    String(entries.reduce((s, e) => s + e.totalUnits, 0)),
    String(entries.reduce((s, e) => s + e.summary.grossSales, 0)),
    String(entries.reduce((s, e) => s + e.summary.tiket, 0)),
    String(entries.reduce((s, e) => s + e.summary.discount, 0)),
    String(entries.reduce((s, e) => s + e.summary.cash, 0)),
    String(entries.reduce((s, e) => s + e.summary.cardEdc, 0)),
    String(entries.reduce((s, e) => s + e.totalVoucher, 0)),
    String(entries.reduce((s, e) => s + e.totalCard, 0)),
    String(entries.reduce((s, e) => s + e.voucherCardTotal, 0)),
    String(entries.reduce((s, e) => s + e.edcDiff, 0)),
    String(entries.reduce((s, e) => s + e.nettSales, 0)),
    '',
    '',
    `${entries.length} laporan`,
  ]);

  const csvContent = `\uFEFF${[headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `laporan-penjualan-${getTodayISO()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
