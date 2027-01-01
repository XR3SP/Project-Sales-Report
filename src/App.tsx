import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  BarChart3,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ClipboardCheck,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Percent,
  Settings,
  Store,
  Table2,
  Users,
  X,
} from 'lucide-react';
import { auth } from './firebase';
import { AuthGate } from './components/AuthGate';
import {
  deleteSalesEntryCloud,
  ensureDefaultOutlets,
  ensureUserProfile,
  loadAvailableOutlets,
  loadGlobalConfig,
  loadOutletOperationalData,
  migrateLocalDataToOutletCloud,
  OutletInfo,
  saveAppSettingsCloud,
  saveCustomPageStateCloud,
  saveFormulasCloud,
  saveMonitoringMonthCloud,
  saveStocklistCloud,
  upsertSalesEntryCloud,
} from './services/firestoreService';
import { MonitoringConfig, MonitoringDataMap } from './types/monitoring';
import { loadMonitoringConfig, loadMonitoringData } from './utils/monitoringStorage';
import { SalesForm, SalesFormPayload } from './components/SalesForm';
import { SalesTable } from './components/SalesTable';
import { AdditionalRecapMatrix, CupsRecapMatrix } from './components/CupsRecapMatrix';
import { PaymentSummary } from './components/PaymentSummary';

const loadSettingsPage = () =>
  import('./components/SettingsPage').then((m) => ({ default: m.SettingsPage }));
const loadCustomPageView = () =>
  import('./components/CustomPageView').then((m) => ({ default: m.CustomPageView }));
const loadStocklistPage = () =>
  import('./components/StocklistPage').then((m) => ({ default: m.StocklistPage }));
const loadWasteRerunPage = () =>
  import('./components/WasteRerunPage').then((m) => ({ default: m.WasteRerunPage }));
const loadSalesBotolPage = () =>
  import('./components/SalesBotolPage').then((m) => ({ default: m.SalesBotolPage }));
const loadPersentasePage = () =>
  import('./components/PersentasePage').then((m) => ({ default: m.PersentasePage }));
const loadDsaPage = () => import('./components/DsaPage').then((m) => ({ default: m.DsaPage }));
const loadMonitoringProduksiPage = () =>
  import('./components/MonitoringProduksiPage').then((m) => ({
    default: m.MonitoringProduksiPage,
  }));
const loadAdminAccessPanel = () =>
  import('./components/AdminAccessPanel').then((m) => ({
    default: m.AdminAccessPanel,
  }));

const SettingsPage = lazy(loadSettingsPage);
const CustomPageView = lazy(loadCustomPageView);
const StocklistPage = lazy(loadStocklistPage);
const WasteRerunPage = lazy(loadWasteRerunPage);
const SalesBotolPage = lazy(loadSalesBotolPage);
const PersentasePage = lazy(loadPersentasePage);
const DsaPage = lazy(loadDsaPage);
const MonitoringProduksiPage = lazy(loadMonitoringProduksiPage);
const AdminAccessPanel = lazy(loadAdminAccessPanel);
import {
  DateRangeFilter,
  EdcStatusFilter,
  SalesEntry,
  SortDirection,
  SortField,
} from './types/sales';
import { AppSettings } from './types/settings';
import { FormulaConfig } from './types/formula';
import { loadSettings } from './utils/settingsStorage';
import { loadFormulaConfig } from './utils/formulaStorage';
import {
  CustomPageDataMap,
  CustomPageSavedState,
  loadCustomPageData,
} from './utils/customPageStorage';
import { StockOpnameDataMap } from './types/stockOpname';
import { loadStockOpnameData } from './utils/stockOpnameStorage';
import { StocklistConfig } from './types/stocklist';
import { loadStocklistConfig } from './utils/stocklistStorage';
import {
  exportEntriesToCsv,
  formatNumber,
  formatRupiah,
  generateId,
  getDisplayMethodLabel,
  getTodayISO,
  loadSalesEntries,
  summarizeCupsText,
} from './utils/salesStorage';

type AppPage =
  | 'input'
  | 'riwayat'
  | 'waste_rerun'
  | 'sales_botol'
  | 'persentase'
  | 'dsa'
  | 'monitoring'
  | 'stocklist'
  | 'akses'
  | 'pengaturan'
  | `page_${string}`;

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function App() {
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [authLoadingProfile, setAuthLoadingProfile] = useState<boolean>(false);
  const [outlets, setOutlets] = useState<OutletInfo[]>([]);
  const [activeOutletId, setActiveOutletId] = useState<string>('');
  const [cloudLoadingOutlet, setCloudLoadingOutlet] = useState<boolean>(false);
  const [cloudMonitoringData, setCloudMonitoringData] = useState<MonitoringDataMap>({});
  const [cloudMonitoringConfig, setCloudMonitoringConfig] = useState<MonitoringConfig | null>(null);

  const [activePage, setActivePage] = useState<AppPage>('input');
  const [entries, setEntries] = useState<SalesEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [formulas, setFormulas] = useState<FormulaConfig>({});
  const [customPageData, setCustomPageData] = useState<CustomPageDataMap>(() =>
    loadCustomPageData()
  );
  const [stockOpnameData, setStockOpnameData] = useState<StockOpnameDataMap>(() =>
    loadStockOpnameData()
  );
  const [stocklist, setStocklist] = useState<StocklistConfig>(() => loadStocklistConfig());
  const [editingEntry, setEditingEntry] = useState<SalesEntry | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [edcFilter, setEdcFilter] = useState<EdcStatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [sidebarHovered, setSidebarHovered] = useState<boolean>(false);
  const [sidebarPinned, setSidebarPinned] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [inventoryOpen, setInventoryOpen] = useState<boolean>(false);

  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const stocklistSyncTimerRef = useRef<number | null>(null);
  const customPageSyncTimersRef = useRef<Record<string, number>>({});
  const monitoringSyncTimerRef = useRef<number | null>(null);
  const skipNextOutletSyncRef = useRef<boolean>(false);
  const lastSavedMonitoringByMonthRef = useRef<Record<string, string>>({});

  // Firestore is the source of truth after login; keep localStorage intact as pre-migration backup.

  // Prefetch secondary pages silently in background after initial paint so switching tabs feels instant.
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const prefetchAll = () => {
      void loadWasteRerunPage();
      void loadSalesBotolPage();
      void loadPersentasePage();
      void loadDsaPage();
      void loadMonitoringProduksiPage();
      void loadStocklistPage();
      void loadCustomPageView();
      void loadSettingsPage();
    };
    if (win.requestIdleCallback) {
      const idleId = win.requestIdleCallback(prefetchAll, { timeout: 1200 });
      return () => {
        if (win.cancelIdleCallback) win.cancelIdleCallback(idleId);
      };
    }
    const timer = window.setTimeout(prefetchAll, 300);
    return () => window.clearTimeout(timer);
  }, []);

  const activeOutletName = useMemo(() => {
    const found = outlets.find((o) => o.id === activeOutletId);
    return found?.name || settings.outletName || 'Outlet 1';
  }, [outlets, activeOutletId, settings.outletName]);

  const effectiveSettings = useMemo<AppSettings>(
    () => ({ ...settings, outletName: activeOutletName }),
    [settings, activeOutletName]
  );

  // Sync Firebase Auth state & bootstrap profile/outlets/global config
  const bootstrapSession = useCallback(async (user: User) => {
    setAuthLoadingProfile(true);
    try {
      const { profile, isAdmin: adminFlag } = await ensureUserProfile(user);
      setIsAdmin(adminFlag);

      let availOutlets: OutletInfo[];
      if (adminFlag) {
        availOutlets = await ensureDefaultOutlets(loadSettings().outletName);
      } else {
        availOutlets = await loadAvailableOutlets(profile, false);
      }
      setOutlets(availOutlets);

      if (adminFlag || availOutlets.length > 0) {
        const globalCfg = await loadGlobalConfig(adminFlag);
        if (globalCfg.settings) {
          setSettings(globalCfg.settings);
        }
        if (globalCfg.monitoringConfig) {
          setCloudMonitoringConfig(globalCfg.monitoringConfig);
        }
        if (adminFlag) {
          if (globalCfg.formulas) {
            setFormulas(globalCfg.formulas);
          }
        } else {
          // Staff never loads or exposes admin formulas.
          setFormulas({});
        }

        setActiveOutletId((prev) =>
          availOutlets.some((o) => o.id === prev) ? prev : (availOutlets[0]?.id ?? '')
        );
      } else {
        setActiveOutletId('');
        setFormulas({});
      }
    } finally {
      setAuthLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        void bootstrapSession(user);
      } else {
        setIsAdmin(false);
        setOutlets([]);
        setActiveOutletId('');
        setFormulas({});
      }
    });
    return unsub;
  }, [bootstrapSession]);

  // Load operational data scoped to the selected outlet from Firestore
  useEffect(() => {
    if (!authReady || !authUser || !activeOutletId) return;
    let alive = true;
    const load = async () => {
      setCloudLoadingOutlet(true);
      skipNextOutletSyncRef.current = true;
      try {
        const data = await loadOutletOperationalData(activeOutletId);
        if (!alive) return;
        setEntries(data.entries);
        setCustomPageData(data.customPageData);
        if (data.stocklist) setStocklist(data.stocklist);
        setStockOpnameData(data.stockOpnameData);
        setCloudMonitoringData(data.monitoringData);

        const byMonth: Record<string, MonitoringDataMap> = {};
        for (const [dateKey, val] of Object.entries(data.monitoringData)) {
          const mk = /^\d{4}-\d{2}/.test(dateKey) ? dateKey.slice(0, 7) : 'misc';
          if (!byMonth[mk]) byMonth[mk] = {};
          byMonth[mk][dateKey] = val;
        }
        const hashed: Record<string, string> = {};
        for (const [mk, mm] of Object.entries(byMonth)) {
          hashed[mk] = JSON.stringify(mm);
        }
        lastSavedMonitoringByMonthRef.current = hashed;
      } finally {
        if (alive) {
          setCloudLoadingOutlet(false);
          window.setTimeout(() => {
            skipNextOutletSyncRef.current = false;
          }, 50);
        }
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [authReady, authUser, activeOutletId]);

  useEffect(() => {
    if (
      activePage.startsWith('page_') &&
      !settings.customPages.some((p) => p.id === activePage)
    ) {
      setActivePage('input');
    }
    if (!isAdmin && (activePage === 'pengaturan' || activePage === 'akses')) {
      setActivePage('input');
    }
  }, [activePage, settings.customPages, isAdmin]);

  const handleSaveSettingsAndFormulas = (nextSettings: AppSettings, nextFormulas: FormulaConfig) => {
    setSettings(nextSettings);
    setFormulas(nextFormulas);
    if (authUser && isAdmin) {
      void Promise.all([
        saveAppSettingsCloud(nextSettings, authUser.uid),
        saveFormulasCloud(nextFormulas, authUser.uid),
      ])
        .then(() => showToast('Pengaturan dan formula tersimpan di cloud.'))
        .catch(() => showToast('Gagal menyimpan ke cloud.'));
      return;
    }
    showToast('Pengaturan dan formula berhasil disimpan.');
  };

  const handleSaveFormulasImmediate = (nextFormulas: FormulaConfig) => {
    setFormulas(nextFormulas);
    if (authUser && isAdmin) {
      void saveFormulasCloud(nextFormulas, authUser.uid)
        .then(() => showToast('Formula langsung aktif dan tersimpan di cloud.'))
        .catch(() => showToast('Gagal menyimpan formula ke cloud.'));
      return;
    }
    showToast('Formula langsung aktif dan tersimpan.');
  };

  const handleUpdateCustomPageState = (pageId: string, nextState: CustomPageSavedState) => {
    setCustomPageData((prev) => ({
      ...prev,
      [pageId]: nextState,
    }));
    if (!authUser || !activeOutletId || skipNextOutletSyncRef.current) return;
    if (customPageSyncTimersRef.current[pageId]) {
      window.clearTimeout(customPageSyncTimersRef.current[pageId]);
    }
    const uid = authUser.uid;
    const outletId = activeOutletId;
    customPageSyncTimersRef.current[pageId] = window.setTimeout(() => {
      void saveCustomPageStateCloud(outletId, pageId, nextState, uid).catch(() => {
        showToast('Gagal menyinkronkan halaman kustom ke cloud.');
      });
      delete customPageSyncTimersRef.current[pageId];
    }, 1000);
  };

  const handleStocklistChange = (next: StocklistConfig) => {
    setStocklist(next);
    if (!authUser || !activeOutletId || skipNextOutletSyncRef.current) return;
    if (stocklistSyncTimerRef.current !== null) {
      window.clearTimeout(stocklistSyncTimerRef.current);
    }
    const uid = authUser.uid;
    const outletId = activeOutletId;
    stocklistSyncTimerRef.current = window.setTimeout(() => {
      void saveStocklistCloud(outletId, next, uid).catch(() => {
        showToast('Gagal menyinkronkan stocklist ke cloud.');
      });
      stocklistSyncTimerRef.current = null;
    }, 1200);
  };

  const handleCloudMonitoringDataChange = useCallback(
    (next: MonitoringDataMap) => {
      setCloudMonitoringData(next);
      if (!authUser || !activeOutletId || skipNextOutletSyncRef.current) return;
      if (monitoringSyncTimerRef.current !== null) {
        window.clearTimeout(monitoringSyncTimerRef.current);
      }
      const uid = authUser.uid;
      const outletId = activeOutletId;
      monitoringSyncTimerRef.current = window.setTimeout(() => {
        const byMonth: Record<string, MonitoringDataMap> = {};
        for (const [dateKey, val] of Object.entries(next)) {
          const mk = /^\d{4}-\d{2}/.test(dateKey) ? dateKey.slice(0, 7) : 'misc';
          if (!byMonth[mk]) byMonth[mk] = {};
          byMonth[mk][dateKey] = val;
        }
        for (const [mk, mm] of Object.entries(byMonth)) {
          const serialized = JSON.stringify(mm);
          if (lastSavedMonitoringByMonthRef.current[mk] !== serialized) {
            lastSavedMonitoringByMonthRef.current[mk] = serialized;
            void saveMonitoringMonthCloud(outletId, mk, mm, uid).catch(() => {
              showToast('Gagal menyinkronkan monitoring ke cloud.');
            });
          }
        }
        monitoringSyncTimerRef.current = null;
      }, 1200);
    },
    [authUser, activeOutletId]
  );

  const handleMigrateLocalToActiveOutlet = async () => {
    if (!authUser || !isAdmin || !activeOutletId) return;
    try {
      const localPayload = {
        entries: loadSalesEntries(),
        settings: loadSettings(),
        formulas: loadFormulaConfig(),
        customPageData: loadCustomPageData(),
        stocklist: loadStocklistConfig(),
        monitoringData: loadMonitoringData(),
        monitoringConfig: loadMonitoringConfig(),
      };
      const res = await migrateLocalDataToOutletCloud(activeOutletId, authUser.uid, localPayload);
      const refreshed = await loadOutletOperationalData(activeOutletId);
      setEntries(refreshed.entries);
      setCustomPageData(refreshed.customPageData);
      if (refreshed.stocklist) setStocklist(refreshed.stocklist);
      setStockOpnameData(refreshed.stockOpnameData);
      setCloudMonitoringData(refreshed.monitoringData);
      setSettings(localPayload.settings);
      setFormulas(localPayload.formulas);
      setCloudMonitoringConfig(localPayload.monitoringConfig);
      showToast(`Berhasil mengimpor ${res.entriesCount} laporan & pengaturan lokal ke cloud.`);
    } catch {
      showToast('Gagal mengimpor data lokal ke cloud.');
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (stocklistSyncTimerRef.current !== null) {
        window.clearTimeout(stocklistSyncTimerRef.current);
      }
      if (monitoringSyncTimerRef.current !== null) {
        window.clearTimeout(monitoringSyncTimerRef.current);
      }
      for (const timer of Object.values(customPageSyncTimersRef.current)) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const showToast = (message: string, actionLabel?: string, onAction?: () => void) => {
    setToast({ message, actionLabel, onAction });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4000);
  };

  const goToPage = (page: AppPage) => {
    setActivePage(page);
    setMobileSidebarOpen(false);
    if (page === 'stocklist') {
      setInventoryOpen(true);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveEntry = (payload: SalesFormPayload, editingId: string | null) => {
    if (editingId) {
      const existing = entries.find((item) => item.id === editingId);
      const updatedEntry: SalesEntry = {
        ...(existing ?? {
          id: editingId,
          createdAt: new Date().toISOString(),
        }),
        ...payload,
        id: editingId,
      };
      setEntries((prev) => prev.map((item) => (item.id === editingId ? updatedEntry : item)));
      setEditingEntry(null);
      goToPage('riwayat');
      if (authUser && activeOutletId) {
        void upsertSalesEntryCloud(activeOutletId, updatedEntry, authUser.uid, false).catch(() => {
          showToast('Gagal memperbarui laporan di cloud.');
        });
      }
      showToast('Perubahan laporan berhasil disimpan.');
      return;
    }

    const newEntry: SalesEntry = {
      id: generateId('sr'),
      ...payload,
      createdAt: new Date().toISOString(),
    };
    setEntries((prev) => [newEntry, ...prev]);
    if (authUser && activeOutletId) {
      void upsertSalesEntryCloud(activeOutletId, newEntry, authUser.uid, true).catch(() => {
        showToast('Gagal menyimpan laporan ke cloud.');
      });
    }
    showToast('Laporan penjualan berhasil disimpan.', 'Lihat Riwayat', () => {
      setToast(null);
      goToPage('riwayat');
    });
  };

  const handleEditEntry = (entry: SalesEntry) => {
    setEditingEntry(entry);
    goToPage('input');
    window.setTimeout(() => {
      dateInputRef.current?.focus();
    }, 150);
  };

  const handleCancelEdit = () => {
    setEditingEntry(null);
    goToPage('riwayat');
  };

  const handleDeleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
    if (editingEntry?.id === id) {
      setEditingEntry(null);
    }
    if (authUser && activeOutletId) {
      void deleteSalesEntryCloud(activeOutletId, id).catch(() => {
        showToast('Gagal menghapus laporan di cloud.');
      });
    }
    showToast('Laporan berhasil dihapus.');
  };

  const handleClearAll = () => {
    const toDelete = entries.map((e) => e.id);
    setEntries([]);
    setEditingEntry(null);
    setConfirmClearAll(false);
    if (authUser && activeOutletId) {
      for (const id of toDelete) {
        void deleteSalesEntryCloud(activeOutletId, id).catch(() => {
          // ignore individual failure
        });
      }
    }
    showToast('Semua laporan telah dihapus.');
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const handleFocusForm = () => {
    goToPage('input');
    window.setTimeout(() => {
      dateInputRef.current?.focus();
    }, 150);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setEdcFilter('all');
    setDateFilter('all');
  };

  const filteredAndSortedEntries = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const today = getTodayISO();
    const now = new Date();
    const currentMonthPrefix = today.slice(0, 7);

    const sevenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const sevenDaysAgoISO = `${sevenDaysAgo.getFullYear()}-${String(
      sevenDaysAgo.getMonth() + 1
    ).padStart(2, '0')}-${String(sevenDaysAgo.getDate()).padStart(2, '0')}`;

    const filtered = entries.filter((entry) => {
      if (edcFilter === 'matched' && entry.edcDiff !== 0) {
        return false;
      }
      if (edcFilter === 'mismatch' && entry.edcDiff === 0) {
        return false;
      }
      if (dateFilter === 'today' && entry.date !== today) {
        return false;
      }
      if (dateFilter === '7days' && (entry.date < sevenDaysAgoISO || entry.date > today)) {
        return false;
      }
      if (dateFilter === 'month' && !entry.date.startsWith(currentMonthPrefix)) {
        return false;
      }
      if (normalizedQuery) {
        const cupsSummary = summarizeCupsText(entry.cups).toLowerCase();
        const voucherText = entry.vouchers
          .map((v) => getDisplayMethodLabel(v.method, v.customLabel).toLowerCase())
          .join(' ');
        const cardText = entry.cards
          .map((c) => `${getDisplayMethodLabel(c.method, c.customLabel)} ${c.extra}`.toLowerCase())
          .join(' ');
        const haystack = `${entry.date} ${entry.note} ${cupsSummary} ${voucherText} ${cardText}`.toLowerCase();
        if (!haystack.includes(normalizedQuery)) {
          return false;
        }
      }
      return true;
    });

    const directionFactor = sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortField === 'date') {
        const cmp = a.date.localeCompare(b.date);
        if (cmp !== 0) return cmp * directionFactor;
        return a.createdAt.localeCompare(b.createdAt) * directionFactor;
      }
      if (sortField === 'totalUnits') {
        return (a.totalUnits - b.totalUnits) * directionFactor;
      }
      if (sortField === 'grossSales') {
        return (a.summary.grossSales - b.summary.grossSales) * directionFactor;
      }
      if (sortField === 'voucherCardTotal') {
        return (a.voucherCardTotal - b.voucherCardTotal) * directionFactor;
      }
      return (a.nettSales - b.nettSales) * directionFactor;
    });
  }, [entries, searchQuery, edcFilter, dateFilter, sortField, sortDirection]);

  const stats = useMemo(() => {
    const totalNett = filteredAndSortedEntries.reduce((sum, item) => sum + item.nettSales, 0);
    const totalUnits = filteredAndSortedEntries.reduce((sum, item) => sum + item.totalUnits, 0);
    const totalVoucherCard = filteredAndSortedEntries.reduce(
      (sum, item) => sum + item.voucherCardTotal,
      0
    );
    const totalCount = filteredAndSortedEntries.length;

    return {
      totalNett,
      totalUnits,
      totalVoucherCard,
      totalCount,
    };
  }, [filteredAndSortedEntries]);

  const handleExportCsv = () => {
    if (filteredAndSortedEntries.length === 0) return;
    exportEntriesToCsv(filteredAndSortedEntries);
    showToast(`Berhasil mengunduh ${filteredAndSortedEntries.length} baris ke CSV.`);
  };

  const isDesktopSidebarExpanded = sidebarPinned || sidebarHovered;
  const isInventoryActive = activePage === 'stocklist';

  const activePageTitle = useMemo(() => {
    if (activePage === 'input') return settings.pageLabels?.inputTabLabel || 'Input Sales';
    if (activePage === 'riwayat') return 'Riwayat & Rekap';
    if (activePage === 'waste_rerun')
      return settings.pageLabels?.wasteRerunTabLabel || 'Waste & Rerun';
    if (activePage === 'sales_botol')
      return settings.pageLabels?.salesBotolTabLabel || 'Sales & Botol Use';
    if (activePage === 'persentase')
      return settings.pageLabels?.persentaseTabLabel || 'Persentase';
    if (activePage === 'dsa')
      return settings.pageLabels?.dsaTabLabel || 'Monthly Report Operational';
    if (activePage === 'monitoring')
      return settings.pageLabels?.monitoringTabLabel || 'Monitoring Produksi';
    if (activePage === 'stocklist') return 'Stocklist';
    if (activePage === 'akses') return 'Kelola Outlet & Tim';
    if (activePage === 'pengaturan') return 'Pengaturan';
    const custom = settings.customPages.find((p) => p.id === activePage);
    return custom?.title ?? 'Laporan Penjualan';
  }, [activePage, settings.customPages, settings.pageLabels]);

  const renderSidebarContent = (expanded: boolean, isMobile = false) => (
    <div className="flex flex-col h-full select-none">
      {/* White Brand Header */}
      <div className="h-14 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => goToPage('input')}
          className={`flex items-center gap-2.5 min-w-0 cursor-pointer ${
            expanded ? '' : 'mx-auto'
          }`}
          title="Laporan Penjualan"
        >
          <span className="w-8 h-8 rounded-lg bg-cyan-700 text-white font-bold text-sm inline-flex items-center justify-center shrink-0">
            LP
          </span>
          {expanded && (
            <div className="text-left min-w-0">
              <div className="text-sm font-bold tracking-tight text-slate-900 truncate">
                Laporan Penjualan
              </div>
              <div className="text-[11px] text-slate-500 truncate">Operasional &amp; Stok</div>
            </div>
          )}
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Tutup menu"
            className="w-8 h-8 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          expanded && (
            <button
              type="button"
              onClick={() => setSidebarPinned((p) => !p)}
              title={sidebarPinned ? 'Aktifkan autohide sidebar' : 'Sematkan sidebar'}
              aria-label={sidebarPinned ? 'Aktifkan autohide sidebar' : 'Sematkan sidebar'}
              className="w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-md cursor-pointer shrink-0"
            >
              {sidebarPinned ? (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          )
        )}
      </div>

      {/* Teal / Cyan Navigation Body */}
      <nav
        aria-label="Navigasi halaman"
        className="flex-1 bg-cyan-700 text-white py-3 flex flex-col overflow-y-auto overflow-x-hidden"
      >
        <div className="space-y-0.5">
          {/* Input Sales (normal item) */}
          <button
            type="button"
            onClick={() => goToPage('input')}
            aria-current={activePage === 'input' ? 'page' : undefined}
            title={settings.pageLabels?.inputTabLabel || 'Input Sales'}
            className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 ${
              activePage === 'input'
                ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
            } ${expanded ? '' : 'justify-center px-0'}`}
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
            {expanded && (
              <span className="truncate">{settings.pageLabels?.inputTabLabel || 'Input Sales'}</span>
            )}
          </button>

          {/* Riwayat & Rekap (normal item) */}
          <button
            type="button"
            onClick={() => goToPage('riwayat')}
            aria-current={activePage === 'riwayat' ? 'page' : undefined}
            title="Riwayat & Rekap"
            className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 ${
              activePage === 'riwayat'
                ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
            } ${expanded ? '' : 'justify-center px-0'}`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            {expanded && <span className="truncate">Riwayat &amp; Rekap</span>}
          </button>

          {/* Waste & Rerun (normal item) */}
          <button
            type="button"
            onClick={() => goToPage('waste_rerun')}
            onMouseEnter={() => void loadWasteRerunPage()}
            onFocus={() => void loadWasteRerunPage()}
            aria-current={activePage === 'waste_rerun' ? 'page' : undefined}
            title={settings.pageLabels?.wasteRerunTabLabel || 'Waste & Rerun'}
            className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 ${
              activePage === 'waste_rerun'
                ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
            } ${expanded ? '' : 'justify-center px-0'}`}
          >
            <Table2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            {expanded && (
              <span className="truncate">
                {settings.pageLabels?.wasteRerunTabLabel || 'Waste & Rerun'}
              </span>
            )}
          </button>

          {/* Sales & Botol Use (RTBTL) */}
          <button
            type="button"
            onClick={() => goToPage('sales_botol')}
            onMouseEnter={() => void loadSalesBotolPage()}
            onFocus={() => void loadSalesBotolPage()}
            aria-current={activePage === 'sales_botol' ? 'page' : undefined}
            title={settings.pageLabels?.salesBotolTabLabel || 'Sales & Botol Use'}
            className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 ${
              activePage === 'sales_botol'
                ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
            } ${expanded ? '' : 'justify-center px-0'}`}
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
            {expanded && (
              <span className="truncate">
                {settings.pageLabels?.salesBotolTabLabel || 'Sales & Botol Use'}
              </span>
            )}
          </button>

          {/* Persentase (MTD vs Bulan Lalu) */}
          <button
            type="button"
            onClick={() => goToPage('persentase')}
            onMouseEnter={() => void loadPersentasePage()}
            onFocus={() => void loadPersentasePage()}
            aria-current={activePage === 'persentase' ? 'page' : undefined}
            title={settings.pageLabels?.persentaseTabLabel || 'Persentase'}
            className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 ${
              activePage === 'persentase'
                ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
            } ${expanded ? '' : 'justify-center px-0'}`}
          >
            <Percent className="w-4 h-4 shrink-0" aria-hidden="true" />
            {expanded && (
              <span className="truncate">
                {settings.pageLabels?.persentaseTabLabel || 'Persentase'}
              </span>
            )}
          </button>

          {/* Monthly Report Operational (3 Sheet Form) */}
          <button
            type="button"
            onClick={() => goToPage('dsa')}
            onMouseEnter={() => void loadDsaPage()}
            onFocus={() => void loadDsaPage()}
            aria-current={activePage === 'dsa' ? 'page' : undefined}
            title={settings.pageLabels?.dsaTabLabel || 'Monthly Report Operational'}
            className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 ${
              activePage === 'dsa'
                ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
            } ${expanded ? '' : 'justify-center px-0'}`}
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
            {expanded && (
              <span className="truncate">
                {settings.pageLabels?.dsaTabLabel || 'Monthly Report Operational'}
              </span>
            )}
          </button>

          {/* Monitoring Produksi & Pemakaian Yogurt */}
          <button
            type="button"
            onClick={() => goToPage('monitoring')}
            onMouseEnter={() => void loadMonitoringProduksiPage()}
            onFocus={() => void loadMonitoringProduksiPage()}
            aria-current={activePage === 'monitoring' ? 'page' : undefined}
            title={settings.pageLabels?.monitoringTabLabel || 'Monitoring Produksi'}
            className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 ${
              activePage === 'monitoring'
                ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
            } ${expanded ? '' : 'justify-center px-0'}`}
          >
            <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            {expanded && (
              <span className="truncate">
                {settings.pageLabels?.monitoringTabLabel || 'Monitoring Produksi'}
              </span>
            )}
          </button>

          {/* Inventory Dropdown (1 dropdown for Stocklist & Stock Opname) */}
          <div>
            <button
              type="button"
              onClick={() => {
                if (!expanded && !isMobile) {
                  setSidebarHovered(true);
                  setInventoryOpen(true);
                } else {
                  setInventoryOpen((o) => !o);
                }
              }}
              aria-expanded={inventoryOpen}
              title="Inventory"
              className={`w-full h-11 px-4 flex items-center justify-between gap-2 text-sm transition-colors cursor-pointer border-l-4 ${
                isInventoryActive
                  ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                  : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
              } ${expanded ? '' : 'justify-center px-0'}`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Boxes className="w-4 h-4 shrink-0" aria-hidden="true" />
                {expanded && <span className="truncate">Inventory</span>}
              </span>
              {expanded &&
                (inventoryOpen ? (
                  <ChevronDown className="w-4 h-4 shrink-0 text-cyan-100" aria-hidden="true" />
                ) : (
                  <ChevronLeft className="w-4 h-4 shrink-0 text-cyan-100" aria-hidden="true" />
                ))}
            </button>

            {expanded && inventoryOpen && (
              <div className="bg-cyan-800/45 py-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => goToPage('stocklist')}
                  onMouseEnter={() => void loadStocklistPage()}
                  onFocus={() => void loadStocklistPage()}
                  aria-current={activePage === 'stocklist' ? 'page' : undefined}
                  className={`w-full h-10 pl-10 pr-4 flex items-center gap-2.5 text-xs sm:text-sm transition-colors cursor-pointer border-l-4 ${
                    activePage === 'stocklist'
                      ? 'bg-cyan-600/80 border-orange-400 font-semibold text-white'
                      : 'border-transparent text-cyan-100 hover:bg-cyan-600/40 hover:text-white'
                  }`}
                >
                  <ClipboardList className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Stocklist</span>
                </button>
              </div>
            )}
          </div>

          {/* Custom pages (if any) */}
          {settings.customPages.map((page) => (
            <button
              key={page.id}
              type="button"
              onClick={() => goToPage(page.id)}
              onMouseEnter={() => void loadCustomPageView()}
              onFocus={() => void loadCustomPageView()}
              aria-current={activePage === page.id ? 'page' : undefined}
              title={page.title}
              className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 ${
                activePage === page.id
                  ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                  : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
              } ${expanded ? '' : 'justify-center px-0'}`}
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              {expanded && <span className="truncate">{page.title}</span>}
            </button>
          ))}
        </div>

        {/* Admin-only controls pinned at the bottom */}
        <div className="mt-auto pt-2 border-t border-cyan-600/70">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => goToPage('akses')}
                onMouseEnter={() => void loadAdminAccessPanel()}
                onFocus={() => void loadAdminAccessPanel()}
                aria-current={activePage === 'akses' ? 'page' : undefined}
                title="Kelola Outlet & Tim"
                className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 ${
                  activePage === 'akses'
                    ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                    : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
                } ${expanded ? '' : 'justify-center px-0'}`}
              >
                <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                {expanded && <span className="truncate">Kelola Outlet &amp; Tim</span>}
              </button>
              <button
                type="button"
                onClick={() => goToPage('pengaturan')}
                onMouseEnter={() => void loadSettingsPage()}
                onFocus={() => void loadSettingsPage()}
                aria-current={activePage === 'pengaturan' ? 'page' : undefined}
                title="Pengaturan"
                className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 ${
                  activePage === 'pengaturan'
                    ? 'bg-cyan-600/95 border-orange-500 font-semibold text-white'
                    : 'border-transparent text-cyan-50 hover:bg-cyan-600/55 hover:text-white'
                } ${expanded ? '' : 'justify-center px-0'}`}
              >
                <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
                {expanded && <span className="truncate">Pengaturan</span>}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Keluar"
            className={`w-full h-11 px-4 flex items-center gap-3 text-sm transition-colors cursor-pointer border-l-4 border-transparent text-cyan-100 hover:bg-cyan-600/55 hover:text-white ${
              expanded ? '' : 'justify-center px-0'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            {expanded && <span className="truncate">Keluar</span>}
          </button>
        </div>
      </nav>
    </div>
  );

  if (!authReady || (authUser && authLoadingProfile)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">Menyiapkan akun &amp; data outlet...</div>
      </div>
    );
  }

  if (!authUser) {
    return <AuthGate mode="login" />;
  }

  if (!isAdmin && outlets.length === 0) {
    return (
      <AuthGate
        mode="pending_access"
        userEmail={authUser.email}
        userUid={authUser.uid}
        onRetryAccessCheck={() => void bootstrapSession(authUser)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Autohide Sidebar */}
      <aside
        onMouseEnter={() => setSidebarHovered(true)}
        onMouseLeave={() => setSidebarHovered(false)}
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 shadow-md transition-all duration-200 no-print ${
          isDesktopSidebarExpanded ? 'w-64' : 'w-16'
        }`}
      >
        {renderSidebarContent(isDesktopSidebarExpanded, false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/45"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] h-full shadow-xl z-10 flex flex-col">
            {renderSidebarContent(true, true)}
          </aside>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-all duration-200 ${
          sidebarPinned ? 'lg:pl-64' : 'lg:pl-16'
        }`}
      >
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileSidebarOpen((o) => !o);
                } else {
                  setSidebarPinned((p) => !p);
                }
              }}
              aria-label="Buka atau sembunyikan menu samping"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <span className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {activePageTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {outlets.length > 0 && (
              <div className="inline-flex items-center gap-1.5 h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <Store className="w-3.5 h-3.5 text-cyan-700 shrink-0" aria-hidden="true" />
                {outlets.length > 1 ? (
                  <select
                    aria-label="Pilih Outlet"
                    value={activeOutletId}
                    onChange={(e) => setActiveOutletId(e.target.value)}
                    className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer max-w-[130px] sm:max-w-[180px]"
                  >
                    {outlets.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs font-semibold text-slate-800 max-w-[140px] truncate">
                    {activeOutletName}
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredAndSortedEntries.length === 0}
              className="h-9 px-3 sm:px-4 inline-flex items-center gap-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Unduh CSV</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7">
        <Suspense
          fallback={
            <div className="py-12 text-center text-sm text-slate-500">Memuat halaman...</div>
          }
        >
        {cloudLoadingOutlet ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Memuat data {activeOutletName}...
          </div>
        ) : activePage === 'input' ? (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {effectiveSettings.pageLabels?.inputTabLabel || 'Input Sales'} Hari Ini
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Outlet aktif: <span className="font-semibold text-slate-700">{activeOutletName}</span>{' '}
                · Isi tanggal, produk terjual, ringkasan sales, serta rincian voucher dan card dalam
                satu formulir.
              </p>
            </div>

            <SalesForm
              editingEntry={editingEntry}
              settings={effectiveSettings}
              formulas={formulas}
              onSubmit={handleSaveEntry}
              onCancelEdit={handleCancelEdit}
              dateInputRef={dateInputRef}
            />
          </div>
        ) : activePage === 'waste_rerun' ? (
          <WasteRerunPage
            entries={entries}
            settings={effectiveSettings}
            onOpenInputSales={() => goToPage('input')}
            onNotify={(message) => showToast(message)}
          />
        ) : activePage === 'sales_botol' ? (
          <SalesBotolPage
            entries={entries}
            settings={effectiveSettings}
            formulas={formulas}
            onOpenInputSales={() => goToPage('input')}
            onNotify={(message) => showToast(message)}
          />
        ) : activePage === 'persentase' ? (
          <PersentasePage
            entries={entries}
            settings={effectiveSettings}
            onOpenInputSales={() => goToPage('input')}
            onNotify={(message) => showToast(message)}
          />
        ) : activePage === 'dsa' ? (
          <DsaPage
            entries={entries}
            settings={effectiveSettings}
            formulas={formulas}
            onOpenInputSales={() => goToPage('input')}
            onNotify={(message) => showToast(message)}
          />
        ) : activePage === 'monitoring' ? (
          <MonitoringProduksiPage
            entries={entries}
            settings={effectiveSettings}
            formulas={formulas}
            activeOutletId={activeOutletId}
            cloudMonitoringData={cloudMonitoringData}
            cloudMonitoringConfig={cloudMonitoringConfig}
            onCloudMonitoringDataChange={handleCloudMonitoringDataChange}
            onOpenInputSales={() => goToPage('input')}
            onNotify={(message) => showToast(message)}
          />
        ) : activePage === 'stocklist' ? (
          <StocklistPage
            config={stocklist}
            settings={effectiveSettings}
            entries={entries}
            stockOpnameData={stockOpnameData}
            onChange={handleStocklistChange}
            onNotify={(message) => showToast(message)}
          />
        ) : activePage === 'akses' && isAdmin && authUser ? (
          <AdminAccessPanel
            adminUid={authUser.uid}
            outlets={outlets}
            activeOutletId={activeOutletId}
            onOutletsChanged={setOutlets}
            onMigrateLocalToActiveOutlet={handleMigrateLocalToActiveOutlet}
            onNotify={(message) => showToast(message)}
          />
        ) : activePage === 'pengaturan' && isAdmin ? (
          <SettingsPage
            settings={effectiveSettings}
            formulas={formulas}
            entries={entries}
            onSave={handleSaveSettingsAndFormulas}
            onSaveFormulasImmediate={handleSaveFormulasImmediate}
          />
        ) : activePage.startsWith('page_') ? (
          (() => {
            const page = settings.customPages.find((p) => p.id === activePage);
            if (!page) return null;
            return (
              <CustomPageView
                page={page}
                settings={effectiveSettings}
                formulas={formulas}
                entries={entries}
                savedState={customPageData[page.id]}
                onUpdateState={(next) => handleUpdateCustomPageState(page.id, next)}
                onOpenSettings={() => isAdmin && goToPage('pengaturan')}
              />
            );
          })()
        ) : (
          <div className="space-y-8">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Riwayat &amp; Rekap Penjualan
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Pantau riwayat laporan harian, status cek EDC, rekap total CUPS, dan distribusi
                metode pembayaran.
              </p>
            </div>

            <section
              aria-label="Ringkasan angka utama"
              className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
            >
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">Total Nett Sales</p>
                <p className="mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
                  {formatRupiah(stats.totalNett)}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">Total Produk Terjual</p>
                <p className="mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
                  {formatNumber(stats.totalUnits)}{' '}
                  <span className="text-sm font-sans font-normal text-slate-500">unit</span>
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">Total Voucher + Card</p>
                <p className="mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
                  {formatRupiah(stats.totalVoucherCard)}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">Jumlah Laporan</p>
                <p className="mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
                  {formatNumber(stats.totalCount)}
                </p>
              </div>
            </section>

            <SalesTable
              entries={filteredAndSortedEntries}
              totalEntriesCount={entries.length}
              settings={settings}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              edcFilter={edcFilter}
              onEdcFilterChange={setEdcFilter}
              dateFilter={dateFilter}
              onDateFilterChange={setDateFilter}
              sortField={sortField}
              sortDirection={sortDirection}
              onSort={handleSort}
              editingId={editingEntry?.id ?? null}
              onEdit={handleEditEntry}
              onDelete={handleDeleteEntry}
              onClearFilters={handleClearFilters}
              onFocusForm={handleFocusForm}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-6">
                <CupsRecapMatrix entries={filteredAndSortedEntries} settings={settings} />
                <AdditionalRecapMatrix entries={filteredAndSortedEntries} settings={settings} />
              </div>
              <div className="lg:col-span-7">
                <PaymentSummary entries={filteredAndSortedEntries} settings={settings} />
              </div>
            </div>
          </div>
        )}
        </Suspense>
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>Laporan Penjualan · Tersimpan di penyimpanan lokal browser</p>
          {activePage === 'riwayat' && entries.length > 0 && (
            <div>
              {confirmClearAll ? (
                <div className="inline-flex items-center gap-2">
                  <span className="text-slate-700">Hapus semua {entries.length} laporan?</span>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded transition-colors cursor-pointer"
                  >
                    Ya, Hapus
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 rounded transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="text-slate-500 hover:text-red-600 underline underline-offset-2 transition-colors cursor-pointer"
                >
                  Hapus semua data
                </button>
              )}
            </div>
          )}
        </div>
      </footer>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-30 flex items-center gap-3 px-4 py-3 text-sm font-medium text-white bg-slate-900 rounded-lg shadow-lg no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={toast.onAction}
              className="ml-1 text-xs font-semibold text-teal-300 hover:text-teal-200 underline underline-offset-2 whitespace-nowrap cursor-pointer"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
