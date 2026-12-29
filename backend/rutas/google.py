"""Conectar la cuenta de Google y ver sus datos."""
import secrets
from urllib.parse import urlencode
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse
from modelos.usuario import GoogleCuenta, User
from nucleo import config
from nucleo.db import get_db
from servicios import google
from servicios.google import cifrado, pedir_token
from servicios.sesion import usuario_actual

router = APIRouter(prefix="/api/google")

SCOPES = "openid email https://www.googleapis.com/auth/calendar.app.created https://www.googleapis.com/auth/tasks.readonly " + " ".join("https://www.googleapis.com/auth/classroom." + s
                  for s in ("courses.readonly", "coursework.me.readonly"))

REDIRECT = config.BASE_URL + "/api/google/callback"

@router.get("/conectar")
def conectar(request: Request, u: User = Depends(usuario_actual)):
    if not config.GOOGLE_ID:
        raise HTTPException(503, "Faltan las credenciales de Google")
    request.session["state"] = state = secrets.token_urlsafe(24)
    return RedirectResponse("https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(dict(
        client_id=config.GOOGLE_ID, redirect_uri=REDIRECT, response_type="code",
        scope=SCOPES, access_type="offline", prompt="select_account consent", state=state)))

@router.get("/callback")
def callback(request: Request, state: str = "", code: str = "",
             u: User = Depends(usuario_actual), db=Depends(get_db)):
    esperado = request.session.pop("state", None)
    if not esperado or state != esperado:
        raise HTTPException(400, "Solicitud inválida")
    if code:
        t = pedir_token(code=code, grant_type="authorization_code", redirect_uri=REDIRECT)
        if "refresh_token" in t:
            db.get(User, u.id).google_token = cifrado.encrypt(t["refresh_token"].encode()).decode()
            r = httpx.get("https://openidconnect.googleapis.com/v1/userinfo",
                          headers={"Authorization": f"Bearer {t['access_token']}"})
            if r.is_success:
                db.merge(GoogleCuenta(user_id=u.id, email=r.json().get("email", "")))
            db.commit()
    return RedirectResponse(config.FRONT_URL)

@router.get("/cursos")
def cursos(u: User = Depends(usuario_actual)):
    return google.cursos(u)

@router.get("/cursos/{curso}/actividades")
def actividades(curso: int, u: User = Depends(usuario_actual)):
    return google.actividades(curso, u)

@router.get("/cursos/{curso}/entregas")
def entregas(curso: int, u: User = Depends(usuario_actual)):
    return google.entregas(curso, u)

@router.get("/datos")
def datos(u: User = Depends(usuario_actual), db=Depends(get_db)):
    return google.datos(u, db)
