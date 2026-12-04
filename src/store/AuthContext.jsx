import { createContext, useContext, useState } from 'react';
import { nowStamp, todayISO } from '../utils/helpers';
import { apiRequest, setAuthToken } from '../utils/api';

const SESSION_KEY = 'sfa_react_session';
const OTP_KEY = 'sfa_react_otp';
const OTP_META_KEY = 'sfa_react_otp_meta';
const LOGOUT_REASON_KEY = 'sfa_react_logout_reason';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const lsRead = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return v ?? d;
  } catch {
    return d;
  }
};
const lsWrite = (k, v) => localStorage.setItem(k, JSON.stringify(v));

export function passwordPolicy(p) {
  if (!p || p.length < 8) return 'Kata sandi minimal 8 karakter.';
  if (!/[A-Z]/.test(p)) return 'Wajib mengandung minimal 1 huruf besar.';
  if (!/[a-z]/.test(p)) return 'Wajib mengandung minimal 1 huruf kecil.';
  if (!/[0-9]/.test(p)) return 'Wajib mengandung minimal 1 angka.';
  return null;
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const s = lsRead(SESSION_KEY, null);
    if (!s || !s.user) return null;
    if (s.token) setAuthToken(s.token);
    return { ...s.user, loginAt: s.at };
  });

  const login = async (email, password) => {
    email = (email || '').trim();
    if (!EMAIL_RE.test(email)) return { field: 'email', message: 'Format email tidak valid.' };
    if (!password) return { field: 'password', message: 'Kolom ini wajib diisi.' };

    try {
      // Hanya memanggil endpoint login (tidak menarik seluruh database)
      const res = await apiRequest('/v1/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      const authToken = res?.token || res?.access_token || res?.data?.token || null;
      if (authToken) setAuthToken(authToken);

      const rawUser = res?.user || res?.data?.user || {};
      const loggedUser = {
        ...rawUser,
        nama: rawUser.nama || rawUser.name || '',
        name: rawUser.name || rawUser.nama || '',
        role: (rawUser.role || '').toLowerCase(),
        loginAt: nowStamp(),
      };

      lsWrite(SESSION_KEY, {
        userId: loggedUser.id,
        user: loggedUser,
        token: authToken,
        at: loggedUser.loginAt,
      });
      setUser(loggedUser);

      return { ok: true, user: loggedUser };
    } catch (err) {
      if (err?.raw?.blocked) return { blocked: true, minutes: err.raw.minutes || 15 };
      return { message: err?.message || 'Email atau kata sandi tidak sesuai.' };
    }
  };

  const logout = async (reason) => {
    await apiRequest('/v1/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    localStorage.removeItem(SESSION_KEY);
    if (reason) sessionStorage.setItem(LOGOUT_REASON_KEY, reason);
    setUser(null);
  };

  const consumeLogoutReason = () => {
    const r = sessionStorage.getItem(LOGOUT_REASON_KEY);
    sessionStorage.removeItem(LOGOUT_REASON_KEY);
    return r;
  };

  const getOtpState = () => {
    const otp = lsRead(OTP_KEY, null);
    if (!otp) return { code: null, meta: null };
    return {
      code: otp.code,
      meta: {
        email: otp.email,
        expiresAt: otp.expiresAt,
        resendAt: otp.resendAt || 0,
        verified: Boolean(otp.verified),
      },
    };
  };

  const requestOtp = (email) => {
    email = (email || '').trim();
    if (!EMAIL_RE.test(email)) {
      return { field: 'email', error: 'Format email tidak valid.', message: 'Format email tidak valid.' };
    }
    const meta = lsRead(OTP_META_KEY, {});
    const m = meta[email.toLowerCase()];
    if (m && m.date === todayISO() && m.count >= 3) {
      const msg = 'Batas permintaan OTP harian telah tercapai. Silakan hubungi Administrator Anda.';
      return { limit: msg, error: msg };
    }
    if (m && m.last && Date.now() - m.last < 60000) {
      const sec = Math.ceil((60000 - (Date.now() - m.last)) / 1000);
      return { cooldown: sec, error: `Tunggu ${sec} detik sebelum meminta kode OTP baru.` };
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 5 * 60 * 1000;
    const resendAt = Date.now() + 60 * 1000;

    lsWrite(OTP_KEY, { email: email.toLowerCase(), code, expiresAt, resendAt, verified: false });
    meta[email.toLowerCase()] = {
      date: todayISO(),
      count: (m && m.date === todayISO() ? m.count : 0) + 1,
      last: Date.now(),
    };
    lsWrite(OTP_META_KEY, meta);

    return {
      ok: true,
      code,
      email: email.toLowerCase(),
      meta: { email: email.toLowerCase(), expiresAt, resendAt, verified: false },
    };
  };

  const verifyOtp = (code) => {
    const otp = lsRead(OTP_KEY, null);
    if (!otp || String(code || '').trim() !== otp.code || Date.now() > otp.expiresAt) {
      const msg = 'Kode OTP tidak valid atau masa berlakunya telah habis.';
      return { error: msg, message: msg };
    }
    lsWrite(OTP_KEY, { ...otp, verified: true });
    return { ok: true, email: otp.email };
  };

  const resetPassword = (p1, p2 = null) => {
    const v = passwordPolicy(p1);
    if (v) return { field: 'p1', error: v, message: v };
    if (p2 !== null && p1 !== p2) {
      const msg = 'Konfirmasi kata sandi tidak sama.';
      return { field: 'p2', error: msg, message: msg };
    }
    const otp = lsRead(OTP_KEY, null);
    if (!otp || !otp.verified) {
      const msg = 'Sesi reset tidak ditemukan. Ulangi proses lupa kata sandi.';
      return { error: msg, message: msg };
    }
    localStorage.removeItem(OTP_KEY);
    return { ok: true };
  };

  const homePath = (role) => (role === 'sales' ? '/app' : role === 'finance' ? '/dashboard/billing' : '/dashboard');

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        getOtpState,
        requestOtp,
        verifyOtp,
        resetPassword,
        homePath,
        consumeLogoutReason,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);