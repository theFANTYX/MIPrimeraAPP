"""Sincronizar con Google Calendar."""
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from modelos.usuario import User
from nucleo.db import get_db
from servicios import calendario
from servicios.sesion import usuario_actual

router = APIRouter(prefix="/api/calendario")

class Opciones(BaseModel):
    aviso: int | None = Field(1440, ge=0, le=40320)  # minutos antes

@router.post("/sincronizar")
def sincronizar(d: Opciones, u: User = Depends(usuario_actual), db=Depends(get_db)):
    return calendario.sincronizar(u, db, d.aviso)
