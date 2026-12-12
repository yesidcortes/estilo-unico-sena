/**
 * Comportamiento compartido de la barra de navegación (menú móvil, sesión y carrito).
 */

import { escapeHtml, showToast } from './api.js';
import { clearSession, getUser, isAuthenticated } from './auth.js';
import { updateCartBadge } from './cart.js';

function renderAuthControls() {
  const desktopSlot = document.getElementById('nav-auth-slot');
  const mobileSlot = document.getElementById('mobile-auth-slot');
  const user = getUser();
  const loggedIn = isAuthenticated();
  const isLoginPage = window.location.pathname.endsWith('login.html');

  if (desktopSlot) {
    if (loggedIn && user) {
      const firstName = escapeHtml(user.nombre.split(' ')[0] || user.nombre);
      desktopSlot.innerHTML = `
        <span class="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-surface-container border border-outline-variant text-body-sm text-on-surface" title="${escapeHtml(user.correo)}">
          <span class="material-symbols-outlined text-primary-accent text-title-sm" aria-hidden="true">account_circle</span>
          <span class="font-headline text-label-sm">${firstName}</span>
        </span>
        <button type="button" data-logout-btn class="inline-flex items-center justify-center px-3.5 py-2 rounded bg-surface-container hover:bg-surface-container-high border border-outline text-on-surface-variant hover:text-on-surface font-headline text-label-lg transition-colors duration-state-change">
          <span>Salir</span>
        </button>
      `;
    } else {
      desktopSlot.innerHTML = `
        <a href="login.html" ${isLoginPage ? 'aria-current="page"' : ''} class="inline-flex items-center justify-center px-4 py-2 rounded ${isLoginPage ? 'bg-primary-hover' : 'bg-primary hover:bg-primary-hover'} text-on-primary font-headline text-label-lg transition-colors duration-state-change">
          <span data-design-text-token="label-lg">Ingresar</span>
        </a>
      `;
    }
  }

  if (mobileSlot) {
    if (loggedIn && user) {
      mobileSlot.innerHTML = `
        <button type="button" data-logout-btn class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-surface-container border border-outline text-on-surface font-headline text-label-lg">
          <span class="material-symbols-outlined text-title-sm" aria-hidden="true">logout</span>
          <span>Salir</span>
        </button>
      `;
    } else {
      mobileSlot.innerHTML = `
        <a href="login.html" ${isLoginPage ? 'aria-current="page"' : ''} class="w-full inline-flex items-center justify-center px-3 py-2 rounded bg-primary text-on-primary font-headline text-label-lg">
          <span data-design-text-token="label-lg">Ingresar</span>
        </a>
      `;
    }
  }

  document.querySelectorAll('[data-logout-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearSession();
      showToast('Has cerrado sesión correctamente.', 'info');
      if (window.location.pathname.endsWith('admin.html')) {
        window.location.href = 'login.html';
      } else {
        renderAuthControls();
      }
    });
  });
}

export function initNavbar() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');

  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', () => {
      const isHidden = mobileMenu.classList.toggle('hidden');
      menuBtn.setAttribute('aria-expanded', String(!isHidden));
    });
  }

  updateCartBadge();
  renderAuthControls();

  window.addEventListener('eu:cart-updated', updateCartBadge);
  window.addEventListener('eu:auth-updated', renderAuthControls);
  window.addEventListener('storage', () => {
    updateCartBadge();
    renderAuthControls();
  });
}
