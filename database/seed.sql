-- ============================================================================
-- Proyecto Final SENA — Tienda Web de Moda Urbana "Estilo Único"
-- Script de datos iniciales (usuarios de prueba + 8 prendas del catálogo)
-- ============================================================================

USE estilo_unico;

-- ----------------------------------------------------------------------------
-- 1. Usuarios de prueba (contraseñas hasheadas con bcrypt - 12 rondas)
--    * Administrador: admin@estilounico.com   | Contraseña: Admin123!
--    * Cliente:       cliente@estilounico.com | Contraseña: Cliente123!
-- ----------------------------------------------------------------------------
INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES
  (
    'Administrador Estilo Único',
    'admin@estilounico.com',
    '$2b$12$fBXp7M8f5kLoZWhkjtgWwe4kpZLaDyBNBq9CLAO2c7g5qssR.8dmG',
    'admin'
  ),
  (
    'Camila Rodríguez',
    'cliente@estilounico.com',
    '$2b$12$z4PK0GmdIduAz7wRXug/Z.kyW9JnjKs1o.rQrM0QlDaCcZMOtEUpm',
    'cliente'
  )
ON DUPLICATE KEY UPDATE
  nombre = VALUES(nombre),
  rol = VALUES(rol);

-- ----------------------------------------------------------------------------
-- 2. Catálogo inicial de 8 prendas urbanas (4 marcadas como destacadas)
-- ----------------------------------------------------------------------------
INSERT INTO productos (nombre, categoria, precio, stock, imagen_url, calificacion, destacado) VALUES
  ('Camiseta Básica Premium', 'Camisetas',  89999.00, 42, 'img/camiseta-basica-premium.jpg', 4.8, 1),
  ('Jeans Slim Fit',          'Pantalones', 149999.00, 28, 'img/jeans-slim-fit.jpg',          4.6, 1),
  ('Sudadera con Capucha',    'Sudaderas',  119999.00, 19, 'img/sudadera-capucha.jpg',        4.9, 1),
  ('Chaqueta De Cuero',       'Chaquetas',  329999.00, 11, 'img/chaqueta-cuero.jpg',          4.9, 0),
  ('Zapatillas Deportivas',   'Calzado',    219999.00, 16, 'img/zapatillas-deportivas.jpg',   4.7, 1),
  ('Camisa Oxford',           'Camisas',    109999.00, 25, 'img/camisa-oxford.jpg',           4.5, 0),
  ('Shorts Deportivos',       'Shorts',      79999.00, 30, 'img/shorts-deportivos.jpg',       4.4, 0),
  ('Polo Clásico',            'Polos',       94999.00, 22, 'img/polo-clasico.jpg',            4.6, 0);
