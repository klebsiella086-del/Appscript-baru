import React from 'react';
import { FileSpreadsheet, FolderPlus, RefreshCw } from 'lucide-react';
import { isTopLevelWindow } from '../services/googleAuth';

interface GoogleAuthScreenProps {
  onSignIn: () => void;
  onSignInRedirect?: () => void;
  isSigningIn: boolean;
  notice?: string | null;
}

export const GoogleAuthScreen: React.FC<GoogleAuthScreenProps> = ({
  onSignIn,
  onSignInRedirect,
  isSigningIn,
  notice,
}) => {
  const showRedirectOption = isTopLevelWindow() && Boolean(onSignInRedirect);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8">
        <div className="text-lg font-bold tracking-tight text-slate-900">SIM-ICU</div>

        <h1 className="mt-5 text-2xl font-semibold leading-tight tracking-tight text-slate-900">
          Hubungkan Google Sheets &amp; Google Drive
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
          Masuk dengan akun Google Anda agar laporan pasien ICU tersinkron langsung ke Google
          Sheets — tanpa perlu menyalin <span className="font-mono text-xs">Code.gs</span> atau{' '}
          <span className="font-mono text-xs">Index.html</span> secara manual.
        </p>

        <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>Membaca &amp; memperbarui laporan pasien ICU 12 kolom langsung di Google Sheets.</span>
          </div>
          <div className="flex items-start gap-3">
            <FolderPlus className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>
              Membuat folder <strong className="font-semibold">Laporan Pasien ICU</strong> &amp;
              file spreadsheet baru otomatis saat bulan berganti.
            </span>
          </div>
          <div className="flex items-start gap-3">
            <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>
              Setiap perubahan &amp; pembuatan file baru selalu meminta konfirmasi Anda terlebih
              dahulu.
            </span>
          </div>
        </div>

        {notice && (
          <div
            role="alert"
            className="mt-5 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 break-words"
          >
            <p>{notice}</p>
            {notice.includes('auth/network-request-failed') && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-2 inline-flex items-center gap-1.5 font-semibold text-amber-950 underline underline-offset-2 hover:text-amber-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Muat ulang halaman
              </button>
            )}
          </div>
        )}

        <div className="mt-7 space-y-2.5">
          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="inline-flex h-11 w-full items-center justify-center gap-3 rounded-md border border-[#747775] bg-white px-4 text-sm font-medium text-[#1f1f1f] transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-700/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <svg
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              className="h-5 w-5 shrink-0"
              aria-hidden="true"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
              <path fill="none" d="M0 0h48v48H0z" />
            </svg>
            <span className="whitespace-nowrap">
              {isSigningIn ? 'Menghubungkan ke Google...' : 'Sign in with Google'}
            </span>
          </button>

          {showRedirectOption && (
            <button
              type="button"
              onClick={onSignInRedirect}
              disabled={isSigningIn}
              className="w-full rounded-md py-2 text-xs font-medium text-teal-700 transition-colors hover:bg-teal-50 hover:text-teal-900 disabled:opacity-60"
            >
              Pop-up terblokir di HP? Masuk tanpa pop-up
            </button>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-slate-400">
          Aplikasi hanya mengakses spreadsheet dan folder yang dibuat atau digunakan bersama
          SIM-ICU, atas izin Anda.
        </p>
      </div>
    </div>
  );
};
