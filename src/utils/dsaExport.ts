import type ExcelJS from 'exceljs';
import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { FormulaConfig } from '../types/formula';
import { isFormulaCellActive } from './formulaStorage';
import {
  aggregateEntriesToContext,
  evaluateAllFormulas,
  parseDecimal,
} from './formulaEngine';
import { getDisplayMethodLabel } from './salesStorage';
import { buildExcelExportFileName } from './excelFileName';

const EN_MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const ID_DAYS_UPPER = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'];

export interface DsaSheet3ColMeta {
  key: string;
  letter: string;
  label: string;
  group: 'summary' | 'settlement' | 'total';
  defaultWidth: number;
}

export interface DsaColMeta {
  letter: string;
  label: string;
  defaultWidth: number;
}

function dsaColIdxToLetter(col1: number): string {
  let n = col1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export const DSA_SHEET1_PREVIEW_COLS: DsaColMeta[] = [
  { letter: 'A', label: 'DATE', defaultWidth: 5 },
  { letter: 'B', label: 'TARGET HARIAN', defaultWidth: 12 },
  { letter: 'C', label: 'TARGET TICKET', defaultWidth: 9 },
  { letter: 'D', label: 'GROSS SLS POS', defaultWidth: 13 },
  { letter: 'E', label: 'NET SLS - POS', defaultWidth: 13 },
  { letter: 'F', label: 'TICKETS', defaultWidth: 8 },
  { letter: 'G', label: 'APT', defaultWidth: 10 },
  { letter: 'H', label: 'PROD BS', defaultWidth: 8 },
  { letter: 'I', label: 'PROD WS/WZ', defaultWidth: 8 },
  { letter: 'J', label: 'BTL BS', defaultWidth: 7 },
  { letter: 'K', label: 'BTL WS/WZ', defaultWidth: 7 },
];

export const DSA_SHEET1_ALL_COLS: DsaColMeta[] = [
  ['DATE', 5], ['TARGET HARIAN', 12], ['TARGET TICKET', 9], ['GROSS SLS POS', 13],
  ['NET SLS - POS', 13], ['TICKETS', 8], ['APT', 10], ['BS (Prod)', 8], ['WS/WZ (Prod)', 8],
  ['BS (Btl)', 7], ['WS/WZ (Btl)', 7], ['BS (Rrn Btl)', 7], ['WZ/WS (Rrn Btl)', 7],
  ['BS (Rrn Prd)', 7], ['WZ/WS (Rrn Prd)', 7], ['GRBTL', 10], ['RTBTL', 10],
  ['DUBAY CHEWY', 8], ['BB BS', 6], ['BB WS', 6], ['RCH BS', 6], ['RCH WS', 6],
  ['REG BS', 6], ['REG WS', 6], ['LRG BS', 6], ['LRG WS', 6],
  ['LYK-R BS', 6], ['LYK-R WS', 6], ['LYK-G BS', 6], ['LYK-G WS', 6],
  ['TTL LYK BS', 6], ['TTL LYK WS', 6], ['THP BS 250', 7], ['THP BS 500', 7],
  ['THP WS 250', 8], ['THP WS 500', 8], ['TTL THP', 8], ['STRAWBERRY', 9],
  ['PEACH', 7], ['TTL SMT', 9], ['Mango', 7], ['Mango-Longan', 9], ['Kiwee', 7],
  ['Kiwee-Longan', 9], ['Dragon', 7], ['Dragon-Lychee', 9], ['TTL COL', 10],
  ['330 Cookie', 10], ['330 Ichi', 10], ['330 Matcha', 10], ['330 Plain', 8],
  ['100 Cookie', 10], ['100 Ichi', 10], ['100 Matcha', 10], ['100 Plain', 8],
  ['TTL Yogulato', 9], ['Crunch', 7], ['Fruit', 7], ['Sauce', 7],
  ['PRS Bundling', 8], ['PRS Normal', 8], ['TTL Pristine', 9],
  ['GR BTL', 6], ['GR TKT', 6], ['GR CUP', 6], ['GR TRANS', 11],
  ['GRB BTL', 6], ['GRB TKT', 6], ['GRB CUP', 6], ['GRB TRANS', 11],
  ['SHP BTL', 6], ['SHP TKT', 6], ['SHP CUP', 6], ['SHP TRANS', 11],
].map(([label, defaultWidth], i) => ({
  letter: dsaColIdxToLetter(i + 1),
  label: String(label),
  defaultWidth: Number(defaultWidth),
}));

export const DSA_SHEET2_COLS: DsaColMeta[] = [
  { letter: 'A', label: 'TGL', defaultWidth: 6 },
  { letter: 'B', label: 'HARI', defaultWidth: 11 },
  { letter: 'C', label: 'S/T', defaultWidth: 8 },
  { letter: 'D', label: 'PER', defaultWidth: 9 },
  { letter: 'E', label: 'TARGET', defaultWidth: 14 },
  { letter: 'F', label: 'NET', defaultWidth: 14 },
  { letter: 'G', label: 'V/X', defaultWidth: 7 },
  { letter: 'H', label: 'BONUS', defaultWidth: 12 },
  { letter: 'I', label: 'V/X (2)', defaultWidth: 9 },
  { letter: 'J', label: 'TARGET 1%', defaultWidth: 9 },
  { letter: 'K', label: 'BONUS (2)', defaultWidth: 12 },
  { letter: 'L', label: 'Column5', defaultWidth: 9 },
  { letter: 'M', label: 'CURRENT RATE', defaultWidth: 14 },
  { letter: 'N', label: 'T NET', defaultWidth: 14 },
  { letter: 'O', label: 'ACHIEV', defaultWidth: 10 },
  { letter: 'P', label: 'BANDING', defaultWidth: 10 },
  { letter: 'Q', label: 'SELISIH', defaultWidth: 10 },
  { letter: 'R', label: 'SEL RUP', defaultWidth: 14 },
];

export const DSA_SHEET3_COLS: DsaSheet3ColMeta[] = [
  { key: 'tgl', letter: 'A', label: 'Tanggal', group: 'summary', defaultWidth: 8 },
  { key: 'ticket', letter: 'B', label: 'Ticket', group: 'summary', defaultWidth: 8 },
  { key: 'gross', letter: 'C', label: 'Gross Sales', group: 'summary', defaultWidth: 14 },
  { key: 'nett', letter: 'D', label: 'STG (Khusus JKT)', group: 'summary', defaultWidth: 14 },
  { key: 'ptu', letter: 'E', label: 'PTU', group: 'summary', defaultWidth: 11 },
  { key: 'grabDineOut', letter: 'F', label: 'SIA GRAB DINE OUT', group: 'summary', defaultWidth: 14 },
  { key: 'goDineIn', letter: 'G', label: 'GO DINE IN', group: 'summary', defaultWidth: 12 },
  { key: 'bankSaqu', letter: 'H', label: 'BANK SAQU', group: 'summary', defaultWidth: 12 },
  { key: 'qrisQpon', letter: 'I', label: 'QRIS QPON', group: 'summary', defaultWidth: 12 },
  { key: 'vTiktok', letter: 'J', label: 'VOUCHER TIKTOK', group: 'summary', defaultWidth: 13 },
  { key: 'vUltra25', letter: 'K', label: 'Voucher ULTRA 25K', group: 'summary', defaultWidth: 13 },
  { key: 'vUltra50', letter: 'L', label: 'Voucher ULTRA 50K', group: 'summary', defaultWidth: 13 },
  { key: 'vUltra100', letter: 'M', label: 'Voucher ULTRA 100K', group: 'summary', defaultWidth: 13 },
  { key: 'totalVoucher', letter: 'N', label: 'Total Voucher', group: 'summary', defaultWidth: 14 },
  { key: 'cash', letter: 'O', label: 'CASH', group: 'settlement', defaultWidth: 12 },
  { key: 'bca', letter: 'P', label: 'BCA', group: 'settlement', defaultWidth: 14 },
  { key: 'bni', letter: 'Q', label: 'BNI', group: 'settlement', defaultWidth: 12 },
  { key: 'bri', letter: 'R', label: 'BRI', group: 'settlement', defaultWidth: 12 },
  { key: 'btn', letter: 'S', label: 'BTN', group: 'settlement', defaultWidth: 12 },
  { key: 'mandiri', letter: 'T', label: 'MANDIRI', group: 'settlement', defaultWidth: 13 },
  { key: 'gopay', letter: 'U', label: 'GOPAY', group: 'settlement', defaultWidth: 12 },
  { key: 'dana', letter: 'V', label: 'DANA', group: 'settlement', defaultWidth: 12 },
  { key: 'shopeePay', letter: 'W', label: 'SHOPEE PAY', group: 'settlement', defaultWidth: 12 },
  { key: 'ovo', letter: 'X', label: 'OVO', group: 'settlement', defaultWidth: 12 },
  { key: 'shopeeFood', letter: 'Y', label: 'SHOPEE FOOD', group: 'settlement', defaultWidth: 13 },
  { key: 'goResto', letter: 'Z', label: 'GORESTO', group: 'settlement', defaultWidth: 13 },
  { key: 'grabFood', letter: 'AA', label: 'GRABFOOD', group: 'settlement', defaultWidth: 13 },
  { key: 'totalCard', letter: 'AB', label: 'Total Card', group: 'settlement', defaultWidth: 14 },
  { key: 'totalSales', letter: 'AC', label: 'Total Sales', group: 'total', defaultWidth: 14 },
  { key: 'selisih', letter: 'AD', label: 'Selisih Total dengan Gross Sales', group: 'total', defaultWidth: 16 },
];

export const DSA_SHEET3_NOTES = [
  '* Mohon form baru ini diisi dan di email setiap hari ke: Staffi@mysoursally.com dan CC ke : summaryss@yahoo.com',
  '* Jika ada kolom yang kurang bisa ditambahkan sendiri',
  '* Jika ada berita acara mohon di klik kanan pada kolom tersebut pilih "Insert Comment" dan bisa dituliskan di sana kronologis nya seperti apa',
  '* Jika ada pertanyaan bisa menghubungi saya (Staffi) di HO Jakarta : 021 - 29061969',
];

export interface DsaDayRow {
  day: number;
  dateISO: string;
  dayName: string;
  isWeekend: boolean;
  hasEntry: boolean;

  // Sheet 1 Core
  targetHarian: number;
  targetTicket: number;
  nettSales: number;
  grossSales: number;
  tickets: number;
  apt: number;

  // Gramasi & Botol & Rerun
  prodUseBs: number;
  prodUseWs: number;
  botolBs: number;
  botolWs: number;
  rerunBotolBs: number;
  rerunBotolWs: number;
  rerunProdBs: number;
  rerunProdWs: number;
  grbtl: number;
  rtbtl: number;

  // Sold Product
  dubayChewy: number;
  bumblebeeBs: number;
  bumblebeeWs: number;
  richeBs: number;
  richeWs: number;
  regularBs: number;
  regularWs: number;
  largeBs: number;
  largeWs: number;
  lykoneRedBs: number;
  lykoneRedWs: number;
  lykoneGreenBs: number;
  lykoneGreenWs: number;
  totalLykoneBs: number;
  totalLykoneWs: number;
  thpBs250: number;
  thpBs500: number;
  thpWs250: number;
  thpWs500: number;
  totalThp: number;

  // Smoothies (Cup)
  smoothieStrawberry: number;
  smoothiePeach: number;
  totalSmoothies: number;

  // Collagen Drink (Cup)
  colMango: number;
  colMangoLongan: number;
  colKiwee: number;
  colKiweeLongan: number;
  colDragon: number;
  colDragonLychee: number;
  totalCollagen: number;

  // Yogulato 330ML (Cup)
  y330Cookie: number;
  y330Ichi: number;
  y330Matcha: number;
  y330Plain: number;

  // Yogulato 100ML (Pint)
  y100Cookie: number;
  y100Ichi: number;
  y100Matcha: number;
  y100Plain: number;
  totalYogulato: number;

  // Additional Topping & Pristine
  topCrunch: number;
  topFruit: number;
  topSauce: number;
  pristineBundling: number;
  pristineNormal: number;
  totalPristine: number;

  // Online Food
  goRestoBtl: number;
  goRestoTkt: number;
  goRestoCup: number;
  goRestoTrans: number;
  grabBtl: number;
  grabTkt: number;
  grabCup: number;
  grabTrans: number;
  shopeeBtl: number;
  shopeeTkt: number;
  shopeeCup: number;
  shopeeTrans: number;

  // Sheet 2 (Target Bonus)
  targetPct: number;
  bonusMet: boolean;
  bonusDaily: number;
  mtdNett: number;
  mtdTarget: number;
  achiev: number;
  banding: number;
  selisihPct: number;
  selisihRupiah: number;

  // Sheet 3 (Summary Report / Settlement)
  s3Ptu: number;
  s3GrabDineOut: number;
  s3GoDineIn: number;
  s3BankSaqu: number;
  s3QrisQpon: number;
  s3VTiktok: number;
  s3VUltra25: number;
  s3VUltra50: number;
  s3VUltra100: number;
  s3TotalVoucher: number;
  s3Cash: number;
  s3Bca: number;
  s3Bni: number;
  s3Bri: number;
  s3Btn: number;
  s3Mandiri: number;
  s3Gopay: number;
  s3Dana: number;
  s3ShopeePay: number;
  s3Ovo: number;
  s3ShopeeFood: number;
  s3GoResto: number;
  s3GrabFood: number;
  s3TotalCard: number;
  s3TotalSales: number;
  s3Selisih: number;
}

export type DsaNumericKey = {
  [K in keyof DsaDayRow]: DsaDayRow[K] extends number ? K : never;
}[keyof DsaDayRow];

export interface DsaWeekGroup {
  weekIndex: number;
  label: string;
  days: DsaDayRow[];
  totals: DsaDayRow;
}

export interface DsaMonthReport {
  monthKey: string;
  periodLabel: string;
  daysInMonth: number;
  entryDayCount: number;
  monthlyTarget: number;
  daysMetTarget: number;
  currentRunRate: number;
  days: DsaDayRow[];
  weeks: DsaWeekGroup[];
  totals: DsaDayRow;
  totalDailyBonus: number;
  monthlyBonusAmount: number;
  regLykoneTotal: number;
  largeRicheTotal: number;
}

const SHEET1_SUM_KEYS: DsaNumericKey[] = [
  'targetHarian',
  'targetTicket',
  'nettSales',
  'grossSales',
  'tickets',
  'prodUseBs',
  'prodUseWs',
  'botolBs',
  'botolWs',
  'rerunBotolBs',
  'rerunBotolWs',
  'rerunProdBs',
  'rerunProdWs',
  'dubayChewy',
  'bumblebeeBs',
  'bumblebeeWs',
  'richeBs',
  'richeWs',
  'regularBs',
  'regularWs',
  'largeBs',
  'largeWs',
  'lykoneRedBs',
  'lykoneRedWs',
  'lykoneGreenBs',
  'lykoneGreenWs',
  'totalLykoneBs',
  'totalLykoneWs',
  'thpBs250',
  'thpBs500',
  'thpWs250',
  'thpWs500',
  'totalThp',
  'smoothieStrawberry',
  'smoothiePeach',
  'totalSmoothies',
  'colMango',
  'colMangoLongan',
  'colKiwee',
  'colKiweeLongan',
  'colDragon',
  'colDragonLychee',
  'totalCollagen',
  'y330Cookie',
  'y330Ichi',
  'y330Matcha',
  'y330Plain',
  'y100Cookie',
  'y100Ichi',
  'y100Matcha',
  'y100Plain',
  'totalYogulato',
  'topCrunch',
  'topFruit',
  'topSauce',
  'pristineBundling',
  'pristineNormal',
  'totalPristine',
  'goRestoBtl',
  'goRestoTkt',
  'goRestoCup',
  'goRestoTrans',
  'grabBtl',
  'grabTkt',
  'grabCup',
  'grabTrans',
  'shopeeBtl',
  'shopeeTkt',
  'shopeeCup',
  'shopeeTrans',
  'bonusDaily',
  's3Ptu',
  's3GrabDineOut',
  's3GoDineIn',
  's3BankSaqu',
  's3QrisQpon',
  's3VTiktok',
  's3VUltra25',
  's3VUltra50',
  's3VUltra100',
  's3TotalVoucher',
  's3Cash',
  's3Bca',
  's3Bni',
  's3Bri',
  's3Btn',
  's3Mandiri',
  's3Gopay',
  's3Dana',
  's3ShopeePay',
  's3Ovo',
  's3ShopeeFood',
  's3GoResto',
  's3GrabFood',
  's3TotalCard',
  's3TotalSales',
  's3Selisih',
];

function createEmptyDayRow(day = 0, dateISO = '', dayName = '', isWeekend = false): DsaDayRow {
  return {
    day,
    dateISO,
    dayName,
    isWeekend,
    hasEntry: false,
    targetHarian: 0,
    targetTicket: 0,
    nettSales: 0,
    grossSales: 0,
    tickets: 0,
    apt: 0,
    prodUseBs: 0,
    prodUseWs: 0,
    botolBs: 0,
    botolWs: 0,
    rerunBotolBs: 0,
    rerunBotolWs: 0,
    rerunProdBs: 0,
    rerunProdWs: 0,
    grbtl: 0,
    rtbtl: 0,
    dubayChewy: 0,
    bumblebeeBs: 0,
    bumblebeeWs: 0,
    richeBs: 0,
    richeWs: 0,
    regularBs: 0,
    regularWs: 0,
    largeBs: 0,
    largeWs: 0,
    lykoneRedBs: 0,
    lykoneRedWs: 0,
    lykoneGreenBs: 0,
    lykoneGreenWs: 0,
    totalLykoneBs: 0,
    totalLykoneWs: 0,
    thpBs250: 0,
    thpBs500: 0,
    thpWs250: 0,
    thpWs500: 0,
    totalThp: 0,
    smoothieStrawberry: 0,
    smoothiePeach: 0,
    totalSmoothies: 0,
    colMango: 0,
    colMangoLongan: 0,
    colKiwee: 0,
    colKiweeLongan: 0,
    colDragon: 0,
    colDragonLychee: 0,
    totalCollagen: 0,
    y330Cookie: 0,
    y330Ichi: 0,
    y330Matcha: 0,
    y330Plain: 0,
    y100Cookie: 0,
    y100Ichi: 0,
    y100Matcha: 0,
    y100Plain: 0,
    totalYogulato: 0,
    topCrunch: 0,
    topFruit: 0,
    topSauce: 0,
    pristineBundling: 0,
    pristineNormal: 0,
    totalPristine: 0,
    goRestoBtl: 0,
    goRestoTkt: 0,
    goRestoCup: 0,
    goRestoTrans: 0,
    grabBtl: 0,
    grabTkt: 0,
    grabCup: 0,
    grabTrans: 0,
    shopeeBtl: 0,
    shopeeTkt: 0,
    shopeeCup: 0,
    shopeeTrans: 0,
    targetPct: 0,
    bonusMet: false,
    bonusDaily: 0,
    mtdNett: 0,
    mtdTarget: 0,
    achiev: 0,
    banding: 0,
    selisihPct: 0,
    selisihRupiah: 0,
    s3Ptu: 0,
    s3GrabDineOut: 0,
    s3GoDineIn: 0,
    s3BankSaqu: 0,
    s3QrisQpon: 0,
    s3VTiktok: 0,
    s3VUltra25: 0,
    s3VUltra50: 0,
    s3VUltra100: 0,
    s3TotalVoucher: 0,
    s3Cash: 0,
    s3Bca: 0,
    s3Bni: 0,
    s3Bri: 0,
    s3Btn: 0,
    s3Mandiri: 0,
    s3Gopay: 0,
    s3Dana: 0,
    s3ShopeePay: 0,
    s3Ovo: 0,
    s3ShopeeFood: 0,
    s3GoResto: 0,
    s3GrabFood: 0,
    s3TotalCard: 0,
    s3TotalSales: 0,
    s3Selisih: 0,
  };
}

function sumRows(rows: DsaDayRow[], targetForPeriod: number, daysInMonth: number): DsaDayRow {
  const out = createEmptyDayRow(0, '', 'TTL', false);
  for (const r of rows) {
    for (const k of SHEET1_SUM_KEYS) {
      out[k] += r[k];
    }
  }
  out.apt = out.tickets > 0 ? Math.round(out.grossSales / out.tickets) : 0;
  const totalBtl = out.botolBs + out.botolWs;
  out.grbtl = totalBtl > 0 ? Math.round(out.grossSales / totalBtl) : 0;
  out.rtbtl = totalBtl > 0 ? Math.round(out.nettSales / totalBtl) : 0;
  out.mtdNett = out.nettSales;
  out.mtdTarget = targetForPeriod;
  out.targetPct = daysInMonth > 0 ? rows.length / daysInMonth : 0;
  out.achiev = targetForPeriod > 0 ? out.nettSales / targetForPeriod : 0;
  out.banding = daysInMonth > 0 ? rows.length / daysInMonth : 0;
  out.selisihPct = out.achiev - out.banding;
  out.selisihRupiah = out.nettSales - targetForPeriod;
  return out;
}

function formatPeriodLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) return monthKey;
  return `${EN_MONTHS_FULL[m - 1]} ${y}`;
}

function addCupVariant(
  entry: SalesEntry,
  key: string,
  cb: (b: number, w: number, o: number) => void
) {
  const c = entry.cups?.[key];
  if (!c) return;
  cb(c.black || 0, c.white || 0, c.other || 0);
}

function findMatchingCupKeys(settings: AppSettings, matcher: (lblUpper: string) => boolean, defaults: string[]): string[] {
  const set = new Set<string>(defaults);
  for (const r of settings.cups?.rowList ?? []) {
    if (matcher(r.label.trim().toUpperCase())) set.add(r.key);
  }
  for (const r of settings.additional?.rows ?? []) {
    if (matcher(r.label.trim().toUpperCase())) set.add(r.key);
  }
  return Array.from(set);
}

export function formatDsaInt(value: number, showZero = false): string {
  if (!Number.isFinite(value)) return showZero ? '0' : '-';
  if (Math.round(value) === 0) return showZero ? '0' : '-';
  return Math.round(value).toLocaleString('id-ID');
}

export function formatDsaDec(value: number, decimals = 2): string {
  if (!Number.isFinite(value) || value === 0) return '-';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatDsaPct(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0,00%';
  return `${(value * 100).toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function formatDsaRp(value: number, showDashForZero = true): string {
  if (!Number.isFinite(value) || Math.round(value) === 0) {
    return showDashForZero ? 'Rp -' : 'Rp 0';
  }
  const neg = value < 0;
  const abs = Math.abs(Math.round(value)).toLocaleString('id-ID');
  return neg ? `Rp (${abs})` : `Rp ${abs}`;
}

export function buildDsaMonthReport(
  entries: SalesEntry[],
  monthKey: string,
  settings: AppSettings,
  formulas: FormulaConfig
): DsaMonthReport {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const dsaCfg = settings.excelExport.dsa;
  const monthlyTarget = Math.max(0, Number.isFinite(dsaCfg.monthlyTarget) ? dsaCfg.monthlyTarget : 0);
  const bonusDailyRate = (Number.isFinite(dsaCfg.bonusDailyPct) ? dsaCfg.bonusDailyPct : 0.75) / 100;
  const bonusMonthlyRate = (Number.isFinite(dsaCfg.bonusMonthlyPct) ? dsaCfg.bonusMonthlyPct : 1) / 100;

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    const empty = createEmptyDayRow();
    return {
      monthKey,
      periodLabel: monthKey,
      daysInMonth: 0,
      entryDayCount: 0,
      monthlyTarget,
      daysMetTarget: 0,
      currentRunRate: 0,
      days: [],
      weeks: [],
      totals: empty,
      totalDailyBonus: 0,
      monthlyBonusAmount: 0,
      regLykoneTotal: 0,
      largeRicheTotal: 0,
    };
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const monthPrefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
  const dailyTarget = daysInMonth > 0 ? monthlyTarget / daysInMonth : 0;

  const byDate = new Map<string, SalesEntry[]>();
  for (const e of entries) {
    if (!e.date || !e.date.startsWith(monthPrefix)) continue;
    const list = byDate.get(e.date);
    if (list) list.push(e);
    else byDate.set(e.date, [e]);
  }

  const keysDubai = findMatchingCupKeys(settings, (l) => l.includes('DUBAI') || l.includes('DUBAY'), ['dubai_chewy']);
  const keysBumble = findMatchingCupKeys(settings, (l) => l.includes('BUMBLE'), ['bumblebee']);
  const keysRiche = findMatchingCupKeys(settings, (l) => l.includes('RICHE'), ['riche']);
  const keysRegular = findMatchingCupKeys(settings, (l) => l === 'REGULAR' || l === 'REG', ['regular']);
  const keysLarge = findMatchingCupKeys(settings, (l) => l === 'LARGE' || l === 'LRG', ['large']);
  const keysConeRed = findMatchingCupKeys(settings, (l) => l.includes('RED') || l.includes('MERAH'), ['cone_red']);
  const keysConeGreen = findMatchingCupKeys(settings, (l) => l.includes('GREEN') || l.includes('HIJAU'), ['cone_green']);
  const keysThp250 = findMatchingCupKeys(settings, (l) => l.includes('THP') && l.includes('250'), ['thp_250']);
  const keysThp500 = findMatchingCupKeys(settings, (l) => l.includes('THP') && l.includes('500'), ['thp_500']);
  const keysPristine = findMatchingCupKeys(settings, (l) => l.includes('PRISTINE'), ['pristine']);

  const hasGrbtlFormula = isFormulaCellActive(formulas, 'grbtl');
  const hasRtbtlFormula = isFormulaCellActive(formulas, 'rtbtl');

  const days: DsaDayRow[] = [];
  let entryDayCount = 0;
  let runningNett = 0;
  let runningTarget = 0;
  let daysMetTarget = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dt = new Date(year, month - 1, day);
    const dow = dt.getDay(); // 0 = Sun, 6 = Sat
    const dayName = ID_DAYS_UPPER[dow];
    const isWeekend = dow === 0 || dow === 6;
    const dateISO = `${monthPrefix}-${String(day).padStart(2, '0')}`;
    const dayEntries = byDate.get(dateISO) ?? [];

    const row = createEmptyDayRow(day, dateISO, dayName, isWeekend);
    row.hasEntry = dayEntries.length > 0;
    if (row.hasEntry) entryDayCount += 1;

    row.targetHarian = Math.round(dailyTarget);
    row.targetPct = daysInMonth > 0 ? 1 / daysInMonth : 0;

    let savedGrbtl = 0;
    let savedRtbtl = 0;

    for (const entry of dayEntries) {
      row.grossSales += entry.summary?.grossSales ?? 0;
      row.tickets += entry.summary?.tiket ?? 0;
      row.nettSales += entry.nettSales ?? (entry.summary?.grossSales ?? 0) - (entry.summary?.discount ?? 0);
      row.s3Cash += entry.summary?.cash ?? 0;
      savedGrbtl += entry.grbtl ?? 0;
      savedRtbtl += entry.rtbtl ?? 0;

      // Gramasi / Botol / Rerun
      row.prodUseBs += parseDecimal(entry.gramasi?.gramasiTable?.black?.gramasi, 0);
      row.prodUseWs += parseDecimal(entry.gramasi?.gramasiTable?.white?.gramasi, 0);
      row.botolBs += parseDecimal(entry.gramasi?.gramasiTable?.black?.botol, 0);
      row.botolWs += parseDecimal(entry.gramasi?.gramasiTable?.white?.botol, 0);
      row.rerunBotolBs += parseDecimal(entry.gramasi?.gramasiTable?.black?.rerun, 0);
      row.rerunBotolWs += parseDecimal(entry.gramasi?.gramasiTable?.white?.rerun, 0);

      // Cups
      keysDubai.forEach((k) => addCupVariant(entry, k, (b, w, o) => { row.dubayChewy += b + w + o; }));
      keysBumble.forEach((k) => addCupVariant(entry, k, (b, w) => { row.bumblebeeBs += b; row.bumblebeeWs += w; }));
      keysRiche.forEach((k) => addCupVariant(entry, k, (b, w) => { row.richeBs += b; row.richeWs += w; }));
      keysRegular.forEach((k) => addCupVariant(entry, k, (b, w) => { row.regularBs += b; row.regularWs += w; }));
      keysLarge.forEach((k) => addCupVariant(entry, k, (b, w) => { row.largeBs += b; row.largeWs += w; }));
      keysConeRed.forEach((k) => addCupVariant(entry, k, (b, w) => { row.lykoneRedBs += b; row.lykoneRedWs += w; }));
      keysConeGreen.forEach((k) => addCupVariant(entry, k, (b, w) => { row.lykoneGreenBs += b; row.lykoneGreenWs += w; }));
      keysThp250.forEach((k) => addCupVariant(entry, k, (b, w) => { row.thpBs250 += b; row.thpWs250 += w; }));
      keysThp500.forEach((k) => addCupVariant(entry, k, (b, w) => { row.thpBs500 += b; row.thpWs500 += w; }));
      keysPristine.forEach((k) => addCupVariant(entry, k, (b, w, o) => { row.pristineNormal += b + w + o; }));

      // Extra menu: Smoothies & Collagen
      for (const item of entry.extraMenu?.smoothiesCollagen ?? []) {
        const total = (item.normal || 0) + (item.goGrabfood || 0);
        const lbl = item.label.trim().toLowerCase();
        if (lbl.includes('strawberry') || lbl.includes('stroberi')) row.smoothieStrawberry += total;
        else if (lbl.includes('peach')) row.smoothiePeach += total;
        else if (lbl.includes('mango') && lbl.includes('longan')) row.colMangoLongan += total;
        else if (lbl.includes('mango')) row.colMango += total;
        else if ((lbl.includes('kiwee') || lbl.includes('kiwi')) && lbl.includes('longan')) row.colKiweeLongan += total;
        else if (lbl.includes('kiwee') || lbl.includes('kiwi')) row.colKiwee += total;
        else if (lbl.includes('dragon') && lbl.includes('lychee')) row.colDragonLychee += total;
        else if (lbl.includes('dragon')) row.colDragon += total;
      }

      // Extra menu: Yogulato 330ml
      for (const item of entry.extraMenu?.yogulato330 ?? []) {
        const total = (item.normal || 0) + (item.gofood || 0) + (item.grabfood || 0);
        const lbl = item.label.trim().toLowerCase();
        if (lbl.includes('cookie')) row.y330Cookie += total;
        else if (lbl.includes('ichi') || lbl.includes('straw')) row.y330Ichi += total;
        else if (lbl.includes('matcha') || lbl.includes('bean')) row.y330Matcha += total;
        else if (lbl.includes('plain')) row.y330Plain += total;
      }

      // Extra menu: Yogulato 100ml
      for (const item of entry.extraMenu?.yogulato100 ?? []) {
        const total = (item.normal || 0) + (item.gofood || 0) + (item.grabfood || 0);
        const lbl = item.label.trim().toLowerCase();
        if (lbl.includes('cookie')) row.y100Cookie += total;
        else if (lbl.includes('ichi') || lbl.includes('straw')) row.y100Ichi += total;
        else if (lbl.includes('matcha') || lbl.includes('bean')) row.y100Matcha += total;
        else if (lbl.includes('plain')) row.y100Plain += total;
      }

      // Vouchers -> Sheet 3 mapping
      for (const v of entry.vouchers ?? []) {
        const amt = v.amount || 0;
        if (!amt) continue;
        const lbl = getDisplayMethodLabel(v.method, v.customLabel).toUpperCase();
        if (lbl.includes('PTU')) row.s3Ptu += amt;
        else if (lbl.includes('GRAB DINE') || lbl.includes('DINE OUT')) row.s3GrabDineOut += amt;
        else if (lbl.includes('GO DINE') || lbl.includes('DINE IN')) row.s3GoDineIn += amt;
        else if (lbl.includes('SAQU')) row.s3BankSaqu += amt;
        else if (lbl.includes('QPON')) row.s3QrisQpon += amt;
        else if (lbl.includes('TIKTOK')) row.s3VTiktok += amt;
        else if (lbl.includes('ULTRA') && lbl.includes('25')) row.s3VUltra25 += amt;
        else if (lbl.includes('ULTRA') && lbl.includes('50')) row.s3VUltra50 += amt;
        else if (lbl.includes('ULTRA') && lbl.includes('100')) row.s3VUltra100 += amt;
        else if (lbl.includes('ULTRA')) row.s3VUltra50 += amt;
        else row.s3Ptu += amt; // other voucher falls into summary voucher bucket
      }

      // Cards & Online Food -> Sheet 1 & Sheet 3 mapping
      for (const c of entry.cards ?? []) {
        const amt = c.amount || 0;
        const lbl = getDisplayMethodLabel(c.method, c.customLabel).toUpperCase();
        const extraQty = parseDecimal(c.extra, 0);
        if (lbl.includes('GO FOOD') || lbl.includes('GOFOOD') || lbl.includes('GORESTO') || lbl.includes('GO RESTO')) {
          row.s3GoResto += amt;
          row.goRestoTrans += amt;
          row.goRestoTkt += extraQty;
        } else if (lbl.includes('GRAB')) {
          row.s3GrabFood += amt;
          row.grabTrans += amt;
          row.grabTkt += extraQty;
        } else if (lbl.includes('SHOPEE FOOD') || lbl.includes('SHOPEEFOOD')) {
          row.s3ShopeeFood += amt;
          row.shopeeTrans += amt;
          row.shopeeTkt += extraQty;
        } else if (lbl.includes('SHOPEE PAY') || lbl.includes('SHOPEEPAY')) {
          row.s3ShopeePay += amt;
        } else if (lbl.includes('GOPAY') || lbl.includes('GO PAY')) {
          row.s3Gopay += amt;
        } else if (lbl.includes('DANA')) {
          row.s3Dana += amt;
        } else if (lbl.includes('OVO')) {
          row.s3Ovo += amt;
        } else if (lbl.includes('BCA')) {
          row.s3Bca += amt;
        } else if (lbl.includes('BNI')) {
          row.s3Bni += amt;
        } else if (lbl.includes('BRI')) {
          row.s3Bri += amt;
        } else if (lbl.includes('BTN')) {
          row.s3Btn += amt;
        } else if (lbl.includes('MANDIRI')) {
          row.s3Mandiri += amt;
        } else if (lbl.includes('CASH') || lbl.includes('TUNAI')) {
          row.s3Cash += amt;
        } else {
          row.s3Bca += amt;
        }
      }
    }

    // Subtotals within day row
    row.totalLykoneBs = row.lykoneRedBs + row.lykoneGreenBs;
    row.totalLykoneWs = row.lykoneRedWs + row.lykoneGreenWs;
    row.totalThp = row.thpBs250 + row.thpBs500 + row.thpWs250 + row.thpWs500;
    row.totalSmoothies = row.smoothieStrawberry + row.smoothiePeach;
    row.totalCollagen =
      row.colMango +
      row.colMangoLongan +
      row.colKiwee +
      row.colKiweeLongan +
      row.colDragon +
      row.colDragonLychee;
    row.totalYogulato =
      row.y330Cookie +
      row.y330Ichi +
      row.y330Matcha +
      row.y330Plain +
      row.y100Cookie +
      row.y100Ichi +
      row.y100Matcha +
      row.y100Plain;
    row.totalPristine = row.pristineBundling + row.pristineNormal;

    row.apt = row.tickets > 0 ? Math.round(row.grossSales / row.tickets) : 0;

    // grbtl / rtbtl using formula engine when active
    if (row.hasEntry) {
      if (hasGrbtlFormula || hasRtbtlFormula) {
        const ctx = aggregateEntriesToContext(dayEntries, settings);
        const ev = evaluateAllFormulas(formulas, ctx, settings);
        if (hasGrbtlFormula && typeof ev.values.grbtl === 'number' && Number.isFinite(ev.values.grbtl)) {
          row.grbtl = Math.round(ev.values.grbtl);
        }
        if (hasRtbtlFormula && typeof ev.values.rtbtl === 'number' && Number.isFinite(ev.values.rtbtl)) {
          row.rtbtl = Math.round(ev.values.rtbtl);
        }
      }
      if (row.grbtl === 0 && savedGrbtl !== 0) row.grbtl = Math.round(savedGrbtl);
      if (row.rtbtl === 0 && savedRtbtl !== 0) row.rtbtl = Math.round(savedRtbtl);
      const totalBotol = row.botolBs + row.botolWs;
      if (row.grbtl === 0 && row.grossSales > 0 && totalBotol > 0) {
        row.grbtl = Math.round(row.grossSales / totalBotol);
      }
      if (row.rtbtl === 0 && row.nettSales > 0 && totalBotol > 0) {
        row.rtbtl = Math.round(row.nettSales / totalBotol);
      }
    }

    // Sheet 2 MTD & bonus calculation
    runningNett += row.nettSales;
    runningTarget += row.targetHarian;
    row.mtdNett = Math.round(runningNett);
    row.mtdTarget = Math.round(runningTarget);
    row.bonusMet = row.targetHarian > 0 && row.nettSales >= row.targetHarian;
    if (row.bonusMet) daysMetTarget += 1;
    row.bonusDaily = row.bonusMet ? Math.round(row.nettSales * bonusDailyRate) : 0;
    row.achiev = monthlyTarget > 0 ? row.mtdNett / monthlyTarget : 0;
    row.banding = daysInMonth > 0 ? day / daysInMonth : 0;
    row.selisihPct = row.achiev - row.banding;
    row.selisihRupiah = row.mtdNett - row.mtdTarget;

    // Sheet 3 totals
    row.s3TotalVoucher =
      row.s3Ptu +
      row.s3GrabDineOut +
      row.s3GoDineIn +
      row.s3BankSaqu +
      row.s3QrisQpon +
      row.s3VTiktok +
      row.s3VUltra25 +
      row.s3VUltra50 +
      row.s3VUltra100;
    row.s3TotalCard =
      row.s3Bca +
      row.s3Bni +
      row.s3Bri +
      row.s3Btn +
      row.s3Mandiri +
      row.s3Gopay +
      row.s3Dana +
      row.s3ShopeePay +
      row.s3Ovo +
      row.s3ShopeeFood +
      row.s3GoResto +
      row.s3GrabFood;
    row.s3TotalSales = row.s3TotalVoucher + row.s3Cash + row.s3TotalCard;
    row.s3Selisih = row.s3TotalSales - row.grossSales;

    days.push(row);
  }

  // Group Sheet 1 rows into weeks (ending every Sunday, matching PDF)
  const weeks: DsaWeekGroup[] = [];
  let bucket: DsaDayRow[] = [];
  for (const d of days) {
    bucket.push(d);
    if (d.dayName === 'MINGGU' || d.day === daysInMonth) {
      const idx = weeks.length + 1;
      const wTarget = bucket.reduce((s, r) => s + r.targetHarian, 0);
      weeks.push({
        weekIndex: idx,
        label: `WEEK`,
        days: bucket,
        totals: sumRows(bucket, wTarget, daysInMonth),
      });
      bucket = [];
    }
  }

  const totals = sumRows(days, monthlyTarget, daysInMonth);
  const totalDailyBonus = days.reduce((s, d) => s + d.bonusDaily, 0);
  const monthlyBonusAmount = Math.round(totals.nettSales * bonusMonthlyRate);
  const currentRunRate = monthlyTarget > 0 ? totals.nettSales / monthlyTarget : 0;
  const regLykoneTotal =
    totals.regularBs + totals.regularWs + totals.totalLykoneBs + totals.totalLykoneWs;
  const largeRicheTotal =
    totals.largeBs + totals.largeWs + totals.richeBs + totals.richeWs;

  return {
    monthKey,
    periodLabel: formatPeriodLabel(monthKey),
    daysInMonth,
    entryDayCount,
    monthlyTarget,
    daysMetTarget,
    currentRunRate,
    days,
    weeks,
    totals,
    totalDailyBonus,
    monthlyBonusAmount,
    regLykoneTotal,
    largeRicheTotal,
  };
}

function toArgb(hex: string, fallback: string): string {
  const cleaned = hex?.trim().replace('#', '').toUpperCase();
  return /^[0-9A-F]{6}$/.test(cleaned) ? `FF${cleaned}` : fallback;
}

function safeSheetName(name: string, fallback: string, used: Set<string>): string {
  const base = name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || fallback;
  let candidate = base;
  let i = 2;
  while (used.has(candidate.toUpperCase())) {
    const suffix = ` ${i}`;
    candidate = base.slice(0, 31 - suffix.length) + suffix;
    i += 1;
  }
  used.add(candidate.toUpperCase());
  return candidate;
}

function colLetter(col1: number): string {
  let n = col1;
  let res = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    res = String.fromCharCode(65 + rem) + res;
    n = Math.floor((n - 1) / 26);
  }
  return res;
}

export async function exportDsaToExcel(
  report: DsaMonthReport,
  settings: AppSettings
): Promise<void> {
  const ex = settings.excelExport.dsa;
  const outlet = (settings.outletName?.trim() || 'OUTLET').toUpperCase();
  const usedNames = new Set<string>();
  const s1Name = safeSheetName(ex.sheet1Name || 'DSA', 'DSA', usedNames);
  const s2Name = safeSheetName(ex.sheet2Name || 'TARGET BONUS', 'TARGET BONUS', usedNames);
  const s3Name = safeSheetName(ex.sheet3Name || 'SUMMARY REPORT', 'SUMMARY REPORT', usedNames);

  const fontName = ex.fontName || 'Calibri';
  const fontSize = ex.fontSize || 9;
  const rowH = ex.rowHeight || 17;
  const bdrStyle = ex.borderStyle || 'thin';

  const border: Partial<ExcelJS.Borders> = {
    top: { style: bdrStyle, color: { argb: 'FF000000' } },
    left: { style: bdrStyle, color: { argb: 'FF000000' } },
    bottom: { style: bdrStyle, color: { argb: 'FF000000' } },
    right: { style: bdrStyle, color: { argb: 'FF000000' } },
  };

  const makeFill = (hex: string, fb: string): ExcelJS.Fill => ({
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: toArgb(hex, fb) },
  });

  const fillYellow = makeFill(ex.colors.headerYellow, 'FFFFFF99');
  const fillOrange = makeFill(ex.colors.accentOrange, 'FFFF9900');
  const fillWeekAmber = makeFill(ex.colors.weekAmber, 'FFFFB633');
  const fillGreen = makeFill(ex.colors.dateGreen, 'FF00FF00');
  const fillWeekend = makeFill(ex.colors.weekendYellow, 'FFFFFF00');
  const fillTeal = makeFill(ex.colors.targetTeal, 'FF33CCCC');
  const fillOlive = makeFill(ex.colors.targetOlive, 'FF808000');
  const fillNavy = makeFill(ex.colors.totalBlue, 'FF153D64');
  const fillMint = makeFill(ex.colors.summaryMint, 'FFCCFFCC');
  const fillRed = makeFill(ex.colors.settlementRed, 'FFFF0000');
  const fillGold = makeFill(ex.colors.summaryGold, 'FFFFCC00');
  const fillDelivery = makeFill(ex.colors.deliveryGreen, 'FF4EA72E');
  const fillLightGrey = makeFill('#F2F2F2', 'FFF2F2F2');
  const fillWhite = makeFill('#FFFFFF', 'FFFFFFFF');

  const fillBlack = makeFill('#000000', 'FF000000');

  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Laporan Penjualan';
  wb.created = new Date();

  // =========================================================
  // SHEET 1: DSA (TABEL DAILY SALES REPORT)
  // =========================================================
  const ws1 = wb.addWorksheet(s1Name, {
    views: [{ showGridLines: ex.showGridLines ?? true }],
  });

  // Row 1: Title
  ws1.getCell('A1').value = ex.titleSheet1 || 'TABEL DAILY SALES REPORT';
  ws1.getCell('A1').font = { name: fontName, size: fontSize + 2, bold: true };
  ws1.getRow(1).height = 20;

  // Rows 2-5: Top-left summary box (A:B labels, C:D values) matching screenshot
  const leftSummary: {
    row: number;
    label: string;
    value: string | number | ExcelJS.CellFormulaValue;
    numFmt?: string;
    align?: 'center' | 'right';
    isBlack?: boolean;
  }[] = [
    { row: 2, label: 'PERIODE :', value: report.periodLabel, align: 'center' },
    { row: 3, label: 'OUTLET :', value: outlet, align: 'center' },
    {
      row: 4,
      label: 'SALES TARGET (RP)',
      value: report.monthlyTarget,
      numFmt: '_("Rp"* #,##0_);_("Rp"* (#,##0);_("Rp"* "-"_);_(@_)',
      align: 'right',
      isBlack: true,
    },
    {
      row: 5,
      label: 'CURRENT RUN RATE',
      value:
        report.monthlyTarget > 0
          ? { formula: `IFERROR(E${report.daysInMonth + report.weeks.length + 10}/C4,0)`, result: report.currentRunRate }
          : 0,
      numFmt: '0.00%',
      align: 'right',
    },
  ];
  leftSummary.forEach((item) => {
    ws1.getRow(item.row).height = 18;
    ws1.mergeCells(item.row, 1, item.row, 2);
    ws1.mergeCells(item.row, 3, item.row, 4);
    const cL = ws1.getCell(item.row, 1);
    const cV = ws1.getCell(item.row, 3);
    cL.value = item.label;
    cL.font = { name: fontName, size: fontSize, bold: true };
    cL.alignment = { horizontal: 'right', vertical: 'middle' };
    cL.fill = fillYellow;
    cV.value = item.value;
    cV.font = {
      name: fontName,
      size: fontSize,
      bold: true,
      color: { argb: item.isBlack ? 'FFFFFFFF' : 'FF000000' },
    };
    cV.alignment = { horizontal: item.align ?? 'right', vertical: 'middle' };
    cV.fill = item.isBlack ? fillBlack : fillYellow;
    if (item.numFmt) cV.numFmt = item.numFmt;
    for (let cc = 1; cc <= 4; cc += 1) {
      ws1.getCell(item.row, cc).border = border;
    }
  });

  // Top-right mini summary (F2..G5, clean borderless white matching screenshot)
  const miniSummary: [string, number][] = [
    ['Sales', report.totals.grossSales],
    ['TKT', report.totals.tickets],
    ['Reg Lykone', report.regLykoneTotal],
    ['Large Riche', report.largeRicheTotal],
  ];
  miniSummary.forEach(([lbl, val], idx) => {
    const r = idx + 2;
    const cL = ws1.getCell(r, 6);
    const cV = ws1.getCell(r, 7);
    cL.value = lbl;
    cL.font = { name: fontName, size: fontSize, bold: true };
    cL.alignment = { horizontal: 'left', vertical: 'middle' };
    cV.value = val;
    cV.font = { name: fontName, size: fontSize, bold: true };
    cV.numFmt = '#,##0';
    cV.alignment = { horizontal: 'right', vertical: 'middle' };
  });

  ws1.getRow(6).height = 10;

  // Sheet 1 Columns Definition (73 columns)
  interface S1ColDef {
    label: string;
    key: DsaNumericKey | 'day';
    width: number;
    fmt?: string;
    isFormulaCol?: boolean;
  }
  const s1Cols: S1ColDef[] = [
    { label: 'DATE', key: 'day', width: 5 },
    { label: 'TARGET HARIAN', key: 'targetHarian', width: 12, fmt: '#,##0' },
    { label: 'TARGET TICKET', key: 'targetTicket', width: 9, fmt: '#,##0' },
    { label: 'GROSS SLS POS', key: 'grossSales', width: 13, fmt: '#,##0' },
    { label: 'NET SLS - POS', key: 'nettSales', width: 13, fmt: '#,##0' },
    { label: 'TICKETS', key: 'tickets', width: 8, fmt: '#,##0' },
    { label: 'APT', key: 'apt', width: 10, fmt: '#,##0', isFormulaCol: true },
    { label: 'BS', key: 'prodUseBs', width: 8, fmt: '#,##0.##' },
    { label: 'WS/WZ', key: 'prodUseWs', width: 8, fmt: '#,##0.##' },
    { label: 'BS', key: 'botolBs', width: 7, fmt: '#,##0.##' },
    { label: 'WS/WZ', key: 'botolWs', width: 7, fmt: '#,##0.##' },
    { label: 'BS', key: 'rerunBotolBs', width: 7, fmt: '#,##0.##' },
    { label: 'WZ/WS', key: 'rerunBotolWs', width: 7, fmt: '#,##0.##' },
    { label: 'BS', key: 'rerunProdBs', width: 7, fmt: '#,##0.##' },
    { label: 'WZ/WS', key: 'rerunProdWs', width: 7, fmt: '#,##0.##' },
    { label: 'GRBTL', key: 'grbtl', width: 10, fmt: '#,##0' },
    { label: 'RTBTL', key: 'rtbtl', width: 10, fmt: '#,##0' },
    { label: 'DUBAY CHEWY', key: 'dubayChewy', width: 8, fmt: '#,##0' },
    { label: 'BS', key: 'bumblebeeBs', width: 6, fmt: '#,##0' },
    { label: 'WS/WZ', key: 'bumblebeeWs', width: 6, fmt: '#,##0' },
    { label: 'BS', key: 'richeBs', width: 6, fmt: '#,##0' },
    { label: 'WS/WZ', key: 'richeWs', width: 6, fmt: '#,##0' },
    { label: 'BS', key: 'regularBs', width: 6, fmt: '#,##0' },
    { label: 'WS/WZ', key: 'regularWs', width: 6, fmt: '#,##0' },
    { label: 'BS', key: 'largeBs', width: 6, fmt: '#,##0' },
    { label: 'WS/WZ', key: 'largeWs', width: 6, fmt: '#,##0' },
    { label: 'BS', key: 'lykoneRedBs', width: 6, fmt: '#,##0' },
    { label: 'WS/WZ', key: 'lykoneRedWs', width: 6, fmt: '#,##0' },
    { label: 'BS', key: 'lykoneGreenBs', width: 6, fmt: '#,##0' },
    { label: 'WS/WZ', key: 'lykoneGreenWs', width: 6, fmt: '#,##0' },
    { label: 'BS', key: 'totalLykoneBs', width: 6, fmt: '#,##0', isFormulaCol: true },
    { label: 'WS/WZ', key: 'totalLykoneWs', width: 6, fmt: '#,##0', isFormulaCol: true },
    { label: 'BS 250', key: 'thpBs250', width: 7, fmt: '#,##0' },
    { label: 'BS 500', key: 'thpBs500', width: 7, fmt: '#,##0' },
    { label: 'WS/WZ 250', key: 'thpWs250', width: 8, fmt: '#,##0' },
    { label: 'WS/WZ 500', key: 'thpWs500', width: 8, fmt: '#,##0' },
    { label: 'TOTAL THP', key: 'totalThp', width: 8, fmt: '#,##0', isFormulaCol: true },
    { label: 'STRAWBERRY', key: 'smoothieStrawberry', width: 9, fmt: '#,##0' },
    { label: 'PEACH', key: 'smoothiePeach', width: 7, fmt: '#,##0' },
    { label: 'Total Smoothies', key: 'totalSmoothies', width: 9, fmt: '#,##0', isFormulaCol: true },
    { label: 'Mango', key: 'colMango', width: 7, fmt: '#,##0' },
    { label: 'Mango - Longan', key: 'colMangoLongan', width: 9, fmt: '#,##0' },
    { label: 'Kiwee', key: 'colKiwee', width: 7, fmt: '#,##0' },
    { label: 'Kiwee - Longan', key: 'colKiweeLongan', width: 9, fmt: '#,##0' },
    { label: 'Dragon', key: 'colDragon', width: 7, fmt: '#,##0' },
    { label: 'Dragon - Lychee', key: 'colDragonLychee', width: 9, fmt: '#,##0' },
    { label: 'Total Collagen Drink', key: 'totalCollagen', width: 10, fmt: '#,##0', isFormulaCol: true },
    { label: 'Cookie Dough & Raisin', key: 'y330Cookie', width: 10, fmt: '#,##0' },
    { label: 'Ichi Go Mochi Strawberry', key: 'y330Ichi', width: 10, fmt: '#,##0' },
    { label: "Bean Missin'U Matcha", key: 'y330Matcha', width: 10, fmt: '#,##0' },
    { label: 'Plain Sally', key: 'y330Plain', width: 8, fmt: '#,##0' },
    { label: 'Cookie Dough & Raisin', key: 'y100Cookie', width: 10, fmt: '#,##0' },
    { label: 'Ichi Go Mochi Strawberry', key: 'y100Ichi', width: 10, fmt: '#,##0' },
    { label: "Bean Missin'U Matcha", key: 'y100Matcha', width: 10, fmt: '#,##0' },
    { label: 'Plain Sally', key: 'y100Plain', width: 8, fmt: '#,##0' },
    { label: 'Total Yogulato', key: 'totalYogulato', width: 9, fmt: '#,##0', isFormulaCol: true },
    { label: 'Crunch', key: 'topCrunch', width: 7, fmt: '#,##0' },
    { label: 'Fruit', key: 'topFruit', width: 7, fmt: '#,##0' },
    { label: 'Sauce', key: 'topSauce', width: 7, fmt: '#,##0' },
    { label: 'BUNDLING', key: 'pristineBundling', width: 8, fmt: '#,##0' },
    { label: 'NORMAL', key: 'pristineNormal', width: 8, fmt: '#,##0' },
    { label: 'TOTAL PRISTINE', key: 'totalPristine', width: 9, fmt: '#,##0', isFormulaCol: true },
    { label: 'BTL', key: 'goRestoBtl', width: 6, fmt: '#,##0' },
    { label: 'TKT', key: 'goRestoTkt', width: 6, fmt: '#,##0' },
    { label: 'CUP', key: 'goRestoCup', width: 6, fmt: '#,##0' },
    { label: 'TRANS', key: 'goRestoTrans', width: 11, fmt: '#,##0' },
    { label: 'BTL', key: 'grabBtl', width: 6, fmt: '#,##0' },
    { label: 'TKT', key: 'grabTkt', width: 6, fmt: '#,##0' },
    { label: 'CUP', key: 'grabCup', width: 6, fmt: '#,##0' },
    { label: 'TRANS', key: 'grabTrans', width: 11, fmt: '#,##0' },
    { label: 'BTL', key: 'shopeeBtl', width: 6, fmt: '#,##0' },
    { label: 'TKT', key: 'shopeeTkt', width: 6, fmt: '#,##0' },
    { label: 'CUP', key: 'shopeeCup', width: 6, fmt: '#,##0' },
    { label: 'TRANS', key: 'shopeeTrans', width: 11, fmt: '#,##0' },
  ];

  ws1.columns = s1Cols.map((c, idx) => {
    const ltr = colLetter(idx + 1);
    const customW = ex.colWidths1?.[ltr];
    return { width: typeof customW === 'number' && customW >= 4 ? customW : c.width };
  });

  // Row 7: DATE vertical header (A7:A9), green period banner (B7:E7), orange 80.000 (F7), and SOLD PRODUCT banner
  ws1.getRow(7).height = 20;
  ws1.getRow(8).height = 22;
  ws1.getRow(9).height = 28;

  ws1.mergeCells(7, 1, 9, 1);
  const dateHdr = ws1.getCell(7, 1);
  dateHdr.value = 'DATE';
  dateHdr.font = { name: fontName, size: fontSize, bold: true };
  dateHdr.alignment = { horizontal: 'center', vertical: 'middle', textRotation: 90 };
  dateHdr.fill = fillGreen;
  for (let rr = 7; rr <= 9; rr += 1) {
    ws1.getCell(rr, 1).border = border;
  }

  ws1.mergeCells(7, 2, 7, 5);
  const periodBanner = ws1.getCell(7, 2);
  periodBanner.value = report.periodLabel;
  periodBanner.font = { name: fontName, size: fontSize, bold: true };
  periodBanner.alignment = { horizontal: 'center', vertical: 'middle' };
  periodBanner.fill = fillGreen;
  for (let cc = 2; cc <= 5; cc += 1) {
    ws1.getCell(7, cc).border = border;
  }

  const benchCell = ws1.getCell(7, 6);
  benchCell.value = 80000;
  benchCell.numFmt = '#,##0';
  benchCell.font = { name: fontName, size: fontSize, bold: true };
  benchCell.alignment = { horizontal: 'right', vertical: 'middle' };
  benchCell.fill = fillOrange;
  benchCell.border = border;

  ws1.mergeCells(7, 18, 7, 62);
  const soldBanner = ws1.getCell(7, 18);
  soldBanner.value = 'SOLD PRODUCT (PRODUK YANG TERJUAL)';
  soldBanner.font = { name: fontName, size: fontSize + 1, bold: true };
  soldBanner.alignment = { horizontal: 'center', vertical: 'middle' };
  soldBanner.fill = fillYellow;
  soldBanner.border = border;

  // Merge B8:G9 vertically for clean tall yellow sales headers (matching screenshot)
  for (let cc = 2; cc <= 7; cc += 1) {
    const col = s1Cols[cc - 1];
    ws1.mergeCells(8, cc, 9, cc);
    const cell = ws1.getCell(8, cc);
    cell.value = col.label;
    cell.font = { name: fontName, size: fontSize, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.fill = fillYellow;
    ws1.getCell(8, cc).border = border;
    ws1.getCell(9, cc).border = border;
  }

  // Row 8: Group headers for cols H..BV (8..74)
  const s1Groups: [number, number, string, ExcelJS.Fill][] = [
    [8, 9, 'PRODUCT USE', fillYellow],
    [10, 11, 'BOTTLE USED', fillYellow],
    [12, 13, 'RERUN BOTOL', fillYellow],
    [14, 15, 'RERUN PRODUCT', fillYellow],
    [16, 17, 'RATIO', fillYellow],
    [18, 18, 'DUBAY CHEWY', fillOrange],
    [19, 20, 'BUMBLEBEE', fillOrange],
    [21, 22, 'RICHE', fillOrange],
    [23, 24, 'REGULAR', fillOrange],
    [25, 26, 'LARGE', fillOrange],
    [27, 28, 'LYKONE RED', fillOrange],
    [29, 30, 'LYKONE GREEN', fillOrange],
    [31, 32, 'TOTAL LYKONE', fillOrange],
    [33, 37, 'TAKE HOME PACK', fillOrange],
    [38, 40, 'SMOOTHIES (CUP)', fillOrange],
    [41, 47, 'COLLAGEN DRINK (CUP)', fillOrange],
    [48, 51, 'YOGULATO 330ML (CUP)', fillOrange],
    [52, 56, 'YOGULATO 100ML (PINT)', fillOrange],
    [57, 59, 'Additional Topping', fillOrange],
    [60, 62, 'PRISTINE', fillOrange],
    [63, 66, 'Go Resto', fillYellow],
    [67, 70, 'GRAB', fillYellow],
    [71, 74, 'SHOPEE FOOD', fillYellow],
  ];
  s1Groups.forEach(([c1, c2, text, fill]) => {
    if (c2 > c1) ws1.mergeCells(8, c1, 8, c2);
    const cell = ws1.getCell(8, c1);
    cell.value = text;
    cell.font = { name: fontName, size: fontSize, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.fill = fill;
    for (let cc = c1; cc <= c2; cc += 1) {
      ws1.getCell(8, cc).border = border;
    }
  });

  // Row 9: Column labels for cols H..BV (8..74)
  s1Cols.forEach((col, i) => {
    const cNum = i + 1;
    if (cNum <= 7) return;
    const c = ws1.getCell(9, cNum);
    c.value = col.label;
    c.font = { name: fontName, size: fontSize, bold: true };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.fill = cNum === 16 || cNum === 17 ? fillYellow : fillOrange;
    c.border = border;
  });

  // Weekly data rows + WEEK subtotal rows
  let r1 = 10;
  const s1DayRowMap = new Map<number, number>();
  const weekRows: number[] = [];

  for (const week of report.weeks) {
    const wStart = r1;
    for (const d of week.days) {
      ws1.getRow(r1).height = rowH;
      s1DayRowMap.set(d.day, r1);
      s1Cols.forEach((col, idx) => {
        const cNum = idx + 1;
        const cell = ws1.getCell(r1, cNum);
        cell.font = { name: fontName, size: fontSize };
        cell.border = border;
        if (col.key === 'day') {
          cell.value = d.day;
          cell.fill = d.isWeekend ? fillWeekAmber : fillWhite;
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else {
          if (d.isWeekend) {
            cell.fill = fillWeekAmber;
          }
          const val = d[col.key];
          if (col.key === 'apt') {
            cell.value = { formula: `IFERROR(D${r1}/F${r1},0)`, result: d.apt };
          } else if (col.key === 'totalLykoneBs') {
            cell.value = { formula: `AA${r1}+AC${r1}`, result: d.totalLykoneBs };
          } else if (col.key === 'totalLykoneWs') {
            cell.value = { formula: `AB${r1}+AD${r1}`, result: d.totalLykoneWs };
          } else if (col.key === 'totalThp') {
            cell.value = { formula: `SUM(AG${r1}:AJ${r1})`, result: d.totalThp };
          } else if (col.key === 'totalSmoothies') {
            cell.value = { formula: `SUM(AL${r1}:AM${r1})`, result: d.totalSmoothies };
          } else if (col.key === 'totalCollagen') {
            cell.value = { formula: `SUM(AO${r1}:AT${r1})`, result: d.totalCollagen };
          } else if (col.key === 'totalYogulato') {
            cell.value = { formula: `SUM(AV${r1}:BC${r1})`, result: d.totalYogulato };
          } else if (col.key === 'totalPristine') {
            cell.value = { formula: `BH${r1}+BI${r1}`, result: d.totalPristine };
          } else {
            cell.value = val;
          }
          cell.numFmt = col.fmt || '#,##0';
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }
      });
      r1 += 1;
    }

    const wEnd = r1 - 1;
    ws1.getRow(r1).height = rowH;
    weekRows.push(r1);
    s1Cols.forEach((col, idx) => {
      const cNum = idx + 1;
      const ltr = colLetter(cNum);
      const cell = ws1.getCell(r1, cNum);
      cell.font = { name: fontName, size: fontSize, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = fillNavy;
      cell.border = border;
      if (col.key === 'day') {
        cell.value = 'WEEK';
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else if (col.key === 'apt') {
        cell.value = { formula: `IFERROR(D${r1}/F${r1},0)`, result: week.totals.apt };
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if (col.key === 'grbtl') {
        cell.value = { formula: `IFERROR(D${r1}/(J${r1}+K${r1}),0)`, result: week.totals.grbtl };
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if (col.key === 'rtbtl') {
        cell.value = { formula: `IFERROR(E${r1}/(J${r1}+K${r1}),0)`, result: week.totals.rtbtl };
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else {
        cell.value = { formula: `SUM(${ltr}${wStart}:${ltr}${wEnd})`, result: week.totals[col.key] };
        cell.numFmt = col.fmt || '#,##0';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      }
    });
    r1 += 1;
  }

  // Grand Total row (TTL) — exact PDF navy #153D64 with white bold text
  ws1.getRow(r1).height = rowH + 2;
  const ttlRow1 = r1;
  s1Cols.forEach((col, idx) => {
    const cNum = idx + 1;
    const ltr = colLetter(cNum);
    const cell = ws1.getCell(ttlRow1, cNum);
    cell.font = { name: fontName, size: fontSize, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = fillNavy;
    cell.border = border;
    if (col.key === 'day') {
      cell.value = 'TTL';
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    } else if (col.key === 'apt') {
      cell.value = { formula: `IFERROR(D${ttlRow1}/F${ttlRow1},0)`, result: report.totals.apt };
      cell.numFmt = '#,##0';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    } else if (col.key === 'grbtl') {
      cell.value = { formula: `IFERROR(D${ttlRow1}/(J${ttlRow1}+K${ttlRow1}),0)`, result: report.totals.grbtl };
      cell.numFmt = '#,##0';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    } else if (col.key === 'rtbtl') {
      cell.value = { formula: `IFERROR(E${ttlRow1}/(J${ttlRow1}+K${ttlRow1}),0)`, result: report.totals.rtbtl };
      cell.numFmt = '#,##0';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    } else {
      const expr = weekRows.map((wr) => `${ltr}${wr}`).join('+');
      cell.value = { formula: expr || '0', result: report.totals[col.key] };
      cell.numFmt = col.fmt || '#,##0';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  // Update Sheet 1 run rate formula (cell C5) to point at exact TTL Nett Sales cell (col E) and Target cell (C4)
  if (report.monthlyTarget > 0) {
    ws1.getCell('C5').value = {
      formula: `IFERROR(E${ttlRow1}/C4,0)`,
      result: report.currentRunRate,
    };
  }

  // =========================================================
  // SHEET 2: TARGET BONUS
  // =========================================================
  const ws2 = wb.addWorksheet(s2Name, {
    views: [{ showGridLines: ex.showGridLines ?? true }],
  });
  ws2.columns = DSA_SHEET2_COLS.map((c) => {
    const customW = ex.colWidths2?.[c.letter];
    return { width: typeof customW === 'number' && customW >= 4 ? customW : c.defaultWidth };
  });

  ws2.getCell('A2').value = 'TARGET MONTH :';
  ws2.getCell('A2').font = { name: fontName, size: fontSize + 1, bold: true };
  ws2.getCell('C2').value = report.periodLabel;
  ws2.getCell('C2').font = { name: fontName, size: fontSize + 1, bold: true };
  ws2.getCell('A3').value = 'OUTLET :';
  ws2.getCell('A3').font = { name: fontName, size: fontSize + 1, bold: true };
  ws2.getCell('C3').value = outlet;
  ws2.getCell('C3').font = { name: fontName, size: fontSize + 1, bold: true };

  const s2HeaderRow5 = [
    'TGL', 'HARI', 'SEST', 'KEY', 'TARGET', 'ACTUAL', 'V / X', 'BONUS',
    'V / X', 'TARGET 1%', 'BONUS', '', 'CURRENT RATE', 'Achievement', 'Perbandingan', 'Variance', 'Variance', '',
  ];
  const s2HeaderRow6 = [
    '', '', 'TEST', '', '', 'NET SALES', `${ex.bonusDailyPct}%`, `${ex.bonusDailyPct}%`,
    '0', '1,25%', 'RP', '1,25%', 'Rupiah', '%', 'CURRENT RATE', '%', 'Rupiah', '',
  ];
  const s2HeaderRow7 = [
    'TGL', 'HARI', 'S/T', 'PER', 'TARGET', 'NET', 'V/X', 'BONUS',
    'Column2', 'Column3', 'Column4', 'Column5', 'Column6', 'T NET', 'ACHIEV', 'BANDING', 'SELISIH', 'SEL RUP',
  ];

  [s2HeaderRow5, s2HeaderRow6, s2HeaderRow7].forEach((arr, rIdx) => {
    const rr = 5 + rIdx;
    ws2.getRow(rr).height = 19;
    arr.forEach((lbl, cIdx) => {
      const cNum = cIdx + 1;
      const cell = ws2.getCell(rr, cNum);
      const isOlive = rIdx < 2 && (cNum === 7 || cNum === 9);
      cell.value = lbl;
      cell.font = {
        name: fontName,
        size: fontSize,
        bold: true,
        color: { argb: isOlive ? 'FFFFFFFF' : 'FF000000' },
      };
      cell.fill = isOlive ? fillOlive : fillTeal;
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = border;
    });
  });

  const s1Ref = `'${s1Name.replace(/'/g, "''")}'`;
  let r2 = 8;
  for (const d of report.days) {
    const rSest = r2;
    const rTest = r2 + 1;
    ws2.getRow(rSest).height = rowH;
    ws2.getRow(rTest).height = rowH;

    ws2.mergeCells(rSest, 1, rTest, 1);
    ws2.mergeCells(rSest, 2, rTest, 2);

    const cTgl = ws2.getCell(rSest, 1);
    cTgl.value = d.day;
    cTgl.font = { name: fontName, size: fontSize, bold: true };
    cTgl.alignment = { horizontal: 'center', vertical: 'middle' };

    const cHari = ws2.getCell(rSest, 2);
    cHari.value = d.dayName;
    cHari.font = { name: fontName, size: fontSize, bold: true };
    cHari.alignment = { horizontal: 'center', vertical: 'middle' };

    if (d.isWeekend) {
      cTgl.fill = fillWeekend;
      cHari.fill = fillWeekend;
      ws2.getCell(rTest, 1).fill = fillWeekend;
      ws2.getCell(rTest, 2).fill = fillWeekend;
    }

    const s1Row = s1DayRowMap.get(d.day) ?? 10;

    // SEST row
    ws2.getCell(rSest, 3).value = 'SEST';
    ws2.getCell(rSest, 4).value = d.targetPct;
    ws2.getCell(rSest, 4).numFmt = '0.00%';
    ws2.getCell(rSest, 5).value = d.targetHarian;
    ws2.getCell(rSest, 5).numFmt = '#,##0';
    ws2.getCell(rSest, 6).value = { formula: `${s1Ref}!E${s1Row}`, result: d.nettSales };
    ws2.getCell(rSest, 6).numFmt = '#,##0';
    ws2.getCell(rSest, 7).value = {
      formula: `IF(AND(E${rSest}>0,F${rSest}>=E${rSest}),"V","X")`,
      result: d.bonusMet ? 'V' : 'X',
    };
    ws2.getCell(rSest, 8).value = {
      formula: `IF(G${rSest}="V",ROUND(F${rSest}*${ex.bonusDailyPct / 100},0),0)`,
      result: d.bonusDaily,
    };
    ws2.getCell(rSest, 8).numFmt = '#,##0';

    // TEST row (cumulative MTD)
    ws2.getCell(rTest, 3).value = 'TEST';
    ws2.getCell(rTest, 6).value =
      d.day === 1
        ? { formula: `F${rSest}`, result: d.mtdNett }
        : { formula: `F${rTest - 2}+F${rSest}`, result: d.mtdNett };
    ws2.getCell(rTest, 6).numFmt = '#,##0';
    ws2.getCell(rTest, 14).value = { formula: `F${rTest}`, result: d.mtdNett };
    ws2.getCell(rTest, 14).numFmt = '#,##0';
    ws2.getCell(rTest, 15).value = {
      formula: report.monthlyTarget > 0 ? `IFERROR(N${rTest}/${report.monthlyTarget},0)` : '0',
      result: d.achiev,
    };
    ws2.getCell(rTest, 15).numFmt = '0.00%';
    ws2.getCell(rTest, 16).value = d.banding;
    ws2.getCell(rTest, 16).numFmt = '0.00%';
    ws2.getCell(rTest, 17).value = { formula: `O${rTest}-P${rTest}`, result: d.selisihPct };
    ws2.getCell(rTest, 17).numFmt = '0.00%';
    ws2.getCell(rTest, 18).value = { formula: `N${rTest}-${d.mtdTarget}`, result: d.selisihRupiah };
    ws2.getCell(rTest, 18).numFmt = '#,##0';

    for (let rr = rSest; rr <= rTest; rr += 1) {
      for (let cc = 1; cc <= 18; cc += 1) {
        const c = ws2.getCell(rr, cc);
        c.font = c.font?.bold ? { name: fontName, size: fontSize, bold: true } : { name: fontName, size: fontSize };
        c.border = border;
        if (cc === 3 || cc === 7) c.alignment = { horizontal: 'center', vertical: 'middle' };
        else if (cc >= 4 && cc !== 7) c.alignment = { horizontal: 'right', vertical: 'middle' };
      }
    }

    r2 += 2;
  }

  // Sheet 2 TOTAL row
  const s2TotalRow = r2;
  ws2.getRow(s2TotalRow).height = rowH + 2;
  ws2.mergeCells(s2TotalRow, 1, s2TotalRow, 3);
  ws2.getCell(s2TotalRow, 1).value = 'TOTAL';
  ws2.getCell(s2TotalRow, 1).alignment = { horizontal: 'center', vertical: 'middle' };
  ws2.getCell(s2TotalRow, 4).value = 1;
  ws2.getCell(s2TotalRow, 4).numFmt = '0.00%';
  ws2.getCell(s2TotalRow, 5).value = report.monthlyTarget;
  ws2.getCell(s2TotalRow, 5).numFmt = '#,##0';
  ws2.getCell(s2TotalRow, 6).value = { formula: `${s1Ref}!E${ttlRow1}`, result: report.totals.nettSales };
  ws2.getCell(s2TotalRow, 6).numFmt = '#,##0';
  ws2.getCell(s2TotalRow, 8).value = {
    formula: `SUM(H8:H${s2TotalRow - 1})`,
    result: report.totalDailyBonus,
  };
  ws2.getCell(s2TotalRow, 8).numFmt = '#,##0';
  ws2.getCell(s2TotalRow, 14).value = report.totals.nettSales;
  ws2.getCell(s2TotalRow, 14).numFmt = '#,##0';
  ws2.getCell(s2TotalRow, 15).value = report.currentRunRate;
  ws2.getCell(s2TotalRow, 15).numFmt = '0.00%';
  ws2.getCell(s2TotalRow, 16).value = 1;
  ws2.getCell(s2TotalRow, 16).numFmt = '0.00%';
  ws2.getCell(s2TotalRow, 17).value = report.currentRunRate - 1;
  ws2.getCell(s2TotalRow, 17).numFmt = '0.00%';
  ws2.getCell(s2TotalRow, 18).value = report.totals.nettSales - report.monthlyTarget;
  ws2.getCell(s2TotalRow, 18).numFmt = '#,##0';
  for (let cc = 1; cc <= 18; cc += 1) {
    const cell = ws2.getCell(s2TotalRow, cc);
    cell.font = { name: fontName, size: fontSize, bold: true };
    cell.fill = fillLightGrey;
    cell.border = border;
    if (cc >= 4) cell.alignment = { horizontal: 'right', vertical: 'middle' };
  }

  // Sheet 2 NOTE footer matching PDF
  const minDays = Math.max(1, ex.minTargetDays || 27);
  const s2Notes = [
    `NOTE :  BONUS DIHITUNG BERDASARKAN PENJUALAN NETT SALES`,
    `        UNTUK MENCAPAI BONUS HARIAN OUTLET HARUS MENCAPAI TARGET HARIAN MINIMAL ${minDays} HRI`,
    `        APABILA TARGET HARIAN HANYA TERCAPAI ${minDays - 1} HARI MAKA BONUS HARIAN NYA HANGUS`,
    `        APABILA TARGET HARIAN TIDAK TERCAPAI SELAMA ${minDays} HARI TETAPI TOTAL PENJUALANNYA MELAMPUI TARGET SEBULAN OUTLET MASIH MENDAPATKAN BONUS SEBESAR ${ex.bonusMonthlyPct}%`,
    `        DARI TOTAL PENJUALANNYA. (Estimasi ${ex.bonusMonthlyPct}%: Rp ${report.monthlyBonusAmount.toLocaleString('id-ID')})`,
    `        PERHITUNGAN BONUS INI DAPAT BERUBAH SESUAI DENGAN KEBIJAKAN PERUSAHAAN.`,
    `        UNTUK PENGISIAN KOLOM TERCAPAI HARAP DIISI DENGAN PENJUALAN NETT NYA DAN HARUS DIISI SETIAP HARI SESUDAH TUTUP PENJUALAN.`,
    ``,
    `V = TANDA TERCAPAI`,
    `X = TANDA TIDAK TERCAPAI`,
    `SEST = SINGLE ESTIMATE`,
    `TEST = TOTAL AGAIN ESTIMATE`,
  ];
  s2Notes.forEach((line, i) => {
    const rr = s2TotalRow + 2 + i;
    ws2.getCell(rr, 1).value = line;
    ws2.getCell(rr, 1).font = { name: fontName, size: fontSize, bold: i === 0 || i >= 8 };
  });

  // =========================================================
  // SHEET 3: SUMMARY REPORT
  // =========================================================
  const ws3 = wb.addWorksheet(s3Name, {
    views: [{ showGridLines: ex.showGridLines ?? true }],
  });

  ws3.columns = DSA_SHEET3_COLS.map((c) => {
    const customW = ex.colWidths3?.[c.letter];
    const width =
      typeof customW === 'number' && Number.isFinite(customW) && customW >= 4
        ? customW
        : c.defaultWidth;
    return { width };
  });

  ws3.getCell('A2').value = ex.titleSheet3 || 'Daily Summary Report Sales Sour Sally';
  ws3.getCell('A2').font = { name: fontName, size: fontSize + 3, bold: true };
  ws3.getCell('A3').value = 'Nama Outlet :';
  ws3.getCell('A3').font = { name: fontName, size: fontSize, bold: true };
  ws3.getCell('C3').value = outlet;
  ws3.getCell('C3').font = { name: fontName, size: fontSize, bold: true };
  ws3.getCell('A4').value = 'Periode Bulan :';
  ws3.getCell('A4').font = { name: fontName, size: fontSize, bold: true };
  ws3.getCell('C4').value = report.periodLabel;
  ws3.getCell('C4').font = { name: fontName, size: fontSize, bold: true };

  // Row 6: Group banners (exact PDF: #CCFFCC mint, #FF0000 red, #FFCC00 gold)
  ws3.mergeCells('A6:N6');
  ws3.getCell('A6').value = 'SUMMARY REPORT';
  ws3.getCell('A6').font = { name: fontName, size: fontSize + 1, bold: true };
  ws3.getCell('A6').alignment = { horizontal: 'center', vertical: 'middle' };
  ws3.getCell('A6').fill = fillMint;

  ws3.mergeCells('O6:AB6');
  ws3.getCell('O6').value = 'Diisi Berdasarkan SETTLEMENT MASING MASING EDC DAN APLIKASI';
  ws3.getCell('O6').font = { name: fontName, size: fontSize + 1, bold: true, color: { argb: 'FFFFFFFF' } };
  ws3.getCell('O6').alignment = { horizontal: 'center', vertical: 'middle' };
  ws3.getCell('O6').fill = fillRed;

  ws3.mergeCells('AC6:AC7');
  ws3.getCell('AC6').value = 'Total Sales';
  ws3.getCell('AC6').fill = fillGold;
  ws3.mergeCells('AD6:AD7');
  ws3.getCell('AD6').value = 'Selisih Total dengan Gross Sales';
  ws3.getCell('AD6').fill = fillGold;
  ws3.getRow(6).height = 22;
  ws3.getRow(7).height = 28;

  for (let c = 1; c <= 30; c += 1) {
    ws3.getCell(6, c).border = border;
    ws3.getCell(7, c).border = border;
    if (c >= 29) {
      ws3.getCell(6, c).font = { name: fontName, size: fontSize, bold: true };
      ws3.getCell(6, c).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    }
  }

  // Row 7: Column headers (exact PDF: A..M=#FFFF00, N..X=#FFCC00, Y..AA=#4EA72E white, AB=#FFCC00)
  DSA_SHEET3_COLS.slice(0, 28).forEach((col, idx) => {
    const cNum = idx + 1;
    const cell = ws3.getCell(7, cNum);
    const isDelivery = cNum >= 25 && cNum <= 27;
    cell.value = col.label;
    cell.font = {
      name: fontName,
      size: fontSize,
      bold: true,
      color: { argb: isDelivery ? 'FFFFFFFF' : 'FF000000' },
    };
    cell.fill = isDelivery ? fillDelivery : cNum <= 13 ? fillWeekend : fillGold;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = border;
  });

  // Data rows (1..daysInMonth)
  const s3FieldOrder: (keyof DsaDayRow)[] = [
    'day', 'tickets', 'grossSales', 'nettSales', 's3Ptu', 's3GrabDineOut', 's3GoDineIn',
    's3BankSaqu', 's3QrisQpon', 's3VTiktok', 's3VUltra25', 's3VUltra50', 's3VUltra100', 's3TotalVoucher',
    's3Cash', 's3Bca', 's3Bni', 's3Bri', 's3Btn', 's3Mandiri', 's3Gopay', 's3Dana',
    's3ShopeePay', 's3Ovo', 's3ShopeeFood', 's3GoResto', 's3GrabFood', 's3TotalCard',
    's3TotalSales', 's3Selisih',
  ];

  const rpFmt = '"Rp "#,##0;("Rp "#,##0);"-"';
  report.days.forEach((d, idx) => {
    const rr = 8 + idx;
    ws3.getRow(rr).height = rowH;
    s3FieldOrder.forEach((field, cIdx) => {
      const cNum = cIdx + 1;
      const cell = ws3.getCell(rr, cNum);
      cell.font = { name: fontName, size: fontSize };
      cell.border = border;
      cell.fill = fillWhite;
      if (field === 'day') {
        cell.value = d.day;
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else if (field === 'tickets') {
        cell.value = d.tickets;
        cell.numFmt = '#,##0;;"-"';
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else if (field === 's3TotalVoucher') {
        cell.value = { formula: `SUM(E${rr}:M${rr})`, result: d.s3TotalVoucher };
        cell.numFmt = rpFmt;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if (field === 's3TotalCard') {
        cell.value = { formula: `SUM(P${rr}:AA${rr})`, result: d.s3TotalCard };
        cell.numFmt = rpFmt;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if (field === 's3TotalSales') {
        cell.value = { formula: `N${rr}+O${rr}+AB${rr}`, result: d.s3TotalSales };
        cell.numFmt = rpFmt;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if (field === 's3Selisih') {
        cell.value = { formula: `AC${rr}-C${rr}`, result: d.s3Selisih };
        cell.numFmt = rpFmt;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else {
        cell.value = d[field] as number;
        cell.numFmt = rpFmt;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      }
    });
  });

  // TTL Row
  const s3TtlRow = 8 + report.daysInMonth;
  ws3.getRow(s3TtlRow).height = rowH + 2;
  s3FieldOrder.forEach((field, cIdx) => {
    const cNum = cIdx + 1;
    const ltr = colLetter(cNum);
    const cell = ws3.getCell(s3TtlRow, cNum);
    cell.font = { name: fontName, size: fontSize, bold: true };
    cell.fill = fillLightGrey;
    cell.border = border;
    if (field === 'day') {
      cell.value = 'TTL';
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    } else if (field === 'tickets') {
      cell.value = { formula: `SUM(B8:B${s3TtlRow - 1})`, result: report.totals.tickets };
      cell.numFmt = '#,##0';
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    } else {
      cell.value = {
        formula: `SUM(${ltr}8:${ltr}${s3TtlRow - 1})`,
        result: report.totals[field] as number,
      };
      cell.numFmt = rpFmt;
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  // Notes footer matching PDF Page 3
  DSA_SHEET3_NOTES.forEach((note, idx) => {
    const rr = s3TtlRow + 2 + idx;
    ws3.getCell(rr, 1).value = note;
    ws3.getCell(rr, 1).font = { name: fontName, size: fontSize, italic: true };
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildExcelExportFileName('dsa', settings, outlet, report.monthKey);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
