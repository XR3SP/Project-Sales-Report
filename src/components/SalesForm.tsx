import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, RotateCcw, X } from 'lucide-react';
import {
  CardRow,
  CupValues,
  ExtraMenuData,
  GramasiData,
  SalesEntry,
  SalesSummaryFigures,
  VoucherRow,
} from '../types/sales';
import {
  cloneCups,
  cloneExtraMenu,
  cloneGramasi,
  createDefaultCardRows,
  createDefaultVoucherRows,
  createEmptyCups,
  createEmptyExtraMenu,
  createEmptyGramasi,
  getExtraMenuTotal,
  getTodayISO,
  getTotalUnits,
} from '../utils/salesStorage';
import { CupsMatrixInput } from './CupsMatrixInput';
import { AdditionalTableInput } from './AdditionalTableInput';
import { SmoothiesCollagenTable, YogulatoTables } from './ExtraMenuSection';
import { SalesSummaryTable } from './SalesSummaryTable';
import { RtbGrbTable } from './RtbGrbTable';
import { VoucherListSection } from './VoucherListSection';
import { CardListSection } from './CardListSection';
import { GramasiStockTable, GramasiUpperTable } from './GramasiSection';
import { CustomTableInput } from './CustomTableInput';
import { AppSettings, LayoutTableId } from '../types/settings';
import { getColSpanClass } from '../utils/settingsStorage';
import { FormulaConfig } from '../types/formula';
import {
  applyComputedFormulasToCustomTables,
  applyComputedFormulasToGramasi,
  applyComputedFormulasToSummary,
  evaluateAllFormulas,
  parseDecimal,
} from '../utils/formulaEngine';

export interface SalesFormPayload {
  date: string;
  cups: CupValues;
  totalUnits: number;
  summary: SalesSummaryFigures;
  vouchers: VoucherRow[];
  cards: CardRow[];
  totalVoucher: number;
  totalCard: number;
  voucherCardTotal: number;
  edcDiff: number;
  nettSales: number;
  gramasi: GramasiData;
  extraMenu: ExtraMenuData;
  customTables?: Record<string, Record<string, number[]>>;
  grbtl?: number;
  rtbtl?: number;
  note: string;
}

interface SalesFormProps {
  editingEntry: SalesEntry | null;
  settings: AppSettings;
  formulas: FormulaConfig;
  onSubmit: (payload: SalesFormPayload, editingId: string | null) => void;
  onCancelEdit: () => void;
  dateInputRef?: React.RefObject<HTMLInputElement | null>;
}

interface FormErrors {
  date?: string;
  cups?: string;
  sales?: string;
}

function emptySummary(): SalesSummaryFigures {
  return {
    grossSales: 0,
    tiket: 0,
    discount: 0,
    cash: 0,
    cardEdc: 0,
  };
}

export const SalesForm: React.FC<SalesFormProps> = ({
  editingEntry,
  settings,
  formulas,
  onSubmit,
  onCancelEdit,
  dateInputRef,
}) => {
  const [date, setDate] = useState<string>(getTodayISO());
  const [note, setNote] = useState<string>('');
  const [cups, setCups] = useState<CupValues>(() => createEmptyCups());
  const [summary, setSummary] = useState<SalesSummaryFigures>(() => emptySummary());
  const [vouchers, setVouchers] = useState<VoucherRow[]>(() => createDefaultVoucherRows());
  const [cards, setCards] = useState<CardRow[]>(() => createDefaultCardRows());
  const [gramasi, setGramasi] = useState<GramasiData>(() => createEmptyGramasi());
  const [extraMenu, setExtraMenu] = useState<ExtraMenuData>(() => createEmptyExtraMenu());
  const [manualGrbtl, setManualGrbtl] = useState<string>('');
  const [manualRtbtl, setManualRtbtl] = useState<string>('');
  const [customTableValues, setCustomTableValues] = useState<
    Record<string, Record<string, number[]>>
  >({});
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (editingEntry) {
      setDate(editingEntry.date);
      setNote(editingEntry.note);
      setCups(cloneCups(editingEntry.cups));
      setSummary({ ...editingEntry.summary });
      setVouchers(
        editingEntry.vouchers.length > 0
          ? editingEntry.vouchers.map((v) => ({ ...v }))
          : createDefaultVoucherRows()
      );
      setCards(
        editingEntry.cards.length > 0
          ? editingEntry.cards.map((c) => ({ ...c }))
          : createDefaultCardRows()
      );
      setGramasi(cloneGramasi(editingEntry.gramasi));
      setExtraMenu(cloneExtraMenu(editingEntry.extraMenu));
      setManualGrbtl(editingEntry.grbtl !== undefined ? String(editingEntry.grbtl) : '');
      setManualRtbtl(editingEntry.rtbtl !== undefined ? String(editingEntry.rtbtl) : '');
      setCustomTableValues(
        editingEntry.customTables
          ? JSON.parse(JSON.stringify(editingEntry.customTables))
          : {}
      );
      setErrors({});
    }
  }, [editingEntry]);

  const totalVoucher = vouchers.reduce((sum, row) => sum + row.amount, 0);
  const totalCard = cards.reduce((sum, row) => sum + row.amount, 0);

  const computedFormulaValues = useMemo(() => {
    const { values } = evaluateAllFormulas(
      formulas,
      {
        cups,
        extraMenu,
        gramasi,
        summary,
        totalVoucher,
        totalCard,
        grbtl: parseDecimal(manualGrbtl, 0),
        rtbtl: parseDecimal(manualRtbtl, 0),
        customTables: customTableValues,
        entryCount: 1,
      },
      settings
    );
    return values;
  }, [
    formulas,
    cups,
    extraMenu,
    gramasi,
    summary,
    totalVoucher,
    totalCard,
    manualGrbtl,
    manualRtbtl,
    customTableValues,
    settings,
  ]);

  const resetForm = () => {
    setDate(getTodayISO());
    setNote('');
    setCups(createEmptyCups());
    setSummary(emptySummary());
    setVouchers(createDefaultVoucherRows());
    setCards(createDefaultCardRows());
    setGramasi(createEmptyGramasi());
    setExtraMenu(createEmptyExtraMenu());
    setManualGrbtl('');
    setManualRtbtl('');
    setCustomTableValues({});
    setErrors({});
  };

  const handleReset = () => {
    if (editingEntry) {
      onCancelEdit();
    }
    resetForm();
  };

  const hasCustomInput = () =>
    Object.values(customTableValues).some((rows) =>
      Object.values(rows).some((arr) => arr.some((n) => n > 0))
    );

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (!date.trim()) {
      nextErrors.date = 'Tanggal wajib diisi.';
    }
    const resolvedSummaryCheck = applyComputedFormulasToSummary(summary, computedFormulaValues);
    const resolvedNettCheck =
      computedFormulaValues.summary_nettSales !== undefined
        ? Math.round(computedFormulaValues.summary_nettSales)
        : resolvedSummaryCheck.grossSales;
    const totalUnits = getTotalUnits(cups);
    const extraUnits = getExtraMenuTotal(extraMenu);
    const hasMoneyInput =
      resolvedSummaryCheck.grossSales > 0 ||
      resolvedSummaryCheck.cash > 0 ||
      resolvedSummaryCheck.cardEdc > 0 ||
      resolvedNettCheck > 0 ||
      totalVoucher > 0 ||
      totalCard > 0;

    if (totalUnits <= 0 && extraUnits <= 0 && !hasMoneyInput && !hasCustomInput()) {
      nextErrors.cups = 'Isi minimal satu produk terjual pada tabel CUPS atau Menu Tambahan.';
      nextErrors.sales = 'Isi nominal penjualan pada Ringkasan Sales, Voucher, atau Card.';
    }
    return nextErrors;
  };

  const handleFormKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const isEnter = event.key === 'Enter';
    const isArrowUp = event.key === 'ArrowUp';
    const isArrowDown = event.key === 'ArrowDown';
    const isArrowLeft = event.key === 'ArrowLeft';
    const isArrowRight = event.key === 'ArrowRight';
    if (!isEnter && !isArrowUp && !isArrowDown && !isArrowLeft && !isArrowRight) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (!target) return;

    const tag = target.tagName;
    if (tag === 'TEXTAREA' || tag === 'BUTTON') return;
    if (tag !== 'INPUT') return;

    const inputEl = target as HTMLInputElement;
    if (inputEl.type === 'submit' || inputEl.type === 'button') return;

    // Let native date picker use arrow keys to adjust day/month/year
    if (!isEnter && inputEl.type === 'date') return;

    const isEditableInput = (el: Element | null): el is HTMLInputElement => {
      if (!el || el.tagName !== 'INPUT') return false;
      const inp = el as HTMLInputElement;
      if (inp.disabled || inp.readOnly) return false;
      if (inp.type === 'hidden' || inp.type === 'submit' || inp.type === 'button') return false;
      return inp.offsetParent !== null;
    };

    const focusAndSelect = (inp: HTMLInputElement) => {
      inp.focus();
      if (inp.type !== 'date' && inp.type !== 'checkbox' && inp.type !== 'radio') {
        try {
          inp.select();
        } catch {
          // Ignore browsers that disallow select() on certain input types
        }
      }
    };

    const shouldMoveHorizontal = (dir: 1 | -1): boolean => {
      // Number inputs do not expose selectionStart/End in browsers, so move cell directly
      if (inputEl.type === 'number' || inputEl.type === 'checkbox' || inputEl.type === 'radio') {
        return true;
      }
      const len = inputEl.value.length;
      if (len === 0) return true;
      try {
        const start = inputEl.selectionStart;
        const end = inputEl.selectionEnd;
        if (start === null || end === null) return true;
        // If entire text is selected (e.g. just jumped here), allow moving to adjacent cell
        if (start === 0 && end === len) return true;
        // Otherwise only jump when caret is at the edge
        return dir === 1 ? start === len && end === len : start === 0 && end === 0;
      } catch {
        return true;
      }
    };

    const td = inputEl.closest('td, th') as HTMLTableCellElement | null;
    const tr = inputEl.closest('tr') as HTMLTableRowElement | null;
    const tbody = tr?.closest('tbody');

    const getEditableInCell = (
      row: HTMLTableRowElement | undefined,
      cIdx: number
    ): HTMLInputElement | null => {
      const cell = row?.cells[cIdx];
      if (!cell) return null;
      const candidate = cell.querySelector('input');
      return isEditableInput(candidate) ? candidate : null;
    };

    // Handle Left / Right horizontal cell navigation inside tables
    if (isArrowLeft || isArrowRight) {
      if (!td || !tr || !tbody) return;
      const hDir: 1 | -1 = isArrowRight ? 1 : -1;
      if (!shouldMoveHorizontal(hDir)) return;

      event.preventDefault();
      const colIndex = td.cellIndex;
      for (let c = colIndex + hDir; c >= 0 && c < tr.cells.length; c += hDir) {
        const nextInSameRow = getEditableInCell(tr, c);
        if (nextInSameRow) {
          focusAndSelect(nextInSameRow);
          return;
        }
      }
      return;
    }

    // Handle Enter, ArrowUp, ArrowDown
    event.preventDefault();
    const dir: 1 | -1 = isArrowUp || (isEnter && event.shiftKey) ? -1 : 1;

    // Inside a table: move down/up in the same column, skipping locked/non-editable cells
    if (td && tr && tbody) {
      const colIndex = td.cellIndex;
      const rows = Array.from(tbody.querySelectorAll(':scope > tr')) as HTMLTableRowElement[];
      const rowIndex = rows.indexOf(tr);

      // 1. Next/previous row in the same column
      for (let r = rowIndex + dir; r >= 0 && r < rows.length; r += dir) {
        const nextInSameCol = getEditableInCell(rows[r], colIndex);
        if (nextInSameCol) {
          focusAndSelect(nextInSameCol);
          return;
        }
      }

      // 2. For Enter only, wrap to top/bottom of the next/previous column in the same table
      if (isEnter) {
        const maxCols = rows.reduce((max, row) => Math.max(max, row.cells.length), 0);
        for (let c = colIndex + dir; c >= 0 && c < maxCols; c += dir) {
          const start = dir === 1 ? 0 : rows.length - 1;
          const end = dir === 1 ? rows.length : -1;
          for (let r = start; r !== end; r += dir) {
            const nextInOtherCol = getEditableInCell(rows[r], c);
            if (nextInOtherCol) {
              focusAndSelect(nextInOtherCol);
              return;
            }
          }
        }
      } else {
        // ArrowUp/ArrowDown at top/bottom edge of a table: stay inside the table cleanly
        return;
      }
    }

    // 3. Outside a table or Enter at the end of a table: move to next/previous editable input in form
    if (!isEnter) return;
    const form = event.currentTarget;
    const allInputs = Array.from(form.querySelectorAll('input')).filter(isEditableInput);
    const currentIdx = allInputs.indexOf(inputEl);
    if (currentIdx !== -1) {
      const nextIdx = currentIdx + dir;
      if (nextIdx >= 0 && nextIdx < allInputs.length) {
        focusAndSelect(allInputs[nextIdx]);
      }
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const cleanedCups = cloneCups(cups);
    const cleanedVouchers = vouchers.filter((v) => v.amount > 0);
    const cleanedCards = cards.filter((c) => c.amount > 0 || c.extra.trim() !== '');
    const calcTotalVoucher = cleanedVouchers.reduce((sum, v) => sum + v.amount, 0);
    const calcTotalCard = cleanedCards.reduce((sum, c) => sum + c.amount, 0);
    const voucherCardTotal = calcTotalVoucher + calcTotalCard;

    const resolvedSummary = applyComputedFormulasToSummary(
      { ...summary, discount: 0 },
      computedFormulaValues
    );
    const edcDiff = resolvedSummary.cardEdc - voucherCardTotal;
    const nettSales =
      computedFormulaValues.summary_nettSales !== undefined
        ? Math.round(computedFormulaValues.summary_nettSales)
        : resolvedSummary.grossSales;

    const resolvedGramasi = applyComputedFormulasToGramasi(
      cloneGramasi(gramasi),
      computedFormulaValues
    );
    const resolvedCustomTables = applyComputedFormulasToCustomTables(
      customTableValues,
      computedFormulaValues,
      settings
    );

    onSubmit(
      {
        date: date.trim(),
        cups: cleanedCups,
        totalUnits: getTotalUnits(cleanedCups),
        summary: resolvedSummary,
        vouchers: cleanedVouchers,
        cards: cleanedCards,
        totalVoucher: calcTotalVoucher,
        totalCard: calcTotalCard,
        voucherCardTotal,
        edcDiff,
        nettSales,
        gramasi: resolvedGramasi,
        extraMenu: cloneExtraMenu(extraMenu),
        customTables:
          Object.keys(resolvedCustomTables).length > 0 ? resolvedCustomTables : undefined,
        grbtl:
          computedFormulaValues.grbtl !== undefined
            ? computedFormulaValues.grbtl
            : manualGrbtl.trim() && Number.isFinite(Number(manualGrbtl))
              ? Number(manualGrbtl)
              : undefined,
        rtbtl:
          computedFormulaValues.rtbtl !== undefined
            ? computedFormulaValues.rtbtl
            : manualRtbtl.trim() && Number.isFinite(Number(manualRtbtl))
              ? Number(manualRtbtl)
              : undefined,
        note: note.trim(),
      },
      editingEntry ? editingEntry.id : null
    );

    resetForm();
  };

  const renderLayoutTable = (tableId: LayoutTableId) => {
    switch (tableId) {
      case 'cups':
        return (
          <CupsMatrixInput
            value={cups}
            settings={settings}
            onChange={(next) => {
              setCups(next);
              if (errors.cups && getTotalUnits(next) > 0) {
                setErrors((prev) => ({ ...prev, cups: undefined, sales: undefined }));
              }
            }}
            error={errors.cups}
          />
        );
      case 'additional':
        return (
          <AdditionalTableInput
            value={cups}
            settings={settings}
            onChangeRow={(rowKey, qty) => {
              const nextCups: CupValues = {
                ...cups,
                [rowKey]: {
                  ...(cups[rowKey] ?? { black: 0, white: 0, other: 0 }),
                  black: qty,
                },
              };
              setCups(nextCups);
              if (errors.cups && getTotalUnits(nextCups) > 0) {
                setErrors((prev) => ({ ...prev, cups: undefined, sales: undefined }));
              }
            }}
          />
        );
      case 'smoothies_collagen':
        return (
          <SmoothiesCollagenTable
            value={extraMenu}
            settings={settings}
            onChange={(next) => {
              setExtraMenu(next);
              if (errors.cups && getExtraMenuTotal(next) > 0) {
                setErrors((prev) => ({ ...prev, cups: undefined, sales: undefined }));
              }
            }}
          />
        );
      case 'yogulato':
        return (
          <YogulatoTables
            value={extraMenu}
            settings={settings}
            onChange={(next) => {
              setExtraMenu(next);
              if (errors.cups && getExtraMenuTotal(next) > 0) {
                setErrors((prev) => ({ ...prev, cups: undefined, sales: undefined }));
              }
            }}
          />
        );
      case 'gramasi_upper':
        return (
          <GramasiUpperTable
            value={gramasi}
            onChange={setGramasi}
            settings={settings}
            formulas={formulas}
            computedValues={computedFormulaValues}
          />
        );
      case 'gramasi_stock':
        return (
          <GramasiStockTable
            value={gramasi}
            onChange={setGramasi}
            settings={settings}
            formulas={formulas}
            computedValues={computedFormulaValues}
          />
        );
      case 'summary':
        return (
          <SalesSummaryTable
            value={summary}
            settings={settings}
            formulas={formulas}
            computedValues={computedFormulaValues}
            onChange={(next) => {
              setSummary(next);
              if (errors.sales) {
                setErrors((prev) => ({ ...prev, sales: undefined, cups: undefined }));
              }
            }}
            error={errors.sales}
          />
        );
      case 'rtb_grb':
        return (
          <RtbGrbTable
            settings={settings}
            formulas={formulas}
            grbtl={computedFormulaValues.grbtl ?? null}
            rtbtl={computedFormulaValues.rtbtl ?? null}
            manualGrbtl={manualGrbtl}
            manualRtbtl={manualRtbtl}
            onChangeGrbtl={setManualGrbtl}
            onChangeRtbtl={setManualRtbtl}
          />
        );
      case 'voucher':
        return (
          <VoucherListSection
            rows={vouchers}
            settings={settings}
            onChange={(next) => {
              setVouchers(next);
              if (errors.sales) {
                setErrors((prev) => ({ ...prev, sales: undefined, cups: undefined }));
              }
            }}
          />
        );
      case 'card':
        return (
          <CardListSection
            rows={cards}
            settings={settings}
            onChange={(next) => {
              setCards(next);
              if (errors.sales) {
                setErrors((prev) => ({ ...prev, sales: undefined, cups: undefined }));
              }
            }}
          />
        );
      default: {
        const cfg = settings.customTables.find((t) => t.id === tableId);
        if (!cfg) return null;
        return (
          <CustomTableInput
            config={cfg}
            values={customTableValues[cfg.id] ?? {}}
            formulas={formulas}
            computedValues={computedFormulaValues}
            settings={settings}
            onChange={(nextRows) => {
              setCustomTableValues((prev) => ({ ...prev, [cfg.id]: nextRows }));
              if (errors.cups) {
                setErrors((prev) => ({ ...prev, cups: undefined, sales: undefined }));
              }
            }}
          />
        );
      }
    }
  };

  const isEditing = Boolean(editingEntry);

  return (
    <section
      id="input-laporan"
      aria-labelledby="form-heading"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <h2 id="form-heading" className="text-lg font-semibold tracking-tight text-slate-900">
            {isEditing ? 'Ubah Laporan Penjualan' : settings.pageLabels?.formCardTitle || 'Form Sales Report'}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {isEditing
              ? 'Perbarui data produk terjual, ringkasan sales, voucher, atau card lalu simpan.'
              : 'Lengkapi tanggal, produk terjual (CUPS), ringkasan sales, serta rincian Voucher dan Card.'}
          </p>
        </div>
        {isEditing && (
          <button
            type="button"
            onClick={handleReset}
            aria-label="Batalkan perubahan"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Batal Ubah
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} onKeyDown={handleFormKeyDown} noValidate className="mt-5 space-y-8">
        {/* Tanggal & Catatan */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div className="md:col-span-4">
            <label htmlFor="sales-date" className="block text-sm font-medium text-slate-700 mb-1.5">
              {settings.pageLabels?.dateLabel || 'Tanggal'}
            </label>
            <input
              ref={dateInputRef}
              id="sales-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              className={`w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border rounded-lg text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:border-teal-700 ${
                errors.date ? 'border-red-500' : 'border-slate-300 hover:border-slate-400'
              }`}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'sales-date-error' : undefined}
            />
            {errors.date && (
              <p id="sales-date-error" className="mt-1 text-xs text-red-600">
                {errors.date}
              </p>
            )}
          </div>

          <div className="md:col-span-8">
            <label htmlFor="sales-note" className="block text-sm font-medium text-slate-700 mb-1.5">
              {settings.pageLabels?.noteLabel || 'Catatan / Shift'}{' '}
              <span className="text-slate-400 font-normal">(opsional)</span>
            </label>
            <input
              id="sales-note"
              type="text"
              maxLength={180}
              value={note}
              placeholder="Contoh: Shift pagi, nama kasir, outlet, atau keterangan selisih"
              onChange={(e) => setNote(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 hover:border-slate-400 rounded-lg text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:border-teal-700"
            />
          </div>
        </div>

        {/* Tata letak tabel dinamis mengikuti halaman Pengaturan */}
        {settings.layout.map((band, bandIdx) => (
          <div
            key={band.id}
            className={`grid grid-cols-1 lg:grid-cols-12 gap-5 items-start ${
              bandIdx > 0 ? 'pt-6 border-t border-slate-200' : ''
            }`}
          >
            {band.columns.map((col) => (
              <div key={col.id} className={`${getColSpanClass(col.span)} space-y-4`}>
                {col.tables.map((tid) => (
                  <React.Fragment key={tid}>{renderLayoutTable(tid)}</React.Fragment>
                ))}
              </div>
            ))}
          </div>
        ))}

        {/* Actions */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="h-10 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-1"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Reset Form
          </button>
          <button
            type="submit"
            className="h-10 px-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            {isEditing ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                Simpan Perubahan
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                Simpan Laporan
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
};
