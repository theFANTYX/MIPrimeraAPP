"""Punto de entrada: arma la app y conecta las rutas."""
import httpx
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware
import modelos.academico, modelos.usuario  # registra las tablas
from nucleo import config
from servicios.seguridad import CABECERAS
from nucleo.db import Base, actualizar_tablas, engine
from rutas import auth, categorias, google, importar, materias, semestres, tareas
from rutas import calendario, cambios

Base.metadata.create_all(engine)
actualizar_tablas()
# en producción no se publica la documentación de la API
app = FastAPI(**({"docs_url": None, "redoc_url": None, "openapi_url": None} if config.PROD else {}))

@app.middleware("http")
async def cabeceras(request, seguir):
    r = await seguir(request)
    if not request.url.path.startswith(("/docs", "/redoc")):
        r.headers.update(CABECERAS)
    if config.PROD:
        r.headers["Strict-Transport-Security"] = "max-age=31536000"
    if request.url.path.startswith("/api/"):
        r.headers["Cache-Control"] = "no-store"
    return r

app.add_middleware(SessionMiddleware, secret_key=config.SECRET_KEY, https_only=config.PROD,
                   max_age=60 * 60 * 24 * 30)  # sesión de 30 días
for modulo in (auth, google, semestres, materias, categorias, tareas, importar, calendario, cambios):
    app.include_router(modulo.router)

@app.exception_handler(httpx.HTTPError)
def google_no_responde(request, error):
    return JSONResponse({"detail": "Google no respondió. Intenta de nuevo."}, status_code=502)

@app.get("/api/salud")
def salud():
    return {"ok": True}

dist = config.ROOT / "frontend" / "dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True))
