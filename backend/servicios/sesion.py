"""Saber quién inició sesión."""
from fastapi import Depends, HTTPException, Request
from modelos.usuario import User
from nucleo.db import get_db

def marca(u):
    """Cambia al cambiar la contraseña: así se cierran las sesiones viejas."""
    return u.password_hash[-16:]

def abrir_sesion(request, u):
    request.session.clear()
    request.session.update(uid=u.id, v=marca(u))

def usuario_actual(request: Request, db=Depends(get_db)) -> User:
    """Usa Depends(usuario_actual) en toda ruta privada."""
    user = db.get(User, request.session.get("uid", 0))
    if not user or request.session.get("v") != marca(user):
        raise HTTPException(401, "Inicia sesión")
    return user
