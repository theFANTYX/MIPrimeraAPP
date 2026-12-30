"""Registro, inicio y cierre de sesión."""
import json
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from modelos.usuario import User
from servicios.cuenta import borrar_datos
from nucleo.config import GOOGLE_ID
from nucleo.db import get_db
from servicios.seguridad import exigir_clave, fallo, hasher, limpiar_codigo, nuevo_codigo, revisar
from servicios.sesion import abrir_sesion, usuario_actual

router = APIRouter(prefix="/api/auth")


class Datos(BaseModel):
    email: str = Field(pattern=r"^\s*[^@\s]+@[^@\s]+\.[^@\s]+\s*$")
    password: str = Field(min_length=8, max_length=128)
    nombre: str = Field("", max_length=40)

class Funciones(BaseModel):
    activas: list[str] = []
    letras: str = Field("", max_length=300)

class Perfil(BaseModel):
    tutoriales: dict[Literal["inicio", "materia", "actividad", "calendario", "tips"], bool] | None = None
    funciones: Funciones | None = None
    nombre: str | None = Field(None, min_length=1, max_length=40)
    escala: Literal[10, 100] | None = None

class Clave(BaseModel):
    password: str = Field(max_length=128)

def info(u: User):
    return {"email": u.email, "nombre": u.nombre, "tiene_codigo": bool(u.codigo_hash), "escala": u.escala or 10, "tutoriales": json.loads(u.tutoriales or "{}"), "funciones": json.loads(u.funciones or "{}"), "classroom": bool(u.google_token), "classroom_activo": bool(GOOGLE_ID)}

@router.post("/registro")
def registro(d: Datos, request: Request, db=Depends(get_db)):
    u = User(email=d.email.strip().lower(), password_hash=hasher.hash(d.password), nombre=d.nombre.strip() or None)
    codigo = nuevo_codigo(u)
    db.add(u)
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "Ese correo ya está registrado")
    abrir_sesion(request, u)
    return {**info(u), "codigo": codigo}

@router.post("/login")
def login(d: Datos, request: Request, db=Depends(get_db)):
    correo = d.email.strip().lower()
    revisar(correo)
    u = db.scalar(select(User).where(User.email == correo))
    if not u:
        raise HTTPException(404, "No encontramos una cuenta con ese correo. ¿Eres nuevo por aquí?")
    if not hasher.verify(d.password, u.password_hash):
        fallo(correo)
        raise HTTPException(401, "Contraseña incorrecta. Intenta de nuevo.")
    abrir_sesion(request, u)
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
    exigir_clave(u, d.password)
    borrar_datos(db, u)
    request.session.clear()
    return {"ok": True}

class Recuperar(BaseModel):
    email: str = Field(max_length=200)
    codigo: str = Field(max_length=40)
    password: str = Field(min_length=8, max_length=128)

@router.post("/recuperar")
def recuperar(d: Recuperar, request: Request, db=Depends(get_db)):
    correo = d.email.strip().lower()
    revisar(f"recuperar:{correo}")
    u = db.scalar(select(User).where(User.email == correo))
    if not u or not u.codigo_hash or not hasher.verify(limpiar_codigo(d.codigo), u.codigo_hash):
        fallo(f"recuperar:{correo}")
        raise HTTPException(401, "Correo o código incorrectos")
    u.password_hash = hasher.hash(d.password)
    codigo = nuevo_codigo(u)  # el usado ya no sirve
    db.commit()
    abrir_sesion(request, u)
    return {**info(u), "codigo": codigo}

@router.post("/codigo")
def generar_codigo(d: Clave, u: User = Depends(usuario_actual), db=Depends(get_db)):
    exigir_clave(u, d.password)
    codigo = nuevo_codigo(u)
    db.commit()
    return {**info(u), "codigo": codigo}
