from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware
import academico, auth, classroom, config
from db import Base, engine

Base.metadata.create_all(engine)
app = FastAPI()
app.add_middleware(SessionMiddleware, secret_key=config.SECRET_KEY, https_only=config.PROD,
                   max_age=60 * 60 * 24 * 30)  # sesión de 30 días
app.include_router(auth.router)
app.include_router(classroom.router)
app.include_router(academico.router)

@app.get("/api/salud")
def salud():
    return {"ok": True}

dist = config.ROOT / "frontend" / "dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True))
