/**
 * Gestión persistente del carrito de compras en localStorage.
 */

const CART_KEY = 'estilo_unico_cart';

export function getCart() {
  const raw = localStorage.getItem(CART_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    localStorage.removeItem(CART_KEY);
    return [];
  }
}

export function saveCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  updateCartBadge();
  window.dispatchEvent(new CustomEvent('eu:cart-updated', { detail: { items } }));
}

export function getCartCount() {
  return getCart().reduce((sum, item) => sum + (Number(item.cantidad) || 0), 0);
}

export function getCartSubtotal() {
  return getCart().reduce(
    (sum, item) => sum + (Number(item.precio) || 0) * (Number(item.cantidad) || 0),
    0
  );
}

export function updateCartBadge() {
  const count = getCartCount();
  const badge = document.getElementById('nav-cart-count');
  if (badge) {
    badge.textContent = String(count);
  }
}

export function addToCart(product, qty = 1) {
  const stockMax = Number(product.stock ?? 0);
  if (stockMax <= 0) {
    return { ok: false, message: 'Esta prenda se encuentra agotada.' };
  }

  const cart = getCart();
  const existing = cart.find((item) => Number(item.id) === Number(product.id));

  if (existing) {
    const nextQty = existing.cantidad + qty;
    if (nextQty > stockMax) {
      return {
        ok: false,
        message: `Solo hay ${stockMax} unidades disponibles de "${product.nombre}".`,
      };
    }
    existing.cantidad = nextQty;
    existing.precio = Number(product.precio);
    existing.stock = stockMax;
    existing.imagen_url = product.imagen_url;
  } else {
    cart.push({
      id: Number(product.id),
      nombre: product.nombre,
      categoria: product.categoria,
      precio: Number(product.precio),
      imagen_url: product.imagen_url,
      stock: stockMax,
      cantidad: Math.min(qty, stockMax),
    });
  }

  saveCart(cart);
  return { ok: true, message: `"${product.nombre}" agregada al carrito.` };
}

export function updateCartQuantity(productId, delta) {
  const cart = getCart();
  const item = cart.find((entry) => Number(entry.id) === Number(productId));
  if (!item) return { ok: false, message: 'Prenda no encontrada en el carrito.' };

  const nextQty = item.cantidad + delta;
  if (nextQty < 1) {
    return { ok: false, message: 'La cantidad mínima es 1.' };
  }
  if (item.stock !== undefined && nextQty > Number(item.stock)) {
    return {
      ok: false,
      message: `Stock máximo disponible: ${item.stock} unidades.`,
    };
  }

  item.cantidad = nextQty;
  saveCart(cart);
  return { ok: true };
}

export function removeFromCart(productId) {
  const next = getCart().filter((entry) => Number(entry.id) !== Number(productId));
  saveCart(next);
}

export function clearCart() {
  saveCart([]);
}
