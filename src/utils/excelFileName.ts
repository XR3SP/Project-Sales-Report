import { AppSettings, ExcelFileNamingSettings, ExcelFileReportKey } from '../types/settings';

export const EXCEL_REPORT_META: Record<
  ExcelFileReportKey,
  { label: string; defaultPrefix: string }
> = {
  monitoring: {
    label: 'Monitoring Produksi',
    defaultPrefix: 'MONITORING-PRODUKSI',
  },
  salesBotol: {
    label: 'Sales & Botol Use',
    defaultPrefix: 'SALES-BOTOL-RTBTL',
  },
  wasteRerun: {
    label: 'Waste & Rerun',
    defaultPrefix: 'WASTE-RERUN',
  },
  persentase: {
    label: 'Persentase',
    defaultPrefix: 'PERSENTASE',
  },
  dsa: {
    label: 'Monthly Report Operational',
    defaultPrefix: 'MONTHLY-REPORT-OPERATIONAL',
  },
};

export const DEFAULT_EXCEL_FILE_ORDER: ExcelFileReportKey[] = [
  'monitoring',
  'salesBotol',
  'wasteRerun',
  'persentase',
  'dsa',
];

export function createDefaultExcelFileNaming(): ExcelFileNamingSettings {
  return {
    order: [...DEFAULT_EXCEL_FILE_ORDER],
    prefixes: {
      monitoring: EXCEL_REPORT_META.monitoring.defaultPrefix,
      salesBotol: EXCEL_REPORT_META.salesBotol.defaultPrefix,
      wasteRerun: EXCEL_REPORT_META.wasteRerun.defaultPrefix,
      persentase: EXCEL_REPORT_META.persentase.defaultPrefix,
      dsa: EXCEL_REPORT_META.dsa.defaultPrefix,
    },
    includeOrderNumber: false,
    includeOutlet: true,
    includePeriod: true,
    separator: '-',
  };
}

/** Sanitize filename characters forbidden on Windows/macOS while keeping spaces, dots, and numbers. */
export function sanitizeExcelBaseName(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\.+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

export function formatExcelExportFileName(
  reportKey: ExcelFileReportKey,
  fileNaming: ExcelFileNamingSettings,
  outletName: string,
  monthKey: string
): string {
  const orderList =
    Array.isArray(fileNaming.order) && fileNaming.order.length > 0
      ? fileNaming.order
      : DEFAULT_EXCEL_FILE_ORDER;
  const orderIdx = orderList.indexOf(reportKey);
  const rank = orderIdx >= 0 ? orderIdx + 1 : DEFAULT_EXCEL_FILE_ORDER.indexOf(reportKey) + 1;

  const fallbackPrefix = EXCEL_REPORT_META[reportKey].defaultPrefix;
  const rawPrefix = fileNaming.prefixes?.[reportKey] ?? fallbackPrefix;
  const safePrefix = sanitizeExcelBaseName(rawPrefix, fallbackPrefix);
  const sep = fileNaming.separator || '-';

  const parts: string[] = [safePrefix];
  if (fileNaming.includeOutlet) {
    const safeOutlet = sanitizeExcelBaseName((outletName || 'OUTLET').toUpperCase(), 'OUTLET');
    parts.push(safeOutlet);
  }
  if (fileNaming.includePeriod && monthKey.trim()) {
    parts.push(sanitizeExcelBaseName(monthKey.trim(), monthKey.trim()));
  }

  const body = parts.join(sep);
  const numbered = fileNaming.includeOrderNumber ? `${rank}. ${body}` : body;
  return `${numbered}.xlsx`;
}

export function buildExcelExportFileName(
  reportKey: ExcelFileReportKey,
  settings: AppSettings,
  outletName: string,
  monthKey: string
): string {
  const fn = settings.excelExport?.fileNaming;
  if (fn) {
    return formatExcelExportFileName(reportKey, fn, outletName, monthKey);
  }
  const fallbackNaming = createDefaultExcelFileNaming();
  const legacyPrefix =
    reportKey === 'monitoring'
      ? settings.excelExport?.monitoring?.fileNamePrefix
      : reportKey === 'wasteRerun'
        ? settings.excelExport?.wasteRerun?.fileNamePrefix
        : reportKey === 'persentase'
          ? settings.excelExport?.persentase?.fileNamePrefix
          : reportKey === 'dsa'
            ? settings.excelExport?.dsa?.fileNamePrefix
            : undefined;
  if (legacyPrefix?.trim()) {
    fallbackNaming.prefixes[reportKey] = legacyPrefix.trim();
  }
  return formatExcelExportFileName(reportKey, fallbackNaming, outletName, monthKey);
}
