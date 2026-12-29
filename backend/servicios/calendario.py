"""Google Calendar: copia las fechas de entrega a un calendario propio de la app."""
import hashlib, json
from datetime import date, datetime, timedelta
import httpx
from fastapi import HTTPException
from sqlalchemy import select
from modelos.academico import Materia, Tarea
from modelos.usuario import CalendarioApp, User
from servicios.google import cifrado, pedir_token

API = "https://www.googleapis.com/calendar/v3/calendars"

def evento(t: Tarea, materia: str, materia_id: int, aviso: int | None):
    if "T" in t.fecha:  # con hora (viene de Classroom, en UTC)
        inicio = datetime.fromisoformat(t.fecha.replace("Z", "+00:00"))
        inicio_, fin = {"dateTime": inicio.isoformat()}, {"dateTime": (inicio + timedelta(minutes=30)).isoformat()}
    else:  # todo el día
        dia = date.fromisoformat(t.fecha)
        inicio_, fin = {"date": t.fecha}, {"date": str(dia + timedelta(days=1))}
    return {"id": f"tarea{t.id}", "status": "confirmed", "start": inicio_, "end": fin,
            "summary": ("✔ " if t.entregada else "") + f"{t.titulo} ({materia})",
            "description": t.enlace or "",
            "colorId": str(materia_id % 11 + 1),  # un color por materia
            "reminders": {"useDefault": False, "overrides":
                          [] if aviso is None else [{"method": "popup", "minutes": aviso}]}}

def sincronizar(u: User, db, aviso: int | None):
    if not u.google_token:
        raise HTTPException(400, "Conecta tu cuenta de Google primero")
    token = pedir_token(refresh_token=cifrado.decrypt(u.google_token.encode()).decode(),
                        grant_type="refresh_token")["access_token"]
    with httpx.Client(headers={"Authorization": f"Bearer {token}"}, timeout=30) as web:
        def revisar(r):
            if r.status_code in (401, 403):
                raise HTTPException(403, "Reconecta Google y acepta el permiso de calendario")
            if r.is_error:
                raise HTTPException(502, f"Google Calendar respondió {r.status_code}")
            return r.json() if r.content else {}

        cal = db.get(CalendarioApp, u.id)
        # Si no existe (o lo borraste, o cambiaste de cuenta) se crea otro
        if not cal or web.get(f"{API}/{cal.calendar_id}").status_code in (404, 410):
            nuevo = revisar(web.post(API, json={"summary": "Mis calificaciones"}))
            cal = db.merge(CalendarioApp(user_id=u.id, calendar_id=nuevo["id"]))
            db.commit()
        eventos = f"{API}/{cal.calendar_id}/events"

        # 1) Qué hay ya en el calendario
        existentes, pagina = {}, {}
        while True:
            datos = revisar(web.get(eventos, params={"maxResults": 2500, **pagina}))
            existentes.update({e["id"]: e for e in datos.get("items", [])})
            if "nextPageToken" not in datos:
                break
            pagina = {"pageToken": datos["nextPageToken"]}

        # 2) Qué debería haber
        filas = db.execute(select(Tarea, Materia.nombre, Materia.id)
                           .join(Materia, Materia.id == Tarea.materia_id)
                           .where(Materia.user_id == u.id, Tarea.fecha.is_not(None))
                           .order_by(Tarea.id)).all()
        clave = lambda t: (t.materia_id, t.titulo.strip().casefold(), t.fecha[:10])
        vistas = {clave(t) for t, _, _ in filas if t.externo_id}  # las pone Classroom
        cuenta = {"nuevos": 0, "actualizados": 0, "sin_cambios": 0, "quitados": 0, "repetidas": 0}
        actuales = set()
        for t, materia, materia_id in filas:
            if t.externo_id:
                continue
            if clave(t) in vistas:  # misma materia, título y día: no se sube dos veces
                cuenta["repetidas"] += 1
                continue
            vistas.add(clave(t))
            e = evento(t, materia, materia_id, aviso)
            actuales.add(e["id"])
            # La "huella" cambia solo si cambió algo de la tarea
            huella = hashlib.sha256(json.dumps(e, sort_keys=True).encode()).hexdigest()
            anterior = existentes.get(e["id"])
            if anterior and anterior.get("extendedProperties", {}).get("private", {}).get("huella") == huella:
                cuenta["sin_cambios"] += 1
                continue
            e["extendedProperties"] = {"private": {"huella": huella}}
            r = web.put(f"{eventos}/{e['id']}", json=e)  # actualiza (o revive uno borrado)
            if r.status_code == 404:
                r = web.post(eventos, json=e)
            revisar(r)
            cuenta["actualizados" if anterior else "nuevos"] += 1

        # 3) Quita eventos de tareas borradas, repetidas o sin fecha
        for i in existentes:
            if i.startswith("tarea") and i not in actuales:
                revisar(web.delete(f"{eventos}/{i}"))
                cuenta["quitados"] += 1
    return cuenta
