import React, { useState } from 'react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { Check, Clock, Copy, Eye, EyeOff, LogOut, RefreshCw, ShieldCheck, Store } from 'lucide-react';
import { auth, authEmailToUsername, usernameToAuthEmail } from '../firebase';

interface AuthGateProps {
  mode: 'login' | 'pending_access';
  userEmail?: string | null;
  userUid?: string | null;
  onRetryAccessCheck?: () => void;
}

function mapAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Username atau password salah. Silakan periksa kembali.';
    case 'auth/invalid-email':
      return 'Format username tidak valid. Gunakan huruf, angka, titik, garis bawah, atau strip.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan gagal. Tunggu sebentar lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Login Username/Password (Email/Password) belum diaktifkan di Firebase Console.';
    default:
      return 'Gagal masuk. Periksa koneksi internet lalu coba lagi.';
  }
}

export const AuthGate: React.FC<AuthGateProps> = ({
  mode,
  userEmail,
  userUid,
  onRetryAccessCheck,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);
    const authEmail = usernameToAuthEmail(username);
    if (!authEmail || !password) {
      setErrorText('Username dan password wajib diisi.');
      return;
    }

    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, authEmail, password);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      setErrorText(mapAuthError(code));
    } finally {
      setBusy(false);
    }
  };

  const handleCopyUid = async () => {
    if (!userUid) return;
    try {
      await navigator.clipboard.writeText(userUid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      setCopiedUid(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  if (mode === 'pending_access') {
    const label = authEmailToUsername(userEmail);
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-7 space-y-5">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
            <Clock className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900">Menunggu Akses Outlet</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Akun <span className="font-semibold text-slate-900">{label}</span> berhasil masuk,
              tetapi belum diberi akses ke Outlet 1 / Outlet 2 oleh Admin.
            </p>
          </div>
          {userUid && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="text-[11px] font-medium text-slate-500">UID Akun (untuk Admin):</div>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs font-mono text-slate-800 truncate">{userUid}</code>
                <button
                  type="button"
                  onClick={() => void handleCopyUid()}
                  className="h-7 px-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer shrink-0"
                >
                  {copiedUid ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Salin
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2.5 pt-1">
            {onRetryAccessCheck && (
              <button
                type="button"
                onClick={onRetryAccessCheck}
                className="flex-1 h-10 px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-cyan-700 hover:bg-cyan-800 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Cek Status Akses
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="h-10 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="bg-cyan-700 px-7 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center font-bold text-sm tracking-tight">
              LP
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Laporan Penjualan</h1>
              <p className="text-xs text-cyan-100">Masuk Admin / Staf Outlet</p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="auth-username" className="block text-xs font-medium text-slate-700">
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: admin atau outlet1"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-700"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-700"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {errorText && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
              >
                {errorText}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-10 px-4 text-sm font-semibold text-white bg-cyan-700 hover:bg-cyan-800 disabled:bg-slate-400 rounded-lg transition-colors cursor-pointer"
            >
              {busy ? 'Memeriksa...' : 'Masuk'}
            </button>
          </form>

          <div className="pt-1 space-y-2 text-[11px] text-slate-500 border-t border-slate-100">
            <div className="flex items-start gap-2 pt-3">
              <Store className="w-3.5 h-3.5 text-cyan-700 mt-0.5 shrink-0" aria-hidden="true" />
              <p>Akun dibuat oleh Admin. Hubungi Admin jika butuh akses atau lupa password.</p>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck
                className="w-3.5 h-3.5 text-cyan-700 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <p>Pengaturan &amp; formula terkunci khusus Admin.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
