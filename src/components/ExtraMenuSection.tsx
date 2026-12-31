import React from 'react';
import {
  ExtraMenuData,
  SmoothiesCollagenChannelKey,
  SmoothiesCollagenItem,
  YogulatoChannelKey,
  YogulatoGroupKey,
  YogulatoMenuItem,
} from '../types/sales';
import { AppSettings } from '../types/settings';
import { sanitizeDigits } from '../utils/salesStorage';

interface ExtraMenuSectionProps {
  value: ExtraMenuData;
  onChange: (next: ExtraMenuData) => void;
  settings: AppSettings;
}

export const SmoothiesCollagenTable: React.FC<ExtraMenuSectionProps> = ({
  value,
  onChange,
  settings,
}) => {
  const sExtra = settings.extraMenu;
  const rows = sExtra.smoothiesCollagenRows;

  const smoothiesCollagenChannels: { key: SmoothiesCollagenChannelKey; label: string }[] = [
    { key: 'normal', label: sExtra.smoothiesCollagenNormalHeader },
    { key: 'goGrabfood', label: sExtra.smoothiesCollagenFoodHeader },
  ];

  const updateSmoothiesCollagenItem = (
    index: number,
    patch: Partial<SmoothiesCollagenItem>
  ) => {
    const targetLen = sExtra.smoothiesCollagenRows.length;
    const baseList = Array.from({ length: targetLen }, (_, idx) => {
      return value.smoothiesCollagen[idx] ?? { label: '', normal: 0, goGrabfood: 0 };
    });
    baseList[index] = { ...baseList[index], ...patch };
    onChange({
      ...value,
      smoothiesCollagen: baseList,
    });
  };

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-900 bg-white">
      <table className="w-full min-w-[290px] border-collapse table-fixed">
        <thead>
          <tr>
            <th className="w-[46%] py-2 px-2.5 text-left text-[11px] font-semibold tracking-wide whitespace-nowrap border-b border-r border-slate-900 bg-[#e9c8ef] text-slate-950 truncate">
              {sExtra.smoothiesCollagenHeader}
            </th>
            <th className="w-[22%] py-2 px-1 text-center text-[11px] font-semibold tracking-wide whitespace-nowrap border-b border-r border-slate-900 bg-[#e9c8ef] text-slate-950 truncate">
              {sExtra.smoothiesCollagenNormalHeader}
            </th>
            <th className="w-[32%] py-2 px-1 text-center text-[11px] font-semibold tracking-wide whitespace-nowrap border-b border-slate-900 bg-[#e9c8ef] text-slate-950 truncate">
              {sExtra.smoothiesCollagenFoodHeader}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={3} className="py-4 px-3 text-center text-xs text-slate-500 bg-slate-50">
                Belum ada menu. Tambahkan di halaman Pengaturan.
              </td>
            </tr>
          ) : (
            rows.map((rowSetting, index) => {
              const isLastRow = index === rows.length - 1;
              const item = value.smoothiesCollagen[index] ?? {
                label: '',
                normal: 0,
                goGrabfood: 0,
              };
              const label = rowSetting.label || `Menu ${index + 1}`;
              return (
                <tr key={`sc-${index}`}>
                  <th
                    scope="row"
                    className={`h-9 px-2.5 text-left text-[13px] font-medium text-slate-950 bg-[#e5e5e5] border-r border-slate-900 truncate ${
                      isLastRow ? '' : 'border-b'
                    }`}
                    title={label}
                  >
                    {label}
                  </th>
                  {smoothiesCollagenChannels.map((channel, idx) => (
                    <td
                      key={channel.key}
                      className={`p-0 bg-[#d4d4d4] border-slate-900 ${
                        isLastRow ? '' : 'border-b'
                      } ${idx < smoothiesCollagenChannels.length - 1 ? 'border-r' : ''}`}
                    >
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label={`${label} ${channel.label}`}
                        value={item[channel.key] > 0 ? String(item[channel.key]) : ''}
                        placeholder=""
                        onChange={(e) => {
                          const digits = sanitizeDigits(e.target.value).slice(0, 6);
                          updateSmoothiesCollagenItem(index, {
                            [channel.key]: digits ? Number(digits) : 0,
                          });
                        }}
                        className="w-full h-9 px-1 text-center text-sm font-mono font-medium tabular-nums text-slate-950 bg-transparent hover:bg-white/60 focus:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700"
                      />
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};

export const YogulatoTables: React.FC<ExtraMenuSectionProps> = ({
  value,
  onChange,
  settings,
}) => {
  const sExtra = settings.extraMenu;

  const yogulatoChannels: { key: YogulatoChannelKey; label: string }[] = [
    { key: 'normal', label: sExtra.yogulatoNormalHeader },
    { key: 'gofood', label: sExtra.yogulatoGofoodHeader },
    { key: 'grabfood', label: sExtra.yogulatoGrabfoodHeader },
  ];

  const yogulatoGroups: {
    key: YogulatoGroupKey;
    title: string;
    headerClass: string;
    labels: string[];
  }[] = [
    {
      key: 'yogulato100',
      title: sExtra.yogulato100Header,
      headerClass: 'bg-[#fae184] text-slate-950',
      labels: sExtra.yogulatoRows,
    },
    {
      key: 'yogulato330',
      title: sExtra.yogulato330Header,
      headerClass: 'bg-[#fed7aa] text-slate-950',
      labels: sExtra.yogulatoRows,
    },
  ];

  const updateYogulatoItem = (
    groupKey: YogulatoGroupKey,
    index: number,
    patch: Partial<YogulatoMenuItem>
  ) => {
    const targetLen = sExtra.yogulatoRows.length;
    const baseList = Array.from({ length: targetLen }, (_, idx) => {
      return value[groupKey][idx] ?? { label: '', normal: 0, gofood: 0, grabfood: 0 };
    });
    baseList[index] = { ...baseList[index], ...patch };
    onChange({
      ...value,
      [groupKey]: baseList,
    });
  };

  return (
    <div className="space-y-4">
      {yogulatoGroups.map((group) => {
        const labels = group.labels;
        const list = value[group.key];
        return (
          <div
            key={group.key}
            className="overflow-x-auto rounded-lg border border-slate-900 bg-white"
          >
            <table className="w-full min-w-[300px] border-collapse table-fixed">
              <thead>
                <tr>
                  <th
                    className={`w-[37%] py-2 px-2.5 text-left text-[11px] font-semibold tracking-wide whitespace-nowrap border-b border-r border-slate-900 truncate ${group.headerClass}`}
                  >
                    {group.title}
                  </th>
                  {yogulatoChannels.map((channel, idx) => (
                    <th
                      key={channel.key}
                      className={`w-[21%] py-2 px-1 text-center text-[11px] font-semibold tracking-wide whitespace-nowrap border-b border-slate-900 truncate ${
                        idx < yogulatoChannels.length - 1 ? 'border-r' : ''
                      } ${group.headerClass}`}
                    >
                      {channel.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {labels.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-4 px-3 text-center text-xs text-slate-500 bg-slate-50"
                    >
                      Belum ada menu. Tambahkan di halaman Pengaturan.
                    </td>
                  </tr>
                ) : (
                  labels.map((label, index) => {
                    const isLastRow = index === labels.length - 1;
                    const item = list[index] ?? { label: '', normal: 0, gofood: 0, grabfood: 0 };
                    const displayLabel = label || `${group.title} ${index + 1}`;
                    return (
                      <tr key={`${group.key}-${index}`}>
                        <th
                          scope="row"
                          className={`h-9 px-2.5 text-left text-[13px] font-medium text-slate-950 bg-[#e5e5e5] border-r border-slate-900 truncate ${
                            isLastRow ? '' : 'border-b'
                          }`}
                          title={displayLabel}
                        >
                          {displayLabel}
                        </th>
                        {yogulatoChannels.map((channel, idx) => (
                          <td
                            key={channel.key}
                            className={`p-0 bg-[#d4d4d4] border-slate-900 ${
                              isLastRow ? '' : 'border-b'
                            } ${idx < yogulatoChannels.length - 1 ? 'border-r' : ''}`}
                          >
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`${displayLabel} ${channel.label}`}
                              value={item[channel.key] > 0 ? String(item[channel.key]) : ''}
                              placeholder=""
                              onChange={(e) => {
                                const digits = sanitizeDigits(e.target.value).slice(0, 6);
                                updateYogulatoItem(group.key, index, {
                                  [channel.key]: digits ? Number(digits) : 0,
                                });
                              }}
                              className="w-full h-9 px-1 text-center text-sm font-mono font-medium tabular-nums text-slate-950 bg-transparent hover:bg-white/60 focus:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
};

export const ExtraMenuSection: React.FC<ExtraMenuSectionProps> = (props) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
      <div className="md:col-span-6">
        <SmoothiesCollagenTable {...props} />
      </div>
      <div className="md:col-span-6">
        <YogulatoTables {...props} />
      </div>
    </div>
  );
};

