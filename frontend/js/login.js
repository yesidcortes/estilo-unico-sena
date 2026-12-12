/**
 * Vista Inicio de Sesión y Registro (login.html): conectada a /api/auth/login y /api/auth/register.
 */

import { showToast } from './api.js';
import {
  clearSession,
  getUser,
  isAuthenticated,
  loginRequest,
  registerRequest,
} from './auth.js';
import { initNavbar } from './navbar.js';

function showFeedback(message, type = 'error') {
  const box = document.getElementById('auth-feedback');
  if (!box) return;

  box.textContent = message;
  box.className = 'rounded px-3.5 py-2.5 text-body-sm border';

  if (type === 'success') {
    box.classList.add('bg-success/15', 'border-success', 'text-on-surface');
  } else {
    box.classList.add('bg-error/15', 'border-error', 'text-on-surface');
  }
  box.classList.remove('hidden');
}

function hideFeedback() {
  const box = document.getElementById('auth-feedback');
  if (box) box.classList.add('hidden');
}

function getRedirectTarget(usuario) {
  const params = new URLSearchParams(window.location.search);
  const requested = params.get('redirect');
  if (requested && /^[a-z0-9._-]+\.html$/i.test(requested)) {
    return requested;
  }
  return usuario?.rol === 'admin' ? 'admin.html' : 'index.html';
}

function syncActiveSessionView() {
  const box = document.getElementById('active-session-box');
  const text = document.getElementById('active-session-text');
  const tabsWrapper = document.getElementById('auth-tabs-wrapper');
  const user = getUser();

  if (isAuthenticated() && user && box && text && tabsWrapper) {
    const rolLabel = user.rol === 'admin' ? 'Administrador' : 'Cliente';
    text.textContent = `Sesión activa como ${user.nombre} (${rolLabel} · ${user.correo}).`;
    box.classList.remove('hidden');
    tabsWrapper.classList.add('hidden');
  } else if (box && tabsWrapper) {
    box.classList.add('hidden');
    tabsWrapper.classList.remove('hidden');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  syncActiveSessionView();

  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const panelLogin = document.getElementById('panel-login');
  const panelRegister = document.getElementById('panel-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const activeLogoutBtn = document.getElementById('active-logout-btn');

  function setActiveTab(isLogin) {
    hideFeedback();
    tabLogin.setAttribute('aria-selected', String(isLogin));
    tabLogin.tabIndex = isLogin ? 0 : -1;
    tabLogin.classList.toggle('bg-primary', isLogin);
    tabLogin.classList.toggle('text-on-primary', isLogin);
    tabLogin.classList.toggle('text-on-surface-variant', !isLogin);

    tabRegister.setAttribute('aria-selected', String(!isLogin));
    tabRegister.tabIndex = !isLogin ? 0 : -1;
    tabRegister.classList.toggle('bg-primary', !isLogin);
    tabRegister.classList.toggle('text-on-primary', !isLogin);
    tabRegister.classList.toggle('text-on-surface-variant', isLogin);

    panelLogin.classList.toggle('hidden', !isLogin);
    panelRegister.classList.toggle('hidden', isLogin);
  }

  tabLogin?.addEventListener('click', () => setActiveTab(true));
  tabRegister?.addEventListener('click', () => setActiveTab(false));

  activeLogoutBtn?.addEventListener('click', () => {
    clearSession();
    syncActiveSessionView();
    showToast('Sesión cerrada.', 'info');
  });

  loginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideFeedback();

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const submitBtn = document.getElementById('login-submit-btn');

    submitBtn.disabled = true;
    try {
      const auth = await loginRequest(email, password);
      showFeedback(`¡Bienvenido, ${auth.usuario.nombre}! Redirigiendo...`, 'success');
      showToast('Inicio de sesión exitoso.', 'success');
      setTimeout(() => {
        window.location.href = getRedirectTarget(auth.usuario);
      }, 650);
    } catch (err) {
      showFeedback(err.message || 'No se pudo iniciar sesión.', 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });

  registerForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideFeedback();

    const nombre = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const confirm = document.getElementById('register-confirm').value;
    const submitBtn = document.getElementById('register-submit-btn');

    if (password.length < 8) {
      showFeedback('La contraseña debe tener al menos 8 caracteres.', 'error');
      return;
    }
    if (password !== confirm) {
      showFeedback('Las contraseñas no coinciden.', 'error');
      return;
    }

    submitBtn.disabled = true;
    try {
      const auth = await registerRequest(nombre, email, password);
      showFeedback(`Cuenta creada para ${auth.usuario.nombre}. Redirigiendo...`, 'success');
      showToast('Registro completado con éxito.', 'success');
      setTimeout(() => {
        window.location.href = getRedirectTarget(auth.usuario);
      }, 750);
    } catch (err) {
      showFeedback(err.message || 'No se pudo completar el registro.', 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
});
