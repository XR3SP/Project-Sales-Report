export type CustomPagePeriodMode = 'all' | 'date' | 'today' | '7days' | 'month';

export interface CustomPageSavedState {
  periodMode: CustomPagePeriodMode;
  selectedDate: string; // YYYY-MM-DD (used when periodMode === 'date')
  tables: Record<string, Record<string, string[]>>; // tableId -> rowId -> raw decimal string per col
}

export type CustomPageDataMap = Record<string, CustomPageSavedState>;

const CUSTOM_PAGES_DATA_KEY = 'laporan_penjualan_custom_pages_data_v1';

export function createEmptyCustomPageState(defaultDate: string): CustomPageSavedState {
  return {
    periodMode: 'all',
    selectedDate: defaultDate,
    tables: {},
  };
}

export function loadCustomPageData(): CustomPageDataMap {
  try {
    const raw = localStorage.getItem(CUSTOM_PAGES_DATA_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result: CustomPageDataMap = {};
    for (const [pageId, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const obj = val as Record<string, unknown>;
      const periodMode: CustomPagePeriodMode =
        obj.periodMode === 'date' ||
        obj.periodMode === 'today' ||
        obj.periodMode === '7days' ||
        obj.periodMode === 'month'
          ? obj.periodMode
          : 'all';
      const selectedDate = typeof obj.selectedDate === 'string' ? obj.selectedDate : '';
      const tables: Record<string, Record<string, string[]>> = {};
      if (obj.tables && typeof obj.tables === 'object') {
        for (const [tid, rows] of Object.entries(obj.tables as Record<string, unknown>)) {
          if (!rows || typeof rows !== 'object') continue;
          const cleanRows: Record<string, string[]> = {};
          for (const [rid, arr] of Object.entries(rows as Record<string, unknown>)) {
            if (Array.isArray(arr)) {
              cleanRows[rid] = arr.map((item) => (typeof item === 'string' ? item : String(item ?? '')));
            }
          }
          tables[tid] = cleanRows;
        }
      }
      result[pageId] = { periodMode, selectedDate, tables };
    }
    return result;
  } catch {
    return {};
  }
}

export function saveCustomPageData(data: CustomPageDataMap): boolean {
  try {
    localStorage.setItem(CUSTOM_PAGES_DATA_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
