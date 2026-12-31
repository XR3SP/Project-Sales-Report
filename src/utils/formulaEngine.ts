import {
  CUP_COLUMNS,
  CupColumnKey,
  CupValues,
  ExtraMenuData,
  GRAMASI_ROWS,
  GramasiData,
  GramasiRowKey,
  SalesEntry,
  SalesSummaryFigures,
} from '../types/sales';
import { AppSettings } from '../types/settings';
import {
  FORMULA_TARGETS,
  FormulaConfig,
  FormulaOperator,
  FormulaResultMode,
  FormulaTargetId,
  FormulaTerm,
  GramasiCellField,
  MONITORING_FORMULA_GROUPS,
  MonitoringGroupKind,
  SalesRefField,
  StockCellField,
  makeMonitoringCellId,
  parseCustomCellId,
  parseMonitoringCellId,
} from '../types/formula';
import {
  createEmptyCups,
  createEmptyExtraMenu,
  createEmptyGramasi,
  getTotalUnits,
} from './salesStorage';
import { getTableName } from './settingsStorage';

export interface FormulaInputContext {
  cups: CupValues;
  extraMenu: ExtraMenuData;
  gramasi: GramasiData;
  summary: SalesSummaryFigures;
  totalVoucher: number;
  totalCard: number;
  grbtl?: number;
  rtbtl?: number;
  customTables?: Record<string, Record<string, number[]>>;
  monitoringDay?: Record<string, Record<string, number>>;
  prevMonitoringDay?: Record<string, Record<string, number>>;
  entryCount?: number;
}

export interface TermBreakdown {
  termId: string;
  label: string;
  operator: FormulaOperator;
  isModulo?: boolean;
  baseValue: number;
  gramasiFactor: number | null;
  multiplier: number;
  result: number; // effective signed/applied term value
  subtotal: number; // running total after this term
}

export interface EvaluatedTargetResult {
  targetId: FormulaTargetId;
  active: boolean;
  value: number;
  rawSum: number;
  hasDivision: boolean;
  dividedByZero?: boolean;
  resultMode: FormulaResultMode;
  hasCycle: boolean;
  breakdown: TermBreakdown[];
}

export type ComputedFormulaValues = Partial<Record<string, number>>;

export function parseDecimal(raw: string | undefined, fallback = 0): number {
  if (!raw || !raw.trim() || raw === '-' || raw === '.') return fallback;
  const normalized = raw.replace(/,/g, '.');
  const num = Number(normalized);
  return Number.isFinite(num) ? num : fallback;
}

export function formatFormulaNumber(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(val);
}

export function getGramasiRowDisplayLabel(rowKey: GramasiRowKey, settings: AppSettings): string {
  const custom = settings.gramasi.rows[rowKey]?.trim();
  if (custom) return custom;
  if (rowKey === 'black') return 'BLACK';
  if (rowKey === 'white') return 'WHITE';
  return 'Baris 3 (?)';
}

export function getMonitoringGroupLabel(groupKey: string, settings: AppSettings): string {
  const ml = settings.monitoringLabels;
  if (ml?.groups && groupKey in ml.groups) {
    const val = ml.groups[groupKey as keyof typeof ml.groups];
    if (val && val.trim()) return val;
  }
  if (groupKey.startsWith('rm_')) {
    const rmKey = groupKey.slice(3);
    if (ml?.rawMaterials && rmKey in ml.rawMaterials) {
      const val = ml.rawMaterials[rmKey as keyof typeof ml.rawMaterials];
      if (val && val.trim()) return val;
    }
  }
  return MONITORING_FORMULA_GROUPS.find((g) => g.key === groupKey)?.label ?? groupKey;
}

export function getMonitoringSubOptions(
  kind: MonitoringGroupKind,
  settings: AppSettings
): { key: string; label: string }[] {
  const ml = settings.monitoringLabels;
  const b = settings.gramasi.rows.black?.trim().toUpperCase();
  const w = settings.gramasi.rows.white?.trim().toUpperCase();
  const o = settings.gramasi.rows.extra?.trim().toUpperCase();
  const bsLabel = ml?.variantBs?.trim() || (!b || b === 'BLACK' ? 'BS' : b);
  const wzLabel = ml?.variantWz?.trim() || (!w || w === 'WHITE' ? 'WZ/WS' : w);
  const otherLabel = ml?.variantOther?.trim() || o || '?';

  if (kind === 'stock_pair') {
    return [
      { key: 'btl', label: ml?.subBtl?.trim() || 'BTL' },
      { key: 'gram', label: ml?.subGram?.trim() || 'GRAM' },
    ];
  }
  if (kind === 'usage_6') {
    return [
      { key: 'bs', label: bsLabel },
      { key: 'bsPct', label: `${bsLabel} %` },
      { key: 'wz', label: wzLabel },
      { key: 'wzPct', label: `${wzLabel} %` },
      { key: 'other', label: otherLabel },
      { key: 'otherPct', label: `${otherLabel} %` },
    ];
  }
  if (kind === 'raw_material') {
    return [
      { key: 'stock', label: ml?.subStock?.trim() || 'Stock' },
      { key: 'masuk', label: ml?.subMasuk?.trim() || 'Masuk' },
      { key: 'terpakai', label: ml?.subTerpakai?.trim() || 'Terpakai' },
    ];
  }
  return [
    { key: 'bs', label: bsLabel },
    { key: 'wz', label: wzLabel },
    { key: 'other', label: otherLabel },
  ];
}

export function getFormulaTargetLabel(targetId: FormulaTargetId, settings: AppSettings): string {
  if (targetId === 'summary_grossSales') return settings.summary.grossSales || 'GROSS SALES';
  if (targetId === 'summary_tiket') return settings.summary.tiket || 'TIKET';
  if (targetId === 'summary_cash') return settings.summary.cash || 'CASH';
  if (targetId === 'summary_cardEdc') return settings.summary.cardEdc || 'CARD EDC';
  if (targetId === 'summary_nettSales') return settings.summary.nettSales || 'Nett Sales';
  if (targetId === 'grbtl') return settings.summary.grbtlLabel || 'GRBTL';
  if (targetId === 'rtbtl') return settings.summary.rtbtlLabel || 'RTBTL';

  const customParsed = parseCustomCellId(targetId);
  if (customParsed) {
    const tbl = settings.customTables.find((t) => t.id === customParsed.tableId);
    const tblTitle = tbl?.title || customParsed.tableId;
    const rowIdx = tbl ? tbl.rows.findIndex((r) => r.id === customParsed.rowId) : -1;
    const rowLabel =
      rowIdx >= 0
        ? tbl?.rows[rowIdx].label || `Item ${rowIdx + 1}`
        : customParsed.rowId;
    const colLabel = tbl?.columns[customParsed.colIndex] || `KOL ${customParsed.colIndex + 1}`;
    return `${tblTitle}: ${rowLabel} — ${colLabel}`;
  }

  const monParsed = parseMonitoringCellId(targetId);
  if (monParsed) {
    const meta = MONITORING_FORMULA_GROUPS.find((g) => g.key === monParsed.groupKey);
    const subOpts = meta ? getMonitoringSubOptions(meta.kind, settings) : [];
    const subLabel =
      subOpts.find((s) => s.key === monParsed.subKey)?.label ?? monParsed.subKey.toUpperCase();
    return `${getMonitoringGroupLabel(monParsed.groupKey, settings)} [${subLabel}]`;
  }

  const meta = FORMULA_TARGETS.find((t) => t.id === targetId);
  if (!meta || !meta.rowKey || !meta.field) return targetId;

  const rowLabel = getGramasiRowDisplayLabel(meta.rowKey, settings);
  if (meta.group === 'gramasi_upper') {
    const colLabel =
      settings.gramasi.upperHeaders[meta.field as GramasiCellField] || meta.field.toUpperCase();
    return `${rowLabel} — ${colLabel}`;
  }
  const colLabel =
    settings.gramasi.stockHeaders[meta.field as StockCellField] || meta.field.toUpperCase();
  return `${rowLabel} — ${colLabel}`;
}

export function getFormulaTargetShortGroup(
  targetId: FormulaTargetId,
  settings?: AppSettings
): string {
  const customParsed = parseCustomCellId(targetId);
  if (customParsed) {
    const tbl = settings?.customTables.find((t) => t.id === customParsed.tableId);
    return tbl?.title || 'Tabel Kustom';
  }
  if (parseMonitoringCellId(targetId)) {
    return settings?.pageLabels?.monitoringTabLabel || 'Monitoring Produksi';
  }
  const meta = FORMULA_TARGETS.find((t) => t.id === targetId);
  if (!meta) return '';
  if (meta.group === 'summary') {
    return settings ? getTableName(settings, 'summary') : 'Ringkasan Sales';
  }
  if (meta.group === 'rtb_grb') {
    return settings ? getTableName(settings, 'rtb_grb') : 'GRBTL & RTBTL';
  }
  if (meta.group === 'gramasi_upper') {
    return settings ? getTableName(settings, 'gramasi_upper') : 'GRAMASI (Atas)';
  }
  return settings ? getTableName(settings, 'gramasi_stock') : 'Stok Yogurt (Bawah)';
}

function getSalesFieldLabel(field: SalesRefField, settings: AppSettings): string {
  switch (field) {
    case 'grossSales':
      return settings.summary.grossSales || 'GROSS SALES';
    case 'tiket':
      return settings.summary.tiket || 'TIKET';
    case 'cash':
      return settings.summary.cash || 'CASH';
    case 'cardEdc':
      return settings.summary.cardEdc || 'CARD EDC';
    case 'nettSales':
      return settings.summary.nettSales || 'Nett Sales';
    case 'totalVoucher':
      return settings.payments.voucherTotalLabel || 'TOTAL VOUCHER';
    case 'totalCard':
      return settings.payments.cardTotalLabel || 'TOTAL CARD';
    case 'totalUnits':
      return `Total Unit ${getTableName(settings, 'cups')}`;
    case 'totalAdditionalUnits':
      return `Total Unit ${getTableName(settings, 'additional')}`;
    case 'entryCount':
      return 'Jumlah Laporan / Hari';
  }
}

export function describeTerm(term: FormulaTerm, settings: AppSettings): string {
  let base = '';

  switch (term.kind) {
    case 'cup': {
      const rowKey = term.rowKey || 'regular';
      if (rowKey === '__all__') {
        const colLabel =
          term.column === 'all'
            ? 'Semua Kolom'
            : settings.cups.columns[(term.column || 'black') as CupColumnKey] ||
              CUP_COLUMNS.find((c) => c.key === term.column)?.label ||
              term.column ||
              'BLACK';
        base = `Semua ${getTableName(settings, 'cups')} [${colLabel}]`;
        if (term.useProductGramasi) {
          base += ' × Gramasi';
        }
      } else {
        const cupMeta = settings.cups.rowList.find((r) => r.key === rowKey);
        const addMeta = !cupMeta
          ? settings.additional.rows.find((r) => r.key === rowKey)
          : undefined;
        const rowLabel =
          cupMeta?.label || addMeta?.label || settings.cups.rows[rowKey]?.label || rowKey;
        const rowGramasi =
          cupMeta?.gramasi ?? addMeta?.gramasi ?? settings.cups.rows[rowKey]?.gramasi;
        if (addMeta) {
          base = `${getTableName(settings, 'additional')}: ${rowLabel}`;
        } else if (term.column === 'all') {
          base = `${rowLabel} [Semua]`;
        } else {
          const colKey = (term.column || 'black') as CupColumnKey;
          const colMeta = CUP_COLUMNS.find((c) => c.key === colKey);
          const colLabel = settings.cups.columns[colKey] || colMeta?.label || colKey;
          base = `${rowLabel} [${colLabel}]`;
        }
        if (term.useProductGramasi) {
          const g = parseDecimal(rowGramasi, 0);
          base += ` × ${formatFormulaNumber(g)}g`;
        }
      }
      break;
    }
    case 'additional': {
      const rowKey = term.rowKey || '__all__';
      const tableName = getTableName(settings, 'additional');
      if (rowKey === '__all__') {
        base = `Semua ${tableName}`;
        if (term.useProductGramasi) {
          base += ' × Gramasi';
        }
      } else {
        const addMeta = settings.additional.rows.find((r) => r.key === rowKey);
        const rowLabel = addMeta?.label || settings.cups.rows[rowKey]?.label || rowKey;
        base = `${tableName}: ${rowLabel}`;
        if (term.useProductGramasi) {
          const g = parseDecimal(addMeta?.gramasi ?? settings.cups.rows[rowKey]?.gramasi, 0);
          base += ` × ${formatFormulaNumber(g)}g`;
        }
      }
      break;
    }
    case 'smoothies_collagen': {
      const idx = term.rowIndex ?? 0;
      const ch = term.column || 'all';
      const chLabel =
        ch === 'normal'
          ? settings.extraMenu.smoothiesCollagenNormalHeader
          : ch === 'goGrabfood'
            ? settings.extraMenu.smoothiesCollagenFoodHeader
            : 'Semua';
      if (idx === -1) {
        base = `Semua ${settings.extraMenu.smoothiesCollagenHeader} [${chLabel}]`;
        if (term.useProductGramasi) {
          base += ' × Gramasi';
        }
      } else {
        const rowSetting = settings.extraMenu.smoothiesCollagenRows[idx];
        const rowLabel =
          rowSetting?.label || (idx < 2 ? `Smoothies ${idx + 1}` : `Collagen ${idx - 1}`);
        base = `${rowLabel} [${chLabel}]`;
        if (term.useProductGramasi) {
          const g = parseDecimal(rowSetting?.gramasi, 0);
          base += ` × ${formatFormulaNumber(g)}g`;
        }
      }
      break;
    }
    case 'yogulato100':
    case 'yogulato330': {
      const idx = term.rowIndex ?? 0;
      const tableName = getTableName(settings, 'yogulato');
      const subHeader =
        term.kind === 'yogulato100'
          ? settings.extraMenu.yogulato100Header
          : settings.extraMenu.yogulato330Header;
      const header = subHeader.toLowerCase().includes(tableName.toLowerCase())
        ? subHeader
        : `${tableName} ${subHeader}`;
      const ch = term.column || 'all';
      const chLabel =
        ch === 'normal'
          ? settings.extraMenu.yogulatoNormalHeader
          : ch === 'gofood'
            ? settings.extraMenu.yogulatoGofoodHeader
            : ch === 'grabfood'
              ? settings.extraMenu.yogulatoGrabfoodHeader
              : 'Semua';
      if (idx === -1) {
        base = `Semua ${header} [${chLabel}]`;
      } else {
        const rowLabel = settings.extraMenu.yogulatoRows[idx] || `Yogulato ${idx + 1}`;
        base = `${header}: ${rowLabel} [${chLabel}]`;
      }
      break;
    }
    case 'gramasi_cell': {
      const rowKey = term.rowKey || 'black';
      const field = term.column || 'botol';
      const rowLabel =
        rowKey === '__all__'
          ? 'Semua Baris'
          : getGramasiRowDisplayLabel(rowKey as GramasiRowKey, settings);
      const colLabel =
        field === 'all'
          ? 'Semua Kolom'
          : settings.gramasi.upperHeaders[field as GramasiCellField] || field.toUpperCase();
      base = `${getTableName(settings, 'gramasi_upper')}(${rowLabel} · ${colLabel})`;
      break;
    }
    case 'stock_cell': {
      const rowKey = term.rowKey || 'black';
      const field = term.column || 'stock';
      const rowLabel =
        rowKey === '__all__'
          ? 'Semua Baris'
          : getGramasiRowDisplayLabel(rowKey as GramasiRowKey, settings);
      const colLabel =
        field === 'all'
          ? 'Semua Kolom'
          : settings.gramasi.stockHeaders[field as StockCellField] || field.toUpperCase();
      base = `${getTableName(settings, 'gramasi_stock')}(${rowLabel} · ${colLabel})`;
      break;
    }
    case 'monitoring_cell': {
      const groupKey = term.rowKey || 'produksiBatch';
      const meta = MONITORING_FORMULA_GROUPS.find((g) => g.key === groupKey);
      const subOpts = meta ? getMonitoringSubOptions(meta.kind, settings) : [];
      const subKey = term.column || subOpts[0]?.key || 'bs';
      const subLabel =
        subKey === 'all'
          ? 'Semua'
          : subOpts.find((s) => s.key === subKey)?.label ?? subKey.toUpperCase();
      const dayTag = term.tableId === 'prev' ? ' Kemarin' : '';
      base = `Monitoring${dayTag}(${getMonitoringGroupLabel(groupKey, settings)} · ${subLabel})`;
      break;
    }
    case 'custom_cell': {
      const tbl = settings.customTables.find((t) => t.id === term.tableId);
      if (!tbl) {
        base = 'Tabel Kustom';
        break;
      }
      const rowKey = term.rowKey || '__all__';
      const colLabel =
        term.column === 'all'
          ? 'Semua Kolom'
          : tbl.columns[Number(term.column ?? 0)] || `KOL ${Number(term.column ?? 0) + 1}`;
      if (rowKey === '__all__') {
        base = `Semua ${tbl.title} [${colLabel}]`;
        if (term.useProductGramasi && tbl.hasGramasi) {
          base += ' × Gramasi';
        }
      } else {
        const rIdx = tbl.rows.findIndex((r) => r.id === rowKey);
        const rowMeta = rIdx >= 0 ? tbl.rows[rIdx] : undefined;
        const rowLabel = rowMeta?.label || (rIdx >= 0 ? `Item ${rIdx + 1}` : rowKey);
        base = `${tbl.title}: ${rowLabel} [${colLabel}]`;
        if (term.useProductGramasi && tbl.hasGramasi) {
          const g = parseDecimal(rowMeta?.gramasi, 0);
          base += ` × ${formatFormulaNumber(g)}g`;
        }
      }
      break;
    }
    case 'formula_ref': {
      const refId = (term.column || 'grbtl') as FormulaTargetId;
      base = `Hasil(${getFormulaTargetLabel(refId, settings)})`;
      break;
    }
    case 'sales_field': {
      const field = (term.column || 'totalUnits') as SalesRefField;
      base = getSalesFieldLabel(field, settings);
      break;
    }
    case 'constant': {
      const val = parseDecimal(term.constantValue, 0);
      base = formatFormulaNumber(val);
      break;
    }
  }

  const mult = parseDecimal(term.multiplier, 1);
  if (term.kind !== 'constant' && mult !== 1) {
    base += ` × ${formatFormulaNumber(mult)}`;
  }

  return base;
}

export function formatRuleExpression(
  config: FormulaConfig,
  targetId: FormulaTargetId,
  settings: AppSettings
): string {
  const rule = config[targetId];
  if (!rule || rule.terms.length === 0) return 'Belum ada komponen';

  const mode: FormulaResultMode = rule.resultMode ?? 'exact';
  let lastDivIdx = -1;
  rule.terms.forEach((t, idx) => {
    if (idx > 0 && t.operator === '÷') lastDivIdx = idx;
  });

  let expr = '';
  let hasTopLevelAddSub = false;

  rule.terms.forEach((term, idx) => {
    const desc = describeTerm(term, settings);
    if (idx === 0) {
      expr = term.operator === '-' ? `- ${desc}` : desc;
      hasTopLevelAddSub = term.operator === '-';
      return;
    }

    if (term.operator === '+' || term.operator === '-') {
      expr = `${expr} ${term.operator} ${desc}`;
      hasTopLevelAddSub = true;
    } else if (mode === 'modulo' && term.operator === '÷' && idx === lastDivIdx) {
      expr = `SisaBagi( ${expr} ; ${desc} )`;
      hasTopLevelAddSub = false;
    } else {
      const left = hasTopLevelAddSub ? `( ${expr} )` : expr;
      expr = `${left} ${term.operator} ${desc}`;
      hasTopLevelAddSub = false;
    }
  });

  switch (mode) {
    case 'round':
      return `Bulat( ${expr} )`;
    case 'floor':
      return `BulatBawah( ${expr} )`;
    case 'ceil':
      return `BulatAtas( ${expr} )`;
    case 'modulo':
      return lastDivIdx >= 0 ? expr : `SisaBagi( ${expr} ; belum ada ÷ )`;
    default:
      return expr;
  }
}

function getGramasiTargetId(rowKey: GramasiRowKey, field: GramasiCellField): FormulaTargetId {
  return `gramasi_${rowKey}_${field}`;
}

function getStockTargetId(rowKey: GramasiRowKey, field: StockCellField): FormulaTargetId {
  return `stock_${rowKey}_${field}`;
}

function readRawTargetValue(targetId: FormulaTargetId, context: FormulaInputContext): number {
  if (targetId === 'summary_grossSales') return context.summary.grossSales;
  if (targetId === 'summary_tiket') return context.summary.tiket;
  if (targetId === 'summary_cash') return context.summary.cash;
  if (targetId === 'summary_cardEdc') return context.summary.cardEdc;
  if (targetId === 'summary_nettSales') return context.summary.grossSales;
  if (targetId === 'grbtl') return context.grbtl ?? 0;
  if (targetId === 'rtbtl') return context.rtbtl ?? 0;

  const customParsed = parseCustomCellId(targetId);
  if (customParsed) {
    return context.customTables?.[customParsed.tableId]?.[customParsed.rowId]?.[customParsed.colIndex] ?? 0;
  }

  const monParsed = parseMonitoringCellId(targetId);
  if (monParsed) {
    return context.monitoringDay?.[monParsed.groupKey]?.[monParsed.subKey] ?? 0;
  }

  const meta = FORMULA_TARGETS.find((t) => t.id === targetId);
  if (!meta || !meta.rowKey || !meta.field) return 0;

  if (meta.group === 'gramasi_upper') {
    return parseDecimal(
      context.gramasi.gramasiTable[meta.rowKey]?.[meta.field as GramasiCellField],
      0
    );
  }
  if (meta.group === 'gramasi_stock') {
    return parseDecimal(
      context.gramasi.stockTable[meta.rowKey]?.[meta.field as StockCellField],
      0
    );
  }
  return 0;
}

export function evaluateFormulaTarget(
  targetId: FormulaTargetId,
  config: FormulaConfig,
  context: FormulaInputContext,
  settings: AppSettings,
  memo: Map<string, EvaluatedTargetResult> = new Map(),
  visiting: Set<string> = new Set()
): EvaluatedTargetResult {
  const cached = memo.get(targetId);
  if (cached) return cached;

  const rule = config[targetId];
  if (!rule || !rule.enabled || rule.terms.length === 0) {
    const empty: EvaluatedTargetResult = {
      targetId,
      active: false,
      value: 0,
      rawSum: 0,
      hasDivision: false,
      resultMode: 'exact',
      hasCycle: false,
      breakdown: [],
    };
    memo.set(targetId, empty);
    return empty;
  }

  if (visiting.has(targetId)) {
    return {
      targetId,
      active: true,
      value: 0,
      rawSum: 0,
      hasDivision: false,
      resultMode: rule.resultMode ?? 'exact',
      hasCycle: true,
      breakdown: [],
    };
  }

  visiting.add(targetId);
  let hasCycle = false;
  const breakdown: TermBreakdown[] = [];
  let rawSum = 0;

  const evaluateSingleTerm = (
    term: FormulaTerm
  ): { baseValue: number; gramasiFactor: number | null; mult: number; unsignedVal: number } => {
    let baseValue = 0;
    let gramasiFactor: number | null = null;

    switch (term.kind) {
      case 'cup': {
        const rowKey = term.rowKey || 'regular';
        if (rowKey === '__all__') {
          let sum = 0;
          for (const row of settings.cups.rowList) {
            const cell = context.cups[row.key] ?? { black: 0, white: 0, other: 0 };
            let qty = 0;
            if (term.column === 'all') {
              qty = cell.black + cell.white + cell.other;
            } else {
              qty = cell[(term.column || 'black') as CupColumnKey] ?? 0;
            }
            if (term.useProductGramasi) {
              const g = parseDecimal(row.gramasi ?? settings.cups.rows[row.key]?.gramasi, 0);
              sum += qty * g;
            } else {
              sum += qty;
            }
          }
          baseValue = sum;
          gramasiFactor = null;
        } else {
          const cupMeta = settings.cups.rowList.find((r) => r.key === rowKey);
          const addMeta = !cupMeta
            ? settings.additional.rows.find((r) => r.key === rowKey)
            : undefined;
          const rowGramasi =
            cupMeta?.gramasi ?? addMeta?.gramasi ?? settings.cups.rows[rowKey]?.gramasi;
          const cell = context.cups[rowKey] ?? { black: 0, white: 0, other: 0 };
          if (addMeta) {
            baseValue = cell.black;
          } else if (term.column === 'all') {
            baseValue = cell.black + cell.white + cell.other;
          } else {
            const colKey = (term.column || 'black') as CupColumnKey;
            baseValue = cell[colKey] ?? 0;
          }
          if (term.useProductGramasi) {
            gramasiFactor = parseDecimal(rowGramasi, 0);
          }
        }
        break;
      }
      case 'additional': {
        const rowKey = term.rowKey || '__all__';
        if (rowKey === '__all__') {
          let sum = 0;
          for (const row of settings.additional.rows) {
            const cell = context.cups[row.key] ?? { black: 0, white: 0, other: 0 };
            const qty = cell.black;
            if (term.useProductGramasi) {
              const g = parseDecimal(row.gramasi ?? settings.cups.rows[row.key]?.gramasi, 0);
              sum += qty * g;
            } else {
              sum += qty;
            }
          }
          baseValue = sum;
          gramasiFactor = null;
        } else {
          const addMeta = settings.additional.rows.find((r) => r.key === rowKey);
          const cell = context.cups[rowKey] ?? { black: 0, white: 0, other: 0 };
          baseValue = cell.black;
          if (term.useProductGramasi) {
            const rowGramasi = addMeta?.gramasi ?? settings.cups.rows[rowKey]?.gramasi;
            gramasiFactor = parseDecimal(rowGramasi, 0);
          }
        }
        break;
      }
      case 'smoothies_collagen': {
        const idx = term.rowIndex ?? 0;
        if (idx === -1) {
          let sum = 0;
          context.extraMenu.smoothiesCollagen.forEach((item, i) => {
            const qty =
              term.column === 'normal'
                ? item.normal
                : term.column === 'goGrabfood'
                  ? item.goGrabfood
                  : item.normal + item.goGrabfood;
            if (term.useProductGramasi) {
              const g = parseDecimal(settings.extraMenu.smoothiesCollagenRows[i]?.gramasi, 0);
              sum += qty * g;
            } else {
              sum += qty;
            }
          });
          baseValue = sum;
          gramasiFactor = null;
        } else {
          const item = context.extraMenu.smoothiesCollagen[idx];
          if (item) {
            if (term.column === 'normal') baseValue = item.normal;
            else if (term.column === 'goGrabfood') baseValue = item.goGrabfood;
            else baseValue = item.normal + item.goGrabfood;
          }
          if (term.useProductGramasi) {
            gramasiFactor = parseDecimal(settings.extraMenu.smoothiesCollagenRows[idx]?.gramasi, 0);
          }
        }
        break;
      }
      case 'yogulato100':
      case 'yogulato330': {
        const idx = term.rowIndex ?? 0;
        const list = context.extraMenu[term.kind];
        if (idx === -1) {
          baseValue = list.reduce((acc, item) => {
            if (term.column === 'normal') return acc + item.normal;
            if (term.column === 'gofood') return acc + item.gofood;
            if (term.column === 'grabfood') return acc + item.grabfood;
            return acc + item.normal + item.gofood + item.grabfood;
          }, 0);
        } else {
          const item = list[idx];
          if (item) {
            if (term.column === 'normal') baseValue = item.normal;
            else if (term.column === 'gofood') baseValue = item.gofood;
            else if (term.column === 'grabfood') baseValue = item.grabfood;
            else baseValue = item.normal + item.gofood + item.grabfood;
          }
        }
        break;
      }
      case 'gramasi_cell': {
        const allUpperFields: GramasiCellField[] = ['gramasi', 'botol', 'waste', 'rerun'];
        const rowKeys: GramasiRowKey[] =
          term.rowKey === '__all__'
            ? GRAMASI_ROWS.map((r) => r.key)
            : [(term.rowKey || 'black') as GramasiRowKey];
        const fields: GramasiCellField[] =
          term.column === 'all'
            ? allUpperFields
            : [(term.column || 'botol') as GramasiCellField];
        let sum = 0;
        for (const rKey of rowKeys) {
          for (const f of fields) {
            const cellTargetId = getGramasiTargetId(rKey, f);
            if (config[cellTargetId]?.enabled && config[cellTargetId].terms.length > 0) {
              const res = evaluateFormulaTarget(
                cellTargetId,
                config,
                context,
                settings,
                memo,
                visiting
              );
              if (res.hasCycle) hasCycle = true;
              sum += res.value;
            } else {
              sum += parseDecimal(context.gramasi.gramasiTable[rKey]?.[f], 0);
            }
          }
        }
        baseValue = sum;
        break;
      }
      case 'stock_cell': {
        const allStockFields: StockCellField[] = [
          'stock',
          'masuk',
          'sisa',
          'terpakai',
          'waste',
          'gramasi',
        ];
        const rowKeys: GramasiRowKey[] =
          term.rowKey === '__all__'
            ? GRAMASI_ROWS.map((r) => r.key)
            : [(term.rowKey || 'black') as GramasiRowKey];
        const fields: StockCellField[] =
          term.column === 'all'
            ? allStockFields
            : [(term.column || 'stock') as StockCellField];
        let sum = 0;
        for (const rKey of rowKeys) {
          for (const f of fields) {
            const cellTargetId = getStockTargetId(rKey, f);
            if (config[cellTargetId]?.enabled && config[cellTargetId].terms.length > 0) {
              const res = evaluateFormulaTarget(
                cellTargetId,
                config,
                context,
                settings,
                memo,
                visiting
              );
              if (res.hasCycle) hasCycle = true;
              sum += res.value;
            } else {
              sum += parseDecimal(context.gramasi.stockTable[rKey]?.[f], 0);
            }
          }
        }
        baseValue = sum;
        break;
      }
      case 'monitoring_cell': {
        const groupKey = term.rowKey || 'produksiBatch';
        const meta = MONITORING_FORMULA_GROUPS.find((g) => g.key === groupKey);
        const subOpts = meta ? getMonitoringSubOptions(meta.kind, settings) : [];
        const subKeys =
          term.column === 'all'
            ? subOpts.map((s) => s.key)
            : [term.column || subOpts[0]?.key || 'bs'];
        const isPrev = term.tableId === 'prev';
        let sum = 0;
        for (const sKey of subKeys) {
          if (isPrev) {
            sum += context.prevMonitoringDay?.[groupKey]?.[sKey] ?? 0;
          } else {
            const cid = makeMonitoringCellId(groupKey, sKey);
            if (config[cid]?.enabled && config[cid].terms.length > 0) {
              const res = evaluateFormulaTarget(cid, config, context, settings, memo, visiting);
              if (res.hasCycle) hasCycle = true;
              sum += res.value;
            } else {
              sum += context.monitoringDay?.[groupKey]?.[sKey] ?? 0;
            }
          }
        }
        baseValue = sum;
        break;
      }
      case 'custom_cell': {
        const tbl = settings.customTables.find((t) => t.id === term.tableId);
        if (!tbl) {
          baseValue = 0;
          break;
        }
        const tableValues = context.customTables?.[tbl.id] ?? {};
        const rowKey = term.rowKey || '__all__';
        const isAllCols = term.column === 'all';
        const colIdx = Number(term.column ?? 0);

        const getSingleCustomCellVal = (rId: string, cIdx: number): number => {
          const cid = `ct:${tbl.id}:${rId}:${cIdx}`;
          if (config[cid]?.enabled && config[cid].terms.length > 0) {
            const res = evaluateFormulaTarget(cid, config, context, settings, memo, visiting);
            if (res.hasCycle) hasCycle = true;
            return res.value;
          }
          return tableValues[rId]?.[cIdx] ?? 0;
        };

        if (rowKey === '__all__') {
          let sum = 0;
          for (const row of tbl.rows) {
            let qty = 0;
            if (isAllCols) {
              for (let c = 0; c < tbl.columns.length; c++) {
                qty += getSingleCustomCellVal(row.id, c);
              }
            } else {
              qty = getSingleCustomCellVal(row.id, colIdx);
            }
            if (term.useProductGramasi && tbl.hasGramasi) {
              sum += qty * parseDecimal(row.gramasi, 0);
            } else {
              sum += qty;
            }
          }
          baseValue = sum;
          gramasiFactor = null;
        } else {
          let qty = 0;
          if (isAllCols) {
            for (let c = 0; c < tbl.columns.length; c++) {
              qty += getSingleCustomCellVal(rowKey, c);
            }
          } else {
            qty = getSingleCustomCellVal(rowKey, colIdx);
          }
          baseValue = qty;
          if (term.useProductGramasi && tbl.hasGramasi) {
            const rowMeta = tbl.rows.find((r) => r.id === rowKey);
            gramasiFactor = parseDecimal(rowMeta?.gramasi, 0);
          }
        }
        break;
      }
      case 'formula_ref': {
        const refId = (term.column || 'grbtl') as FormulaTargetId;
        if (refId === targetId) {
          hasCycle = true;
          baseValue = 0;
        } else {
          const res = evaluateFormulaTarget(refId, config, context, settings, memo, visiting);
          if (res.hasCycle) hasCycle = true;
          baseValue = res.active ? res.value : readRawTargetValue(refId, context);
        }
        break;
      }
      case 'sales_field': {
        const field = (term.column || 'totalUnits') as SalesRefField;
        const resolveSummaryValue = (
          sumField: 'grossSales' | 'tiket' | 'cash' | 'cardEdc'
        ): number => {
          const sumTargetId = `summary_${sumField}` as FormulaTargetId;
          if (config[sumTargetId]?.enabled && config[sumTargetId].terms.length > 0) {
            const res = evaluateFormulaTarget(sumTargetId, config, context, settings, memo, visiting);
            if (res.hasCycle) hasCycle = true;
            return res.value;
          }
          return context.summary[sumField];
        };

        switch (field) {
          case 'grossSales':
          case 'tiket':
          case 'cash':
          case 'cardEdc':
            baseValue = resolveSummaryValue(field);
            break;
          case 'nettSales': {
            const nettTargetId: FormulaTargetId = 'summary_nettSales';
            if (config[nettTargetId]?.enabled && config[nettTargetId].terms.length > 0) {
              const res = evaluateFormulaTarget(nettTargetId, config, context, settings, memo, visiting);
              if (res.hasCycle) hasCycle = true;
              baseValue = res.value;
            } else {
              baseValue = resolveSummaryValue('grossSales');
            }
            break;
          }
          case 'totalVoucher':
            baseValue = context.totalVoucher;
            break;
          case 'totalCard':
            baseValue = context.totalCard;
            break;
          case 'totalUnits': {
            baseValue = settings.cups.rowList.reduce((sum, row) => {
              const cell = context.cups[row.key];
              return sum + (cell ? cell.black + cell.white + cell.other : 0);
            }, 0);
            break;
          }
          case 'totalAdditionalUnits': {
            baseValue = settings.additional.rows.reduce((sum, row) => {
              const cell = context.cups[row.key];
              return sum + (cell ? cell.black : 0);
            }, 0);
            break;
          }
          case 'entryCount':
            baseValue = context.entryCount ?? 0;
            break;
        }
        break;
      }
      case 'constant': {
        baseValue = parseDecimal(term.constantValue, 0);
        break;
      }
    }

    const mult = term.kind === 'constant' ? 1 : parseDecimal(term.multiplier, 1);
    const unsignedVal = baseValue * (gramasiFactor !== null ? gramasiFactor : 1) * mult;
    return { baseValue, gramasiFactor, mult, unsignedVal };
  };

  const resultMode: FormulaResultMode = rule.resultMode ?? 'exact';
  let lastDivIdx = -1;
  rule.terms.forEach((t, idx) => {
    if (idx > 0 && t.operator === '÷') lastDivIdx = idx;
  });

  let running = 0;
  let dividedByZero = false;

  rule.terms.forEach((term, idx) => {
    const { baseValue, gramasiFactor, mult, unsignedVal } = evaluateSingleTerm(term);
    let appliedOp: FormulaOperator = term.operator;
    let isModulo = false;
    let effectiveVal = unsignedVal;

    if (idx === 0) {
      appliedOp = term.operator === '-' ? '-' : '+';
      effectiveVal = appliedOp === '-' ? -unsignedVal : unsignedVal;
      running = effectiveVal;
    } else {
      switch (appliedOp) {
        case '+':
          effectiveVal = unsignedVal;
          running = running + unsignedVal;
          break;
        case '-':
          effectiveVal = -unsignedVal;
          running = running - unsignedVal;
          break;
        case '×':
          effectiveVal = unsignedVal;
          running = running * unsignedVal;
          break;
        case '÷':
          effectiveVal = unsignedVal;
          if (!Number.isFinite(unsignedVal) || unsignedVal === 0) {
            dividedByZero = true;
            running = 0;
          } else if (resultMode === 'modulo' && idx === lastDivIdx) {
            isModulo = true;
            running = Math.round((running % unsignedVal) * 1e6) / 1e6;
          } else {
            running = Math.round((running / unsignedVal) * 1e9) / 1e9;
          }
          break;
      }
    }

    const cleanSubtotal = Number.isFinite(running)
      ? Math.round(running * 1e6) / 1e6
      : 0;

    breakdown.push({
      termId: term.id,
      label: describeTerm(term, settings),
      operator: appliedOp,
      isModulo,
      baseValue,
      gramasiFactor,
      multiplier: mult,
      result: effectiveVal,
      subtotal: Object.is(cleanSubtotal, -0) ? 0 : cleanSubtotal,
    });
  });

  rawSum = running;
  visiting.delete(targetId);

  let finalValue = 0;

  if (dividedByZero) {
    finalValue = 0;
  } else {
    const cleanVal = Math.round(running * 1e9) / 1e9;
    switch (resultMode) {
      case 'round':
        finalValue = Math.round(cleanVal);
        break;
      case 'floor':
        finalValue = Math.floor(cleanVal);
        break;
      case 'ceil':
        finalValue = Math.ceil(cleanVal);
        break;
      case 'modulo':
        finalValue = Math.round(running * 1e6) / 1e6;
        break;
      default:
        finalValue = Math.round(running * 1e6) / 1e6;
        break;
    }
  }

  const result: EvaluatedTargetResult = {
    targetId,
    active: true,
    value: Number.isFinite(finalValue) ? (Object.is(finalValue, -0) ? 0 : finalValue) : 0,
    rawSum,
    hasDivision: lastDivIdx >= 0,
    dividedByZero,
    resultMode,
    hasCycle,
    breakdown,
  };
  memo.set(targetId, result);
  return result;
}

export function evaluateAllFormulas(
  config: FormulaConfig,
  context: FormulaInputContext,
  settings: AppSettings
): {
  values: ComputedFormulaValues;
  results: Record<string, EvaluatedTargetResult>;
} {
  const memo = new Map<string, EvaluatedTargetResult>();
  const values: ComputedFormulaValues = {};
  const results: Record<string, EvaluatedTargetResult> = {};

  const allKeys = new Set<string>([
    ...FORMULA_TARGETS.map((t) => t.id),
    ...Object.keys(config),
  ]);

  allKeys.forEach((id) => {
    const res = evaluateFormulaTarget(id, config, context, settings, memo);
    results[id] = res;
    if (res.active) {
      values[id] = res.value;
    }
  });

  return { values, results };
}

export function formatComputedInputString(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

export function applyComputedFormulasToSummary(
  summary: SalesSummaryFigures,
  computed: ComputedFormulaValues
): SalesSummaryFigures {
  const next: SalesSummaryFigures = { ...summary };
  if (computed.summary_grossSales !== undefined && Number.isFinite(computed.summary_grossSales)) {
    next.grossSales = Math.round(computed.summary_grossSales);
  }
  if (computed.summary_tiket !== undefined && Number.isFinite(computed.summary_tiket)) {
    next.tiket = Math.round(computed.summary_tiket);
  }
  if (computed.summary_cash !== undefined && Number.isFinite(computed.summary_cash)) {
    next.cash = Math.round(computed.summary_cash);
  }
  if (computed.summary_cardEdc !== undefined && Number.isFinite(computed.summary_cardEdc)) {
    next.cardEdc = Math.round(computed.summary_cardEdc);
  }
  return next;
}

export function applyComputedFormulasToGramasi(
  gramasi: GramasiData,
  computed: ComputedFormulaValues
): GramasiData {
  const nextGramasiTable = {
    black: { ...gramasi.gramasiTable.black },
    white: { ...gramasi.gramasiTable.white },
    extra: { ...gramasi.gramasiTable.extra },
  };
  const nextStockTable = {
    black: { ...gramasi.stockTable.black },
    white: { ...gramasi.stockTable.white },
    extra: { ...gramasi.stockTable.extra },
  };

  for (const target of FORMULA_TARGETS) {
    const val = computed[target.id];
    if (val === undefined || !target.rowKey || !target.field) continue;
    const str = formatComputedInputString(val);
    if (target.group === 'gramasi_upper') {
      nextGramasiTable[target.rowKey][target.field as GramasiCellField] = str;
    } else if (target.group === 'gramasi_stock') {
      nextStockTable[target.rowKey][target.field as StockCellField] = str;
    }
  }

  return {
    gramasiTable: nextGramasiTable,
    stockTable: nextStockTable,
  };
}

export function applyComputedFormulasToCustomTables(
  customTablesValues: Record<string, Record<string, number[]>>,
  computed: ComputedFormulaValues,
  settings: AppSettings
): Record<string, Record<string, number[]>> {
  const next: Record<string, Record<string, number[]>> = {};
  for (const [tid, rows] of Object.entries(customTablesValues)) {
    next[tid] = {};
    for (const [rid, arr] of Object.entries(rows)) {
      next[tid][rid] = [...arr];
    }
  }

  for (const [cellId, val] of Object.entries(computed)) {
    if (val === undefined || !Number.isFinite(val)) continue;
    const parsed = parseCustomCellId(cellId);
    if (!parsed) continue;
    const tbl = settings.customTables.find((t) => t.id === parsed.tableId);
    if (!tbl) continue;
    if (!next[parsed.tableId]) next[parsed.tableId] = {};
    if (!next[parsed.tableId][parsed.rowId]) {
      next[parsed.tableId][parsed.rowId] = Array.from({ length: tbl.columns.length }, () => 0);
    }
    const rounded = Math.round(val * 100) / 100;
    next[parsed.tableId][parsed.rowId][parsed.colIndex] = rounded;
  }

  return next;
}

export function aggregateEntriesToContext(
  entries: SalesEntry[],
  settings: AppSettings
): FormulaInputContext {
  const cups = createEmptyCups();
  const extraMenu = createEmptyExtraMenu();
  const gramasiSumsUpper: Record<GramasiRowKey, Record<GramasiCellField, number>> = {
    black: { gramasi: 0, botol: 0, waste: 0, rerun: 0 },
    white: { gramasi: 0, botol: 0, waste: 0, rerun: 0 },
    extra: { gramasi: 0, botol: 0, waste: 0, rerun: 0 },
  };
  const gramasiSumsStock: Record<GramasiRowKey, Record<StockCellField, number>> = {
    black: { stock: 0, masuk: 0, sisa: 0, terpakai: 0, waste: 0, gramasi: 0 },
    white: { stock: 0, masuk: 0, sisa: 0, terpakai: 0, waste: 0, gramasi: 0 },
    extra: { stock: 0, masuk: 0, sisa: 0, terpakai: 0, waste: 0, gramasi: 0 },
  };
  const summary: SalesSummaryFigures = {
    grossSales: 0,
    tiket: 0,
    discount: 0,
    cash: 0,
    cardEdc: 0,
  };
  let totalVoucher = 0;
  let totalCard = 0;
  let totalGrbtl = 0;
  let totalRtbtl = 0;
  const customTables: Record<string, Record<string, number[]>> = {};

  for (const entry of entries) {
    // CUPS & Additional
    for (const [rowKey, cell] of Object.entries(entry.cups ?? {})) {
      if (!cups[rowKey]) cups[rowKey] = { black: 0, white: 0, other: 0 };
      cups[rowKey].black += cell?.black ?? 0;
      cups[rowKey].white += cell?.white ?? 0;
      cups[rowKey].other += cell?.other ?? 0;
    }

    // Extra Menu
    if (entry.extraMenu) {
      entry.extraMenu.smoothiesCollagen?.forEach((item, idx) => {
        while (extraMenu.smoothiesCollagen.length <= idx) {
          extraMenu.smoothiesCollagen.push({ label: item.label, normal: 0, goGrabfood: 0 });
        }
        extraMenu.smoothiesCollagen[idx].normal += item.normal ?? 0;
        extraMenu.smoothiesCollagen[idx].goGrabfood += item.goGrabfood ?? 0;
      });
      entry.extraMenu.yogulato100?.forEach((item, idx) => {
        while (extraMenu.yogulato100.length <= idx) {
          extraMenu.yogulato100.push({ label: item.label, normal: 0, gofood: 0, grabfood: 0 });
        }
        extraMenu.yogulato100[idx].normal += item.normal ?? 0;
        extraMenu.yogulato100[idx].gofood += item.gofood ?? 0;
        extraMenu.yogulato100[idx].grabfood += item.grabfood ?? 0;
      });
      entry.extraMenu.yogulato330?.forEach((item, idx) => {
        while (extraMenu.yogulato330.length <= idx) {
          extraMenu.yogulato330.push({ label: item.label, normal: 0, gofood: 0, grabfood: 0 });
        }
        extraMenu.yogulato330[idx].normal += item.normal ?? 0;
        extraMenu.yogulato330[idx].gofood += item.gofood ?? 0;
        extraMenu.yogulato330[idx].grabfood += item.grabfood ?? 0;
      });
    }

    // Gramasi & Stock numeric sums
    if (entry.gramasi) {
      for (const r of GRAMASI_ROWS) {
        const up = entry.gramasi.gramasiTable?.[r.key];
        if (up) {
          gramasiSumsUpper[r.key].gramasi += parseDecimal(up.gramasi, 0);
          gramasiSumsUpper[r.key].botol += parseDecimal(up.botol, 0);
          gramasiSumsUpper[r.key].waste += parseDecimal(up.waste, 0);
          gramasiSumsUpper[r.key].rerun += parseDecimal(up.rerun, 0);
        }
        const st = entry.gramasi.stockTable?.[r.key];
        if (st) {
          gramasiSumsStock[r.key].stock += parseDecimal(st.stock, 0);
          gramasiSumsStock[r.key].masuk += parseDecimal(st.masuk, 0);
          gramasiSumsStock[r.key].sisa += parseDecimal(st.sisa, 0);
          gramasiSumsStock[r.key].terpakai += parseDecimal(st.terpakai, 0);
          gramasiSumsStock[r.key].waste += parseDecimal(st.waste, 0);
          gramasiSumsStock[r.key].gramasi += parseDecimal(st.gramasi, 0);
        }
      }
    }

    // Summary & Payments
    summary.grossSales += entry.summary?.grossSales ?? 0;
    summary.tiket += entry.summary?.tiket ?? 0;
    summary.discount += entry.summary?.discount ?? 0;
    summary.cash += entry.summary?.cash ?? 0;
    summary.cardEdc += entry.summary?.cardEdc ?? 0;
    totalVoucher += entry.totalVoucher ?? 0;
    totalCard += entry.totalCard ?? 0;
    totalGrbtl += entry.grbtl ?? 0;
    totalRtbtl += entry.rtbtl ?? 0;

    // Custom tables stored on daily sales entries
    if (entry.customTables) {
      for (const [tid, rows] of Object.entries(entry.customTables)) {
        if (!customTables[tid]) customTables[tid] = {};
        for (const [rid, arr] of Object.entries(rows)) {
          if (!customTables[tid][rid]) {
            const tblCfg = settings.customTables.find((t) => t.id === tid);
            const len = Math.max(tblCfg?.columns.length ?? 1, arr.length);
            customTables[tid][rid] = Array.from({ length: len }, () => 0);
          }
          arr.forEach((v, ci) => {
            while (customTables[tid][rid].length <= ci) {
              customTables[tid][rid].push(0);
            }
            customTables[tid][rid][ci] += Number.isFinite(v) ? v : 0;
          });
        }
      }
    }
  }

  const gramasi = createEmptyGramasi();
  for (const r of GRAMASI_ROWS) {
    gramasi.gramasiTable[r.key] = {
      gramasi: String(gramasiSumsUpper[r.key].gramasi),
      botol: String(gramasiSumsUpper[r.key].botol),
      waste: String(gramasiSumsUpper[r.key].waste),
      rerun: String(gramasiSumsUpper[r.key].rerun),
    };
    gramasi.stockTable[r.key] = {
      stock: String(gramasiSumsStock[r.key].stock),
      masuk: String(gramasiSumsStock[r.key].masuk),
      sisa: String(gramasiSumsStock[r.key].sisa),
      terpakai: String(gramasiSumsStock[r.key].terpakai),
      waste: String(gramasiSumsStock[r.key].waste),
      gramasi: String(gramasiSumsStock[r.key].gramasi),
    };
  }

  return {
    cups,
    extraMenu,
    gramasi,
    summary,
    totalVoucher,
    totalCard,
    grbtl: totalGrbtl,
    rtbtl: totalRtbtl,
    customTables,
    entryCount: entries.length,
  };
}
