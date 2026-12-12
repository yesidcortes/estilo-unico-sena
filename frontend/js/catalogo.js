/**
 * Vista Catálogo Completo (catalogo.html): búsqueda, filtro por categoría desde MySQL y carrito.
 */

import {
  apiFetch,
  escapeHtml,
  formatCOP,
  getFallbackImage,
  resolveImageUrl,
  showToast,
} from './api.js';
import { addToCart } from './cart.js';
import { initNavbar } from './navbar.js';

let activeCategory = 'Todos';
let totalCatalogCount = null;
let loadedProducts = [];
let searchDebounceId = null;

function createCatalogCard(product) {
  const imgSrc = escapeHtml(resolveImageUrl(product.imagen_url));
  const fallbackImg = escapeHtml(getFallbackImage());
  const nombre = escapeHtml(product.nombre);
  const categoria = escapeHtml(product.categoria);
  const precio = formatCOP(product.precio, false);
  const calificacion = Number(product.calificacion || 4.5).toFixed(1);
  const stock = Number(product.stock || 0);
  const isOutOfStock = stock <= 0;

  return `
    <article
      data-component-id="card-action"
      data-component-type="card"
      data-component-variant="action"
      data-product-id="${product.id}"
      class="product-card h-full bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col transition-colors duration-state-change hover:border-outline"
    >
      <div class="relative aspect-square w-full overflow-hidden bg-surface-container-low">
        <img
          src="${imgSrc}"
          alt="${nombre}"
          onerror="this.onerror=null;this.src='${fallbackImg}';"
          class="w-full h-full object-cover"
        >
        ${
          isOutOfStock
            ? '<span class="absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-error text-on-error font-headline text-label-sm">Agotado</span>'
            : ''
        }
      </div>
      <div class="p-4 flex flex-col gap-1.5 flex-1">
        <div class="flex items-center justify-between gap-2">
          <span class="font-body text-label-sm text-primary-accent" data-design-text-token="label-sm">${categoria}</span>
          <span class="font-body text-label-sm text-on-surface-variant tabular-nums">${stock} uds</span>
        </div>
        <h2 class="font-headline text-title-sm text-on-surface" data-design-text-token="title-sm">${nombre}</h2>
        <div class="pt-1 flex items-center justify-between">
          <span class="font-headline text-title-md text-on-surface tabular-nums" data-design-text-token="title-md">${precio}</span>
          <span class="inline-flex items-center gap-1 font-body text-body-sm text-on-surface-variant tabular-nums">
            <span class="material-symbols-outlined text-rating-star text-body-md" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">star</span>
            <span data-design-text-token="body-sm">${calificacion}</span>
          </span>
        </div>
        <footer class="mt-auto pt-3">
          <button
            type="button"
            data-add-id="${product.id}"
            ${isOutOfStock ? 'disabled' : ''}
            class="add-to-cart-btn w-full inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary-hover disabled:bg-surface-container-high disabled:text-on-surface-variant disabled:cursor-not-allowed text-on-primary font-headline text-label-lg px-4 py-2 rounded transition-colors duration-state-change"
          >
            <span class="material-symbols-outlined text-title-sm" aria-hidden="true">${isOutOfStock ? 'remove_shopping_cart' : 'add_shopping_cart'}</span>
            <span data-design-text-token="label-lg">${isOutOfStock ? 'Sin stock' : 'Agregar al carrito'}</span>
          </button>
        </footer>
      </div>
    </article>
  `;
}

function updateActiveChipStyles() {
  document.querySelectorAll('.filter-chip').forEach((chip) => {
    const isSelected = (chip.dataset.category || 'Todos') === activeCategory;
    chip.classList.toggle('bg-primary', isSelected);
    chip.classList.toggle('text-on-primary', isSelected);
    chip.classList.toggle('bg-surface-container', !isSelected);
    chip.classList.toggle('hover:bg-surface-container-high', !isSelected);
    chip.classList.toggle('border', !isSelected);
    chip.classList.toggle('border-outline-variant', !isSelected);
    chip.classList.toggle('text-on-surface-variant', !isSelected);
    chip.classList.toggle('hover:text-on-surface', !isSelected);
  });
}

async function fetchAndRenderCatalog() {
  const searchInput = document.getElementById('catalog-search');
  const grid = document.getElementById('product-grid');
  const counter = document.getElementById('results-counter');
  const statusEl = document.getElementById('catalog-status');
  if (!grid) return;

  const query = (searchInput?.value || '').trim();
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (activeCategory && activeCategory !== 'Todos') {
    params.set('categoria', activeCategory);
  }

  const endpoint = params.toString() ? `/api/productos?${params.toString()}` : '/api/productos';

  try {
    const products = await apiFetch(endpoint);
    loadedProducts = products;

    if (!query && activeCategory === 'Todos') {
      totalCatalogCount = products.length;
    }

    if (statusEl) statusEl.classList.add('hidden');

    if (counter) {
      if (totalCatalogCount !== null) {
        counter.textContent = `Mostrando ${products.length} de ${totalCatalogCount} productos`;
      } else {
        counter.textContent = `Mostrando ${products.length} productos`;
      }
    }

    if (products.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full bg-surface-container border border-outline-variant rounded-md p-10 text-center flex flex-col items-center gap-3">
          <span class="material-symbols-outlined text-primary-accent text-headline-lg" aria-hidden="true">search_off</span>
          <p class="font-headline text-title-sm text-on-surface">No encontramos prendas con ese criterio</p>
          <p class="font-body text-body-sm text-on-surface-variant">Intenta con otro término de búsqueda o selecciona la categoría "Todos".</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = products.map(createCatalogCard).join('');

    grid.querySelectorAll('.add-to-cart-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prodId = Number(btn.dataset.addId);
        const product = loadedProducts.find((p) => Number(p.id) === prodId);
        if (!product) return;

        const result = addToCart(product, 1);
        if (!result.ok) {
          showToast(result.message, 'error');
          return;
        }

        showToast(result.message, 'success');
        const label = btn.querySelector('span[data-design-text-token]');
        if (label) {
          const original = label.textContent;
          label.textContent = 'Agregado';
          setTimeout(() => {
            label.textContent = original;
          }, 1100);
        }
      });
    });
  } catch (err) {
    grid.innerHTML = '';
    if (counter) counter.textContent = 'Error al cargar productos';
    if (statusEl) {
      statusEl.textContent = err.message || 'No se pudo cargar el catálogo.';
      statusEl.classList.remove('hidden');
      statusEl.classList.add('border-error', 'bg-error/10', 'text-on-surface');
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initNavbar();

  const searchInput = document.getElementById('catalog-search');
  const filtersPanel = document.getElementById('category-filters');
  const toggleFiltersBtn = document.getElementById('toggle-filters-btn');

  // Leer filtros iniciales desde query string (?q=...&categoria=...)
  const urlParams = new URLSearchParams(window.location.search);
  const initialQuery = urlParams.get('q');
  const initialCat = urlParams.get('categoria');
  if (initialQuery && searchInput) {
    searchInput.value = initialQuery;
  }
  if (initialCat) {
    activeCategory = initialCat;
  }
  updateActiveChipStyles();

  if (toggleFiltersBtn && filtersPanel) {
    toggleFiltersBtn.addEventListener('click', () => {
      const isHidden = filtersPanel.classList.toggle('hidden');
      toggleFiltersBtn.setAttribute('aria-expanded', String(!isHidden));
    });
  }

  document.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      activeCategory = chip.dataset.category || 'Todos';
      updateActiveChipStyles();
      fetchAndRenderCatalog();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(searchDebounceId);
      searchDebounceId = setTimeout(fetchAndRenderCatalog, 220);
    });
  }

  fetchAndRenderCatalog();
});
