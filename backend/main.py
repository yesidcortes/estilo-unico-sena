"""API REST en FastAPI para la tienda web de moda urbana Estilo Único."""

from decimal import Decimal
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from mysql.connector import Error as MySQLError

from database import get_db_connection
from schemas import (
    AuthResponse,
    DetalleOrdenOut,
    OrdenCreate,
    OrdenOut,
    ProductoCreate,
    ProductoOut,
    ProductoUpdate,
    UsuarioLogin,
    UsuarioOut,
    UsuarioRegistro,
)
from security import (
    create_access_token,
    get_current_user,
    hash_password,
    require_admin,
    verify_password,
)

ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

app = FastAPI(
    title="Estilo Único API",
    description="API REST para la tienda de moda urbana Estilo Único (Proyecto Final SENA).",
    version="1.0.0",
)

# Configuración de CORS
cors_origins_env = os.getenv("CORS_ORIGINS", "*").strip()
allow_origins = (
    ["*"]
    if cors_origins_env == "*"
    else [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=False if allow_origins == ["*"] else True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _serialize_producto(row: dict[str, Any]) -> ProductoOut:
    return ProductoOut(
        id=int(row["id"]),
        nombre=row["nombre"],
        categoria=row["categoria"],
        precio=float(row["precio"]),
        stock=int(row["stock"]),
        imagen_url=row["imagen_url"],
        calificacion=float(row["calificacion"]),
        destacado=bool(row["destacado"]),
    )


def _serialize_usuario(row: dict[str, Any]) -> UsuarioOut:
    return UsuarioOut(
        id=int(row["id"]),
        nombre=row["nombre"],
        correo=row["correo"],
        rol=row["rol"],
        fecha_registro=row.get("fecha_registro"),
    )


# ---------------------------------------------------------------------------
# Estado de la API
# ---------------------------------------------------------------------------
@app.get("/api/health", tags=["Sistema"])
def health_check() -> dict[str, str]:
    """Verifica que la API y MySQL respondan correctamente."""
    with get_db_connection() as conn:
        cursor = conn.cursor()
        try:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        finally:
            cursor.close()
    return {"status": "ok", "database": "connected"}


# ---------------------------------------------------------------------------
# Autenticación (Registro, Login y Perfil)
# ---------------------------------------------------------------------------
@app.post(
    "/api/auth/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Autenticación"],
)
def register(payload: UsuarioRegistro) -> AuthResponse:
    """Registra un nuevo usuario cliente con contraseña encriptada en bcrypt."""
    correo_normalizado = payload.correo.lower().strip()
    pwd_hash = hash_password(payload.password)

    with get_db_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        try:
            cursor.execute(
                "SELECT id FROM usuarios WHERE correo = %s",
                (correo_normalizado,),
            )
            if cursor.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Ya existe una cuenta registrada con este correo electrónico.",
                )

            cursor.execute(
                """
                INSERT INTO usuarios (nombre, correo, password_hash, rol)
                VALUES (%s, %s, %s, 'cliente')
                """,
                (payload.nombre, correo_normalizado, pwd_hash),
            )
            user_id = cursor.lastrowid
            conn.commit()

            cursor.execute(
                """
                SELECT id, nombre, correo, rol, fecha_registro
                FROM usuarios
                WHERE id = %s
                """,
                (user_id,),
            )
            user = cursor.fetchone()
        except HTTPException:
            conn.rollback()
            raise
        except MySQLError as exc:
            conn.rollback()
            if exc.errno == 1062:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Ya existe una cuenta registrada con este correo electrónico.",
                ) from exc
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Error al registrar el usuario.",
            ) from exc
        finally:
            cursor.close()

    token = create_access_token(
        user_id=int(user["id"]),
        correo=user["correo"],
        rol=user["rol"],
    )
    return AuthResponse(access_token=token, usuario=_serialize_usuario(user))


@app.post("/api/auth/login", response_model=AuthResponse, tags=["Autenticación"])
def login(payload: UsuarioLogin) -> AuthResponse:
    """Autentica un usuario mediante correo y contraseña y devuelve un JWT."""
    correo_normalizado = payload.correo.lower().strip()

    with get_db_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        try:
            cursor.execute(
                """
                SELECT id, nombre, correo, password_hash, rol, fecha_registro
                FROM usuarios
                WHERE correo = %s
                """,
                (correo_normalizado,),
            )
            user = cursor.fetchone()
        finally:
            cursor.close()

    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo electrónico o contraseña incorrectos.",
        )

    token = create_access_token(
        user_id=int(user["id"]),
        correo=user["correo"],
        rol=user["rol"],
    )
    return AuthResponse(access_token=token, usuario=_serialize_usuario(user))


@app.get("/api/auth/me", response_model=UsuarioOut, tags=["Autenticación"])
def get_me(current_user: dict[str, Any] = Depends(get_current_user)) -> UsuarioOut:
    """Devuelve la información del usuario autenticado actual."""
    return _serialize_usuario(current_user)


# ---------------------------------------------------------------------------
# CRUD de Productos
# ---------------------------------------------------------------------------
@app.get("/api/productos", response_model=list[ProductoOut], tags=["Productos"])
def list_productos(
    q: str | None = Query(default=None, description="Búsqueda por nombre o categoría"),
    categoria: str | None = Query(default=None, description="Filtrar por categoría exacta"),
    destacado: bool | None = Query(default=None, description="Filtrar productos destacados"),
) -> list[ProductoOut]:
    """Lista los productos del catálogo con búsqueda y filtros opcionales."""
    conditions: list[str] = []
    params: list[Any] = []

    if q and q.strip():
        like_term = f"%{q.strip()}%"
        conditions.append("(nombre LIKE %s OR categoria LIKE %s)")
        params.extend([like_term, like_term])

    if categoria and categoria.strip() and categoria.strip().lower() != "todos":
        conditions.append("categoria = %s")
        params.append(categoria.strip())

    if destacado is not None:
        conditions.append("destacado = %s")
        params.append(1 if destacado else 0)

    sql = """
        SELECT id, nombre, categoria, precio, stock, imagen_url, calificacion, destacado
        FROM productos
    """
    if conditions:
        sql += " WHERE " + " AND ".join(conditions)
    sql += " ORDER BY id ASC"

    with get_db_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        try:
            cursor.execute(sql, tuple(params))
            rows = cursor.fetchall()
        finally:
            cursor.close()

    return [_serialize_producto(row) for row in rows]


@app.get("/api/productos/{producto_id}", response_model=ProductoOut, tags=["Productos"])
def get_producto(producto_id: int) -> ProductoOut:
    """Obtiene el detalle de una prenda específica por ID."""
    with get_db_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        try:
            cursor.execute(
                """
                SELECT id, nombre, categoria, precio, stock, imagen_url, calificacion, destacado
                FROM productos
                WHERE id = %s
                """,
                (producto_id,),
            )
            row = cursor.fetchone()
        finally:
            cursor.close()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Producto no encontrado.",
        )

    return _serialize_producto(row)


@app.post(
    "/api/productos",
    response_model=ProductoOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Productos"],
)
def create_producto(
    payload: ProductoCreate,
    _admin: dict[str, Any] = Depends(require_admin),
) -> ProductoOut:
    """Crea una nueva prenda en el inventario (solo administradores)."""
    with get_db_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        try:
            cursor.execute(
                """
                INSERT INTO productos
                    (nombre, categoria, precio, stock, imagen_url, calificacion, destacado)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    payload.nombre,
                    payload.categoria,
                    Decimal(str(round(payload.precio, 2))),
                    payload.stock,
                    payload.imagen_url,
                    Decimal(str(round(payload.calificacion, 1))),
                    1 if payload.destacado else 0,
                ),
            )
            new_id = cursor.lastrowid
            conn.commit()

            cursor.execute(
                """
                SELECT id, nombre, categoria, precio, stock, imagen_url, calificacion, destacado
                FROM productos
                WHERE id = %s
                """,
                (new_id,),
            )
            row = cursor.fetchone()
        except MySQLError as exc:
            conn.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="No se pudo crear el producto en la base de datos.",
            ) from exc
        finally:
            cursor.close()

    return _serialize_producto(row)


@app.put("/api/productos/{producto_id}", response_model=ProductoOut, tags=["Productos"])
def update_producto(
    producto_id: int,
    payload: ProductoUpdate,
    _admin: dict[str, Any] = Depends(require_admin),
) -> ProductoOut:
    """Actualiza los datos de una prenda existente (solo administradores)."""
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Debes enviar al menos un campo para actualizar.",
        )

    column_clauses: list[str] = []
    params: list[Any] = []

    for field_name, value in updates.items():
        if field_name == "precio":
            value = Decimal(str(round(float(value), 2)))
        elif field_name == "calificacion":
            value = Decimal(str(round(float(value), 1)))
        elif field_name == "destacado":
            value = 1 if value else 0
        column_clauses.append(f"{field_name} = %s")
        params.append(value)

    params.append(producto_id)

    with get_db_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        try:
            cursor.execute("SELECT id FROM productos WHERE id = %s", (producto_id,))
            if not cursor.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Producto no encontrado.",
                )

            cursor.execute(
                f"UPDATE productos SET {', '.join(column_clauses)} WHERE id = %s",
                tuple(params),
            )
            conn.commit()

            cursor.execute(
                """
                SELECT id, nombre, categoria, precio, stock, imagen_url, calificacion, destacado
                FROM productos
                WHERE id = %s
                """,
                (producto_id,),
            )
            row = cursor.fetchone()
        except HTTPException:
            conn.rollback()
            raise
        except MySQLError as exc:
            conn.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Error al actualizar el producto.",
            ) from exc
        finally:
            cursor.close()

    return _serialize_producto(row)


@app.delete("/api/productos/{producto_id}", tags=["Productos"])
def delete_producto(
    producto_id: int,
    _admin: dict[str, Any] = Depends(require_admin),
) -> dict[str, Any]:
    """Elimina una prenda del inventario (solo administradores)."""
    with get_db_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        try:
            cursor.execute("SELECT id, nombre FROM productos WHERE id = %s", (producto_id,))
            existing = cursor.fetchone()
            if not existing:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Producto no encontrado.",
                )

            cursor.execute("DELETE FROM productos WHERE id = %s", (producto_id,))
            conn.commit()
        except HTTPException:
            conn.rollback()
            raise
        except MySQLError as exc:
            conn.rollback()
            if exc.errno == 1451:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        "No se puede eliminar esta prenda porque tiene órdenes de compra "
                        "registradas. Puedes establecer su stock en 0 para deshabilitarla."
                    ),
                ) from exc
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Error al eliminar el producto.",
            ) from exc
        finally:
            cursor.close()

    return {
        "mensaje": f"Producto '{existing['nombre']}' eliminado correctamente.",
        "id": producto_id,
    }


# ---------------------------------------------------------------------------
# Órdenes de Compra (Checkout transaccional con descuento de stock)
# ---------------------------------------------------------------------------
@app.post(
    "/api/ordenes",
    response_model=OrdenOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Órdenes"],
)
def create_orden(
    payload: OrdenCreate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> OrdenOut:
    """Procesa el carrito, valida existencias, registra orden/detalle y descuenta stock."""
    # Agrupar cantidades si el carrito envía el mismo producto_id repetido
    cantidades_por_producto: dict[int, int] = {}
    for item in payload.items:
        cantidades_por_producto[item.producto_id] = (
            cantidades_por_producto.get(item.producto_id, 0) + item.cantidad
        )

    product_ids = sorted(cantidades_por_producto.keys())

    with get_db_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        try:
            placeholders = ", ".join(["%s"] * len(product_ids))
            cursor.execute(
                f"""
                SELECT id, nombre, precio, stock
                FROM productos
                WHERE id IN ({placeholders})
                FOR UPDATE
                """,
                tuple(product_ids),
            )
            db_products = {int(row["id"]): row for row in cursor.fetchall()}

            # Validar existencia y stock disponible
            total = Decimal("0.00")
            lineas_validadas: list[dict[str, Any]] = []

            for prod_id in product_ids:
                qty = cantidades_por_producto[prod_id]
                prod = db_products.get(prod_id)
                if not prod:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail=f"El producto con ID {prod_id} no existe.",
                    )

                stock_actual = int(prod["stock"])
                if stock_actual < qty:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=(
                            f"Stock insuficiente para '{prod['nombre']}'. "
                            f"Disponible: {stock_actual}, solicitado: {qty}."
                        ),
                    )

                precio_unit = Decimal(str(prod["precio"]))
                subtotal = precio_unit * qty
                total += subtotal
                lineas_validadas.append(
                    {
                        "producto_id": prod_id,
                        "nombre_producto": prod["nombre"],
                        "cantidad": qty,
                        "precio_unitario": precio_unit,
                        "subtotal": subtotal,
                    }
                )

            # Crear registro de orden
            cursor.execute(
                """
                INSERT INTO ordenes (usuario_id, total, estado)
                VALUES (%s, %s, 'confirmada')
                """,
                (int(current_user["id"]), total),
            )
            orden_id = int(cursor.lastrowid)

            # Insertar detalle y descontar stock
            detalles_out: list[DetalleOrdenOut] = []
            for linea in lineas_validadas:
                cursor.execute(
                    """
                    INSERT INTO detalle_orden (orden_id, producto_id, cantidad, precio_unitario)
                    VALUES (%s, %s, %s, %s)
                    """,
                    (
                        orden_id,
                        linea["producto_id"],
                        linea["cantidad"],
                        linea["precio_unitario"],
                    ),
                )
                detalle_id = int(cursor.lastrowid)

                cursor.execute(
                    "UPDATE productos SET stock = stock - %s WHERE id = %s",
                    (linea["cantidad"], linea["producto_id"]),
                )

                detalles_out.append(
                    DetalleOrdenOut(
                        id=detalle_id,
                        producto_id=linea["producto_id"],
                        nombre_producto=linea["nombre_producto"],
                        cantidad=linea["cantidad"],
                        precio_unitario=float(linea["precio_unitario"]),
                        subtotal=float(linea["subtotal"]),
                    )
                )

            conn.commit()

            cursor.execute(
                "SELECT id, usuario_id, total, estado, fecha_compra FROM ordenes WHERE id = %s",
                (orden_id,),
            )
            orden_row = cursor.fetchone()
        except HTTPException:
            conn.rollback()
            raise
        except MySQLError as exc:
            conn.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="No se pudo procesar la orden de compra.",
            ) from exc
        finally:
            cursor.close()

    return OrdenOut(
        id=int(orden_row["id"]),
        usuario_id=int(orden_row["usuario_id"]),
        total=float(orden_row["total"]),
        estado=orden_row["estado"],
        fecha_compra=orden_row["fecha_compra"],
        detalles=detalles_out,
    )


@app.get("/api/ordenes/mias", response_model=list[OrdenOut], tags=["Órdenes"])
def list_mis_ordenes(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[OrdenOut]:
    """Devuelve el historial de órdenes del usuario autenticado."""
    with get_db_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        try:
            cursor.execute(
                """
                SELECT id, usuario_id, total, estado, fecha_compra
                FROM ordenes
                WHERE usuario_id = %s
                ORDER BY fecha_compra DESC, id DESC
                """,
                (int(current_user["id"]),),
            )
            ordenes_rows = cursor.fetchall()

            resultado: list[OrdenOut] = []
            for orden in ordenes_rows:
                cursor.execute(
                    """
                    SELECT d.id, d.producto_id, p.nombre AS nombre_producto,
                           d.cantidad, d.precio_unitario
                    FROM detalle_orden d
                    INNER JOIN productos p ON p.id = d.producto_id
                    WHERE d.orden_id = %s
                    ORDER BY d.id ASC
                    """,
                    (orden["id"],),
                )
                detalles_rows = cursor.fetchall()
                detalles = [
                    DetalleOrdenOut(
                        id=int(d["id"]),
                        producto_id=int(d["producto_id"]),
                        nombre_producto=d["nombre_producto"],
                        cantidad=int(d["cantidad"]),
                        precio_unitario=float(d["precio_unitario"]),
                        subtotal=float(d["precio_unitario"]) * int(d["cantidad"]),
                    )
                    for d in detalles_rows
                ]
                resultado.append(
                    OrdenOut(
                        id=int(orden["id"]),
                        usuario_id=int(orden["usuario_id"]),
                        total=float(orden["total"]),
                        estado=orden["estado"],
                        fecha_compra=orden["fecha_compra"],
                        detalles=detalles,
                    )
                )
        finally:
            cursor.close()

    return resultado


# ---------------------------------------------------------------------------
# Servir el frontend estático desde la raíz (opcional y cómodo en local)
# ---------------------------------------------------------------------------
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
if FRONTEND_DIR.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
