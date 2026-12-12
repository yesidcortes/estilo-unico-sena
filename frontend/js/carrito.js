/**
 * Vista Carrito de Compras (carrito.html): persistencia en localStorage y checkout real POST /api/ordenes.
 */

import {
  apiFetch,
  escapeHtml,
  formatCOP,
  getFallbackImage,
  resolveImageUrl,
  showToast,
} from './api.js';
import { isAuthenticated } from './auth.js';
import {
  clearCart,
  getCart,
  getCartCount,
  getCartSubtotal,
  removeFromCart,
  saveCart,
  updateCartQuantity,
} from './cart.js';
import { initNavbar } from './navbar.js';

function showCheckoutFeedback(htmlMessage, type = 'success') {
  const el = document.getElementById('checkout-feedback');
  if (!el) return;

  el.innerHTML = htmlMessage;
  el.className = 'rounded p-3.5 text-body-sm border';

  if (type === 'success') {
    el.classList.add('bg-success/15', 'border-success', 'text-on-surface');
  } else if (type === 'warning') {
    el.classList.add('bg-warning/15', 'border-warning', 'text-on-surface');
  } else {
    el.classList.add('bg-error/15', 'border-error', 'text-on-surface');
  }
  el.classList.remove('hidden');
}

function hideCheckoutFeedback() {
  const el = document.getElementById('checkout-feedback');
  if (el) el.classList.add('hidden');
}

function renderCartItem(item) {
  const imgSrc = escapeHtml(resolveImageUrl(item.imagen_url));
  const fallbackImg = escapeHtml(getFallbackImage());
  const nombre = escapeHtml(item.nombre);
  const categoria = escapeHtml(item.categoria || 'Moda Urbana');
  const unitPrice = formatCOP(item.precio, true);
  const lineTotal = formatCOP(Number(item.precio) * Number(item.cantidad), false);
  const stockInfo = item.stock !== undefined ? ` · Stock: ${item.stock}` : '';

  return `
    <article class="cart-item bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col sm:flex-row sm:items-center gap-4" data-id="${item.id}">
      <img
        src="${imgSrc}"
        alt="${nombre}"
        onerror="this.onerror=null;this.src='${fallbackImg}';"
        class="w-20 h-20 rounded object-cover bg-surface-container-low shrink-0"
      >
      <div class="flex-1 flex flex-col gap-1">
        <span class="font-body text-label-sm text-primary-accent" data-design-text-token="label-sm">${categoria}${stockInfo}</span>
        <h2 class="font-headline text-title-sm text-on-surface" data-design-text-token="title-sm">${nombre}</h2>
        <span class="font-body text-body-sm text-on-surface-variant tabular-nums" data-design-text-token="body-sm">Precio unitario: ${unitPrice}</span>
      </div>
      <div class="flex items-center justify-between sm:justify-end gap-4">
        <div class="inline-flex items-center bg-surface-container-low border border-outline rounded">
          <button type="button" data-action="dec" data-id="${item.id}" aria-label="Disminuir cantidad" class="qty-dec w-9 h-9 inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface">
            <span class="material-symbols-outlined text-title-sm" aria-hidden="true">remove</span>
          </button>
          <span class="qty-val w-8 text-center font-headline text-label-lg text-on-surface tabular-nums" data-design-text-token="label-lg">${item.cantidad}</span>
          <button type="button" data-action="inc" data-id="${item.id}" aria-label="Aumentar cantidad" class="qty-inc w-9 h-9 inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface">
            <span class="material-symbols-outlined text-title-sm" aria-hidden="true">add</span>
          </button>
        </div>
        <span class="item-total font-headline text-title-md text-on-surface tabular-nums min-w-[96px] text-right" data-design-text-token="title-md">${lineTotal}</span>
        <button type="button" data-action="remove" data-id="${item.id}" aria-label="Eliminar prenda" class="remove-item w-9 h-9 inline-flex items-center justify-center rounded bg-surface-container-low hover:bg-error hover:text-on-error border border-outline text-on-surface-variant transition-colors duration-state-change">
          <span class="material-symbols-outlined text-title-sm" aria-hidden="true">delete</span>
        </button>
      </div>
    </article>
  `;
}

function renderCart() {
  const listEl = document.getElementById('cart-items-list');
  const countEl = document.getElementById('summary-items-count');
  const subtotalEl = document.getElementById('summary-subtotal');
  const totalEl = document.getElementById('summary-total');
  const checkoutBtn = document.getElementById('checkout-btn');
  const clearBtn = document.getElementById('clear-cart-btn');

  const items = getCart();
  const totalCount = getCartCount();
  const subtotal = getCartSubtotal();

  if (countEl) countEl.textContent = String(totalCount);
  if (subtotalEl) subtotalEl.textContent = formatCOP(subtotal, true);
  if (totalEl) totalEl.textContent = formatCOP(subtotal, true);

  if (checkoutBtn) checkoutBtn.disabled = items.length === 0;
  if (clearBtn) clearBtn.classList.toggle('hidden', items.length === 0);

  if (!listEl) return;

  if (items.length === 0) {
    listEl.innerHTML = `
      <div class="bg-surface-container border border-outline-variant rounded-md p-10 text-center flex flex-col items-center gap-4">
        <div class="w-14 h-14 rounded-md bg-surface-container-high border border-outline flex items-center justify-center">
          <span class="material-symbols-outlined text-primary-accent text-headline-lg" aria-hidden="true">shopping_cart</span>
        </div>
        <div class="flex flex-col gap-1">
          <h2 class="font-headline text-title-md text-on-surface">Tu carrito está vacío</h2>
          <p class="font-body text-body-md text-on-surface-variant">Explora nuestro catálogo y agrega tus prendas urbanas favoritas.</p>
        </div>
        <a href="catalogo.html" class="inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-on-primary font-headline text-label-lg px-6 py-2.5 rounded transition-colors duration-state-change">
          <span>Explorar Catálogo</span>
          <span class="material-symbols-outlined text-title-sm" aria-hidden="true">arrow_forward</span>
        </a>
      </div>
    `;
    return;
  }

  listEl.innerHTML = items.map(renderCartItem).join('');

  listEl.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      hideCheckoutFeedback();
      const id = Number(btn.dataset.id);
      const action = btn.dataset.action;

      if (action === 'inc') {
        const res = updateCartQuantity(id, 1);
        if (!res.ok) showToast(res.message, 'error');
      } else if (action === 'dec') {
        updateCartQuantity(id, -1);
      } else if (action === 'remove') {
        removeFromCart(id);
        showToast('Prenda eliminada del carrito.', 'info');
      }
      renderCart();
    });
  });
}

async function syncCartWithLatestProducts() {
  const cart = getCart();
  if (cart.length === 0) return;

  try {
    const products = await apiFetch('/api/productos');
    const byId = new Map(products.map((p) => [Number(p.id), p]));
    let changed = false;

    const synced = cart.map((item) => {
      const fresh = byId.get(Number(item.id));
      if (!fresh) return item;
      const nextStock = Number(fresh.stock);
      const nextPrice = Number(fresh.precio);
      if (item.stock !== nextStock || Number(item.precio) !== nextPrice || item.imagen_url !== fresh.imagen_url) {
        changed = true;
      }
      return {
        ...item,
        nombre: fresh.nombre,
        categoria: fresh.categoria,
        precio: nextPrice,
        stock: nextStock,
        imagen_url: fresh.imagen_url,
      };
    });

    if (changed) {
      saveCart(synced);
      renderCart();
    }
  } catch {
    // Mantener estado local si la API no está disponible aún
  }
}

async function handleCheckout() {
  hideCheckoutFeedback();
  const items = getCart();
  if (items.length === 0) return;

  if (!isAuthenticated()) {
    showCheckoutFeedback(
      'Debes iniciar sesión para confirmar tu pedido. <a href="login.html?redirect=carrito.html" class="underline text-primary-accent font-headline">Iniciar sesión aquí</a>.',
      'warning'
    );
    showToast('Inicia sesión para finalizar tu compra.', 'info');
    return;
  }

  const checkoutBtn = document.getElementById('checkout-btn');
  const checkoutLabel = document.getElementById('checkout-btn-label');
  if (checkoutBtn) checkoutBtn.disabled = true;
  if (checkoutLabel) checkoutLabel.textContent = 'Procesando...';

  try {
    const payload = {
      items: items.map((item) => ({
        producto_id: Number(item.id),
        cantidad: Number(item.cantidad),
      })),
    };

    const orden = await apiFetch('/api/ordenes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    clearCart();
    renderCart();

    showCheckoutFeedback(
      `<strong>¡Pedido #${orden.id} confirmado!</strong> Total pagado: ${formatCOP(orden.total, true)}. El inventario ha sido actualizado automáticamente.`,
      'success'
    );
    showToast(`Orden #${orden.id} registrada correctamente.`, 'success');
  } catch (err) {
    showCheckoutFeedback(
      escapeHtml(err.message || 'No se pudo procesar tu pedido.'),
      'error'
    );
    showToast(err.message || 'Error al finalizar la compra.', 'error');
  } finally {
    if (checkoutBtn) checkoutBtn.disabled = getCart().length === 0;
    if (checkoutLabel) checkoutLabel.textContent = 'Finalizar Compra';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  renderCart();
  syncCartWithLatestProducts();

  document.getElementById('checkout-btn')?.addEventListener('click', handleCheckout);
  document.getElementById('clear-cart-btn')?.addEventListener('click', () => {
    clearCart();
    hideCheckoutFeedback();
    renderCart();
    showToast('Carrito vaciado.', 'info');
  });
});
