import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
let cachedAccessToken: string | null = null;
let checkedRedirect = false;

export const isTopLevelWindow = (): boolean => {
  try {
    return window.self === window.top;
  } catch {
    return false;
  }
};

const clearFailedOriginValidationCache = () => {
  try {
    const internalAuth = auth as unknown as {
      _key?: () => string;
      _popupRedirectResolver?: {
        originValidationPromises?: Record<string, Promise<unknown>>;
      };
    };
    const key = internalAuth._key?.();
    const promises = internalAuth._popupRedirectResolver?.originValidationPromises;
    if (key && promises && key in promises) {
      delete promises[key];
    }
  } catch {
    // Ignore if internal Firebase Auth structure changes in future SDK versions
  }
};

export const formatAuthErrorMessage = (err: unknown): string => {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  const detail =
    typeof err === 'object' &&
    err !== null &&
    'customData' in err &&
    typeof (err as { customData?: { message?: unknown } }).customData?.message === 'string'
      ? String((err as { customData: { message: string } }).customData.message)
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${host}" belum terdaftar di Authorized domains Firebase Console (kode: ${code}). Tambahkan domain tersebut di Authentication → Settings → Authorized domains.`;
    case 'auth/popup-blocked':
      return `Pop-up diblokir oleh browser HP (kode: ${code}). Coba tombol "Masuk tanpa pop-up (untuk HP)" di bawah atau izinkan pop-up di Chrome/Safari.`;
    case 'auth/popup-closed-by-user':
      return `Jendela login Google ditutup sebelum selesai (kode: ${code}). Silakan coba lagi atau gunakan tombol "Masuk tanpa pop-up (untuk HP)".`;
    case 'auth/cancelled-popup-request':
      return `Permintaan login dibatalkan (kode: ${code}). Tunggu sebentar lalu ketuk sekali tombol Sign in with Google.`;
    case 'auth/operation-not-allowed':
      return `Metode login Google belum aktif di Firebase Console (kode: ${code}).`;
    case 'auth/network-request-failed': {
      const suffix = detail ? ` [${detail}]` : '';
      return `Browser tidak dapat menghubungi layanan login Google (kode: ${code})${suffix}. Pastikan koneksi stabil, matikan sementara AdBlock/VPN/Private DNS (atau coba ganti Wi-Fi ke data seluler), lalu tekan coba lagi.`;
    }
    default: {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      return code ? `${msg} (${code})` : msg;
    }
  }
};

export const initAuth = (
  onAuthSuccess?: (user: User, token: string, fromRedirect?: boolean) => void,
  onAuthFailure?: (notice?: string) => void
) => {
  let active = true;
  let unsubscribeAuth = () => {};

  const start = async () => {
    // Handle redirect sign-in result once on initial load (top-level only)
    if (!checkedRedirect && isTopLevelWindow()) {
      checkedRedirect = true;
      try {
        const redirectResult = await getRedirectResult(auth);
        if (redirectResult && active) {
          const credential = GoogleAuthProvider.credentialFromResult(redirectResult);
          if (credential?.accessToken) {
            cachedAccessToken = credential.accessToken;
            onAuthSuccess?.(redirectResult.user, cachedAccessToken, true);
          }
        }
      } catch (err) {
        if (active) {
          console.error('Redirect sign-in error:', err);
          onAuthFailure?.(formatAuthErrorMessage(err));
        }
      }
    }

    if (!active) return;

    unsubscribeAuth = onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        if (cachedAccessToken) {
          onAuthSuccess?.(user, cachedAccessToken, false);
        } else if (!isSigningIn) {
          cachedAccessToken = null;
          onAuthFailure?.();
        }
      } else {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    });
  };

  void start();

  return () => {
    active = false;
    unsubscribeAuth();
  };
};

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google tidak diterima. Silakan coba masuk kembali.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: unknown }).code === 'auth/network-request-failed'
    ) {
      clearFailedOriginValidationCache();
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
};

export const googleSignInRedirect = async (): Promise<void> => {
  isSigningIn = true;
  try {
    await signInWithRedirect(auth, provider);
  } catch (err) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: unknown }).code === 'auth/network-request-failed'
    ) {
      clearFailedOriginValidationCache();
    }
    isSigningIn = false;
    throw err;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};
