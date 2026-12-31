import {
  FORMULA_TARGETS,
  FormulaConfig,
  FormulaOperator,
  FormulaResultMode,
  FormulaRule,
  FormulaSourceKind,
  FormulaTargetId,
  FormulaTerm,
} from '../types/formula';
import { generateId } from './salesStorage';

const FORMULA_STORAGE_KEY = 'laporan_penjualan_formulas_v1';

const VALID_KINDS: FormulaSourceKind[] = [
  'cup',
  'additional',
  'smoothies_collagen',
  'yogulato100',
  'yogulato330',
  'gramasi_cell',
  'stock_cell',
  'monitoring_cell',
  'custom_cell',
  'sales_field',
  'formula_ref',
  'constant',
];

const VALID_RESULT_MODES: FormulaResultMode[] = [
  'exact',
  'round',
  'floor',
  'ceil',
  'modulo',
];

export function createEmptyRule(): FormulaRule {
  return {
    enabled: false,
    terms: [],
    divisor: '',
    resultMode: 'exact',
  };
}

export function createDefaultFormulaConfig(): FormulaConfig {
  const config: FormulaConfig = {};
  for (const target of FORMULA_TARGETS) {
    config[target.id] = createEmptyRule();
  }
  return config;
}

export function createDefaultTerm(
  kind: FormulaSourceKind = 'cup',
  firstCustomTableId?: string
): FormulaTerm {
  const id = generateId('ft');
  switch (kind) {
    case 'cup':
      return {
        id,
        operator: '+',
        kind: 'cup',
        rowKey: '__all__',
        column: 'black',
        useProductGramasi: true,
        multiplier: '1',
      };
    case 'additional':
      return {
        id,
        operator: '+',
        kind: 'additional',
        rowKey: '__all__',
        column: 'black',
        useProductGramasi: false,
        multiplier: '1',
      };
    case 'smoothies_collagen':
      return {
        id,
        operator: '+',
        kind: 'smoothies_collagen',
        rowIndex: -1,
        column: 'all',
        useProductGramasi: true,
        multiplier: '1',
      };
    case 'yogulato100':
    case 'yogulato330':
      return {
        id,
        operator: '+',
        kind,
        rowIndex: -1,
        column: 'all',
        useProductGramasi: false,
        multiplier: '1',
      };
    case 'gramasi_cell':
      return {
        id,
        operator: '+',
        kind: 'gramasi_cell',
        rowKey: 'black',
        column: 'botol',
        useProductGramasi: false,
        multiplier: '1',
      };
    case 'stock_cell':
      return {
        id,
        operator: '+',
        kind: 'stock_cell',
        rowKey: 'black',
        column: 'stock',
        useProductGramasi: false,
        multiplier: '1',
      };
    case 'monitoring_cell':
      return {
        id,
        operator: '+',
        kind: 'monitoring_cell',
        tableId: 'today',
        rowKey: 'produksiBatch',
        column: 'bs',
        useProductGramasi: false,
        multiplier: '1',
      };
    case 'custom_cell':
      return {
        id,
        operator: '+',
        kind: 'custom_cell',
        tableId: firstCustomTableId || '',
        rowKey: '__all__',
        column: '0',
        useProductGramasi: false,
        multiplier: '1',
      };
    case 'sales_field':
      return {
        id,
        operator: '+',
        kind: 'sales_field',
        column: 'totalUnits',
        useProductGramasi: false,
        multiplier: '1',
      };
    case 'formula_ref':
      return {
        id,
        operator: '+',
        kind: 'formula_ref',
        column: 'grbtl',
        useProductGramasi: false,
        multiplier: '1',
      };
    case 'constant':
      return {
        id,
        operator: '+',
        kind: 'constant',
        constantValue: '0',
        useProductGramasi: false,
        multiplier: '1',
      };
  }
}

function normalizeOperator(raw: unknown): FormulaOperator {
  if (raw === '-') return '-';
  if (raw === '×' || raw === '*') return '×';
  if (raw === '÷' || raw === '/') return '÷';
  return '+';
}

function normalizeTerm(raw: unknown): FormulaTerm | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const kind = VALID_KINDS.includes(obj.kind as FormulaSourceKind)
    ? (obj.kind as FormulaSourceKind)
    : null;
  if (!kind) return null;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : generateId('ft'),
    operator: normalizeOperator(obj.operator),
    kind,
    tableId: typeof obj.tableId === 'string' ? obj.tableId : undefined,
    rowKey: typeof obj.rowKey === 'string' ? obj.rowKey : undefined,
    rowIndex:
      typeof obj.rowIndex === 'number' && Number.isFinite(obj.rowIndex)
        ? obj.rowIndex
        : undefined,
    column: typeof obj.column === 'string' ? obj.column : undefined,
    useProductGramasi: Boolean(obj.useProductGramasi),
    multiplier: typeof obj.multiplier === 'string' ? obj.multiplier : '1',
    constantValue: typeof obj.constantValue === 'string' ? obj.constantValue : undefined,
  };
}

function parseSimpleDecimal(raw: string): number {
  const num = Number(raw.replace(/,/g, '.'));
  return Number.isFinite(num) ? num : 1;
}

function normalizeRule(raw: unknown): FormulaRule | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawTerms = Array.isArray(obj.terms) ? obj.terms : [];
  const terms = rawTerms
    .map(normalizeTerm)
    .filter((t): t is FormulaTerm => t !== null);
  const resultMode: FormulaResultMode = VALID_RESULT_MODES.includes(
    obj.resultMode as FormulaResultMode
  )
    ? (obj.resultMode as FormulaResultMode)
    : 'exact';

  // Auto-migrate legacy multiplier / divisor fields into unified terms
  if (terms.length > 0) {
    const legacyMultTerm = obj.multiplierTerm ? normalizeTerm(obj.multiplierTerm) : null;
    const legacyMultStr = typeof obj.multiplier === 'string' ? obj.multiplier.trim() : '';
    if (legacyMultTerm) {
      terms.push({ ...legacyMultTerm, operator: '×' });
    } else if (legacyMultStr !== '' && parseSimpleDecimal(legacyMultStr) !== 1) {
      terms.push({
        id: generateId('ft'),
        operator: '×',
        kind: 'constant',
        constantValue: legacyMultStr,
        useProductGramasi: false,
        multiplier: '1',
      });
    }

    const legacyDivTerm = obj.divisorTerm ? normalizeTerm(obj.divisorTerm) : null;
    const legacyDivStr = typeof obj.divisor === 'string' ? obj.divisor.trim() : '';
    if (legacyDivTerm) {
      terms.push({ ...legacyDivTerm, operator: '÷' });
    } else if (
      legacyDivStr !== '' &&
      (parseSimpleDecimal(legacyDivStr) !== 1 || resultMode === 'modulo')
    ) {
      terms.push({
        id: generateId('ft'),
        operator: '÷',
        kind: 'constant',
        constantValue: legacyDivStr,
        useProductGramasi: false,
        multiplier: '1',
      });
    }
  }

  return {
    enabled: Boolean(obj.enabled),
    terms,
    divisor: '',
    resultMode,
  };
}

export function mergeFormulaConfig(raw: unknown): FormulaConfig {
  const def = createDefaultFormulaConfig();
  if (!raw || typeof raw !== 'object') return def;
  const src = raw as Record<string, unknown>;

  // Built-in targets
  for (const target of FORMULA_TARGETS) {
    const rule = normalizeRule(src[target.id]);
    if (rule) {
      def[target.id] = rule;
    }
  }

  // Dynamic custom table / extra page & Monitoring cell formulas (ct:*, mon:*)
  for (const key of Object.keys(src)) {
    if (!key.startsWith('ct:') && !key.startsWith('mon:')) continue;
    const rule = normalizeRule(src[key]);
    if (rule && rule.terms.length > 0) {
      def[key] = rule;
    }
  }

  return def;
}

export function loadFormulaConfig(): FormulaConfig {
  try {
    const raw = localStorage.getItem(FORMULA_STORAGE_KEY);
    if (!raw) return createDefaultFormulaConfig();
    return mergeFormulaConfig(JSON.parse(raw));
  } catch {
    return createDefaultFormulaConfig();
  }
}

export function saveFormulaConfig(config: FormulaConfig): boolean {
  try {
    localStorage.setItem(FORMULA_STORAGE_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}

export function isFormulaTargetActive(
  config: FormulaConfig,
  targetId: FormulaTargetId
): boolean {
  const rule = config[targetId];
  return Boolean(rule && rule.enabled && rule.terms.length > 0);
}

export function isFormulaCellActive(
  config: FormulaConfig | undefined,
  cellId: string
): boolean {
  if (!config) return false;
  const rule = config[cellId];
  return Boolean(rule && rule.enabled && rule.terms.length > 0);
}
