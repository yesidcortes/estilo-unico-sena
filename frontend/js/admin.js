/**
 * Vista Panel de Inventario Admin (admin.html): CRUD real conectado a FastAPI + MySQL.
 */

import {
  apiFetch,
  escapeHtml,
  formatCOP,
  getFallbackImage,
  resolveImageUrl,
  showToast,
} from './api.js';
import { isAdmin, isAuthenticated, syncSession } from './auth.js';
import { initNavbar } from './navbar.js';

let inventory = [];

function showAdminStatus(message, isError = true) {
  const el = document.getElementById('admin-status');
  if (!el) return;
  el.textContent = message;
  el.className = 'mb-6 p-4 rounded-md border text-body-sm';
  if (isError) {
    el.classList.add('bg-error/15', 'border-error', 'text-on-surface');
  } else {
    el.classList.add('bg-surface-container', 'border-outline', 'text-on-surface-variant');
  }
  el.classList.remove('hidden');
}

function hideAdminStatus() {
  const el = document.getElementById('admin-status');
  if (el) el.classList.add('hidden');
}

function showModalError(message) {
  const el = document.getElementById('modal-error');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
}

function hideModalError() {
  const el = document.getElementById('modal-error');
  if (el) el.classList.add('hidden');
}

function renderInventoryRow(product) {
  const imgSrc = escapeHtml(resolveImageUrl(product.imagen_url));
  const fallbackImg = escapeHtml(getFallbackImage());
  const nombre = escapeHtml(product.nombre);
  const categoria = escapeHtml(product.categoria);
  const precio = formatCOP(product.precio, false);
  const stock = Number(product.stock || 0);
  const stockClass =
    stock === 0
      ? 'text-error font-semibold'
      : stock <= 5
        ? 'text-warning font-semibold'
        : 'text-on-surface';

  const featuredBadge = product.destacado
    ? '<span class="ml-2 inline-flex items-center px-2 py-0.5 rounded-full bg-primary/25 border border-primary-accent/40 text-primary-accent font-body text-label-sm">Destacado</span>'
    : '';

  return `
    <tr class="hover:bg-surface-container-high transition-colors duration-state-change">
      <td class="px-5 py-3.5">
        <img
          src="${imgSrc}"
          alt="${nombre}"
          onerror="this.onerror=null;this.src='${fallbackImg}';"
          class="w-12 h-12 rounded object-cover bg-surface-container-low"
        >
      </td>
      <td class="px-5 py-3.5 font-headline text-title-sm text-on-surface">
        <span data-design-text-token="title-sm">${nombre}</span>${featuredBadge}
      </td>
      <td class="px-5 py-3.5">
        <span class="text-label-sm text-primary-accent" data-design-text-token="label-sm">${categoria}</span>
      </td>
      <td class="px-5 py-3.5 font-headline text-body-md text-on-surface tabular-nums">
        <span data-design-text-token="body-md">${precio}</span>
      </td>
      <td class="px-5 py-3.5 text-body-md tabular-nums ${stockClass}">
        <span data-design-text-token="body-md">${stock} uds</span>
      </td>
      <td class="px-5 py-3.5 text-right">
        <div class="inline-flex items-center gap-2">
          <button type="button" data-edit-id="${product.id}" class="edit-row-btn px-3 py-1.5 rounded bg-surface-container-low hover:bg-surface-container-high border border-outline text-label-sm text-on-surface transition-colors duration-state-change">
            <span data-design-text-token="label-sm">Editar</span>
          </button>
          <button type="button" data-delete-id="${product.id}" class="delete-row-btn px-3 py-1.5 rounded bg-error hover:opacity-90 text-on-error font-semibold text-label-sm transition-opacity duration-state-change">
            <span data-design-text-token="label-sm">Eliminar</span>
          </button>
        </div>
      </td>
    </tr>
  `;
}

async function loadInventory() {
  const tbody = document.getElementById('inventory-tbody');
  if (!tbody) return;

  try {
    inventory = await apiFetch('/api/productos');
    hideAdminStatus();

    if (inventory.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="px-5 py-8 text-center text-body-md text-on-surface-variant">
            No hay prendas registradas. Haz clic en "+ Nueva Prenda" para agregar la primera.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = inventory.map(renderInventoryRow).join('');

    tbody.querySelectorAll('.edit-row-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.editId);
        const product = inventory.find((p) => Number(p.id) === id);
        if (product) openEditModal(product);
      });
    });

    tbody.querySelectorAll('.delete-row-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.deleteId);
        const product = inventory.find((p) => Number(p.id) === id);
        if (product) handleDeleteProduct(product);
      });
    });
  } catch (err) {
    tbody.innerHTML = '';
    showAdminStatus(err.message || 'No se pudo cargar el inventario.');
  }
}

function openCreateModal() {
  const modal = document.getElementById('product-modal');
  const modalTitle = document.getElementById('modal-title');
  const form = document.getElementById('product-form');

  hideModalError();
  form?.reset();
  document.getElementById('field-id').value = '';
  document.getElementById('field-rating').value = '4.5';
  document.getElementById('field-image').value = 'img/camiseta-basica-premium.jpg';
  document.getElementById('field-featured').checked = false;

  if (modalTitle) modalTitle.textContent = 'Nueva Prenda';
  modal?.showModal();
}

function openEditModal(product) {
  const modal = document.getElementById('product-modal');
  const modalTitle = document.getElementById('modal-title');

  hideModalError();
  document.getElementById('field-id').value = String(product.id);
  document.getElementById('field-name').value = product.nombre || '';
  document.getElementById('field-cat').value = product.categoria || 'Camisetas';
  document.getElementById('field-price').value = String(Math.round(Number(product.precio) || 0));
  document.getElementById('field-stock').value = String(Number(product.stock) || 0);
  document.getElementById('field-image').value = product.imagen_url || 'img/camiseta-basica-premium.jpg';
  document.getElementById('field-rating').value = String(Number(product.calificacion ?? 4.5));
  document.getElementById('field-featured').checked = Boolean(product.destacado);

  if (modalTitle) modalTitle.textContent = 'Editar Prenda';
  modal?.showModal();
}

async function handleDeleteProduct(product) {
  const confirmed = window.confirm(
    `¿Seguro que deseas eliminar "${product.nombre}" del inventario? Esta acción no se puede deshacer.`
  );
  if (!confirmed) return;

  try {
    await apiFetch(`/api/productos/${product.id}`, { method: 'DELETE' });
    showToast(`"${product.nombre}" eliminada correctamente.`, 'success');
    await loadInventory();
  } catch (err) {
    showAdminStatus(err.message || 'No se pudo eliminar el producto.');
    showToast(err.message || 'Error al eliminar producto.', 'error');
  }
}

async function handleFormSubmit(event) {
  event.preventDefault();
  hideModalError();

  const id = document.getElementById('field-id').value.trim();
  const payload = {
    nombre: document.getElementById('field-name').value.trim(),
    categoria: document.getElementById('field-cat').value,
    precio: Number(document.getElementById('field-price').value),
    stock: Number(document.getElementById('field-stock').value),
    imagen_url: document.getElementById('field-image').value.trim() || 'img/camiseta-basica-premium.jpg',
    calificacion: Number(document.getElementById('field-rating').value),
    destacado: document.getElementById('field-featured').checked,
  };

  const saveBtn = document.getElementById('save-product-btn');
  const modal = document.getElementById('product-modal');
  saveBtn.disabled = true;

  try {
    if (id) {
      await apiFetch(`/api/productos/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast(`"${payload.nombre}" actualizada en MySQL.`, 'success');
    } else {
      await apiFetch('/api/productos', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast(`"${payload.nombre}" agregada al inventario.`, 'success');
    }

    modal?.close();
    await loadInventory();
  } catch (err) {
    showModalError(err.message || 'No se pudo guardar la prenda.');
  } finally {
    saveBtn.disabled = false;
  }
}

async function initAdminPage() {
  initNavbar();

  const guard = document.getElementById('admin-guard');
  const guardMsg = document.getElementById('admin-guard-msg');
  const content = document.getElementById('admin-content');

  // Validar sesión con el backend si existe token
  await syncSession();

  if (!isAdmin()) {
    if (guardMsg && isAuthenticated()) {
      guardMsg.textContent =
        'Tu cuenta actual tiene rol "cliente". Cierra sesión e inicia con una cuenta de administrador para gestionar el inventario.';
    }
    guard?.classList.remove('hidden');
    content?.classList.add('hidden');
    return;
  }

  guard?.classList.add('hidden');
  content?.classList.remove('hidden');

  const modal = document.getElementById('product-modal');
  document.getElementById('new-item-btn')?.addEventListener('click', openCreateModal);
  document.getElementById('close-modal-btn')?.addEventListener('click', () => modal?.close());
  document.getElementById('cancel-modal-btn')?.addEventListener('click', () => modal?.close());
  document.getElementById('product-form')?.addEventListener('submit', handleFormSubmit);

  await loadInventory();
}

document.addEventListener('DOMContentLoaded', initAdminPage);
