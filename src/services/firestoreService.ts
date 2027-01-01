import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeForFirestore,
} from '../firebase';
import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { FormulaConfig } from '../types/formula';
import { CustomPageDataMap, CustomPageSavedState } from '../utils/customPageStorage';
import { StocklistConfig } from '../types/stocklist';
import { StockOpnameDataMap, StockOpnameMonth } from '../types/stockOpname';
import { MonitoringConfig, MonitoringDataMap } from '../types/monitoring';

export type UserRole = 'admin' | 'staff';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  hasOutletAccess: boolean;
  assignedOutletIds: string[];
}

export interface OutletInfo {
  id: string;
  name: string;
  active: boolean;
}

export interface OutletMemberInfo {
  uid: string;
  outletId: string;
  email: string;
  displayName: string;
  addedBy: string;
}

export interface CloudOutletData {
  entries: SalesEntry[];
  customPageData: CustomPageDataMap;
  stocklist: StocklistConfig | null;
  stockOpnameData: StockOpnameDataMap;
  monitoringData: MonitoringDataMap;
}

export interface CloudGlobalConfig {
  settings: AppSettings | null;
  formulas: FormulaConfig | null;
  monitoringConfig: MonitoringConfig | null;
}

export const DEFAULT_OUTLET_IDS = ['outlet_1', 'outlet_2'] as const;

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || 'doc_1';
}

function isBootstrapEmail(user: User): boolean {
  return (
    Boolean(user.emailVerified) &&
    (user.email ?? '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
  );
}

/**
 * Ensures the signed-in user has a profile document in /users/{uid} and determines admin status.
 */
export async function ensureUserProfile(user: User): Promise<{
  profile: UserProfile;
  isAdmin: boolean;
}> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const bootstrap = isBootstrapEmail(user);

  let isAdminFlag = bootstrap;
  if (!isAdminFlag) {
    const adminRef = doc(db, 'admins', user.uid);
    try {
      const adminSnap = await getDoc(adminRef);
      if (adminSnap.exists()) {
        isAdminFlag = true;
      }
    } catch {
      isAdminFlag = false;
    }
  }

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const nextProfile: UserProfile = {
        uid: user.uid,
        email: (user.email ?? '').trim(),
        displayName: (user.displayName ?? user.email?.split('@')[0] ?? 'Pengguna').slice(0, 120),
        role: isAdminFlag ? 'admin' : 'staff',
        hasOutletAccess: isAdminFlag,
        assignedOutletIds: isAdminFlag ? ['outlet_1', 'outlet_2'] : [],
      };
      await setDoc(userRef, {
        ...nextProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { profile: nextProfile, isAdmin: isAdminFlag };
    }

    const data = snap.data() as Partial<UserProfile>;
    const normalized: UserProfile = {
      uid: user.uid,
      email: typeof data.email === 'string' ? data.email : (user.email ?? ''),
      displayName:
        typeof data.displayName === 'string'
          ? data.displayName
          : (user.displayName ?? 'Pengguna'),
      role: data.role === 'admin' || isAdminFlag ? 'admin' : 'staff',
      hasOutletAccess: Boolean(data.hasOutletAccess || isAdminFlag),
      assignedOutletIds: Array.isArray(data.assignedOutletIds)
        ? data.assignedOutletIds.filter((x): x is string => typeof x === 'string').slice(0, 10)
        : [],
    };
    return { profile: normalized, isAdmin: isAdminFlag || data.role === 'admin' };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

/**
 * Ensures the two default outlets exist when an admin signs in for the first time.
 */
export async function ensureDefaultOutlets(preferredFirstName?: string): Promise<OutletInfo[]> {
  const outletsPath = 'outlets';
  try {
    const q = query(collection(db, outletsPath), limit(20));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs
        .map((d) => {
          const v = d.data() as Partial<OutletInfo>;
          return {
            id: d.id,
            name: typeof v.name === 'string' && v.name.trim() ? v.name.trim() : d.id,
            active: v.active !== false,
          };
        })
        .sort((a, b) => a.id.localeCompare(b.id));
    }

    const firstLabel =
      preferredFirstName && preferredFirstName.trim()
        ? preferredFirstName.trim().slice(0, 100)
        : 'Outlet 1';
    const defaults: OutletInfo[] = [
      { id: 'outlet_1', name: firstLabel, active: true },
      { id: 'outlet_2', name: 'Outlet 2', active: true },
    ];

    const batch = writeBatch(db);
    for (const o of defaults) {
      batch.set(doc(db, 'outlets', o.id), {
        id: o.id,
        name: o.name,
        active: o.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return defaults;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, outletsPath);
  }
}

export async function loadAvailableOutlets(
  profile: UserProfile,
  isAdmin: boolean
): Promise<OutletInfo[]> {
  if (isAdmin) {
    try {
      const q = query(collection(db, 'outlets'), limit(20));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => {
          const v = d.data() as Partial<OutletInfo>;
          return {
            id: d.id,
            name: typeof v.name === 'string' && v.name.trim() ? v.name.trim() : d.id,
            active: v.active !== false,
          };
        })
        .sort((a, b) => a.id.localeCompare(b.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'outlets');
    }
  }

  const ids = profile.assignedOutletIds.slice(0, 10);
  const results: OutletInfo[] = [];
  for (const id of ids) {
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) continue;
    try {
      const snap = await getDoc(doc(db, 'outlets', id));
      if (snap.exists()) {
        const v = snap.data() as Partial<OutletInfo>;
        results.push({
          id: snap.id,
          name: typeof v.name === 'string' && v.name.trim() ? v.name.trim() : snap.id,
          active: v.active !== false,
        });
      }
    } catch {
      // Membership may have been revoked; skip this outlet silently.
    }
  }
  return results.sort((a, b) => a.id.localeCompare(b.id));
}

export async function loadGlobalConfig(isAdmin: boolean): Promise<CloudGlobalConfig> {
  const result: CloudGlobalConfig = {
    settings: null,
    formulas: null,
    monitoringConfig: null,
  };

  try {
    const settingsSnap = await getDoc(doc(db, 'appConfig', 'settings'));
    if (settingsSnap.exists()) {
      result.settings = (settingsSnap.data().payload as AppSettings) ?? null;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'appConfig/settings');
  }

  try {
    const monCfgSnap = await getDoc(doc(db, 'appConfig', 'monitoringConfig'));
    if (monCfgSnap.exists()) {
      result.monitoringConfig = (monCfgSnap.data().payload as MonitoringConfig) ?? null;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'appConfig/monitoringConfig');
  }

  // Strictly only Admin fetches formulas — Firestore rules block staff reads completely.
  if (isAdmin) {
    try {
      const formulaSnap = await getDoc(doc(db, 'appConfig', 'formulas'));
      if (formulaSnap.exists()) {
        result.formulas = (formulaSnap.data().payload as FormulaConfig) ?? null;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'appConfig/formulas');
    }
  }

  return result;
}

export async function saveAppSettingsCloud(settings: AppSettings, uid: string): Promise<void> {
  const path = 'appConfig/settings';
  try {
    await setDoc(doc(db, 'appConfig', 'settings'), {
      id: 'settings',
      payload: sanitizeForFirestore(settings),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveFormulasCloud(formulas: FormulaConfig, uid: string): Promise<void> {
  const path = 'appConfig/formulas';
  try {
    await setDoc(doc(db, 'appConfig', 'formulas'), {
      id: 'formulas',
      payload: sanitizeForFirestore(formulas),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveMonitoringConfigCloud(
  config: MonitoringConfig,
  uid: string
): Promise<void> {
  const path = 'appConfig/monitoringConfig';
  try {
    await setDoc(doc(db, 'appConfig', 'monitoringConfig'), {
      id: 'monitoringConfig',
      payload: sanitizeForFirestore(config),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadOutletOperationalData(outletId: string): Promise<CloudOutletData> {
  const entries: SalesEntry[] = [];
  const customPageData: CustomPageDataMap = {};
  let stocklist: StocklistConfig | null = null;
  const stockOpnameData: StockOpnameDataMap = {};
  const monitoringData: MonitoringDataMap = {};

  const entriesPath = `outlets/${outletId}/salesEntries`;
  try {
    const q = query(
      collection(db, 'outlets', outletId, 'salesEntries'),
      where('outletId', '==', outletId),
      limit(250)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const payload = d.data().payload as SalesEntry | undefined;
      if (payload && typeof payload.date === 'string') {
        entries.push({ ...payload, id: d.id });
      }
    }
    entries.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, entriesPath);
  }

  const customPath = `outlets/${outletId}/customPages`;
  try {
    const q = query(
      collection(db, 'outlets', outletId, 'customPages'),
      where('outletId', '==', outletId),
      limit(50)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const payload = d.data().payload as CustomPageSavedState | undefined;
      if (payload) {
        customPageData[d.id] = payload;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, customPath);
  }

  const stocklistPath = `outlets/${outletId}/stocklist/current`;
  try {
    const snap = await getDoc(doc(db, 'outlets', outletId, 'stocklist', 'current'));
    if (snap.exists()) {
      stocklist = (snap.data().payload as StocklistConfig) ?? null;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, stocklistPath);
  }

  const opnamePath = `outlets/${outletId}/stockOpname`;
  try {
    const q = query(
      collection(db, 'outlets', outletId, 'stockOpname'),
      where('outletId', '==', outletId),
      limit(36)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const payload = d.data().payload as StockOpnameMonth | undefined;
      if (payload) {
        stockOpnameData[d.id] = payload;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, opnamePath);
  }

  const monitoringPath = `outlets/${outletId}/monitoringData`;
  try {
    const q = query(
      collection(db, 'outlets', outletId, 'monitoringData'),
      where('outletId', '==', outletId),
      limit(36)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const monthMap = d.data().payload as MonitoringDataMap | undefined;
      if (monthMap && typeof monthMap === 'object') {
        Object.assign(monitoringData, monthMap);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, monitoringPath);
  }

  return { entries, customPageData, stocklist, stockOpnameData, monitoringData };
}

export async function upsertSalesEntryCloud(
  outletId: string,
  entry: SalesEntry,
  actorUid: string,
  isNew: boolean
): Promise<void> {
  const entryId = sanitizeDocId(entry.id);
  const path = `outlets/${outletId}/salesEntries/${entryId}`;
  const ref = doc(db, 'outlets', outletId, 'salesEntries', entryId);
  const safePayload = sanitizeForFirestore({ ...entry, id: entryId });
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : '2026-01-01';

  try {
    if (isNew) {
      await setDoc(ref, {
        id: entryId,
        outletId,
        ownerUid: actorUid,
        date: safeDate,
        payload: safePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, {
          date: safeDate,
          payload: safePayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id: entryId,
          outletId,
          ownerUid: actorUid,
          date: safeDate,
          payload: safePayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteSalesEntryCloud(outletId: string, entryId: string): Promise<void> {
  const safeId = sanitizeDocId(entryId);
  const path = `outlets/${outletId}/salesEntries/${safeId}`;
  try {
    await deleteDoc(doc(db, 'outlets', outletId, 'salesEntries', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCustomPageStateCloud(
  outletId: string,
  pageId: string,
  state: CustomPageSavedState,
  uid: string
): Promise<void> {
  const safeId = sanitizeDocId(pageId);
  const path = `outlets/${outletId}/customPages/${safeId}`;
  try {
    await setDoc(doc(db, 'outlets', outletId, 'customPages', safeId), {
      id: safeId,
      outletId,
      payload: sanitizeForFirestore(state),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveStocklistCloud(
  outletId: string,
  config: StocklistConfig,
  uid: string
): Promise<void> {
  const path = `outlets/${outletId}/stocklist/current`;
  try {
    await setDoc(doc(db, 'outlets', outletId, 'stocklist', 'current'), {
      id: 'current',
      outletId,
      payload: sanitizeForFirestore(config),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveMonitoringMonthCloud(
  outletId: string,
  monthKey: string,
  monthData: MonitoringDataMap,
  uid: string
): Promise<void> {
  const safeId = sanitizeDocId(monthKey);
  const path = `outlets/${outletId}/monitoringData/${safeId}`;
  try {
    await setDoc(doc(db, 'outlets', outletId, 'monitoringData', safeId), {
      id: safeId,
      outletId,
      payload: sanitizeForFirestore(monthData),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================================
// Admin-Only: Outlet & Team Access Management
// ============================================================================

export async function listAllUsersCloud(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const v = d.data() as Partial<UserProfile>;
        return {
          uid: d.id,
          email: typeof v.email === 'string' ? v.email : '',
          displayName: typeof v.displayName === 'string' ? v.displayName : '',
          role: v.role === 'admin' ? 'admin' : 'staff',
          hasOutletAccess: Boolean(v.hasOutletAccess),
          assignedOutletIds: Array.isArray(v.assignedOutletIds)
            ? v.assignedOutletIds.filter((x): x is string => typeof x === 'string').slice(0, 10)
            : [],
        } satisfies UserProfile;
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function listOutletMembersCloud(outletId: string): Promise<OutletMemberInfo[]> {
  const path = `outlets/${outletId}/members`;
  try {
    const q = query(
      collection(db, 'outlets', outletId, 'members'),
      where('outletId', '==', outletId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OutletMemberInfo);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function renameOutletCloud(outletId: string, name: string): Promise<void> {
  const trimmed = name.trim().slice(0, 100);
  if (!trimmed) return;
  const path = `outlets/${outletId}`;
  try {
    await updateDoc(doc(db, 'outlets', outletId), {
      name: trimmed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function assignStaffToOutletCloud(
  outletId: string,
  targetUser: UserProfile,
  adminUid: string
): Promise<string[]> {
  const nextOutlets = Array.from(new Set([...targetUser.assignedOutletIds, outletId])).slice(0, 10);
  const path = `outlets/${outletId}/members/${targetUser.uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'outlets', outletId, 'members', targetUser.uid), {
      uid: targetUser.uid,
      outletId,
      email: targetUser.email,
      displayName: targetUser.displayName.slice(0, 120),
      addedBy: adminUid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', targetUser.uid), {
      hasOutletAccess: true,
      assignedOutletIds: nextOutlets,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return nextOutlets;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeStaffFromOutletCloud(
  outletId: string,
  targetUser: UserProfile
): Promise<string[]> {
  const nextOutlets = targetUser.assignedOutletIds.filter((id) => id !== outletId);
  const path = `outlets/${outletId}/members/${targetUser.uid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'outlets', outletId, 'members', targetUser.uid));
    batch.update(doc(db, 'users', targetUser.uid), {
      hasOutletAccess: nextOutlets.length > 0 || targetUser.role === 'admin',
      assignedOutletIds: nextOutlets,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return nextOutlets;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface LocalMigrationPayload {
  entries: SalesEntry[];
  settings: AppSettings;
  formulas: FormulaConfig;
  customPageData: CustomPageDataMap;
  stocklist: StocklistConfig;
  monitoringData: MonitoringDataMap;
  monitoringConfig: MonitoringConfig;
}

export async function migrateLocalDataToOutletCloud(
  outletId: string,
  adminUid: string,
  data: LocalMigrationPayload
): Promise<{ entriesCount: number }> {
  // Save global config docs first
  await saveAppSettingsCloud(data.settings, adminUid);
  await saveFormulasCloud(data.formulas, adminUid);
  await saveMonitoringConfigCloud(data.monitoringConfig, adminUid);

  // Batch upload sales entries in chunks of 400 (Firestore batch limit is 500)
  const chunkSize = 400;
  for (let i = 0; i < data.entries.length; i += chunkSize) {
    const slice = data.entries.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const entry of slice) {
      const safeId = sanitizeDocId(entry.id);
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : '2026-01-01';
      const ts = serverTimestamp();
      batch.set(doc(db, 'outlets', outletId, 'salesEntries', safeId), {
        id: safeId,
        outletId,
        ownerUid: adminUid,
        date: safeDate,
        payload: sanitizeForFirestore({ ...entry, id: safeId }),
        createdAt: ts,
        updatedAt: ts,
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `outlets/${outletId}/salesEntries`);
    }
  }

  // Upload custom pages data
  for (const [pageId, state] of Object.entries(data.customPageData)) {
    await saveCustomPageStateCloud(outletId, pageId, state, adminUid);
  }

  // Upload stocklist
  await saveStocklistCloud(outletId, data.stocklist, adminUid);

  // Group monitoring data by YYYY-MM
  const byMonth: Record<string, MonitoringDataMap> = {};
  for (const [dateKey, val] of Object.entries(data.monitoringData)) {
    const monthKey = /^\d{4}-\d{2}/.test(dateKey) ? dateKey.slice(0, 7) : 'misc';
    if (!byMonth[monthKey]) byMonth[monthKey] = {};
    byMonth[monthKey][dateKey] = val;
  }
  for (const [monthKey, monthMap] of Object.entries(byMonth)) {
    await saveMonitoringMonthCloud(outletId, monthKey, monthMap, adminUid);
  }

  return { entriesCount: data.entries.length };
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return '-';
  return ts.toDate().toLocaleString('id-ID');
}
