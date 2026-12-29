"""Google Calendar. Solo se usa el calendario "Mis calificaciones", creado por la app:
el permiso no deja ver ni tocar tus otros calendarios.
  traer()       lee lo que cambiaste en Google y lo aplica en la app
  sincronizar() primero trae, y después sube los cambios de la app
  adoptar()     convierte un evento tuyo en actividad"""
import hashlib, json
from contextlib import closing
from datetime import date, datetime, timedelta, timezone
import httpx
from fastapi import HTTPException
from sqlalchemy import select
from modelos.academico import EventoSync, Materia, Tarea
from modelos.usuario import CalendarioApp, User
from servicios import tareas_google
from servicios.consultas import mia, validar_categoria
from servicios.google import cifrado, pedir_token

API = "https://www.googleapis.com/calendar/v3/calendars"

def revisar(r):
    if r.status_code in (401, 403):
        raise HTTPException(403, "Reconecta Google y acepta el permiso de calendario")
    if r.is_error:
        raise HTTPException(502, f"Google Calendar respondió {r.status_code}")
    return r.json() if r.content else {}

def abrir(u: User, db, crear=True):
    """Devuelve (conexión, id del calendario, eventos por id)."""
    if not u.google_token:
        raise HTTPException(400, "Conecta tu cuenta de Google primero")
    token = pedir_token(refresh_token=cifrado.decrypt(u.google_token.encode()).decode(),
                        grant_type="refresh_token")["access_token"]
    web = httpx.Client(headers={"Authorization": f"Bearer {token}"}, timeout=30)
    cal = db.get(CalendarioApp, u.id)
    if not cal or web.get(f"{API}/{cal.calendar_id}").status_code in (404, 410):
        if not crear:
            return web, None, {}
        nuevo = revisar(web.post(API, json={"summary": "Mis calificaciones"}))
        cal = db.merge(CalendarioApp(user_id=u.id, calendar_id=nuevo["id"]))
        db.commit()
    eventos, pagina = {}, {}
    while True:
        datos = revisar(web.get(f"{API}/{cal.calendar_id}/events", params={"maxResults": 2500, **pagina}))
        eventos.update({e["id"]: e for e in datos.get("items", []) if e.get("status") != "cancelled"})
        if "nextPageToken" not in datos:
            return web, cal.calendar_id, eventos
        pagina = {"pageToken": datos["nextPageToken"]}

def fecha_de(e):
    """Fecha de un evento en el formato de la app."""
    inicio = e["start"]
    if "date" in inicio:
        return inicio["date"]
    d = datetime.fromisoformat(inicio["dateTime"].replace("Z", "+00:00"))
    return d.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:00Z")

def limpiar(titulo, materia):
    return titulo.removeprefix("✔ ").removesuffix(f" ({materia})").strip()

def mis_tareas(u, db):
    filas = db.execute(select(Tarea, Materia).join(Materia, Materia.id == Tarea.materia_id)
                       .where(Materia.user_id == u.id).order_by(Tarea.id)).all()
    return {t.id: (t, m) for t, m in filas}

def aplicar_cambios(u, db, cal_id, eventos):
    """Lo que moviste, renombraste o borraste en Google. Devuelve avisos."""
    tareas, avisos = mis_tareas(u, db), []
    for s in db.scalars(select(EventoSync).where(EventoSync.calendar_id == cal_id)).all():
        if s.tarea_id not in tareas:
            continue
        t, m = tareas[s.tarea_id]
        e = eventos.get(s.evento_id)
        if not e:
            if not s.quitado:  # la actividad y su calificación se conservan
                s.quitado = True
                avisos.append(f"Quitaste «{t.titulo}» del calendario")
            continue
        s.quitado = False
        if fecha_de(e) != s.inicio:
            t.fecha = s.inicio = fecha_de(e)
            avisos.append(f"«{t.titulo}» cambió de fecha")
        nuevo = e.get("summary", "")
        if nuevo != s.titulo:
            t.titulo = limpiar(nuevo, m.nombre) or t.titulo
            s.titulo = nuevo
            avisos.append(f"«{t.titulo}» cambió de nombre")
    db.commit()
    return avisos

def sin_usar(u, db, cal_id, eventos):
    """Eventos que creaste tú en ese calendario y todavía no son actividades."""
    ids = set(mis_tareas(u, db))
    usados = {s.evento_id for s in db.scalars(select(EventoSync).where(EventoSync.calendar_id == cal_id))
              if s.tarea_id in ids}
    return [{"id": i, "titulo": e.get("summary", "(sin título)"), "fecha": fecha_de(e)}
            for i, e in eventos.items()
            if i not in usados and not i.startswith("tarea") and "recurrence" not in e]

def traer(u: User, db, crear: bool):
    web, cal_id, eventos = abrir(u, db, crear)
    with closing(web):
        tareas, problema = tareas_google.leer(web)
        avisos = tareas_google.aplicar(u, db, tareas) + ([problema] if problema else [])
        nuevos = tareas_google.sin_usar(u, db, tareas)
        if cal_id:
            avisos += aplicar_cambios(u, db, cal_id, eventos)
            nuevos += sin_usar(u, db, cal_id, eventos)
        return {"avisos": avisos, "eventos": nuevos}

def evento(t: Tarea, m: Materia, aviso):
    if "T" in t.fecha:
        d = datetime.fromisoformat(t.fecha.replace("Z", "+00:00"))
        inicio = {"dateTime": d.isoformat(), "date": None}
        fin = {"dateTime": (d + timedelta(minutes=30)).isoformat(), "date": None}
    else:  # todo el día
        inicio = {"date": t.fecha, "dateTime": None}
        fin = {"date": str(date.fromisoformat(t.fecha) + timedelta(days=1)), "dateTime": None}
    return {"start": inicio, "end": fin,
            "summary": ("✔ " if t.entregada else "") + f"{t.titulo} ({m.nombre})",
            "description": t.enlace or "",
            "colorId": str(m.id % 11 + 1),
            "reminders": {"useDefault": False, "overrides":
                          [] if aviso is None else [{"method": "popup", "minutes": aviso}]}}

def sincronizar(u: User, db, aviso: int | None):
    web, cal_id, eventos = abrir(u, db)
    with closing(web):
        avisos = aplicar_cambios(u, db, cal_id, eventos)  # tus cambios van primero
        avisos += tareas_google.aplicar(u, db, tareas_google.leer(web)[0])
        url = f"{API}/{cal_id}/events"
        tareas = mis_tareas(u, db)
        clave = lambda t: (t.materia_id, t.titulo.strip().casefold(), t.fecha[:10])
        vistas = {clave(t) for t, _ in tareas.values() if t.externo_id and t.fecha}
        cuenta = {"nuevos": 0, "actualizados": 0, "sin_cambios": 0, "quitados": 0, "repetidas": 0}
        actuales = set()
        for t, m in tareas.values():
            if t.externo_id or not t.fecha:  # las de Classroom las pone Classroom
                continue
            s = db.get(EventoSync, t.id)
            if s and s.calendar_id != cal_id:  # calendario nuevo: empezar de cero
                db.delete(s)
                db.flush()
                s = None
            if clave(t) in vistas:
                cuenta["repetidas"] += 1
                continue
            vistas.add(clave(t))
            eid = s.evento_id if s else f"tarea{t.id}"
            actuales.add(eid)
            if s and s.quitado and s.inicio == t.fecha:  # respeta que lo borraste
                continue
            cuerpo = evento(t, m, aviso)
            huella = hashlib.sha256(json.dumps(cuerpo, sort_keys=True).encode()).hexdigest()
            anterior = eventos.get(eid)
            if anterior and s and s.huella == huella:
                cuenta["sin_cambios"] += 1
                continue
            if anterior:  # PATCH: conserva lo demás que hayas puesto en el evento
                if s and s.inicio == t.fecha:
                    del cuerpo["start"], cuerpo["end"]
                revisar(web.patch(f"{url}/{eid}", json=cuerpo))
                cuenta["actualizados"] += 1
            else:
                r = web.put(f"{url}/{eid}", json={**cuerpo, "status": "confirmed"})
                if r.status_code == 404:
                    r = web.post(url, json={**cuerpo, "id": eid})
                revisar(r)
                cuenta["nuevos"] += 1
            db.merge(EventoSync(tarea_id=t.id, calendar_id=cal_id, evento_id=eid, inicio=t.fecha,
                                titulo=cuerpo["summary"], huella=huella, quitado=False))
        # Solo se borran eventos creados por la app (id "tarea..."), nunca los tuyos
        for i in eventos:
            if i.startswith("tarea") and i not in actuales:
                revisar(web.delete(f"{url}/{i}"))
                cuenta["quitados"] += 1
        db.commit()
    return {**cuenta, "avisos": avisos}

def adoptar(u: User, db, evento_id: str, materia_id: int, categoria_id: int | None):
    m = mia(db, u, materia_id)
    validar_categoria(db, m.id, categoria_id)
    web, cal_id, eventos = abrir(u, db, crear=False)
    with closing(web):
        tareas = tareas_google.leer(web)[0] if evento_id.startswith(tareas_google.PREFIJO) else {}
    if tareas:
        g = next((x for x in tareas_google.sin_usar(u, db, tareas) if x["id"] == evento_id), None)
        if not g:
            raise HTTPException(404, "Esa tarea ya no está disponible")
        tareas_google.adoptar(db, g, m.id, categoria_id)
        return {"ok": True}
    e = next((x for x in sin_usar(u, db, cal_id, eventos) if x["id"] == evento_id), None) if cal_id else None
    if not e:
        raise HTTPException(404, "Ese evento ya no está disponible")
    t = Tarea(materia_id=m.id, categoria_id=categoria_id, titulo=e["titulo"],
              puntos_max=100, fecha=e["fecha"])
    db.add(t)
    db.flush()
    db.merge(EventoSync(tarea_id=t.id, calendar_id=cal_id, evento_id=evento_id, inicio=e["fecha"],
                        titulo=eventos[evento_id].get("summary", ""), huella="", quitado=False))
    db.commit()
    return {"ok": True}
