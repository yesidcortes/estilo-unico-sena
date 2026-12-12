"""Esquemas Pydantic de entrada y salida para la API de Estilo Único."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator


# ---------------------------------------------------------------------------
# Autenticación y Usuarios
# ---------------------------------------------------------------------------
class UsuarioRegistro(BaseModel):
    nombre: str = Field(..., min_length=2, max_length=120)
    correo: EmailStr
    password: str = Field(..., min_length=8, max_length=72)

    @field_validator("nombre")
    @classmethod
    def clean_nombre(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("El nombre debe tener al menos 2 caracteres.")
        return cleaned


class UsuarioLogin(BaseModel):
    correo: EmailStr
    password: str = Field(..., min_length=1, max_length=72)


class UsuarioOut(BaseModel):
    id: int
    nombre: str
    correo: EmailStr
    rol: Literal["cliente", "admin"]
    fecha_registro: datetime | str | None = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    usuario: UsuarioOut


# ---------------------------------------------------------------------------
# Productos
# ---------------------------------------------------------------------------
class ProductoBase(BaseModel):
    nombre: str = Field(..., min_length=2, max_length=150)
    categoria: str = Field(..., min_length=2, max_length=80)
    precio: float = Field(..., gt=0)
    stock: int = Field(..., ge=0)
    imagen_url: str = Field(
        default="img/camiseta-basica-premium.jpg",
        min_length=1,
        max_length=500,
    )
    calificacion: float = Field(default=4.5, ge=0.0, le=5.0)
    destacado: bool = False

    @field_validator("nombre", "categoria", "imagen_url")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Este campo no puede estar vacío.")
        return cleaned


class ProductoCreate(ProductoBase):
    pass


class ProductoUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=2, max_length=150)
    categoria: str | None = Field(default=None, min_length=2, max_length=80)
    precio: float | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)
    imagen_url: str | None = Field(default=None, min_length=1, max_length=500)
    calificacion: float | None = Field(default=None, ge=0.0, le=5.0)
    destacado: bool | None = None

    @field_validator("nombre", "categoria", "imagen_url")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Este campo no puede estar vacío.")
        return cleaned


class ProductoOut(BaseModel):
    id: int
    nombre: str
    categoria: str
    precio: float
    stock: int
    imagen_url: str
    calificacion: float
    destacado: bool


# ---------------------------------------------------------------------------
# Órdenes de Compra
# ---------------------------------------------------------------------------
class OrdenItemIn(BaseModel):
    producto_id: int = Field(..., gt=0)
    cantidad: int = Field(..., gt=0, le=999)


class OrdenCreate(BaseModel):
    items: list[OrdenItemIn] = Field(..., min_length=1)


class DetalleOrdenOut(BaseModel):
    id: int
    producto_id: int
    nombre_producto: str
    cantidad: int
    precio_unitario: float
    subtotal: float


class OrdenOut(BaseModel):
    id: int
    usuario_id: int
    total: float
    estado: str
    fecha_compra: datetime | str
    detalles: list[DetalleOrdenOut]
