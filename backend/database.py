"""Conexión y gestión de pool MySQL para Estilo Único."""

from contextlib import contextmanager
import os
from pathlib import Path
from typing import Generator

from dotenv import load_dotenv
from fastapi import HTTPException, status
import mysql.connector
from mysql.connector import Error as MySQLError
from mysql.connector.pooling import MySQLConnectionPool

ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

DB_CONFIG: dict[str, object] = {
    "host": os.getenv("DB_HOST") or os.getenv("MYSQLHOST", "127.0.0.1"),
    "port": int(os.getenv("DB_PORT") or os.getenv("MYSQLPORT", "3306")),
    "user": os.getenv("DB_USER") or os.getenv("MYSQLUSER", "root"),
    "password": os.getenv("DB_PASSWORD") if os.getenv("DB_PASSWORD") is not None else os.getenv("MYSQLPASSWORD", ""),
    "database": os.getenv("DB_NAME") or os.getenv("MYSQLDATABASE", "estilo_unico"),
    "charset": "utf8mb4",
    "use_unicode": True,
    "autocommit": False,
}

if (os.getenv("DB_SSL", "false").strip().lower() in {"1", "true", "yes", "required"}):
    DB_CONFIG["ssl_disabled"] = False

_pool: MySQLConnectionPool | None = None


def _get_pool() -> MySQLConnectionPool:
    global _pool
    if _pool is None:
        _pool = MySQLConnectionPool(
            pool_name="estilo_unico_pool",
            pool_size=8,
            pool_reset_session=True,
            **DB_CONFIG,
        )
    return _pool


@contextmanager
def get_db_connection() -> Generator[mysql.connector.MySQLConnection, None, None]:
    """Entrega una conexión MySQL del pool y la cierra al finalizar."""
    conn = None
    try:
        conn = _get_pool().get_connection()
        yield conn
    except MySQLError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"No se pudo conectar con la base de datos MySQL: {exc.msg}",
        ) from exc
    finally:
        if conn is not None and conn.is_connected():
            conn.close()
