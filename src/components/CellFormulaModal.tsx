import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react';
import {
  CUP_COLUMNS,
  GRAMASI_ROWS,
  GramasiRowKey,
  SalesEntry,
} from '../types/sales';
import { AppSettings } from '../types/settings';
import {
  FORMULA_GROUPS,
  FORMULA_RESULT_MODES,
  FORMULA_SOURCE_KINDS,
  FORMULA_TARGETS,
  FormulaConfig,
  FormulaGroupKey,
  FormulaOperator,
  FormulaResultMode,
  FormulaRule,
  FormulaSourceKind,
  FormulaTerm,
  GramasiCellField,
  MONITORING_FORMULA_GROUPS,
  SalesRefField,
  StockCellField,
  makeCustomCellId,
  makeMonitoringCellId,
} from '../types/formula';
import {
  cloneCups,
  cloneExtraMenu,
  cloneGramasi,
  createEmptyCups,
  createEmptyExtraMenu,
  createEmptyGramasi,
  formatDateID,
} from '../utils/salesStorage';
import { createDefaultTerm, createEmptyRule, isFormulaCellActive } from '../utils/formulaStorage';
import {
  FormulaInputContext,
  aggregateEntriesToContext,
  evaluateFormulaTarget,
  formatFormulaNumber,
  formatRuleExpression,
  getFormulaTargetLabel,
  getGramasiRowDisplayLabel,
  getMonitoringGroupLabel,
  getMonitoringSubOptions,
  parseDecimal,
} from '../utils/formulaEngine';
import { getTableName } from '../utils/settingsStorage';
import { buildMonitoringPreviewContext, loadMonitoringData } from '../utils/monitoringStorage';

interface CellFormulaModalProps {
  cellId: string;
  cellDisplayTitle: string;
  isExtraPageCell?: boolean;
  rule: FormulaRule | undefined;
  allFormulas: FormulaConfig;
  settings: AppSettings;
  entries: SalesEntry[];
  onApply: (cellId: string, nextRule: FormulaRule) => void;
  onClose: () => void;
}

const selectClass =
  'h-9 px-2.5 text-xs sm:text-sm text-slate-900 bg-white border border-slate-300 rounded-md hover:border-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:border-teal-700';

const numInputClass =
  'h-9 px-2 text-center text-xs sm:text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md hover:border-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:border-teal-700';

function sanitizeSignedDecimal(raw: string): string {
  let cleaned = raw.replace(/,/g, '.').replace(/[^\d.-]/g, '');
  const isNeg = cleaned.startsWith('-');
  cleaned = cleaned.replace(/-/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  return (isNeg ? '-' : '') + cleaned.slice(0, 10);
}

function buildContextFromSingleEntry(entry: SalesEntry): FormulaInputContext {
  return {
    cups: cloneCups(entry.cups),
    extraMenu: cloneExtraMenu(entry.extraMenu),
    gramasi: cloneGramasi(entry.gramasi),
    summary: { ...entry.summary },
    totalVoucher: entry.totalVoucher,
    totalCard: entry.totalCard,
    grbtl: entry.grbtl ?? 0,
    rtbtl: entry.rtbtl ?? 0,
    customTables: entry.customTables ? JSON.parse(JSON.stringify(entry.customTables)) : {},
    entryCount: 1,
  };
}

function buildEmptyContext(): FormulaInputContext {
  return {
    cups: createEmptyCups(),
    extraMenu: createEmptyExtraMenu(),
    gramasi: createEmptyGramasi(),
    summary: {
      grossSales: 0,
      tiket: 0,
      discount: 0,
      cash: 0,
      cardEdc: 0,
    },
    totalVoucher: 0,
    totalCard: 0,
    customTables: {},
    entryCount: 0,
  };
}

export const CellFormulaModal: React.FC<CellFormulaModalProps> = ({
  cellId,
  cellDisplayTitle,
  isExtraPageCell = false,
  rule,
  allFormulas,
  settings,
  entries,
  onApply,
  onClose,
}) => {
  const [terms, setTerms] = useState<FormulaTerm[]>(() =>
    rule?.terms ? rule.terms.map((t) => ({ ...t })) : []
  );
  const [resultMode, setResultMode] = useState<FormulaResultMode>(
    () => rule?.resultMode ?? 'exact'
  );
  const [previewMode, setPreviewMode] = useState<string>(() =>
    isExtraPageCell ? '__all__' : entries[0]?.id ?? '__empty__'
  );
  const [showBreakdown, setShowBreakdown] = useState<boolean>(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const draftRule: FormulaRule = useMemo(
    () => ({
      enabled: terms.length > 0,
      terms,
      divisor: '',
      resultMode,
    }),
    [terms, resultMode]
  );

  const draftAllFormulas: FormulaConfig = useMemo(
    () => ({
      ...allFormulas,
      [cellId]: draftRule,
    }),
    [allFormulas, cellId, draftRule]
  );

  const monitoringDataSnapshot = useMemo(() => loadMonitoringData(), []);

  const previewContext = useMemo(() => {
    if (previewMode === '__all__') {
      return aggregateEntriesToContext(entries, settings);
    }
    if (previewMode === '__empty__') {
      return buildEmptyContext();
    }
    const found = entries.find((e) => e.id === previewMode);
    if (!found) return buildEmptyContext();
    if (cellId.startsWith('mon:') || terms.some((t) => t.kind === 'monitoring_cell')) {
      return buildMonitoringPreviewContext(
        found.date,
        entries,
        monitoringDataSnapshot,
        settings,
        allFormulas
      );
    }
    return buildContextFromSingleEntry(found);
  }, [previewMode, entries, settings, cellId, terms, monitoringDataSnapshot, allFormulas]);

  const evalResult = useMemo(
    () => evaluateFormulaTarget(cellId, draftAllFormulas, previewContext, settings),
    [cellId, draftAllFormulas, previewContext, settings]
  );

  const expr = useMemo(
    () => formatRuleExpression(draftAllFormulas, cellId, settings),
    [draftAllFormulas, cellId, settings]
  );

  const cupRows = settings.cups.rowList;
  const additionalRows = settings.additional.rows;

  const gramasiFields: { key: GramasiCellField; label: string }[] = [
    { key: 'gramasi', label: settings.gramasi.upperHeaders.gramasi },
    { key: 'botol', label: settings.gramasi.upperHeaders.botol },
    { key: 'waste', label: settings.gramasi.upperHeaders.waste },
    { key: 'rerun', label: settings.gramasi.upperHeaders.rerun },
  ];

  const stockFields: { key: StockCellField; label: string }[] = [
    { key: 'stock', label: settings.gramasi.stockHeaders.stock },
    { key: 'masuk', label: settings.gramasi.stockHeaders.masuk },
    { key: 'sisa', label: settings.gramasi.stockHeaders.sisa },
    { key: 'terpakai', label: settings.gramasi.stockHeaders.terpakai },
    { key: 'waste', label: settings.gramasi.stockHeaders.waste },
    { key: 'gramasi', label: settings.gramasi.stockHeaders.gramasi },
  ];

  const salesFields: { key: SalesRefField; label: string }[] = [
    { key: 'totalUnits', label: `Total Unit ${getTableName(settings, 'cups')}` },
    { key: 'totalAdditionalUnits', label: `Total Unit ${getTableName(settings, 'additional')}` },
    { key: 'grossSales', label: settings.summary.grossSales },
    { key: 'tiket', label: settings.summary.tiket },
    { key: 'cash', label: settings.summary.cash },
    { key: 'cardEdc', label: settings.summary.cardEdc },
    { key: 'nettSales', label: settings.summary.nettSales },
    { key: 'totalVoucher', label: settings.payments.voucherTotalLabel },
    { key: 'totalCard', label: settings.payments.cardTotalLabel },
    { key: 'entryCount', label: 'Jumlah Laporan / Hari' },
  ];

  const getFormulaGroupTitle = (groupKey: FormulaGroupKey): string => {
    if (groupKey === 'summary') return getTableName(settings, 'summary');
    if (groupKey === 'rtb_grb') return getTableName(settings, 'rtb_grb');
    if (groupKey === 'gramasi_upper') return getTableName(settings, 'gramasi_upper');
    return getTableName(settings, 'gramasi_stock');
  };

  const getYogulatoSourceLabel = (kind: 'yogulato100' | 'yogulato330'): string => {
    const tableName = getTableName(settings, 'yogulato');
    const subHeader =
      kind === 'yogulato100'
        ? settings.extraMenu.yogulato100Header
        : settings.extraMenu.yogulato330Header;
    return subHeader.toLowerCase().includes(tableName.toLowerCase())
      ? subHeader
      : `${tableName} — ${subHeader}`;
  };

  const getSourceKindLabel = (kind: FormulaSourceKind, fallback: string): string => {
    switch (kind) {
      case 'cup':
        return getTableName(settings, 'cups');
      case 'additional':
        return getTableName(settings, 'additional');
      case 'smoothies_collagen':
        return getTableName(settings, 'smoothies_collagen');
      case 'yogulato100':
        return getYogulatoSourceLabel('yogulato100');
      case 'yogulato330':
        return getYogulatoSourceLabel('yogulato330');
      case 'gramasi_cell':
        return getTableName(settings, 'gramasi_upper');
      case 'stock_cell':
        return getTableName(settings, 'gramasi_stock');
      case 'monitoring_cell':
        return settings.pageLabels?.monitoringTabLabel || 'Monitoring Produksi';
      case 'custom_cell':
        return 'Tabel Kustom / Halaman';
      case 'sales_field':
        return getTableName(settings, 'summary');
      default:
        return fallback;
    }
  };

  const handleAddTerm = () => {
    const firstCustomId = settings.customTables[0]?.id;
    const defaultKind: FormulaSourceKind = cellId.startsWith('mon:') ? 'monitoring_cell' : 'cup';
    const t = createDefaultTerm(defaultKind, firstCustomId);
    setTerms((prev) => [...prev, t]);
  };

  const handleChangeKind = (termId: string, nextKind: FormulaSourceKind) => {
    const firstCustomId = settings.customTables[0]?.id;
    setTerms((prev) =>
      prev.map((t) => {
        if (t.id !== termId) return t;
        const fresh = createDefaultTerm(nextKind, firstCustomId);
        return {
          ...fresh,
          id: t.id,
          operator: t.operator,
        };
      })
    );
  };

  const handleUpdateTerm = (termId: string, patch: Partial<FormulaTerm>) => {
    setTerms((prev) => prev.map((t) => (t.id === termId ? { ...t, ...patch } : t)));
  };

  const handleRemoveTerm = (termId: string) => {
    setTerms((prev) => {
      const next = prev.filter((t) => t.id !== termId);
      if (next.length > 0 && (next[0].operator === '×' || next[0].operator === '÷')) {
        next[0] = { ...next[0], operator: '+' };
      }
      return next;
    });
  };

  const handleClear = () => {
    onApply(cellId, createEmptyRule());
    onClose();
  };

  const handleApply = () => {
    onApply(cellId, terms.length > 0 ? draftRule : createEmptyRule());
    onClose();
  };

  const availableFormulaKinds = FORMULA_SOURCE_KINDS.filter(
    (sk) => sk.value !== 'custom_cell' || settings.customTables.length > 0
  );

  const operatorMeta: {
    op: FormulaOperator;
    display: string;
    label: string;
    activeClass: string;
  }[] = [
    { op: '+', display: '+', label: 'Tambah (+)', activeClass: 'bg-teal-700 text-white' },
    { op: '-', display: '−', label: 'Kurang (−)', activeClass: 'bg-red-600 text-white' },
    { op: '×', display: '×', label: 'Kali (×)', activeClass: 'bg-indigo-600 text-white' },
    { op: '÷', display: '÷', label: 'Bagi (÷)', activeClass: 'bg-amber-600 text-white' },
  ];

  const renderTermPickers = (
    term: FormulaTerm,
    labelPrefix: string,
    onChangeKind: (nextKind: FormulaSourceKind) => void,
    onUpdate: (patch: Partial<FormulaTerm>) => void
  ) => {
    const isAllCups = term.kind === 'cup' && term.rowKey === '__all__';
    const selectedCupRow =
      term.kind === 'cup' && !isAllCups
        ? cupRows.find((r) => r.key === (term.rowKey || 'regular'))
        : undefined;
    const cupGramasi =
      term.kind === 'cup' && !isAllCups
        ? parseDecimal(
            selectedCupRow?.gramasi ?? settings.cups.rows[term.rowKey || 'regular']?.gramasi,
            0
          )
        : 0;
    const isAllAdditional =
      term.kind === 'additional' && (term.rowKey || '__all__') === '__all__';
    const selectedAdditionalRow =
      term.kind === 'additional' && !isAllAdditional
        ? additionalRows.find((r) => r.key === term.rowKey)
        : undefined;
    const additionalGramasi =
      term.kind === 'additional' && !isAllAdditional
        ? parseDecimal(
            selectedAdditionalRow?.gramasi ??
              (term.rowKey ? settings.cups.rows[term.rowKey]?.gramasi : ''),
            0
          )
        : 0;
    const isAllSc = term.kind === 'smoothies_collagen' && term.rowIndex === -1;
    const scGramasi =
      term.kind === 'smoothies_collagen' && !isAllSc
        ? parseDecimal(
            settings.extraMenu.smoothiesCollagenRows[term.rowIndex ?? 0]?.gramasi,
            0
          )
        : 0;
    const selectedCustomTable =
      term.kind === 'custom_cell'
        ? settings.customTables.find((t) => t.id === term.tableId) ?? settings.customTables[0]
        : undefined;
    const isAllCustomRows =
      term.kind === 'custom_cell' && (term.rowKey || '__all__') === '__all__';
    const selectedCustomRow =
      selectedCustomTable && !isAllCustomRows
        ? selectedCustomTable.rows.find((r) => r.id === term.rowKey)
        : undefined;

    return (
      <>
        {/* Kind */}
        <select
          aria-label={`Kategori ${labelPrefix}`}
          value={term.kind}
          onChange={(e) => onChangeKind(e.target.value as FormulaSourceKind)}
          className={`${selectClass} w-48`}
        >
          {availableFormulaKinds.map((sk) => (
            <option key={sk.value} value={sk.value}>
              {getSourceKindLabel(sk.value, sk.label)}
            </option>
          ))}
        </select>

        {/* CUPS */}
        {term.kind === 'cup' && (
          <>
            <select
              aria-label={`Produk CUPS ${labelPrefix}`}
              value={term.rowKey || '__all__'}
              onChange={(e) =>
                onUpdate({
                  rowKey: e.target.value,
                  column: term.column || 'black',
                })
              }
              className={`${selectClass} min-w-[140px]`}
            >
              <option value="__all__">Semua {getTableName(settings, 'cups')}</option>
              {cupRows.map((row) => (
                <option key={row.key} value={row.key}>
                  {row.label}
                </option>
              ))}
            </select>

            <select
              aria-label={`Kolom CUPS ${labelPrefix}`}
              value={term.column || 'black'}
              onChange={(e) => onUpdate({ column: e.target.value })}
              className={`${selectClass} w-32`}
            >
              {CUP_COLUMNS.map((col) => (
                <option key={col.key} value={col.key}>
                  {settings.cups.columns[col.key] || col.label}
                </option>
              ))}
              <option value="all">Semua Kolom</option>
            </select>

            <label className="h-9 px-2.5 inline-flex items-center gap-1.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-md cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={Boolean(term.useProductGramasi)}
                onChange={(e) => onUpdate({ useProductGramasi: e.target.checked })}
                className="w-3.5 h-3.5 accent-teal-700 cursor-pointer"
              />
              <span>
                {isAllCups ? '× Gramasi' : `× ${formatFormulaNumber(cupGramasi)}g`}
              </span>
            </label>
          </>
        )}

        {/* ADDITIONAL */}
        {term.kind === 'additional' && (
          <>
            <select
              aria-label={`Item Additional ${labelPrefix}`}
              value={term.rowKey || '__all__'}
              onChange={(e) =>
                onUpdate({
                  rowKey: e.target.value,
                  column: 'black',
                })
              }
              className={`${selectClass} min-w-[155px]`}
            >
              <option value="__all__">Semua {getTableName(settings, 'additional')}</option>
              {additionalRows.map((row) => (
                <option key={row.key} value={row.key}>
                  {row.label}
                </option>
              ))}
            </select>

            <label className="h-9 px-2.5 inline-flex items-center gap-1.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-md cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={Boolean(term.useProductGramasi)}
                onChange={(e) => onUpdate({ useProductGramasi: e.target.checked })}
                className="w-3.5 h-3.5 accent-teal-700 cursor-pointer"
              />
              <span>
                {isAllAdditional
                  ? '× Gramasi'
                  : `× ${formatFormulaNumber(additionalGramasi)}g`}
              </span>
            </label>
          </>
        )}

        {/* Smoothies & Collagen */}
        {term.kind === 'smoothies_collagen' && (
          <>
            <select
              aria-label={`Menu Smoothies ${labelPrefix}`}
              value={term.rowIndex ?? -1}
              onChange={(e) => onUpdate({ rowIndex: Number(e.target.value) })}
              className={`${selectClass} min-w-[150px]`}
            >
              <option value={-1}>Semua Menu</option>
              {settings.extraMenu.smoothiesCollagenRows.map((row, idx) => (
                <option key={idx} value={idx}>
                  {row.label}
                </option>
              ))}
            </select>
            <select
              aria-label={`Kolom Smoothies ${labelPrefix}`}
              value={term.column || 'all'}
              onChange={(e) => onUpdate({ column: e.target.value })}
              className={`${selectClass} w-32`}
            >
              <option value="all">Semua Kolom</option>
              <option value="normal">{settings.extraMenu.smoothiesCollagenNormalHeader}</option>
              <option value="goGrabfood">
                {settings.extraMenu.smoothiesCollagenFoodHeader}
              </option>
            </select>
            <label className="h-9 px-2.5 inline-flex items-center gap-1.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-md cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={Boolean(term.useProductGramasi)}
                onChange={(e) => onUpdate({ useProductGramasi: e.target.checked })}
                className="w-3.5 h-3.5 accent-teal-700 cursor-pointer"
              />
              <span>{isAllSc ? '× Gramasi' : `× ${formatFormulaNumber(scGramasi)}g`}</span>
            </label>
          </>
        )}

        {/* Yogulato */}
        {(term.kind === 'yogulato100' || term.kind === 'yogulato330') && (
          <>
            <select
              aria-label={`Menu Yogulato ${labelPrefix}`}
              value={term.rowIndex ?? -1}
              onChange={(e) => onUpdate({ rowIndex: Number(e.target.value) })}
              className={`${selectClass} min-w-[140px]`}
            >
              <option value={-1}>Semua Menu</option>
              {settings.extraMenu.yogulatoRows.map((label, idx) => (
                <option key={idx} value={idx}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label={`Kolom Yogulato ${labelPrefix}`}
              value={term.column || 'all'}
              onChange={(e) => onUpdate({ column: e.target.value })}
              className={`${selectClass} w-32`}
            >
              <option value="all">Semua Kolom</option>
              <option value="normal">{settings.extraMenu.yogulatoNormalHeader}</option>
              <option value="gofood">{settings.extraMenu.yogulatoGofoodHeader}</option>
              <option value="grabfood">{settings.extraMenu.yogulatoGrabfoodHeader}</option>
            </select>
          </>
        )}

        {/* GRAMASI (Atas) */}
        {term.kind === 'gramasi_cell' && (
          <>
            <select
              aria-label={`Baris GRAMASI ${labelPrefix}`}
              value={term.rowKey || 'black'}
              onChange={(e) => onUpdate({ rowKey: e.target.value })}
              className={`${selectClass} min-w-[140px]`}
            >
              <option value="__all__">Semua Baris (Total)</option>
              {GRAMASI_ROWS.map((row) => (
                <option key={row.key} value={row.key}>
                  {getGramasiRowDisplayLabel(row.key as GramasiRowKey, settings)}
                </option>
              ))}
            </select>
            <select
              aria-label={`Kolom GRAMASI ${labelPrefix}`}
              value={term.column || 'botol'}
              onChange={(e) => onUpdate({ column: e.target.value })}
              className={`${selectClass} w-36`}
            >
              {gramasiFields.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
              <option value="all">Semua Kolom</option>
            </select>
          </>
        )}

        {/* Stok Yogurt (Bawah) */}
        {term.kind === 'stock_cell' && (
          <>
            <select
              aria-label={`Baris Stok ${labelPrefix}`}
              value={term.rowKey || 'black'}
              onChange={(e) => onUpdate({ rowKey: e.target.value })}
              className={`${selectClass} min-w-[140px]`}
            >
              <option value="__all__">Semua Baris (Total)</option>
              {GRAMASI_ROWS.map((row) => (
                <option key={row.key} value={row.key}>
                  {getGramasiRowDisplayLabel(row.key as GramasiRowKey, settings)}
                </option>
              ))}
            </select>
            <select
              aria-label={`Kolom Stok ${labelPrefix}`}
              value={term.column || 'stock'}
              onChange={(e) => onUpdate({ column: e.target.value })}
              className={`${selectClass} w-36`}
            >
              {stockFields.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
              <option value="all">Semua Kolom</option>
            </select>
          </>
        )}

        {/* Monitoring Produksi column */}
        {term.kind === 'monitoring_cell' &&
          (() => {
            const monGroup =
              MONITORING_FORMULA_GROUPS.find((g) => g.key === (term.rowKey || 'produksiBatch')) ??
              MONITORING_FORMULA_GROUPS[0];
            const monSubOpts = getMonitoringSubOptions(monGroup.kind, settings);
            const currentCol =
              term.column && (term.column === 'all' || monSubOpts.some((s) => s.key === term.column))
                ? term.column
                : monSubOpts[0]?.key || 'bs';
            return (
              <>
                <select
                  aria-label={`Kolom Monitoring ${labelPrefix}`}
                  value={monGroup.key}
                  onChange={(e) => {
                    const nextMeta =
                      MONITORING_FORMULA_GROUPS.find((g) => g.key === e.target.value) ??
                      MONITORING_FORMULA_GROUPS[0];
                    const nextSubs = getMonitoringSubOptions(nextMeta.kind, settings);
                    onUpdate({
                      rowKey: e.target.value,
                      column: nextSubs[0]?.key || 'bs',
                    });
                  }}
                  className={`${selectClass} min-w-[165px] max-w-[220px]`}
                >
                  {MONITORING_FORMULA_GROUPS.map((g) => (
                    <option key={g.key} value={g.key}>
                      {getMonitoringGroupLabel(g.key, settings)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={`Varian Monitoring ${labelPrefix}`}
                  value={currentCol}
                  onChange={(e) => onUpdate({ column: e.target.value })}
                  className={`${selectClass} w-28`}
                >
                  {monSubOpts.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                  <option value="all">Semua</option>
                </select>
                <select
                  aria-label={`Hari Monitoring ${labelPrefix}`}
                  value={term.tableId === 'prev' ? 'prev' : 'today'}
                  onChange={(e) => onUpdate({ tableId: e.target.value })}
                  className={`${selectClass} w-32`}
                >
                  <option value="today">Hari Ini</option>
                  <option value="prev">Kemarin (H-1)</option>
                </select>
              </>
            );
          })()}

        {/* Custom table / Extra page table */}
        {term.kind === 'custom_cell' && selectedCustomTable && (
          <>
            <select
              aria-label={`Tabel kustom ${labelPrefix}`}
              value={selectedCustomTable.id}
              onChange={(e) =>
                onUpdate({
                  tableId: e.target.value,
                  rowKey: '__all__',
                  column: '0',
                })
              }
              className={`${selectClass} max-w-[170px]`}
            >
              {settings.customTables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <select
              aria-label={`Baris tabel kustom ${labelPrefix}`}
              value={term.rowKey || '__all__'}
              onChange={(e) => onUpdate({ rowKey: e.target.value })}
              className={`${selectClass} max-w-[150px]`}
            >
              <option value="__all__">Semua Baris</option>
              {selectedCustomTable.rows.map((r, rIdx) => (
                <option key={r.id} value={r.id}>
                  {r.label || `Item ${rIdx + 1}`}
                </option>
              ))}
            </select>
            <select
              aria-label={`Kolom tabel kustom ${labelPrefix}`}
              value={term.column ?? '0'}
              onChange={(e) => onUpdate({ column: e.target.value })}
              className={`${selectClass} w-32`}
            >
              {selectedCustomTable.columns.map((cLabel, cIdx) => (
                <option key={`${selectedCustomTable.id}-opt-${cIdx}`} value={String(cIdx)}>
                  {cLabel}
                </option>
              ))}
              <option value="all">Semua Kolom</option>
            </select>
            {selectedCustomTable.hasGramasi && (
              <label className="h-9 px-2.5 inline-flex items-center gap-1.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-md cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={Boolean(term.useProductGramasi)}
                  onChange={(e) => onUpdate({ useProductGramasi: e.target.checked })}
                  className="w-3.5 h-3.5 accent-teal-700 cursor-pointer"
                />
                <span>
                  {isAllCustomRows
                    ? '× Gramasi'
                    : `× ${formatFormulaNumber(parseDecimal(selectedCustomRow?.gramasi, 0))}g`}
                </span>
              </label>
            )}
          </>
        )}

        {/* Formula Ref */}
        {term.kind === 'formula_ref' && (
          <select
            aria-label={`Referensi formula ${labelPrefix}`}
            value={term.column || 'grbtl'}
            onChange={(e) => onUpdate({ column: e.target.value })}
            className={`${selectClass} min-w-[180px] max-w-[260px]`}
          >
            {FORMULA_GROUPS.map((group) => (
              <optgroup key={group.key} label={getFormulaGroupTitle(group.key)}>
                {FORMULA_TARGETS.filter((t) => t.group === group.key && t.id !== cellId).map(
                  (t) => (
                    <option key={t.id} value={t.id}>
                      {getFormulaTargetLabel(t.id, settings)}
                      {isFormulaCellActive(allFormulas, t.id) ? ' (fx)' : ''}
                    </option>
                  )
                )}
              </optgroup>
            ))}
            {settings.customTables.map((tbl) => {
              const items: { id: string; label: string }[] = [];
              tbl.rows.forEach((row, rIdx) => {
                tbl.columns.forEach((colLabel, cIdx) => {
                  const cid = makeCustomCellId(tbl.id, row.id, cIdx);
                  if (cid === cellId) return;
                  if (isFormulaCellActive(allFormulas, cid)) {
                    items.push({
                      id: cid,
                      label: `${row.label || `Item ${rIdx + 1}`} — ${colLabel}`,
                    });
                  }
                });
              });
              if (items.length === 0) return null;
              return (
                <optgroup key={tbl.id} label={tbl.title}>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.label} (fx)
                    </option>
                  ))}
                </optgroup>
              );
            })}
            {(() => {
              const monItems: { id: string; label: string }[] = [];
              MONITORING_FORMULA_GROUPS.forEach((grp) => {
                getMonitoringSubOptions(grp.kind, settings).forEach((sub) => {
                  const cid = makeMonitoringCellId(grp.key, sub.key);
                  if (cid === cellId) return;
                  if (isFormulaCellActive(allFormulas, cid)) {
                    monItems.push({
                      id: cid,
                      label: `${getMonitoringGroupLabel(grp.key, settings)} [${sub.label}]`,
                    });
                  }
                });
              });
              if (monItems.length === 0) return null;
              return (
                <optgroup label={settings.pageLabels?.monitoringTabLabel || 'Monitoring Produksi'}>
                  {monItems.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.label} (fx)
                    </option>
                  ))}
                </optgroup>
              );
            })()}
          </select>
        )}

        {/* Sales Field */}
        {term.kind === 'sales_field' && (
          <select
            aria-label={`Kolom ringkasan sales ${labelPrefix}`}
            value={term.column || 'totalUnits'}
            onChange={(e) => onUpdate({ column: e.target.value })}
            className={`${selectClass} min-w-[165px]`}
          >
            {salesFields.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        )}

        {/* Constant */}
        {term.kind === 'constant' && (
          <input
            type="text"
            inputMode="decimal"
            aria-label={`Angka tetap ${labelPrefix}`}
            value={term.constantValue ?? ''}
            placeholder="0"
            onChange={(e) =>
              onUpdate({
                constantValue: sanitizeSignedDecimal(e.target.value),
              })
            }
            className={`${numInputClass} w-28`}
          />
        )}

        {/* Per-term Multiplier (hidden for clean × / ÷ rows when still default 1) */}
        {term.kind !== 'constant' &&
          !((term.operator === '×' || term.operator === '÷') && (!term.multiplier || term.multiplier === '1')) && (
            <div className="inline-flex items-center gap-1">
              <span className="text-xs text-slate-500">×</span>
              <input
                type="text"
                inputMode="decimal"
                aria-label={`Pengali ${labelPrefix}`}
                value={term.multiplier}
                placeholder="1"
                onChange={(e) =>
                  onUpdate({
                    multiplier: sanitizeSignedDecimal(e.target.value),
                  })
                }
                className={`${numInputClass} w-14`}
              />
            </div>
          )}
      </>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cell-formula-modal-title"
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="cell-formula-modal-title"
              className="text-base sm:text-lg font-bold text-slate-900 truncate"
            >
              Formula Sel: {cellDisplayTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Jika sel diisi formula, sel otomatis{' '}
              <strong className="text-teal-800">terkunci (otomatis)</strong>. Jika kosong, sel{' '}
              <strong className="text-slate-700">bisa diisi manual</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup editor formula"
            className="w-8 h-8 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Status & Preview Data Source */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-xs text-slate-700">
              Status sel:{' '}
              {terms.length > 0 ? (
                <span className="font-semibold text-teal-800">
                  Otomatis (Formula) — terkunci saat input
                </span>
              ) : (
                <span className="font-semibold text-slate-700">
                  Input Manual — bisa diisi bebas
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Uji coba dari:</span>
              <select
                aria-label="Pilih sumber data uji coba"
                value={previewMode}
                onChange={(e) => setPreviewMode(e.target.value)}
                className="h-8 px-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                <option value="__all__">
                  Total Rekap Harian ({entries.length} laporan)
                </option>
                <option value="__empty__">Data kosong (0)</option>
                {entries.slice(0, 20).map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {formatDateID(entry.date)}
                    {entry.note ? ` · ${entry.note}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Terms List */}
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Komponen Sumber Data
            </div>

            {terms.length === 0 ? (
              <div className="p-6 border border-dashed border-slate-300 rounded-lg text-center space-y-2">
                <p className="text-sm text-slate-600">
                  Sel ini belum memiliki formula sehingga bisa diisi manual.
                </p>
                <button
                  type="button"
                  onClick={handleAddTerm}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Tambah Sumber Formula
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {terms.map((term, termIdx) => {
                  const ops = termIdx === 0 ? operatorMeta.slice(0, 2) : operatorMeta;
                  const rowAccent =
                    termIdx > 0 && term.operator === '×'
                      ? 'bg-indigo-50/40 border-indigo-200'
                      : termIdx > 0 && term.operator === '÷'
                        ? 'bg-amber-50/40 border-amber-200'
                        : 'bg-slate-50 border-slate-200';
                  return (
                    <div
                      key={term.id}
                      className={`p-2.5 border rounded-lg flex flex-wrap items-center gap-2 ${rowAccent}`}
                    >
                      {/* Unified operator control: + / − on first row, + / − / × / ÷ on next rows */}
                      <div
                        role="group"
                        aria-label={`Operator sumber ${termIdx + 1}`}
                        className="inline-flex h-9 rounded-md border border-slate-300 bg-white overflow-hidden shrink-0"
                      >
                        {ops.map((item, oIdx) => {
                          const isActive =
                            termIdx === 0 && item.op === '+'
                              ? term.operator !== '-'
                              : term.operator === item.op;
                          return (
                            <button
                              key={item.op}
                              type="button"
                              onClick={() => handleUpdateTerm(term.id, { operator: item.op })}
                              title={item.label}
                              aria-label={`${item.label} sumber ${termIdx + 1}`}
                              aria-pressed={isActive}
                              className={`w-7 h-full inline-flex items-center justify-center font-mono text-sm font-bold transition-colors cursor-pointer ${
                                oIdx > 0 ? 'border-l border-slate-200' : ''
                              } ${
                                isActive
                                  ? item.activeClass
                                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                            >
                              {item.display}
                            </button>
                          );
                        })}
                      </div>

                      {renderTermPickers(
                        term,
                        `sumber ${termIdx + 1}`,
                        (nextKind) => handleChangeKind(term.id, nextKind),
                        (patch) => handleUpdateTerm(term.id, patch)
                      )}

                      {/* Delete term */}
                      <button
                        type="button"
                        onClick={() => handleRemoveTerm(term.id)}
                        aria-label={`Hapus sumber ${termIdx + 1}`}
                        className="ml-auto w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleAddTerm}
                    className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Tambah Sumber
                  </button>
                  <span className="text-[11px] text-slate-400">
                    Perhitungan berurutan dari atas ke bawah (+, −, ×, ÷)
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Cycle Warning */}
          {evalResult.hasCycle && (
            <div
              role="alert"
              className="p-2.5 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs text-red-800"
            >
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
              <span>Terdeteksi referensi melingkar (sel saling memanggil satu sama lain).</span>
            </div>
          )}

          {/* Result Mode (decimal / rounding / modulo) + Preview Result */}
          {terms.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label
                      htmlFor="cell-formula-mode"
                      className="text-xs font-medium text-slate-600"
                    >
                      Hasil
                    </label>
                    <select
                      id="cell-formula-mode"
                      value={resultMode}
                      onChange={(e) => setResultMode(e.target.value as FormulaResultMode)}
                      className={selectClass}
                    >
                      {FORMULA_RESULT_MODES.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs text-slate-400">
                      {resultMode === 'modulo' && !evalResult.hasDivision
                        ? 'Tambahkan baris ÷ (mis. ÷ Angka Tetap 1000) untuk sisa bagi'
                        : FORMULA_RESULT_MODES.find((m) => m.value === resultMode)?.hint}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div>
                      <span className="text-xs text-slate-500 mr-1.5">Hasil uji:</span>
                      <span className="text-base font-mono font-bold tabular-nums text-teal-900">
                        {formatFormulaNumber(evalResult.value)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBreakdown((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {showBreakdown ? 'Tutup rincian' : 'Rincian'}
                      {showBreakdown ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {evalResult.dividedByZero && (
                  <p className="text-xs text-amber-700 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Pembagi bernilai 0 saat ini — hasil otomatis ditampilkan 0.
                  </p>
                )}
              </div>

              {showBreakdown && (
                <div className="space-y-2">
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono text-slate-800 break-words">
                    = {expr}
                  </div>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                          <th className="py-1.5 px-3 text-left font-semibold">Sumber</th>
                          <th className="py-1.5 px-3 text-right font-semibold">Nilai</th>
                          <th className="py-1.5 px-3 text-right font-semibold">Faktor</th>
                          <th className="py-1.5 px-3 text-right font-semibold">Operasi</th>
                          <th className="py-1.5 px-3 text-right font-semibold">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {evalResult.breakdown.map((b) => {
                          const totalFactor =
                            (b.gramasiFactor !== null ? b.gramasiFactor : 1) * b.multiplier;
                          const opColor = b.isModulo
                            ? 'text-amber-800'
                            : b.operator === '×'
                              ? 'text-indigo-700'
                              : b.operator === '÷'
                                ? 'text-amber-700'
                                : b.operator === '-'
                                  ? 'text-red-700'
                                  : 'text-slate-900';
                          const opText = b.isModulo
                            ? `mod ${formatFormulaNumber(Math.abs(b.result))}`
                            : b.operator === '×'
                              ? `× ${formatFormulaNumber(Math.abs(b.result))}`
                              : b.operator === '÷'
                                ? `÷ ${formatFormulaNumber(Math.abs(b.result))}`
                                : b.operator === '-'
                                  ? `− ${formatFormulaNumber(Math.abs(b.result))}`
                                  : `+ ${formatFormulaNumber(Math.abs(b.result))}`;
                          return (
                            <tr key={b.termId}>
                              <td className="py-1.5 px-3 text-slate-800">{b.label}</td>
                              <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                {formatFormulaNumber(b.baseValue)}
                              </td>
                              <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-500">
                                × {formatFormulaNumber(totalFactor)}
                              </td>
                              <td
                                className={`py-1.5 px-3 text-right font-mono tabular-nums font-medium ${opColor}`}
                              >
                                {opText}
                              </td>
                              <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                                {formatFormulaNumber(b.subtotal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            {terms.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Kosongkan Formula (Jadikan Input)
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="h-9 px-4 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              Terapkan ke Sel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
