/**
 * Gestión de autenticación JWT y sesión del usuario en localStorage.
 */

import { apiFetch } from './api.js';

const TOKEN_KEY = 'estilo_unico_token';
const USER_KEY = 'estilo_unico_user';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getUser() {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

export function isAuthenticated() {
  return Boolean(getToken() && getUser());
}

export function isAdmin() {
  const user = getUser();
  return Boolean(getToken() && user && user.rol === 'admin');
}

export function saveSession(authResponse) {
  if (!authResponse?.access_token || !authResponse?.usuario) return;
  localStorage.setItem(TOKEN_KEY, authResponse.access_token);
  localStorage.setItem(USER_KEY, JSON.stringify(authResponse.usuario));
  window.dispatchEvent(new CustomEvent('eu:auth-updated'));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new CustomEvent('eu:auth-updated'));
}

export async function loginRequest(correo, password) {
  const data = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ correo, password }),
  });
  saveSession(data);
  return data;
}

export async function registerRequest(nombre, correo, password) {
  const data = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ nombre, correo, password }),
  });
  saveSession(data);
  return data;
}

export async function syncSession() {
  const token = getToken();
  if (!token) return null;

  try {
    const user = await apiFetch('/api/auth/me');
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new CustomEvent('eu:auth-updated'));
    return user;
  } catch (err) {
    if (err.status === 401) {
      clearSession();
      return null;
    }
    // Si el backend no está disponible temporalmente, mantener sesión local
    return getUser();
  }
}
