"""Google Calendar: copia las fechas de entrega a un calendario propio de la app."""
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
        filas = db.execute(select(Tarea, Materia.nombre, Materia.id).join(Materia, Materia.id == Tarea.materia_id)
                           .where(Materia.user_id == u.id, Tarea.fecha.is_not(None),
                                  Tarea.externo_id.is_(None))).all()  # Classroom ya pone las suyas
        actuales = set()
        for t, materia, materia_id in filas:
            e = evento(t, materia, materia_id, aviso)
            actuales.add(e["id"])
            r = web.put(f"{eventos}/{e['id']}", json=e)
            if r.status_code == 404:
                r = web.post(eventos, json=e)
            revisar(r)
        # Quita eventos de tareas que ya borraste
        pagina = {}
        while True:
            datos = revisar(web.get(eventos, params={"maxResults": 2500, **pagina}))
            for e in datos.get("items", []):
                if e["id"].startswith("tarea") and e["id"] not in actuales:
                    revisar(web.delete(f"{eventos}/{e['id']}"))
            if "nextPageToken" not in datos:
                break
            pagina = {"pageToken": datos["nextPageToken"]}
    return {"eventos": len(actuales)}
