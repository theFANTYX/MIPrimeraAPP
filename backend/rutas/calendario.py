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

class Adoptar(BaseModel):
    evento_id: str
    materia_id: int
    categoria_id: int | None = None

@router.post("/traer")
def traer(crear: bool = True, u: User = Depends(usuario_actual), db=Depends(get_db)):
    return calendario.traer(u, db, crear)

@router.post("/adoptar")
def adoptar(d: Adoptar, u: User = Depends(usuario_actual), db=Depends(get_db)):
    return calendario.adoptar(u, db, d.evento_id, d.materia_id, d.categoria_id)
