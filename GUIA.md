# Guía (una sola vez)

## 1. Probar en tu compu (Windows, en la carpeta del proyecto)
Necesitas Python 3.12 y Node.js LTS.

    copy .env.example .env
    python -m venv venv
    venv\Scripts\python -m pip install -r backend\requirements.txt
    venv\Scripts\python -m uvicorn main:app --app-dir backend --reload

En otra terminal:

    cd frontend
    npm install
    npm run dev

Abre http://localhost:5173. Ya puedes crear cuenta (usa SQLite, sin instalar nada).

## 2. Base de datos (Neon, gratis)
En neon.com crea un proyecto y copia la cadena de conexión (empieza con postgresql://).

## 3. Publicar (Render, gratis)
1. Sube esta carpeta a un repositorio NUEVO de GitHub.
2. En render.com: New > Blueprint > elige el repositorio.
3. Pega DATABASE_URL (Neon). Deja las de Google vacías por ahora.
4. Abre TU-URL.onrender.com/api/salud: debe decir ok.

## 4. Google Classroom
1. console.cloud.google.com: proyecto nuevo y activa "Google Classroom API".
2. Google Auth Platform: público "Externo", en modo de prueba; agrega tu correo como usuario de prueba.
3. Crea un cliente OAuth "Aplicación web" con estos URI de redirección:
   - http://localhost:8000/api/google/callback
   - https://TU-URL.onrender.com/api/google/callback
4. Pon el ID y el secreto en tu .env y en Render (Environment).

## Límites
- Render gratis se duerme tras 15 min sin uso; la primera visita tarda cerca de 1 min.
- En modo de prueba, Google pide reconectar cada 7 días y solo entran los usuarios que agregues.
- Si tu cuenta escolar bloquea apps externas, solo el administrador de la escuela puede permitirla.
- No hay recuperación de contraseña todavía.
- Las tablas nuevas se crean solas; cambiar columnas de una tabla existente no.

## Dónde programar
- Tablas: backend/db.py
- Rutas nuevas: un archivo como auth.py y súmalo en main.py
- Pantallas: frontend/src (usa api() para llamar al backend)
