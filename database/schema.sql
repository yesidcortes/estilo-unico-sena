-- ============================================================================
-- Proyecto Final SENA — Tienda Web de Moda Urbana "Estilo Único"
-- Script de definición de base de datos y tablas (MySQL 8.0+ / MariaDB 10.4+)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS estilo_unico
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE estilo_unico;

-- 1. Tabla de usuarios
CREATE TABLE IF NOT EXISTS usuarios (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  correo VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  rol ENUM('cliente', 'admin') NOT NULL DEFAULT 'cliente',
  fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_correo (correo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabla de productos
CREATE TABLE IF NOT EXISTS productos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(150) NOT NULL,
  categoria VARCHAR(80) NOT NULL,
  precio DECIMAL(12, 2) NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  imagen_url VARCHAR(500) NOT NULL,
  calificacion DECIMAL(2, 1) NOT NULL DEFAULT 4.5,
  destacado TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_productos_categoria (categoria),
  KEY idx_productos_destacado (destacado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabla de órdenes de compra
CREATE TABLE IF NOT EXISTS ordenes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  total DECIMAL(12, 2) NOT NULL,
  estado VARCHAR(40) NOT NULL DEFAULT 'confirmada',
  fecha_compra TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ordenes_usuario (usuario_id),
  CONSTRAINT fk_ordenes_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabla de detalle de órdenes
CREATE TABLE IF NOT EXISTS detalle_orden (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  orden_id INT UNSIGNED NOT NULL,
  producto_id INT UNSIGNED NOT NULL,
  cantidad INT UNSIGNED NOT NULL,
  precio_unitario DECIMAL(12, 2) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_detalle_orden (orden_id),
  KEY idx_detalle_producto (producto_id),
  CONSTRAINT fk_detalle_orden
    FOREIGN KEY (orden_id) REFERENCES ordenes (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_detalle_producto
    FOREIGN KEY (producto_id) REFERENCES productos (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
