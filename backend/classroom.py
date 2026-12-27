"""Conexión con Google: OAuth (conectar/callback) y lectura de Classroom."""
import base64, hashlib, secrets
from urllib.parse import urlencode
import httpx
from cryptography.fernet import Fernet
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse
import config
from auth import usuario_actual
from db import GoogleCuenta, User, get_db

router = APIRouter(prefix="/api/google")
API = "https://classroom.googleapis.com/v1"
TOKEN = "https://oauth2.googleapis.com/token"
SCOPES = "openid email " + " ".join("https://www.googleapis.com/auth/classroom." + s
                  for s in ("courses.readonly", "coursework.me.readonly"))
REDIRECT = config.BASE_URL + "/api/google/callback"
cifrado = Fernet(base64.urlsafe_b64encode(hashlib.sha256(config.SECRET_KEY.encode()).digest()))

@router.get("/conectar")
def conectar(request: Request, u: User = Depends(usuario_actual)):
    if not config.GOOGLE_ID:
        raise HTTPException(503, "Faltan las credenciales de Google")
    request.session["state"] = state = secrets.token_urlsafe(24)
    return RedirectResponse("https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(dict(
        client_id=config.GOOGLE_ID, redirect_uri=REDIRECT, response_type="code",
        scope=SCOPES, access_type="offline", prompt="select_account consent", state=state)))

def pedir_token(**datos):
    r = httpx.post(TOKEN, data=dict(client_id=config.GOOGLE_ID, client_secret=config.GOOGLE_SECRET, **datos))
    if r.is_error:
        raise HTTPException(401, "Vuelve a conectar Google Classroom")
    return r.json()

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

def leer(user: User, ruta: str, clave: str, **params):
    """Lee una lista completa de Classroom, con todas sus páginas."""
    if not user.google_token:
        raise HTTPException(400, "Conecta Google Classroom primero")
    refresh = cifrado.decrypt(user.google_token.encode()).decode()
    access = pedir_token(refresh_token=refresh, grant_type="refresh_token")["access_token"]
    items = []
    while True:
        r = httpx.get(API + ruta, params=params, headers={"Authorization": f"Bearer {access}"})
        if r.is_error:
            raise HTTPException(502, f"Classroom respondió {r.status_code}")
        data = r.json()
        items += data.get(clave, [])
        if not data.get("nextPageToken"):
            return items
        params["pageToken"] = data["nextPageToken"]

@router.get("/cursos")
def cursos(u: User = Depends(usuario_actual)):
    return leer(u, "/courses", "courses", studentId="me", courseStates="ACTIVE")

@router.get("/cursos/{curso}/actividades")
def actividades(curso: int, u: User = Depends(usuario_actual)):
    return leer(u, f"/courses/{curso}/courseWork", "courseWork")

@router.get("/cursos/{curso}/entregas")
def entregas(curso: int, u: User = Depends(usuario_actual)):
    return leer(u, f"/courses/{curso}/courseWork/-/studentSubmissions", "studentSubmissions", userId="me")

def fecha(a):
    d = a.get("dueDate")
    if not d:
        return None
    t = a.get("dueTime", {})  # Classroom la entrega en UTC
    hora = f"T{t.get('hours', 0):02}:{t.get('minutes', 0):02}:00Z" if t else ""
    return f"{d['year']}-{d['month']:02}-{d['day']:02}{hora}"

@router.get("/datos")
def datos(u: User = Depends(usuario_actual), db=Depends(get_db)):
    """Todo Classroom en el formato propio de la app."""
    cuenta = db.get(GoogleCuenta, u.id)
    materias = []
    for c in cursos(u):
        try:  # si un curso no deja leerse, se salta y se siguen los demás
            entregas_por_id = {e["courseWorkId"]: e for e in entregas(int(c["id"]), u)}
            lista_actividades = actividades(int(c["id"]), u)
        except HTTPException:
            continue
        libro = c.get("gradebookSettings", {})
        actividades_ = []
        for a in lista_actividades:
            e = entregas_por_id.get(a["id"], {})
            actividades_.append({
                "id_externo": a["id"], "titulo": a.get("title"), "fecha_entrega": fecha(a),
                "puntos_maximos": a.get("maxPoints"),
                "calificacion": e.get("assignedGrade"),  # None = sin calificar, no es 0
                "estado": e.get("state"), "tarde": e.get("late", False),
                "categoria": a.get("gradeCategory", {}).get("name"),
                "enlace": a.get("alternateLink"),
            })
        materias.append({
            "origen": "classroom", "id_externo": c["id"], "nombre": c.get("name"),
            "grupo": c.get("section"),
            "ponderaciones": [{"categoria": g.get("name"), "porcentaje": g.get("weight", 0) / 10000}
                              for g in libro.get("gradeCategories", [])],
            "actividades": actividades_,
        })
    return {"cuenta_google": cuenta.email if cuenta else None, "materias": materias}
