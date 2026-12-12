/**
 * Vista Inicio (index.html): carga los productos destacados desde MySQL vía FastAPI.
 */

import {
  apiFetch,
  escapeHtml,
  formatCOP,
  getFallbackImage,
  resolveImageUrl,
} from './api.js';
import { initNavbar } from './navbar.js';

function createFeaturedCard(product) {
  const imgSrc = escapeHtml(resolveImageUrl(product.imagen_url));
  const fallbackImg = escapeHtml(getFallbackImage());
  const nombre = escapeHtml(product.nombre);
  const categoria = escapeHtml(product.categoria);
  const precio = formatCOP(product.precio, true);
  const calificacion = Number(product.calificacion || 4.5).toFixed(1);
  const searchLink = `catalogo.html?q=${encodeURIComponent(product.nombre)}`;

  return `
    <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="h-full bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col transition-colors duration-state-change hover:border-outline">
      <a href="${searchLink}" class="aspect-square w-full overflow-hidden bg-surface-container-low block">
        <img
          src="${imgSrc}"
          alt="${nombre}"
          onerror="this.onerror=null;this.src='${fallbackImg}';"
          class="w-full h-full object-cover transition-transform duration-surface-enter hover:scale-[1.03]"
        >
      </a>
      <div class="p-4 flex flex-col gap-1.5 flex-1">
        <span class="font-body text-label-sm text-primary-accent" data-design-text-token="label-sm">${categoria}</span>
        <a href="${searchLink}" class="font-headline text-title-sm text-on-surface hover:text-primary-accent transition-colors duration-state-change" data-design-text-token="title-sm">${nombre}</a>
        <div class="mt-auto pt-2 flex items-center justify-between">
          <span class="font-headline text-title-md text-on-surface tabular-nums" data-design-text-token="title-md">${precio}</span>
          <span class="inline-flex items-center gap-1 font-body text-body-sm text-on-surface-variant tabular-nums">
            <span class="material-symbols-outlined text-rating-star text-body-md" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">star</span>
            <span data-design-text-token="body-sm">${calificacion}</span>
          </span>
        </div>
      </div>
    </article>
  `;
}

async function loadFeaturedProducts() {
  const grid = document.getElementById('featured-grid');
  const statusEl = document.getElementById('featured-status');
  if (!grid) return;

  try {
    const products = await apiFetch('/api/productos?destacado=true');
    if (statusEl) statusEl.classList.add('hidden');

    if (!products || products.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full bg-surface-container border border-outline-variant rounded-md p-8 text-center text-on-surface-variant">
          No hay productos destacados disponibles en este momento.
        </div>
      `;
      return;
    }

    grid.innerHTML = products.slice(0, 4).map(createFeaturedCard).join('');
  } catch (err) {
    grid.innerHTML = '';
    if (statusEl) {
      statusEl.textContent = err.message || 'No se pudieron cargar los productos destacados.';
      statusEl.classList.remove('hidden');
      statusEl.classList.add('border-error', 'bg-error/10', 'text-on-surface');
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  loadFeaturedProducts();
});
