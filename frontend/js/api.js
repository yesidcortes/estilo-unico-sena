/**
 * Cliente HTTP centralizado y utilidades compartidas para Estilo Único.
 */

const STORAGE_API_KEY = 'estilo_unico_api_url';
const TOKEN_KEY = 'estilo_unico_token';
const DEFAULT_FALLBACK_IMG = 'img/camiseta-basica-premium.jpg';

export function getApiBaseUrl() {
  const custom = localStorage.getItem(STORAGE_API_KEY);
  if (custom) return custom.replace(/\/+$/, '');

  const { protocol, hostname, port } = window.location;
  const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';

  // En despliegue en la nube (Render, Railway, VPS, HTTPS) o cuando FastAPI sirve el frontend
  if (protocol.startsWith('http') && (!isLocalHost || port === '8000' || port === '')) {
    return '';
  }

  // En Live Server (:5500), http.server o apertura local file://, apuntar a FastAPI local
  return 'http://127.0.0.1:8000';
}

export class ApiError extends Error {
  constructor(message, status = 0, payload = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

function extractErrorMessage(payload, fallback) {
  if (!payload) return fallback;
  if (typeof payload.detail === 'string') return payload.detail;
  if (Array.isArray(payload.detail) && payload.detail.length > 0) {
    return payload.detail
      .map((item) => item.msg || String(item))
      .join(' ');
  }
  if (typeof payload.message === 'string') return payload.message;
  return fallback;
}

export async function apiFetch(endpoint, options = {}) {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint}`;
  const headers = new Headers(options.headers || {});

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = localStorage.getItem(TOKEN_KEY);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    const target = baseUrl || window.location.origin;
    throw new ApiError(
      `No se pudo conectar con el servidor backend (${target}). Verifica que el servicio FastAPI esté en ejecución.`,
      0
    );
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const fallback = `Error HTTP ${response.status} al comunicarse con el servidor.`;
    throw new ApiError(extractErrorMessage(payload, fallback), response.status, payload);
  }

  return payload;
}

export function formatCOP(value, includeCurrency = true) {
  const num = Math.round(Number(value) || 0);
  const formatted = '$' + num.toLocaleString('es-CO');
  return includeCurrency ? `${formatted} COP` : formatted;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function resolveImageUrl(url) {
  const cleaned = String(url || '').trim();
  if (!cleaned) return DEFAULT_FALLBACK_IMG;
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://') || cleaned.startsWith('data:')) {
    return cleaned;
  }
  return cleaned;
}

export function getFallbackImage() {
  return DEFAULT_FALLBACK_IMG;
}

export function showToast(message, type = 'info') {
  let container = document.getElementById('eu-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'eu-toast-container';
    container.className = 'eu-toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const iconMap = {
    success: 'check_circle',
    error: 'error',
    info: 'info',
  };
  const colorMap = {
    success: 'text-success',
    error: 'text-error',
    info: 'text-primary-accent',
  };

  const toast = document.createElement('div');
  toast.className = `eu-toast eu-toast--${type}`;
  toast.innerHTML = `
    <span class="material-symbols-outlined ${colorMap[type] || colorMap.info} text-title-sm shrink-0" aria-hidden="true">${iconMap[type] || iconMap.info}</span>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 180ms ease-out';
    setTimeout(() => toast.remove(), 200);
  }, 3200);
}
