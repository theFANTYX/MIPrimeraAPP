from fastapi import APIRouter, Depends, HTTPException, Request
from pwdlib import PasswordHash
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from config import GOOGLE_ID
from db import User, get_db

router = APIRouter(prefix="/api/auth")
hasher = PasswordHash.recommended()

class Datos(BaseModel):
    email: str = Field(pattern=r"^\s*[^@\s]+@[^@\s]+\.[^@\s]+\s*$")
    password: str = Field(min_length=8, max_length=128)

def usuario_actual(request: Request, db=Depends(get_db)) -> User:
    """Usa Depends(usuario_actual) en toda ruta privada."""
    user = db.get(User, request.session.get("uid", 0))
    if not user:
        raise HTTPException(401, "Inicia sesión")
    return user

def info(u: User):
    return {"email": u.email, "classroom": bool(u.google_token), "classroom_activo": bool(GOOGLE_ID)}

@router.post("/registro")
def registro(d: Datos, request: Request, db=Depends(get_db)):
    u = User(email=d.email.strip().lower(), password_hash=hasher.hash(d.password))
    db.add(u)
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "Ese correo ya está registrado")
    request.session["uid"] = u.id
    return info(u)

@router.post("/login")
def login(d: Datos, request: Request, db=Depends(get_db)):
    u = db.scalar(select(User).where(User.email == d.email.strip().lower()))
    if not u or not hasher.verify(d.password, u.password_hash):
        raise HTTPException(401, "Correo o contraseña incorrectos")
    request.session["uid"] = u.id
    return info(u)

@router.post("/logout")
def logout(request: Request):
    request.session.clear()
    return {"ok": True}

@router.get("/yo")
def yo(u: User = Depends(usuario_actual)):
    return info(u)
