"""Importar de Classroom en 3 pasos:
opciones -> materias -> actividades. Lo ya importado no se vuelve a preguntar."""
from fastapi import APIRouter, Depends
from modelos.usuario import User
from nucleo.db import get_db
from servicios.sesion import usuario_actual
import time
from fastapi import HTTPException
from sqlalchemy import select
from esquemas import ElegirCategorias, ElegirMaterias
from modelos.academico import Cambio, Categoria, Materia, MateriaBorrada, Tarea
from servicios.consultas import fila, igual, lista, mi_semestre, mia, validar_categoria
from servicios.google import datos

router = APIRouter(prefix="/api")

cache = {}  # user_id -> (hora, cursos): evita pedir todo a Google en cada paso

def traer(u, db, nuevo=False):
    hora, cursos = cache.get(u.id, (0, []))
    if nuevo or time.time() - hora > 600:
        cursos = datos(u, db)["materias"]
        cache[u.id] = (time.time(), cursos)
    return cursos

def mis_materias(db, u):
    return db.scalars(select(Materia).where(Materia.user_id == u.id)).all()

def ligadas(db, u):
    return {m.classroom_id: m for m in mis_materias(db, u) if m.classroom_id}

def buscar(tareas, a):
    """La tarea que ya representa esta actividad (por id, o manual con el mismo título)."""
    return next((t for t in tareas if t.externo_id == a["id_externo"]), None) \
        or next((t for t in tareas if not t.externo_id and igual(t.titulo, a["titulo"])), None)

def categoria_auto(cats, a):
    return next((c.id for c in cats if a["categoria"] and igual(c.nombre, a["categoria"])), None)

@router.get("/importar/opciones")
def opciones(semestre_id: int, u: User = Depends(usuario_actual), db=Depends(get_db)):
    mias, ya = mis_materias(db, u), ligadas(db, u)
    libres = [m for m in mias if not m.classroom_id and m.semestre_id == semestre_id]
    borradas = {b.classroom_id: b for b in db.scalars(select(MateriaBorrada).where(MateriaBorrada.user_id == u.id))}
    nuevos = [{"borrada": c["id_externo"] in borradas, "id": c["id_externo"], "nombre": c["nombre"],
               "sugerida": next((m.id for m in libres if igual(m.nombre, c["nombre"])), None)}
              for c in traer(u, db, nuevo=True) if c["id_externo"] not in ya
              and not (c["id_externo"] in borradas and borradas[c["id_externo"]].nunca)]
    return {"cursos_nuevos": nuevos, "materias_libres": [fila(m) for m in libres]}

@router.post("/importar/materias")
def importar_materias(d: ElegirMaterias, u: User = Depends(usuario_actual), db=Depends(get_db)):
    mi_semestre(db, u, d.semestre_id)
    cursos = traer(u, db)
    ya = ligadas(db, u)
    for cid in d.nunca:
        if b := db.get(MateriaBorrada, (u.id, cid)):
            b.nunca = True
    for c in cursos:
        cid = c["id_externo"]
        if cid in ya or cid not in d.elecciones:
            continue
        if d.elecciones[cid]:
            m = mia(db, u, d.elecciones[cid])
            if m.classroom_id:
                raise HTTPException(409, f"Elegiste dos veces la materia {m.nombre}")
        else:
            m = Materia(user_id=u.id, semestre_id=d.semestre_id)
            db.add(m)
        if b := db.get(MateriaBorrada, (u.id, cid)):
            db.delete(b)  # se volvió a crear
        m.nombre, m.classroom_id = c["nombre"], cid  # el nombre lo manda Classroom
        db.flush()
        # Copia las categorías de Classroom que falten (sin pasar de 100%)
        cats = lista(db, Categoria, m.id)
        total = sum(x.porcentaje for x in cats)
        for p in c["ponderaciones"]:
            if total + p["porcentaje"] <= 100.001 and not any(igual(x.nombre, p["categoria"]) for x in cats):
                db.add(Categoria(materia_id=m.id, nombre=p["categoria"], porcentaje=p["porcentaje"]))
                total += p["porcentaje"]
    db.commit()

    # Actividades que todavía no están guardadas
    ya, pendientes = ligadas(db, u), []
    for c in cursos:
        m = ya.get(c["id_externo"])
        if not m:
            continue
        cats, tareas = lista(db, Categoria, m.id), lista(db, Tarea, m.id)
        nuevas = []
        for a in c["actividades"]:
            if any(t.externo_id == a["id_externo"] for t in tareas):
                continue
            t = buscar(tareas, a)
            nuevas.append({"id": a["id_externo"], "titulo": a["titulo"],
                           "sugerida": t.categoria_id if t else categoria_auto(cats, a)})
        if nuevas:
            pendientes.append({"id": m.id, "materia": m.nombre, "categorias": [fila(x) for x in cats], "actividades": nuevas})
    return pendientes

@router.post("/importar/actividades")
def importar_actividades(d: ElegirCategorias, u: User = Depends(usuario_actual), db=Depends(get_db)):
    """Crea las actividades nuevas y actualiza fechas y calificaciones de las demás."""
    ya = ligadas(db, u)
    for c in traer(u, db):
        m = ya.get(c["id_externo"])
        if not m:
            continue
        m.nombre = c["nombre"]
        cats, tareas = lista(db, Categoria, m.id), list(lista(db, Tarea, m.id))
        for a in c["actividades"]:
            t = buscar(tareas, a)
            nueva = not t
            antes = None if nueva else (t.titulo, t.fecha, t.calificacion)
            if not t:
                t = Tarea(materia_id=m.id, categoria_id=categoria_auto(cats, a))
                db.add(t)
                tareas.append(t)
            if a["id_externo"] in d.categorias:
                validar_categoria(db, m.id, d.categorias[a["id_externo"]])
                t.categoria_id = d.categorias[a["id_externo"]]
            t.externo_id, t.titulo = a["id_externo"], a["titulo"]
            t.puntos_max = a["puntos_maximos"] or 0  # 0 = no cuenta para el promedio
            t.fecha = a["fecha_entrega"]
            t.enlace, t.tarde = a["enlace"], a["tarde"]
            # Solo Classroom "entrega" o "des-entrega"; lo que marcaste tú se respeta
            if a["estado"] in ("TURNED_IN", "RETURNED"):
                t.entregada = True
            elif a["estado"] == "RECLAIMED_BY_STUDENT":
                t.entregada = False
            if a["calificacion"] is not None:  # nunca borra lo que ya tenías
                t.calificacion = a["calificacion"]
            # Anota qué cambió para "Revisar cambios"
            notas = ["Actividad nueva"] if nueva else [texto for distinto, texto in (
                (antes[0] != t.titulo, "Cambió el nombre"),
                (antes[1] != t.fecha, "Cambió la fecha"),
                (antes[2] != t.calificacion, f"Calificación: {t.calificacion}")) if distinto]
            if notas:
                db.flush()
                db.merge(Cambio(tarea_id=t.id, texto=". ".join(notas)))
    db.commit()
    return {"ok": True}
