import React, { useEffect, useState } from 'react';
import { Check, Database, Save, ShieldCheck, Store, Users } from 'lucide-react';
import {
  assignStaffToOutletCloud,
  listAllUsersCloud,
  OutletInfo,
  removeStaffFromOutletCloud,
  renameOutletCloud,
  UserProfile,
} from '../services/firestoreService';
import { authEmailToUsername } from '../firebase';

interface AdminAccessPanelProps {
  adminUid: string;
  outlets: OutletInfo[];
  activeOutletId: string;
  onOutletsChanged: (next: OutletInfo[]) => void;
  onMigrateLocalToActiveOutlet: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminAccessPanel: React.FC<AdminAccessPanelProps> = ({
  adminUid,
  outlets,
  activeOutletId,
  onOutletsChanged,
  onMigrateLocalToActiveOutlet,
  onNotify,
}) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});
  const [savingOutletId, setSavingOutletId] = useState<string | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [migrating, setMigrating] = useState(false);

  useEffect(() => {
    const nextDraft: Record<string, string> = {};
    for (const o of outlets) nextDraft[o.id] = o.name;
    setDraftNames(nextDraft);
  }, [outlets]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoadingUsers(true);
      try {
        const list = await listAllUsersCloud();
        if (active) setUsers(list);
      } catch {
        if (active) onNotify('Gagal memuat daftar pengguna.');
      } finally {
        if (active) setLoadingUsers(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [onNotify]);

  const handleSaveOutletName = async (outlet: OutletInfo) => {
    const nextName = (draftNames[outlet.id] ?? '').trim();
    if (!nextName || nextName === outlet.name) return;
    setSavingOutletId(outlet.id);
    try {
      await renameOutletCloud(outlet.id, nextName);
      onOutletsChanged(
        outlets.map((o) => (o.id === outlet.id ? { ...o, name: nextName } : o))
      );
      onNotify(`Nama outlet diperbarui menjadi "${nextName}".`);
    } catch {
      onNotify('Gagal memperbarui nama outlet.');
    } finally {
      setSavingOutletId(null);
    }
  };

  const handleToggleAccess = async (user: UserProfile, outletId: string) => {
    const key = `${user.uid}:${outletId}`;
    setTogglingKey(key);
    const hasAccess = user.assignedOutletIds.includes(outletId);
    try {
      const nextAssigned = hasAccess
        ? await removeStaffFromOutletCloud(outletId, user)
        : await assignStaffToOutletCloud(outletId, user, adminUid);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === user.uid
            ? {
                ...u,
                assignedOutletIds: nextAssigned,
                hasOutletAccess: nextAssigned.length > 0 || u.role === 'admin',
              }
            : u
        )
      );
      onNotify(
        hasAccess
          ? `Akses ${authEmailToUsername(user.email)} ke ${outletId} dicabut.`
          : `${authEmailToUsername(user.email)} diberi akses ke ${outletId}.`
      );
    } catch {
      onNotify('Gagal memperbarui akses outlet.');
    } finally {
      setTogglingKey(null);
    }
  };

  const handleMigrate = async () => {
    if (migrating) return;
    setMigrating(true);
    try {
      await onMigrateLocalToActiveOutlet();
    } finally {
      setMigrating(false);
    }
  };

  const activeOutletName =
    outlets.find((o) => o.id === activeOutletId)?.name ?? activeOutletId;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Kelola Outlet &amp; Tim
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Atur nama outlet, beri akses staf ke Outlet 1 atau Outlet 2, dan pindahkan data lama dari
          browser ke cloud.
        </p>
      </div>

      {/* Outlet Names */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Store className="w-4 h-4 text-cyan-700" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">Daftar Outlet</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {outlets.map((outlet) => (
            <div
              key={outlet.id}
              className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5"
            >
              <label
                htmlFor={`outlet-name-${outlet.id}`}
                className="block text-xs font-medium text-slate-500"
              >
                ID: <span className="font-mono text-slate-700">{outlet.id}</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  id={`outlet-name-${outlet.id}`}
                  type="text"
                  maxLength={100}
                  value={draftNames[outlet.id] ?? ''}
                  onChange={(e) =>
                    setDraftNames((prev) => ({ ...prev, [outlet.id]: e.target.value }))
                  }
                  className="flex-1 h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-700"
                />
                <button
                  type="button"
                  disabled={
                    savingOutletId === outlet.id ||
                    !(draftNames[outlet.id] ?? '').trim() ||
                    (draftNames[outlet.id] ?? '').trim() === outlet.name
                  }
                  onClick={() => void handleSaveOutletName(outlet)}
                  className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 disabled:bg-slate-300 disabled:text-slate-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  Simpan
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Staff Access Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-cyan-700" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">Akses Akun &amp; Staf Outlet</h2>
        </div>
        <p className="text-xs text-slate-500">
          Minta staf login sekali dengan akun Google mereka, lalu centang outlet yang boleh mereka
          isi di bawah ini. Menu <strong>Pengaturan &amp; Formula</strong> hanya bisa diakses oleh
          Admin.
        </p>

        {loadingUsers ? (
          <div className="py-6 text-sm text-slate-500">Memuat daftar pengguna...</div>
        ) : users.length === 0 ? (
          <div className="py-6 text-sm text-slate-500">Belum ada pengguna terdaftar.</div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Peran</th>
                  {outlets.map((o) => (
                    <th key={o.id} className="px-4 py-3 text-center">
                      {o.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.map((u) => (
                  <tr key={u.uid} className="bg-white">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {u.displayName || authEmailToUsername(u.email) || '-'}
                      </div>
                      <div className="text-xs text-slate-500">{authEmailToUsername(u.email)}</div>
                    </td>
                    <td className="px-4 py-3">
                      {u.role === 'admin' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold text-cyan-800 bg-cyan-50 border border-cyan-200 rounded-md">
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          Admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-md">
                          Staf
                        </span>
                      )}
                    </td>
                    {outlets.map((o) => {
                      const assigned = u.role === 'admin' || u.assignedOutletIds.includes(o.id);
                      const isBusy = togglingKey === `${u.uid}:${o.id}`;
                      return (
                        <td key={o.id} className="px-4 py-3 text-center">
                          {u.role === 'admin' ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-cyan-50 text-cyan-700">
                              <Check className="w-4 h-4" aria-hidden="true" />
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleAccess(u, o.id)}
                              className={`h-8 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                                assigned
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                                  : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                              } disabled:opacity-50`}
                            >
                              {isBusy ? '...' : assigned ? 'Aktif' : 'Beri Akses'}
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* One-Click Local Migration */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-cyan-700" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Impor Data Lokal Browser ke Cloud
          </h2>
        </div>
        <p className="text-sm text-slate-600">
          Jika di browser ini masih ada laporan, pengaturan, stocklist, monitoring, atau formula
          lama yang tersimpan sebelum memakai Firebase, klik tombol di bawah untuk mengunggahnya ke{' '}
          <span className="font-semibold text-slate-900">{activeOutletName}</span>.
        </p>
        <button
          type="button"
          disabled={migrating}
          onClick={() => void handleMigrate()}
          className="h-10 px-4 inline-flex items-center gap-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 rounded-lg transition-colors cursor-pointer"
        >
          <Database className="w-4 h-4" aria-hidden="true" />
          {migrating
            ? 'Mengunggah data lokal...'
            : `Impor Data Lokal ke ${activeOutletName}`}
        </button>
      </section>
    </div>
  );
};
