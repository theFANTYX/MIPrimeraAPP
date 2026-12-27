"""Punto de entrada: arma la app y conecta las rutas."""
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware
import modelos.academico, modelos.usuario  # registra las tablas
from nucleo import config
from nucleo.db import Base, engine
from rutas import auth, categorias, google, importar, materias, tareas

Base.metadata.create_all(engine)
app = FastAPI()
app.add_middleware(SessionMiddleware, secret_key=config.SECRET_KEY, https_only=config.PROD,
                   max_age=60 * 60 * 24 * 30)  # sesión de 30 días
for modulo in (auth, google, materias, categorias, tareas, importar):
    app.include_router(modulo.router)

@app.get("/api/salud")
def salud():
    return {"ok": True}

dist = config.ROOT / "frontend" / "dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True))
