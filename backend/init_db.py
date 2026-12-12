"""Inicialización idempotente de tablas y datos semilla en MySQL para Estilo Único."""

from pathlib import Path
import re
import time

import mysql.connector
from mysql.connector import Error as MySQLError

from database import DB_CONFIG

ROOT_DIR = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT_DIR / "database" / "schema.sql"
SEED_PATH = ROOT_DIR / "database" / "seed.sql"


def _split_sql(sql_text: str) -> list[str]:
    cleaned = re.sub(r"CREATE\s+DATABASE[\s\S]*?;", "", sql_text, flags=re.IGNORECASE)
    cleaned = re.sub(r"USE\s+estilo_unico\s*;", "", cleaned, flags=re.IGNORECASE)
    statements: list[str] = []
    for chunk in cleaned.split(";"):
        lines = [ln for ln in chunk.splitlines() if not ln.strip().startswith("--")]
        stmt = "\n".join(lines).strip()
        if stmt:
            statements.append(stmt)
    return statements


def init_database(max_retries: int = 10, delay_seconds: int = 3) -> None:
    conn = None
    for attempt in range(1, max_retries + 1):
        try:
            conn = mysql.connector.connect(**DB_CONFIG)
            break
        except MySQLError as exc:
            print(f"[init_db] Intento {attempt}/{max_retries} esperando MySQL: {exc}")
            time.sleep(delay_seconds)

    if conn is None:
        raise RuntimeError("No se pudo conectar a MySQL para inicializar la base de datos.")

    try:
        cursor = conn.cursor()
        # 1. Crear tablas si no existen
        for stmt in _split_sql(SCHEMA_PATH.read_text(encoding="utf-8")):
            cursor.execute(stmt)
        conn.commit()

        # 2. Insertar datos semilla solo si las tablas iniciales están vacías
        cursor.execute("SELECT COUNT(*) FROM usuarios")
        users_count = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM productos")
        products_count = cursor.fetchone()[0]

        for stmt in _split_sql(SEED_PATH.read_text(encoding="utf-8")):
            upper = stmt.upper()
            if "INSERT INTO USUARIOS" in upper and users_count > 0:
                continue
            if "INSERT INTO PRODUCTOS" in upper and products_count > 0:
                continue
            cursor.execute(stmt)
        conn.commit()

        cursor.execute("SELECT COUNT(*) FROM usuarios")
        u_total = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM productos")
        p_total = cursor.fetchone()[0]
        print(f"[init_db] Base de datos lista -> usuarios: {u_total}, productos: {p_total}")
        cursor.close()
    finally:
        if conn.is_connected():
            conn.close()


if __name__ == "__main__":
    init_database()
