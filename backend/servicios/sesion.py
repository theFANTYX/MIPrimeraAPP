"""Saber quién inició sesión."""
from fastapi import Depends, HTTPException, Request
from modelos.usuario import User
from nucleo.db import get_db

def usuario_actual(request: Request, db=Depends(get_db)) -> User:
    """Usa Depends(usuario_actual) en toda ruta privada."""
    user = db.get(User, request.session.get("uid", 0))
    if not user:
        raise HTTPException(401, "Inicia sesión")
    return user
