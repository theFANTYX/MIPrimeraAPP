"""Registro, inicio y cierre de sesión."""
import json
import time
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Request
from pwdlib import PasswordHash
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from modelos.usuario import User
from servicios.cuenta import borrar_datos
from nucleo.config import GOOGLE_ID
from nucleo.db import get_db
from servicios.sesion import usuario_actual

router = APIRouter(prefix="/api/auth")

hasher = PasswordHash.recommended()

fallos = {}  # correo -> horas de los intentos fallidos (se borra al reiniciar)

class Datos(BaseModel):
    email: str = Field(pattern=r"^\s*[^@\s]+@[^@\s]+\.[^@\s]+\s*$")
    password: str = Field(min_length=8, max_length=128)
    nombre: str = Field("", max_length=40)

class Funciones(BaseModel):
    activas: list[str] = []
    letras: str = Field("", max_length=300)

class Perfil(BaseModel):
    tutoriales: dict[Literal["inicio", "materia", "actividad", "calendario"], bool] | None = None
    funciones: Funciones | None = None
    nombre: str | None = Field(None, min_length=1, max_length=40)
    escala: Literal[10, 100] | None = None

class Clave(BaseModel):
    password: str = Field(max_length=128)

def info(u: User):
    return {"email": u.email, "nombre": u.nombre, "escala": u.escala or 10, "tutoriales": json.loads(u.tutoriales or "{}"), "funciones": json.loads(u.funciones or "{}"), "classroom": bool(u.google_token), "classroom_activo": bool(GOOGLE_ID)}

@router.post("/registro")
def registro(d: Datos, request: Request, db=Depends(get_db)):
    u = User(email=d.email.strip().lower(), password_hash=hasher.hash(d.password), nombre=d.nombre.strip() or None)
    db.add(u)
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "Ese correo ya está registrado")
    request.session["uid"] = u.id
    return info(u)

@router.post("/login")
def login(d: Datos, request: Request, db=Depends(get_db)):
    correo = d.email.strip().lower()
    recientes = [h for h in fallos.get(correo, []) if time.time() - h < 300]
    if len(recientes) >= 5:
        raise HTTPException(429, "Demasiados intentos. Espera 5 minutos.")
    u = db.scalar(select(User).where(User.email == correo))
    if not u:
        raise HTTPException(404, "No encontramos una cuenta con ese correo. ¿Eres nuevo por aquí?")
    if not hasher.verify(d.password, u.password_hash):
        fallos[correo] = recientes + [time.time()]
        raise HTTPException(401, "Contraseña incorrecta. Intenta de nuevo.")
    fallos.pop(correo, None)
    request.session["uid"] = u.id
    return info(u)

@router.post("/logout")
def logout(request: Request):
    request.session.clear()
    return {"ok": True}

@router.get("/yo")
def yo(u: User = Depends(usuario_actual)):
    return info(u)

@router.put("/yo")
def cambiar_perfil(d: Perfil, u: User = Depends(usuario_actual), db=Depends(get_db)):
    if d.nombre:
        u.nombre = d.nombre.strip() or None
    if d.tutoriales is not None:
        u.tutoriales = json.dumps(d.tutoriales)
    if d.funciones:
        u.funciones = d.funciones.model_dump_json()
    if d.escala:
        u.escala = d.escala
    db.commit()
    return info(u)

@router.post("/borrar")
def borrar_cuenta(d: Clave, request: Request, u: User = Depends(usuario_actual), db=Depends(get_db)):
    if not hasher.verify(d.password, u.password_hash):
        raise HTTPException(403, "Contraseña incorrecta")
    borrar_datos(db, u)
    request.session.clear()
    return {"ok": True}
