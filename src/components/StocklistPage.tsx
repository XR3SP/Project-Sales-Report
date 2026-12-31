import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Info,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CUP_COLUMNS, GRAMASI_ROWS, GramasiRowKey, SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import {
  STOCK_OPNAME_CATEGORIES,
  StockOpnameCategory,
  StockOpnameDataMap,
} from '../types/stockOpname';
import {
  StocklistConfig,
  StocklistItem,
  StocklistMovementDirection,
  StocklistMovementRule,
  StocklistRuleSourceKind,
  StocklistUnitDetail,
} from '../types/stocklist';
import {
  createDefaultMovementRule,
  createDefaultUnitDetail,
  createStarterStocklistFromSettings,
  describeStocklistRule,
  exportStocklistToCsv,
  generateNextItemCode,
} from '../utils/stocklistStorage';
import { computeStocklistRemainingMap } from '../utils/stockOpnameStorage';
import { parseDecimal } from '../utils/formulaEngine';
import { generateId } from '../utils/salesStorage';
import { getTableName } from '../utils/settingsStorage';

interface StocklistPageProps {
  config: StocklistConfig;
  settings: AppSettings;
  entries: SalesEntry[];
  stockOpnameData: StockOpnameDataMap;
  onChange: (next: StocklistConfig) => void;
  onNotify: (message: string) => void;
}

const inputClass =
  'w-full h-9 px-2.5 text-xs sm:text-sm bg-white border border-slate-300 hover:border-slate-400 rounded-lg text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:border-teal-700';

const detailFieldClass =
  'w-full h-9 px-3 text-xs sm:text-sm bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-300 hover:border-slate-400 rounded-md text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:border-teal-700';

const cellInputClass =
  'w-full h-8 px-2 text-xs bg-white border border-slate-200 hover:border-slate-300 rounded-md text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:border-teal-700';

const selectMiniClass =
  'h-8 px-2 text-xs bg-white border border-slate-300 hover:border-slate-400 rounded-md text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700';

function parseNonNegNumber(raw: string): number {
  const cleaned = raw.replace(/,/g, '.').replace(/[^\d.]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function sanitizeOptionalDecimal(raw: string): string {
  let cleaned = raw.replace(/,/g, '.').replace(/[^\d.-]/g, '');
  const isNeg = cleaned.startsWith('-');
  cleaned = cleaned.replace(/-/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  return (isNeg ? '-' : '') + cleaned.slice(0, 12);
}

const RULE_SOURCE_OPTIONS: { value: StocklistRuleSourceKind; label: string }[] = [
  { value: 'cup', label: 'Produk CUPS' },
  { value: 'additional', label: 'Additional' },
  { value: 'smoothies_collagen', label: 'Smoothies & Collagen' },
  { value: 'yogulato100', label: 'Yogulato 100ML' },
  { value: 'yogulato330', label: 'Yogulato 330ML' },
  { value: 'stock_cell', label: 'Tabel Stok Yogurt (Bawah)' },
  { value: 'gramasi_cell', label: 'Tabel GRAMASI (Atas)' },
  { value: 'custom_cell', label: 'Tabel / Halaman Kustom' },
];

function getItemUnitDetails(item: StocklistItem): StocklistUnitDetail[] {
  if (item.unitDetails && item.unitDetails.length > 0) {
    return item.unitDetails;
  }
  return [createDefaultUnitDetail(item.unit, item.hargaSatuan, item.code, item.unit, true)];
}

export const StocklistPage: React.FC<StocklistPageProps> = ({
  config,
  settings,
  entries,
  stockOpnameData,
  onChange,
  onNotify,
}) => {
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [draftCode, setDraftCode] = useState<string>('');
  const [draftName, setDraftName] = useState<string>('');
  const [draftCategory, setDraftCategory] = useState<StockOpnameCategory>('CUP & KEMASAN');
  const [draftUnit, setDraftUnit] = useState<string>(() =>
    (config.units[0] ?? 'PCS').toUpperCase()
  );
  const [formError, setFormError] = useState<string>('');

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | StockOpnameCategory>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [showMasterInfoHint, setShowMasterInfoHint] = useState<boolean>(false);

  const selectedItem = useMemo(
    () => (selectedItemId ? config.items.find((it) => it.id === selectedItemId) ?? null : null),
    [config.items, selectedItemId]
  );

  const activeDraftUnit = (draftUnit.trim() || config.units[0] || 'PCS').toUpperCase();

  const openAddModal = () => {
    setDraftCode('');
    setDraftName('');
    setDraftCategory('CUP & KEMASAN');
    setDraftUnit((config.units[0] ?? 'PCS').toUpperCase());
    setFormError('');
    setShowAddModal(true);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draftName.trim();
    if (!name) {
      setFormError('Nama barang wajib diisi.');
      return;
    }

    const prefix =
      draftCategory === 'YOGURT'
        ? 'YOG'
        : draftCategory === 'CUP & KEMASAN'
          ? 'CUP'
          : draftCategory === 'TOPPING & BAHAN'
            ? 'BHN'
            : 'BRG';
    const code =
      draftCode.trim().toUpperCase() ||
      generateNextItemCode(
        prefix,
        config.items.map((it) => it.code)
      );

    const nextUnits = config.units.includes(activeDraftUnit)
      ? config.units
      : [...config.units, activeDraftUnit];

    const newItem: StocklistItem = {
      id: generateId('sl'),
      code,
      name,
      category: draftCategory,
      subCategory: draftCategory,
      bomName: '',
      requestable: true,
      purchasable: true,
      saleable: true,
      vat: true,
      luxuryItem: false,
      receiptTolerancePct: 0,
      refTaxCode: '',
      unit: activeDraftUnit,
      stokSaatIni: '',
      hargaSatuan: 0,
      note: '',
      unitDetails: [createDefaultUnitDetail(activeDraftUnit, 0, code, activeDraftUnit, true)],
      rules: [],
    };

    onChange({
      units: nextUnits,
      items: [newItem, ...config.items],
    });
    setDraftCode('');
    setDraftName('');
    setFormError('');
    setShowAddModal(false);
    setSelectedItemId(newItem.id);
    onNotify(`Barang "${name}" (${code}) ditambahkan ke Stocklist.`);
  };

  const handleUpdateItem = (itemId: string, patch: Partial<StocklistItem>) => {
    const normalizedPatch: Partial<StocklistItem> = {
      ...patch,
      ...(patch.code !== undefined ? { code: patch.code.toUpperCase() } : {}),
      ...(patch.unit !== undefined ? { unit: patch.unit.toUpperCase() } : {}),
      ...(patch.subCategory !== undefined
        ? { subCategory: patch.subCategory.toUpperCase() }
        : {}),
    };
    onChange({
      ...config,
      items: config.items.map((it) => {
        if (it.id !== itemId) return it;
        const next: StocklistItem = { ...it, ...normalizedPatch };
        if (normalizedPatch.unit !== undefined || normalizedPatch.hargaSatuan !== undefined) {
          const currentDetails = getItemUnitDetails(it);
          const stockIdx = currentDetails.findIndex((u) => u.defaultStock);
          const targetIdx = stockIdx >= 0 ? stockIdx : 0;
          next.unitDetails = currentDetails.map((ud, idx) => {
            if (idx !== targetIdx) return ud;
            return {
              ...ud,
              unit: normalizedPatch.unit ?? ud.unit,
              basePrice: normalizedPatch.hargaSatuan ?? ud.basePrice,
            };
          });
        }
        return next;
      }),
    });
  };

  const handleAddUnitDetailRow = (item: StocklistItem) => {
    const existing = getItemUnitDetails(item);
    const baseRow = existing.find((u) => u.defaultBase) ?? existing[0];
    const baseUnit = (baseRow?.unit || item.unit).toUpperCase();
    const newRow = createDefaultUnitDetail('', 0, item.code, baseUnit, false);
    newRow.unit = '';
    onChange({
      ...config,
      items: config.items.map((it) =>
        it.id === item.id ? { ...it, unitDetails: [...existing, newRow] } : it
      ),
    });
  };

  const handleUpdateUnitDetailRow = (
    item: StocklistItem,
    rowId: string,
    patch: Partial<StocklistUnitDetail>
  ) => {
    const normalizedPatch: Partial<StocklistUnitDetail> = {
      ...patch,
      ...(patch.unit !== undefined ? { unit: patch.unit.toUpperCase() } : {}),
    };
    const existing = getItemUnitDetails(item);
    const nextDetails = existing.map((row) =>
      row.id === rowId ? { ...row, ...normalizedPatch } : row
    );
    const primaryRow = nextDetails.find((r) => r.defaultStock) ?? nextDetails[0];
    const trimmedPrimaryUnit = (primaryRow?.unit.trim() || '').toUpperCase();
    const nextUnits =
      trimmedPrimaryUnit && !config.units.includes(trimmedPrimaryUnit)
        ? [...config.units, trimmedPrimaryUnit]
        : config.units;

    onChange({
      units: nextUnits,
      items: config.items.map((it) =>
        it.id === item.id
          ? {
              ...it,
              unitDetails: nextDetails,
              unit: trimmedPrimaryUnit || it.unit,
            }
          : it
      ),
    });
  };

  const handleDeleteUnitDetailRow = (item: StocklistItem, rowId: string) => {
    const existing = getItemUnitDetails(item);
    if (existing.length <= 1) {
      onNotify('Minimal harus ada 1 baris satuan pada Product Detail.');
      return;
    }
    const filtered = existing.filter((r) => r.id !== rowId);
    const ensureStock = filtered.some((r) => r.defaultStock)
      ? filtered
      : filtered.map((r, i) => (i === 0 ? { ...r, defaultStock: true } : r));
    const stockRow = ensureStock.find((r) => r.defaultStock) ?? ensureStock[0];

    onChange({
      ...config,
      items: config.items.map((it) =>
        it.id === item.id
          ? {
              ...it,
              unitDetails: ensureStock,
              unit: stockRow?.unit || it.unit,
            }
          : it
      ),
    });
  };

  const handleDeleteItem = (itemId: string) => {
    onChange({
      ...config,
      items: config.items.filter((it) => it.id !== itemId),
    });
    if (selectedItemId === itemId) setSelectedItemId(null);
  };

  const handleAddRule = (itemId: string) => {
    const firstCustomId = settings.customTables[0]?.id;
    const rule = createDefaultMovementRule('cup', 'out', firstCustomId);
    onChange({
      ...config,
      items: config.items.map((it) =>
        it.id === itemId ? { ...it, rules: [...it.rules, rule] } : it
      ),
    });
  };

  const handleUpdateRule = (
    itemId: string,
    ruleId: string,
    patch: Partial<StocklistMovementRule>
  ) => {
    onChange({
      ...config,
      items: config.items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              rules: it.rules.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)),
            }
          : it
      ),
    });
  };

  const handleChangeRuleKind = (
    itemId: string,
    ruleId: string,
    nextKind: StocklistRuleSourceKind
  ) => {
    const firstCustomId = settings.customTables[0]?.id;
    onChange({
      ...config,
      items: config.items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              rules: it.rules.map((r) => {
                if (r.id !== ruleId) return r;
                const fresh = createDefaultMovementRule(nextKind, r.direction, firstCustomId);
                return { ...fresh, id: r.id, qtyPerUnit: r.qtyPerUnit };
              }),
            }
          : it
      ),
    });
  };

  const handleDeleteRule = (itemId: string, ruleId: string) => {
    onChange({
      ...config,
      items: config.items.map((it) =>
        it.id === itemId
          ? { ...it, rules: it.rules.filter((r) => r.id !== ruleId) }
          : it
      ),
    });
  };

  const handleImportStarters = () => {
    const starters = createStarterStocklistFromSettings(settings, config.items);
    if (starters.length === 0) {
      onNotify('Semua produk & yogurt dari Pengaturan sudah ada di Stocklist.');
      return;
    }
    onChange({
      ...config,
      items: [...config.items, ...starters],
    });
    onNotify(`${starters.length} barang baru ditambahkan dari Pengaturan produk & yogurt.`);
  };

  const handleExportCsv = () => {
    if (config.items.length === 0) return;
    exportStocklistToCsv(config.items, settings);
    onNotify(`Berhasil mengunduh stocklist-barang.csv (${config.items.length} barang).`);
  };

  const availableRuleKinds = RULE_SOURCE_OPTIONS.filter(
    (opt) => opt.value !== 'custom_cell' || settings.customTables.length > 0
  );

  const getRuleKindLabel = (kind: StocklistRuleSourceKind, fallback: string): string => {
    switch (kind) {
      case 'cup':
        return getTableName(settings, 'cups');
      case 'additional':
        return getTableName(settings, 'additional');
      case 'smoothies_collagen':
        return getTableName(settings, 'smoothies_collagen');
      case 'yogulato100':
        return `${getTableName(settings, 'yogulato')} (${settings.extraMenu.yogulato100Header})`;
      case 'yogulato330':
        return `${getTableName(settings, 'yogulato')} (${settings.extraMenu.yogulato330Header})`;
      case 'stock_cell':
        return getTableName(settings, 'gramasi_stock');
      case 'gramasi_cell':
        return getTableName(settings, 'gramasi_upper');
      default:
        return fallback;
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return config.items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q) {
        const hay = `${item.code} ${item.name} ${item.category} ${item.subCategory ?? ''} ${item.unit} ${item.note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [config.items, searchQuery, categoryFilter]);

  const linkedCount = useMemo(
    () => config.items.filter((it) => it.rules.length > 0).length,
    [config.items]
  );

  const remainingMap = useMemo(
    () => computeStocklistRemainingMap(config.items, stockOpnameData, entries, settings),
    [config.items, stockOpnameData, entries, settings]
  );

  const currentStockFilledCount = useMemo(
    () =>
      config.items.filter((it) => {
        const val = (it.stokSaatIni ?? '').trim();
        return val !== '' && val !== '-';
      }).length,
    [config.items]
  );

  const renderRulesEditor = (item: StocklistItem) => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-900">
            Aturan Stok Otomatis untuk {item.name || item.code} ({item.unit})
          </p>
          <p className="text-[11px] text-slate-500">
            Pilih menu atau tabel Input Sales mana saja yang mengurangi (Keluar) atau menambah
            (Masuk) stok barang ini. Bisa lebih dari 1 sumber.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleAddRule(item.id)}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Tambah Sumber Input Sales
        </button>
      </div>

      {item.rules.length === 0 ? (
        <div className="p-3 bg-white border border-dashed border-slate-300 rounded-lg text-xs text-slate-500 text-center">
          Belum ada sumber Input Sales yang terhubung. Klik{' '}
          <strong>Tambah Sumber Input Sales</strong> agar stok sistem barang ini otomatis
          bertambah/berkurang saat Input Sales.
        </div>
      ) : (
        <div className="space-y-2">
          {item.rules.map((rule) => {
            const selectedCustomTable =
              rule.kind === 'custom_cell'
                ? settings.customTables.find((t) => t.id === rule.tableId) ??
                  settings.customTables[0]
                : undefined;

            return (
              <div
                key={rule.id}
                className="p-2.5 bg-white border border-slate-200 rounded-lg flex flex-wrap items-center gap-2"
              >
                {/* Direction: Keluar (-) / Masuk (+) */}
                <select
                  aria-label="Arah pergerakan stok"
                  value={rule.direction}
                  onChange={(e) =>
                    handleUpdateRule(item.id, rule.id, {
                      direction: e.target.value as StocklistMovementDirection,
                    })
                  }
                  className={`h-8 px-2 text-xs font-semibold rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                    rule.direction === 'in'
                      ? 'bg-teal-50 border-teal-300 text-teal-800'
                      : 'bg-red-50 border-red-300 text-red-700'
                  }`}
                >
                  <option value="out">− Keluar (Pemakaian)</option>
                  <option value="in">+ Masuk (Restock)</option>
                </select>

                {/* Source Kind */}
                <select
                  aria-label="Sumber tabel input sales"
                  value={rule.kind}
                  onChange={(e) =>
                    handleChangeRuleKind(
                      item.id,
                      rule.id,
                      e.target.value as StocklistRuleSourceKind
                    )
                  }
                  className={`${selectMiniClass} min-w-[160px]`}
                >
                  {availableRuleKinds.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {getRuleKindLabel(opt.value, opt.label)}
                    </option>
                  ))}
                </select>

                {/* CUPS */}
                {rule.kind === 'cup' && (
                  <>
                    <select
                      aria-label="Pilih produk CUPS"
                      value={rule.rowKey || '__all__'}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          rowKey: e.target.value,
                        })
                      }
                      className={`${selectMiniClass} min-w-[130px]`}
                    >
                      <option value="__all__">Semua {getTableName(settings, 'cups')}</option>
                      {settings.cups.rowList.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Pilih kolom CUPS"
                      value={rule.column || 'all'}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          column: e.target.value,
                        })
                      }
                      className={selectMiniClass}
                    >
                      <option value="all">Semua Kolom</option>
                      {CUP_COLUMNS.map((c) => (
                        <option key={c.key} value={c.key}>
                          {settings.cups.columns[c.key] || c.label}
                        </option>
                      ))}
                    </select>
                  </>
                )}

                {/* ADDITIONAL */}
                {rule.kind === 'additional' && (
                  <select
                    aria-label="Pilih produk Additional"
                    value={rule.rowKey || '__all__'}
                    onChange={(e) =>
                      handleUpdateRule(item.id, rule.id, {
                        rowKey: e.target.value,
                        column: 'black',
                      })
                    }
                    className={`${selectMiniClass} min-w-[150px]`}
                  >
                    <option value="__all__">Semua {getTableName(settings, 'additional')}</option>
                    {settings.additional.rows.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                )}

                {/* SMOOTHIES & COLLAGEN */}
                {rule.kind === 'smoothies_collagen' && (
                  <>
                    <select
                      aria-label="Pilih menu Smoothies & Collagen"
                      value={rule.rowIndex ?? -1}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          rowIndex: Number(e.target.value),
                        })
                      }
                      className={`${selectMiniClass} min-w-[150px]`}
                    >
                      <option value={-1}>
                        Semua {settings.extraMenu.smoothiesCollagenHeader}
                      </option>
                      {settings.extraMenu.smoothiesCollagenRows.map((r, idx) => (
                        <option key={idx} value={idx}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Pilih kolom Smoothies & Collagen"
                      value={rule.column || 'all'}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          column: e.target.value,
                        })
                      }
                      className={selectMiniClass}
                    >
                      <option value="all">Semua Kolom</option>
                      <option value="normal">
                        {settings.extraMenu.smoothiesCollagenNormalHeader}
                      </option>
                      <option value="goGrabfood">
                        {settings.extraMenu.smoothiesCollagenFoodHeader}
                      </option>
                    </select>
                  </>
                )}

                {/* YOGULATO */}
                {(rule.kind === 'yogulato100' || rule.kind === 'yogulato330') && (
                  <>
                    <select
                      aria-label="Pilih menu Yogulato"
                      value={rule.rowIndex ?? -1}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          rowIndex: Number(e.target.value),
                        })
                      }
                      className={`${selectMiniClass} min-w-[140px]`}
                    >
                      <option value={-1}>Semua Menu</option>
                      {settings.extraMenu.yogulatoRows.map((label, idx) => (
                        <option key={idx} value={idx}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Pilih kolom Yogulato"
                      value={rule.column || 'all'}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          column: e.target.value,
                        })
                      }
                      className={selectMiniClass}
                    >
                      <option value="all">Semua Kolom</option>
                      <option value="normal">{settings.extraMenu.yogulatoNormalHeader}</option>
                      <option value="gofood">{settings.extraMenu.yogulatoGofoodHeader}</option>
                      <option value="grabfood">{settings.extraMenu.yogulatoGrabfoodHeader}</option>
                    </select>
                  </>
                )}

                {/* STOK YOGURT */}
                {rule.kind === 'stock_cell' && (
                  <>
                    <select
                      aria-label="Baris Stok Yogurt"
                      value={rule.rowKey || 'black'}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          rowKey: e.target.value,
                        })
                      }
                      className={selectMiniClass}
                    >
                      <option value="__all__">Semua Baris</option>
                      {GRAMASI_ROWS.map((r) => (
                        <option key={r.key} value={r.key}>
                          {settings.gramasi.rows[r.key as GramasiRowKey] || r.key.toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Kolom Stok Yogurt"
                      value={rule.column || 'terpakai_waste'}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          column: e.target.value,
                        })
                      }
                      className={selectMiniClass}
                    >
                      <option value="terpakai_waste">
                        {settings.gramasi.stockHeaders.terpakai} +{' '}
                        {settings.gramasi.stockHeaders.waste}
                      </option>
                      <option value="masuk">{settings.gramasi.stockHeaders.masuk}</option>
                      <option value="terpakai">{settings.gramasi.stockHeaders.terpakai}</option>
                      <option value="waste">{settings.gramasi.stockHeaders.waste}</option>
                      <option value="gramasi">{settings.gramasi.stockHeaders.gramasi}</option>
                    </select>
                  </>
                )}

                {/* GRAMASI UPPER */}
                {rule.kind === 'gramasi_cell' && (
                  <>
                    <select
                      aria-label="Baris Gramasi"
                      value={rule.rowKey || 'black'}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          rowKey: e.target.value,
                        })
                      }
                      className={selectMiniClass}
                    >
                      <option value="__all__">Semua Baris</option>
                      {GRAMASI_ROWS.map((r) => (
                        <option key={r.key} value={r.key}>
                          {settings.gramasi.rows[r.key as GramasiRowKey] || r.key.toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Kolom Gramasi"
                      value={rule.column || 'botol'}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          column: e.target.value,
                        })
                      }
                      className={selectMiniClass}
                    >
                      <option value="gramasi">{settings.gramasi.upperHeaders.gramasi}</option>
                      <option value="botol">{settings.gramasi.upperHeaders.botol}</option>
                      <option value="waste">{settings.gramasi.upperHeaders.waste}</option>
                      <option value="rerun">{settings.gramasi.upperHeaders.rerun}</option>
                    </select>
                  </>
                )}

                {/* CUSTOM TABLE / PAGE */}
                {rule.kind === 'custom_cell' && selectedCustomTable && (
                  <>
                    <select
                      aria-label="Pilih tabel kustom"
                      value={selectedCustomTable.id}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          tableId: e.target.value,
                          rowKey: '__all__',
                          column: 'all',
                        })
                      }
                      className={`${selectMiniClass} max-w-[160px]`}
                    >
                      {settings.customTables.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Pilih baris tabel kustom"
                      value={rule.rowKey || '__all__'}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          rowKey: e.target.value,
                        })
                      }
                      className={`${selectMiniClass} max-w-[140px]`}
                    >
                      <option value="__all__">Semua Baris</option>
                      {selectedCustomTable.rows.map((r, rIdx) => (
                        <option key={r.id} value={r.id}>
                          {r.label || `Item ${rIdx + 1}`}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Pilih kolom tabel kustom"
                      value={rule.column || 'all'}
                      onChange={(e) =>
                        handleUpdateRule(item.id, rule.id, {
                          column: e.target.value,
                        })
                      }
                      className={selectMiniClass}
                    >
                      <option value="all">Semua Kolom</option>
                      {selectedCustomTable.columns.map((c, cIdx) => (
                        <option key={cIdx} value={String(cIdx)}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </>
                )}

                {/* Qty per unit */}
                <div className="inline-flex items-center gap-1">
                  <span className="text-[11px] text-slate-500">×</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    aria-label="Jumlah pemakaian per unit"
                    value={rule.qtyPerUnit}
                    onChange={(e) =>
                      handleUpdateRule(item.id, rule.id, {
                        qtyPerUnit: parseNonNegNumber(e.target.value),
                      })
                    }
                    className="w-16 h-8 px-2 text-xs text-right font-mono tabular-nums bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                  />
                  <span className="text-[11px] text-slate-500">{item.unit}</span>
                </div>

                <span className="text-[11px] text-slate-400 truncate max-w-[260px]">
                  {describeStocklistRule(rule, settings)}
                </span>

                <button
                  type="button"
                  onClick={() => handleDeleteRule(item.id, rule.id)}
                  aria-label="Hapus aturan"
                  className="ml-auto w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // =========================================================================
  // DETAIL BARANG (VIEW PRODUCT) SCREEN
  // =========================================================================
  if (selectedItem) {
    const unitDetails = getItemUnitDetails(selectedItem);

    return (
      <div className="space-y-5">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedItemId(null);
              setShowMasterInfoHint(false);
            }}
            className="h-9 px-3.5 inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Kembali ke Daftar Stocklist
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMasterInfoHint((v) => !v)}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md transition-colors cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
              Master Information
            </button>
            <button
              type="button"
              onClick={() => handleDeleteItem(selectedItem.id)}
              className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Hapus Barang
            </button>
          </div>
        </div>

        {/* Main View Product Card */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
            <div>
              <h1 className="text-lg sm:text-xl font-semibold text-slate-900">
                Detail Barang : {selectedItem.name || selectedItem.code || 'Tanpa Nama'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Perubahan otomatis tersimpan ke Stocklist.
              </p>
            </div>
            {selectedItem.code && (
              <span className="px-2.5 py-1 text-xs font-mono font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-md">
                {selectedItem.code}
              </span>
            )}
          </div>

          {showMasterInfoHint && (
            <div className="mx-5 mt-4 p-3 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900 flex items-start justify-between gap-3">
              <p>
                <strong>Master Information:</strong> Atur informasi utama produk (Kategori, Sub
                Kategori, Nama Barang, Kode Barang) serta satuan dan faktor konversi di tabel{' '}
                <strong>Product Detail</strong> di bawah.
              </p>
              <button
                type="button"
                onClick={() => setShowMasterInfoHint(false)}
                aria-label="Tutup informasi"
                className="text-sky-700 hover:text-sky-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Master Product Fields Grid */}
          <div className="p-5 space-y-4">
            {/* Row 1: Category & Sub Category */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="vp-category"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  id="vp-category"
                  value={selectedItem.category}
                  onChange={(e) =>
                    handleUpdateItem(selectedItem.id, {
                      category: e.target.value as StockOpnameCategory,
                    })
                  }
                  className={`${detailFieldClass} uppercase`}
                >
                  {STOCK_OPNAME_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="vp-subcategory"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Sub Category <span className="text-red-500">*</span>
                </label>
                <input
                  id="vp-subcategory"
                  type="text"
                  maxLength={80}
                  value={selectedItem.subCategory ?? selectedItem.category}
                  onChange={(e) =>
                    handleUpdateItem(selectedItem.id, {
                      subCategory: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="MIS. CUP & KEMASAN / PRODUCT IN PROCESS"
                  className={`${detailFieldClass} uppercase`}
                />
              </div>
            </div>

            {/* Row 2: Product Name & Product Code */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="vp-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Product Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="vp-name"
                  type="text"
                  maxLength={100}
                  value={selectedItem.name}
                  onChange={(e) => handleUpdateItem(selectedItem.id, { name: e.target.value })}
                  placeholder="Nama barang"
                  className={detailFieldClass}
                />
              </div>

              <div>
                <label
                  htmlFor="vp-code"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Product Code
                </label>
                <input
                  id="vp-code"
                  type="text"
                  maxLength={32}
                  value={selectedItem.code}
                  onChange={(e) =>
                    handleUpdateItem(selectedItem.id, {
                      code: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="mis. CUP-01"
                  className={`${detailFieldClass} font-mono uppercase`}
                />
              </div>
            </div>

            {/* Product Detail (Unit & Conversion Factor Table) */}
            <div className="mt-4 border border-slate-200 rounded-lg overflow-hidden bg-white">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Product Detail</h2>
                <button
                  type="button"
                  onClick={() => handleAddUnitDetailRow(selectedItem)}
                  className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Tambah Satuan
                </button>
              </div>

              <div className="p-4 overflow-x-auto">
                <table className="w-full text-xs border-collapse border border-slate-200">
                  <thead>
                    <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                      <th className="py-2.5 px-3 text-left font-semibold border-r border-slate-200 w-56">
                        Unit
                      </th>
                      <th className="py-2.5 px-3 text-right font-semibold border-r border-slate-200 w-44">
                        Conversion Factor
                      </th>
                      <th className="py-2.5 px-2 text-center font-semibold w-14">
                        <span className="sr-only">Hapus</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {unitDetails.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="p-2 border-r border-slate-200">
                          <input
                            type="text"
                            maxLength={24}
                            aria-label="Unit"
                            value={row.unit}
                            placeholder="MIS. PCS, GRAM, BOTOL"
                            onChange={(e) =>
                              handleUpdateUnitDetailRow(selectedItem, row.id, {
                                unit: e.target.value.toUpperCase(),
                              })
                            }
                            className={`${cellInputClass} uppercase`}
                          />
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <input
                            type="number"
                            min="0.0001"
                            step="any"
                            aria-label="Conversion Factor"
                            value={row.conversionFactor}
                            onChange={(e) =>
                              handleUpdateUnitDetailRow(selectedItem, row.id, {
                                conversionFactor: Math.max(
                                  0.0001,
                                  parseNonNegNumber(e.target.value) || 1
                                ),
                              })
                            }
                            className={`${cellInputClass} text-right font-mono tabular-nums`}
                          />
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            disabled={unitDetails.length <= 1}
                            onClick={() => handleDeleteUnitDetailRow(selectedItem, row.id)}
                            aria-label={`Hapus baris satuan ${row.unit}`}
                            className="w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Input Sales Movement Rules inside View Product */}
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          {renderRulesEditor(selectedItem)}
        </section>
      </div>
    );
  }

  // =========================================================================
  // MAIN STOCKLIST LIST VIEW
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Stocklist Barang
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Klik barang untuk melihat detail, mengatur satuan &amp; konversi, serta menghubungkan
            pemakaian/stok masuk dari Input Sales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={openAddModal}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Tambah Barang
          </button>
          <button
            type="button"
            onClick={handleImportStarters}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Isi dari Produk &amp; Yogurt
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={config.items.length === 0}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            CSV
          </button>
        </div>
      </div>

      {/* KPI strip */}
      <section
        aria-label="Ringkasan stocklist"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total Barang Terdaftar</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {config.items.length}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Stok Saat Ini Diisi</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {currentStockFilledCount}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">
              dari {config.items.length} barang
            </span>
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Terhubung ke Input Sales</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-teal-800">
            {linkedCount}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">
              dari {config.items.length} barang
            </span>
          </p>
        </div>
      </section>

      {/* Daftar Barang */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        {/* Search & Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari barang stocklist"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode / nama barang..."
                className="h-9 pl-8 pr-3 w-56 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              />
            </div>

            <select
              aria-label="Filter kategori stocklist"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | StockOpnameCategory)
              }
              className="h-9 px-2.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <option value="all">Semua Kategori</option>
              {STOCK_OPNAME_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <p className="text-xs text-slate-500">
            Klik baris barang untuk membuka Detail. Selisih dihitung dari Stok Saat Ini − Sisa Stok.
          </p>
        </div>

        {/* Table */}
        {config.items.length === 0 ? (
          <div className="py-10 px-4 border border-dashed border-slate-300 rounded-xl text-center space-y-3">
            <p className="text-sm font-semibold text-slate-800">
              Belum ada barang di Stocklist
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Klik <strong>Tambah Barang</strong> di kanan atas atau isi daftar awal otomatis dari
              CUPS, Additional, dan Stok Yogurt.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={openAddModal}
                className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Tambah Barang
              </button>
              <button
                type="button"
                onClick={handleImportStarters}
                className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Isi dari Produk &amp; Yogurt
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full min-w-[840px] text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="py-2.5 px-3 text-left font-semibold w-36">Kode Barang</th>
                  <th className="py-2.5 px-3 text-left font-semibold min-w-[200px]">
                    Nama Barang
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold w-40">Kategori</th>
                  <th className="py-2.5 px-3 text-left font-semibold w-28">Satuan</th>
                  <th className="py-2.5 px-3 text-right font-semibold w-32">Sisa Stok</th>
                  <th className="py-2.5 px-3 text-right font-semibold w-32">Stok Saat Ini</th>
                  <th className="py-2.5 px-3 text-right font-semibold w-28">Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Tidak ada barang yang cocok dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const unitCount = getItemUnitDetails(item).length;
                    const stockInfo = remainingMap[item.id];
                    const sisaVal = stockInfo?.sisaStok ?? 0;
                    const trimmedCurrent = (item.stokSaatIni ?? '').trim();
                    const hasCurrent = trimmedCurrent !== '' && trimmedCurrent !== '-';
                    const currentNum = hasCurrent ? parseDecimal(trimmedCurrent, 0) : null;
                    const selisihVal =
                      currentNum !== null
                        ? Math.round((currentNum - sisaVal) * 100) / 100
                        : null;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedItemId(item.id)}
                        className="hover:bg-teal-50/40 transition-colors cursor-pointer group"
                      >
                        <td className="py-2.5 px-3 font-mono font-semibold text-teal-800 group-hover:underline uppercase">
                          {item.code || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900 group-hover:text-teal-800">
                          <div>{item.name || 'Tanpa Nama'}</div>
                          {item.subCategory && item.subCategory !== item.category && (
                            <div className="text-[11px] text-slate-400 uppercase">
                              {item.subCategory}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 uppercase">{item.category}</td>
                        <td className="py-2.5 px-3 text-slate-700 uppercase">
                          <span className="font-medium">{item.unit}</span>
                          {unitCount > 1 && (
                            <span className="ml-1 text-[10px] text-slate-400">
                              (+{unitCount - 1})
                            </span>
                          )}
                        </td>
                        <td
                          title={stockInfo?.tooltip}
                          className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold"
                        >
                          <span
                            className={
                              sisaVal < 0
                                ? 'text-red-600'
                                : sisaVal === 0
                                  ? 'text-slate-500'
                                  : 'text-slate-900'
                            }
                          >
                            {new Intl.NumberFormat('id-ID', {
                              maximumFractionDigits: 2,
                            }).format(sisaVal)}
                          </span>
                        </td>
                        <td
                          className="p-1.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`Stok saat ini ${item.name || item.code || 'barang'}`}
                            value={item.stokSaatIni ?? ''}
                            placeholder="0"
                            onChange={(e) =>
                              handleUpdateItem(item.id, {
                                stokSaatIni: sanitizeOptionalDecimal(e.target.value),
                              })
                            }
                            className={`${cellInputClass} w-28 ml-auto text-right font-mono tabular-nums`}
                          />
                        </td>
                        <td
                          title={
                            selisihVal !== null && currentNum !== null
                              ? `Stok Saat Ini (${new Intl.NumberFormat('id-ID', {
                                  maximumFractionDigits: 2,
                                }).format(currentNum)}) − Sisa Stok (${new Intl.NumberFormat(
                                  'id-ID',
                                  {
                                    maximumFractionDigits: 2,
                                  }
                                ).format(sisaVal)})`
                              : 'Isi Stok Saat Ini untuk menghitung selisih'
                          }
                          className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold"
                        >
                          {selisihVal === null ? (
                            <span className="text-slate-400 font-normal">—</span>
                          ) : (
                            <span
                              className={
                                selisihVal < 0
                                  ? 'text-red-600'
                                  : selisihVal > 0
                                    ? 'text-amber-700'
                                    : 'text-teal-700'
                              }
                            >
                              {selisihVal > 0 ? '+' : ''}
                              {new Intl.NumberFormat('id-ID', {
                                maximumFractionDigits: 2,
                              }).format(selisihVal)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Tambah Barang */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-stocklist-title"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 id="add-stocklist-title" className="text-base font-semibold text-slate-900">
                  Tambah Barang Stocklist
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kosongkan Kode Barang untuk membuat kode otomatis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup form tambah barang"
                className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddItem} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="modal-sl-code"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Kode Barang
                  </label>
                  <input
                    id="modal-sl-code"
                    type="text"
                    maxLength={24}
                    value={draftCode}
                    onChange={(e) => setDraftCode(e.target.value.toUpperCase())}
                    placeholder="mis. CUP-RCH"
                    className={`${inputClass} font-mono uppercase`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-sl-cat"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Kategori
                  </label>
                  <select
                    id="modal-sl-cat"
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as StockOpnameCategory)}
                    className={`${inputClass} uppercase`}
                  >
                    {STOCK_OPNAME_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="modal-sl-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Nama Barang <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="modal-sl-name"
                    type="text"
                    maxLength={80}
                    autoFocus
                    value={draftName}
                    onChange={(e) => {
                      setDraftName(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="mis. Cup Riche"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-sl-unit"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Satuan
                  </label>
                  <input
                    id="modal-sl-unit"
                    type="text"
                    maxLength={24}
                    value={draftUnit}
                    onChange={(e) => setDraftUnit(e.target.value.toUpperCase())}
                    placeholder="MIS. PCS, BOTOL, GRAM"
                    className={`${inputClass} uppercase`}
                  />
                </div>
              </div>

              {formError && <p className="text-xs font-medium text-red-600">{formError}</p>}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-9 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Simpan &amp; Buka Detail
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
