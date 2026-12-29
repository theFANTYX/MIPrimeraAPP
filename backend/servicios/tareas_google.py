"""Google Tasks (solo lectura). La app únicamente lee la lista "Mis calificaciones"."""
from sqlalchemy import select
from modelos.academico import Materia, Tarea, TareaGoogle

API = "https://tasks.googleapis.com/tasks/v1"
PREFIJO = "gtask:"  # marca en externo_id: así no se vuelve a subir como evento

def leer(web):
    """Devuelve (tareas por id, aviso si no se pudo)."""
    r = web.get(f"{API}/users/@me/lists", params={"maxResults": 100})
    if r.is_error:
        return {}, "Para ver tus tareas de Google, reconecta y acepta el permiso de Tareas"
    lista = next((x for x in r.json().get("items", [])
                  if x["title"].strip().casefold() == "mis calificaciones"), None)
    if not lista:
        return {}, None
    tareas, params = {}, {"maxResults": 100, "showHidden": True}
    while True:
        r = web.get(f"{API}/lists/{lista['id']}/tasks", params=params)
        if r.is_error:
            return {}, "No pude leer tus tareas de Google"
        datos = r.json()
        for t in datos.get("items", []):
            if t.get("title"):
                tareas[PREFIJO + t["id"]] = {
                    "id": PREFIJO + t["id"], "titulo": t["title"],
                    "fecha": t["due"][:10] if t.get("due") else None,  # Google solo da el día
                    "completada": t.get("status") == "completed"}
        if "nextPageToken" not in datos:
            return tareas, None
        params["pageToken"] = datos["nextPageToken"]

def mias(u, db):
    return db.scalars(select(Tarea).join(Materia, Materia.id == Tarea.materia_id)
                      .where(Materia.user_id == u.id, Tarea.externo_id.startswith(PREFIJO))).all()

def aplicar(u, db, google):
    avisos = []
    for t in mias(u, db):
        g, antes = google.get(t.externo_id), db.get(TareaGoogle, t.id)
        if not g or not antes:  # si la borraste en Google, se conserva en la app
            continue
        if g["titulo"] != antes.titulo:
            t.titulo = antes.titulo = g["titulo"]
            avisos.append(f"«{t.titulo}» cambió de nombre")
        if g["fecha"] != antes.fecha:
            t.fecha = antes.fecha = g["fecha"]
            avisos.append(f"«{t.titulo}» cambió de fecha")
        if g["completada"] != antes.completada:
            t.entregada = antes.completada = g["completada"]
            avisos.append(f"«{t.titulo}» {'completada' if g['completada'] else 'reabierta'}")
    db.commit()
    return avisos

def sin_usar(u, db, google):
    usadas = {t.externo_id for t in mias(u, db)}
    return [g for i, g in google.items() if i not in usadas]

def adoptar(db, g, materia_id, categoria_id):
    t = Tarea(materia_id=materia_id, categoria_id=categoria_id, titulo=g["titulo"], puntos_max=100,
              fecha=g["fecha"], entregada=g["completada"], externo_id=g["id"])
    db.add(t)
    db.flush()
    db.merge(TareaGoogle(tarea_id=t.id, titulo=g["titulo"], fecha=g["fecha"], completada=g["completada"]))
    db.commit()
