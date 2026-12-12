# Estilo Único — Tienda Web de Moda Urbana (Proyecto Productivo SENA)

Plataforma web *full-stack* de comercio electrónico para la marca de moda urbana **Estilo Único**, desarrollada en el marco de la formación del **Servicio Nacional de Aprendizaje (SENA)**. Incluye catálogo dinámico con búsqueda y filtros, autenticación segura con **JWT + bcrypt**, carrito de compras persistente, procesamiento transaccional de órdenes con control de stock en **MySQL** (`SELECT ... FOR UPDATE`) y panel administrativo CRUD protegido por roles.

---

## Tecnologías y Requisitos Previos

| Capa | Tecnologías | Versión mínima recomendada |
| :--- | :--- | :--- |
| **Frontend** | HTML5 semántico, Tailwind CSS, JavaScript modular (ES Modules) | Navegador moderno (Chrome, Edge, Firefox) |
| **Backend** | Python, FastAPI (`0.115.6`), Uvicorn (`0.32.1`), Pydantic (`2.10.3`), PyJWT (`2.10.1`), bcrypt (`4.2.1`) | **Python 3.10+** |
| **Base de datos** | MySQL / MariaDB (motor `InnoDB`, `utf8mb4_unicode_ci`) | **MySQL 8.0+** o **MariaDB 10.4+** |

---

## Estructura del Proyecto

```text
Estilo_Unico/
├── backend/
│   ├── main.py             # API REST FastAPI (Auth, CRUD Productos, Órdenes y estáticos)
│   ├── database.py         # Pool de conexiones MySQL (soporte local y nube)
│   ├── security.py         # Hash bcrypt (12 rondas), JWT HS256 y control de rol admin
│   ├── schemas.py          # Validación estricta de datos con Pydantic
│   ├── requirements.txt    # Dependencias Python
│   └── .env.example        # Plantilla de variables de entorno sin credenciales reales
├── database/
│   ├── schema.sql          # Creación de BD estilo_unico y 4 tablas relacionales
│   └── seed.sql            # Usuarios de prueba + catálogo inicial de 8 prendas urbanas
├── frontend/
│   ├── index.html          # Inicio (Hero + 4 prendas destacadas desde MySQL)
│   ├── catalogo.html       # Catálogo completo con buscador, filtros y carrito
│   ├── login.html          # Inicio de sesión y registro con JWT
│   ├── carrito.html        # Carrito de compras (localStorage) y checkout transaccional
│   ├── admin.html          # Panel de inventario (CRUD protegido para rol admin)
│   ├── css/styles.css      # Estilos personalizados, modales y notificaciones toast
│   ├── js/                 # 10 módulos JS (api, auth, cart, navbar y vistas)
│   └── img/                # 8 fotografías locales del catálogo
├── .gitignore              # Exclusiones de archivos temporales, cachés y secretos
├── Procfile                # Comando de arranque para Railway / plataformas PaaS
├── render.yaml             # Blueprint de despliegue rápido para Render
└── README.md               # Manual técnico de instalación y ejecución
```

---

## Instalación y Ejecución Local (Paso a Paso)

### 1. Crear y poblar la base de datos MySQL

1. Inicia tu servidor local de MySQL (**XAMPP**, **Laragon**, **MySQL Workbench** o servicio nativo).
2. Ejecuta primero `database/schema.sql` para crear la base de datos `estilo_unico` y sus cuatro tablas (`usuarios`, `productos`, `ordenes`, `detalle_orden`).
3. Ejecuta después `database/seed.sql` para cargar los usuarios de prueba y las 8 prendas iniciales.

Desde terminal MySQL:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

### 2. Configurar el backend (FastAPI)

Abre una terminal en la raíz del proyecto:

**En Windows (PowerShell):**

```powershell
python -m venv backend\venv
.\backend\venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
```

**En Linux / macOS:**

```bash
python3 -m venv backend/venv
source backend/venv/bin/activate
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
```

### 3. Configurar variables de entorno

Edita el archivo `backend/.env` con las credenciales de tu servidor MySQL local (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) y define una clave secreta en `JWT_SECRET`.

### 4. Iniciar la aplicación

Desde la raíz del proyecto ejecuta:

```powershell
uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

Una vez iniciado, abre en tu navegador:

- **Tienda web completa:** `http://127.0.0.1:8000/`
- **Documentación interactiva API (Swagger):** `http://127.0.0.1:8000/docs`
- **Verificación de salud del sistema y BD:** `http://127.0.0.1:8000/api/health`

*(También puedes abrir `frontend/index.html` con **Live Server** de VS Code; `frontend/js/api.js` detecta automáticamente el entorno local y se conecta a `http://127.0.0.1:8000`).*

---

## Credenciales de Prueba (`database/seed.sql`)

| Rol | Correo electrónico | Contraseña | Acceso habilitado |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin@estilounico.com` | `Admin123!` | Tienda completa + Panel CRUD `admin.html` |
| **Cliente** | `cliente@estilounico.com` | `Cliente123!` | Catálogo, carrito, compras e historial |

---

## Endpoints Principales de la API REST

- `GET /api/health` — Verifica disponibilidad de la API y conexión a MySQL.
- `POST /api/auth/register` — Registro de nuevos clientes (`bcrypt` 12 rondas + JWT).
- `POST /api/auth/login` — Inicio de sesión y emisión de token Bearer JWT.
- `GET /api/auth/me` — Perfil del usuario autenticado actual.
- `GET /api/productos` — Listado de prendas con filtros `?q=`, `?categoria=` y `?destacado=true`.
- `GET /api/productos/{id}` — Detalle de una prenda específica.
- `POST /api/productos` — Crear prenda *(requiere rol `admin`)*.
- `PUT /api/productos/{id}` — Actualizar prenda *(requiere rol `admin`)*.
- `DELETE /api/productos/{id}` — Eliminar prenda *(requiere rol `admin`)*.
- `POST /api/ordenes` — Procesar compra del carrito con bloqueo transaccional `FOR UPDATE`, validación y descuento automático de stock.
- `GET /api/ordenes/mias` — Historial de órdenes del cliente autenticado.

---

## Despliegue en la Nube (URL Pública)

El proyecto ya incluye `Procfile`, `render.yaml` y detección automática de origen en `frontend/js/api.js` (sirviendo tanto la API como el frontend desde el mismo dominio HTTPS).

### Opción recomendada: Railway (Python + MySQL en el mismo proyecto)
1. Sube la carpeta del proyecto (sin `.env` ni `venv`) a un repositorio en **GitHub**.
2. Crea un proyecto en [Railway](https://railway.app/) seleccionando **Deploy from GitHub repo**.
3. Agrega un servicio **MySQL** en el mismo proyecto y ejecuta `database/schema.sql` y `database/seed.sql` en la pestaña *Data / Query* de MySQL.
4. En las variables del servicio web agrega `JWT_SECRET` (clave aleatoria de 32+ caracteres) y vincula las variables de MySQL (`MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`, `MYSQLPASSWORD`, `MYSQLDATABASE`, detectadas automáticamente por `backend/database.py`).
5. Genera el dominio público en **Settings → Networking → Generate Domain**.

### Alternativa: Render + MySQL gestionado (Aiven / TiDB Cloud)
1. Crea una base de datos MySQL gratuita en **Aiven** o **TiDB Cloud** e importa `database/schema.sql` y `database/seed.sql`.
2. En [Render](https://render.com/), crea un **Blueprint** o **Web Service** conectado a tu repositorio (detectará automáticamente `render.yaml`).
3. Configura `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=estilo_unico` y `DB_SSL=true`.
