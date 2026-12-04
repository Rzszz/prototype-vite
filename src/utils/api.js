const DEFAULT_API_BASE = 'http://127.0.0.1:8000/api';
export const API_BASE = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE;
const TOKEN_KEY = 'sfa_auth_token';

export function getAuthToken() {
  const direct =
    localStorage.getItem(TOKEN_KEY) ||
    localStorage.getItem('sfa_token') ||
    localStorage.getItem('token');
  if (direct) return direct;

  try {
    const parsed = JSON.parse(localStorage.getItem('sfa_react_session') || 'null');
    return parsed?.token || parsed?.access_token || null;
  } catch {
    return null;
  }
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function extractErrorMessage(data, status) {
  if (data?.errors && typeof data.errors === 'object') {
    const firstFieldErrors = Object.values(data.errors).flat().filter(Boolean);
    if (firstFieldErrors.length > 0) return firstFieldErrors[0];
  }
  if (data?.message) return data.message;
  if (status === 401) return 'Sesi berakhir. Silakan login kembali.';
  if (status === 403) return 'Akses ditolak. Anda tidak memiliki izin untuk aksi ini.';
  if (status === 404) return 'Data tidak ditemukan di server.';
  return `Terjadi kesalahan server (${status}).`;
}

/**
 * Helper untuk mengambil pesan error asli dari object error API di blok catch
 */
export function getServerErrorMessage(err, fallback = 'Terjadi kesalahan pada server.') {
  if (!err) return fallback;
  if (typeof err === 'string') return err;

  const errors = err.errors || err.raw?.errors || err.response?.data?.errors;
  if (errors && typeof errors === 'object') {
    const messages = Object.values(errors).flat().filter(Boolean);
    if (messages.length > 0) return messages[0];
  }

  return (
    err.message ||
    err.raw?.message ||
    err.response?.data?.message ||
    fallback
  );
}

export async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const isFormData = options.body instanceof FormData;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = extractErrorMessage(data, res.status);
    throw { status: res.status, message, errors: data?.errors || null, raw: data };
  }
  return data;
}

/**
 * Helper paginasi & list standar dari Laravel Resource
 * Mengembalikan { items: [...], meta: { current_page, last_page, total, per_page } }
 */
export function unwrapPaginated(res) {
  if (Array.isArray(res)) {
    return {
      items: res,
      meta: { current_page: 1, last_page: 1, total: res.length, per_page: res.length || 15 },
    };
  }
  const items = Array.isArray(res?.data) ? res.data : [];
  const meta = res?.meta || {
    current_page: 1,
    last_page: 1,
    total: items.length,
    per_page: items.length || 15,
  };
  return { items, meta };
}

/**
 * Upload file ke storage/app/public/uploads/{folder} melalui POST /v1/upload
 */
export async function uploadFileToServer(file, folder = 'general') {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  const res = await apiRequest('/v1/upload', {
    method: 'POST',
    body: formData,
  });

  return res; // { message, path, url, full_url }
}

/**
 * Mengubah path relatif dari Laravel (/storage/uploads/...) menjadi URL lengkap backend
 * agar gambar/logo tampil dengan benar di React Vite.
 */
export function resolveMediaUrl(path) {
  if (!path) return '';
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('data:') ||
    path.startsWith('blob:')
  ) {
    return path;
  }
  const serverOrigin = API_BASE.replace(/\/api\/?$/, '');
  const normalizedPath = path.startsWith('/')
    ? path
    : `/storage/${path.replace(/^storage\//, '')}`;
  return `${serverOrigin}${normalizedPath}`;
}