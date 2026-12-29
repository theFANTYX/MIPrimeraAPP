"""Sincronizar con Google Calendar."""
from fastapi import APIRouter, Depends
from modelos.usuario import User
from nucleo.db import get_db
from servicios import calendario
from servicios.sesion import usuario_actual

router = APIRouter(prefix="/api/calendario")

@router.post("/sincronizar")
def sincronizar(u: User = Depends(usuario_actual), db=Depends(get_db)):
    return calendario.sincronizar(u, db)
