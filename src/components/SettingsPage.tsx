import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  GripVertical,
  Lock,
  Plus,
  RotateCcw,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { GRAMASI_ROWS, GramasiRowKey, GramasiRowMeta, SalesEntry } from '../types/sales';
import {
  AppSettings,
  ColumnSpan,
  CustomPageConfig,
  CustomTableConfig,
  CustomTableRowSetting,
  DynamicProductRowSetting,
  LayoutBandConfig,
  LayoutTableId,
  PaymentOptionSetting,
  ProductTone,
} from '../types/settings';
import { FormulaConfig, FormulaRule, makeCustomCellId } from '../types/formula';
import { generateId } from '../utils/salesStorage';
import {
  createDefaultExcelExportSettings,
  createDefaultMonitoringLabels,
  createDefaultPageLabels,
  createDefaultSalesBotolSettings,
  createDefaultSettings,
  getColSpanClass,
  getTableName,
  syncCupRowsRecord,
} from '../utils/settingsStorage';
import { createDefaultFormulaConfig, isFormulaCellActive } from '../utils/formulaStorage';
import { formatRuleExpression } from '../utils/formulaEngine';
import {
  addTableToLayout,
  dropTableOntoTable,
  moveTableDown,
  moveTableLeft,
  moveTableRight,
  moveTableUp,
  removeTableFromLayout,
  reorderArray,
  setTableColumnSpan,
} from '../utils/layoutHelpers';
import { createDefaultExcelFileNaming } from '../utils/excelFileName';

const loadCellFormulaModal = () =>
  import('./CellFormulaModal').then((m) => ({ default: m.CellFormulaModal }));
const loadMonitoringSettingsEditor = () =>
  import('./MonitoringSettingsEditor').then((m) => ({ default: m.MonitoringSettingsEditor }));
const loadSalesBotolSettingsEditor = () =>
  import('./SalesBotolSettingsEditor').then((m) => ({ default: m.SalesBotolSettingsEditor }));
const loadWasteRerunSettingsEditor = () =>
  import('./WasteRerunSettingsEditor').then((m) => ({ default: m.WasteRerunSettingsEditor }));
const loadPersentaseSettingsEditor = () =>
  import('./PersentaseSettingsEditor').then((m) => ({ default: m.PersentaseSettingsEditor }));
const loadDsaSettingsEditor = () =>
  import('./DsaSettingsEditor').then((m) => ({ default: m.DsaSettingsEditor }));
const loadExcelExportSettingsEditor = () =>
  import('./ExcelExportSettingsEditor').then((m) => ({ default: m.ExcelExportSettingsEditor }));
const loadExcelFileNamesEditor = () =>
  import('./ExcelFileNamesEditor').then((m) => ({ default: m.ExcelFileNamesEditor }));

const CellFormulaModal = lazy(loadCellFormulaModal);
const MonitoringSettingsEditor = lazy(loadMonitoringSettingsEditor);
const SalesBotolSettingsEditor = lazy(loadSalesBotolSettingsEditor);
const WasteRerunSettingsEditor = lazy(loadWasteRerunSettingsEditor);
const PersentaseSettingsEditor = lazy(loadPersentaseSettingsEditor);
const DsaSettingsEditor = lazy(loadDsaSettingsEditor);
const ExcelExportSettingsEditor = lazy(loadExcelExportSettingsEditor);
const ExcelFileNamesEditor = lazy(loadExcelFileNamesEditor);

interface SettingsPageProps {
  settings: AppSettings;
  formulas: FormulaConfig;
  entries: SalesEntry[];
  onSave: (nextSettings: AppSettings, nextFormulas: FormulaConfig) => void;
  onSaveFormulasImmediate?: (nextFormulas: FormulaConfig) => void;
}

const TONE_ORDER: ProductTone[] = ['neutral', 'magenta', 'green', 'red'];

const SPAN_OPTIONS: { value: ColumnSpan; label: string }[] = [
  { value: 3, label: '1/4' },
  { value: 4, label: '1/3' },
  { value: 5, label: '5/12' },
  { value: 6, label: '1/2' },
  { value: 7, label: '7/12' },
  { value: 8, label: '2/3' },
  { value: 12, label: 'Penuh' },
];

function sanitizeDecimal(raw: string): string {
  let cleaned = raw.replace(/,/g, '.').replace(/[^\d.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  return cleaned.slice(0, 10);
}

function nextTone(current?: ProductTone): ProductTone {
  const idx = TONE_ORDER.indexOf(current ?? 'neutral');
  return TONE_ORDER[(idx + 1) % TONE_ORDER.length];
}

function getToneCellClass(tone?: ProductTone): string {
  switch (tone) {
    case 'magenta':
      return 'bg-[#b332a4] text-white';
    case 'green':
      return 'bg-[#3ab016] text-slate-950 font-semibold';
    case 'red':
      return 'bg-[#ef0d0d] text-slate-950 font-semibold';
    default:
      return 'bg-[#b4b4b4] text-slate-950 font-medium';
  }
}

function getToneDotClass(tone?: ProductTone): string {
  switch (tone) {
    case 'magenta':
      return 'bg-[#b332a4] border-white/80';
    case 'green':
      return 'bg-[#3ab016] border-slate-900/40';
    case 'red':
      return 'bg-[#ef0d0d] border-slate-900/40';
    default:
      return 'bg-[#d4d4d4] border-slate-700/40';
  }
}

function getToneInputClass(tone?: ProductTone): string {
  return tone === 'magenta'
    ? 'placeholder:text-white/70 text-white'
    : 'placeholder:text-slate-700/60 text-slate-950';
}

function getYogurtLabelClass(tone: GramasiRowMeta['tone']): string {
  switch (tone) {
    case 'black':
      return 'bg-black text-white font-semibold';
    case 'white':
      return 'bg-white text-slate-950 font-semibold';
    default:
      return 'bg-[#b4b4b4] text-slate-950 font-medium';
  }
}

const inlineHeaderInput =
  'w-full h-7 px-1 text-center text-[11px] font-semibold tracking-wide bg-transparent border border-transparent hover:border-slate-900/25 focus:border-slate-900 focus:bg-white/60 focus:text-slate-950 rounded transition-colors focus-visible:outline-none';

const inlineHeaderLeftInput =
  'w-full h-7 px-1.5 text-left text-[11px] font-semibold tracking-wide bg-transparent border border-transparent hover:border-slate-900/25 focus:border-slate-900 focus:bg-white/60 focus:text-slate-950 rounded transition-colors focus-visible:outline-none';

const inlineRowInput =
  'w-full h-8 px-1.5 text-left text-[12px] sm:text-[13px] leading-tight bg-transparent border border-transparent hover:border-slate-900/20 focus:border-teal-700 focus:bg-white focus:text-slate-950 rounded transition-colors focus-visible:outline-none';

const inlineGramasiInput =
  'w-full h-8 px-1 text-center text-xs font-mono font-medium tabular-nums text-slate-950 placeholder:text-slate-500 bg-transparent hover:bg-white/60 focus:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700';

const rowActionBtn =
  'w-6 h-6 inline-flex items-center justify-center text-slate-600/80 hover:text-slate-950 hover:bg-white/60 rounded disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer';

const rowDeleteBtn =
  'w-6 h-6 inline-flex items-center justify-center text-slate-600/80 hover:text-red-700 hover:bg-red-50 rounded transition-colors cursor-pointer';

const addRowBtn =
  'w-full h-8 px-2.5 inline-flex items-center justify-center gap-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border-t border-slate-300 transition-colors cursor-pointer';

const toolbarBtn =
  'w-6 h-6 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors cursor-pointer';

type PaymentListKey = 'voucherOptions' | 'cardBankOptions' | 'cardFoodOptions';

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  formulas,
  entries,
  onSave,
  onSaveFormulasImmediate,
}) => {
  const [draft, setDraft] = useState<AppSettings>(() => settings);
  const [draftFormulas, setDraftFormulas] = useState<FormulaConfig>(() => formulas);
  const [activePageId, setActivePageId] = useState<string>('input');
  const [editingCell, setEditingCell] = useState<{
    cellId: string;
    title: string;
    isExtraPage: boolean;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [draggedTableId, setDraggedTableId] = useState<LayoutTableId | null>(null);
  const [dropTargetId, setDropTargetId] = useState<LayoutTableId | null>(null);
  const [confirmDeleteCustomId, setConfirmDeleteCustomId] = useState<string | null>(null);
  const [confirmDeletePageId, setConfirmDeletePageId] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    setDraftFormulas(formulas);
  }, [formulas]);

  useEffect(() => {
    if (
      activePageId !== 'input' &&
      activePageId !== 'monitoring' &&
      activePageId !== 'sales_botol' &&
      activePageId !== 'waste_rerun' &&
      activePageId !== 'persentase' &&
      activePageId !== 'dsa' &&
      activePageId !== 'excel_export' &&
      activePageId !== 'file_names' &&
      !draft.customPages.some((p) => p.id === activePageId)
    ) {
      setActivePageId('input');
    }
  }, [activePageId, draft.customPages]);

  // Gently prefetch settings sub-editors once SettingsPage is open.
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const prefetchEditors = () => {
      void loadMonitoringSettingsEditor();
      void loadSalesBotolSettingsEditor();
      void loadWasteRerunSettingsEditor();
      void loadPersentaseSettingsEditor();
      void loadDsaSettingsEditor();
      void loadExcelFileNamesEditor();
      void loadCellFormulaModal();
      void loadExcelExportSettingsEditor();
    };
    if (win.requestIdleCallback) {
      const idleId = win.requestIdleCallback(prefetchEditors, { timeout: 1000 });
      return () => {
        if (win.cancelIdleCallback) win.cancelIdleCallback(idleId);
      };
    }
    const timer = window.setTimeout(prefetchEditors, 250);
    return () => window.clearTimeout(timer);
  }, []);

  const isDirty = useMemo(
    () =>
      JSON.stringify(draft) !== JSON.stringify(settings) ||
      JSON.stringify(draftFormulas) !== JSON.stringify(formulas),
    [draft, settings, draftFormulas, formulas]
  );

  const isMonitoringTab = activePageId === 'monitoring';
  const isSalesBotolTab = activePageId === 'sales_botol';
  const isWasteRerunTab = activePageId === 'waste_rerun';
  const isPersentaseTab = activePageId === 'persentase';
  const isDsaTab = activePageId === 'dsa';
  const isExcelExportTab = activePageId === 'excel_export';
  const isFileNamesTab = activePageId === 'file_names';

  const activeCustomPage =
    activePageId === 'input' ||
    activePageId === 'monitoring' ||
    activePageId === 'sales_botol' ||
    activePageId === 'waste_rerun' ||
    activePageId === 'persentase' ||
    activePageId === 'dsa' ||
    activePageId === 'excel_export' ||
    activePageId === 'file_names'
      ? null
      : draft.customPages.find((p) => p.id === activePageId) ?? null;

  const activeLayout: LayoutBandConfig[] = activeCustomPage
    ? activeCustomPage.layout
    : draft.layout;

  const updateActiveLayout = (updater: (prev: LayoutBandConfig[]) => LayoutBandConfig[]) => {
    setDraft((prev) => {
      if (activePageId === 'input') {
        return { ...prev, layout: updater(prev.layout) };
      }
      return {
        ...prev,
        customPages: prev.customPages.map((p) =>
          p.id === activePageId ? { ...p, layout: updater(p.layout) } : p
        ),
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCupList = draft.cups.rowList.filter((r) => r.label.trim() !== '');
    const cleanedAdditionalRows = draft.additional.rows.filter((r) => r.label.trim() !== '');
    const syncedRows = syncCupRowsRecord(
      cleanedCupList,
      cleanedAdditionalRows,
      draft.cups.rows
    );
    const cleanedSmoothies = draft.extraMenu.smoothiesCollagenRows.filter(
      (r) => r.label.trim() !== ''
    );
    const cleanedYogulato = draft.extraMenu.yogulatoRows.filter((label) => label.trim() !== '');
    const cleanedPayments = {
      ...draft.payments,
      cardBankGroupLabel: draft.payments.cardBankGroupLabel.trim() || 'Bank & E-Wallet',
      cardFoodGroupLabel: draft.payments.cardFoodGroupLabel.trim() || 'Online Food',
      voucherOptions: draft.payments.voucherOptions.filter((o) => o.label.trim() !== ''),
      cardBankOptions: draft.payments.cardBankOptions.filter((o) => o.label.trim() !== ''),
      cardFoodOptions: draft.payments.cardFoodOptions.filter((o) => o.label.trim() !== ''),
    };
    const cleanedCustomTables: CustomTableConfig[] = draft.customTables.map((t) => ({
      ...t,
      title: t.title.trim() || 'TABEL BARU',
      gramasiHeader: (t.gramasiHeader ?? 'GR').trim() || 'GR',
      columns: t.columns.map((c, idx) => c.trim() || `KOL ${idx + 1}`),
      rows: t.rows.filter((r) => r.label.trim() !== ''),
    }));
    const cleanedCustomPages: CustomPageConfig[] = draft.customPages.map((p, idx) => ({
      ...p,
      title: p.title.trim() || `Halaman ${idx + 1}`,
    }));
    const defPageLabels = createDefaultPageLabels();
    const cleanedPageLabels = {
      settingsHeading: draft.pageLabels.settingsHeading.trim() || defPageLabels.settingsHeading,
      inputTabLabel: draft.pageLabels.inputTabLabel.trim() || defPageLabels.inputTabLabel,
      monitoringTabLabel:
        draft.pageLabels.monitoringTabLabel.trim() || defPageLabels.monitoringTabLabel,
      salesBotolTabLabel:
        draft.pageLabels.salesBotolTabLabel.trim() || defPageLabels.salesBotolTabLabel,
      wasteRerunTabLabel:
        draft.pageLabels.wasteRerunTabLabel.trim() || defPageLabels.wasteRerunTabLabel,
      persentaseTabLabel:
        draft.pageLabels.persentaseTabLabel.trim() || defPageLabels.persentaseTabLabel,
      dsaTabLabel: draft.pageLabels.dsaTabLabel.trim() || defPageLabels.dsaTabLabel,
      excelTabLabel: draft.pageLabels.excelTabLabel.trim() || defPageLabels.excelTabLabel,
      fileNamesTabLabel:
        draft.pageLabels.fileNamesTabLabel.trim() || defPageLabels.fileNamesTabLabel,
      formCardTitle: draft.pageLabels.formCardTitle.trim() || defPageLabels.formCardTitle,
      dateLabel: draft.pageLabels.dateLabel.trim() || defPageLabels.dateLabel,
      noteLabel: draft.pageLabels.noteLabel.trim() || defPageLabels.noteLabel,
    };
    const defMonLabels = createDefaultMonitoringLabels();
    const cleanedMonitoringLabels = {
      pageTitle: draft.monitoringLabels.pageTitle.trim() || defMonLabels.pageTitle,
      excelTitle: draft.monitoringLabels.excelTitle.trim() || defMonLabels.excelTitle,
      tabColumnHeader:
        draft.monitoringLabels.tabColumnHeader.trim() || defMonLabels.tabColumnHeader,
      colHeader: draft.monitoringLabels.colHeader.trim() || defMonLabels.colHeader,
      hariTglHeader: draft.monitoringLabels.hariTglHeader.trim() || defMonLabels.hariTglHeader,
      fxRowLabel: draft.monitoringLabels.fxRowLabel.trim() || defMonLabels.fxRowLabel,
      totalRowLabel: draft.monitoringLabels.totalRowLabel.trim() || defMonLabels.totalRowLabel,
      menuTitle: draft.monitoringLabels.menuTitle.trim() || defMonLabels.menuTitle,
      menuTotalLabel: draft.monitoringLabels.menuTotalLabel.trim() || defMonLabels.menuTotalLabel,
      smoothiesRowLabel:
        draft.monitoringLabels.smoothiesRowLabel.trim() || defMonLabels.smoothiesRowLabel,
      collagenRowLabel:
        draft.monitoringLabels.collagenRowLabel.trim() || defMonLabels.collagenRowLabel,
      bannerProduksi:
        draft.monitoringLabels.bannerProduksi.trim() || defMonLabels.bannerProduksi,
      bannerHasilJadi:
        draft.monitoringLabels.bannerHasilJadi.trim() || defMonLabels.bannerHasilJadi,
      bannerWajib1: draft.monitoringLabels.bannerWajib1.trim() || defMonLabels.bannerWajib1,
      bannerWajib2: draft.monitoringLabels.bannerWajib2.trim() || defMonLabels.bannerWajib2,
      bannerSelisih: draft.monitoringLabels.bannerSelisih.trim() || defMonLabels.bannerSelisih,
      bannerBahanBaku:
        draft.monitoringLabels.bannerBahanBaku.trim() || defMonLabels.bannerBahanBaku,
      bannerSatuanGr:
        draft.monitoringLabels.bannerSatuanGr.trim() || defMonLabels.bannerSatuanGr,
      variantBs: draft.monitoringLabels.variantBs.trim() || defMonLabels.variantBs,
      variantWz: draft.monitoringLabels.variantWz.trim() || defMonLabels.variantWz,
      variantOther: draft.monitoringLabels.variantOther.trim() || defMonLabels.variantOther,
      subBtl: draft.monitoringLabels.subBtl.trim() || defMonLabels.subBtl,
      subGram: draft.monitoringLabels.subGram.trim() || defMonLabels.subGram,
      subStock: draft.monitoringLabels.subStock.trim() || defMonLabels.subStock,
      subMasuk: draft.monitoringLabels.subMasuk.trim() || defMonLabels.subMasuk,
      subTerpakai: draft.monitoringLabels.subTerpakai.trim() || defMonLabels.subTerpakai,
      groups: {
        produksiBatch:
          draft.monitoringLabels.groups.produksiBatch.trim() || defMonLabels.groups.produksiBatch,
        transferInBtl:
          draft.monitoringLabels.groups.transferInBtl.trim() || defMonLabels.groups.transferInBtl,
        transferOutBtl:
          draft.monitoringLabels.groups.transferOutBtl.trim() || defMonLabels.groups.transferOutBtl,
        transferInGram:
          draft.monitoringLabels.groups.transferInGram.trim() || defMonLabels.groups.transferInGram,
        produksiFisik:
          draft.monitoringLabels.groups.produksiFisik.trim() || defMonLabels.groups.produksiFisik,
        perhitunganSistem:
          draft.monitoringLabels.groups.perhitunganSistem.trim() ||
          defMonLabels.groups.perhitunganSistem,
        penjualan: draft.monitoringLabels.groups.penjualan.trim() || defMonLabels.groups.penjualan,
        stockAktualBs:
          draft.monitoringLabels.groups.stockAktualBs.trim() || defMonLabels.groups.stockAktualBs,
        stockAktualWz:
          draft.monitoringLabels.groups.stockAktualWz.trim() || defMonLabels.groups.stockAktualWz,
        stockAktualOther:
          draft.monitoringLabels.groups.stockAktualOther.trim() ||
          defMonLabels.groups.stockAktualOther,
        totalStock:
          draft.monitoringLabels.groups.totalStock.trim() || defMonLabels.groups.totalStock,
        rerunQty: draft.monitoringLabels.groups.rerunQty.trim() || defMonLabels.groups.rerunQty,
        selisihPenjualan:
          draft.monitoringLabels.groups.selisihPenjualan.trim() ||
          defMonLabels.groups.selisihPenjualan,
        aktualVsSistemQty:
          draft.monitoringLabels.groups.aktualVsSistemQty.trim() ||
          defMonLabels.groups.aktualVsSistemQty,
        konversiBotol:
          draft.monitoringLabels.groups.konversiBotol.trim() || defMonLabels.groups.konversiBotol,
        aktualVsSistemPct:
          draft.monitoringLabels.groups.aktualVsSistemPct.trim() ||
          defMonLabels.groups.aktualVsSistemPct,
        totalVsUsage:
          draft.monitoringLabels.groups.totalVsUsage.trim() || defMonLabels.groups.totalVsUsage,
        variance: draft.monitoringLabels.groups.variance.trim() || defMonLabels.groups.variance,
      },
      rawMaterials: {
        bubuk_yogurt:
          draft.monitoringLabels.rawMaterials.bubuk_yogurt.trim() ||
          defMonLabels.rawMaterials.bubuk_yogurt,
        bubuk_stevia:
          draft.monitoringLabels.rawMaterials.bubuk_stevia.trim() ||
          defMonLabels.rawMaterials.bubuk_stevia,
        light_cream:
          draft.monitoringLabels.rawMaterials.light_cream.trim() ||
          defMonLabels.rawMaterials.light_cream,
        pasta_charcoal:
          draft.monitoringLabels.rawMaterials.pasta_charcoal.trim() ||
          defMonLabels.rawMaterials.pasta_charcoal,
        pasta_strawberry:
          draft.monitoringLabels.rawMaterials.pasta_strawberry.trim() ||
          defMonLabels.rawMaterials.pasta_strawberry,
        susu_fresh_milk:
          draft.monitoringLabels.rawMaterials.susu_fresh_milk.trim() ||
          defMonLabels.rawMaterials.susu_fresh_milk,
        air_galon:
          draft.monitoringLabels.rawMaterials.air_galon.trim() ||
          defMonLabels.rawMaterials.air_galon,
      },
    };

    const defEx = createDefaultExcelExportSettings();
    const curEx = draft.excelExport ?? defEx;
    const cleanedExcelExport = {
      monitoring: {
        ...curEx.monitoring,
        sheetName: curEx.monitoring.sheetName.trim() || defEx.monitoring.sheetName,
        fileNamePrefix: curEx.monitoring.fileNamePrefix.trim() || defEx.monitoring.fileNamePrefix,
        titleText: curEx.monitoring.titleText.trim() || defEx.monitoring.titleText,
        bulanPrefix: curEx.monitoring.bulanPrefix.trim() || defEx.monitoring.bulanPrefix,
        storePrefix: curEx.monitoring.storePrefix.trim() || defEx.monitoring.storePrefix,
        hariTglHeader: curEx.monitoring.hariTglHeader.trim() || defEx.monitoring.hariTglHeader,
        totalRowLabel: curEx.monitoring.totalRowLabel.trim() || defEx.monitoring.totalRowLabel,
        menuTitle: curEx.monitoring.menuTitle.trim() || defEx.monitoring.menuTitle,
        menuTotalLabel: curEx.monitoring.menuTotalLabel.trim() || defEx.monitoring.menuTotalLabel,
        smoothiesRowLabel:
          curEx.monitoring.smoothiesRowLabel.trim() || defEx.monitoring.smoothiesRowLabel,
        collagenRowLabel:
          curEx.monitoring.collagenRowLabel.trim() || defEx.monitoring.collagenRowLabel,
      },
      wasteRerun: {
        ...curEx.wasteRerun,
        sheetName: curEx.wasteRerun.sheetName.trim() || defEx.wasteRerun.sheetName,
        fileNamePrefix: curEx.wasteRerun.fileNamePrefix.trim() || defEx.wasteRerun.fileNamePrefix,
        outletPrefix: curEx.wasteRerun.outletPrefix.trim() || defEx.wasteRerun.outletPrefix,
        periodPrefix: curEx.wasteRerun.periodPrefix.trim() || defEx.wasteRerun.periodPrefix,
        tglHeader: curEx.wasteRerun.tglHeader.trim() || defEx.wasteRerun.tglHeader,
        hariHeader: curEx.wasteRerun.hariHeader.trim() || defEx.wasteRerun.hariHeader,
        leftTitle: curEx.wasteRerun.leftTitle.trim() || defEx.wasteRerun.leftTitle,
        rightTitle: curEx.wasteRerun.rightTitle.trim() || defEx.wasteRerun.rightTitle,
        blackHeader: curEx.wasteRerun.blackHeader.trim() || defEx.wasteRerun.blackHeader,
        whiteHeader: curEx.wasteRerun.whiteHeader.trim() || defEx.wasteRerun.whiteHeader,
        extraHeader: curEx.wasteRerun.extraHeader.trim() || defEx.wasteRerun.extraHeader,
        weekLabel: curEx.wasteRerun.weekLabel.trim() || defEx.wasteRerun.weekLabel,
        totalLabel: curEx.wasteRerun.totalLabel.trim() || defEx.wasteRerun.totalLabel,
      },
      persentase: {
        ...curEx.persentase,
        sheetName: curEx.persentase.sheetName.trim() || defEx.persentase.sheetName,
        formulaSheetName:
          curEx.persentase.formulaSheetName.trim() || defEx.persentase.formulaSheetName,
        fileNamePrefix: curEx.persentase.fileNamePrefix.trim() || defEx.persentase.fileNamePrefix,
        periodPrefix: curEx.persentase.periodPrefix.trim() || defEx.persentase.periodPrefix,
        currentMonthHeader:
          curEx.persentase.currentMonthHeader.trim() || defEx.persentase.currentMonthHeader,
        prevMonthHeader:
          curEx.persentase.prevMonthHeader.trim() || defEx.persentase.prevMonthHeader,
        pctHeader: curEx.persentase.pctHeader.trim() || defEx.persentase.pctHeader,
        tanggalLabel: curEx.persentase.tanggalLabel.trim() || defEx.persentase.tanggalLabel,
        salesLabel: curEx.persentase.salesLabel.trim() || defEx.persentase.salesLabel,
        tktLabel: curEx.persentase.tktLabel.trim() || defEx.persentase.tktLabel,
        aptLabel: curEx.persentase.aptLabel.trim() || defEx.persentase.aptLabel,
        regLabel: curEx.persentase.regLabel.trim() || defEx.persentase.regLabel,
        largeLabel: curEx.persentase.largeLabel.trim() || defEx.persentase.largeLabel,
      },
      dsa: {
        ...curEx.dsa,
        sheet1Name: curEx.dsa.sheet1Name.trim() || defEx.dsa.sheet1Name,
        sheet2Name: curEx.dsa.sheet2Name.trim() || defEx.dsa.sheet2Name,
        sheet3Name: curEx.dsa.sheet3Name.trim() || defEx.dsa.sheet3Name,
        fileNamePrefix: curEx.dsa.fileNamePrefix.trim() || defEx.dsa.fileNamePrefix,
        titleSheet1: curEx.dsa.titleSheet1.trim() || defEx.dsa.titleSheet1,
        titleSheet3: curEx.dsa.titleSheet3.trim() || defEx.dsa.titleSheet3,
      },
      fileNaming: curEx.fileNaming ?? createDefaultExcelFileNaming(),
    };

    const cleanedOutletName = (draft.outletName || draft.salesBotol?.outletName || 'CANGGU')
      .trim()
      .toUpperCase() || 'CANGGU';
    const defSb = createDefaultSalesBotolSettings();
    const curSb = draft.salesBotol ?? defSb;
    const cleanedSalesBotol = {
      outletName: cleanedOutletName,
      outletPrefix: curSb.outletPrefix.trim() || defSb.outletPrefix,
      periodPrefix: curSb.periodPrefix.trim() || defSb.periodPrefix,
      tglHeader: curSb.tglHeader.trim() || defSb.tglHeader,
      grossSalesHeader: curSb.grossSalesHeader.trim() || defSb.grossSalesHeader,
      botolGroupHeader: curSb.botolGroupHeader.trim() || defSb.botolGroupHeader,
      blackHeader: curSb.blackHeader.trim() || defSb.blackHeader,
      whiteHeader: curSb.whiteHeader.trim() || defSb.whiteHeader,
      otherHeader: curSb.otherHeader.trim() || defSb.otherHeader,
      rtbtlHeader: curSb.rtbtlHeader.trim() || defSb.rtbtlHeader,
      totalLabel: curSb.totalLabel.trim() || defSb.totalLabel,
      headerColor: /^#[0-9a-fA-F]{6}$/.test(curSb.headerColor.trim())
        ? curSb.headerColor.trim().toUpperCase()
        : defSb.headerColor,
    };

    const nextSettings: AppSettings = {
      ...draft,
      outletName: cleanedOutletName,
      cups: {
        ...draft.cups,
        gramasiHeader: draft.cups.gramasiHeader.trim() || 'GR',
        rowList: cleanedCupList,
        rows: syncedRows,
      },
      additional: {
        ...draft.additional,
        gramasiHeader: draft.additional.gramasiHeader.trim() || 'GR',
        rows: cleanedAdditionalRows,
      },
      extraMenu: {
        ...draft.extraMenu,
        smoothiesCollagenGramasiHeader:
          draft.extraMenu.smoothiesCollagenGramasiHeader.trim() || 'GR',
        smoothiesCollagenRows: cleanedSmoothies,
        yogulatoRows: cleanedYogulato,
      },
      payments: cleanedPayments,
      pageLabels: cleanedPageLabels,
      monitoringLabels: cleanedMonitoringLabels,
      salesBotol: cleanedSalesBotol,
      excelExport: cleanedExcelExport,
      customTables: cleanedCustomTables,
      customPages: cleanedCustomPages,
    };

    onSave(nextSettings, draftFormulas);
  };

  const handleResetDefault = () => {
    const defaults = createDefaultSettings();
    const emptyFormulas = createDefaultFormulaConfig();
    setDraft(defaults);
    setDraftFormulas(emptyFormulas);
    setActivePageId('input');
    onSave(defaults, emptyFormulas);
    setConfirmReset(false);
  };

  // --- Add / Rename / Delete Extra Custom Pages ---
  const handleAddCustomPage = () => {
    const pageNum = draft.customPages.length + 1;
    const newPageId = `page_${Date.now().toString(36)}` as `page_${string}`;
    const newTableId = `custom_${Date.now().toString(36)}_t` as `custom_${string}`;
    const newTable: CustomTableConfig = {
      id: newTableId,
      title: `REKAP ${pageNum}`,
      columns: ['KOL 1', 'KOL 2', 'KOL 3'],
      hasGramasi: false,
      rows: [
        { id: generateId('cr'), label: 'Item 1', gramasi: '' },
        { id: generateId('cr'), label: 'Item 2', gramasi: '' },
      ],
    };
    const newPage: CustomPageConfig = {
      id: newPageId,
      title: `Halaman ${pageNum}`,
      layout: [
        {
          id: generateId('band'),
          columns: [
            {
              id: generateId('col'),
              span: 12,
              tables: [newTableId],
            },
          ],
        },
      ],
    };
    setDraft((prev) => ({
      ...prev,
      customTables: [...prev.customTables, newTable],
      customPages: [...prev.customPages, newPage],
    }));
    setActivePageId(newPageId);
  };

  const handleRenameCustomPage = (pageId: string, title: string) => {
    setDraft((prev) => ({
      ...prev,
      customPages: prev.customPages.map((p) => (p.id === pageId ? { ...p, title } : p)),
    }));
  };

  const handleDeleteCustomPage = (pageId: string) => {
    const targetPage = draft.customPages.find((p) => p.id === pageId);
    const ownedIds = new Set<string>();
    if (targetPage) {
      targetPage.layout.forEach((b) =>
        b.columns.forEach((c) => c.tables.forEach((tid) => ownedIds.add(tid)))
      );
    }
    setDraft((prev) => ({
      ...prev,
      customPages: prev.customPages.filter((p) => p.id !== pageId),
      customTables: prev.customTables.filter((t) => !ownedIds.has(t.id)),
    }));
    setDraftFormulas((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith('ct:')) {
          const tblId = key.split(':')[1];
          if (ownedIds.has(tblId)) delete next[key];
        }
      });
      return next;
    });
    setConfirmDeletePageId(null);
    if (activePageId === pageId) setActivePageId('input');
  };

  // --- Add / Delete Custom Table ---
  const handleAddCustomTable = () => {
    const newId = `custom_${Date.now().toString(36)}` as `custom_${string}`;
    const isExtraPage = activePageId !== 'input';
    const newTable: CustomTableConfig = {
      id: newId,
      title: 'TABEL BARU',
      columns: isExtraPage ? ['KOL 1', 'KOL 2'] : ['QTY'],
      hasGramasi: !isExtraPage,
      gramasiHeader: 'GR',
      rows: [
        { id: generateId('cr'), label: 'Produk 1', gramasi: '' },
        { id: generateId('cr'), label: 'Produk 2', gramasi: '' },
      ],
    };
    const defaultSpan: ColumnSpan = isExtraPage ? 12 : 6;
    setDraft((prev) => {
      if (activePageId === 'input') {
        return {
          ...prev,
          customTables: [...prev.customTables, newTable],
          layout: addTableToLayout(prev.layout, newId, defaultSpan),
        };
      }
      return {
        ...prev,
        customTables: [...prev.customTables, newTable],
        customPages: prev.customPages.map((p) =>
          p.id === activePageId
            ? { ...p, layout: addTableToLayout(p.layout, newId, defaultSpan) }
            : p
        ),
      };
    });
  };

  const updateCustomTable = (
    id: string,
    updater: (prev: CustomTableConfig) => CustomTableConfig
  ) => {
    setDraft((prev) => ({
      ...prev,
      customTables: prev.customTables.map((t) => (t.id === id ? updater(t) : t)),
    }));
  };

  const deleteCustomTable = (id: `custom_${string}`) => {
    setDraft((prev) => ({
      ...prev,
      customTables: prev.customTables.filter((t) => t.id !== id),
      layout: removeTableFromLayout(prev.layout, id),
      customPages: prev.customPages.map((p) => ({
        ...p,
        layout: removeTableFromLayout(p.layout, id),
      })),
    }));
    setDraftFormulas((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith(`ct:${id}:`)) delete next[key];
      });
      return next;
    });
    setConfirmDeleteCustomId(null);
  };

  const handleRemoveCustomColumn = (tableId: string, colIdx: number) => {
    updateCustomTable(tableId, (prev) => {
      if (prev.columns.length <= 1) return prev;
      return {
        ...prev,
        columns: prev.columns.filter((_, i) => i !== colIdx),
      };
    });
    setDraftFormulas((prev) => {
      const next: FormulaConfig = {};
      const prefix = `ct:${tableId}:`;
      for (const [k, rule] of Object.entries(prev)) {
        if (!k.startsWith(prefix)) {
          next[k] = rule;
          continue;
        }
        const parts = k.split(':');
        if (parts.length !== 4) {
          next[k] = rule;
          continue;
        }
        const rowId = parts[2];
        const ci = Number(parts[3]);
        if (ci === colIdx) continue;
        if (ci > colIdx) {
          next[makeCustomCellId(tableId, rowId, ci - 1)] = rule;
        } else {
          next[k] = rule;
        }
      }
      return next;
    });
  };

  const handleApplyCellFormula = (cellId: string, nextRule: FormulaRule) => {
    const next: FormulaConfig = { ...draftFormulas };
    if (nextRule.terms.length === 0) {
      if (cellId.startsWith('ct:') || cellId.startsWith('mon:')) {
        delete next[cellId];
      } else {
        next[cellId] = { enabled: false, terms: [], divisor: '' };
      }
    } else {
      next[cellId] = { ...nextRule, enabled: true };
    }
    setDraftFormulas(next);
    onSaveFormulasImmediate?.(next);
  };

  // --- CUPS row handlers ---
  const addCupRow = () => {
    const nextItem: DynamicProductRowSetting = {
      key: generateId('cup'),
      label: '',
      gramasi: '',
      tone: 'neutral',
    };
    setDraft((prev) => ({
      ...prev,
      cups: { ...prev.cups, rowList: [...prev.cups.rowList, nextItem] },
    }));
  };

  const updateCupRow = (key: string, patch: Partial<DynamicProductRowSetting>) => {
    setDraft((prev) => {
      const nextList = prev.cups.rowList.map((r) => (r.key === key ? { ...r, ...patch } : r));
      return {
        ...prev,
        cups: {
          ...prev.cups,
          rowList: nextList,
          rows: syncCupRowsRecord(nextList, prev.additional.rows, prev.cups.rows),
        },
      };
    });
  };

  const moveCupRow = (index: number, delta: -1 | 1) => {
    setDraft((prev) => ({
      ...prev,
      cups: {
        ...prev.cups,
        rowList: reorderArray(prev.cups.rowList, index, index + delta),
      },
    }));
  };

  const removeCupRow = (key: string) => {
    setDraft((prev) => ({
      ...prev,
      cups: {
        ...prev.cups,
        rowList: prev.cups.rowList.filter((r) => r.key !== key),
      },
    }));
  };

  // --- Additional row handlers ---
  const addAdditionalRow = () => {
    const nextItem: DynamicProductRowSetting = {
      key: generateId('add'),
      label: '',
      gramasi: '',
      tone: 'neutral',
    };
    setDraft((prev) => ({
      ...prev,
      additional: { ...prev.additional, rows: [...prev.additional.rows, nextItem] },
    }));
  };

  const updateAdditionalRow = (key: string, patch: Partial<DynamicProductRowSetting>) => {
    setDraft((prev) => {
      const nextAdd = prev.additional.rows.map((r) => (r.key === key ? { ...r, ...patch } : r));
      return {
        ...prev,
        additional: { ...prev.additional, rows: nextAdd },
        cups: {
          ...prev.cups,
          rows: syncCupRowsRecord(prev.cups.rowList, nextAdd, prev.cups.rows),
        },
      };
    });
  };

  const moveAdditionalRow = (index: number, delta: -1 | 1) => {
    setDraft((prev) => ({
      ...prev,
      additional: {
        ...prev.additional,
        rows: reorderArray(prev.additional.rows, index, index + delta),
      },
    }));
  };

  const removeAdditionalRow = (key: string) => {
    setDraft((prev) => ({
      ...prev,
      additional: {
        ...prev.additional,
        rows: prev.additional.rows.filter((r) => r.key !== key),
      },
    }));
  };

  // --- Smoothies & Collagen handlers ---
  const addSmoothiesRow = () => {
    setDraft((prev) => ({
      ...prev,
      extraMenu: {
        ...prev.extraMenu,
        smoothiesCollagenRows: [
          ...prev.extraMenu.smoothiesCollagenRows,
          { label: '', gramasi: '' },
        ],
      },
    }));
  };

  const updateSmoothiesRow = (
    index: number,
    patch: { label?: string; gramasi?: string }
  ) => {
    setDraft((prev) => ({
      ...prev,
      extraMenu: {
        ...prev.extraMenu,
        smoothiesCollagenRows: prev.extraMenu.smoothiesCollagenRows.map((item, idx) =>
          idx === index ? { ...item, ...patch } : item
        ),
      },
    }));
  };

  const moveSmoothiesRow = (index: number, delta: -1 | 1) => {
    setDraft((prev) => ({
      ...prev,
      extraMenu: {
        ...prev.extraMenu,
        smoothiesCollagenRows: reorderArray(
          prev.extraMenu.smoothiesCollagenRows,
          index,
          index + delta
        ),
      },
    }));
  };

  const removeSmoothiesRow = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      extraMenu: {
        ...prev.extraMenu,
        smoothiesCollagenRows: prev.extraMenu.smoothiesCollagenRows.filter(
          (_, idx) => idx !== index
        ),
      },
    }));
  };

  // --- Yogulato handlers (1 daftar bersama untuk 100ML & 330ML) ---
  const addYogulatoRow = () => {
    setDraft((prev) => ({
      ...prev,
      extraMenu: {
        ...prev.extraMenu,
        yogulatoRows: [...prev.extraMenu.yogulatoRows, ''],
      },
    }));
  };

  const updateYogulatoRow = (index: number, label: string) => {
    setDraft((prev) => ({
      ...prev,
      extraMenu: {
        ...prev.extraMenu,
        yogulatoRows: prev.extraMenu.yogulatoRows.map((item, idx) =>
          idx === index ? label : item
        ),
      },
    }));
  };

  const moveYogulatoRow = (index: number, delta: -1 | 1) => {
    setDraft((prev) => ({
      ...prev,
      extraMenu: {
        ...prev.extraMenu,
        yogulatoRows: reorderArray(prev.extraMenu.yogulatoRows, index, index + delta),
      },
    }));
  };

  const removeYogulatoRow = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      extraMenu: {
        ...prev.extraMenu,
        yogulatoRows: prev.extraMenu.yogulatoRows.filter((_, idx) => idx !== index),
      },
    }));
  };

  // --- Gramasi row labels ---
  const updateGramasiRow = (key: GramasiRowKey, value: string) => {
    setDraft((prev) => ({
      ...prev,
      gramasi: {
        ...prev.gramasi,
        rows: { ...prev.gramasi.rows, [key]: value },
      },
    }));
  };

  // --- Payment option handlers ---
  const addPaymentOption = (listKey: PaymentListKey, prefix: string) => {
    const newOpt: PaymentOptionSetting = {
      id: generateId(prefix),
      label: '',
    };
    setDraft((prev) => ({
      ...prev,
      payments: {
        ...prev.payments,
        [listKey]: [...prev.payments[listKey], newOpt],
      },
    }));
  };

  const updatePaymentOption = (listKey: PaymentListKey, id: string, label: string) => {
    setDraft((prev) => ({
      ...prev,
      payments: {
        ...prev.payments,
        [listKey]: prev.payments[listKey].map((opt) =>
          opt.id === id ? { ...opt, label } : opt
        ),
      },
    }));
  };

  const movePaymentOption = (listKey: PaymentListKey, index: number, delta: -1 | 1) => {
    setDraft((prev) => ({
      ...prev,
      payments: {
        ...prev.payments,
        [listKey]: reorderArray(prev.payments[listKey], index, index + delta),
      },
    }));
  };

  const removePaymentOption = (listKey: PaymentListKey, id: string) => {
    setDraft((prev) => ({
      ...prev,
      payments: {
        ...prev.payments,
        [listKey]: prev.payments[listKey].filter((opt) => opt.id !== id),
      },
    }));
  };

  const getTableDisplayName = (tid: LayoutTableId): string => getTableName(draft, tid);

  const getEditableTableNameValue = (tid: LayoutTableId): string => {
    switch (tid) {
      case 'cups':
        return draft.cups.header;
      case 'additional':
        return draft.additional.header;
      case 'smoothies_collagen':
        return draft.extraMenu.smoothiesCollagenHeader;
      case 'yogulato':
        return draft.tableNames.yogulato;
      case 'gramasi_upper':
        return draft.tableNames.gramasiUpper;
      case 'gramasi_stock':
        return draft.tableNames.gramasiStock;
      case 'summary':
        return draft.tableNames.summary;
      case 'rtb_grb':
        return draft.tableNames.rtbGrb;
      case 'voucher':
        return draft.payments.voucherHeader;
      case 'card':
        return draft.payments.cardHeader;
      default:
        return draft.customTables.find((t) => t.id === tid)?.title ?? '';
    }
  };

  const updateTableName = (tid: LayoutTableId, value: string) => {
    switch (tid) {
      case 'cups':
        setDraft((prev) => ({ ...prev, cups: { ...prev.cups, header: value } }));
        break;
      case 'additional':
        setDraft((prev) => ({ ...prev, additional: { ...prev.additional, header: value } }));
        break;
      case 'smoothies_collagen':
        setDraft((prev) => ({
          ...prev,
          extraMenu: { ...prev.extraMenu, smoothiesCollagenHeader: value },
        }));
        break;
      case 'yogulato':
        setDraft((prev) => ({
          ...prev,
          tableNames: { ...prev.tableNames, yogulato: value },
        }));
        break;
      case 'gramasi_upper':
        setDraft((prev) => ({
          ...prev,
          tableNames: { ...prev.tableNames, gramasiUpper: value },
        }));
        break;
      case 'gramasi_stock':
        setDraft((prev) => ({
          ...prev,
          tableNames: { ...prev.tableNames, gramasiStock: value },
        }));
        break;
      case 'summary':
        setDraft((prev) => ({
          ...prev,
          tableNames: { ...prev.tableNames, summary: value },
        }));
        break;
      case 'rtb_grb':
        setDraft((prev) => ({
          ...prev,
          tableNames: { ...prev.tableNames, rtbGrb: value },
        }));
        break;
      case 'voucher':
        setDraft((prev) => ({
          ...prev,
          payments: { ...prev.payments, voucherHeader: value },
        }));
        break;
      case 'card':
        setDraft((prev) => ({
          ...prev,
          payments: { ...prev.payments, cardHeader: value },
        }));
        break;
      default:
        updateCustomTable(tid, (prev) => ({ ...prev, title: value }));
        break;
    }
  };

  const renderCellModeButton = (
    cellId: string,
    displayTitle: string,
    isExtraPage = false
  ) => {
    const hasFormula = isFormulaCellActive(draftFormulas, cellId);
    const expr = hasFormula ? formatRuleExpression(draftFormulas, cellId, draft) : '';
    const count = draftFormulas[cellId]?.terms.length ?? 0;
    return (
      <button
        type="button"
        onClick={() =>
          setEditingCell({
            cellId,
            title: displayTitle,
            isExtraPage,
          })
        }
        aria-label={`${displayTitle}: ${
          hasFormula ? `Formula aktif (${count} sumber)` : 'Input manual'
        }. Klik untuk mengatur formula.`}
        title={
          hasFormula
            ? `Formula aktif: ${expr} (klik untuk ubah)`
            : 'Sel kosong / bisa diisi manual (klik untuk isi formula)'
        }
        className={`w-full h-9 px-1 inline-flex items-center justify-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700 ${
          hasFormula
            ? 'bg-teal-100 text-teal-950 hover:bg-teal-200/85'
            : 'bg-white/75 text-slate-500 hover:bg-white hover:text-slate-900'
        }`}
      >
        {hasFormula ? (
          <>
            <Lock className="w-2.5 h-2.5 shrink-0 text-teal-800" aria-hidden="true" />
            <span className="font-mono">fx</span>
          </>
        ) : (
          <span className="text-[10px]">+ fx</span>
        )}
      </button>
    );
  };

  const renderEditableTableContent = (tableId: LayoutTableId) => {
    switch (tableId) {
      case 'cups':
        return (
          <div className="overflow-x-auto rounded-lg overflow-hidden border border-slate-900 bg-white">
            <table className="w-full min-w-[300px] border-collapse table-fixed">
              <thead>
                <tr>
                  <th className="w-[46%] p-1 bg-[#b4b4b4] border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Judul tabel CUPS"
                      value={draft.cups.header}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          cups: { ...prev.cups, header: e.target.value },
                        }))
                      }
                      className={inlineHeaderInput}
                    />
                  </th>
                  <th className="w-[12%] p-0.5 bg-black border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Header kolom 1 CUPS"
                      value={draft.cups.columns.black}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          cups: {
                            ...prev.cups,
                            columns: { ...prev.cups.columns, black: e.target.value },
                          },
                        }))
                      }
                      className="w-full h-7 px-0.5 text-center text-[10px] font-semibold bg-transparent text-white border border-transparent hover:border-white/40 focus:border-white focus:bg-white/10 rounded focus-visible:outline-none"
                    />
                  </th>
                  <th className="w-[12%] p-0.5 bg-white border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Header kolom 2 CUPS"
                      value={draft.cups.columns.white}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          cups: {
                            ...prev.cups,
                            columns: { ...prev.cups.columns, white: e.target.value },
                          },
                        }))
                      }
                      className="w-full h-7 px-0.5 text-center text-[10px] font-semibold bg-transparent text-slate-950 border border-transparent hover:border-slate-400 focus:border-slate-900 rounded focus-visible:outline-none"
                    />
                  </th>
                  <th className="w-[10%] p-0.5 bg-[#b4b4b4] border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Header kolom 3 CUPS"
                      value={draft.cups.columns.other}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          cups: {
                            ...prev.cups,
                            columns: { ...prev.cups.columns, other: e.target.value },
                          },
                        }))
                      }
                      className="w-full h-7 px-0.5 text-center text-[10px] font-semibold bg-transparent text-slate-950 border border-transparent hover:border-slate-700/40 focus:border-slate-900 rounded focus-visible:outline-none"
                    />
                  </th>
                  <th className="w-[20%] p-0.5 bg-amber-100 border-b border-slate-900">
                    <input
                      type="text"
                      maxLength={12}
                      aria-label="Header kolom gramasi CUPS"
                      value={draft.cups.gramasiHeader}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          cups: { ...prev.cups, gramasiHeader: e.target.value },
                        }))
                      }
                      className="w-full h-7 px-0.5 text-center text-[10px] font-semibold bg-transparent text-amber-950 border border-transparent hover:border-amber-700/30 focus:border-amber-900 focus:bg-white rounded focus-visible:outline-none"
                    />
                  </th>
                </tr>
              </thead>
              <tbody>
                {draft.cups.rowList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-3 px-2 text-center text-xs text-slate-400">
                      Belum ada produk.
                    </td>
                  </tr>
                ) : (
                  draft.cups.rowList.map((row, idx) => (
                    <tr key={row.key}>
                      <td
                        colSpan={4}
                        className={`p-1 border-b border-r border-slate-900 ${getToneCellClass(
                          row.tone
                        )}`}
                      >
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateCupRow(row.key, { tone: nextTone(row.tone) })}
                            title="Ganti warna label"
                            aria-label={`Ganti warna ${row.label || 'produk'}`}
                            className={`w-3.5 h-3.5 rounded-full border shrink-0 cursor-pointer ${getToneDotClass(
                              row.tone
                            )}`}
                          />
                          <input
                            type="text"
                            maxLength={50}
                            placeholder="Nama produk..."
                            value={row.label}
                            onChange={(e) => updateCupRow(row.key, { label: e.target.value })}
                            className={`${inlineRowInput} flex-1 min-w-0 ${getToneInputClass(
                              row.tone
                            )}`}
                          />
                          <div className="flex items-center shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveCupRow(idx, -1)}
                              title="Geser naik"
                              aria-label="Geser naik"
                              className={rowActionBtn}
                            >
                              <ArrowUp className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draft.cups.rowList.length - 1}
                              onClick={() => moveCupRow(idx, 1)}
                              title="Geser turun"
                              aria-label="Geser turun"
                              className={rowActionBtn}
                            >
                              <ArrowDown className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeCupRow(row.key)}
                              title="Hapus baris"
                              aria-label={`Hapus ${row.label || 'produk'}`}
                              className={rowDeleteBtn}
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="p-0 bg-amber-50/70 border-b border-slate-900">
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0"
                          aria-label={`Gramasi ${row.label || 'produk'}`}
                          value={row.gramasi}
                          onChange={(e) =>
                            updateCupRow(row.key, { gramasi: sanitizeDecimal(e.target.value) })
                          }
                          className={inlineGramasiInput}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <button type="button" onClick={addCupRow} className={addRowBtn}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah Produk
            </button>
          </div>
        );

      case 'additional':
        return (
          <div className="overflow-x-auto rounded-lg overflow-hidden border border-slate-900 bg-white">
            <table className="w-full min-w-[260px] border-collapse table-fixed">
              <thead>
                <tr>
                  <th className="w-[54%] p-1 bg-[#b4b4b4] border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Judul tabel Additional"
                      value={draft.additional.header}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          additional: { ...prev.additional, header: e.target.value },
                        }))
                      }
                      className={inlineHeaderLeftInput}
                    />
                  </th>
                  <th className="w-[24%] p-1 bg-[#b4b4b4] border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={25}
                      aria-label="Header jumlah Additional"
                      value={draft.additional.qtyHeader}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          additional: { ...prev.additional, qtyHeader: e.target.value },
                        }))
                      }
                      className={inlineHeaderInput}
                    />
                  </th>
                  <th className="w-[22%] p-0.5 bg-amber-100 border-b border-slate-900">
                    <input
                      type="text"
                      maxLength={12}
                      aria-label="Header kolom gramasi Additional"
                      value={draft.additional.gramasiHeader}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          additional: { ...prev.additional, gramasiHeader: e.target.value },
                        }))
                      }
                      className="w-full h-7 px-0.5 text-center text-[10px] font-semibold bg-transparent text-amber-950 border border-transparent hover:border-amber-700/30 focus:border-amber-900 focus:bg-white rounded focus-visible:outline-none"
                    />
                  </th>
                </tr>
              </thead>
              <tbody>
                {draft.additional.rows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-3 px-2 text-center text-xs text-slate-400">
                      Belum ada item.
                    </td>
                  </tr>
                ) : (
                  draft.additional.rows.map((row, idx) => (
                    <tr key={row.key}>
                      <td
                        colSpan={2}
                        className={`p-1 border-b border-r border-slate-900 ${getToneCellClass(
                          row.tone
                        )}`}
                      >
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateAdditionalRow(row.key, { tone: nextTone(row.tone) })
                            }
                            title="Ganti warna label"
                            aria-label={`Ganti warna ${row.label || 'item'}`}
                            className={`w-3.5 h-3.5 rounded-full border shrink-0 cursor-pointer ${getToneDotClass(
                              row.tone
                            )}`}
                          />
                          <input
                            type="text"
                            maxLength={50}
                            placeholder="Nama item..."
                            value={row.label}
                            onChange={(e) =>
                              updateAdditionalRow(row.key, { label: e.target.value })
                            }
                            className={`${inlineRowInput} flex-1 min-w-0 ${getToneInputClass(
                              row.tone
                            )}`}
                          />
                          <div className="flex items-center shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveAdditionalRow(idx, -1)}
                              title="Geser naik"
                              aria-label="Geser naik"
                              className={rowActionBtn}
                            >
                              <ArrowUp className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draft.additional.rows.length - 1}
                              onClick={() => moveAdditionalRow(idx, 1)}
                              title="Geser turun"
                              aria-label="Geser turun"
                              className={rowActionBtn}
                            >
                              <ArrowDown className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeAdditionalRow(row.key)}
                              title="Hapus baris"
                              aria-label={`Hapus ${row.label || 'item'}`}
                              className={rowDeleteBtn}
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="p-0 bg-amber-50/70 border-b border-slate-900">
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0"
                          aria-label={`Gramasi ${row.label || 'item'}`}
                          value={row.gramasi}
                          onChange={(e) =>
                            updateAdditionalRow(row.key, {
                              gramasi: sanitizeDecimal(e.target.value),
                            })
                          }
                          className={inlineGramasiInput}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <button type="button" onClick={addAdditionalRow} className={addRowBtn}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah Additional
            </button>
          </div>
        );

      case 'smoothies_collagen':
        return (
          <div className="overflow-x-auto rounded-lg overflow-hidden border border-slate-900 bg-white">
            <table className="w-full min-w-[290px] border-collapse table-fixed">
              <thead>
                <tr>
                  <th className="w-[46%] p-1 bg-[#e9c8ef] border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={40}
                      aria-label="Judul Smoothies & Collagen"
                      value={draft.extraMenu.smoothiesCollagenHeader}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          extraMenu: {
                            ...prev.extraMenu,
                            smoothiesCollagenHeader: e.target.value,
                          },
                        }))
                      }
                      className={inlineHeaderLeftInput}
                    />
                  </th>
                  <th className="w-[17%] p-0.5 bg-[#e9c8ef] border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Header kolom Normal"
                      value={draft.extraMenu.smoothiesCollagenNormalHeader}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          extraMenu: {
                            ...prev.extraMenu,
                            smoothiesCollagenNormalHeader: e.target.value,
                          },
                        }))
                      }
                      className={inlineHeaderInput}
                    />
                  </th>
                  <th className="w-[19%] p-0.5 bg-[#e9c8ef] border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={20}
                      aria-label="Header kolom Go/Grabfood"
                      value={draft.extraMenu.smoothiesCollagenFoodHeader}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          extraMenu: {
                            ...prev.extraMenu,
                            smoothiesCollagenFoodHeader: e.target.value,
                          },
                        }))
                      }
                      className={inlineHeaderInput}
                    />
                  </th>
                  <th className="w-[18%] p-0.5 bg-amber-100 border-b border-slate-900">
                    <input
                      type="text"
                      maxLength={12}
                      aria-label="Header kolom gramasi Smoothies"
                      value={draft.extraMenu.smoothiesCollagenGramasiHeader}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          extraMenu: {
                            ...prev.extraMenu,
                            smoothiesCollagenGramasiHeader: e.target.value,
                          },
                        }))
                      }
                      className="w-full h-7 px-0.5 text-center text-[10px] font-semibold bg-transparent text-amber-950 border border-transparent hover:border-amber-700/30 focus:border-amber-900 focus:bg-white rounded focus-visible:outline-none"
                    />
                  </th>
                </tr>
              </thead>
              <tbody>
                {draft.extraMenu.smoothiesCollagenRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-3 px-2 text-center text-xs text-slate-400">
                      Belum ada menu.
                    </td>
                  </tr>
                ) : (
                  draft.extraMenu.smoothiesCollagenRows.map((item, idx) => (
                    <tr key={`sc-ed-${idx}`}>
                      <td colSpan={3} className="p-1 bg-[#e5e5e5] border-b border-r border-slate-900">
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            maxLength={60}
                            placeholder="Nama menu..."
                            value={item.label}
                            onChange={(e) => updateSmoothiesRow(idx, { label: e.target.value })}
                            className={`${inlineRowInput} flex-1 min-w-0 text-slate-950`}
                          />
                          <div className="flex items-center shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveSmoothiesRow(idx, -1)}
                              title="Geser naik"
                              aria-label="Geser naik"
                              className={rowActionBtn}
                            >
                              <ArrowUp className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draft.extraMenu.smoothiesCollagenRows.length - 1}
                              onClick={() => moveSmoothiesRow(idx, 1)}
                              title="Geser turun"
                              aria-label="Geser turun"
                              className={rowActionBtn}
                            >
                              <ArrowDown className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSmoothiesRow(idx)}
                              title="Hapus baris"
                              aria-label={`Hapus ${item.label || 'menu'}`}
                              className={rowDeleteBtn}
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="p-0 bg-amber-50/70 border-b border-slate-900">
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0"
                          aria-label={`Gramasi ${item.label || 'menu'}`}
                          value={item.gramasi}
                          onChange={(e) =>
                            updateSmoothiesRow(idx, { gramasi: sanitizeDecimal(e.target.value) })
                          }
                          className={inlineGramasiInput}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <button type="button" onClick={addSmoothiesRow} className={addRowBtn}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah Menu
            </button>
          </div>
        );

      case 'yogulato':
        return (
          <div className="space-y-4">
            {/* Yogulato 100ML (edit di sini langsung sinkron dengan 330ML) */}
            <div className="overflow-x-auto rounded-lg overflow-hidden border border-slate-900 bg-white">
              <table className="w-full min-w-[290px] border-collapse table-fixed">
                <thead>
                  <tr>
                    <th className="w-[40%] p-1 bg-[#fae184] border-b border-r border-slate-900">
                      <input
                        type="text"
                        maxLength={35}
                        aria-label="Judul Yogulato 100ML"
                        value={draft.extraMenu.yogulato100Header}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            extraMenu: { ...prev.extraMenu, yogulato100Header: e.target.value },
                          }))
                        }
                        className={inlineHeaderLeftInput}
                      />
                    </th>
                    <th className="w-[20%] p-0.5 bg-[#fae184] border-b border-r border-slate-900">
                      <input
                        type="text"
                        maxLength={20}
                        aria-label="Header kolom Normal Yogulato"
                        value={draft.extraMenu.yogulatoNormalHeader}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            extraMenu: { ...prev.extraMenu, yogulatoNormalHeader: e.target.value },
                          }))
                        }
                        className={inlineHeaderInput}
                      />
                    </th>
                    <th className="w-[20%] p-0.5 bg-[#fae184] border-b border-r border-slate-900">
                      <input
                        type="text"
                        maxLength={20}
                        aria-label="Header kolom Gofood Yogulato"
                        value={draft.extraMenu.yogulatoGofoodHeader}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            extraMenu: { ...prev.extraMenu, yogulatoGofoodHeader: e.target.value },
                          }))
                        }
                        className={inlineHeaderInput}
                      />
                    </th>
                    <th className="w-[20%] p-0.5 bg-[#fae184] border-b border-slate-900">
                      <input
                        type="text"
                        maxLength={20}
                        aria-label="Header kolom Grabfood Yogulato"
                        value={draft.extraMenu.yogulatoGrabfoodHeader}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            extraMenu: {
                              ...prev.extraMenu,
                              yogulatoGrabfoodHeader: e.target.value,
                            },
                          }))
                        }
                        className={inlineHeaderInput}
                      />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {draft.extraMenu.yogulatoRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-3 px-2 text-center text-xs text-slate-400">
                        Belum ada menu Yogulato.
                      </td>
                    </tr>
                  ) : (
                    draft.extraMenu.yogulatoRows.map((label, idx) => (
                      <tr key={`yog-ed-${idx}`}>
                        <td colSpan={4} className="p-1 bg-[#e5e5e5] border-b border-slate-900">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              maxLength={60}
                              placeholder="Nama menu Yogulato..."
                              value={label}
                              onChange={(e) => updateYogulatoRow(idx, e.target.value)}
                              className={`${inlineRowInput} flex-1 min-w-0 text-slate-950`}
                            />
                            <div className="flex items-center shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveYogulatoRow(idx, -1)}
                                title="Geser naik"
                                aria-label="Geser naik"
                                className={rowActionBtn}
                              >
                                <ArrowUp className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === draft.extraMenu.yogulatoRows.length - 1}
                                onClick={() => moveYogulatoRow(idx, 1)}
                                title="Geser turun"
                                aria-label="Geser turun"
                                className={rowActionBtn}
                              >
                                <ArrowDown className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeYogulatoRow(idx)}
                                title="Hapus baris"
                                aria-label={`Hapus ${label || 'yogulato'}`}
                                className={rowDeleteBtn}
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <button type="button" onClick={addYogulatoRow} className={addRowBtn}>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Tambah Menu Yogulato
              </button>
            </div>

            {/* Yogulato 330ML (sinkron otomatis dengan daftar menu di atas) */}
            <div className="overflow-x-auto rounded-lg overflow-hidden border border-slate-900 bg-white">
              <table className="w-full min-w-[290px] border-collapse table-fixed">
                <thead>
                  <tr>
                    <th className="w-[40%] p-1 bg-[#fed7aa] border-b border-r border-slate-900">
                      <input
                        type="text"
                        maxLength={35}
                        aria-label="Judul Yogulato 330ML"
                        value={draft.extraMenu.yogulato330Header}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            extraMenu: { ...prev.extraMenu, yogulato330Header: e.target.value },
                          }))
                        }
                        className={inlineHeaderLeftInput}
                      />
                    </th>
                    <th className="w-[20%] py-1.5 px-1 text-center text-[10px] font-semibold bg-[#fed7aa] text-slate-950 border-b border-r border-slate-900 truncate">
                      {draft.extraMenu.yogulatoNormalHeader}
                    </th>
                    <th className="w-[20%] py-1.5 px-1 text-center text-[10px] font-semibold bg-[#fed7aa] text-slate-950 border-b border-r border-slate-900 truncate">
                      {draft.extraMenu.yogulatoGofoodHeader}
                    </th>
                    <th className="w-[20%] py-1.5 px-1 text-center text-[10px] font-semibold bg-[#fed7aa] text-slate-950 border-b border-slate-900 truncate">
                      {draft.extraMenu.yogulatoGrabfoodHeader}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {draft.extraMenu.yogulatoRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-2.5 px-2 text-center text-xs text-slate-400">
                        Ikut daftar menu di atas
                      </td>
                    </tr>
                  ) : (
                    draft.extraMenu.yogulatoRows.map((label, idx) => (
                      <tr key={`yog330-ed-${idx}`}>
                        <td
                          className={`h-8 px-2 text-[12px] font-medium text-slate-700 bg-[#e5e5e5] border-r border-slate-900 truncate ${
                            idx < draft.extraMenu.yogulatoRows.length - 1 ? 'border-b' : ''
                          }`}
                        >
                          {label || `Yogulato ${idx + 1}`}
                        </td>
                        <td
                          colSpan={3}
                          className={`h-8 px-2 text-center text-[11px] text-slate-400 bg-[#d4d4d4]/60 ${
                            idx < draft.extraMenu.yogulatoRows.length - 1 ? 'border-b border-slate-900' : ''
                          }`}
                        >
                          Sinkron otomatis
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'gramasi_upper':
        return (
          <div className="overflow-x-auto">
            <div className="min-w-[440px]">
              <div className="overflow-hidden border border-slate-900 rounded-lg bg-white">
                <table className="w-full border-collapse table-fixed">
                  <thead>
                    <tr>
                      {(
                        [
                          ['yogurt', 'Kolom 1'],
                          ['gramasi', 'Kolom 2'],
                          ['botol', 'Kolom 3'],
                          ['waste', 'Kolom 4'],
                          ['rerun', 'Kolom 5'],
                        ] as const
                      ).map(([field, aria], idx, arr) => (
                        <th
                          key={field}
                          className={`w-[20%] p-1 bg-[#b4b4b4] border-b border-slate-900 ${
                            idx < arr.length - 1 ? 'border-r' : ''
                          }`}
                        >
                          <input
                            type="text"
                            maxLength={25}
                            aria-label={`Header GRAMASI ${aria}`}
                            value={draft.gramasi.upperHeaders[field]}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                gramasi: {
                                  ...prev.gramasi,
                                  upperHeaders: {
                                    ...prev.gramasi.upperHeaders,
                                    [field]: e.target.value,
                                  },
                                },
                              }))
                            }
                            className={inlineHeaderInput}
                          />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {GRAMASI_ROWS.map((row) => (
                      <tr key={row.key}>
                        <td
                          className={`p-1 border-b border-r border-slate-900 ${getYogurtLabelClass(
                            row.tone
                          )}`}
                        >
                          <input
                            type="text"
                            maxLength={30}
                            placeholder={row.key === 'extra' ? 'Opsional' : row.label}
                            aria-label={`Nama baris yogurt ${row.key}`}
                            value={draft.gramasi.rows[row.key]}
                            onChange={(e) => updateGramasiRow(row.key, e.target.value)}
                            className={`w-full h-7 px-1 text-center text-xs font-semibold bg-transparent border border-transparent hover:border-slate-400/50 focus:border-teal-700 rounded focus-visible:outline-none ${
                              row.tone === 'black'
                                ? 'text-white placeholder:text-white/50 focus:bg-white/10'
                                : 'text-slate-950 placeholder:text-slate-500 focus:bg-white'
                            }`}
                          />
                        </td>
                        {(['gramasi', 'botol', 'waste', 'rerun'] as const).map((field, fIdx) => (
                          <td
                            key={field}
                            className={`p-0 border-b border-slate-900 ${
                              fIdx < 3 ? 'border-r' : ''
                            }`}
                          >
                            {renderCellModeButton(
                              `gramasi_${row.key}_${field}`,
                              `${getTableDisplayName('gramasi_upper')} ${
                                draft.gramasi.rows[row.key] || row.key
                              } ${draft.gramasi.upperHeaders[field]}`
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td className="p-1 bg-[#b4b4b4] border-r border-slate-900">
                        <input
                          type="text"
                          maxLength={25}
                          aria-label="Label baris total GRAMASI"
                          value={draft.gramasi.upperHeaders.total}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              gramasi: {
                                ...prev.gramasi,
                                upperHeaders: {
                                  ...prev.gramasi.upperHeaders,
                                  total: e.target.value,
                                },
                              },
                            }))
                          }
                          className={inlineHeaderInput}
                        />
                      </td>
                      <td colSpan={4} className="bg-[#b4b4b4]/60 text-center text-[11px] text-slate-600">
                        Otomatis
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        );

      case 'gramasi_stock':
        return (
          <div className="overflow-x-auto">
            <div className="min-w-[600px]">
              <div className="overflow-hidden border border-slate-900 rounded-lg bg-white">
                <table className="w-full border-collapse table-fixed">
                  <thead>
                    <tr>
                      {(
                        [
                          ['yogurt', 'bg-[#b4b4b4]', 'w-[15%]'],
                          ['stock', 'bg-[#b4b4b4]', ''],
                          ['masuk', 'bg-[#b4b4b4]', ''],
                          ['sisa', 'bg-[#b4b4b4]', ''],
                          ['terpakai', 'bg-[#ffff00]', ''],
                          ['waste', 'bg-[#f87171]', ''],
                          ['gramasi', 'bg-[#f87171]', ''],
                        ] as const
                      ).map(([field, bg, w], idx, arr) => (
                        <th
                          key={field}
                          className={`${w} p-1 ${bg} border-b border-slate-900 ${
                            idx < arr.length - 1 ? 'border-r' : ''
                          }`}
                        >
                          <input
                            type="text"
                            maxLength={25}
                            aria-label={`Header Stok ${field}`}
                            value={draft.gramasi.stockHeaders[field]}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                gramasi: {
                                  ...prev.gramasi,
                                  stockHeaders: {
                                    ...prev.gramasi.stockHeaders,
                                    [field]: e.target.value,
                                  },
                                },
                              }))
                            }
                            className={inlineHeaderInput}
                          />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {GRAMASI_ROWS.map((row) => (
                      <tr key={row.key}>
                        <td
                          className={`p-1 border-b border-r border-slate-900 ${getYogurtLabelClass(
                            row.tone
                          )}`}
                        >
                          <input
                            type="text"
                            maxLength={30}
                            placeholder={row.key === 'extra' ? 'Opsional' : row.label}
                            value={draft.gramasi.rows[row.key]}
                            onChange={(e) => updateGramasiRow(row.key, e.target.value)}
                            className={`w-full h-7 px-1 text-center text-xs font-semibold bg-transparent border border-transparent hover:border-slate-400/50 focus:border-teal-700 rounded focus-visible:outline-none ${
                              row.tone === 'black'
                                ? 'text-white placeholder:text-white/50 focus:bg-white/10'
                                : 'text-slate-950 placeholder:text-slate-500 focus:bg-white'
                            }`}
                          />
                        </td>
                        {(['stock', 'masuk', 'sisa', 'terpakai', 'waste', 'gramasi'] as const).map(
                          (field, fIdx) => (
                            <td
                              key={field}
                              className={`p-0 border-b border-slate-900 ${
                                fIdx < 5 ? 'border-r' : ''
                              }`}
                            >
                              {renderCellModeButton(
                                `stock_${row.key}_${field}`,
                                `${getTableDisplayName('gramasi_stock')} ${
                                  draft.gramasi.rows[row.key] || row.key
                                } ${draft.gramasi.stockHeaders[field]}`
                              )}
                            </td>
                          )
                        )}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#5eb238]">
                      <td className="p-1 border-r border-slate-900">
                        <input
                          type="text"
                          maxLength={25}
                          aria-label="Label total Stok Yogurt"
                          value={draft.gramasi.stockHeaders.total}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              gramasi: {
                                ...prev.gramasi,
                                stockHeaders: {
                                  ...prev.gramasi.stockHeaders,
                                  total: e.target.value,
                                },
                              },
                            }))
                          }
                          className={inlineHeaderInput}
                        />
                      </td>
                      <td colSpan={6} className="text-center text-[11px] font-medium text-slate-900/75">
                        Total otomatis
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        );

      case 'summary':
        return (
          <div className="rounded-lg overflow-hidden border border-slate-900 bg-white">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="w-[48%] p-1 bg-[#b4b4b4] border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={30}
                      aria-label="Header kiri Ringkasan Sales"
                      value={draft.summary.salesHeader}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          summary: { ...prev.summary, salesHeader: e.target.value },
                        }))
                      }
                      className={inlineHeaderInput}
                    />
                  </th>
                  <th className="p-1 bg-[#b4b4b4] border-b border-slate-900">
                    <input
                      type="text"
                      maxLength={30}
                      aria-label="Header kanan Ringkasan Sales"
                      value={draft.summary.totalHeader}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          summary: { ...prev.summary, totalHeader: e.target.value },
                        }))
                      }
                      className={inlineHeaderInput}
                    />
                  </th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['grossSales', 'summary_grossSales', 'GROSS SALES'],
                    ['tiket', 'summary_tiket', 'TIKET'],
                    ['cash', 'summary_cash', 'CASH'],
                    ['cardEdc', 'summary_cardEdc', 'CARD EDC'],
                  ] as const
                ).map(([field, cellId, fallbackLabel]) => (
                  <tr key={field}>
                    <td className="p-1 bg-[#c6c6c6] border-b border-r border-slate-900">
                      <input
                        type="text"
                        maxLength={35}
                        aria-label={`Label ${field}`}
                        value={draft.summary[field]}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            summary: { ...prev.summary, [field]: e.target.value },
                          }))
                        }
                        className={`${inlineRowInput} font-medium text-slate-950`}
                      />
                    </td>
                    <td className="p-0 border-b border-slate-900">
                      {renderCellModeButton(
                        cellId,
                        `${getTableDisplayName('summary')} — ${draft.summary[field] || fallbackLabel}`
                      )}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-900 text-white">
                  <td className="p-1 border-r border-slate-700">
                    <input
                      type="text"
                      maxLength={35}
                      aria-label="Label Nett Sales"
                      value={draft.summary.nettSales}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          summary: { ...prev.summary, nettSales: e.target.value },
                        }))
                      }
                      className="w-full h-8 px-1.5 text-left text-[13px] font-semibold bg-transparent text-white border border-transparent hover:border-white/30 focus:border-white rounded focus-visible:outline-none"
                    />
                  </td>
                  <td className="p-0">
                    {renderCellModeButton(
                      'summary_nettSales',
                      `${getTableDisplayName('summary')} — ${draft.summary.nettSales || 'Nett Sales'}`
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        );

      case 'rtb_grb':
        return (
          <div className="max-w-md rounded-lg overflow-hidden border border-slate-900 bg-white">
            <table className="w-full border-collapse">
              <tbody>
                <tr>
                  <td className="w-[44%] p-1 bg-[#c6c6c6] border-b border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={30}
                      aria-label="Label GRBTL"
                      value={draft.summary.grbtlLabel}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          summary: { ...prev.summary, grbtlLabel: e.target.value },
                        }))
                      }
                      className={`${inlineRowInput} font-medium text-slate-950`}
                    />
                  </td>
                  <td className="p-0 border-b border-slate-900">
                    {renderCellModeButton(
                      'grbtl',
                      `${getTableDisplayName('rtb_grb')} ${draft.summary.grbtlLabel || 'GRBTL'}`
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="p-1 bg-[#c6c6c6] border-r border-slate-900">
                    <input
                      type="text"
                      maxLength={30}
                      aria-label="Label RTBTL"
                      value={draft.summary.rtbtlLabel}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          summary: { ...prev.summary, rtbtlLabel: e.target.value },
                        }))
                      }
                      className={`${inlineRowInput} font-medium text-slate-950`}
                    />
                  </td>
                  <td className="p-0">
                    {renderCellModeButton(
                      'rtbtl',
                      `${getTableDisplayName('rtb_grb')} ${draft.summary.rtbtlLabel || 'RTBTL'}`
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        );

      case 'voucher':
        return (
          <div className="rounded-lg overflow-hidden border border-slate-900 bg-white">
            <div className="p-1 bg-[#f5a3a3] border-b border-slate-900">
              <input
                type="text"
                maxLength={35}
                aria-label="Judul tabel Voucher"
                value={draft.payments.voucherHeader}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    payments: { ...prev.payments, voucherHeader: e.target.value },
                  }))
                }
                className={inlineHeaderInput}
              />
            </div>

            <div className="divide-y divide-slate-200">
              {draft.payments.voucherOptions.map((opt, idx) => (
                <div key={opt.id} className="px-2 py-1 flex items-center gap-1 hover:bg-slate-50">
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="Nama voucher..."
                    value={opt.label}
                    onChange={(e) => updatePaymentOption('voucherOptions', opt.id, e.target.value)}
                    className={`${inlineRowInput} flex-1 min-w-0 font-medium text-slate-900`}
                  />
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => movePaymentOption('voucherOptions', idx, -1)}
                    aria-label="Geser naik"
                    className={rowActionBtn}
                  >
                    <ArrowUp className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === draft.payments.voucherOptions.length - 1}
                    onClick={() => movePaymentOption('voucherOptions', idx, 1)}
                    aria-label="Geser turun"
                    className={rowActionBtn}
                  >
                    <ArrowDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePaymentOption('voucherOptions', opt.id)}
                    aria-label={`Hapus ${opt.label || 'voucher'}`}
                    className={rowDeleteBtn}
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
              <div className="px-2 py-1 bg-slate-50/70 flex items-center gap-2">
                <span className="text-[10px] font-medium text-slate-400 shrink-0">Kustom:</span>
                <input
                  type="text"
                  maxLength={30}
                  aria-label="Label opsi lainnya voucher"
                  value={draft.payments.otherLabel}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      payments: { ...prev.payments, otherLabel: e.target.value },
                    }))
                  }
                  className={`${inlineRowInput} text-xs text-slate-600`}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => addPaymentOption('voucherOptions', 'vp')}
              className={addRowBtn}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah Metode Voucher
            </button>

            <div className="p-1 bg-rose-50 border-t border-slate-900 flex items-center justify-between gap-2">
              <input
                type="text"
                maxLength={35}
                aria-label="Label total Voucher"
                value={draft.payments.voucherTotalLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    payments: { ...prev.payments, voucherTotalLabel: e.target.value },
                  }))
                }
                className={`${inlineHeaderLeftInput} flex-1`}
              />
              <span className="pr-2 text-xs font-mono text-slate-500">Rp 0</span>
            </div>
          </div>
        );

      case 'card':
        return (
          <div className="rounded-lg overflow-hidden border border-slate-900 bg-white">
            <div className="p-1 bg-[#fae184] border-b border-slate-900">
              <input
                type="text"
                maxLength={35}
                aria-label="Judul tabel Card"
                value={draft.payments.cardHeader}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    payments: { ...prev.payments, cardHeader: e.target.value },
                  }))
                }
                className={inlineHeaderInput}
              />
            </div>

            <div className="divide-y divide-slate-200">
              {/* Bank & E-Wallet */}
              <div className="bg-[#e0f2fe]/50">
                <div className="px-2 py-1 border-b border-sky-200/70">
                  <input
                    type="text"
                    maxLength={35}
                    aria-label="Nama grup Bank dan E-Wallet"
                    value={draft.payments.cardBankGroupLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        payments: { ...prev.payments, cardBankGroupLabel: e.target.value },
                      }))
                    }
                    className="w-full h-6 px-1 text-[10px] font-semibold uppercase tracking-wide text-sky-900 bg-transparent border border-transparent hover:border-sky-300 focus:border-sky-700 focus:bg-white rounded focus-visible:outline-none"
                  />
                </div>
                <div className="divide-y divide-sky-200/60">
                  {draft.payments.cardBankOptions.map((opt, idx) => (
                    <div key={opt.id} className="px-2 py-1 flex items-center gap-1">
                      <input
                        type="text"
                        maxLength={40}
                        placeholder="Nama bank / e-wallet..."
                        value={opt.label}
                        onChange={(e) =>
                          updatePaymentOption('cardBankOptions', opt.id, e.target.value)
                        }
                        className={`${inlineRowInput} flex-1 min-w-0 font-medium text-slate-900`}
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePaymentOption('cardBankOptions', idx, -1)}
                        aria-label="Geser naik"
                        className={rowActionBtn}
                      >
                        <ArrowUp className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.payments.cardBankOptions.length - 1}
                        onClick={() => movePaymentOption('cardBankOptions', idx, 1)}
                        aria-label="Geser turun"
                        className={rowActionBtn}
                      >
                        <ArrowDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePaymentOption('cardBankOptions', opt.id)}
                        aria-label={`Hapus ${opt.label || 'bank'}`}
                        className={rowDeleteBtn}
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => addPaymentOption('cardBankOptions', 'cb')}
                  className={addRowBtn}
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  Tambah Bank / E-Wallet
                </button>
              </div>

              {/* Online Food */}
              <div className="bg-[#fef9c3]/50">
                <div className="px-2 py-1 border-b border-amber-200/70">
                  <input
                    type="text"
                    maxLength={35}
                    aria-label="Nama grup Online Food"
                    value={draft.payments.cardFoodGroupLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        payments: { ...prev.payments, cardFoodGroupLabel: e.target.value },
                      }))
                    }
                    className="w-full h-6 px-1 text-[10px] font-semibold uppercase tracking-wide text-amber-900 bg-transparent border border-transparent hover:border-amber-300 focus:border-amber-700 focus:bg-white rounded focus-visible:outline-none"
                  />
                </div>
                <div className="divide-y divide-amber-200/60">
                  {draft.payments.cardFoodOptions.map((opt, idx) => (
                    <div key={opt.id} className="px-2 py-1 flex items-center gap-1">
                      <input
                        type="text"
                        maxLength={40}
                        placeholder="Nama aplikasi..."
                        value={opt.label}
                        onChange={(e) =>
                          updatePaymentOption('cardFoodOptions', opt.id, e.target.value)
                        }
                        className={`${inlineRowInput} flex-1 min-w-0 font-medium text-slate-900`}
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePaymentOption('cardFoodOptions', idx, -1)}
                        aria-label="Geser naik"
                        className={rowActionBtn}
                      >
                        <ArrowUp className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.payments.cardFoodOptions.length - 1}
                        onClick={() => movePaymentOption('cardFoodOptions', idx, 1)}
                        aria-label="Geser turun"
                        className={rowActionBtn}
                      >
                        <ArrowDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePaymentOption('cardFoodOptions', opt.id)}
                        aria-label={`Hapus ${opt.label || 'online food'}`}
                        className={rowDeleteBtn}
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => addPaymentOption('cardFoodOptions', 'cf')}
                  className={addRowBtn}
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  Tambah Online Food
                </button>
              </div>
            </div>

            <div className="p-1 bg-amber-50 border-t border-slate-900 flex items-center justify-between gap-2">
              <input
                type="text"
                maxLength={35}
                aria-label="Label total Card"
                value={draft.payments.cardTotalLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    payments: { ...prev.payments, cardTotalLabel: e.target.value },
                  }))
                }
                className={`${inlineHeaderLeftInput} flex-1`}
              />
              <span className="pr-2 text-xs font-mono text-slate-500">Rp 0</span>
            </div>
          </div>
        );

      default: {
        const cfg = draft.customTables.find((t) => t.id === tableId);
        if (!cfg) return null;
        const isExtraPage = activePageId !== 'input';
        const minTableWidth = Math.max(300, 180 + cfg.columns.length * 82 + (cfg.hasGramasi ? 60 : 0));
        return (
          <div className="overflow-x-auto rounded-lg border border-slate-900 bg-white">
            {/* Compact options for custom table: Gramasi toggle & column count 1..12 */}
            <div className="px-2.5 py-1.5 bg-emerald-50/70 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <label className="inline-flex items-center gap-1.5 font-medium text-emerald-950 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={cfg.hasGramasi}
                  onChange={(e) =>
                    updateCustomTable(cfg.id, (prev) => ({
                      ...prev,
                      hasGramasi: e.target.checked,
                    }))
                  }
                  className="w-3.5 h-3.5 accent-teal-700 cursor-pointer"
                />
                Kolom Gramasi
              </label>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-600 font-medium">{cfg.columns.length} kolom</span>
                <button
                  type="button"
                  disabled={cfg.columns.length <= 1}
                  onClick={() => handleRemoveCustomColumn(cfg.id, cfg.columns.length - 1)}
                  className="px-1.5 py-0.5 text-[10px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none rounded cursor-pointer"
                >
                  − Kolom
                </button>
                <button
                  type="button"
                  disabled={cfg.columns.length >= 12}
                  onClick={() =>
                    updateCustomTable(cfg.id, (prev) => ({
                      ...prev,
                      columns: [...prev.columns, `KOL ${prev.columns.length + 1}`],
                    }))
                  }
                  className="px-1.5 py-0.5 text-[10px] font-medium text-teal-800 bg-white border border-teal-300 hover:bg-teal-50 disabled:opacity-40 disabled:pointer-events-none rounded cursor-pointer"
                >
                  + Kolom
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table
                className={`w-full border-collapse table-fixed ${
                  minTableWidth > 600 ? 'min-w-[780px]' : minTableWidth > 420 ? 'min-w-[520px]' : 'min-w-[300px]'
                }`}
              >
                <thead>
                  <tr>
                    <th className="w-[180px] p-1 bg-[#ccebd8] border-b border-r border-slate-900">
                      <input
                        type="text"
                        maxLength={40}
                        aria-label="Judul tabel kustom"
                        value={cfg.title}
                        onChange={(e) =>
                          updateCustomTable(cfg.id, (prev) => ({ ...prev, title: e.target.value }))
                        }
                        className={inlineHeaderLeftInput}
                      />
                    </th>
                    {cfg.columns.map((colLabel, colIdx) => (
                      <th
                        key={`${cfg.id}-ch-${colIdx}`}
                        className={`p-0.5 bg-[#ccebd8] border-b border-slate-900 ${
                          cfg.hasGramasi || colIdx < cfg.columns.length - 1 ? 'border-r' : ''
                        }`}
                      >
                        <div className="flex items-center gap-0.5">
                          <input
                            type="text"
                            maxLength={25}
                            aria-label={`Header kolom ${colIdx + 1}`}
                            value={colLabel}
                            onChange={(e) =>
                              updateCustomTable(cfg.id, (prev) => ({
                                ...prev,
                                columns: prev.columns.map((c, i) =>
                                  i === colIdx ? e.target.value : c
                                ),
                              }))
                            }
                            className={`${inlineHeaderInput} flex-1 min-w-0`}
                          />
                          {cfg.columns.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomColumn(cfg.id, colIdx)}
                              title={`Hapus kolom ${colLabel}`}
                              aria-label={`Hapus kolom ${colLabel}`}
                              className="w-4 h-4 shrink-0 inline-flex items-center justify-center text-slate-600/70 hover:text-red-700 hover:bg-white/60 rounded cursor-pointer"
                            >
                              <X className="w-2.5 h-2.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </th>
                    ))}
                    {cfg.hasGramasi && (
                      <th className="w-[62px] p-0.5 bg-amber-100 border-b border-slate-900">
                        <input
                          type="text"
                          maxLength={12}
                          aria-label={`Header gramasi ${cfg.title}`}
                          value={cfg.gramasiHeader ?? 'GR'}
                          onChange={(e) =>
                            updateCustomTable(cfg.id, (prev) => ({
                              ...prev,
                              gramasiHeader: e.target.value,
                            }))
                          }
                          className="w-full h-7 px-0.5 text-center text-[10px] font-semibold bg-transparent text-amber-950 border border-transparent hover:border-amber-700/30 focus:border-amber-900 focus:bg-white rounded focus-visible:outline-none"
                        />
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {cfg.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={cfg.columns.length + (cfg.hasGramasi ? 2 : 1)}
                        className="py-3 px-2 text-center text-xs text-slate-400"
                      >
                        Belum ada baris.
                      </td>
                    </tr>
                  ) : (
                    cfg.rows.map((row, idx) => (
                      <tr key={row.id}>
                        <td className="p-1 bg-[#e5e5e5] border-b border-r border-slate-900">
                          <div className="flex items-center gap-0.5">
                            <input
                              type="text"
                              maxLength={50}
                              placeholder="Nama item..."
                              value={row.label}
                              onChange={(e) =>
                                updateCustomTable(cfg.id, (prev) => ({
                                  ...prev,
                                  rows: prev.rows.map((r) =>
                                    r.id === row.id ? { ...r, label: e.target.value } : r
                                  ),
                                }))
                              }
                              className={`${inlineRowInput} flex-1 min-w-0 text-slate-950`}
                            />
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                updateCustomTable(cfg.id, (prev) => ({
                                  ...prev,
                                  rows: reorderArray(prev.rows, idx, idx - 1),
                                }))
                              }
                              aria-label="Geser naik"
                              className={rowActionBtn}
                            >
                              <ArrowUp className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === cfg.rows.length - 1}
                              onClick={() =>
                                updateCustomTable(cfg.id, (prev) => ({
                                  ...prev,
                                  rows: reorderArray(prev.rows, idx, idx + 1),
                                }))
                              }
                              aria-label="Geser turun"
                              className={rowActionBtn}
                            >
                              <ArrowDown className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateCustomTable(cfg.id, (prev) => ({
                                  ...prev,
                                  rows: prev.rows.filter((r) => r.id !== row.id),
                                }));
                                setDraftFormulas((prev) => {
                                  const next = { ...prev };
                                  Object.keys(next).forEach((k) => {
                                    if (k.startsWith(`ct:${cfg.id}:${row.id}:`)) delete next[k];
                                  });
                                  return next;
                                });
                              }}
                              aria-label={`Hapus ${row.label || 'baris'}`}
                              className={rowDeleteBtn}
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        {cfg.columns.map((colLabel, colIdx) => {
                          const cellId = makeCustomCellId(cfg.id, row.id, colIdx);
                          const displayTitle = `${cfg.title} — ${
                            row.label || `Item ${idx + 1}`
                          } · ${colLabel}`;
                          return (
                            <td
                              key={`${row.id}-fc-${colIdx}`}
                              className={`p-0 border-b border-slate-900 ${
                                cfg.hasGramasi || colIdx < cfg.columns.length - 1 ? 'border-r' : ''
                              }`}
                            >
                              {renderCellModeButton(cellId, displayTitle, isExtraPage)}
                            </td>
                          );
                        })}
                        {cfg.hasGramasi && (
                          <td className="p-0 bg-amber-50/70 border-b border-slate-900">
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="0"
                              aria-label={`Gramasi ${row.label || 'item'}`}
                              value={row.gramasi}
                              onChange={(e) =>
                                updateCustomTable(cfg.id, (prev) => ({
                                  ...prev,
                                  rows: prev.rows.map((r) =>
                                    r.id === row.id
                                      ? { ...r, gramasi: sanitizeDecimal(e.target.value) }
                                      : r
                                  ),
                                }))
                              }
                              className={inlineGramasiInput}
                            />
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={() => {
                const newRow: CustomTableRowSetting = {
                  id: generateId('cr'),
                  label: '',
                  gramasi: '',
                };
                updateCustomTable(cfg.id, (prev) => ({
                  ...prev,
                  rows: [...prev.rows, newRow],
                }));
              }}
              className={addRowBtn}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah Baris
            </button>
          </div>
        );
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Top Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex-1 min-w-0">
          <input
            type="text"
            maxLength={60}
            aria-label="Judul halaman Pengaturan"
            value={draft.pageLabels.settingsHeading}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                pageLabels: { ...prev.pageLabels, settingsHeading: e.target.value },
              }))
            }
            className="w-full max-w-xl text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-700 focus:bg-white rounded-lg px-1.5 -mx-1.5 py-0.5 transition-colors focus-visible:outline-none"
          />
          <p className="mt-1 text-sm text-slate-500">
            Ubah nama tabel, judul, kolom, gramasi, tata letak, dan klik <strong>+ fx / fx</strong>{' '}
            pada tiap sel untuk mengisi formula. Sel dengan formula otomatis terkunci; sel kosong
            tetap bisa diisi manual.
          </p>
          <div className="mt-3 inline-flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
            <label
              htmlFor="settings-global-outlet"
              className="text-xs font-semibold text-slate-700 whitespace-nowrap"
            >
              Nama Outlet (Semua Laporan)
            </label>
            <input
              id="settings-global-outlet"
              type="text"
              maxLength={50}
              value={draft.outletName}
              onChange={(e) => {
                const next = e.target.value.toUpperCase();
                setDraft((prev) => ({
                  ...prev,
                  outletName: next,
                  salesBotol: {
                    ...(prev.salesBotol ?? createDefaultSalesBotolSettings()),
                    outletName: next,
                  },
                }));
              }}
              placeholder="CANGGU"
              className="h-7 w-44 sm:w-52 px-2.5 text-xs font-bold uppercase text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {confirmReset ? (
            <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
              <span className="text-xs text-slate-700">Reset semua?</span>
              <button
                type="button"
                onClick={handleResetDefault}
                className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded transition-colors cursor-pointer"
              >
                Ya
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 rounded transition-colors cursor-pointer"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="h-10 px-3.5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Default
            </button>
          )}

          {!isMonitoringTab && !isSalesBotolTab && !isWasteRerunTab && !isPersentaseTab && !isDsaTab && !isExcelExportTab && !isFileNamesTab && (
            <button
              type="button"
              onClick={handleAddCustomTable}
              className="h-10 px-3.5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Table2 className="w-4 h-4 text-teal-700" aria-hidden="true" />
              + Tabel Baru
            </button>
          )}

          <button
            type="submit"
            className="h-10 px-5 inline-flex items-center gap-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            Simpan Pengaturan
          </button>
        </div>
      </div>

      {/* Page Switcher Bar (Input Sales + Monitoring Produksi + Custom Pages) */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap items-center gap-2">
        {activePageId === 'input' ? (
          <div className="h-9 rounded-lg inline-flex items-center px-2 bg-slate-900 border border-slate-900">
            <input
              type="text"
              maxLength={35}
              aria-label="Nama tab Input Sales"
              value={draft.pageLabels.inputTabLabel}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  pageLabels: { ...prev.pageLabels, inputTabLabel: e.target.value },
                }))
              }
              className="h-7 px-1.5 w-32 sm:w-36 text-xs sm:text-sm font-semibold bg-slate-800 border border-slate-700 rounded text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-400"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActivePageId('input')}
            className="h-9 px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            {draft.pageLabels.inputTabLabel}
          </button>
        )}

        {activePageId === 'monitoring' ? (
          <div className="h-9 rounded-lg inline-flex items-center px-2 bg-slate-900 border border-slate-900">
            <input
              type="text"
              maxLength={35}
              aria-label="Nama tab Monitoring Produksi"
              value={draft.pageLabels.monitoringTabLabel}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  pageLabels: { ...prev.pageLabels, monitoringTabLabel: e.target.value },
                }))
              }
              className="h-7 px-1.5 w-36 sm:w-44 text-xs sm:text-sm font-semibold bg-slate-800 border border-slate-700 rounded text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-400"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActivePageId('monitoring')}
            onMouseEnter={() => void loadMonitoringSettingsEditor()}
            onFocus={() => void loadMonitoringSettingsEditor()}
            className="h-9 px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            {draft.pageLabels.monitoringTabLabel}
          </button>
        )}

        {activePageId === 'sales_botol' ? (
          <div className="h-9 rounded-lg inline-flex items-center px-2 bg-amber-600 border border-amber-600">
            <input
              type="text"
              maxLength={35}
              aria-label="Nama tab Sales & Botol Use"
              value={draft.pageLabels.salesBotolTabLabel}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  pageLabels: { ...prev.pageLabels, salesBotolTabLabel: e.target.value },
                }))
              }
              className="h-7 px-1.5 w-36 sm:w-40 text-xs sm:text-sm font-semibold bg-amber-500 border border-amber-400 rounded text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-200"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActivePageId('sales_botol')}
            onMouseEnter={() => void loadSalesBotolSettingsEditor()}
            onFocus={() => void loadSalesBotolSettingsEditor()}
            className="h-9 px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            {draft.pageLabels.salesBotolTabLabel}
          </button>
        )}

        {activePageId === 'waste_rerun' ? (
          <div className="h-9 rounded-lg inline-flex items-center px-2 bg-green-700 border border-green-700">
            <input
              type="text"
              maxLength={35}
              aria-label="Nama tab Waste & Rerun"
              value={draft.pageLabels.wasteRerunTabLabel}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  pageLabels: { ...prev.pageLabels, wasteRerunTabLabel: e.target.value },
                }))
              }
              className="h-7 px-1.5 w-32 sm:w-36 text-xs sm:text-sm font-semibold bg-green-600 border border-green-500 rounded text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-green-200"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActivePageId('waste_rerun')}
            onMouseEnter={() => void loadWasteRerunSettingsEditor()}
            onFocus={() => void loadWasteRerunSettingsEditor()}
            className="h-9 px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            {draft.pageLabels.wasteRerunTabLabel}
          </button>
        )}

        {activePageId === 'persentase' ? (
          <div className="h-9 rounded-lg inline-flex items-center px-2 bg-yellow-500 border border-yellow-500">
            <input
              type="text"
              maxLength={35}
              aria-label="Nama tab Persentase"
              value={draft.pageLabels.persentaseTabLabel}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  pageLabels: { ...prev.pageLabels, persentaseTabLabel: e.target.value },
                }))
              }
              className="h-7 px-1.5 w-28 sm:w-32 text-xs sm:text-sm font-semibold bg-yellow-400 border border-yellow-300 rounded text-slate-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-900"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActivePageId('persentase')}
            onMouseEnter={() => void loadPersentaseSettingsEditor()}
            onFocus={() => void loadPersentaseSettingsEditor()}
            className="h-9 px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            {draft.pageLabels.persentaseTabLabel}
          </button>
        )}

        {activePageId === 'dsa' ? (
          <div className="h-9 rounded-lg inline-flex items-center px-2 bg-sky-700 border border-sky-700">
            <input
              type="text"
              maxLength={45}
              aria-label="Nama tab Monthly Report Operational"
              value={draft.pageLabels.dsaTabLabel}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  pageLabels: { ...prev.pageLabels, dsaTabLabel: e.target.value },
                }))
              }
              className="h-7 px-1.5 w-44 sm:w-52 text-xs sm:text-sm font-semibold bg-sky-600 border border-sky-500 rounded text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-200"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActivePageId('dsa')}
            onMouseEnter={() => void loadDsaSettingsEditor()}
            onFocus={() => void loadDsaSettingsEditor()}
            className="h-9 px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            {draft.pageLabels.dsaTabLabel}
          </button>
        )}

        {activePageId === 'excel_export' ? (
          <div className="h-9 rounded-lg inline-flex items-center px-2 bg-emerald-800 border border-emerald-800">
            <input
              type="text"
              maxLength={35}
              aria-label="Nama tab Tampilan Excel"
              value={draft.pageLabels.excelTabLabel}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  pageLabels: { ...prev.pageLabels, excelTabLabel: e.target.value },
                }))
              }
              className="h-7 px-1.5 w-32 sm:w-36 text-xs sm:text-sm font-semibold bg-emerald-700 border border-emerald-600 rounded text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-300"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActivePageId('excel_export')}
            onMouseEnter={() => void loadExcelExportSettingsEditor()}
            onFocus={() => void loadExcelExportSettingsEditor()}
            className="h-9 px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            {draft.pageLabels.excelTabLabel}
          </button>
        )}

        {activePageId === 'file_names' ? (
          <div className="h-9 rounded-lg inline-flex items-center px-2 bg-slate-800 border border-slate-800">
            <input
              type="text"
              maxLength={35}
              aria-label="Nama tab Nama File Excel"
              value={draft.pageLabels.fileNamesTabLabel}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  pageLabels: { ...prev.pageLabels, fileNamesTabLabel: e.target.value },
                }))
              }
              className="h-7 px-1.5 w-32 sm:w-36 text-xs sm:text-sm font-semibold bg-slate-700 border border-slate-600 rounded text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-300"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActivePageId('file_names')}
            onMouseEnter={() => void loadExcelFileNamesEditor()}
            onFocus={() => void loadExcelFileNamesEditor()}
            className="h-9 px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            {draft.pageLabels.fileNamesTabLabel || 'Nama File Excel'}
          </button>
        )}

        {draft.customPages.map((page) => {
          const isSelected = activePageId === page.id;
          return (
            <div
              key={page.id}
              className={`h-9 rounded-lg inline-flex items-center gap-1 px-2 border transition-colors ${
                isSelected
                  ? 'bg-teal-50 border-teal-300 text-teal-950'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {isSelected ? (
                <input
                  type="text"
                  maxLength={35}
                  aria-label="Nama halaman tambahan"
                  value={page.title}
                  onChange={(e) => handleRenameCustomPage(page.id, e.target.value)}
                  className="h-7 px-1.5 w-32 sm:w-36 text-xs sm:text-sm font-semibold bg-white border border-teal-300 rounded text-teal-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-700"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setActivePageId(page.id)}
                  className="px-1.5 text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap"
                >
                  {page.title}
                </button>
              )}

              {isSelected &&
                (confirmDeletePageId === page.id ? (
                  <div className="inline-flex items-center gap-1 ml-0.5">
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomPage(page.id)}
                      className="px-1.5 h-6 text-[10px] font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                    >
                      Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePageId(null)}
                      className="px-1 h-6 text-[10px] text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    title="Hapus halaman ini"
                    aria-label={`Hapus halaman ${page.title}`}
                    onClick={() => setConfirmDeletePageId(page.id)}
                    className="w-6 h-6 inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                ))}
            </div>
          );
        })}

        <button
          type="button"
          onClick={handleAddCustomPage}
          className="h-9 px-3 rounded-lg inline-flex items-center gap-1 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-dashed border-teal-300 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Halaman Baru
        </button>
      </div>

      {isDirty && (
        <div
          role="status"
          className="px-4 py-2.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg"
        >
          Ada perubahan pengaturan atau formula yang belum disimpan. Klik{' '}
          <strong>Simpan Pengaturan</strong> agar langsung berlaku.
        </div>
      )}

      {/* Mirror of Form / Monitoring / Excel Export / Custom Page Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        {!isMonitoringTab && !isSalesBotolTab && !isWasteRerunTab && !isPersentaseTab && !isDsaTab && (
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {isExcelExportTab ? (
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                    {draft.pageLabels.excelTabLabel || 'Tampilan Excel'}
                  </h2>
                ) : isFileNamesTab ? (
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                    {draft.pageLabels.fileNamesTabLabel || 'Nama File Excel'}
                  </h2>
                ) : (
                  <input
                    type="text"
                    maxLength={60}
                    aria-label="Judul kartu halaman"
                    value={
                      activeCustomPage ? activeCustomPage.title : draft.pageLabels.formCardTitle
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (activeCustomPage) {
                        handleRenameCustomPage(activeCustomPage.id, val);
                      } else {
                        setDraft((prev) => ({
                          ...prev,
                          pageLabels: { ...prev.pageLabels, formCardTitle: val },
                        }));
                      }
                    }}
                    className="min-w-[240px] max-w-md text-lg font-semibold tracking-tight text-slate-900 bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-700 focus:bg-white rounded-md px-1.5 -mx-1.5 py-0.5 transition-colors focus-visible:outline-none"
                  />
                )}
                <span className="text-xs font-medium text-teal-700">(Mode Pengaturan)</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {isExcelExportTab
                  ? 'Atur judul sheet, label header, bagian yang ditampilkan, huruf, ukuran sel, garis, dan warna untuk file Excel (.xlsx).'
                  : isFileNamesTab
                    ? 'Atur urutan dan nama file hasil export Excel untuk seluruh laporan agar mudah diurutkan di komputer.'
                    : activeCustomPage
                      ? 'Halaman tambahan otomatis muncul di menu atas. Formula di tiap sel dapat mengambil data dari Rekap Harian.'
                      : 'Seret ikon pegangan atau gunakan panah untuk memindah posisi tabel. Klik + fx / fx di sel untuk mengatur formula.'}
              </p>
            </div>
          </div>
        )}

        {/* Simulated Tanggal & Catatan strip (only for Input Sales) */}
        {!activeCustomPage && !isMonitoringTab && !isSalesBotolTab && !isWasteRerunTab && !isPersentaseTab && !isDsaTab && !isExcelExportTab && !isFileNamesTab && (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-4">
              <input
                type="text"
                maxLength={35}
                aria-label="Label Tanggal"
                value={draft.pageLabels.dateLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    pageLabels: { ...prev.pageLabels, dateLabel: e.target.value },
                  }))
                }
                className="w-full h-7 px-1.5 -mx-1.5 mb-1 text-sm font-medium text-slate-700 bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-700 focus:bg-white rounded transition-colors focus-visible:outline-none"
              />
              <div className="h-10 px-3 flex items-center text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-400 select-none">
                HH / BB / TTTT
              </div>
            </div>
            <div className="md:col-span-8">
              <div className="flex items-center gap-1.5 mb-1">
                <input
                  type="text"
                  maxLength={35}
                  aria-label="Label Catatan atau Shift"
                  value={draft.pageLabels.noteLabel}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      pageLabels: { ...prev.pageLabels, noteLabel: e.target.value },
                    }))
                  }
                  className="w-44 h-7 px-1.5 -mx-1.5 text-sm font-medium text-slate-700 bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-700 focus:bg-white rounded transition-colors focus-visible:outline-none"
                />
                <span className="text-xs text-slate-400 font-normal">(opsional)</span>
              </div>
              <div className="h-10 px-3 flex items-center text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-400 truncate select-none">
                Contoh: Shift pagi, nama kasir, outlet...
              </div>
            </div>
          </div>
        )}

        {/* Monitoring Produksi Formula Editor OR Excel Export Appearance Editor OR Dynamic Layout Bands */}
        {isMonitoringTab ? (
          <Suspense
            fallback={<div className="py-8 text-center text-xs text-slate-500">Memuat tampilan...</div>}
          >
            <MonitoringSettingsEditor
            settings={draft}
            formulas={draftFormulas}
            renderCellModeButton={renderCellModeButton}
            onEditCell={(cellId, title) =>
              setEditingCell({ cellId, title, isExtraPage: false })
            }
            onUpdateMonitoringLabels={(updater) =>
              setDraft((prev) => ({
                ...prev,
                monitoringLabels: updater(prev.monitoringLabels),
              }))
            }
          />
          </Suspense>
        ) : isSalesBotolTab ? (
          <Suspense
            fallback={<div className="py-8 text-center text-xs text-slate-500">Memuat tampilan...</div>}
          >
          <SalesBotolSettingsEditor
            outletName={draft.outletName}
            onUpdateOutletName={(next) =>
              setDraft((prev) => ({
                ...prev,
                outletName: next,
                salesBotol: {
                  ...(prev.salesBotol ?? createDefaultSalesBotolSettings()),
                  outletName: next,
                },
              }))
            }
            salesBotol={draft.salesBotol}
            onUpdateSalesBotol={(updater) =>
              setDraft((prev) => ({
                ...prev,
                salesBotol: updater(prev.salesBotol ?? createDefaultSalesBotolSettings()),
              }))
            }
          />
          </Suspense>
        ) : isWasteRerunTab ? (
          <Suspense
            fallback={<div className="py-8 text-center text-xs text-slate-500">Memuat tampilan...</div>}
          >
          <WasteRerunSettingsEditor
            outletName={draft.outletName}
            onUpdateOutletName={(next) =>
              setDraft((prev) => ({
                ...prev,
                outletName: next,
                salesBotol: {
                  ...(prev.salesBotol ?? createDefaultSalesBotolSettings()),
                  outletName: next,
                },
              }))
            }
            wasteRerun={draft.excelExport.wasteRerun}
            onUpdateWasteRerun={(updater) =>
              setDraft((prev) => {
                const curEx = prev.excelExport ?? createDefaultExcelExportSettings();
                return {
                  ...prev,
                  excelExport: {
                    ...curEx,
                    wasteRerun: updater(curEx.wasteRerun),
                  },
                };
              })
            }
          />
          </Suspense>
        ) : isPersentaseTab ? (
          <Suspense
            fallback={<div className="py-8 text-center text-xs text-slate-500">Memuat tampilan...</div>}
          >
          <PersentaseSettingsEditor
            outletName={draft.outletName}
            onUpdateOutletName={(next) =>
              setDraft((prev) => ({
                ...prev,
                outletName: next,
                salesBotol: {
                  ...(prev.salesBotol ?? createDefaultSalesBotolSettings()),
                  outletName: next,
                },
              }))
            }
            persentase={draft.excelExport.persentase}
            onUpdatePersentase={(updater) =>
              setDraft((prev) => {
                const curEx = prev.excelExport ?? createDefaultExcelExportSettings();
                return {
                  ...prev,
                  excelExport: {
                    ...curEx,
                    persentase: updater(curEx.persentase),
                  },
                };
              })
            }
          />
          </Suspense>
        ) : isDsaTab ? (
          <Suspense
            fallback={<div className="py-8 text-center text-xs text-slate-500">Memuat tampilan...</div>}
          >
          <DsaSettingsEditor
            outletName={draft.outletName}
            onUpdateOutletName={(next) =>
              setDraft((prev) => ({
                ...prev,
                outletName: next,
                salesBotol: {
                  ...(prev.salesBotol ?? createDefaultSalesBotolSettings()),
                  outletName: next,
                },
              }))
            }
            dsa={draft.excelExport.dsa}
            onUpdateDsa={(updater) =>
              setDraft((prev) => {
                const curEx = prev.excelExport ?? createDefaultExcelExportSettings();
                return {
                  ...prev,
                  excelExport: {
                    ...curEx,
                    dsa: updater(curEx.dsa),
                  },
                };
              })
            }
          />
          </Suspense>
        ) : isExcelExportTab ? (
          <div className="mt-4">
            <Suspense
              fallback={<div className="py-8 text-center text-xs text-slate-500">Memuat tampilan...</div>}
            >
            <ExcelExportSettingsEditor
              settings={draft}
              formulas={draftFormulas}
              entries={entries}
              onUpdateMonitoringLabels={(updater) =>
                setDraft((prev) => ({
                  ...prev,
                  monitoringLabels: updater(prev.monitoringLabels),
                }))
              }
              onUpdateExcelExport={(updater) =>
                setDraft((prev) => {
                  const nextEx = updater(prev.excelExport ?? createDefaultExcelExportSettings());
                  return {
                    ...prev,
                    excelExport: nextEx,
                    monitoringLabels: {
                      ...prev.monitoringLabels,
                      excelTitle: nextEx.monitoring.titleText,
                      hariTglHeader: nextEx.monitoring.hariTglHeader,
                      totalRowLabel: nextEx.monitoring.totalRowLabel,
                      menuTitle: nextEx.monitoring.menuTitle,
                      menuTotalLabel: nextEx.monitoring.menuTotalLabel,
                      smoothiesRowLabel: nextEx.monitoring.smoothiesRowLabel,
                      collagenRowLabel: nextEx.monitoring.collagenRowLabel,
                    },
                  };
                })
              }
            />
            </Suspense>
          </div>
        ) : isFileNamesTab ? (
          <div className="mt-4">
            <Suspense
              fallback={<div className="py-8 text-center text-xs text-slate-500">Memuat tampilan...</div>}
            >
            <ExcelFileNamesEditor
              outletName={draft.outletName}
              pageLabels={draft.pageLabels}
              fileNaming={draft.excelExport?.fileNaming ?? createDefaultExcelFileNaming()}
              onUpdateFileNaming={(updater) =>
                setDraft((prev) => {
                  const curEx = prev.excelExport ?? createDefaultExcelExportSettings();
                  const curFn = curEx.fileNaming ?? createDefaultExcelFileNaming();
                  return {
                    ...prev,
                    excelExport: {
                      ...curEx,
                      fileNaming: updater(curFn),
                    },
                  };
                })
              }
              onSyncLegacyPrefix={(reportKey, value) =>
                setDraft((prev) => {
                  const curEx = prev.excelExport ?? createDefaultExcelExportSettings();
                  if (reportKey === 'monitoring') {
                    return {
                      ...prev,
                      excelExport: {
                        ...curEx,
                        monitoring: { ...curEx.monitoring, fileNamePrefix: value },
                      },
                    };
                  }
                  if (reportKey === 'wasteRerun') {
                    return {
                      ...prev,
                      excelExport: {
                        ...curEx,
                        wasteRerun: { ...curEx.wasteRerun, fileNamePrefix: value },
                      },
                    };
                  }
                  if (reportKey === 'persentase') {
                    return {
                      ...prev,
                      excelExport: {
                        ...curEx,
                        persentase: { ...curEx.persentase, fileNamePrefix: value },
                      },
                    };
                  }
                  if (reportKey === 'dsa') {
                    return {
                      ...prev,
                      excelExport: {
                        ...curEx,
                        dsa: { ...curEx.dsa, fileNamePrefix: value },
                      },
                    };
                  }
                  return prev;
                })
              }
            />
            </Suspense>
          </div>
        ) : activeLayout.length === 0 ? (
          <div className="mt-6 py-12 px-6 border border-dashed border-slate-300 rounded-xl text-center">
            <p className="text-sm text-slate-600">
              Belum ada tabel pada halaman ini. Tambahkan tabel baru untuk mulai menyusun kolom dan
              formula.
            </p>
            <button
              type="button"
              onClick={handleAddCustomTable}
              className="mt-4 h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah Tabel Baru
            </button>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {activeLayout.map((band, bandIdx) => (
              <div
                key={band.id}
                className={`grid grid-cols-1 lg:grid-cols-12 gap-5 items-start ${
                  bandIdx > 0 ? 'pt-6 border-t border-dashed border-slate-300' : ''
                }`}
              >
                {band.columns.map((col) => (
                  <div key={col.id} className={`${getColSpanClass(col.span)} space-y-4`}>
                    {col.tables.map((tid) => {
                      const isCustom = tid.startsWith('custom_');
                      const isDragged = draggedTableId === tid;
                      const isDropTarget = dropTargetId === tid && draggedTableId !== tid;
                      return (
                        <div
                          key={tid}
                          draggable
                          onDragStart={(e) => {
                            setDraggedTableId(tid);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', tid);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dropTargetId !== tid) setDropTargetId(tid);
                          }}
                          onDragLeave={() => {
                            if (dropTargetId === tid) setDropTargetId(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const srcId = (draggedTableId ||
                              e.dataTransfer.getData('text/plain')) as LayoutTableId;
                            if (srcId && srcId !== tid) {
                              updateActiveLayout((prev) => dropTableOntoTable(prev, srcId, tid));
                            }
                            setDraggedTableId(null);
                            setDropTargetId(null);
                          }}
                          onDragEnd={() => {
                            setDraggedTableId(null);
                            setDropTargetId(null);
                          }}
                          className={`rounded-lg border transition-all ${
                            isDragged
                              ? 'opacity-45 border-dashed border-teal-700'
                              : isDropTarget
                                ? 'border-2 border-teal-700 bg-teal-50/40'
                                : 'border-slate-200 bg-slate-50/70'
                          }`}
                        >
                          {/* Sleek Layout Control Bar */}
                          <div className="px-2 py-1 border-b border-slate-200 flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1 flex-1 min-w-[110px]">
                              <span
                                title="Seret untuk memindah tabel"
                                className="text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing shrink-0"
                              >
                                <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                              <input
                                type="text"
                                maxLength={40}
                                aria-label={`Nama tabel ${getTableDisplayName(tid)}`}
                                title="Ubah nama tabel ini (dipakai juga di pilihan Formula)"
                                value={getEditableTableNameValue(tid)}
                                onChange={(e) => updateTableName(tid, e.target.value)}
                                className="w-full min-w-0 h-6 px-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-700 bg-white/70 hover:bg-white focus:bg-white border border-transparent hover:border-slate-300 focus:border-teal-700 rounded transition-colors focus-visible:outline-none"
                              />
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                title="Geser kiri"
                                aria-label={`Geser ${getTableDisplayName(tid)} ke kiri`}
                                onClick={() =>
                                  updateActiveLayout((prev) => moveTableLeft(prev, tid))
                                }
                                className={toolbarBtn}
                              >
                                <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                title="Geser kanan"
                                aria-label={`Geser ${getTableDisplayName(tid)} ke kanan`}
                                onClick={() =>
                                  updateActiveLayout((prev) => moveTableRight(prev, tid))
                                }
                                className={toolbarBtn}
                              >
                                <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                title="Geser naik"
                                aria-label={`Geser ${getTableDisplayName(tid)} ke atas`}
                                onClick={() =>
                                  updateActiveLayout((prev) => moveTableUp(prev, tid))
                                }
                                className={toolbarBtn}
                              >
                                <ArrowUp className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                title="Geser turun"
                                aria-label={`Geser ${getTableDisplayName(tid)} ke bawah`}
                                onClick={() =>
                                  updateActiveLayout((prev) => moveTableDown(prev, tid))
                                }
                                className={toolbarBtn}
                              >
                                <ArrowDown className="w-3 h-3" aria-hidden="true" />
                              </button>

                              <select
                                title="Ubah lebar kolom tabel"
                                aria-label={`Lebar tabel ${getTableDisplayName(tid)}`}
                                value={col.span}
                                onChange={(e) =>
                                  updateActiveLayout((prev) =>
                                    setTableColumnSpan(
                                      prev,
                                      tid,
                                      Number(e.target.value) as ColumnSpan
                                    )
                                  )
                                }
                                className="ml-1 h-6 px-1 text-[10px] font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-700"
                              >
                                {SPAN_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>

                              {isCustom &&
                                (confirmDeleteCustomId === tid ? (
                                  <div className="ml-1 inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => deleteCustomTable(tid as `custom_${string}`)}
                                      className="px-1.5 h-6 text-[10px] font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                                    >
                                      Hapus
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteCustomId(null)}
                                      className="px-1 h-6 text-[10px] text-slate-600 hover:text-slate-900 cursor-pointer"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    title="Hapus tabel baru ini"
                                    aria-label={`Hapus tabel ${getTableDisplayName(tid)}`}
                                    onClick={() => setConfirmDeleteCustomId(tid)}
                                    className="ml-0.5 w-6 h-6 inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                ))}
                            </div>
                          </div>

                          {/* Live Table Mirror */}
                          <div className="p-2">{renderEditableTableContent(tid)}</div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Bottom quick action to add another table */}
        <div
          className={`mt-8 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3 ${
            isMonitoringTab || isSalesBotolTab || isWasteRerunTab || isPersentaseTab || isDsaTab || isExcelExportTab || isFileNamesTab
              ? 'justify-end'
              : 'justify-between'
          }`}
        >
          {!isMonitoringTab && !isSalesBotolTab && !isWasteRerunTab && !isPersentaseTab && !isDsaTab && !isExcelExportTab && !isFileNamesTab && (
            <button
              type="button"
              onClick={handleAddCustomTable}
              className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium text-slate-700 bg-white border border-dashed border-slate-400 hover:border-slate-800 hover:text-slate-950 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Tabel Baru
            </button>
          )}

          <button
            type="submit"
            className="h-10 px-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            Simpan Pengaturan
          </button>
        </div>
      </section>

      {editingCell && (
        <Suspense fallback={null}>
          <CellFormulaModal
            cellId={editingCell.cellId}
            cellDisplayTitle={editingCell.title}
            isExtraPageCell={editingCell.isExtraPage}
            rule={draftFormulas[editingCell.cellId]}
            allFormulas={draftFormulas}
            settings={draft}
            entries={entries}
            onApply={handleApplyCellFormula}
            onClose={() => setEditingCell(null)}
          />
        </Suspense>
      )}
    </form>
  );
};
