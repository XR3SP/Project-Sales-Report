import React, { useMemo } from 'react';
import { Lock, Pencil } from 'lucide-react';
import { AppSettings, MonitoringLabelsSetting } from '../types/settings';
import {
  FormulaConfig,
  MONITORING_FORMULA_GROUPS,
  makeMonitoringCellId,
} from '../types/formula';
import { MONITORING_RAW_MATERIALS } from '../types/monitoring';
import { isFormulaCellActive } from '../utils/formulaStorage';
import {
  formatRuleExpression,
  getFormulaTargetLabel,
  getMonitoringSubOptions,
} from '../utils/formulaEngine';

interface MonitoringSettingsEditorProps {
  settings: AppSettings;
  formulas: FormulaConfig;
  renderCellModeButton: (
    cellId: string,
    displayTitle: string,
    isExtraPage?: boolean
  ) => React.ReactNode;
  onEditCell: (cellId: string, title: string) => void;
  onUpdateMonitoringLabels: (
    updater: (prev: MonitoringLabelsSetting) => MonitoringLabelsSetting
  ) => void;
}

const lightHeaderInput =
  'w-full min-w-0 h-7 px-1 text-center text-[11px] font-bold bg-transparent text-black border border-transparent hover:border-slate-900/25 focus:border-slate-900 focus:bg-white/80 rounded transition-colors focus-visible:outline-none';

const lightLeftInput =
  'w-full min-w-0 h-7 px-1.5 text-left text-[11px] font-bold bg-transparent text-black border border-transparent hover:border-slate-900/25 focus:border-slate-900 focus:bg-white/80 rounded transition-colors focus-visible:outline-none';

const darkHeaderInput =
  'w-full min-w-0 h-7 px-1 text-center text-[11px] font-bold bg-transparent text-white border border-transparent hover:border-white/40 focus:border-white focus:bg-slate-800 rounded transition-colors focus-visible:outline-none';

export const MonitoringSettingsEditor: React.FC<MonitoringSettingsEditorProps> = ({
  settings,
  formulas,
  renderCellModeButton,
  onEditCell,
  onUpdateMonitoringLabels,
}) => {
  const ml = settings.monitoringLabels;

  const vLabels = useMemo(() => {
    const b = settings.gramasi.rows.black?.trim().toUpperCase();
    const w = settings.gramasi.rows.white?.trim().toUpperCase();
    const o = settings.gramasi.rows.extra?.trim().toUpperCase();
    return {
      bs: ml.variantBs ?? (!b || b === 'BLACK' ? 'BS' : b),
      wz: ml.variantWz ?? (!w || w === 'WHITE' ? 'WZ/WS' : w),
      other: ml.variantOther ?? (o || '?'),
    };
  }, [ml.variantBs, ml.variantWz, ml.variantOther, settings.gramasi.rows]);

  const activeMonFormulas = useMemo(() => {
    const list: { cellId: string; title: string; expr: string }[] = [];
    for (const grp of MONITORING_FORMULA_GROUPS) {
      const subs = getMonitoringSubOptions(grp.kind, settings);
      for (const sub of subs) {
        const cid = makeMonitoringCellId(grp.key, sub.key);
        if (isFormulaCellActive(formulas, cid)) {
          list.push({
            cellId: cid,
            title: getFormulaTargetLabel(cid, settings),
            expr: formatRuleExpression(formulas, cid, settings),
          });
        }
      }
    }
    return list;
  }, [formulas, settings]);

  const updateGroupLabel = (key: keyof MonitoringLabelsSetting['groups'], value: string) => {
    onUpdateMonitoringLabels((prev) => ({
      ...prev,
      groups: {
        ...prev.groups,
        [key]: value,
      },
    }));
  };

  const updateRawMaterialLabel = (
    key: keyof MonitoringLabelsSetting['rawMaterials'],
    value: string
  ) => {
    onUpdateMonitoringLabels((prev) => ({
      ...prev,
      rawMaterials: {
        ...prev.rawMaterials,
        [key]: value,
      },
    }));
  };

  const block1Triplets: {
    key: keyof MonitoringLabelsSetting['groups'];
    label: string;
  }[] = [
    { key: 'produksiBatch', label: ml.groups.produksiBatch },
    { key: 'transferInBtl', label: ml.groups.transferInBtl },
    { key: 'transferOutBtl', label: ml.groups.transferOutBtl },
  ];

  const block2Triplets: {
    key: keyof MonitoringLabelsSetting['groups'];
    label: string;
  }[] = [
    { key: 'transferInGram', label: ml.groups.transferInGram },
    { key: 'produksiFisik', label: ml.groups.produksiFisik },
    { key: 'perhitunganSistem', label: ml.groups.perhitunganSistem },
    { key: 'penjualan', label: ml.groups.penjualan },
  ];

  const stockAktualGroups: {
    key: 'stockAktualBs' | 'stockAktualWz' | 'stockAktualOther';
    label: string;
    isDark: boolean;
    tdCls: string;
  }[] = [
    {
      key: 'stockAktualBs',
      label: ml.groups.stockAktualBs,
      isDark: true,
      tdCls: 'bg-black text-white',
    },
    {
      key: 'stockAktualWz',
      label: ml.groups.stockAktualWz,
      isDark: false,
      tdCls: 'bg-white text-black',
    },
    {
      key: 'stockAktualOther',
      label: ml.groups.stockAktualOther,
      isDark: false,
      tdCls: 'bg-[#FF9999] text-black',
    },
  ];

  const block3Triplets: {
    key: keyof MonitoringLabelsSetting['groups'];
    label: string;
  }[] = [
    { key: 'totalStock', label: ml.groups.totalStock },
    { key: 'rerunQty', label: ml.groups.rerunQty },
    { key: 'selisihPenjualan', label: ml.groups.selisihPenjualan },
    { key: 'aktualVsSistemQty', label: ml.groups.aktualVsSistemQty },
    { key: 'konversiBotol', label: ml.groups.konversiBotol },
  ];

  const usageSubs = [
    { k: 'bs', l: vLabels.bs, isDark: true, cls: 'bg-black text-white', field: 'variantBs' as const },
    { k: 'bsPct', l: '%', isDark: false, cls: 'bg-white text-black', field: null },
    { k: 'wz', l: vLabels.wz, isDark: false, cls: 'bg-white text-black', field: 'variantWz' as const },
    { k: 'wzPct', l: '%', isDark: false, cls: 'bg-white text-black', field: null },
    {
      k: 'other',
      l: vLabels.other,
      isDark: false,
      cls: 'bg-white text-black',
      field: 'variantOther' as const,
    },
    { k: 'otherPct', l: '%', isDark: false, cls: 'bg-white text-black', field: null },
  ];

  const renderTripletSubHeads = (prefix: string) => (
    <React.Fragment key={`subhdr-${prefix}`}>
      <th className="bg-black text-white border border-black p-0.5 text-center font-bold min-w-[78px]">
        <input
          type="text"
          maxLength={20}
          aria-label={`Subheader varian 1 ${prefix}`}
          value={ml.variantBs}
          onChange={(e) =>
            onUpdateMonitoringLabels((prev) => ({ ...prev, variantBs: e.target.value }))
          }
          className={darkHeaderInput}
        />
      </th>
      <th className="bg-white text-black border border-black p-0.5 text-center font-bold min-w-[78px]">
        <input
          type="text"
          maxLength={20}
          aria-label={`Subheader varian 2 ${prefix}`}
          value={ml.variantWz}
          onChange={(e) =>
            onUpdateMonitoringLabels((prev) => ({ ...prev, variantWz: e.target.value }))
          }
          className={lightHeaderInput}
        />
      </th>
      <th className="bg-white text-black border border-black p-0.5 text-center font-bold min-w-[74px]">
        <input
          type="text"
          maxLength={20}
          aria-label={`Subheader varian 3 ${prefix}`}
          value={ml.variantOther}
          onChange={(e) =>
            onUpdateMonitoringLabels((prev) => ({ ...prev, variantOther: e.target.value }))
          }
          className={lightHeaderInput}
        />
      </th>
    </React.Fragment>
  );

  const renderTripletFxCells = (grp: { key: string; label: string }) => (
    <React.Fragment key={`fxgrp-${grp.key}`}>
      {[
        { k: 'bs', l: vLabels.bs || 'BS' },
        { k: 'wz', l: vLabels.wz || 'WZ/WS' },
        { k: 'other', l: vLabels.other || '?' },
      ].map((sub) => {
        const cid = makeMonitoringCellId(grp.key, sub.k);
        return (
          <td key={`fx-${cid}`} className="border border-black p-0">
            {renderCellModeButton(cid, `${grp.label} [${sub.l}]`, false)}
          </td>
        );
      })}
    </React.Fragment>
  );

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto border border-slate-300 rounded-lg bg-white">
        <table className="w-max border-collapse text-[11px]">
          <thead>
            {/* Row 1: Top Banners */}
            <tr>
              <th className="sticky left-0 z-20 bg-white text-black border-r border-slate-200 p-1 text-left font-bold min-w-[160px]">
                <input
                  type="text"
                  maxLength={35}
                  aria-label="Header Bagian Tabel"
                  value={ml.tabColumnHeader}
                  onChange={(e) =>
                    onUpdateMonitoringLabels((prev) => ({
                      ...prev,
                      tabColumnHeader: e.target.value,
                    }))
                  }
                  className={lightLeftInput}
                />
              </th>
              <th
                colSpan={9}
                className="bg-[#ED7D31] text-black border border-black p-0.5 text-center font-bold"
              >
                <input
                  type="text"
                  maxLength={80}
                  aria-label="Banner Wajib Diisi Produksi"
                  value={ml.bannerProduksi}
                  onChange={(e) =>
                    onUpdateMonitoringLabels((prev) => ({
                      ...prev,
                      bannerProduksi: e.target.value,
                    }))
                  }
                  className={lightHeaderInput}
                />
              </th>
              <th className="w-4 bg-white border-0" aria-hidden="true" />
              <th
                colSpan={9}
                className="bg-white text-black border border-black p-0.5 text-center font-bold"
              >
                <input
                  type="text"
                  maxLength={60}
                  aria-label="Banner Perhitungan Hasil Jadi"
                  value={ml.bannerHasilJadi}
                  onChange={(e) =>
                    onUpdateMonitoringLabels((prev) => ({
                      ...prev,
                      bannerHasilJadi: e.target.value,
                    }))
                  }
                  className={lightHeaderInput}
                />
              </th>
              <th colSpan={3} className="bg-white border-0" aria-hidden="true" />
              <th
                colSpan={6}
                className="bg-[#ED7D31] text-black border border-black p-0.5 text-center font-bold"
              >
                <input
                  type="text"
                  maxLength={40}
                  aria-label="Banner Wajib Diisi 1"
                  value={ml.bannerWajib1}
                  onChange={(e) =>
                    onUpdateMonitoringLabels((prev) => ({ ...prev, bannerWajib1: e.target.value }))
                  }
                  className={lightHeaderInput}
                />
              </th>
              <th colSpan={3} className="bg-white border-0" aria-hidden="true" />
              <th
                colSpan={3}
                className="bg-[#ED7D31] text-black border border-black p-0.5 text-center font-bold"
              >
                <input
                  type="text"
                  maxLength={40}
                  aria-label="Banner Wajib Diisi 2"
                  value={ml.bannerWajib2}
                  onChange={(e) =>
                    onUpdateMonitoringLabels((prev) => ({ ...prev, bannerWajib2: e.target.value }))
                  }
                  className={lightHeaderInput}
                />
              </th>
              <th
                colSpan={6}
                className="bg-white text-black border border-black p-0.5 text-center font-bold"
              >
                <input
                  type="text"
                  maxLength={40}
                  aria-label="Banner Selisih"
                  value={ml.bannerSelisih}
                  onChange={(e) =>
                    onUpdateMonitoringLabels((prev) => ({
                      ...prev,
                      bannerSelisih: e.target.value,
                    }))
                  }
                  className={lightHeaderInput}
                />
              </th>
              <th colSpan={3} className="bg-white border-0" aria-hidden="true" />
              <th className="w-4 bg-white border-0" aria-hidden="true" />
              <th colSpan={12} className="bg-white border-0" aria-hidden="true" />
              <th
                colSpan={21}
                className="bg-white text-black border border-black p-0.5 text-center font-bold"
              >
                <input
                  type="text"
                  maxLength={60}
                  aria-label="Banner Penggunaan Bahan Baku"
                  value={ml.bannerBahanBaku}
                  onChange={(e) =>
                    onUpdateMonitoringLabels((prev) => ({
                      ...prev,
                      bannerBahanBaku: e.target.value,
                    }))
                  }
                  className={lightHeaderInput}
                />
              </th>
            </tr>

            {/* Row 2: Group Titles */}
            <tr>
              <th
                rowSpan={2}
                className="sticky left-0 z-20 bg-white text-black border border-black p-1 text-left font-bold"
              >
                <input
                  type="text"
                  maxLength={35}
                  aria-label="Header Kolom Harian"
                  value={ml.colHeader}
                  onChange={(e) =>
                    onUpdateMonitoringLabels((prev) => ({ ...prev, colHeader: e.target.value }))
                  }
                  className={lightLeftInput}
                />
              </th>
              {block1Triplets.map((grp) => (
                <th
                  key={grp.key}
                  colSpan={3}
                  className="bg-white text-black border border-black p-1 text-center font-bold"
                >
                  <input
                    type="text"
                    maxLength={45}
                    aria-label={`Header ${grp.key}`}
                    value={grp.label}
                    onChange={(e) => updateGroupLabel(grp.key, e.target.value)}
                    className={lightHeaderInput}
                  />
                </th>
              ))}
              <th className="w-4 bg-white border-0" aria-hidden="true" />
              {block2Triplets.map((grp) => (
                <th
                  key={grp.key}
                  colSpan={3}
                  className="bg-white text-black border border-black p-1 text-center font-bold"
                >
                  <input
                    type="text"
                    maxLength={45}
                    aria-label={`Header ${grp.key}`}
                    value={grp.label}
                    onChange={(e) => updateGroupLabel(grp.key, e.target.value)}
                    className={lightHeaderInput}
                  />
                </th>
              ))}
              {stockAktualGroups.map((stk) => (
                <th
                  key={stk.key}
                  colSpan={2}
                  className={`${stk.tdCls} border border-black p-1 text-center font-bold`}
                >
                  <input
                    type="text"
                    maxLength={40}
                    aria-label={`Header ${stk.key}`}
                    value={stk.label}
                    onChange={(e) => updateGroupLabel(stk.key, e.target.value)}
                    className={stk.isDark ? darkHeaderInput : lightHeaderInput}
                  />
                </th>
              ))}
              {block3Triplets.map((grp) => (
                <th
                  key={grp.key}
                  colSpan={3}
                  className="bg-white text-black border border-black p-1 text-center font-bold leading-tight"
                >
                  <input
                    type="text"
                    maxLength={50}
                    aria-label={`Header ${grp.key}`}
                    value={grp.label}
                    onChange={(e) => updateGroupLabel(grp.key, e.target.value)}
                    className={lightHeaderInput}
                  />
                </th>
              ))}
              <th className="w-4 bg-white border-0" aria-hidden="true" />
              <th
                colSpan={3}
                className="bg-white text-black border border-black p-1 text-center font-bold"
              >
                <input
                  type="text"
                  maxLength={45}
                  aria-label="Header % aktul vs sistem"
                  value={ml.groups.aktualVsSistemPct}
                  onChange={(e) => updateGroupLabel('aktualVsSistemPct', e.target.value)}
                  className={lightHeaderInput}
                />
              </th>
              <th
                colSpan={6}
                className="bg-white text-black border border-black p-1 text-center font-bold"
              >
                <input
                  type="text"
                  maxLength={45}
                  aria-label="Header TOTAL VS USAGE"
                  value={ml.groups.totalVsUsage}
                  onChange={(e) => updateGroupLabel('totalVsUsage', e.target.value)}
                  className={lightHeaderInput}
                />
              </th>
              <th
                colSpan={3}
                className="bg-white text-black border border-black p-1 text-center font-bold"
              >
                <input
                  type="text"
                  maxLength={45}
                  aria-label="Header variance"
                  value={ml.groups.variance}
                  onChange={(e) => updateGroupLabel('variance', e.target.value)}
                  className={lightHeaderInput}
                />
              </th>
              {MONITORING_RAW_MATERIALS.map((rm) => {
                const isDark = rm.headerTone === 'black';
                const cls = isDark
                  ? 'bg-black text-white'
                  : rm.headerTone === 'pink'
                    ? 'bg-[#FF9999] text-black'
                    : 'bg-white text-black';
                return (
                  <th
                    key={rm.key}
                    colSpan={3}
                    className={`${cls} border border-black p-1 text-center font-bold`}
                  >
                    <input
                      type="text"
                      maxLength={45}
                      aria-label={`Header bahan baku ${rm.label}`}
                      value={ml.rawMaterials[rm.key]}
                      onChange={(e) => updateRawMaterialLabel(rm.key, e.target.value)}
                      className={isDark ? darkHeaderInput : lightHeaderInput}
                    />
                  </th>
                );
              })}
            </tr>

            {/* Row 3: Subheaders */}
            <tr>
              {block1Triplets.map((grp) => renderTripletSubHeads(grp.key))}
              <th className="w-4 bg-white border-0" aria-hidden="true" />
              {block2Triplets.map((grp) => renderTripletSubHeads(grp.key))}
              {stockAktualGroups.map((stk) => (
                <React.Fragment key={`sub-${stk.key}`}>
                  <th className="bg-white text-black border border-black p-0.5 text-center font-bold min-w-[66px]">
                    <input
                      type="text"
                      maxLength={15}
                      aria-label={`Subheader BTL ${stk.key}`}
                      value={ml.subBtl}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({ ...prev, subBtl: e.target.value }))
                      }
                      className={lightHeaderInput}
                    />
                  </th>
                  <th className="bg-white text-black border border-black p-0.5 text-center font-bold min-w-[70px]">
                    <input
                      type="text"
                      maxLength={15}
                      aria-label={`Subheader GRAM ${stk.key}`}
                      value={ml.subGram}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({ ...prev, subGram: e.target.value }))
                      }
                      className={lightHeaderInput}
                    />
                  </th>
                </React.Fragment>
              ))}
              {block3Triplets.map((grp) => renderTripletSubHeads(grp.key))}
              <th className="w-4 bg-white border-0" aria-hidden="true" />
              {renderTripletSubHeads('aktualVsSistemPct')}
              {usageSubs.map((u) => (
                <th
                  key={`usage-sub-${u.k}`}
                  className={`${u.cls} border border-black p-0.5 text-center font-bold min-w-[62px]`}
                >
                  {u.field ? (
                    <input
                      type="text"
                      maxLength={20}
                      aria-label={`Subheader TOTAL VS USAGE ${u.k}`}
                      value={ml[u.field]}
                      onChange={(e) => {
                        const fieldKey = u.field!;
                        onUpdateMonitoringLabels((prev) => ({
                          ...prev,
                          [fieldKey]: e.target.value,
                        }));
                      }}
                      className={u.isDark ? darkHeaderInput : lightHeaderInput}
                    />
                  ) : (
                    u.l
                  )}
                </th>
              ))}
              {renderTripletSubHeads('variance')}
              {MONITORING_RAW_MATERIALS.map((rm) => (
                <React.Fragment key={`sub-${rm.key}`}>
                  <th className="bg-[#FFF200] text-black border border-black p-0.5 text-center font-bold min-w-[70px]">
                    <input
                      type="text"
                      maxLength={15}
                      aria-label={`Subheader Stock ${rm.key}`}
                      value={ml.subStock}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({ ...prev, subStock: e.target.value }))
                      }
                      className={lightHeaderInput}
                    />
                  </th>
                  <th className="bg-white text-black border border-black p-0.5 text-center font-bold min-w-[70px]">
                    <input
                      type="text"
                      maxLength={15}
                      aria-label={`Subheader Masuk ${rm.key}`}
                      value={ml.subMasuk}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({ ...prev, subMasuk: e.target.value }))
                      }
                      className={lightHeaderInput}
                    />
                  </th>
                  <th className="bg-white text-black border border-black p-0.5 text-center font-bold min-w-[70px]">
                    <input
                      type="text"
                      maxLength={15}
                      aria-label={`Subheader Terpakai ${rm.key}`}
                      value={ml.subTerpakai}
                      onChange={(e) =>
                        onUpdateMonitoringLabels((prev) => ({
                          ...prev,
                          subTerpakai: e.target.value,
                        }))
                      }
                      className={lightHeaderInput}
                    />
                  </th>
                </React.Fragment>
              ))}
            </tr>
          </thead>

          <tbody>
            <tr>
              <td className="sticky left-0 z-10 bg-slate-50 border border-black p-1 font-semibold text-slate-800 whitespace-nowrap">
                <input
                  type="text"
                  maxLength={35}
                  aria-label="Label baris Formula Kolom"
                  value={ml.fxRowLabel}
                  onChange={(e) =>
                    onUpdateMonitoringLabels((prev) => ({ ...prev, fxRowLabel: e.target.value }))
                  }
                  className={lightLeftInput}
                />
              </td>
              {block1Triplets.map((grp) => renderTripletFxCells(grp))}
              <td className="w-4 bg-white border-0" aria-hidden="true" />
              {block2Triplets.map((grp) => renderTripletFxCells(grp))}
              {stockAktualGroups.map((stk) => (
                <React.Fragment key={`fx-stk-${stk.key}`}>
                  {[
                    { k: 'btl', l: ml.subBtl || 'BTL' },
                    { k: 'gram', l: ml.subGram || 'GRAM' },
                  ].map((sub) => {
                    const cid = makeMonitoringCellId(stk.key, sub.k);
                    return (
                      <td key={`fx-${cid}`} className="border border-black p-0">
                        {renderCellModeButton(cid, `${stk.label} [${sub.l}]`, false)}
                      </td>
                    );
                  })}
                </React.Fragment>
              ))}
              {block3Triplets.map((grp) => renderTripletFxCells(grp))}
              <td className="w-4 bg-white border-0" aria-hidden="true" />
              {renderTripletFxCells({
                key: 'aktualVsSistemPct',
                label: ml.groups.aktualVsSistemPct,
              })}
              {usageSubs.map((u) => {
                const cid = makeMonitoringCellId('totalVsUsage', u.k);
                return (
                  <td key={`fx-${cid}`} className="border border-black p-0">
                    {renderCellModeButton(cid, `${ml.groups.totalVsUsage} [${u.l}]`, false)}
                  </td>
                );
              })}
              {renderTripletFxCells({ key: 'variance', label: ml.groups.variance })}
              {MONITORING_RAW_MATERIALS.map((rm) => (
                <React.Fragment key={`fx-rm-${rm.key}`}>
                  {[
                    { k: 'stock', l: ml.subStock || 'Stock' },
                    { k: 'masuk', l: ml.subMasuk || 'Masuk' },
                    { k: 'terpakai', l: ml.subTerpakai || 'Terpakai' },
                  ].map((sub) => {
                    const cid = makeMonitoringCellId(`rm_${rm.key}`, sub.k);
                    return (
                      <td key={`fx-${cid}`} className="border border-black p-0">
                        {renderCellModeButton(
                          cid,
                          `${ml.rawMaterials[rm.key]} [${sub.l}]`,
                          false
                        )}
                      </td>
                    );
                  })}
                </React.Fragment>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {activeMonFormulas.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {activeMonFormulas.map((item) => (
            <button
              key={item.cellId}
              type="button"
              onClick={() => onEditCell(item.cellId, item.title)}
              className="text-left p-2 rounded-lg bg-slate-50 border border-teal-200 hover:border-teal-500 hover:bg-teal-50/40 transition-colors flex items-start justify-between gap-2 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-950">
                  <Lock className="w-3 h-3 text-teal-700 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.title}</span>
                </div>
                <div className="mt-0.5 text-[11px] font-mono text-slate-600 break-words">
                  = {item.expr}
                </div>
              </div>
              <Pencil className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
